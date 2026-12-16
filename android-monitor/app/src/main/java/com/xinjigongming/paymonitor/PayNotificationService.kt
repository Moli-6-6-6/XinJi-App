package com.xinjigongming.paymonitor

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.net.ConnectivityManager
import android.net.Network
import android.os.Build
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
        showForegroundNotification()
        registerNetworkCallback()
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        showForegroundNotification()
        executor.execute { retryPending() }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val channel = when (sbn.packageName) {
            WECHAT_PACKAGE -> "wechat"
            ALIPAY_PACKAGE -> "alipay"
            else -> return
        }
        val raw = notificationText(sbn)
        if (raw.isEmpty() || !PaymentParser.isPaymentNotification(raw)) return
        if (!shouldProcess(sbn.packageName + raw)) return
        val amount = PaymentParser.extractAmount(raw)
        if (amount == null) {
            MonitorStore.addLog(this, channel, 0, "命中收款关键词，但未解析到金额")
            return
        }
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
        stopForeground(true)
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

    @Synchronized
    private fun shouldProcess(key: String): Boolean {
        val now = System.currentTimeMillis()
        val previous = recentNotifications[key]
        if (previous != null && now - previous < 10_000) return false
        recentNotifications[key] = now
        val iterator = recentNotifications.iterator()
        while (iterator.hasNext()) {
            if (now - iterator.next().value > 10_000) iterator.remove()
        }
        return true
    }

    private fun sendOrQueue(payload: JSONObject) {
        val channel = payload.optString("channel")
        val amount = payload.optInt("amount")
        val result = post(payload)
        if (result.success) {
            MonitorStore.addLog(this, channel, amount, "${result.message}，上报成功")
        } else {
            enqueue(payload, 1)
            MonitorStore.addLog(this, channel, amount, "${result.message}，等待重试（1/3）")
        }
    }

    private fun retryPending() {
        val pending = MonitorStore.getPendingPosts(this)
        if (pending.isEmpty()) return
        val remaining = mutableListOf<PendingPost>()
        for (item in pending) {
            if (item.attempts >= 3) continue
            val channel = item.payload.optString("channel")
            val amount = item.payload.optInt("amount")
            val result = post(item.payload)
            val attempts = item.attempts + 1
            if (result.success) {
                MonitorStore.addLog(this, channel, amount, "${result.message}，重试成功（$attempts/3）")
            } else {
                if (attempts < 3) remaining.add(PendingPost(item.payload, attempts))
                val suffix = if (attempts < 3) "稍后继续重试" else "已达最大重试次数"
                MonitorStore.addLog(this, channel, amount, "${result.message}，$suffix（$attempts/3）")
            }
        }
        MonitorStore.savePendingPosts(this, remaining)
    }

    private fun enqueue(payload: JSONObject, attempts: Int) {
        if (attempts < 3) MonitorStore.enqueue(this, payload, attempts)
    }

    private fun post(payload: JSONObject): PostResult {
        val endpoint = MonitorStore.getUrl(this)
        val secret = MonitorStore.getSecret(this)
        if (!endpoint.startsWith("https://") || secret.isEmpty()) {
            return PostResult(false, "回调地址或密钥未配置")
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
            PostResult(code in 200..299, "HTTP $code")
        } catch (e: Exception) {
            PostResult(false, "网络错误：${e.javaClass.simpleName}")
        } finally {
            connection?.disconnect()
        }
    }

    private fun showForegroundNotification() {
        val manager = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL_ID, "收款监控", NotificationManager.IMPORTANCE_LOW)
            )
        }
        val intent = Intent(this, MainActivity::class.java)
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this).setPriority(Notification.PRIORITY_LOW)
        }
        val notification = builder
            .setSmallIcon(android.R.drawable.stat_notify_more)
            .setContentTitle("心迹收款监控")
            .setContentText("收款监控运行中")
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .setCategory(Notification.CATEGORY_SERVICE)
            .build()
        try {
            startForeground(NOTIFICATION_ID, notification)
        } catch (_: Exception) {
            // 通知监听仍可工作；部分系统会限制前台服务启动。
        }
    }

    private fun registerNetworkCallback() {
        try {
            val callback = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    if (!executor.isShutdown) executor.execute { retryPending() }
                }
            }
            getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(callback)
            networkCallback = callback
        } catch (_: Exception) {
        }
    }

    data class PostResult(val success: Boolean, val message: String)

    companion object {
        private const val WECHAT_PACKAGE = "com.tencent.mm"
        private const val ALIPAY_PACKAGE = "com.eg.android.AlipayGphone"
        private const val CHANNEL_ID = "pay_monitor"
        private const val NOTIFICATION_ID = 1001
    }
}
