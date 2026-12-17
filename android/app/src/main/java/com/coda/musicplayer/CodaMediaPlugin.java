package com.coda.musicplayer;

import android.Manifest;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;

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
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * JoeFree 原生桥接插件（Android 10+）：
 * - 原生无 CORS HTTP 请求（用于聚合全球完整音源 API）
 * - 后台媒体保活与锁屏通知栏同步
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

    /**
     * 原生 HTTP GET（后台线程执行，100% 绕过 WebView CORS 限制，支持自定义请求头）
     */
    @PluginMethod
    public void httpGet(PluginCall call) {
        final String targetUrl = call.getString("url", "");
        if (targetUrl == null || (!targetUrl.startsWith("http://") && !targetUrl.startsWith("https://"))) {
            call.reject("Invalid URL");
            return;
        }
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
                    conn.setRequestMethod("GET");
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

                    status = conn.getResponseCode();
                    if (status == HttpURLConnection.HTTP_MOVED_TEMP
                            || status == HttpURLConnection.HTTP_MOVED_PERM
                            || status == HttpURLConnection.HTTP_SEE_OTHER
                            || status == 307
                            || status == 308) {
                        String loc = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (loc == null || loc.isEmpty()) break;
                        currentUrl = new URL(u, loc).toString();
                        redirects++;
                        continue;
                    }
                    break;
                }

                InputStream is = (status >= 200 && status < 400) ? conn.getInputStream() : conn.getErrorStream();
                String body = "";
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
                        body = new String(baos.toByteArray(), StandardCharsets.UTF_8);
                    }
                }

                JSObject ret = new JSObject();
                ret.put("status", status);
                ret.put("ok", status >= 200 && status < 300);
                ret.put("body", body);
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
                // 合并为单次同步，防止 Android 13/14 连发两次 startForegroundService 引发异常闪退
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
        // 音频播放与音量统一由前端 WebView <audio> 控制，避免原生侧干扰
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
            // 若在后台切换瞬间被 Android 12+ 拦截，安全降级不闪退
        }
    }

    private void syncOverlayIfNeeded(Context ctx) {
        try {
            if (!floatingIslandEnabled || !Settings.canDrawOverlays(ctx)) {
                // 仅在服务真正启动过时才 stopService，绝不在关闭状态调用 startService 引发后台限制崩溃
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
