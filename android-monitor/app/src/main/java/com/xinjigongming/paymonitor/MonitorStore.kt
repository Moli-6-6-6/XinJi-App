package com.xinjigongming.paymonitor

import android.content.Context
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class CaptureLog(
    val time: String,
    val channel: String,
    val amount: Int,
    val result: String
)

data class PendingPost(
    val payload: JSONObject,
    val attempts: Int
)

object MonitorStore {
    const val DEFAULT_URL = "https://xinjiai.co.uk/api/pay/notify"

    /** 本地日志上限：超过后自动丢弃最旧的一条。存在 App 私有目录的 capture_logs.json 里。 */
    const val MAX_LOGS = 500

    /** 待补发队列上限：断网 / 被杀期间攒下的回调最多保留这么多条。 */
    const val MAX_PENDING = 100

    private const val PREFS = "pay_monitor"
    private const val KEY_URL = "notify_url"
    private const val KEY_SECRET = "notify_secret"
    // 旧版本把日志 / 队列存在 SharedPreferences 里，首次读取时自动迁移到文件
    private const val LEGACY_KEY_LOGS = "capture_logs"
    private const val LEGACY_KEY_PENDING = "pending_posts"

    private const val LOG_FILE = "capture_logs.json"
    private const val PENDING_FILE = "pending_posts.json"
    private const val TIME_PATTERN = "MM-dd HH:mm:ss"

    // 巡检补扫去重：记住已补发过的通知（key + postTime），避免同一条通知反复上报
    private const val KEY_SCANNED = "scanned_keys"

    /** 同一句系统日志在这段时间内重复出现时，只更新时间不新增条目。 */
    private const val MERGE_WINDOW_MS = 60_000L

    /** 这些渠道的日志连续重复时只更新时间，避免每 2 秒刷新的状态行把日志刷满。 */
    private val MERGE_CHANNELS = setOf("系统", "测试")

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun logFile(context: Context) = File(context.applicationContext.filesDir, LOG_FILE)

    private fun pendingFile(context: Context) = File(context.applicationContext.filesDir, PENDING_FILE)

    fun getUrl(context: Context): String = prefs(context).getString(KEY_URL, DEFAULT_URL) ?: DEFAULT_URL

    fun getSecret(context: Context): String = prefs(context).getString(KEY_SECRET, "") ?: ""

    fun saveConfig(context: Context, url: String, secret: String) {
        prefs(context).edit().putString(KEY_URL, url).putString(KEY_SECRET, secret).apply()
    }

    @Synchronized
    fun addLog(context: Context, channel: String, amount: Int, result: String) {
        val now = System.currentTimeMillis()
        val time = SimpleDateFormat(TIME_PATTERN, Locale.US).format(Date(now))
        val old = readArray(logFile(context), LEGACY_KEY_LOGS, context)
        val newest = if (old.length() > 0) old.optJSONObject(0) else null
        if (newest != null && channel in MERGE_CHANNELS &&
            newest.optString("channel") == channel &&
            newest.optInt("amount") == amount &&
            newest.optString("result") == result &&
            now - newest.optLong("epoch", 0L) < MERGE_WINDOW_MS
        ) {
            newest.put("time", time).put("epoch", now)
            writeArray(logFile(context), old)
            return
        }
        val next = JSONArray()
        next.put(
            JSONObject()
                .put("time", time)
                .put("epoch", now)
                .put("channel", channel)
                .put("amount", amount)
                .put("result", result)
        )
        for (i in 0 until old.length()) {
            val item = old.optJSONObject(i) ?: continue
            next.put(item)
        }
        writeArray(logFile(context), trim(next, MAX_LOGS))
    }

    /** 最新的在前，最多返回 [limit] 条。 */
    @Synchronized
    fun getLogs(context: Context, limit: Int = MAX_LOGS): List<CaptureLog> {
        val array = readArray(logFile(context), LEGACY_KEY_LOGS, context)
        val result = mutableListOf<CaptureLog>()
        val size = minOf(array.length(), limit)
        for (i in 0 until size) {
            val item = array.optJSONObject(i) ?: continue
            result.add(
                CaptureLog(
                    item.optString("time"),
                    item.optString("channel"),
                    item.optInt("amount"),
                    item.optString("result")
                )
            )
        }
        return result
    }

    @Synchronized
    fun clearLogs(context: Context) {
        writeArray(logFile(context), JSONArray())
    }

    /** 导出成纯文本：给「导出日志」按钮和「复制全部日志」用。 */
    @Synchronized
    fun exportText(context: Context): String {
        val logs = getLogs(context, MAX_LOGS)
        val pending = getPendingPosts(context)
        val versionLabel = try {
            val info = context.packageManager.getPackageInfo(context.packageName, 0)
            "${info.versionName} (${info.versionCode})"
        } catch (_: Exception) {
            "未知"
        }
        val builder = StringBuilder()
        builder.appendLine("心迹收款监控 · 日志导出")
        builder.appendLine("导出时间：${SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date())}")
        builder.appendLine("设备：${Build.MANUFACTURER} ${Build.MODEL} / Android ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT})")
        builder.appendLine("App 版本：$versionLabel")
        builder.appendLine("回调地址：${getUrl(context)}")
        builder.appendLine("回调密钥：${if (getSecret(context).isEmpty()) "未配置" else "已配置"}")
        builder.appendLine("本地日志：${logs.size} 条（上限 $MAX_LOGS）")
        builder.appendLine("待补发：${pending.size} 条")
        builder.appendLine("----------------------------------------")
        if (logs.isEmpty()) {
            builder.appendLine("暂无日志")
        } else {
            for (item in logs) {
                val channel = when (item.channel) {
                    "wechat" -> "微信"
                    "alipay" -> "支付宝"
                    else -> item.channel
                }
                val amount = if (item.amount > 0) "¥${PaymentParser.amountYuan(item.amount)}" else "金额未识别"
                builder.appendLine("${item.time} · $channel · $amount")
                builder.appendLine("    ${item.result}")
            }
        }
        return builder.toString()
    }

    @Synchronized
    fun getPendingPosts(context: Context): MutableList<PendingPost> {
        val array = readArray(pendingFile(context), LEGACY_KEY_PENDING, context)
        val result = mutableListOf<PendingPost>()
        for (i in 0 until array.length()) {
            val item = array.optJSONObject(i) ?: continue
            val raw = item.optString("payload")
            if (raw.isEmpty()) continue
            try {
                result.add(PendingPost(JSONObject(raw), item.optInt("attempts", 1)))
            } catch (_: Exception) {
                // 丢弃损坏的单条记录，不影响其他待重试通知。
            }
        }
        return result
    }

    @Synchronized
    fun savePendingPosts(context: Context, posts: List<PendingPost>) {
        val array = JSONArray()
        for (post in posts.takeLast(MAX_PENDING)) {
            array.put(JSONObject().put("payload", post.payload.toString()).put("attempts", post.attempts))
        }
        writeArray(pendingFile(context), array)
    }

    @Synchronized
    fun enqueue(context: Context, payload: JSONObject, attempts: Int) {
        val posts = getPendingPosts(context)
        posts.add(PendingPost(JSONObject(payload.toString()), attempts))
        savePendingPosts(context, posts)
    }

    @Synchronized
    fun pendingCount(context: Context): Int = getPendingPosts(context).size

    /**
     * 巡检补扫用的持久化去重：同一条通知（key + postTime）只补发一次，
     * 避免每 15 分钟巡检把通知栏里同一条老收款重复上报。
     */
    @Synchronized
    fun markScannedIfNew(context: Context, key: String, ttlMs: Long): Boolean {
        val now = System.currentTimeMillis()
        val old = readPrefsArray(context, KEY_SCANNED)
        var seen = false
        val kept = JSONArray()
        for (i in 0 until old.length()) {
            val item = old.optJSONObject(i) ?: continue
            if (now - item.optLong("time", 0L) > ttlMs) continue
            if (item.optString("key") == key) seen = true
            kept.put(item)
        }
        if (!seen) {
            kept.put(JSONObject().put("key", key).put("time", now))
        }
        val capped = JSONArray()
        val start = maxOf(0, kept.length() - 200)
        for (i in start until kept.length()) {
            capped.put(kept.getJSONObject(i))
        }
        prefs(context).edit().putString(KEY_SCANNED, capped.toString()).apply()
        return !seen
    }

    private fun readPrefsArray(context: Context, key: String): JSONArray {
        val raw = prefs(context).getString(key, null)
        if (raw.isNullOrEmpty()) return JSONArray()
        return try {
            JSONArray(raw)
        } catch (_: Exception) {
            JSONArray()
        }
    }

    private fun trim(array: JSONArray, limit: Int): JSONArray {
        if (array.length() <= limit) return array
        val result = JSONArray()
        for (i in 0 until limit) {
            val item = array.optJSONObject(i) ?: continue
            result.put(item)
        }
        return result
    }

    private fun readArray(file: File, legacyKey: String, context: Context): JSONArray {
        if (file.exists()) {
            try {
                return JSONArray(file.readText())
            } catch (_: Exception) {
                // 文件损坏时退回空列表，下一次写入会覆盖
            }
        }
        val legacy = prefs(context).getString(legacyKey, null)
        if (!legacy.isNullOrEmpty()) {
            val migrated = try {
                JSONArray(legacy)
            } catch (_: Exception) {
                JSONArray()
            }
            writeArray(file, migrated)
            prefs(context).edit().remove(legacyKey).apply()
            return migrated
        }
        return JSONArray()
    }

    private fun writeArray(file: File, array: JSONArray) {
        try {
            val tmp = File(file.parentFile, file.name + ".tmp")
            tmp.writeText(array.toString())
            if (!tmp.renameTo(file)) {
                file.delete()
                if (!tmp.renameTo(file)) {
                    file.writeText(array.toString())
                }
            }
        } catch (_: Exception) {
            // 存储异常不影响监听主流程
        }
    }
}
