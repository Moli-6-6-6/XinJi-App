package com.xinjigongming.paymonitor

import android.content.ComponentName
import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.os.Handler
import android.os.Looper
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject
import java.util.concurrent.Executors

class PayNotificationService : NotificationListenerService() {
    private val executor = Executors.newSingleThreadExecutor()
    private val recentNotifications = mutableMapOf<String, Long>()
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    private val handler = Handler(Looper.getMainLooper())
    // 15 分钟巡检：进程被系统冻结期间漏掉的收款通知，解冻后从通知栏补扫上报
    private val scanTask = object : Runnable {
        override fun run() {
            if (!executor.isShutdown) executor.execute { scanActive("15 分钟巡检") }
            handler.postDelayed(this, SCAN_INTERVAL_MS)
        }
    }

    override fun onCreate() {
        super.onCreate()
        instance = this
        MonitorStore.addLog(this, LOG_CHANNEL, 0, "监听服务已创建，启动前台常驻服务")
        MonitorForegroundService.ensureRunning(this)
        KeepAliveJobService.schedule(this)
        registerNetworkCallback()
        handler.postDelayed(scanTask, SCAN_INTERVAL_MS)
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        MonitorStore.addLog(this, LOG_CHANNEL, 0, "监听服务已连接/重连，检查回调配置与待补发队列")
        MonitorForegroundService.ensureRunning(this)
        KeepAliveJobService.schedule(this)
        val endpoint = MonitorStore.getUrl(this)
        if (!endpoint.startsWith("https://") || MonitorStore.getSecret(this).isEmpty()) {
            MonitorStore.addLog(this, LOG_CHANNEL, 0, "回调地址或密钥未配置，请先在 App 内保存配置")
        }
        executor.execute {
            PayReporter.retryPending(this)
            // 刚连上时补扫一次：被冻结期间漏掉的收款能立刻补上，不用等 15 分钟
            scanActive("监听连接")
        }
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
        handleCandidate(sbn, SOURCE_LIVE)
    }

    /**
     * 统一的收款通知处理入口：实时回调与巡检补扫共用。
     * 补扫只处理 30 分钟内的通知，且同一条通知只补发一次，避免把老通知重复上报。
     */
    private fun handleCandidate(sbn: StatusBarNotification, source: String) {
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
            if (source == SOURCE_LIVE) {
                MonitorStore.addLog(this, channel, 0, "命中单笔收款特征，但未解析到金额")
            }
            return
        }

        if (source == SOURCE_SCAN) {
            // 只补发刚发生过的收款，太久远的通知不参与，避免误匹配到新订单
            if (System.currentTimeMillis() - sbn.postTime > SCAN_MAX_AGE_MS) return
            val scanKey = "$channel|$amount|${sbn.key}|${sbn.postTime}"
            if (!MonitorStore.markScannedIfNew(this, scanKey, SCAN_DEDUPE_TTL_MS)) return
        } else {
            // 3. 同渠道 + 同金额 + 同内容 10 秒内去重
            val key = "$channel|$amount|${normalize(raw)}"
            if (!shouldProcess(key)) {
                MonitorStore.addLog(this, channel, amount, "10 秒内重复通知，已去重")
                return
            }
            // 实时上报过的通知同步记入巡检去重，避免 15 分钟巡检把同一条又补发一次
            MonitorStore.markScannedIfNew(
                this,
                "$channel|$amount|${sbn.key}|${sbn.postTime}",
                SCAN_DEDUPE_TTL_MS
            )
        }

        MonitorStore.addLog(
            this,
            channel,
            amount,
            if (source == SOURCE_SCAN) {
                "巡检补发收款通知，解析金额 ¥${PaymentParser.amountYuan(amount)}"
            } else {
                "捕获单笔收款通知，解析金额 ¥${PaymentParser.amountYuan(amount)}"
            }
        )

        val payload = JSONObject()
            .put("amount", amount)
            .put("amountYuan", PaymentParser.amountYuan(amount))
            .put("channel", channel)
            .put("raw", raw)
            .put("ts", System.currentTimeMillis())
        executor.execute {
            // 先把之前积压的补发掉，再发这一笔
            PayReporter.retryPending(this)
            PayReporter.sendOrQueue(this, payload)
        }
    }

    /** 扫描通知栏里仍在的收款通知：被系统冻结期间漏掉的，解冻/巡检时补上报 */
    private fun scanActive(reason: String) {
        val list = try {
            activeNotifications
        } catch (_: Exception) {
            null
        } ?: return
        if (list.isEmpty()) return
        MonitorStore.addLog(this, LOG_CHANNEL, 0, "巡检扫描（$reason）：通知栏 ${list.size} 条")
        for (sbn in list) handleCandidate(sbn, SOURCE_SCAN)
    }

    override fun onDestroy() {
        instance = null
        handler.removeCallbacks(scanTask)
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

    private fun registerNetworkCallback() {
        try {
            val callback = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    if (!executor.isShutdown) {
                        MonitorStore.addLog(
                            this@PayNotificationService,
                            LOG_CHANNEL,
                            0,
                            "网络已恢复，检查待补发队列"
                        )
                        executor.execute { PayReporter.retryPending(this@PayNotificationService) }
                    }
                }
            }
            getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(callback)
            networkCallback = callback
        } catch (_: Exception) {
        }
    }

    companion object {
        private const val WECHAT_PACKAGE = "com.tencent.mm"
        private const val ALIPAY_PACKAGE = "com.eg.android.AlipayGphone"
        private const val LOG_CHANNEL = "系统"
        private const val DEDUPE_WINDOW_MS = 10_000L
        private const val SOURCE_LIVE = "live"
        private const val SOURCE_SCAN = "scan"
        private const val SCAN_INTERVAL_MS = 15 * 60 * 1000L
        private const val SCAN_MAX_AGE_MS = 30 * 60 * 1000L
        private const val SCAN_DEDUPE_TTL_MS = 30 * 60 * 1000L

        @Volatile
        private var instance: PayNotificationService? = null

        /** 界面切回前台 / 15 分钟巡检时立刻补扫一次通知栏，把冻结期间漏掉的收款补上报 */
        fun requestScan(reason: String) {
            val svc = instance ?: return
            val ex = svc.executor
            if (!ex.isShutdown) ex.execute { svc.scanActive(reason) }
        }

        /** 15 分钟巡检入口：监听还活着就直接补扫，已断开则请求系统重新绑定（连上后会补扫） */
        fun inspectNow(context: Context, reason: String) {
            if (instance != null) {
                requestScan(reason)
                return
            }
            try {
                NotificationListenerService.requestRebind(
                    ComponentName(context, PayNotificationService::class.java)
                )
            } catch (_: Exception) {
            }
        }
    }
}
