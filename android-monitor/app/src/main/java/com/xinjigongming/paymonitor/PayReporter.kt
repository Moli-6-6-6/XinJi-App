package com.xinjigongming.paymonitor

import android.content.Context
import android.net.wifi.WifiManager
import android.os.PowerManager
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * 收款回调上报器：发送、失败入队、补发。
 * 与通知解析解耦，通知监听服务、15 分钟巡检任务、开机广播都能直接调用。
 */
object PayReporter {
    /** 最多补发次数：命中就是几次网络抖动，超过就放弃，避免无限重试。 */
    const val MAX_ATTEMPTS = 6

    private const val WAKE_LOCK_TIMEOUT_MS = 25_000L
    private const val LOG_CHANNEL = "系统"

    data class PostResult(
        val success: Boolean,
        val message: String,
        val retryable: Boolean,
        val hint: String
    )

    /** 立即上报；失败且可重试时落本地队列，等下次补发。 */
    fun sendOrQueue(context: Context, payload: JSONObject) {
        val channel = payload.optString("channel")
        val amount = payload.optInt("amount")
        val result = postWithWakeLock(context, payload)
        when {
            result.success -> MonitorStore.addLog(context, channel, amount, "${result.message}，上报成功")
            !result.retryable -> MonitorStore.addLog(
                context,
                channel,
                amount,
                "${result.message}，${result.hint}，停止重试"
            )
            else -> {
                MonitorStore.enqueue(context, payload, 1)
                MonitorStore.addLog(
                    context,
                    channel,
                    amount,
                    "${result.message}，已存入本地队列等待补发（1/$MAX_ATTEMPTS）"
                )
            }
        }
    }

    /** 把本地队列里积压的回调逐条补发。调用方需在后台线程执行。 */
    fun retryPending(context: Context) {
        val pending = MonitorStore.getPendingPosts(context)
        if (pending.isEmpty()) return
        val remaining = mutableListOf<PendingPost>()
        for (item in pending) {
            if (item.attempts >= MAX_ATTEMPTS) continue
            val channel = item.payload.optString("channel")
            val amount = item.payload.optInt("amount")
            val result = postWithWakeLock(context, item.payload)
            val attempts = item.attempts + 1
            when {
                result.success -> MonitorStore.addLog(
                    context,
                    channel,
                    amount,
                    "${result.message}，补发成功（$attempts/$MAX_ATTEMPTS）"
                )
                !result.retryable -> MonitorStore.addLog(
                    context,
                    channel,
                    amount,
                    "${result.message}，${result.hint}，放弃补发"
                )
                attempts < MAX_ATTEMPTS -> {
                    remaining.add(PendingPost(item.payload, attempts))
                    MonitorStore.addLog(
                        context,
                        channel,
                        amount,
                        "${result.message}，稍后继续补发（$attempts/$MAX_ATTEMPTS）"
                    )
                }
                else -> MonitorStore.addLog(
                    context,
                    channel,
                    amount,
                    "${result.message}，已达最大补发次数（$attempts/$MAX_ATTEMPTS）"
                )
            }
        }
        MonitorStore.savePendingPosts(context, remaining)
    }

    /** 回调前申请短时 WakeLock，保证息屏 / CPU 休眠时网络请求能完成；finally 中一定释放。 */
    private fun postWithWakeLock(context: Context, payload: JSONObject): PostResult {
        val powerManager = context.getSystemService(PowerManager::class.java)
        var wakeLock: PowerManager.WakeLock? = null
        var wifiLock: WifiManager.WifiLock? = null
        try {
            try {
                wakeLock = powerManager?.newWakeLock(
                    PowerManager.PARTIAL_WAKE_LOCK,
                    "${context.packageName}:pay-notify"
                )?.apply {
                    setReferenceCounted(false)
                    acquire(WAKE_LOCK_TIMEOUT_MS)
                }
                if (wakeLock?.isHeld != true) wakeLock = null
            } catch (_: Exception) {
                wakeLock = null
            }

            try {
                wifiLock = context.getSystemService(WifiManager::class.java)
                    ?.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "${context.packageName}:wifi")
                    ?.apply {
                        setReferenceCounted(false)
                        acquire()
                    }
            } catch (_: Exception) {
                wifiLock = null
            }

            return post(context, payload)
        } finally {
            try {
                if (wifiLock?.isHeld == true) wifiLock.release()
            } catch (_: Exception) {
            }
            try {
                if (wakeLock?.isHeld == true) wakeLock.release()
            } catch (_: Exception) {
            }
        }
    }

    private fun post(context: Context, payload: JSONObject): PostResult {
        val endpoint = MonitorStore.getUrl(context)
        val secret = MonitorStore.getSecret(context)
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
}
