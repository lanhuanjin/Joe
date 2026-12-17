package com.coda.musicplayer;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "CodaMedia")
public class CodaMediaPlugin extends Plugin {
    private static CodaMediaPlugin activeInstance;
    private static boolean floatingIslandEnabled = false;
    private static String lastTitle = "Black";
    private static String lastArtist = "G-DRAGON/JENNIE";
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
        Context ctx = getContext();
        lastTitle = call.getString("title", "Coda");
        lastArtist = call.getString("artist", "");
        String album = call.getString("album", "Coda Music");
        String artwork = call.getString("artwork", "");
        String audioUrl = call.getString("audioUrl", "");
        String id = call.getString("id", "coda-track");

        Intent serviceIntent = new Intent(ctx, CodaPlaybackService.class);
        serviceIntent.setAction(CodaPlaybackService.ACTION_SYNC_TRACK);
        serviceIntent.putExtra("id", id);
        serviceIntent.putExtra("title", lastTitle);
        serviceIntent.putExtra("artist", lastArtist);
        serviceIntent.putExtra("album", album);
        serviceIntent.putExtra("artwork", artwork);
        serviceIntent.putExtra("audioUrl", audioUrl);
        ContextCompat.startForegroundService(ctx, serviceIntent);

        syncOverlayIfNeeded(ctx);
        call.resolve();
    }

    @PluginMethod
    public void setPlaybackState(PluginCall call) {
        Context ctx = getContext();
        lastPlaying = Boolean.TRUE.equals(call.getBoolean("isPlaying", false));

        Intent serviceIntent = new Intent(ctx, CodaPlaybackService.class);
        serviceIntent.setAction(CodaPlaybackService.ACTION_SYNC_STATE);
        serviceIntent.putExtra("isPlaying", lastPlaying);
        ContextCompat.startForegroundService(ctx, serviceIntent);

        syncOverlayIfNeeded(ctx);
        call.resolve();
    }

    @PluginMethod
    public void setVolume(PluginCall call) {
        Context ctx = getContext();
        Double vol = call.getDouble("volume", 1.0);
        Intent serviceIntent = new Intent(ctx, CodaPlaybackService.class);
        serviceIntent.setAction(CodaPlaybackService.ACTION_SET_VOLUME);
        serviceIntent.putExtra("volume", vol != null ? vol.floatValue() : 1.0f);
        ContextCompat.startForegroundService(ctx, serviceIntent);
        call.resolve();
    }

    @PluginMethod
    public void setFloatingIslandEnabled(PluginCall call) {
        Context ctx = getContext();
        floatingIslandEnabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        syncOverlayIfNeeded(ctx);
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
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(ctx)) {
            Intent intent = new Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + ctx.getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
        }
        call.resolve();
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
