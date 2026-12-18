package com.xinjigongming.paymonitor

import android.content.ComponentName
import android.net.ConnectivityManager
import android.net.Network
import android.net.wifi.WifiManager
import android.os.PowerManager
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class PayNotificationService : NotificationListenerService() {
    private val executor = Executors.newSingleThreadExecutor()
    private val recentNotifications = mutableMapOf<String, Long>()
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    override fun onCreate() {
        super.onCreate()
        MonitorStore.addLog(this, LOG_CHANNEL, 0, "监听服务已创建，启动前台常驻服务")
        MonitorForegroundService.ensureRunning(this)
        registerNetworkCallback()
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        MonitorStore.addLog(this, LOG_CHANNEL, 0, "监听服务已连接/重连，检查回调配置与待重试队列")
        MonitorForegroundService.ensureRunning(this)
        val endpoint = MonitorStore.getUrl(this)
        if (!endpoint.startsWith("https://") || MonitorStore.getSecret(this).isEmpty()) {
            MonitorStore.addLog(this, LOG_CHANNEL, 0, "回调地址或密钥未配置，请先在 App 内保存配置")
        }
        executor.execute { retryPending() }
    }

    override fun onListenerDisconnected() {
        super.onListenerDisconnected()
        MonitorStore.addLog(this, LOG_CHANNEL, 0, "监听服务已断开，尝试重新绑定")
        try {
            requestRebind(ComponentName(this, PayNotificationService::class.java))
        } catch (_: Exception) {
            // 部分定制系统不支持主动 rebind，等待系统自行重连。
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val channel = when (sbn.packageName) {
            WECHAT_PACKAGE -> "wechat"
            ALIPAY_PACKAGE -> "alipay"
            else -> return
        }
        val raw = notificationText(sbn)
        if (raw.isEmpty()) return

        // 1. 汇总 / 日报 / 营销类通知：直接丢弃，不解析金额、不发回调
        val summaryReason = PaymentParser.summaryReason(raw)
        if (summaryReason != null) {
            if (PaymentParser.looksPaymentRelated(raw)) {
                MonitorStore.addLog(this, channel, 0, "已丢弃汇总/日报类通知（命中：$summaryReason）")
            }
            return
        }

        // 2. 只接受真实单笔收款通知，其余（聊天消息等）静默忽略
        if (!PaymentParser.isSinglePaymentNotification(raw)) return

        val amount = PaymentParser.extractAmount(raw)
        if (amount == null) {
            MonitorStore.addLog(this, channel, 0, "命中单笔收款特征，但未解析到金额")
            return
        }

        // 3. 同渠道 + 同金额 + 同内容 10 秒内去重
        val key = "$channel|$amount|${normalize(raw)}"
        if (!shouldProcess(key)) {
            MonitorStore.addLog(this, channel, amount, "10 秒内重复通知，已去重")
            return
        }

        MonitorStore.addLog(
            this,
            channel,
            amount,
            "捕获单笔收款通知，解析金额 ¥${PaymentParser.amountYuan(amount)}"
        )

        val payload = JSONObject()
            .put("amount", amount)
            .put("amountYuan", PaymentParser.amountYuan(amount))
            .put("channel", channel)
            .put("raw", raw)
            .put("ts", System.currentTimeMillis())
        executor.execute {
            retryPending()
            sendOrQueue(payload)
        }
    }

    override fun onDestroy() {
        networkCallback?.let {
            try {
                getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(it)
            } catch (_: Exception) {
            }
        }
        networkCallback = null
        executor.shutdown()
        super.onDestroy()
    }

    private fun notificationText(sbn: StatusBarNotification): String {
        val parts = mutableListOf<String>()
        fun append(value: Any?) {
            when (value) {
                is CharSequence -> parts.add(value.toString())
                is Array<*> -> value.forEach { append(it) }
                is Iterable<*> -> value.forEach { append(it) }
            }
        }
        val notification = sbn.notification ?: return ""
        val extras = notification.extras
        if (extras != null) {
            for (key in extras.keySet()) append(extras.get(key))
        }
        append(notification.tickerText)
        return parts.map { it.trim() }.filter { it.isNotEmpty() }.distinct().joinToString(" | ")
    }

    private fun normalize(raw: String): String = raw.replace(Regex("\\s+"), " ").trim()

    @Synchronized
    private fun shouldProcess(key: String): Boolean {
        val now = System.currentTimeMillis()
        val previous = recentNotifications[key]
        if (previous != null && now - previous < DEDUPE_WINDOW_MS) return false
        recentNotifications[key] = now
        val iterator = recentNotifications.iterator()
        while (iterator.hasNext()) {
            if (now - iterator.next().value > DEDUPE_WINDOW_MS) iterator.remove()
        }
        return true
    }

    private fun sendOrQueue(payload: JSONObject) {
        val channel = payload.optString("channel")
        val amount = payload.optInt("amount")
        val result = postWithWakeLock(payload)
        when {
            result.success -> MonitorStore.addLog(this, channel, amount, "${result.message}，上报成功")
            !result.retryable -> MonitorStore.addLog(
                this,
                channel,
                amount,
                "${result.message}，${result.hint}，停止重试"
            )
            else -> {
                enqueue(payload, 1)
                MonitorStore.addLog(
                    this,
                    channel,
                    amount,
                    "${result.message}，等待重试（1/$MAX_ATTEMPTS）"
                )
            }
        }
    }

    private fun retryPending() {
        val pending = MonitorStore.getPendingPosts(this)
        if (pending.isEmpty()) return
        val remaining = mutableListOf<PendingPost>()
        for (item in pending) {
            if (item.attempts >= MAX_ATTEMPTS) continue
            val channel = item.payload.optString("channel")
            val amount = item.payload.optInt("amount")
            val result = postWithWakeLock(item.payload)
            val attempts = item.attempts + 1
            when {
                result.success -> MonitorStore.addLog(
                    this,
                    channel,
                    amount,
                    "${result.message}，重试成功（$attempts/$MAX_ATTEMPTS）"
                )
                !result.retryable -> MonitorStore.addLog(
                    this,
                    channel,
                    amount,
                    "${result.message}，${result.hint}，放弃重试"
                )
                attempts < MAX_ATTEMPTS -> {
                    remaining.add(PendingPost(item.payload, attempts))
                    MonitorStore.addLog(
                        this,
                        channel,
                        amount,
                        "${result.message}，稍后继续重试（$attempts/$MAX_ATTEMPTS）"
                    )
                }
                else -> MonitorStore.addLog(
                    this,
                    channel,
                    amount,
                    "${result.message}，已达最大重试次数（$attempts/$MAX_ATTEMPTS）"
                )
            }
        }
        MonitorStore.savePendingPosts(this, remaining)
    }

    private fun enqueue(payload: JSONObject, attempts: Int) {
        if (attempts < MAX_ATTEMPTS) MonitorStore.enqueue(this, payload, attempts)
    }

    /** 回调前申请短时 WakeLock，保证息屏 / CPU 休眠时网络请求能完成；finally 中一定释放。 */
    private fun postWithWakeLock(payload: JSONObject): PostResult {
        val powerManager = getSystemService(PowerManager::class.java)
        var wakeLock: PowerManager.WakeLock? = null
        var wifiLock: WifiManager.WifiLock? = null
        try {
            try {
                wakeLock = powerManager?.newWakeLock(
                    PowerManager.PARTIAL_WAKE_LOCK,
                    "$packageName:pay-notify"
                )?.apply {
                    setReferenceCounted(false)
                    acquire(WAKE_LOCK_TIMEOUT_MS)
                }
                if (wakeLock?.isHeld == true) {
                    MonitorStore.addLog(this, LOG_CHANNEL, 0, "已申请 WakeLock（${WAKE_LOCK_TIMEOUT_MS / 1000} 秒）保障回调")
                } else {
                    wakeLock = null
                }
            } catch (_: Exception) {
                wakeLock = null
            }

            try {
                wifiLock = getSystemService(WifiManager::class.java)
                    ?.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "$packageName:wifi")
                    ?.apply {
                        setReferenceCounted(false)
                        acquire()
                    }
            } catch (_: Exception) {
                wifiLock = null
            }

            return post(payload)
        } finally {
            try {
                if (wifiLock?.isHeld == true) wifiLock.release()
            } catch (_: Exception) {
            }
            try {
                if (wakeLock?.isHeld == true) {
                    wakeLock.release()
                    MonitorStore.addLog(this, LOG_CHANNEL, 0, "已释放 WakeLock")
                }
            } catch (_: Exception) {
            }
        }
    }

    private fun post(payload: JSONObject): PostResult {
        val endpoint = MonitorStore.getUrl(this)
        val secret = MonitorStore.getSecret(this)
        if (!endpoint.startsWith("https://") || secret.isEmpty()) {
            return PostResult(false, "回调地址或密钥未配置", false, "请先在 App 内保存回调配置")
        }
        var connection: HttpURLConnection? = null
        return try {
            val body = JSONObject(payload.toString()).put("secret", secret)
            val bytes = body.toString().toByteArray(Charsets.UTF_8)
            connection = URL(endpoint).openConnection() as HttpURLConnection
            connection.requestMethod = "POST"
            connection.connectTimeout = 10_000
            connection.readTimeout = 10_000
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            connection.setRequestProperty("Accept", "application/json")
            connection.setFixedLengthStreamingMode(bytes.size)
            connection.outputStream.use { it.write(bytes) }
            val code = connection.responseCode
            when {
                code in 200..299 -> PostResult(true, "HTTP $code", true, "")
                // 400：后端无匹配待支付订单，多为误通知 / 订单不存在 / 已过期，不再死循环重试
                code == 400 -> PostResult(
                    false,
                    "HTTP 400",
                    false,
                    "后端无匹配待支付订单（可能为误通知/订单不存在/已过期）"
                )
                code == 429 || code >= 500 -> PostResult(false, "HTTP $code", true, "服务端异常")
                code in 400..499 -> PostResult(false, "HTTP $code", false, "请求被后端拒绝")
                else -> PostResult(false, "HTTP $code", true, "未知响应")
            }
        } catch (e: Exception) {
            PostResult(false, "网络错误：${e.javaClass.simpleName}", true, "网络异常")
        } finally {
            connection?.disconnect()
        }
    }

    private fun registerNetworkCallback() {
        try {
            val callback = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    if (!executor.isShutdown) {
                        MonitorStore.addLog(
                            this@PayNotificationService,
                            LOG_CHANNEL,
                            0,
                            "网络已恢复，检查待重试队列"
                        )
                        executor.execute { retryPending() }
                    }
                }
            }
            getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(callback)
            networkCallback = callback
        } catch (_: Exception) {
        }
    }

    data class PostResult(
        val success: Boolean,
        val message: String,
        val retryable: Boolean,
        val hint: String
    )

    companion object {
        private const val WECHAT_PACKAGE = "com.tencent.mm"
        private const val ALIPAY_PACKAGE = "com.eg.android.AlipayGphone"
        private const val LOG_CHANNEL = "系统"
        private const val DEDUPE_WINDOW_MS = 10_000L
        private const val WAKE_LOCK_TIMEOUT_MS = 25_000L
        private const val MAX_ATTEMPTS = 3
    }
}
