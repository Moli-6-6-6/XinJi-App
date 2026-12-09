package com.xinjigongming.app;

import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private WebView webViewRef;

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
        webViewRef = webView;

        // 关闭 Android 11+ 的内联自动填充提示。
        // 系统会在输入框里嵌一个网站 favicon 小图标（就是 App 图标缩略版），
        // 它不是页面元素、CSS 管不到，只能从 WebView 层整体关掉，连子视图一起排除。
        webView.setImportantForAutofill(
                android.view.View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);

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

    /**
     * 系统文本选择菜单（复制 / 搜索 / 扩选 / 分享）的唯一出口。
     * 轻点、双击选词走的不是长按路径，绕过了 setOnLongClickListener，
     * 只能在这里拦截：非输入框场景直接 finish()，菜单不会留在屏幕上。
     */
    @Override
    public void onActionModeStarted(android.view.ActionMode mode) {
        super.onActionModeStarted(mode);
        try {
            if (webViewRef == null || mode == null) {
                return;
            }
            WebView.HitTestResult hit = webViewRef.getHitTestResult();
            int type = hit == null ? 0 : hit.getType();
            if (type != WebView.HitTestResult.EDIT_TEXT_TYPE) {
                mode.finish();
            }
        } catch (Exception ignored) {
            // 拦截失败时保持系统默认行为，不崩溃、不影响输入框粘贴
        }
    }

    /**
     * 更前面的一道闸：系统文本选择菜单必须先向 Activity 申请创建。
     * 这里对非输入框直接返回 null —— 菜单根本不会被创建，选区手柄也不会出现。
     * 输入框放行，保留长按选择 / 复制 / 粘贴。
     */
    @Override
    public android.view.ActionMode onWindowStartingActionMode(
            android.view.ActionMode.Callback callback) {
        return handleStartActionMode(callback, android.view.ActionMode.TYPE_PRIMARY);
    }

    @Override
    public android.view.ActionMode onWindowStartingActionMode(
            android.view.ActionMode.Callback callback, int type) {
        return handleStartActionMode(callback, type);
    }

    private android.view.ActionMode handleStartActionMode(
            android.view.ActionMode.Callback callback, int type) {
        try {
            if (webViewRef != null) {
                WebView.HitTestResult hit = webViewRef.getHitTestResult();
                int hitType = hit == null ? 0 : hit.getType();
                if (hitType != WebView.HitTestResult.EDIT_TEXT_TYPE) {
                    return null;
                }
            }
        } catch (Exception ignored) {
            // 取不到命中结果就按默认放行，绝不因为拦截导致崩溃
        }
        if (type == android.view.ActionMode.TYPE_PRIMARY) {
            return super.onWindowStartingActionMode(callback);
        }
        return super.onWindowStartingActionMode(callback, type);
    }
}
