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

        // Android WebView 会绕过部分网页 CSS，直接为图片和文字弹出系统长按菜单。
        // 规则：输入框放行（保留系统长按选择、复制、粘贴），其余全部消费长按。
        WebView webView = getBridge().getWebView();
        webView.setOnLongClickListener(v -> {
            WebView.HitTestResult hitTestResult = webView.getHitTestResult();
            if (hitTestResult == null) {
                return false;
            }
            int type = hitTestResult.getType();
            if (type == WebView.HitTestResult.EDIT_TEXT_TYPE) {
                return false;
            }
            // 图片、气泡文字、链接一律不弹系统菜单；
            // 只拦系统长按行为，不影响 JS 的 touch 事件，前端自定义菜单照常触发。
            return true;
        });
    }
}
