package com.xinjigongming.paymonitor

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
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
    private const val PREFS = "pay_monitor"
    private const val KEY_URL = "notify_url"
    private const val KEY_SECRET = "notify_secret"
    private const val KEY_LOGS = "capture_logs"
    private const val KEY_PENDING = "pending_posts"

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun getUrl(context: Context): String = prefs(context).getString(KEY_URL, DEFAULT_URL) ?: DEFAULT_URL

    fun getSecret(context: Context): String = prefs(context).getString(KEY_SECRET, "") ?: ""

    fun saveConfig(context: Context, url: String, secret: String) {
        prefs(context).edit().putString(KEY_URL, url).putString(KEY_SECRET, secret).apply()
    }

    @Synchronized
    fun addLog(context: Context, channel: String, amount: Int, result: String) {
        val old = readArray(prefs(context).getString(KEY_LOGS, null))
        val item = JSONObject()
            .put("time", SimpleDateFormat("MM-dd HH:mm:ss", Locale.US).format(Date()))
            .put("channel", channel)
            .put("amount", amount)
            .put("result", result)
        val next = JSONArray()
        next.put(item)
        for (i in 0 until minOf(old.length(), 19)) next.put(old.getJSONObject(i))
        prefs(context).edit().putString(KEY_LOGS, next.toString()).apply()
    }

    fun getLogs(context: Context): List<CaptureLog> {
        val array = readArray(prefs(context).getString(KEY_LOGS, null))
        val result = mutableListOf<CaptureLog>()
        for (i in 0 until array.length()) {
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
    fun getPendingPosts(context: Context): MutableList<PendingPost> {
        val array = readArray(prefs(context).getString(KEY_PENDING, null))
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
        for (post in posts.takeLast(20)) {
            array.put(JSONObject().put("payload", post.payload.toString()).put("attempts", post.attempts))
        }
        prefs(context).edit().putString(KEY_PENDING, array.toString()).apply()
    }

    @Synchronized
    fun enqueue(context: Context, payload: JSONObject, attempts: Int) {
        val posts = getPendingPosts(context)
        posts.add(PendingPost(JSONObject(payload.toString()), attempts))
        savePendingPosts(context, posts)
    }

    private fun readArray(raw: String?): JSONArray {
        if (raw.isNullOrEmpty()) return JSONArray()
        return try {
            JSONArray(raw)
        } catch (_: Exception) {
            JSONArray()
        }
    }
}
