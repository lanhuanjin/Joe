package com.coda.musicplayer;

import android.Manifest;
import android.app.Activity;
import android.app.Dialog;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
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

import androidx.activity.result.ActivityResult;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * JoeFree 原生桥接插件（Android 10+）：
 * - 原生无 CORS HTTP GET/POST（驱动全球完整音源 & 官方真扫码登录）
 * - 嵌入式官方网页登录捕获 Cookie（openWebAuth）
 * - 锁屏/通知中心真实进度条同步（positionMs / durationMs）
 * - 应用内自动下载 GitHub 最新版 APK 并唤起系统安装器一键覆盖升级（downloadAndInstallApk）
 * - vivo OriginOS 6 真·系统原生原子岛（Shizuku 一次注册 + 可通过 shell 身份用完自动关闭调试开关）
 * - 原生 MediaStore 音频下载落盘
 */
@CapacitorPlugin(name = "CodaMedia")
public class CodaMediaPlugin extends Plugin {
    private static final int REQ_POST_NOTIFICATIONS = 1001;
    private static final ExecutorService HTTP_EXECUTOR = Executors.newFixedThreadPool(4);
    private static final ExecutorService VAULT_IO_EXECUTOR = Executors.newSingleThreadExecutor();

    private static CodaMediaPlugin activeInstance;
    private static boolean serviceStarted = false;
    private static boolean notificationPermAsked = false;

    private static String lastId = "joefree-track";
    private static String lastTitle = "Black";
    private static String lastArtist = "G-DRAGON/JENNIE";
    private static String lastAlbum = "JoeFree Music";
    private static String lastAudioUrl = "";
    private static String lastArtworkUrl = "";
    private static long lastPositionMs = 0L;
    private static long lastDurationMs = 204000L;
    private static boolean lastPlaying = false;
    private static int lastSmartTransitionSec = 0;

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

    private static void safeStartService(Context ctx, Intent intent, boolean preferForeground) {
        try {
            if (preferForeground && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ContextCompat.startForegroundService(ctx, intent);
            } else {
                ctx.startService(intent);
            }
        } catch (Throwable t) {
            // Android 12–17 (API 31–37) 后台禁止拉起 FGS 时，仅在服务已运行或非强前台指令时安全回退，绝不崩进程
            if (CodaPlaybackService.isServiceAlive() || !preferForeground) {
                try {
                    ctx.startService(intent);
                } catch (Throwable ignored) {
                }
            }
        }
    }

    public static void dispatchPlaybackTick(
            String trackId,
            boolean isPlaying,
            boolean isBuffering,
            long positionMs,
            long durationMs,
            boolean ended,
            String errorMsg,
            int audioBitrate,
            int sampleRate,
            String audioMime,
            String crossfadedToId,
            long ackClientSeq,
            long nativeSeq,
            boolean needsRehydrate,
            boolean stalled
    ) {
        CodaMediaPlugin inst = activeInstance;
        if (inst == null) return;
        JSObject payload = new JSObject();
        payload.put("trackId", trackId != null ? trackId : "");
        payload.put("isPlaying", isPlaying);
        payload.put("isBuffering", isBuffering);
        payload.put("positionMs", positionMs);
        payload.put("durationMs", durationMs);
        payload.put("ended", ended);
        payload.put("ackClientSeq", ackClientSeq);
        payload.put("nativeSeq", nativeSeq);
        if (needsRehydrate) payload.put("needsRehydrate", true);
        if (stalled) payload.put("stalled", true);
        if (audioBitrate > 0) payload.put("audioBitrate", audioBitrate);
        if (sampleRate > 0) payload.put("sampleRate", sampleRate);
        if (audioMime != null && !audioMime.isEmpty()) payload.put("audioMime", audioMime);
        if (crossfadedToId != null && !crossfadedToId.isEmpty()) payload.put("crossfadedToId", crossfadedToId);
        if (errorMsg != null && !errorMsg.isEmpty()) {
            payload.put("error", errorMsg);
        }
        inst.notifyListeners("playbackTick", payload, true);
    }

    public static void dispatchSpectrumFrame(float[] bands, float rmsDb) {
        dispatchSpectrumFrame(bands, rmsDb, 850);
    }

    public static void dispatchSpectrumFrame(float[] bands, float rmsDb, int audioDelayMs) {
        if (!CodaPlaybackService.isAppForegroundStatic()) return;
        CodaMediaPlugin inst = activeInstance;
        if (inst == null || bands == null) return;
        try {
            JSObject payload = new JSObject();
            JSArray arr = new JSArray();
            for (float v : bands) {
                double d = Math.round(v * 1000f) / 1000.0;
                arr.put(Double.isFinite(d) ? d : 0.0);
            }
            double safeRms = Math.round(rmsDb * 10f) / 10.0;
            payload.put("bands", arr);
            payload.put("rmsDb", Double.isFinite(safeRms) ? safeRms : -60.0);
            payload.put("audioDelayMs", Math.max(120, Math.min(1600, audioDelayMs)));
            inst.notifyListeners("spectrumFrame", payload, false);
        } catch (Exception ignored) {
        }
    }

    /**
     * 原生 Media3 ExoPlayer 播放单曲（真正驱动 Android 10–16 系统媒体卡片、锁屏实时进度条与 vivo 原子岛）
     */
    @PluginMethod
    public void nativePlayTrack(PluginCall call) {
        try {
            Context ctx = getContext();
            String url = call.getString("url", "");
            if (url == null || !url.startsWith("http")) {
                call.reject("Invalid audio URL");
                return;
            }
            requestNotificationPermissionOnce();
            lastId = call.getString("id", "joefree-track");
            lastTitle = call.getString("title", "JoeFree");
            lastArtist = call.getString("artist", "");
            lastAlbum = call.getString("album", "JoeFree Music");
            lastAudioUrl = url;
            lastPlaying = true;
            String artwork = call.getString("artwork", "");
            String referer = call.getString("referer", "");
            String userAgent = call.getString("userAgent", "");
            Integer startPos = call.getInt("startPositionMs", 0);
            Integer durMs = call.getInt("durationMs", 210000);
            Double vol = call.getDouble("volume", 1.0);
            lastArtworkUrl = artwork != null ? artwork : "";
            if (durMs != null && durMs > 1000) lastDurationMs = durMs.longValue();

            Intent i = new Intent(ctx, CodaPlaybackService.class);
            i.setAction(CodaPlaybackService.ACTION_PLAY_URL);
            i.putExtra("id", lastId);
            i.putExtra("title", lastTitle);
            i.putExtra("artist", lastArtist);
            i.putExtra("album", lastAlbum);
            i.putExtra("url", url);
            i.putExtra("artwork", lastArtworkUrl);
            if (referer != null && !referer.isEmpty()) i.putExtra("referer", referer);
            if (userAgent != null && !userAgent.isEmpty()) i.putExtra("userAgent", userAgent);
            i.putExtra("startPositionMs", startPos != null ? startPos.longValue() : 0L);
            i.putExtra("durationMs", lastDurationMs);
            i.putExtra("volume", vol != null ? vol.floatValue() : 1.0f);
            long clientSeq = call.getData() != null ? call.getData().optLong("clientSeq", 0L) : 0L;
            i.putExtra("liked", Boolean.TRUE.equals(call.getBoolean("liked", false)));
            i.putExtra("smartTransitionSec", lastSmartTransitionSec);
            i.putExtra("clientSeq", clientSeq);
            safeStartService(ctx, i, true);
            serviceStarted = true;
            call.resolve();
        } catch (Exception e) {
            call.reject("nativePlayTrack failed: " + e.getMessage());
        }
    }

    @PluginMethod
    public void nativePreloadNextTrack(PluginCall call) {
        try {
            if (!serviceStarted) {
                call.resolve();
                return;
            }
            String url = call.getString("url", "");
            if (url == null || !url.startsWith("http")) {
                call.resolve();
                return;
            }
            Context ctx = getContext();
            Intent i = new Intent(ctx, CodaPlaybackService.class);
            i.setAction(CodaPlaybackService.ACTION_PRELOAD_NEXT);
            i.putExtra("id", call.getString("id", ""));
            i.putExtra("title", call.getString("title", "JoeFree"));
            i.putExtra("artist", call.getString("artist", ""));
            i.putExtra("album", call.getString("album", "JoeFree Music"));
            i.putExtra("url", url);
            i.putExtra("artwork", call.getString("artwork", ""));
            String preRef = call.getString("referer", "");
            String preUa = call.getString("userAgent", "");
            if (preRef != null && !preRef.isEmpty()) i.putExtra("referer", preRef);
            if (preUa != null && !preUa.isEmpty()) i.putExtra("userAgent", preUa);
            Integer durMs = call.getInt("durationMs", 210000);
            i.putExtra("durationMs", durMs != null ? durMs.longValue() : 210000L);
            ctx.startService(i);
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void nativeSetLiked(PluginCall call) {
        try {
            if (serviceStarted) {
                Context ctx = getContext();
                Intent i = new Intent(ctx, CodaPlaybackService.class);
                i.setAction(CodaPlaybackService.ACTION_SET_LIKED);
                i.putExtra("liked", Boolean.TRUE.equals(call.getBoolean("liked", false)));
                ctx.startService(i);
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void nativeSetPlayMode(PluginCall call) {
        try {
            if (serviceStarted) {
                Context ctx = getContext();
                Intent i = new Intent(ctx, CodaPlaybackService.class);
                i.setAction(CodaPlaybackService.ACTION_SET_PLAY_MODE);
                i.putExtra("mode", call.getString("mode", "loop"));
                ctx.startService(i);
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void nativeSyncQueue(PluginCall call) {
        try {
            String payload = call.getString("payload", "");
            if (payload != null && !payload.isEmpty()) {
                CodaPlaybackService.setPendingQueuePayload(payload);
                if (serviceStarted || CodaPlaybackService.isServiceAlive()) {
                    Context ctx = getContext();
                    Intent i = new Intent(ctx, CodaPlaybackService.class);
                    i.setAction(CodaPlaybackService.ACTION_SYNC_QUEUE);
                    safeStartService(ctx, i, false);
                }
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void getBatteryOptimizationStatus(PluginCall call) {
        JSObject ret = new JSObject();
        boolean ignoring = false;
        try {
            Context ctx = getContext();
            PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            if (pm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                ignoring = pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
            } else {
                ignoring = true;
            }
        } catch (Throwable ignored) {
        }
        ret.put("ignoring", ignoring);
        ret.put("manufacturer", Build.MANUFACTURER != null ? Build.MANUFACTURER : "");
        call.resolve(ret);
    }

    @PluginMethod
    public void requestIgnoreBatteryOptimizations(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            Context ctx = getContext();
            PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            if (pm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && pm.isIgnoringBatteryOptimizations(ctx.getPackageName())) {
                ret.put("ignoring", true);
                ret.put("opened", false);
                call.resolve(ret);
                return;
            }
            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            intent.setData(Uri.parse("package:" + ctx.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            ret.put("ignoring", false);
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Throwable e) {
            boolean openedFallback = tryOpenOemBackgroundBatteryPage(getContext());
            if (!openedFallback) {
                try {
                    Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                    fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(fallback);
                    openedFallback = true;
                } catch (Throwable ignored) {
                }
            }
            ret.put("ignoring", false);
            ret.put("opened", openedFallback);
            call.resolve(ret);
        }
    }

    private boolean tryOpenOemBackgroundBatteryPage(Context ctx) {
        String brand = ((Build.MANUFACTURER != null ? Build.MANUFACTURER : "") + " " + (Build.BRAND != null ? Build.BRAND : "")).toLowerCase();
        String[][] candidates;
        if (brand.contains("vivo") || brand.contains("iqoo")) {
            candidates = new String[][]{
                    {"com.iqoo.powersaving", "com.iqoo.powersaving.PowerSavingManagerActivity"},
                    {"com.vivo.abe", "com.vivo.applicationbehaviorengine.ui.ExcessivePowerManagerActivity"}
            };
        } else if (brand.contains("xiaomi") || brand.contains("redmi") || brand.contains("poco")) {
            candidates = new String[][]{
                    {"com.miui.powerkeeper", "com.miui.powerkeeper.ui.HiddenAppsConfigActivity"},
                    {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"}
            };
        } else if (brand.contains("oppo") || brand.contains("oneplus") || brand.contains("realme")) {
            candidates = new String[][]{
                    {"com.coloros.oppoguardelf", "com.coloros.powermanager.fuelgaue.PowerUsageModelActivity"},
                    {"com.oplus.battery", "com.oplus.powermanager.fuelgaue.PowerUsageModelActivity"}
            };
        } else if (brand.contains("huawei") || brand.contains("honor")) {
            candidates = new String[][]{
                    {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
                    {"com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity"}
            };
        } else {
            return false;
        }
        for (String[] pair : candidates) {
            try {
                Intent i = new Intent();
                i.setClassName(pair[0], pair[1]);
                i.putExtra("package_name", ctx.getPackageName());
                i.putExtra("package_label", "JoeFree");
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
                return true;
            } catch (Throwable ignored) {
            }
        }
        return false;
    }

    @PluginMethod
    public void nativeClearPreload(PluginCall call) {
        try {
            if (serviceStarted) {
                Context ctx = getContext();
                Intent i = new Intent(ctx, CodaPlaybackService.class);
                i.setAction(CodaPlaybackService.ACTION_CLEAR_PRELOAD);
                ctx.startService(i);
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void setSmartTransition(PluginCall call) {
        try {
            Context ctx = getContext();
            Integer sec = call.getInt("durationSec", 0);
            lastSmartTransitionSec = sec != null ? Math.max(-1, Math.min(12, sec)) : 0;
            Intent i = new Intent(ctx, CodaPlaybackService.class);
            i.setAction(CodaPlaybackService.ACTION_SET_SMART_TRANSITION);
            i.putExtra("durationSec", lastSmartTransitionSec);
            if (serviceStarted) {
                ctx.startService(i);
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void setTransitionLyricHints(PluginCall call) {
        try {
            Context ctx = getContext();
            if (serviceStarted) {
                Intent i = new Intent(ctx, CodaPlaybackService.class);
                i.setAction(CodaPlaybackService.ACTION_SET_TRANSITION_LYRIC_HINTS);
                String tId = call.getString("trackId", "");
                String nId = call.getString("nextTrackId", "");
                Integer lastEnd = call.getInt("lastLyricEndMs", 0);
                Integer nextStart = call.getInt("nextFirstLyricStartMs", 0);
                if (tId != null && !tId.isEmpty()) i.putExtra("trackId", tId);
                if (lastEnd != null && lastEnd > 0) i.putExtra("lastLyricEndMs", (long) lastEnd);
                if (nId != null && !nId.isEmpty()) i.putExtra("nextTrackId", nId);
                if (nextStart != null && nextStart >= 0) i.putExtra("nextFirstLyricStartMs", (long) nextStart);
                ctx.startService(i);
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void nativeSetPlaying(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            Context ctx = getContext();
            boolean playing = Boolean.TRUE.equals(call.getBoolean("isPlaying", false));
            long clientSeq = call.getData() != null ? call.getData().optLong("clientSeq", 0L) : 0L;
            lastPlaying = playing;
            boolean alive = CodaPlaybackService.isServiceAlive();
            if (alive) {
                Intent i = new Intent(ctx, CodaPlaybackService.class);
                i.setAction(CodaPlaybackService.ACTION_SET_PLAYING);
                i.putExtra("isPlaying", playing);
                i.putExtra("clientSeq", clientSeq);
                safeStartService(ctx, i, playing);
                serviceStarted = true;
                ret.put("serviceAlive", true);
                ret.put("accepted", true);
            } else {
                serviceStarted = false;
                ret.put("serviceAlive", false);
                ret.put("accepted", false);
            }
        } catch (Exception e) {
            ret.put("serviceAlive", false);
            ret.put("accepted", false);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void getPlaybackSnapshot(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            Bundle snap = CodaPlaybackService.getLiveSnapshot();
            ret.put("serviceAlive", snap.getBoolean("serviceAlive", false));
            ret.put("hasTrack", snap.getBoolean("hasTrack", false));
            ret.put("trackId", snap.getString("trackId", ""));
            ret.put("isPlaying", snap.getBoolean("isPlaying", false));
            ret.put("isBuffering", snap.getBoolean("isBuffering", false));
            ret.put("hasError", snap.getBoolean("hasError", false));
            ret.put("ended", snap.getBoolean("ended", false));
            ret.put("stalled", snap.getBoolean("stalled", false));
            ret.put("positionMs", snap.getLong("positionMs", 0L));
            ret.put("durationMs", snap.getLong("durationMs", 0L));
            ret.put("nativeSeq", snap.getLong("nativeSeq", 0L));
            ret.put("ackClientSeq", snap.getLong("ackClientSeq", 0L));
        } catch (Exception ignored) {
            ret.put("serviceAlive", false);
            ret.put("hasTrack", false);
            ret.put("isPlaying", false);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void getSafeAreaInsets(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            int top = MainActivity.getCachedTopDp();
            if (top <= 0) {
                Context ctx = getContext();
                int resId = ctx.getResources().getIdentifier("status_bar_height", "dimen", "android");
                if (resId > 0) {
                    int px = ctx.getResources().getDimensionPixelSize(resId);
                    float density = ctx.getResources().getDisplayMetrics().density;
                    if (density <= 0f) density = 1f;
                    top = Math.max(0, Math.round(px / density));
                }
            }
            ret.put("top", Math.max(0, top));
            ret.put("bottom", Math.max(0, MainActivity.getCachedBottomDp()));
            ret.put("left", Math.max(0, MainActivity.getCachedLeftDp()));
            ret.put("right", Math.max(0, MainActivity.getCachedRightDp()));
            ret.put("imeBottom", Math.max(0, MainActivity.getCachedImeDp()));
            ret.put("imeOpen", MainActivity.isCachedImeVisible());
        } catch (Exception ignored) {
            ret.put("top", 0);
            ret.put("bottom", 0);
            ret.put("left", 0);
            ret.put("right", 0);
            ret.put("imeBottom", 0);
            ret.put("imeOpen", false);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void setSystemBarTheme(PluginCall call) {
        try {
            boolean isLight = Boolean.TRUE.equals(call.getBoolean("isLight", false));
            MainActivity.applySystemBarAppearance(getActivity(), isLight);
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void setDisplayFpsMode(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            String mode = call.getString("mode", "max");
            int appliedHz = MainActivity.applyDisplayRefreshRate(getActivity(), mode);
            ret.put("appliedHz", appliedHz);
            ret.put("maxHz", MainActivity.getCachedMaxRefreshHz());
        } catch (Exception ignored) {
            ret.put("appliedHz", 60);
            ret.put("maxHz", 60);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void nativeSeekTo(PluginCall call) {
        try {
            if (serviceStarted) {
                Context ctx = getContext();
                Integer pos = call.getInt("positionMs", 0);
                Intent i = new Intent(ctx, CodaPlaybackService.class);
                i.setAction(CodaPlaybackService.ACTION_SEEK_TO);
                i.putExtra("positionMs", pos != null ? pos.longValue() : 0L);
                ctx.startService(i);
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void setVisualizerActive(PluginCall call) {
        boolean active = Boolean.TRUE.equals(call.getBoolean("active", false));
        CodaPlaybackService.setVisualizerActive(active);
        call.resolve();
    }

    @PluginMethod
    public void nativeStop(PluginCall call) {
        try {
            if (serviceStarted) {
                Context ctx = getContext();
                lastPlaying = false;
                Intent i = new Intent(ctx, CodaPlaybackService.class);
                i.setAction(CodaPlaybackService.ACTION_STOP);
                ctx.startService(i);
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void getAppVersion(PluginCall call) {
        try {
            Context ctx = getContext();
            PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            long vCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? pi.getLongVersionCode()
                    : pi.versionCode;
            JSObject ret = new JSObject();
            ret.put("versionName", pi.versionName != null ? pi.versionName : "1.0.5");
            ret.put("versionCode", vCode);
            ret.put("packageName", ctx.getPackageName());
            call.resolve(ret);
        } catch (Exception e) {
            JSObject fallback = new JSObject();
            fallback.put("versionName", "1.0.5");
            fallback.put("versionCode", 5);
            call.resolve(fallback);
        }
    }

    /**
     * 应用内流式下载 GitHub 最新版 APK，推送实时进度并唤起系统安装器实现一键覆盖升级
     */
    @PluginMethod
    public void downloadAndInstallApk(PluginCall call) {
        final String primaryUrl = call.getString("url", "https://github.com/lanhuanjin/Joe/releases/latest/download/JoeFree.apk");
        final Context ctx = getContext();
        final Activity activity = getActivity();

        // Android 10+ 校验“安装未知应用”权限
        try {
            if (!ctx.getPackageManager().canRequestPackageInstalls()) {
                Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + ctx.getPackageName())
                );
                permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(permIntent);
                JSObject ret = new JSObject();
                ret.put("needPermission", true);
                call.resolve(ret);
                return;
            }
        } catch (Exception ignored) {
        }

        // 多路线故障转移：优先 GitHub 直连，超时或失败自动切公开加速镜像
        final String[] candidates = new String[]{
                primaryUrl,
                "https://gh-proxy.com/" + primaryUrl,
                "https://ghfast.top/" + primaryUrl
        };

        HTTP_EXECUTOR.execute(() -> {
            File updateDir = new File(ctx.getCacheDir(), "updates");
            if (!updateDir.exists()) updateDir.mkdirs();
            File apkFile = new File(updateDir, "JoeFree-latest.apk");
            if (apkFile.exists()) apkFile.delete();

            Exception lastErr = null;
            boolean success = false;

            for (String candidateUrl : candidates) {
                HttpURLConnection conn = null;
                try {
                    emitUpdateProgress(0, 0, 0, "connecting");
                    String currentUrl = candidateUrl;
                    int status = 0;
                    for (int redir = 0; redir < 6; redir++) {
                        URL u = new URL(currentUrl);
                        conn = (HttpURLConnection) u.openConnection();
                        conn.setRequestMethod("GET");
                        conn.setConnectTimeout(12000);
                        conn.setReadTimeout(25000);
                        conn.setInstanceFollowRedirects(false);
                        conn.setRequestProperty("User-Agent", "JoeFree-Updater/1.0");
                        status = conn.getResponseCode();
                        if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                            String loc = conn.getHeaderField("Location");
                            conn.disconnect();
                            if (loc == null || loc.isEmpty()) break;
                            currentUrl = new URL(u, loc).toString();
                            continue;
                        }
                        break;
                    }

                    if (status < 200 || status >= 300 || conn == null) {
                        throw new Exception("HTTP " + status);
                    }

                    long totalBytes = conn.getContentLengthLong();
                    long downloaded = 0L;
                    int lastPercent = -1;

                    try (InputStream is = conn.getInputStream(); FileOutputStream fos = new FileOutputStream(apkFile)) {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = is.read(buf)) != -1) {
                            fos.write(buf, 0, n);
                            downloaded += n;
                            int pct = totalBytes > 0
                                    ? (int) Math.min(99, (downloaded * 100L) / totalBytes)
                                    : (int) Math.min(95, downloaded / 80000L);
                            if (pct != lastPercent) {
                                lastPercent = pct;
                                emitUpdateProgress(pct, downloaded, totalBytes, "downloading");
                            }
                        }
                        fos.flush();
                    }

                    if (apkFile.length() < 512 * 1024) {
                        throw new Exception("Downloaded APK too small: " + apkFile.length());
                    }

                    emitUpdateProgress(100, apkFile.length(), apkFile.length(), "installing");
                    success = true;
                    break;
                } catch (Exception e) {
                    lastErr = e;
                    if (apkFile.exists()) apkFile.delete();
                } finally {
                    if (conn != null) {
                        try {
                            conn.disconnect();
                        } catch (Exception ignored) {
                        }
                    }
                }
            }

            if (!success) {
                emitUpdateProgress(0, 0, 0, "error");
                call.reject("下载失败：" + (lastErr != null ? lastErr.getMessage() : "网络异常"));
                return;
            }

            try {
                Uri apkUri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apkFile);
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                if (activity != null) {
                    activity.runOnUiThread(() -> {
                        try {
                            activity.startActivity(installIntent);
                        } catch (Exception ignored) {
                        }
                    });
                } else {
                    ctx.startActivity(installIntent);
                }
                JSObject ret = new JSObject();
                ret.put("startedInstall", true);
                ret.put("fileSize", apkFile.length());
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("调起安装器失败：" + e.getMessage());
            }
        });
    }

    private void emitUpdateProgress(int percent, long downloaded, long total, String stage) {
        JSObject payload = new JSObject();
        payload.put("percent", percent);
        payload.put("downloaded", downloaded);
        payload.put("total", total);
        payload.put("stage", stage);
        notifyListeners("updateProgress", payload, true);
    }

    /**
     * 原生 SharedPreferences 双写容灾备份（跨版本覆盖更新、WebView 清理永不丢失用户红心收藏/歌单/记录）
     */
    /**
     * 原生 Android 10+ 线性马达清脆触觉反馈（替代容易被国产 ROM 静音的 WebView navigator.vibrate）
     */
    @PluginMethod
    public void hapticFeedback(PluginCall call) {
        String style = call.getString("style", "click");
        try {
            Context ctx = getContext();
            Vibrator vibrator = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) vibrator = vm.getDefaultVibrator();
            } else {
                vibrator = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator != null && vibrator.hasVibrator()) {
                int effectId = VibrationEffect.EFFECT_CLICK;
                if ("tick".equals(style)) effectId = VibrationEffect.EFFECT_TICK;
                else if ("heavy".equals(style)) effectId = VibrationEffect.EFFECT_HEAVY_CLICK;
                vibrator.vibrate(VibrationEffect.createPredefined(effectId));
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    /**
     * 用系统默认浏览器打开外部链接（如 GitHub Issues 反馈讨论区）
     */
    @PluginMethod
    public void openExternalUrl(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || (!url.startsWith("http://") && !url.startsWith("https://"))) {
            call.reject("Invalid URL");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Open URL failed: " + e.getMessage());
        }
    }

    /**
     * 无 VPN 离线本地安装包更新：拉起系统文件选择器选取本机 APK 并通过 FileProvider 一键覆盖升级
     */
    @PluginMethod
    public void pickAndInstallLocalApk(PluginCall call) {
        Context ctx = getContext();
        try {
            if (!ctx.getPackageManager().canRequestPackageInstalls()) {
                Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + ctx.getPackageName())
                );
                permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(permIntent);
                JSObject ret = new JSObject();
                ret.put("needPermission", true);
                call.resolve(ret);
                return;
            }
        } catch (Exception ignored) {
        }

        try {
            Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            picker.addCategory(Intent.CATEGORY_OPENABLE);
            picker.setType("*/*");
            picker.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                    "application/vnd.android.package-archive",
                    "application/octet-stream"
            });
            startActivityForResult(call, picker, "handleLocalApkPicked");
        } catch (Exception e) {
            call.reject("无法打开文件选择器：" + e.getMessage());
        }
    }

    @ActivityCallback
    private void handleLocalApkPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result == null || result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            JSObject ret = new JSObject();
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }
        final Uri pickedUri = result.getData().getData();
        final Context ctx = getContext();
        final Activity activity = getActivity();

        HTTP_EXECUTOR.execute(() -> {
            try {
                File updateDir = new File(ctx.getCacheDir(), "updates");
                if (!updateDir.exists()) updateDir.mkdirs();
                File localApk = new File(updateDir, "JoeFree-local-update.apk");
                if (localApk.exists()) localApk.delete();

                try (InputStream is = ctx.getContentResolver().openInputStream(pickedUri);
                     FileOutputStream fos = new FileOutputStream(localApk)) {
                    if (is == null) throw new Exception("无法读取所选文件");
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = is.read(buf)) != -1) {
                        fos.write(buf, 0, n);
                    }
                    fos.flush();
                }

                if (localApk.length() < 512 * 1024) {
                    localApk.delete();
                    call.reject("所选文件不是有效的 APK 安装包");
                    return;
                }

                Uri apkUri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", localApk);
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                if (activity != null) {
                    activity.runOnUiThread(() -> {
                        try {
                            activity.startActivity(installIntent);
                        } catch (Exception ignored) {
                        }
                    });
                } else {
                    ctx.startActivity(installIntent);
                }

                JSObject ret = new JSObject();
                ret.put("startedInstall", true);
                ret.put("fileSize", localApk.length());
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("本地安装包解析失败：" + e.getMessage());
            }
        });
    }

    private static String readUtf8FileQuietly(File file) {
        if (file == null || !file.exists() || !file.isFile() || file.length() <= 2L) return "";
        try (java.io.FileInputStream fis = new java.io.FileInputStream(file);
             ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = fis.read(buf)) > 0) {
                bos.write(buf, 0, n);
            }
            return bos.toString("UTF-8");
        } catch (Exception ignored) {
            return "";
        }
    }

    @PluginMethod
    public void saveUserDataBackup(PluginCall call) {
        final String key = call.getString("key", "vault_v1");
        final String payload = call.getString("payload", "");
        if (payload == null || payload.length() < 2) {
            call.resolve();
            return;
        }
        final Context ctx = getContext().getApplicationContext();
        final String safeKey = key.replaceAll("[^a-zA-Z0-9_-]", "_");
        VAULT_IO_EXECUTOR.execute(() -> {
            try {
                // 双保险原子落盘：1) 内部独立文件 .tmp -> .json（同时保留上一份健康快照 .bak，防覆盖升级/断电截断）
                File dir = new File(ctx.getFilesDir(), "joefree_vault");
                if (!dir.exists()) dir.mkdirs();
                File target = new File(dir, safeKey + ".json");
                File backup = new File(dir, safeKey + ".bak");
                File tmp = new File(dir, safeKey + ".tmp");
                try (FileOutputStream fos = new FileOutputStream(tmp)) {
                    fos.write(payload.getBytes(StandardCharsets.UTF_8));
                    fos.flush();
                    try { fos.getFD().sync(); } catch (Throwable ignored) {}
                }
                if (target.exists() && target.length() > 2L) {
                    if (backup.exists()) backup.delete();
                    target.renameTo(backup);
                }
                tmp.renameTo(target);
                // 2) 同步提交 SharedPreferences（commit 强落盘，不丢最后一次更新）
                ctx.getSharedPreferences("joefree_persistent_vault", Context.MODE_PRIVATE)
                        .edit()
                        .putString(key, payload)
                        .commit();
                call.resolve();
            } catch (Exception e) {
                call.reject("Backup save failed: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void loadUserDataBackup(PluginCall call) {
        final String key = call.getString("key", "vault_v1");
        final Context ctx = getContext().getApplicationContext();
        final String safeKey = key.replaceAll("[^a-zA-Z0-9_-]", "_");
        VAULT_IO_EXECUTOR.execute(() -> {
            String payload = "";
            try {
                File dir = new File(ctx.getFilesDir(), "joefree_vault");
                File primary = new File(dir, safeKey + ".json");
                File backup = new File(dir, safeKey + ".bak");
                payload = readUtf8FileQuietly(primary);
                if (payload.isEmpty() || !payload.trim().startsWith("{")) {
                    payload = readUtf8FileQuietly(backup);
                }
                if (payload.isEmpty() || !payload.trim().startsWith("{")) {
                    String sp = ctx.getSharedPreferences("joefree_persistent_vault", Context.MODE_PRIVATE)
                            .getString(key, "");
                    if (sp != null && sp.trim().startsWith("{")) {
                        payload = sp;
                    }
                }
            } catch (Exception ignored) {
                payload = "";
            }
            JSObject ret = new JSObject();
            ret.put("payload", payload != null ? payload : "");
            call.resolve(ret);
        });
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

                while (redirects < 8) {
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
                    if (("GET".equals(method) || "HEAD".equals(method)) && (status == HttpURLConnection.HTTP_MOVED_TEMP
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
                ret.put("finalUrl", currentUrl);
                ret.put("contentLength", conn.getContentLengthLong());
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
     * 一键保存官方二维码到系统相册并直接拉起手机上已安装的对应官方音乐 App（免网页重新输密码）
     */
    @PluginMethod
    public void saveQrAndLaunchApp(PluginCall call) {
        final String packageName = call.getString("packageName", "");
        final String fallbackPkg = call.getString("fallbackPackage", "");
        final String base64Png = call.getString("base64Png", "");
        final String deepLink = call.getString("deepLink", "");
        final Context ctx = getContext();

        boolean savedToGallery = false;
        if (base64Png != null && !base64Png.isEmpty()) {
            try {
                byte[] bytes = Base64.decode(base64Png, Base64.DEFAULT);
                ContentResolver resolver = ctx.getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, "JoeFree_QR_" + System.currentTimeMillis() + ".png");
                values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/JoeFree");
                Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri != null) {
                    try (OutputStream os = resolver.openOutputStream(uri)) {
                        if (os != null) {
                            os.write(bytes);
                            os.flush();
                            savedToGallery = true;
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }

        boolean launched = false;
        PackageManager pm = ctx.getPackageManager();
        String[] pkgs = new String[]{packageName, fallbackPkg, "com.kugou.viper".equals(packageName) ? "com.kugou.android.lite" : ""};
        for (String pkg : pkgs) {
            if (pkg == null || pkg.isEmpty()) continue;
            try {
                Intent launch = pm.getLaunchIntentForPackage(pkg);
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(launch);
                    launched = true;
                    break;
                }
            } catch (Exception ignored) {
            }
        }

        if (!launched && deepLink != null && !deepLink.isEmpty()) {
            try {
                Intent uriIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(deepLink));
                uriIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(uriIntent);
                launched = true;
            } catch (Exception ignored) {
            }
        }

        JSObject ret = new JSObject();
        ret.put("launched", launched);
        ret.put("savedToGallery", savedToGallery);
        call.resolve(ret);
    }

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

                // 记录打开前 Cookie 鉴权签名，防止残留旧账号 Cookie 触发弹窗瞬间误判秒关
                final String initialMerged = mergeCookies(
                        cookieDomain != null ? cm.getCookie(cookieDomain) : "",
                        cm.getCookie(loginUrl)
                );
                final String initialAuthSig = extractAuthCookieSignature(
                        initialMerged,
                        (cookieDomain != null ? cookieDomain : "") + " " + loginUrl
                );

                root.addView(authWebView, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
                dialog.setContentView(root);

                final boolean[] settled = {false};
                final boolean[] autoCheckActive = {true};
                final Handler authPollHandler = new Handler(Looper.getMainLooper());
                final Runnable tryAutoFinish = () -> tryAutoFinishWebAuth(
                        call, dialog, cm, authWebView, cookieDomain, loginUrl, initialAuthSig, settled, autoCheckActive, authPollHandler
                );

                authWebView.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                        Uri uri = request.getUrl();
                        String scheme = uri != null ? uri.getScheme() : "";
                        if ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) {
                            return false;
                        }
                        try {
                            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            activity.startActivity(intent);
                        } catch (Exception ignored) {
                        }
                        return true;
                    }

                    @Override
                    public void onPageFinished(WebView view, String url) {
                        super.onPageFinished(view, url);
                        if (!settled[0] && autoCheckActive[0]) {
                            authPollHandler.postDelayed(tryAutoFinish, 300L);
                        }
                    }

                    @Override
                    public void onPageCommitVisible(WebView view, String url) {
                        super.onPageCommitVisible(view, url);
                        if (!settled[0] && autoCheckActive[0]) {
                            authPollHandler.postDelayed(tryAutoFinish, 250L);
                        }
                    }
                });

                final Runnable[] periodicHolder = new Runnable[1];
                periodicHolder[0] = () -> {
                    if (settled[0] || !autoCheckActive[0] || !dialog.isShowing()) return;
                    tryAutoFinish.run();
                    if (!settled[0] && autoCheckActive[0] && dialog.isShowing()) {
                        authPollHandler.postDelayed(periodicHolder[0], 1400L);
                    }
                };

                cancelBtn.setOnClickListener(v -> {
                    autoCheckActive[0] = false;
                    authPollHandler.removeCallbacksAndMessages(null);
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
                    autoCheckActive[0] = false;
                    authPollHandler.removeCallbacksAndMessages(null);
                    completeWebAuth(call, dialog, cm, authWebView, cookieDomain, loginUrl, settled, false);
                });

                dialog.setOnDismissListener(d -> {
                    autoCheckActive[0] = false;
                    authPollHandler.removeCallbacksAndMessages(null);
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
                authPollHandler.postDelayed(periodicHolder[0], 1600L);
            } catch (Exception e) {
                call.reject("Web auth failed: " + e.getMessage());
            }
        });
    }

    private void tryAutoFinishWebAuth(
            PluginCall call,
            Dialog dialog,
            CookieManager cm,
            WebView authWebView,
            String cookieDomain,
            String loginUrl,
            String initialAuthSig,
            boolean[] settled,
            boolean[] autoCheckActive,
            Handler authPollHandler
    ) {
        if (settled[0] || !autoCheckActive[0] || !dialog.isShowing()) return;
        try {
            String curUrl = authWebView.getUrl();
            String c1 = curUrl != null ? cm.getCookie(curUrl) : "";
            String c2 = cookieDomain != null ? cm.getCookie(cookieDomain) : "";
            String c3 = cm.getCookie(loginUrl);
            String merged = mergeCookies(c1, c2, c3);
            String hint = (curUrl != null ? curUrl : "") + " " + (cookieDomain != null ? cookieDomain : "") + " " + loginUrl;
            String curSig = extractAuthCookieSignature(merged, hint);
            if (!curSig.isEmpty() && !curSig.equals(initialAuthSig)) {
                autoCheckActive[0] = false;
                authPollHandler.removeCallbacksAndMessages(null);
                completeWebAuth(call, dialog, cm, authWebView, cookieDomain, loginUrl, settled, true);
            }
        } catch (Throwable ignored) {
        }
    }

    private void completeWebAuth(
            PluginCall call,
            Dialog dialog,
            CookieManager cm,
            WebView authWebView,
            String cookieDomain,
            String loginUrl,
            boolean[] settled,
            boolean autoDetected
    ) {
        if (!settled[0]) {
            settled[0] = true;
            try { cm.flush(); } catch (Throwable ignored) {}
            String curUrl = "";
            String merged = "";
            try {
                curUrl = authWebView.getUrl();
                String c1 = curUrl != null ? cm.getCookie(curUrl) : "";
                String c2 = cookieDomain != null ? cm.getCookie(cookieDomain) : "";
                String c3 = cm.getCookie(loginUrl);
                merged = mergeCookies(c1, c2, c3);
            } catch (Throwable ignored) {
            }
            JSObject ret = new JSObject();
            ret.put("cancelled", false);
            ret.put("autoDetected", autoDetected);
            ret.put("cookies", merged);
            ret.put("finalUrl", curUrl != null && !curUrl.isEmpty() ? curUrl : loginUrl);
            call.resolve(ret);
        }
        try {
            if (dialog.isShowing()) dialog.dismiss();
        } catch (Throwable ignored) {
        }
    }

    private String extractAuthCookieSignature(String cookieStr, String urlHint) {
        if (cookieStr == null || cookieStr.trim().isEmpty()) return "";
        String hint = urlHint != null ? urlHint.toLowerCase(Locale.ROOT) : "";
        String[] requiredKeys;
        if (hint.contains("163.com")) {
            requiredKeys = new String[]{"MUSIC_U"};
        } else if (hint.contains("qq.com")) {
            requiredKeys = new String[]{"qqmusic_key", "qm_keyst", "p_skey"};
        } else if (hint.contains("kugou.com")) {
            requiredKeys = new String[]{"token", "KugooID"};
        } else if (hint.contains("douyin.com") || hint.contains("luna")) {
            requiredKeys = new String[]{"sessionid", "sid_tt"};
        } else if (hint.contains("spotify.com")) {
            requiredKeys = new String[]{"sp_dc"};
        } else {
            return "";
        }
        StringBuilder sig = new StringBuilder();
        String[] parts = cookieStr.split(";");
        for (String raw : parts) {
            String p = raw.trim();
            int eq = p.indexOf('=');
            if (eq <= 0 || eq >= p.length() - 1) continue;
            String k = p.substring(0, eq).trim();
            String v = p.substring(eq + 1).trim();
            String vl = v.toLowerCase(Locale.ROOT);
            if (v.isEmpty() || "deleted".equals(vl) || "null".equals(vl) || "undefined".equals(vl) || "0".equals(vl) || "false".equals(vl)) {
                continue;
            }
            for (String target : requiredKeys) {
                if (target.equals(k)) {
                    if (sig.length() > 0) sig.append(';');
                    sig.append(k).append('=').append(v);
                    break;
                }
            }
        }
        return sig.toString();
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
            lastId = call.getString("id", "joefree-track");
            lastTitle = call.getString("title", "JoeFree");
            lastArtist = call.getString("artist", "");
            lastAlbum = call.getString("album", "JoeFree Music");
            String art = call.getString("artwork", "");
            if (art != null && art.startsWith("http")) lastArtworkUrl = art;
            Integer dur = call.getInt("duration", 210000);
            if (dur != null && dur > 1000) lastDurationMs = dur.longValue();
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void setNotificationStyle(PluginCall call) {
        try {
            Context ctx = getContext();
            String style = call.getString("style", "auto");
            CodaPlaybackService.setNotifStylePref(ctx, style);
            if (serviceStarted) {
                Intent i = new Intent(ctx, CodaPlaybackService.class);
                i.setAction(CodaPlaybackService.ACTION_REFRESH_NOTIF);
                ctx.startService(i);
            }
            JSObject ret = new JSObject();
            ret.put("style", CodaPlaybackService.getNotifStylePref(ctx));
            ret.put("isVivo", CodaPlaybackService.isVivoOrIqooDevice());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("setNotificationStyle failed: " + e.getMessage());
        }
    }

    @PluginMethod
    public void getNotificationStyle(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("style", CodaPlaybackService.getNotifStylePref(getContext()));
        ret.put("isVivo", CodaPlaybackService.isVivoOrIqooDevice());
        call.resolve(ret);
    }

    /**
     * 查询 vivo OriginOS 6 真·系统原生原子岛（SuperX + Shizuku）支持与注册状态
     */
    @PluginMethod
    public void getOriginIslandStatus(PluginCall call) {
        Context ctx = getContext();
        boolean shizukuInstalled = false;
        try {
            ctx.getPackageManager().getPackageInfo("moe.shizuku.privileged.api", 0);
            shizukuInstalled = true;
        } catch (Exception ignored) {
        }
        JSObject ret = new JSObject();
        ret.put("supported", OriginOsNativeIsland.isSupportedOriginOsDevice());
        ret.put("enabled", OriginOsNativeIsland.isEnabled(ctx));
        ret.put("registered", OriginOsNativeIsland.isRegistered(ctx));
        ret.put("shizukuInstalled", shizukuInstalled);
        ret.put("shizukuRunning", OriginOsNativeIsland.isShizukuAvailable());
        ret.put("shizukuGranted", OriginOsNativeIsland.hasShizukuPermission());
        // 只读查询系统开关状态（普通 App 可读不可写），用于向导里的状态灯与「用完是否已关闭」提示
        int devOn = 0;
        int adbWifiOn = 0;
        try {
            devOn = Settings.Global.getInt(ctx.getContentResolver(), Settings.Global.DEVELOPMENT_SETTINGS_ENABLED, 0);
        } catch (Exception ignored) {
        }
        try {
            adbWifiOn = Settings.Global.getInt(ctx.getContentResolver(), "adb_wifi_enabled", 0);
        } catch (Exception ignored) {
        }
        ret.put("developerOptionsOn", devOn == 1);
        ret.put("wirelessDebuggingOn", adbWifiOn == 1);
        call.resolve(ret);
    }

    /**
     * 「用完自动关」：借助正在运行的 Shizuku（shell 身份）真实写回系统设置，
     * 关闭无线调试 / USB 调试 / 开发者选项。普通 App 做不到，但 shell 身份拥有 WRITE_SECURE_SETTINGS。
     * 注意：关闭无线调试后 Shizuku 自身也会停止，这正是「用完即关」的预期结果。
     */
    @PluginMethod
    public void finishShizukuSession(PluginCall call) {
        final boolean disableDev = Boolean.TRUE.equals(call.getBoolean("disableDeveloperOptions", true));
        OriginOsNativeIsland.restoreDeveloperStateViaShizuku(getContext(), disableDev, (ok, reason) -> {
            JSObject ret = new JSObject();
            ret.put("ok", ok);
            ret.put("message", reason != null ? reason : "");
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void openDeveloperSettings(PluginCall call) {
        // highlight=wireless 时直接高亮定位到「无线调试」一项（系统设置支持的 fragment_args_key 高亮参数），省去你在长列表里翻找
        String highlight = call.getString("highlight", "");
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if ("wireless".equals(highlight)) {
                Bundle args = new Bundle();
                args.putString(":settings:fragment_args_key", "toggle_adb_wireless");
                intent.putExtra(":settings:fragment_args_key", "toggle_adb_wireless");
                intent.putExtra(":settings:show_fragment_args", args);
            }
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Settings.ACTION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(fallback);
                call.resolve();
            } catch (Exception ex) {
                call.reject("无法打开开发者选项：" + ex.getMessage());
            }
        }
    }

    @PluginMethod
    public void openShizukuApp(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent launch = ctx.getPackageManager().getLaunchIntentForPackage("moe.shizuku.privileged.api");
            if (launch != null) {
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(launch);
                JSObject ret = new JSObject();
                ret.put("launched", true);
                call.resolve(ret);
                return;
            }
        } catch (Exception ignored) {
        }
        JSObject ret = new JSObject();
        ret.put("launched", false);
        call.resolve(ret);
    }

    /**
     * 一键激活或关闭 vivo OriginOS 6 真·系统原生原子岛（首次经 Shizuku 注册后重启永久有效）
     */
    @PluginMethod
    public void toggleOriginOsNativeIsland(PluginCall call) {
        final Context ctx = getContext();
        final boolean targetEnable = Boolean.TRUE.equals(call.getBoolean("enabled", true));
        // 若此前已注册过白名单，直接切换本地开关并刷新，无需再次运行 Shizuku！
        if (OriginOsNativeIsland.isRegistered(ctx)) {
            OriginOsNativeIsland.setEnabledPref(ctx, targetEnable, true);
            if (serviceStarted) {
                Intent i = new Intent(ctx, CodaPlaybackService.class);
                i.setAction(CodaPlaybackService.ACTION_REFRESH_NOTIF);
                ctx.startService(i);
            }
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("enabled", targetEnable);
            ret.put("message", targetEnable ? "已开启 vivo 系统原生原子岛" : "已关闭 vivo 系统原生原子岛");
            call.resolve(ret);
            return;
        }
        OriginOsNativeIsland.registerViaShizuku(ctx, targetEnable, (ok, reason) -> {
            if (ok && serviceStarted) {
                try {
                    Intent i = new Intent(ctx, CodaPlaybackService.class);
                    i.setAction(CodaPlaybackService.ACTION_REFRESH_NOTIF);
                    ctx.startService(i);
                } catch (Exception ignored) {
                }
            }
            JSObject ret = new JSObject();
            ret.put("ok", ok);
            ret.put("enabled", OriginOsNativeIsland.isEnabled(ctx));
            ret.put("message", reason != null ? reason : "");
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void updateLiveLyric(PluginCall call) {
        try {
            if (serviceStarted && OriginOsNativeIsland.isEnabled(getContext())) {
                String lyric = call.getString("lyric", "");
                Intent i = new Intent(getContext(), CodaPlaybackService.class);
                i.setAction(CodaPlaybackService.ACTION_UPDATE_LYRIC);
                i.putExtra("lyric", lyric != null ? lyric : "");
                getContext().startService(i);
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void setPlaybackState(PluginCall call) {
        try {
            lastPlaying = Boolean.TRUE.equals(call.getBoolean("isPlaying", false));
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void setVolume(PluginCall call) {
        try {
            if (serviceStarted) {
                Context ctx = getContext();
                Double vol = call.getDouble("volume", 1.0);
                Intent i = new Intent(ctx, CodaPlaybackService.class);
                i.setAction(CodaPlaybackService.ACTION_SET_VOLUME);
                i.putExtra("volume", vol != null ? vol.floatValue() : 1.0f);
                ctx.startService(i);
            }
        } catch (Exception ignored) {
        }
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
    public void extractCoverGrid(PluginCall call) {
        final String urlStr = call.getString("url", "");
        if (urlStr == null || urlStr.trim().isEmpty()) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            call.resolve(fail);
            return;
        }
        HTTP_EXECUTOR.execute(() -> {
            Bitmap decoded = null;
            Bitmap bmp32 = null;
            Bitmap bmp8 = null;
            try {
                byte[] imgBytes = null;
                String trimmed = urlStr.trim();
                if (trimmed.startsWith("data:image/")) {
                    int commaIdx = trimmed.indexOf(',');
                    if (commaIdx > 0 && commaIdx < trimmed.length() - 1) {
                        imgBytes = Base64.decode(trimmed.substring(commaIdx + 1), Base64.DEFAULT);
                    }
                } else if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
                    String currentUrl = trimmed;
                    HttpURLConnection conn = null;
                    try {
                        for (int hop = 0; hop < 4; hop++) {
                            URL u = new URL(currentUrl);
                            conn = (HttpURLConnection) u.openConnection();
                            conn.setRequestMethod("GET");
                            conn.setInstanceFollowRedirects(false);
                            conn.setConnectTimeout(6000);
                            conn.setReadTimeout(6000);
                            conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36");
                            String hostLower = u.getHost() != null ? u.getHost().toLowerCase() : "";
                            if (hostLower.contains("qq.com") || hostLower.contains("gtimg.cn")) {
                                conn.setRequestProperty("Referer", "https://y.qq.com/");
                            } else if (hostLower.contains("163.com") || hostLower.contains("126.net")) {
                                conn.setRequestProperty("Referer", "https://music.163.com/");
                            } else if (hostLower.contains("bilibili.com") || hostLower.contains("hdslb.com")) {
                                conn.setRequestProperty("Referer", "https://www.bilibili.com/");
                            }
                            int code = conn.getResponseCode();
                            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                                String loc = conn.getHeaderField("Location");
                                conn.disconnect();
                                conn = null;
                                if (loc == null || loc.isEmpty()) break;
                                currentUrl = new URL(u, loc).toString();
                                continue;
                            }
                            if (code >= 200 && code < 300) {
                                try (InputStream is = conn.getInputStream();
                                     ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
                                    byte[] buf = new byte[8192];
                                    int total = 0;
                                    int n;
                                    while ((n = is.read(buf)) != -1) {
                                        total += n;
                                        if (total > 6 * 1024 * 1024) {
                                            break;
                                        }
                                        baos.write(buf, 0, n);
                                    }
                                    imgBytes = baos.toByteArray();
                                }
                            }
                            break;
                        }
                    } finally {
                        if (conn != null) {
                            try { conn.disconnect(); } catch (Exception ignored) {}
                        }
                    }
                }

                if (imgBytes == null || imgBytes.length < 16) {
                    JSObject fail = new JSObject();
                    fail.put("ok", false);
                    call.resolve(fail);
                    return;
                }

                BitmapFactory.Options boundsOpts = new BitmapFactory.Options();
                boundsOpts.inJustDecodeBounds = true;
                BitmapFactory.decodeByteArray(imgBytes, 0, imgBytes.length, boundsOpts);
                int sampleSize = 1;
                int maxDim = Math.max(boundsOpts.outWidth, boundsOpts.outHeight);
                while (maxDim > 0 && (maxDim / sampleSize) > 256) {
                    sampleSize *= 2;
                }

                BitmapFactory.Options decodeOpts = new BitmapFactory.Options();
                decodeOpts.inSampleSize = sampleSize;
                decodeOpts.inPreferredConfig = Bitmap.Config.ARGB_8888;
                decoded = BitmapFactory.decodeByteArray(imgBytes, 0, imgBytes.length, decodeOpts);
                if (decoded == null) {
                    JSObject fail = new JSObject();
                    fail.put("ok", false);
                    call.resolve(fail);
                    return;
                }

                bmp32 = Bitmap.createScaledBitmap(decoded, 32, 32, true);
                bmp8 = Bitmap.createScaledBitmap(bmp32, 8, 8, true);

                JSArray grid = new JSArray();
                double totalLuma = 0.0;
                int brightPixels = 0;
                for (int y = 0; y < 8; y++) {
                    for (int x = 0; x < 8; x++) {
                        int px = bmp8.getPixel(x, y);
                        int r = Color.red(px);
                        int g = Color.green(px);
                        int b = Color.blue(px);
                        grid.put(r);
                        grid.put(g);
                        grid.put(b);
                        double relLuma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255.0;
                        totalLuma += relLuma;
                        if (relLuma > 0.62) brightPixels++;
                    }
                }
                double meanLuma = totalLuma / 64.0;
                double brightRatio = brightPixels / 64.0;
                double perceivedLuma = Math.max(0.0, Math.min(1.0, meanLuma * 0.78 + brightRatio * 0.22));

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("grid", grid);
                ret.put("luma", perceivedLuma);
                call.resolve(ret);
            } catch (Exception e) {
                JSObject fail = new JSObject();
                fail.put("ok", false);
                call.resolve(fail);
            } finally {
                if (bmp8 != null && bmp8 != bmp32 && bmp8 != decoded && !bmp8.isRecycled()) {
                    try { bmp8.recycle(); } catch (Exception ignored) {}
                }
                if (bmp32 != null && bmp32 != decoded && !bmp32.isRecycled()) {
                    try { bmp32.recycle(); } catch (Exception ignored) {}
                }
                if (decoded != null && !decoded.isRecycled()) {
                    try { decoded.recycle(); } catch (Exception ignored) {}
                }
            }
        });
    }

    @PluginMethod
    public void setAudioCacheLimit(PluginCall call) {
        final int limitMb = call.getInt("limitMb", 1024);
        final Context ctx = getContext();
        VAULT_IO_EXECUTOR.execute(() -> {
            CodaPlaybackService.setAudioCacheLimitMb(ctx, limitMb);
            long usedBytes = CodaPlaybackService.getAudioCacheUsedBytes(ctx);
            int actualLimit = CodaPlaybackService.getAudioCacheLimitMb(ctx);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("limitMb", actualLimit);
            ret.put("usedBytes", usedBytes);
            ret.put("usedMb", Math.round((usedBytes / (1024.0 * 1024.0)) * 10.0) / 10.0);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void getAudioCacheStats(PluginCall call) {
        final Context ctx = getContext();
        VAULT_IO_EXECUTOR.execute(() -> {
            long usedBytes = CodaPlaybackService.getAudioCacheUsedBytes(ctx);
            int limitMb = CodaPlaybackService.getAudioCacheLimitMb(ctx);
            boolean loudnessEnabled = CodaPlaybackService.getLoudnessNormPref(ctx);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("usedBytes", usedBytes);
            ret.put("usedMb", Math.round((usedBytes / (1024.0 * 1024.0)) * 10.0) / 10.0);
            ret.put("limitMb", limitMb);
            ret.put("loudnessEnabled", loudnessEnabled);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void clearAudioCache(PluginCall call) {
        final Context ctx = getContext();
        VAULT_IO_EXECUTOR.execute(() -> {
            boolean cleared = CodaPlaybackService.clearAudioCache(ctx);
            int limitMb = CodaPlaybackService.getAudioCacheLimitMb(ctx);
            JSObject ret = new JSObject();
            ret.put("ok", cleared);
            ret.put("usedBytes", 0L);
            ret.put("usedMb", 0.0);
            ret.put("limitMb", limitMb);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void setLoudnessNormalization(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        try {
            Context ctx = getContext();
            CodaPlaybackService.setLoudnessNormPref(ctx, enabled);
            if (serviceStarted || CodaPlaybackService.isServiceAlive()) {
                Intent i = new Intent(ctx, CodaPlaybackService.class);
                i.setAction(CodaPlaybackService.ACTION_SET_LOUDNESS_NORM);
                i.putExtra("enabled", enabled);
                safeStartService(ctx, i, false);
            }
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("enabled", enabled);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("enabled", enabled);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void getLastTransitionDiag(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("diag", CodaPlaybackService.getLastTransitionDiag());
        call.resolve(ret);
    }

    @PluginMethod
    public void syncSourceManifest(PluginCall call) {
        String manifestJson = call.getString("manifestJson", "");
        try {
            if (manifestJson != null && !manifestJson.trim().isEmpty()) {
                NativeStreamResolver.applyRemoteManifestJson(manifestJson, getContext());
            }
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            call.resolve(ret);
        }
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
}
