package com.xinjigongming.paymonitor

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.text.InputType
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.net.URL

class MainActivity : Activity() {
    private lateinit var statusView: TextView
    private lateinit var urlStatusView: TextView
    private lateinit var logView: TextView
    private lateinit var urlInput: EditText
    private lateinit var secretInput: EditText
    private val handler = Handler(Looper.getMainLooper())
    private val refreshTask = object : Runnable {
        override fun run() {
            refreshPage()
            handler.postDelayed(this, 2000)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val scrollView = ScrollView(this)
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(24), dp(20), dp(32))
        }
        scrollView.addView(content, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        setContentView(scrollView)

        content.addView(text("心迹收款监控", 24f, true))
        content.addView(text("仅监听本机微信、支付宝收款到账通知", 13f).apply {
            setTextColor(Color.GRAY)
            setPadding(0, dp(6), 0, dp(18))
        })

        statusView = text("", 16f, true)
        content.addView(statusView)
        urlStatusView = text("", 12f).apply {
            setTextColor(Color.DKGRAY)
            setPadding(0, dp(8), 0, dp(20))
        }
        content.addView(urlStatusView)

        content.addView(text("回调地址", 14f, true))
        urlInput = EditText(this).apply {
            setSingleLine()
            setText(MonitorStore.getUrl(this@MainActivity))
            hint = MonitorStore.DEFAULT_URL
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
        }
        content.addView(urlInput)

        content.addView(text("回调密钥", 14f, true).apply { setPadding(0, dp(14), 0, 0) })
        secretInput = EditText(this).apply {
            setSingleLine()
            setText(MonitorStore.getSecret(this@MainActivity))
            hint = "请输入 PAY_NOTIFY_SECRET"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        }
        content.addView(secretInput)

        content.addView(button("保存配置") {
            saveConfig()
        })
        content.addView(button("打开通知使用权") {
            openSettings(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        })
        content.addView(button("打开电池优化设置") {
            openSettings(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
        })
        content.addView(button("自启动设置说明") {
            showAutoStartHelp()
        })
        content.addView(button("测试金额解析（不发送网络请求）") {
            testParser()
        })

        content.addView(text("最近 20 条捕获日志", 16f, true).apply {
            setPadding(0, dp(22), 0, dp(8))
        })
        logView = text("暂无捕获日志", 12f).apply {
            setTextColor(Color.DKGRAY)
            setLineSpacing(0f, 1.25f)
        }
        content.addView(logView)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 33)
        }
    }

    override fun onResume() {
        super.onResume()
        MonitorForegroundService.ensureRunning(this)
        refreshPage()
        handler.removeCallbacks(refreshTask)
        handler.postDelayed(refreshTask, 2000)
    }

    override fun onPause() {
        handler.removeCallbacks(refreshTask)
        super.onPause()
    }

    private fun refreshPage() {
        val enabled = isNotificationListenerEnabled()
        statusView.text = if (enabled) "通知监听服务：已开启" else "通知监听服务：未开启"
        statusView.setTextColor(if (enabled) Color.rgb(0, 140, 80) else Color.rgb(210, 45, 45))
        urlStatusView.text = "当前回调：${MonitorStore.getUrl(this)}"
        val logs = MonitorStore.getLogs(this)
        logView.text = if (logs.isEmpty()) {
            "暂无捕获日志"
        } else {
            logs.joinToString("\n\n") { item ->
                val channel = when (item.channel) {
                    "wechat" -> "微信"
                    "alipay" -> "支付宝"
                    else -> item.channel
                }
                val amount = if (item.amount > 0) "¥${PaymentParser.amountYuan(item.amount)}" else "金额未识别"
                "${item.time} · $channel · $amount\n${item.result}"
            }
        }
    }

    private fun isNotificationListenerEnabled(): Boolean {
        val enabled = Settings.Secure.getString(contentResolver, "enabled_notification_listeners") ?: return false
        return enabled.split(':').any {
            ComponentName.unflattenFromString(it)?.packageName == packageName
        }
    }

    private fun saveConfig() {
        val url = urlInput.text.toString().trim()
        val secret = secretInput.text.toString().trim()
        val validUrl = try {
            url.startsWith("https://") && URL(url).host.isNotEmpty()
        } catch (_: Exception) {
            false
        }
        if (!validUrl) {
            Toast.makeText(this, "请输入有效的 HTTPS 回调地址", Toast.LENGTH_SHORT).show()
            return
        }
        if (secret.isEmpty()) {
            Toast.makeText(this, "请输入回调密钥", Toast.LENGTH_SHORT).show()
            return
        }
        MonitorStore.saveConfig(this, url, secret)
        refreshPage()
        Toast.makeText(this, "配置已保存", Toast.LENGTH_SHORT).show()
    }

    private fun openSettings(action: String) {
        try {
            startActivity(Intent(action))
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, "当前系统不支持此设置入口", Toast.LENGTH_SHORT).show()
        }
    }

    private fun showAutoStartHelp() {
        AlertDialog.Builder(this)
            .setTitle("保活设置建议")
            .setMessage("请在系统设置的应用管理中允许本应用自启动、后台运行，并将电池策略设为“不限制”。小米、华为、OPPO、vivo 等系统还需在后台管理中锁定本应用。设置后请重新打开微信或支付宝测试收款通知。")
            .setPositiveButton("知道了", null)
            .show()
    }

    private fun testParser() {
        // 真实单笔收款：必须能通过过滤并解析出金额
        val paymentSamples = listOf(
            "微信支付收款 1.00元" to 100,
            "收款成功，已存入经营账户 ¥12.34" to 1234,
            "二维码收款 6.66" to 666,
            "支付宝到账0.08元" to 8
        )
        val actual = paymentSamples.map { (raw, _) ->
            if (PaymentParser.isSinglePaymentNotification(raw)) PaymentParser.extractAmount(raw) else null
        }
        val paymentsOk = actual == paymentSamples.map { it.second }

        // 汇总 / 日报 / 营销类通知：必须被过滤且解析不出金额
        val summarySamples = listOf(
            "经营收款日报 12月18日 09:37 昨日收款3笔，总计 ¥3.00",
            "经营账本 今日收款 12 笔 共 120.00 元",
            "收款助手提醒：提现免费额度已更新",
            "经营分析 周报 全部报表 汇总"
        )
        val summariesIgnored = summarySamples.all {
            PaymentParser.summaryReason(it) != null &&
                !PaymentParser.isSinglePaymentNotification(it) &&
                PaymentParser.extractAmount(it) == null
        }

        val passed = paymentsOk && summariesIgnored
        MonitorStore.addLog(
            this,
            "测试",
            if (paymentsOk) 100 else 0,
            if (passed) {
                "单笔收款解析通过（${paymentSamples.size} 条），汇总/日报类已全部过滤（${summarySamples.size} 条），未发送任何网络请求"
            } else {
                "解析测试失败：单笔=$actual，汇总过滤=${if (summariesIgnored) "通过" else "失败"}"
            }
        )
        refreshPage()
        Toast.makeText(this, if (passed) "金额解析测试通过" else "金额解析测试失败", Toast.LENGTH_SHORT).show()
    }

    private fun text(value: String, size: Float, bold: Boolean = false): TextView =
        TextView(this).apply {
            text = value
            textSize = size
            setTextColor(if (bold) Color.BLACK else Color.DKGRAY)
            if (bold) setTypeface(typeface, android.graphics.Typeface.BOLD)
        }

    private fun button(label: String, action: () -> Unit): Button =
        Button(this).apply {
            text = label
            setOnClickListener { action() }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = dp(8) }
        }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
