package com.xinjigongming.paymonitor

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * 开机 / 应用更新后重新拉起监听服务并补发队列。
 * OPPO、vivo、小米等机型必须先在系统里允许本应用「自启动」，这个广播才会到达。
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action != Intent.ACTION_BOOT_COMPLETED &&
            action != Intent.ACTION_MY_PACKAGE_REPLACED &&
            action != QUICKBOOT_ACTION
        ) {
            return
        }
        val appContext = context.applicationContext
        MonitorStore.addLog(appContext, "系统", 0, "收到 ${action.substringAfterLast('.')}，恢复监听与补发队列")
        MonitorForegroundService.ensureRunning(appContext)
        KeepAliveJobService.schedule(appContext)

        // 补发可能要发几次网络请求，用 goAsync 延长广播生命周期
        val pendingResult = goAsync()
        Thread {
            try {
                PayReporter.retryPending(appContext)
            } catch (_: Exception) {
            } finally {
                pendingResult.finish()
            }
        }.start()
    }

    companion object {
        private const val QUICKBOOT_ACTION = "android.intent.action.QUICKBOOT_POWERON"
    }
}
