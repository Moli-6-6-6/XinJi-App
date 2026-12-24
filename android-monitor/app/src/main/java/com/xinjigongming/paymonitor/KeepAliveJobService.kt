package com.xinjigongming.paymonitor

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import java.util.concurrent.Executors

/**
 * 15 分钟一次的保活巡检（Android 允许的周期任务下限）。
 * 作用：前台服务被杀后重新拉起 + 把断网 / 被杀期间积压的回调补发出去。
 * 系统在低电量时可能推迟，所以它只是兜底，主力还是前台常驻服务。
 */
class KeepAliveJobService : JobService() {
    private val worker = Executors.newSingleThreadExecutor()

    override fun onStartJob(params: JobParameters?): Boolean {
        val context = applicationContext
        MonitorForegroundService.ensureRunning(context)
        worker.execute {
            try {
                // 巡检时顺手补扫通知栏：监听还活着直接扫，已断开则请求系统重新绑定
                PayNotificationService.inspectNow(context, "15 分钟巡检")
                PayReporter.retryPending(context)
            } catch (_: Exception) {
            }
            jobFinished(params, false)
        }
        return true
    }

    override fun onStopJob(params: JobParameters?): Boolean = true

    override fun onDestroy() {
        worker.shutdown()
        super.onDestroy()
    }

    companion object {
        private const val JOB_ID = 2001
        private const val INTERVAL_MS = 15 * 60 * 1000L

        /** 幂等注册：已注册就跳过。 */
        fun schedule(context: Context) {
            try {
                val scheduler = context.getSystemService(JobScheduler::class.java) ?: return
                if (scheduler.getPendingJob(JOB_ID) != null) return
                val info = JobInfo.Builder(
                    JOB_ID,
                    ComponentName(context, KeepAliveJobService::class.java)
                )
                    .setPeriodic(INTERVAL_MS)
                    .setPersisted(true)
                    .build()
                scheduler.schedule(info)
            } catch (_: Exception) {
                MonitorStore.addLog(context, "系统", 0, "注册 15 分钟巡检任务失败，保活以前台服务为主")
            }
        }
    }
}
