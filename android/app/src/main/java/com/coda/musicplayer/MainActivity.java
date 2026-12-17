package com.coda.musicplayer;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private volatile int lastTopDp = 0;
    private volatile int lastBottomDp = 0;
    private volatile int lastLeftDp = 0;
    private volatile int lastRightDp = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CodaMediaPlugin.class);
        super.onCreate(savedInstanceState);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);

        // 拦截 Android 10+ 物理返回键与全面屏边缘侧滑返回，交由前端分层导航栈逐级返回上一级
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView() != null) {
                    WebView wv = bridge.getWebView();
                    wv.evaluateJavascript(
                            "(function(){try{return window.__handleHardwareBack ? window.__handleHardwareBack() : 'exit';}catch(e){return 'exit';}})()",
                            value -> {
                                if (value != null && value.contains("exit")) {
                                    // 根首页二次返回时退至后台保活，不断开音乐播放
                                    moveTaskToBack(true);
                                }
                            }
                    );
                } else {
                    moveTaskToBack(true);
                }
            }
        });

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setClickable(true);
            webView.setFocusable(true);
            webView.setFocusableInTouchMode(true);

            WebSettings settings = webView.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setAllowFileAccess(true);
            settings.setAllowContentAccess(true);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);

            this.bridge.addWebViewListener(new WebViewListener() {
                @Override
                public void onPageLoaded(WebView wv) {
                    applySafeInsetsToWebView(wv);
                }
            });

            View rootView = getWindow().getDecorView();
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, insets) -> {
                Insets bars = insets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                float density = getResources().getDisplayMetrics().density;
                if (density <= 0f) density = 1f;
                lastTopDp = Math.round(bars.top / density);
                lastBottomDp = Math.round(bars.bottom / density);
                lastLeftDp = Math.round(bars.left / density);
                lastRightDp = Math.round(bars.right / density);
                applySafeInsetsToWebView(webView);
                return insets;
            });
            ViewCompat.requestApplyInsets(rootView);
        }
    }

    private void applySafeInsetsToWebView(WebView webView) {
        if (webView == null) return;
        StringBuilder js = new StringBuilder();
        if (lastTopDp > 0) js.append("document.documentElement.style.setProperty('--safe-top','").append(lastTopDp).append("px');");
        if (lastBottomDp > 0) js.append("document.documentElement.style.setProperty('--safe-bottom','").append(lastBottomDp).append("px');");
        if (lastLeftDp > 0) js.append("document.documentElement.style.setProperty('--safe-left','").append(lastLeftDp).append("px');");
        if (lastRightDp > 0) js.append("document.documentElement.style.setProperty('--safe-right','").append(lastRightDp).append("px');");
        if (js.length() > 0) {
            final String script = js.toString();
            webView.post(() -> {
                try {
                    webView.evaluateJavascript(script, null);
                } catch (Exception ignored) {
                }
            });
        }
    }
}
