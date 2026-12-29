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
    private static volatile int cachedGestureLeftDp = 24;
    private static volatile int cachedGestureRightDp = 24;
    private static volatile int cachedImeDp = 0;
    private static volatile boolean cachedImeVisible = false;
    private static volatile boolean lastLightSystemBars = false;
    private static volatile String lastFpsMode = "max";
    private static volatile int cachedMaxRefreshHz = 60;

    private ListenableFuture<MediaController> controllerFuture;

    public static int getCachedTopDp() { return cachedTopDp; }
    public static int getCachedBottomDp() { return cachedBottomDp; }
    public static int getCachedLeftDp() { return cachedLeftDp; }
    public static int getCachedRightDp() { return cachedRightDp; }
    public static int getCachedImeDp() { return cachedImeDp; }
    public static boolean isCachedImeVisible() { return cachedImeVisible; }
    public static int getCachedMaxRefreshHz() { return cachedMaxRefreshHz; }

    /**
     * 真正绑定 Android 物理屏幕刷新率（支持 90Hz / 120Hz / 144Hz 满帧解锁，不再被系统默认锁死 60Hz！）
     */
    public static int applyDisplayRefreshRate(android.app.Activity activity, String fpsMode) {
        String safeMode = ("30".equals(fpsMode) || "60".equals(fpsMode)) ? fpsMode : "max";
        lastFpsMode = safeMode;
        if (activity == null) return "30".equals(safeMode) ? 30 : 60;
        int appliedHz = "30".equals(safeMode) ? 30 : 60;
        try {
            android.view.Display display = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                display = activity.getDisplay();
            }
            if (display == null) {
                WindowManager wm = (WindowManager) activity.getSystemService(android.content.Context.WINDOW_SERVICE);
                if (wm != null) display = wm.getDefaultDisplay();
            }
            if (display != null) {
                android.view.Display.Mode cur = display.getMode();
                android.view.Display.Mode[] modes = display.getSupportedModes();
                android.view.Display.Mode chosen = cur;
                float maxHz = cur != null ? cur.getRefreshRate() : 60f;
                if (modes != null && modes.length > 0 && cur != null) {
                    for (android.view.Display.Mode m : modes) {
                        if (m.getPhysicalWidth() == cur.getPhysicalWidth()
                                && m.getPhysicalHeight() == cur.getPhysicalHeight()) {
                            if (m.getRefreshRate() > maxHz) maxHz = m.getRefreshRate();
                            if ("max".equals(safeMode)) {
                                if (m.getRefreshRate() >= chosen.getRefreshRate()) chosen = m;
                            } else if ("60".equals(safeMode)) {
                                if (Math.abs(m.getRefreshRate() - 60f) < Math.abs(chosen.getRefreshRate() - 60f)) chosen = m;
                            } else if ("30".equals(safeMode)) {
                                if (Math.abs(m.getRefreshRate() - 30f) < Math.abs(chosen.getRefreshRate() - 30f)) chosen = m;
                            }
                        }
                    }
                }
                cachedMaxRefreshHz = Math.max(60, Math.round(maxHz));
                final int modeId = chosen != null ? chosen.getModeId() : 0;
                final float targetHz = "30".equals(safeMode) ? 30f : ("60".equals(safeMode) ? 60f : maxHz);
                appliedHz = Math.max(30, Math.round(targetHz));
                activity.runOnUiThread(() -> {
                    try {
                        Window w = activity.getWindow();
                        if (w != null) {
                            WindowManager.LayoutParams lp = w.getAttributes();
                            if (modeId > 0) lp.preferredDisplayModeId = modeId;
                            lp.preferredRefreshRate = targetHz;
                            w.setAttributes(lp);
                        }
                    } catch (Throwable ignored) {
                    }
                });
            }
        } catch (Throwable ignored) {
        }
        return appliedHz;
    }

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
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            window.setStatusBarColor(Color.TRANSPARENT);
            window.setNavigationBarColor(Color.TRANSPARENT);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                window.setStatusBarContrastEnforced(false);
                window.setNavigationBarContrastEnforced(false);
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            window.setAttributes(lp);
            // Android 11–17 由 WindowInsetsCompat.Type.ime() 精确驱动 CSS --ime-bottom，禁止系统把 WebView 整体顶出状态栏或收键盘残留黑底！
            window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = window.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(lp);
        }
        applySystemBarAppearance(this, lastLightSystemBars);
        applyDisplayRefreshRate(this, lastFpsMode);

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
            settings.setTextZoom(100);
            settings.setMediaPlaybackRequiresUserGesture(false);
            try {
                settings.setAllowFileAccess(true);
                settings.setAllowContentAccess(true);
                settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
            } catch (Throwable ignored) {
            }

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
            if (contentRoot != null) {
                contentRoot.setPadding(0, 0, 0, 0);
            }
            ViewCompat.setOnApplyWindowInsetsListener(target, (v, insets) -> {
                if (contentRoot != null && (contentRoot.getPaddingBottom() != 0 || contentRoot.getPaddingTop() != 0)) {
                    contentRoot.setPadding(0, 0, 0, 0);
                }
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
        CodaPlaybackService.setAppForeground(true);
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
        applyDisplayRefreshRate(this, lastFpsMode);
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
        applySystemBarAppearance(this, lastLightSystemBars);
        applyDisplayRefreshRate(this, lastFpsMode);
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
    public void onMultiWindowModeChanged(boolean isInMultiWindowMode, @NonNull Configuration newConfig) {
        super.onMultiWindowModeChanged(isInMultiWindowMode, newConfig);
        // Android 17 (API 37) 大屏/折叠屏强制可调整大小适配：多窗口/分屏切换后立即重算安全区与刷新率
        applySystemBarAppearance(this, lastLightSystemBars);
        applyDisplayRefreshRate(this, lastFpsMode);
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
        CodaPlaybackService.setAppForeground(false);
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
        Insets sysGestures = insets.getInsets(WindowInsetsCompat.Type.systemGestures());
        Insets imeInsets = insets.getInsets(WindowInsetsCompat.Type.ime());
        boolean imeVisibleNow = insets.isVisible(WindowInsetsCompat.Type.ime());
        int topDp = Math.round(topAndCutout.top / density);
        if (topDp <= 0) {
            topDp = readSystemStatusBarHeightDp();
        }
        int bottomDp = Math.round(navBars.bottom / density);
        int leftDp = Math.round(Math.max(topAndCutout.left, navBars.left) / density);
        int rightDp = Math.round(Math.max(topAndCutout.right, navBars.right) / density);
        int rawGestLeftDp = Math.max(0, Math.round(sysGestures.left / density));
        int rawGestRightDp = Math.max(0, Math.round(sysGestures.right / density));
        int imeDp = Math.max(0, Math.round(imeInsets.bottom / density));

        if (topDp > 0) cachedTopDp = topDp;
        cachedBottomDp = Math.max(0, bottomDp);
        cachedLeftDp = Math.max(0, leftDp);
        cachedRightDp = Math.max(0, rightDp);
        cachedGestureLeftDp = rawGestLeftDp > 0 ? Math.max(20, rawGestLeftDp) : 24;
        cachedGestureRightDp = rawGestRightDp > 0 ? Math.max(20, rawGestRightDp) : 24;
        cachedImeVisible = imeVisibleNow && imeDp > 40;
        cachedImeDp = cachedImeVisible ? imeDp : 0;
    }

    private void applySafeInsetsToWebView(WebView webView) {
        if (webView == null) return;
        int top = cachedTopDp > 0 ? cachedTopDp : readSystemStatusBarHeightDp();
        int bottom = cachedBottomDp;
        int left = cachedLeftDp;
        int right = cachedRightDp;
        int gestLeft = Math.max(20, cachedGestureLeftDp);
        int gestRight = Math.max(20, cachedGestureRightDp);
        int ime = cachedImeVisible ? cachedImeDp : 0;
        boolean imeOpen = cachedImeVisible && ime > 40;
        final String script = "(function(){try{"
                + "var r=document.documentElement;"
                + "r.classList.add('is-native-android');"
                + (top > 0 ? ("r.style.setProperty('--safe-top','" + top + "px');") : "")
                + "r.style.setProperty('--safe-bottom','" + bottom + "px');"
                + "r.style.setProperty('--safe-left','" + left + "px');"
                + "r.style.setProperty('--safe-right','" + right + "px');"
                + "r.style.setProperty('--gesture-inset-left','" + gestLeft + "px');"
                + "r.style.setProperty('--gesture-inset-right','" + gestRight + "px');"
                + "r.style.setProperty('--ime-bottom','" + ime + "px');"
                + "r.classList.toggle('ime-open'," + (imeOpen ? "true" : "false") + ");"
                + "if(window.scrollY!==0||window.scrollX!==0){window.scrollTo(0,0);}"
                + "if(typeof window.__onNativeImeChange==='function'){window.__onNativeImeChange(" + (imeOpen ? "true" : "false") + "," + ime + ");}"
                + "}catch(e){}})();";
        webView.post(() -> {
            try {
                webView.evaluateJavascript(script, null);
            } catch (Exception ignored) {
            }
        });
    }
}
