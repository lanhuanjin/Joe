package com.coda.musicplayer;

import android.content.Context;
import android.os.Binder;
import android.os.IBinder;

import androidx.annotation.Keep;

import org.json.JSONArray;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.lang.reflect.Method;
import java.util.Collections;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Shizuku 特权用户服务（运行于 shell/ADB 身份，免 Root）：
 * 1) 调用 OriginOS INotificationManager.setSuperXInfosSceneList 将 JoeFree 注册进 vivo 系统原生原子岛场景（重启手机持久生效）
 * 2) 同步将包名追加进 vivo 原子随身听白名单 Settings.System musicwidget_list_pkg_type_key（不破坏用户已有其他播放器）
 */
@Keep
public class OriginIslandShizukuService extends IOriginIslandService.Stub {
    private static final Pattern PKG_PATTERN = Pattern.compile("^[a-zA-Z0-9._]{3,120}$");
    private static final String ATOM_WHITELIST_KEY = "musicwidget_list_pkg_type_key";

    public OriginIslandShizukuService() {
    }

    public OriginIslandShizukuService(Context context) {
    }

    @Override
    public boolean setOriginOsMediaIslandScene(String packageName, boolean enabled) {
        if (packageName == null || !PKG_PATTERN.matcher(packageName).matches()) return false;
        long identity = Binder.clearCallingIdentity();
        try {
            Class<?> serviceManager = Class.forName("android.os.ServiceManager");
            IBinder binder = (IBinder) serviceManager.getMethod("getService", String.class)
                    .invoke(null, "notification");
            if (binder == null) return false;
            Class<?> stub = Class.forName("android.app.INotificationManager$Stub");
            Object manager = stub.getMethod("asInterface", IBinder.class).invoke(null, binder);
            if (manager == null) return false;

            String scene = "JOEFREE_MEDIA_" + packageName;
            String sw = Boolean.toString(enabled);
            Method setter = manager.getClass().getMethod(
                    "setSuperXInfosSceneList",
                    List.class,
                    List.class,
                    List.class,
                    List.class
            );
            setter.setAccessible(true);
            setter.invoke(
                    manager,
                    Collections.singletonList(scene),
                    Collections.singletonList(sw),
                    Collections.singletonList(packageName),
                    Collections.singletonList(sw)
            );
            try {
                Method getter = manager.getClass().getMethod("getSceneStatus", String.class, String.class, int.class);
                getter.setAccessible(true);
                Object res = getter.invoke(manager, packageName, scene, 0);
                if (res instanceof Boolean) {
                    return ((Boolean) res) == enabled;
                }
            } catch (Throwable ignored) {
            }
            return true;
        } catch (Throwable ignored) {
            return false;
        } finally {
            Binder.restoreCallingIdentity(identity);
        }
    }

    @Override
    public boolean setVivoAtomWalkmanWhitelist(String packageName, boolean enabled) {
        if (packageName == null || !PKG_PATTERN.matcher(packageName).matches()) return false;
        long identity = Binder.clearCallingIdentity();
        try {
            String raw = execShell("settings get system " + ATOM_WHITELIST_KEY);
            JSONArray arr = new JSONArray();
            if (raw != null && raw.trim().startsWith("[")) {
                try {
                    arr = new JSONArray(raw.trim());
                } catch (Exception ignored) {
                    arr = new JSONArray();
                }
            }
            JSONArray updated = new JSONArray();
            boolean exists = false;
            for (int i = 0; i < arr.length(); i++) {
                String item = arr.optString(i, "");
                if (item.isEmpty()) continue;
                if (packageName.equals(item)) {
                    exists = true;
                    if (enabled) updated.put(item);
                } else {
                    updated.put(item);
                }
            }
            if (enabled && !exists) {
                updated.put(packageName);
            }
            String json = updated.toString();
            execShell("settings put system " + ATOM_WHITELIST_KEY + " '" + json.replace("'", "") + "'");
            return true;
        } catch (Throwable ignored) {
            return false;
        } finally {
            Binder.restoreCallingIdentity(identity);
        }
    }

    private String execShell(String cmd) {
        Process p = null;
        try {
            p = new ProcessBuilder("sh", "-c", cmd).redirectErrorStream(true).start();
            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
                String line;
                while ((line = br.readLine()) != null) {
                    if (sb.length() > 0) sb.append('\n');
                    sb.append(line);
                }
            }
            p.waitFor();
            return sb.toString().trim();
        } catch (Throwable ignored) {
            return "";
        } finally {
            if (p != null) {
                try { p.destroy(); } catch (Throwable ignored) {}
            }
        }
    }

    /**
     * 以 shell 身份真实关闭调试相关系统开关。
     * 用一个后台 shell 延迟 0.6 秒执行，确保这次 Binder 调用先把「成功」返回给 App，
     * 再关闭无线调试（关闭后 adbd 重启、Shizuku 随之退出，这是预期行为）。
     * 顺序：开发者选项 → 无线调试 → USB 调试，即使中途被终止，最关键的无线调试也已关闭。
     */
    @Override
    public boolean restoreDeveloperState(boolean disableDeveloperOptions) {
        long identity = Binder.clearCallingIdentity();
        try {
            StringBuilder cmd = new StringBuilder("sleep 0.6; ");
            if (disableDeveloperOptions) {
                cmd.append("settings put global development_settings_enabled 0; ");
            }
            cmd.append("settings put global adb_wifi_enabled 0; ");
            if (disableDeveloperOptions) {
                cmd.append("settings put global adb_enabled 0; ");
            }
            new ProcessBuilder("sh", "-c", "nohup sh -c '" + cmd.toString() + "' >/dev/null 2>&1 &")
                    .redirectErrorStream(true)
                    .start();
            return true;
        } catch (Throwable ignored) {
            return false;
        } finally {
            Binder.restoreCallingIdentity(identity);
        }
    }

    @Override
    public void destroy() {
        System.exit(0);
    }
}
