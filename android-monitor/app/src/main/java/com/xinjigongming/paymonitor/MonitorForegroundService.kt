package com.xinjigongming.paymonitor

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

/**
 * 前台常驻服务：保证通知监听在息屏 / 后台被系统冻结时尽量存活。
 * onStartCommand 返回 START_STICKY，被系统杀掉后会被尽量重新拉起。
 */
class MonitorForegroundService : Service() {

    override fun onCreate() {
        super.onCreate()
        startAsForeground()
        KeepAliveJobService.schedule(this)
        MonitorStore.addLog(this, LOG_CHANNEL, 0, "前台常驻服务已启动")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startAsForeground()
        KeepAliveJobService.schedule(this)
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    /** 用户从最近任务里划掉 App 时，尽量把自己重新拉起来，避免监听整体消失。 */
    override fun onTaskRemoved(rootIntent: Intent?) {
        MonitorStore.addLog(this, LOG_CHANNEL, 0, "任务被划掉，尝试重新拉起监听服务")
        ensureRunning(this)
        KeepAliveJobService.schedule(this)
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        MonitorStore.addLog(this, LOG_CHANNEL, 0, "前台常驻服务被销毁，等待系统重启")
        super.onDestroy()
    }

    private fun startAsForeground() {
        val manager = getSystemService(NotificationManager::class.java) ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "收款监控服务",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "保障收款监控在后台持续运行"
                setShowBadge(false)
            }
            manager.createNotificationChannel(channel)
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
            .setContentText("心迹收款监控运行中")
            .setContentIntent(pendingIntent)
            .setOngoing(true)
            .setCategory(Notification.CATEGORY_SERVICE)
            .build()

        try {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                )
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
        } catch (e: Exception) {
            MonitorStore.addLog(this, LOG_CHANNEL, 0, "前台服务启动失败：${e.javaClass.simpleName}")
        }
    }

    companion object {
        const val LOG_CHANNEL = "系统"
        private const val CHANNEL_ID = "pay_monitor_foreground"
        private const val NOTIFICATION_ID = 1001

        /** 幂等启动：已启动时重复调用只会再次触发 startForeground，不会崩溃。 */
        fun ensureRunning(context: Context) {
            val intent = Intent(context, MonitorForegroundService::class.java)
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(intent)
                } else {
                    context.startService(intent)
                }
            } catch (e: Exception) {
                try {
                    context.startService(intent)
                } catch (e2: Exception) {
                    MonitorStore.addLog(
                        context,
                        LOG_CHANNEL,
                        0,
                        "启动前台服务失败：${e.javaClass.simpleName}"
                    )
                }
            }
        }
    }
}
