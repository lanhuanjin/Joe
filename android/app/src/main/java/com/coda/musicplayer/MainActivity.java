package com.coda.musicplayer;

import android.content.ComponentName;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.media3.session.MediaController;
import androidx.media3.session.SessionToken;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import com.google.common.util.concurrent.ListenableFuture;

public class MainActivity extends BridgeActivity {
    private static volatile int cachedTopDp = 0;
    private static volatile int cachedBottomDp = 0;
    private static volatile int cachedLeftDp = 0;
    private static volatile int cachedRightDp = 0;
    private static volatile boolean lastLightSystemBars = false;

    private ListenableFuture<MediaController> controllerFuture;

    public static int getCachedTopDp() { return cachedTopDp; }
    public static int getCachedBottomDp() { return cachedBottomDp; }
    public static int getCachedLeftDp() { return cachedLeftDp; }
    public static int getCachedRightDp() { return cachedRightDp; }

    public static void applySystemBarAppearance(android.app.Activity activity, boolean isLight) {
        lastLightSystemBars = isLight;
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            try {
                Window window = activity.getWindow();
                if (window == null) return;
                WindowInsetsControllerCompat ctrl = WindowCompat.getInsetsController(window, window.getDecorView());
                if (ctrl != null) {
                    ctrl.setAppearanceLightStatusBars(isLight);
                    ctrl.setAppearanceLightNavigationBars(isLight);
                }
            } catch (Throwable ignored) {
            }
        });
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CodaMediaPlugin.class);
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            window.setAttributes(lp);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }
        applySystemBarAppearance(this, lastLightSystemBars);

        // 先读取系统状态栏高度作为冷启动同步初值，杜绝首帧/切网重载期间 safe-top=0 撞刘海！
        int fallbackStatusDp = readSystemStatusBarHeightDp();
        if (fallbackStatusDp > cachedTopDp) {
            cachedTopDp = fallbackStatusDp;
        }

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView() != null) {
                    WebView wv = bridge.getWebView();
                    wv.evaluateJavascript(
                            "(function(){try{return window.__handleHardwareBack ? window.__handleHardwareBack() : 'exit';}catch(e){return 'exit';}})()",
                            value -> {
                                if (value != null && value.contains("exit")) {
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
                    refreshInsetsFromWindow();
                    applySafeInsetsToWebView(wv);
                    wv.postDelayed(() -> {
                        refreshInsetsFromWindow();
                        applySafeInsetsToWebView(wv);
                    }, 180L);
                    wv.postDelayed(() -> {
                        refreshInsetsFromWindow();
                        applySafeInsetsToWebView(wv);
                    }, 600L);
                }
            });

            View contentRoot = findViewById(android.R.id.content);
            View target = contentRoot != null ? contentRoot : window.getDecorView();
            ViewCompat.setOnApplyWindowInsetsListener(target, (v, insets) -> {
                updateCachedInsets(insets);
                applySafeInsetsToWebView(webView);
                return ViewCompat.onApplyWindowInsets(v, insets);
            });
            ViewCompat.requestApplyInsets(target);
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        // 按 Media3 官方最佳实践绑定 MediaController，双保险确保 MediaSessionService 与系统通知/原子岛稳定在线
        try {
            SessionToken sessionToken = new SessionToken(this, new ComponentName(this, CodaPlaybackService.class));
            controllerFuture = new MediaController.Builder(this, sessionToken).buildAsync();
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        applySystemBarAppearance(this, lastLightSystemBars);
        refreshInsetsFromWindow();
        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView wv = this.bridge.getWebView();
            applySafeInsetsToWebView(wv);
            wv.postDelayed(() -> {
                refreshInsetsFromWindow();
                applySafeInsetsToWebView(wv);
            }, 220L);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            refreshInsetsFromWindow();
            if (this.bridge != null && this.bridge.getWebView() != null) {
                applySafeInsetsToWebView(this.bridge.getWebView());
            }
        }
    }

    @Override
    public void onConfigurationChanged(@NonNull Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        View contentRoot = findViewById(android.R.id.content);
        if (contentRoot != null) {
            ViewCompat.requestApplyInsets(contentRoot);
        }
        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView wv = this.bridge.getWebView();
            wv.postDelayed(() -> {
                refreshInsetsFromWindow();
                applySafeInsetsToWebView(wv);
            }, 120L);
        }
    }

    @Override
    public void onStop() {
        if (controllerFuture != null) {
            try {
                MediaController.releaseFuture(controllerFuture);
            } catch (Exception ignored) {
            }
            controllerFuture = null;
        }
        super.onStop();
    }

    private int readSystemStatusBarHeightDp() {
        try {
            int resId = getResources().getIdentifier("status_bar_height", "dimen", "android");
            if (resId > 0) {
                int px = getResources().getDimensionPixelSize(resId);
                float density = getResources().getDisplayMetrics().density;
                if (density <= 0f) density = 1f;
                return Math.max(0, Math.round(px / density));
            }
        } catch (Throwable ignored) {
        }
        return 0;
    }

    private void refreshInsetsFromWindow() {
        try {
            View contentRoot = findViewById(android.R.id.content);
            View target = contentRoot != null ? contentRoot : getWindow().getDecorView();
            WindowInsetsCompat rootInsets = ViewCompat.getRootWindowInsets(target);
            if (rootInsets != null) {
                updateCachedInsets(rootInsets);
            }
        } catch (Throwable ignored) {
        }
    }

    private void updateCachedInsets(WindowInsetsCompat insets) {
        if (insets == null) return;
        float density = getResources().getDisplayMetrics().density;
        if (density <= 0f) density = 1f;
        // 关键全机型适配：顶部状态栏 + 挖孔/刘海采用 IgnoringVisibility，防止启动过渡、全屏切回或分屏瞬间归零！
        Insets topAndCutout = insets.getInsetsIgnoringVisibility(
                WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.displayCutout()
        );
        Insets navBars = insets.getInsets(
                WindowInsetsCompat.Type.navigationBars() | WindowInsetsCompat.Type.displayCutout()
        );
        int topDp = Math.round(topAndCutout.top / density);
        if (topDp <= 0) {
            topDp = readSystemStatusBarHeightDp();
        }
        int bottomDp = Math.round(navBars.bottom / density);
        int leftDp = Math.round(Math.max(topAndCutout.left, navBars.left) / density);
        int rightDp = Math.round(Math.max(topAndCutout.right, navBars.right) / density);

        if (topDp > 0) cachedTopDp = topDp;
        cachedBottomDp = Math.max(0, bottomDp);
        cachedLeftDp = Math.max(0, leftDp);
        cachedRightDp = Math.max(0, rightDp);
    }

    private void applySafeInsetsToWebView(WebView webView) {
        if (webView == null) return;
        int top = cachedTopDp > 0 ? cachedTopDp : readSystemStatusBarHeightDp();
        int bottom = cachedBottomDp;
        int left = cachedLeftDp;
        int right = cachedRightDp;
        final String script = "(function(){try{"
                + "var r=document.documentElement;"
                + "r.classList.add('is-native-android');"
                + (top > 0 ? ("r.style.setProperty('--safe-top','" + top + "px');") : "")
                + "r.style.setProperty('--safe-bottom','" + bottom + "px');"
                + "r.style.setProperty('--safe-left','" + left + "px');"
                + "r.style.setProperty('--safe-right','" + right + "px');"
                + "}catch(e){}})();";
        webView.post(() -> {
            try {
                webView.evaluateJavascript(script, null);
            } catch (Exception ignored) {
            }
        });
    }
}
