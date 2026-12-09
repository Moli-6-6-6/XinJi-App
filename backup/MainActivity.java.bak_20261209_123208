package com.xinjigongming.app;

import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // 沉浸式：让 WebView 铺到状态栏 / 导航栏下面。
        // Android 15+ 系统会强制 edge-to-edge，这里显式设置主要是兼容 Android 14 及以下。
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);

        // 图标颜色：前端会按主题动态切换，这里先按深色背景（浅色图标）兜底
        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setAppearanceLightStatusBars(false);
        controller.setAppearanceLightNavigationBars(false);

        // Android WebView 会绕过部分网页 CSS，直接为图片弹出系统长按菜单。
        // 只在命中图片时消费长按；输入框仍可使用系统的选择、复制和粘贴。
        WebView webView = getBridge().getWebView();
        webView.setOnLongClickListener(v -> {
            WebView.HitTestResult hitTestResult = webView.getHitTestResult();
            if (hitTestResult == null) {
                return false;
            }
            int type = hitTestResult.getType();
            return type == WebView.HitTestResult.IMAGE_TYPE
                    || type == WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE;
        });
    }
}
