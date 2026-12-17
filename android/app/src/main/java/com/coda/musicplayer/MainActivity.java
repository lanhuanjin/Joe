package com.coda.musicplayer;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CodaMediaPlugin.class);
        super.onCreate(savedInstanceState);

        // 沉浸式边到边显示
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);

        // 确保 WebView 完整开启 JS、DOM 存储与无手势限制音频续播
        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            WebSettings settings = webView.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setAllowFileAccess(true);
            settings.setAllowContentAccess(true);

            // 将系统真实状态栏与底部导航栏高度注入 CSS 变量，兼容所有国产安卓机型 WebView
            View rootView = getWindow().getDecorView();
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, insets) -> {
                Insets bars = insets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                float density = getResources().getDisplayMetrics().density;
                int topDp = Math.round(bars.top / density);
                int bottomDp = Math.round(bars.bottom / density);
                int leftDp = Math.round(bars.left / density);
                int rightDp = Math.round(bars.right / density);
                String js = "document.documentElement.style.setProperty('--android-safe-top','" + topDp + "px');"
                        + "document.documentElement.style.setProperty('--android-safe-bottom','" + bottomDp + "px');"
                        + "document.documentElement.style.setProperty('--android-safe-left','" + leftDp + "px');"
                        + "document.documentElement.style.setProperty('--android-safe-right','" + rightDp + "px');";
                webView.post(() -> webView.evaluateJavascript(js, null));
                return insets;
            });
            ViewCompat.requestApplyInsets(rootView);
        }
    }
}
