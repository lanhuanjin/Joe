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

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "CodaMedia")
public class CodaMediaPlugin extends Plugin {
    private static final int REQ_POST_NOTIFICATIONS = 1001;
    private static CodaMediaPlugin activeInstance;
    private static boolean floatingIslandEnabled = false;
    private static boolean serviceStarted = false;
    private static String lastId = "coda-track";
    private static String lastTitle = "Black";
    private static String lastArtist = "G-DRAGON/JENNIE";
    private static String lastAlbum = "Coda Music";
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
    public void syncTrack(PluginCall call) {
        try {
            Context ctx = getContext();
            lastId = call.getString("id", "coda-track");
            lastTitle = call.getString("title", "Coda");
            lastArtist = call.getString("artist", "");
            lastAlbum = call.getString("album", "Coda Music");
            lastAudioUrl = call.getString("audioUrl", "");
            String artwork = call.getString("artwork", "");

            // 封面存入静态内存，严禁把大体积 Base64 塞进 Intent.putExtra 导致 Binder 异常
            CodaPlaybackService.setPendingArtwork(artwork);

            // 仅在服务已启动或正在播放时更新前台服务，冷启动绝不抢占 UI 线程或触发 Android 14 限制
            if (serviceStarted || lastPlaying) {
                startOrUpdatePlaybackService(ctx, CodaPlaybackService.ACTION_SYNC_TRACK);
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
                requestNotificationPermissionIfNeeded();
                serviceStarted = true;
                startOrUpdatePlaybackService(ctx, CodaPlaybackService.ACTION_SYNC_TRACK);
                startOrUpdatePlaybackService(ctx, CodaPlaybackService.ACTION_SYNC_STATE);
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
        try {
            if (serviceStarted) {
                Context ctx = getContext();
                Double vol = call.getDouble("volume", 1.0);
                Intent serviceIntent = new Intent(ctx, CodaPlaybackService.class);
                serviceIntent.setAction(CodaPlaybackService.ACTION_SET_VOLUME);
                serviceIntent.putExtra("volume", vol != null ? vol.floatValue() : 1.0f);
                ctx.startService(serviceIntent);
            }
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @PluginMethod
    public void saveAudioFile(PluginCall call) {
        String filename = call.getString("filename", "coda-track.mp3");
        String mimeType = call.getString("mimeType", "audio/mpeg");
        String base64Data = call.getString("base64", "");
        if (base64Data == null || base64Data.isEmpty()) {
            call.reject("Empty audio payload");
            return;
        }
        try {
            byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
            Context ctx = getContext();
            String savedPath;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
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
                savedPath = "Download/JoeFree/" + filename;
            } else {
                File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "JoeFree");
                if (!dir.exists()) dir.mkdirs();
                File outFile = new File(dir, filename);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }
                savedPath = outFile.getAbsolutePath();
            }
            JSObject ret = new JSObject();
            ret.put("savedPath", savedPath);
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
        boolean granted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(getContext());
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestOverlayPermission(PluginCall call) {
        try {
            Context ctx = getContext();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(ctx)) {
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

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            Activity activity = getActivity();
            if (activity != null && ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(
                        activity,
                        new String[]{Manifest.permission.POST_NOTIFICATIONS},
                        REQ_POST_NOTIFICATIONS
                );
            }
        }
    }

    private void startOrUpdatePlaybackService(Context ctx, String action) {
        Intent serviceIntent = new Intent(ctx, CodaPlaybackService.class);
        serviceIntent.setAction(action);
        serviceIntent.putExtra("id", lastId);
        serviceIntent.putExtra("title", lastTitle);
        serviceIntent.putExtra("artist", lastArtist);
        serviceIntent.putExtra("album", lastAlbum);
        serviceIntent.putExtra("audioUrl", lastAudioUrl);
        serviceIntent.putExtra("isPlaying", lastPlaying);
        ContextCompat.startForegroundService(ctx, serviceIntent);
    }

    private void syncOverlayIfNeeded(Context ctx) {
        if (!floatingIslandEnabled) {
            Intent hideIntent = new Intent(ctx, FloatingIslandOverlayService.class);
            hideIntent.setAction(FloatingIslandOverlayService.ACTION_HIDE);
            ctx.startService(hideIntent);
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(ctx)) {
            return;
        }
        Intent showIntent = new Intent(ctx, FloatingIslandOverlayService.class);
        showIntent.setAction(FloatingIslandOverlayService.ACTION_UPDATE);
        showIntent.putExtra("title", lastTitle);
        showIntent.putExtra("artist", lastArtist);
        showIntent.putExtra("isPlaying", lastPlaying);
        ctx.startService(showIntent);
    }
}
