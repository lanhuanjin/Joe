package com.coda.musicplayer;

import android.Manifest;
import android.app.Activity;
import android.app.Dialog;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * JoeFree 原生桥接插件（Android 10+）：
 * - 原生无 CORS HTTP GET/POST（支持返回 Set-Cookie 与二进制 Base64，驱动完整音源 & 官方真扫码登录）
 * - 嵌入式官方网页登录捕获 Cookie（openWebAuth，支持六大平台直接登录自动提取本机凭证）
 * - 后台媒体保活、锁屏通知栏同步、退至后台保活
 * - 安卓全局系统悬浮岛权限与开关控制
 * - 原生 MediaStore 音频下载落盘
 */
@CapacitorPlugin(name = "CodaMedia")
public class CodaMediaPlugin extends Plugin {
    private static final int REQ_POST_NOTIFICATIONS = 1001;
    private static final ExecutorService HTTP_EXECUTOR = Executors.newFixedThreadPool(4);

    private static CodaMediaPlugin activeInstance;
    private static boolean floatingIslandEnabled = false;
    private static boolean overlayRunning = false;
    private static boolean serviceStarted = false;
    private static boolean notificationPermAsked = false;

    private static String lastId = "joefree-track";
    private static String lastTitle = "Black";
    private static String lastArtist = "G-DRAGON/JENNIE";
    private static String lastAlbum = "JoeFree Music";
    private static String lastAudioUrl = "";
    private static boolean lastPlaying = false;

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
        super.handleOnDestroy();
    }

    public static void dispatchMediaAction(String action, long positionMs) {
        CodaMediaPlugin inst = activeInstance;
        if (inst == null) return;
        JSObject payload = new JSObject();
        payload.put("action", action);
        if (positionMs >= 0) {
            payload.put("positionMs", positionMs);
        }
        inst.notifyListeners("mediaAction", payload, true);
    }

    @PluginMethod
    public void moveToBackground(PluginCall call) {
        Activity act = getActivity();
        if (act != null) {
            act.runOnUiThread(() -> {
                try {
                    act.moveTaskToBack(true);
                } catch (Exception ignored) {
                }
            });
        }
        call.resolve();
    }

    /**
     * 原生 HTTP GET/POST（后台线程执行，100% 绕过 WebView CORS 限制，支持 Set-Cookie 与二进制流）
     */
    @PluginMethod
    public void httpGet(PluginCall call) {
        executeNativeHttp(call);
    }

    @PluginMethod
    public void httpRequest(PluginCall call) {
        executeNativeHttp(call);
    }

    private void executeNativeHttp(PluginCall call) {
        final String targetUrl = call.getString("url", "");
        if (targetUrl == null || (!targetUrl.startsWith("http://") && !targetUrl.startsWith("https://"))) {
            call.reject("Invalid URL");
            return;
        }
        final String method = call.getString("method", "GET").toUpperCase();
        final String reqBody = call.getString("body", "");
        final boolean asBinary = Boolean.TRUE.equals(call.getBoolean("binary", false));
        final int timeoutMs = Math.max(2000, Math.min(20000, call.getInt("timeoutMs", 9000)));
        final JSObject headersObj = call.getObject("headers");

        HTTP_EXECUTOR.execute(() -> {
            HttpURLConnection conn = null;
            try {
                String currentUrl = targetUrl;
                int redirects = 0;
                int status = 0;

                while (redirects < 4) {
                    URL u = new URL(currentUrl);
                    conn = (HttpURLConnection) u.openConnection();
                    conn.setRequestMethod(method);
                    conn.setConnectTimeout(timeoutMs);
                    conn.setReadTimeout(timeoutMs);
                    conn.setInstanceFollowRedirects(false);
                    conn.setRequestProperty(
                            "User-Agent",
                            "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"
                    );
                    conn.setRequestProperty("Accept", "application/json, text/plain, */*");

                    if (headersObj != null) {
                        Iterator<String> it = headersObj.keys();
                        while (it.hasNext()) {
                            String k = it.next();
                            String v = headersObj.getString(k);
                            if (v != null) {
                                conn.setRequestProperty(k, v);
                            }
                        }
                    }

                    if ("POST".equals(method)) {
                        conn.setDoOutput(true);
                        byte[] outBytes = (reqBody != null ? reqBody : "").getBytes(StandardCharsets.UTF_8);
                        conn.setFixedLengthStreamingMode(outBytes.length);
                        try (OutputStream os = conn.getOutputStream()) {
                            if (outBytes.length > 0) os.write(outBytes);
                            os.flush();
                        }
                    }

                    status = conn.getResponseCode();
                    if ("GET".equals(method) && (status == HttpURLConnection.HTTP_MOVED_TEMP
                            || status == HttpURLConnection.HTTP_MOVED_PERM
                            || status == HttpURLConnection.HTTP_SEE_OTHER
                            || status == 307
                            || status == 308)) {
                        String loc = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (loc == null || loc.isEmpty()) break;
                        currentUrl = new URL(u, loc).toString();
                        redirects++;
                        continue;
                    }
                    break;
                }

                // 汇总所有 Set-Cookie（用于官方扫码登录后提取 MUSIC_U / qrsig 等凭证）
                StringBuilder cookieBuilder = new StringBuilder();
                Map<String, List<String>> respHeaders = conn.getHeaderFields();
                if (respHeaders != null) {
                    for (Map.Entry<String, List<String>> entry : respHeaders.entrySet()) {
                        if (entry.getKey() != null && "Set-Cookie".equalsIgnoreCase(entry.getKey()) && entry.getValue() != null) {
                            for (String c : entry.getValue()) {
                                String pair = c.split(";", 2)[0].trim();
                                if (!pair.isEmpty()) {
                                    if (cookieBuilder.length() > 0) cookieBuilder.append("; ");
                                    cookieBuilder.append(pair);
                                }
                            }
                        }
                    }
                }

                InputStream is = (status >= 200 && status < 400) ? conn.getInputStream() : conn.getErrorStream();
                byte[] rawBytes = new byte[0];
                if (is != null) {
                    try (InputStream stream = is; ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
                        byte[] buf = new byte[8192];
                        int n;
                        int total = 0;
                        int maxBytes = 2 * 1024 * 1024;
                        while ((n = stream.read(buf)) != -1) {
                            total += n;
                            if (total > maxBytes) break;
                            baos.write(buf, 0, n);
                        }
                        rawBytes = baos.toByteArray();
                    }
                }

                JSObject ret = new JSObject();
                ret.put("status", status);
                ret.put("ok", status >= 200 && status < 300);
                ret.put("cookies", cookieBuilder.toString());
                if (asBinary) {
                    ret.put("base64", Base64.encodeToString(rawBytes, Base64.NO_WRAP));
                    ret.put("body", "");
                } else {
                    ret.put("body", new String(rawBytes, StandardCharsets.UTF_8));
                }
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("HTTP request failed: " + e.getMessage());
            } finally {
                if (conn != null) {
                    try {
                        conn.disconnect();
                    } catch (Exception ignored) {
                    }
                }
            }
        });
    }

    /**
     * 嵌入式官方网页登录弹窗 + 自动提取本机 Cookie 凭证（支持六大音乐平台真实登录）
     */
    @PluginMethod
    public void openWebAuth(PluginCall call) {
        final String loginUrl = call.getString("url", "");
        final String cookieDomain = call.getString("cookieDomain", loginUrl);
        final String title = call.getString("title", "官方账号登录");
        if (loginUrl == null || !loginUrl.startsWith("http")) {
            call.reject("Invalid login URL");
            return;
        }
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("No active Activity");
            return;
        }

        activity.runOnUiThread(() -> {
            try {
                final Dialog dialog = new Dialog(activity, android.R.style.Theme_DeviceDefault_NoActionBar);
                dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);

                LinearLayout root = new LinearLayout(activity);
                root.setOrientation(LinearLayout.VERTICAL);
                root.setBackgroundColor(Color.parseColor("#0d0e13"));

                // 顶部工具栏：取消 | 平台名 | 导入凭证
                LinearLayout topBar = new LinearLayout(activity);
                topBar.setOrientation(LinearLayout.HORIZONTAL);
                topBar.setGravity(Gravity.CENTER_VERTICAL);
                topBar.setBackgroundColor(Color.parseColor("#16171f"));
                int padH = dp(activity, 12);
                int padV = dp(activity, 10);
                topBar.setPadding(padH, dp(activity, 36), padH, padV);

                Button cancelBtn = new Button(activity);
                cancelBtn.setText("返回");
                cancelBtn.setTextColor(Color.WHITE);
                cancelBtn.setBackgroundColor(Color.TRANSPARENT);
                cancelBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);

                TextView titleView = new TextView(activity);
                titleView.setText(title);
                titleView.setTextColor(Color.WHITE);
                titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
                titleView.setGravity(Gravity.CENTER);
                LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
                titleView.setLayoutParams(titleLp);

                Button doneBtn = new Button(activity);
                doneBtn.setText("我已登录·导入");
                doneBtn.setTextColor(Color.parseColor("#38bdf8"));
                doneBtn.setBackgroundColor(Color.TRANSPARENT);
                doneBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);

                topBar.addView(cancelBtn);
                topBar.addView(titleView);
                topBar.addView(doneBtn);
                root.addView(topBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

                WebView authWebView = new WebView(activity);
                WebSettings ws = authWebView.getSettings();
                ws.setJavaScriptEnabled(true);
                ws.setDomStorageEnabled(true);
                ws.setDatabaseEnabled(true);
                ws.setUseWideViewPort(true);
                ws.setLoadWithOverviewMode(true);
                ws.setSupportMultipleWindows(false);

                CookieManager cm = CookieManager.getInstance();
                cm.setAcceptCookie(true);
                cm.setAcceptThirdPartyCookies(authWebView, true);

                authWebView.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                        Uri uri = request.getUrl();
                        String scheme = uri != null ? uri.getScheme() : "";
                        if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) {
                            return false;
                        }
                        // 允许拉起已安装的官方 App（如网易云/QQ/酷狗 App 快捷授权）
                        try {
                            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            activity.startActivity(intent);
                        } catch (Exception ignored) {
                        }
                        return true;
                    }
                });

                root.addView(authWebView, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
                dialog.setContentView(root);

                final boolean[] settled = {false};
                cancelBtn.setOnClickListener(v -> {
                    if (!settled[0]) {
                        settled[0] = true;
                        JSObject ret = new JSObject();
                        ret.put("cancelled", true);
                        ret.put("cookies", "");
                        call.resolve(ret);
                    }
                    dialog.dismiss();
                });

                doneBtn.setOnClickListener(v -> {
                    if (!settled[0]) {
                        settled[0] = true;
                        cm.flush();
                        String curUrl = authWebView.getUrl();
                        String c1 = curUrl != null ? cm.getCookie(curUrl) : "";
                        String c2 = cookieDomain != null ? cm.getCookie(cookieDomain) : "";
                        String c3 = cm.getCookie(loginUrl);
                        String merged = mergeCookies(c1, c2, c3);
                        JSObject ret = new JSObject();
                        ret.put("cancelled", false);
                        ret.put("cookies", merged);
                        ret.put("finalUrl", curUrl != null ? curUrl : loginUrl);
                        call.resolve(ret);
                    }
                    dialog.dismiss();
                });

                dialog.setOnDismissListener(d -> {
                    try {
                        authWebView.stopLoading();
                        authWebView.destroy();
                    } catch (Exception ignored) {
                    }
                    if (!settled[0]) {
                        settled[0] = true;
                        JSObject ret = new JSObject();
                        ret.put("cancelled", true);
                        ret.put("cookies", "");
                        call.resolve(ret);
                    }
                });

                authWebView.loadUrl(loginUrl);
                dialog.show();
            } catch (Exception e) {
                call.reject("Web auth failed: " + e.getMessage());
            }
        });
    }

    private String mergeCookies(String... list) {
        StringBuilder sb = new StringBuilder();
        for (String s : list) {
            if (s != null && !s.trim().isEmpty()) {
                if (sb.length() > 0) sb.append("; ");
                sb.append(s.trim());
            }
        }
        return sb.toString();
    }

    private int dp(Context ctx, int val) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                val,
                ctx.getResources().getDisplayMetrics()
        ));
    }

    @PluginMethod
    public void syncTrack(PluginCall call) {
        try {
            Context ctx = getContext();
            lastId = call.getString("id", "joefree-track");
            lastTitle = call.getString("title", "JoeFree");
            lastArtist = call.getString("artist", "");
            lastAlbum = call.getString("album", "JoeFree Music");
            lastAudioUrl = call.getString("audioUrl", "");
            String artwork = call.getString("artwork", "");

            CodaPlaybackService.setPendingArtwork(artwork);

            if (serviceStarted || lastPlaying) {
                startOrUpdatePlaybackService(ctx, CodaPlaybackService.ACTION_SYNC_ALL);
            }
            syncOverlayIfNeeded(ctx);
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void setPlaybackState(PluginCall call) {
        try {
            Context ctx = getContext();
            lastPlaying = Boolean.TRUE.equals(call.getBoolean("isPlaying", false));

            if (lastPlaying) {
                requestNotificationPermissionOnce();
                serviceStarted = true;
                startOrUpdatePlaybackService(ctx, CodaPlaybackService.ACTION_SYNC_ALL);
            } else if (serviceStarted) {
                startOrUpdatePlaybackService(ctx, CodaPlaybackService.ACTION_SYNC_STATE);
            }
            syncOverlayIfNeeded(ctx);
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void setVolume(PluginCall call) {
        call.resolve();
    }

    @PluginMethod
    public void saveAudioFile(PluginCall call) {
        String filename = call.getString("filename", "joefree-track.mp3");
        String mimeType = call.getString("mimeType", "audio/mpeg");
        String base64Data = call.getString("base64", "");
        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("Empty audio payload");
            return;
        }
        try {
            byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
            Context ctx = getContext();
            ContentResolver resolver = ctx.getContentResolver();
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
            values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/JoeFree");
            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) {
                call.reject("Failed to create download entry");
                return;
            }
            try (OutputStream os = resolver.openOutputStream(uri)) {
                if (os != null) {
                    os.write(bytes);
                    os.flush();
                }
            }
            JSObject ret = new JSObject();
            ret.put("savedPath", "Download/JoeFree/" + filename);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Save failed: " + e.getMessage());
        }
    }

    @PluginMethod
    public void setFloatingIslandEnabled(PluginCall call) {
        try {
            Context ctx = getContext();
            floatingIslandEnabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
            syncOverlayIfNeeded(ctx);
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void checkOverlayPermission(PluginCall call) {
        boolean granted = false;
        try {
            granted = Settings.canDrawOverlays(getContext());
        } catch (Exception ignored) {
        }
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("enabled", floatingIslandEnabled && granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestOverlayPermission(PluginCall call) {
        try {
            Context ctx = getContext();
            if (!Settings.canDrawOverlays(ctx)) {
                Intent intent = new Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + ctx.getPackageName())
                );
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    private void requestNotificationPermissionOnce() {
        if (notificationPermAsked) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            Activity activity = getActivity();
            if (activity != null && ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                notificationPermAsked = true;
                try {
                    ActivityCompat.requestPermissions(
                            activity,
                            new String[]{Manifest.permission.POST_NOTIFICATIONS},
                            REQ_POST_NOTIFICATIONS
                    );
                } catch (Exception ignored) {
                }
            }
        }
    }

    private void startOrUpdatePlaybackService(Context ctx, String action) {
        try {
            Intent serviceIntent = new Intent(ctx, CodaPlaybackService.class);
            serviceIntent.setAction(action);
            serviceIntent.putExtra("id", lastId);
            serviceIntent.putExtra("title", lastTitle);
            serviceIntent.putExtra("artist", lastArtist);
            serviceIntent.putExtra("album", lastAlbum);
            serviceIntent.putExtra("audioUrl", lastAudioUrl);
            serviceIntent.putExtra("isPlaying", lastPlaying);
            ContextCompat.startForegroundService(ctx, serviceIntent);
        } catch (Exception ignored) {
        }
    }

    private void syncOverlayIfNeeded(Context ctx) {
        try {
            if (!floatingIslandEnabled || !Settings.canDrawOverlays(ctx)) {
                if (overlayRunning) {
                    ctx.stopService(new Intent(ctx, FloatingIslandOverlayService.class));
                    overlayRunning = false;
                }
                return;
            }
            Intent showIntent = new Intent(ctx, FloatingIslandOverlayService.class);
            showIntent.setAction(FloatingIslandOverlayService.ACTION_UPDATE);
            showIntent.putExtra("title", lastTitle);
            showIntent.putExtra("artist", lastArtist);
            showIntent.putExtra("isPlaying", lastPlaying);
            ctx.startService(showIntent);
            overlayRunning = true;
        } catch (Exception ignored) {
            overlayRunning = false;
        }
    }
}
