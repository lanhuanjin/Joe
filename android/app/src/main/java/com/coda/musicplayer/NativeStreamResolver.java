package com.coda.musicplayer;

import android.content.Context;
import android.content.SharedPreferences;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;

/**
 * 纯原生 Java 后台音源直链解析器（脱离 WebView 独立运行）：
 * 当手机息屏、锁屏、或切换至其他 App（WebView JS 线程已被 Android / OriginOS 冻结）时，
 * CodaPlaybackService 直接在后台线程解析下一曲真实音频流并驱动 ExoPlayer 无限连续播放。
 */
public final class NativeStreamResolver {
    private static final String DEFAULT_GD_API_BASE = "https://music-api.gdstudio.xyz/api.php";
    private static final String DEFAULT_VKEYS_BASE = "https://api.vkeys.cn/v2/music";
    private static final List<String> DEFAULT_METING_BASES = Arrays.asList(
            "https://api.injahow.cn/meting/",
            "https://api.qijieya.cn/meting/"
    );
    private static final String MANIFEST_PREFS = "joefree_source_manifest_prefs";
    private static final String KEY_MANIFEST_JSON = "manifest_json";
    private static final String DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";
    private static final String MOBILE_UA = "Mozilla/5.0 (Linux; Android 15; Mobile) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36";
    private static final long GD_CB_TTL_MS = 180_000L;
    private static final int GD_TIMEOUT_MS = 4500;

    private static volatile long sGdTrippedUntilMs = 0L;
    private static volatile List<String> sGdApiBases = Collections.singletonList(DEFAULT_GD_API_BASE);
    private static volatile List<String> sVkeysBases = Collections.singletonList(DEFAULT_VKEYS_BASE);
    private static volatile List<String> sMetingBases = DEFAULT_METING_BASES;
    private static volatile List<String> sProviderOrder = Arrays.asList("joox", "netease", "tencent", "kuwo", "kugou", "bilibili", "audius");

    private static boolean isGdTripped() {
        return System.currentTimeMillis() < sGdTrippedUntilMs;
    }

    private static void tripGdBreaker() {
        sGdTrippedUntilMs = System.currentTimeMillis() + GD_CB_TTL_MS;
    }

    private static final class HttpResult {
        final int status;
        @Nullable
        final String body;
        final boolean timedOut;

        HttpResult(int status, @Nullable String body, boolean timedOut) {
            this.status = status;
            this.body = body;
            this.timedOut = timedOut;
        }
    }

    private NativeStreamResolver() {}

    public static void loadPersistedManifest(@Nullable Context ctx) {
        if (ctx == null) return;
        try {
            SharedPreferences sp = ctx.getSharedPreferences(MANIFEST_PREFS, Context.MODE_PRIVATE);
            String json = sp.getString(KEY_MANIFEST_JSON, "");
            if (json != null && !json.trim().isEmpty()) {
                applyRemoteManifestJson(json, null);
            }
        } catch (Throwable ignored) {
        }
    }

    public static void applyRemoteManifestJson(@Nullable String manifestJson, @Nullable Context persistCtx) {
        if (manifestJson == null || manifestJson.trim().isEmpty()) return;
        try {
            JSONObject root = new JSONObject(manifestJson);
            List<String> gd = parseUrlArray(root.optJSONArray("gdApiBases"));
            List<String> vk = parseUrlArray(root.optJSONArray("vkeysBases"));
            List<String> mt = parseUrlArray(root.optJSONArray("metingBases"));
            List<String> po = parseStringArray(root.optJSONArray("providerOrder"));
            if (!gd.isEmpty()) sGdApiBases = gd;
            if (!vk.isEmpty()) sVkeysBases = vk;
            if (!mt.isEmpty()) sMetingBases = mt;
            if (!po.isEmpty()) sProviderOrder = po;
            if (persistCtx != null) {
                persistCtx.getSharedPreferences(MANIFEST_PREFS, Context.MODE_PRIVATE)
                        .edit()
                        .putString(KEY_MANIFEST_JSON, manifestJson)
                        .apply();
            }
        } catch (Throwable ignored) {
        }
    }

    private static List<String> parseUrlArray(@Nullable JSONArray arr) {
        List<String> out = new ArrayList<>();
        if (arr == null) return out;
        for (int i = 0; i < arr.length(); i++) {
            String u = arr.optString(i, "").trim();
            if (u.startsWith("https://") || u.startsWith("http://")) {
                out.add(u);
            }
        }
        return out;
    }

    private static List<String> parseStringArray(@Nullable JSONArray arr) {
        List<String> out = new ArrayList<>();
        if (arr == null) return out;
        for (int i = 0; i < arr.length(); i++) {
            String s = arr.optString(i, "").trim().toLowerCase(Locale.ROOT);
            if (!s.isEmpty()) out.add(s);
        }
        return out;
    }

    private static String getGdApiBase() {
        List<String> list = sGdApiBases;
        return (list != null && !list.isEmpty()) ? list.get(0) : DEFAULT_GD_API_BASE;
    }

    private static String getVkeysBase() {
        List<String> list = sVkeysBases;
        return (list != null && !list.isEmpty()) ? list.get(0) : DEFAULT_VKEYS_BASE;
    }

    private static String getMetingBase() {
        List<String> list = sMetingBases;
        return (list != null && !list.isEmpty()) ? list.get(0) : DEFAULT_METING_BASES.get(0);
    }

    public static final class NativeTrackInfo {
        public String id = "";
        public String title = "JoeFree";
        public String artist = "";
        public String album = "JoeFree Music";
        public String artwork = "";
        public long durationMs = 210000L;
        public String provider = "";
        public String providerTrackId = "";
        public String neteaseId = "";
        public String jooxId = "";
        public String tencentId = "";
        public String tencentMid = "";
        public String kuwoId = "";
        public String kugouId = "";
        public String kugouSqId = "";
        public String kugouHqId = "";
        public String kugou128Id = "";
        public String kugouMixId = "";
        public String bvid = "";
        public String audioUrl = "";
        public long audioUrlTs = 0L;
        public String referer = "";
        public String userAgent = "";
        public boolean liked = false;
        public boolean isLocal = false;

        @NonNull
        public static NativeTrackInfo fromJson(@NonNull JSONObject o) {
            NativeTrackInfo t = new NativeTrackInfo();
            t.id = o.optString("id", "");
            t.title = o.optString("title", "JoeFree");
            t.artist = o.optString("artist", "");
            t.album = o.optString("album", "JoeFree Music");
            t.artwork = o.optString("artwork", "");
            long dur = o.optLong("durationMs", 210000L);
            t.durationMs = dur > 1000L ? dur : 210000L;
            t.provider = o.optString("provider", "");
            t.providerTrackId = o.optString("providerTrackId", "");
            t.neteaseId = o.optString("neteaseId", "");
            t.jooxId = o.optString("jooxId", "");
            t.tencentId = o.optString("tencentId", "");
            t.tencentMid = o.optString("tencentMid", "");
            t.kuwoId = o.optString("kuwoId", "");
            t.kugouId = o.optString("kugouId", "");
            t.kugouSqId = o.optString("kugouSqId", "");
            t.kugouHqId = o.optString("kugouHqId", "");
            t.kugou128Id = o.optString("kugou128Id", "");
            t.kugouMixId = o.optString("kugouMixId", "");
            t.bvid = o.optString("bvid", "");
            t.audioUrl = o.optString("audioUrl", "");
            t.audioUrlTs = t.audioUrl.startsWith("http") ? System.currentTimeMillis() : 0L;
            t.referer = o.optString("referer", "");
            t.userAgent = o.optString("userAgent", "");
            t.liked = o.optBoolean("liked", false);
            t.isLocal = o.optBoolean("isLocal", false);
            return t;
        }
    }

    public static final class ResolvedStream {
        public final String url;
        public final String referer;
        public final String userAgent;
        public final String sourceLabel;

        public ResolvedStream(String url, String referer, String userAgent, String sourceLabel) {
            this.url = url;
            this.referer = referer != null ? referer : "";
            this.userAgent = userAgent != null ? userAgent : "";
            this.sourceLabel = sourceLabel != null ? sourceLabel : "";
        }
    }

    @Nullable
    public static ResolvedStream resolve(
            @Nullable NativeTrackInfo track,
            @Nullable String neteaseCookie,
            @Nullable String qqCookie,
            @Nullable String preferredBr,
            boolean forceRefresh
    ) {
        return resolve(track, neteaseCookie, qqCookie, "", preferredBr, forceRefresh);
    }

    @Nullable
    public static ResolvedStream resolve(
            @Nullable NativeTrackInfo track,
            @Nullable String neteaseCookie,
            @Nullable String qqCookie,
            @Nullable String kugouAuthJson,
            @Nullable String preferredBr,
            boolean forceRefresh
    ) {
        if (track == null || track.isLocal) return null;
        String pref = (preferredBr != null && !preferredBr.isEmpty()) ? preferredBr : "320";

        // 1) 已有未过期有效直链（10 分钟内）直接复用，秒切不卡顿
        if (!forceRefresh
                && track.audioUrl != null
                && track.audioUrl.startsWith("http")
                && (System.currentTimeMillis() - track.audioUrlTs) < 10 * 60 * 1000L) {
            return new ResolvedStream(track.audioUrl, track.referer, track.userAgent, track.provider);
        }

        // 2) 严格优先按用户已锁定/当前指定的 track.provider 精确直连，绝不被旧 neteaseId 抢占回默认源！
        String prefProv = track.provider != null ? track.provider.trim().toLowerCase(Locale.ROOT) : "";
        if (!prefProv.isEmpty()) {
            ResolvedStream pinned = resolveByProvider(prefProv, track, neteaseCookie, qqCookie, kugouAuthJson, pref);
            if (pinned != null) return cacheAndReturn(track, pinned);
        }

        // 2.5) 若指定源暂不可用，按热更新清单优先级顺序依次尝试曲目携带的其他已知平台 ID
        List<String> order = sProviderOrder;
        for (String fp : order) {
            if (fp == null || fp.equals(prefProv)) continue;
            ResolvedStream rs = resolveByProvider(fp, track, neteaseCookie, qqCookie, kugouAuthJson, pref);
            if (rs != null) return cacheAndReturn(track, rs);
        }

        // 3) 跨源后台原唱自愈（带归一化曲目指纹校验 + gdstudio 熔断直切实时 vkeys QQ/网易云 + 酷狗/酷我 + B站 DASH）
        String q = buildCleanSearchQuery(track.title, track.artist);
        long expDurSec = track.durationMs > 1000L ? (track.durationMs / 1000L) : 0L;
        if (!q.isEmpty()) {
            if (!isGdTripped()) {
                ResolvedStream kuwoMatch = searchAndResolveGd("kuwo", q, track.title, track.artist, expDurSec, pref);
                if (kuwoMatch != null) return cacheAndReturn(track, kuwoMatch);

                ResolvedStream jooxMatch = searchAndResolveGd("joox", q, track.title, track.artist, expDurSec, pref);
                if (jooxMatch != null) return cacheAndReturn(track, jooxMatch);

                if (!"netease".equals(prefProv)) {
                    ResolvedStream neteaseMatch = searchAndResolveGd("netease", q, track.title, track.artist, expDurSec, pref);
                    if (neteaseMatch != null) return cacheAndReturn(track, neteaseMatch);
                }
            }

            ResolvedStream kgMatch = searchAndResolveKugou(q, track.title, track.artist, expDurSec, kugouAuthJson, pref);
            if (kgMatch != null) return cacheAndReturn(track, kgMatch);

            ResolvedStream vkTencent = searchAndResolveVkeysTencent(q, track.title, track.artist, expDurSec, qqCookie, pref);
            if (vkTencent != null) return cacheAndReturn(track, vkTencent);

            ResolvedStream vkNetease = searchAndResolveVkeysNetease(q, track.title, track.artist, expDurSec, neteaseCookie, pref);
            if (vkNetease != null) return cacheAndReturn(track, vkNetease);

            ResolvedStream biliMatch = searchAndResolveBilibili(q, track.title, track.artist);
            if (biliMatch != null) return cacheAndReturn(track, biliMatch);
        }

        // 4) 兜底：若原有音频 URL 仍存在且不是强制淘汰，可尝试继续使用
        if (!forceRefresh && track.audioUrl != null && track.audioUrl.startsWith("http")) {
            return new ResolvedStream(track.audioUrl, track.referer, track.userAgent, track.provider);
        }
        return null;
    }

    @Nullable
    private static ResolvedStream resolveByProvider(
            String prov,
            NativeTrackInfo track,
            @Nullable String neteaseCookie,
            @Nullable String qqCookie,
            @Nullable String kugouAuthJson,
            String pref
    ) {
        if ("netease".equals(prov)) {
            String nid = !track.neteaseId.isEmpty() ? track.neteaseId
                    : ("netease".equals(track.provider) ? track.providerTrackId : "");
            if (!nid.isEmpty()) {
                ResolvedStream neAuth = resolveNeteaseAuth(nid, neteaseCookie, pref);
                if (neAuth != null) return neAuth;
                ResolvedStream neGd = resolveGdUrl("netease", nid, pref);
                if (neGd != null) return neGd;
                ResolvedStream neVkeys = resolveVkeysNeteaseUrl(nid, pref);
                if (neVkeys != null) return neVkeys;
                ResolvedStream neMeting = resolveMetingNetease(nid);
                if (neMeting != null) return neMeting;
            }
            return null;
        }
        if ("joox".equals(prov)) {
            String jid = !track.jooxId.isEmpty() ? track.jooxId
                    : ("joox".equals(track.provider) ? track.providerTrackId : "");
            if (!jid.isEmpty()) {
                return resolveGdUrl("joox", jid, pref);
            }
            return null;
        }
        if ("tencent".equals(prov)) {
            if (!track.tencentMid.isEmpty() || !track.tencentId.isEmpty() || "tencent".equals(track.provider)) {
                String tid = !track.tencentId.isEmpty() ? track.tencentId : track.providerTrackId;
                return resolveTencentUrl(track.tencentMid, tid, qqCookie, pref);
            }
            return null;
        }
        if ("bilibili".equals(prov)) {
            String bv = !track.bvid.isEmpty() ? track.bvid
                    : ("bilibili".equals(track.provider) ? track.providerTrackId : "");
            if (bv != null && bv.toUpperCase(Locale.ROOT).startsWith("BV")) {
                return resolveBilibiliAudio(bv);
            }
            return null;
        }
        if ("kuwo".equals(prov)) {
            String kid = !track.kuwoId.isEmpty() ? track.kuwoId
                    : ("kuwo".equals(track.provider) ? track.providerTrackId : "");
            if (!kid.isEmpty()) {
                ResolvedStream kwGd = resolveGdUrl("kuwo", kid, pref);
                if (kwGd != null) return kwGd;
                ResolvedStream kwPub = resolveKuwoPublicUrl(kid);
                if (kwPub != null) return kwPub;
            }
            return null;
        }
        if ("kugou".equals(prov)) {
            String gid = !track.kugouId.isEmpty() ? track.kugouId
                    : ("kugou".equals(track.provider) ? track.providerTrackId : "");
            if (!gid.isEmpty() || !track.kugouSqId.isEmpty() || !track.kugouHqId.isEmpty() || !track.kugou128Id.isEmpty()) {
                long expDurSec = track.durationMs > 1000L ? (track.durationMs / 1000L) : 0L;
                ResolvedStream kgDirect = resolveKugouDirect(
                        gid, track.kugouSqId, track.kugouHqId, track.kugou128Id,
                        track.kugouMixId, expDurSec, kugouAuthJson, pref
                );
                if (kgDirect != null) return kgDirect;
            }
            return null;
        }
        if ("audius".equals(prov)) {
            String aid = "audius".equals(track.provider) ? track.providerTrackId : "";
            if (!aid.isEmpty()) {
                return resolveAudiusUrl(aid);
            }
            return null;
        }
        return null;
    }

    private static ResolvedStream cacheAndReturn(NativeTrackInfo track, ResolvedStream rs) {
        track.audioUrl = rs.url;
        track.audioUrlTs = System.currentTimeMillis();
        track.referer = rs.referer;
        track.userAgent = rs.userAgent;
        return rs;
    }

    @Nullable
    private static ResolvedStream resolveNeteaseAuth(String neteaseId, @Nullable String cookie, String prefBr) {
        if (cookie == null || cookie.trim().isEmpty()) return null;
        String ck = cookie.contains("=") ? cookie.trim() : ("MUSIC_U=" + cookie.trim());
        String[] levels = new String[]{"hires", "lossless", "exhigh", "higher", "standard"};
        int startIdx = 2; // exhigh default
        if ("999".equals(prefBr)) startIdx = 0;
        else if ("740".equals(prefBr)) startIdx = 1;
        else if ("192".equals(prefBr)) startIdx = 3;
        else if ("128".equals(prefBr)) startIdx = 4;

        Map<String, String> headers = new HashMap<>();
        headers.put("Referer", "https://music.163.com/");
        headers.put("Cookie", "os=pc; " + ck);

        for (int i = startIdx; i < levels.length; i++) {
            try {
                String url = "https://music.163.com/api/song/enhance/player/url/v1?ids=[" +
                        URLEncoder.encode(neteaseId, "UTF-8") + "]&level=" + levels[i] + "&encodeType=mp3";
                String body = httpText("POST", url, "", headers, 6500);
                if (body == null || body.isEmpty()) continue;
                JSONObject root = new JSONObject(body);
                int rootCode = root.optInt("code", 200);
                if (rootCode == 301 || rootCode == -460) return null;
                JSONArray arr = root.optJSONArray("data");
                if (arr != null && arr.length() > 0) {
                    JSONObject item = arr.optJSONObject(0);
                    if (item != null) {
                        int itemCode = item.optInt("code", 200);
                        if (itemCode == 301 || itemCode == -460) return null;
                        String audioUrl = item.optString("url", "");
                        boolean isTrial = !item.isNull("freeTrialInfo");
                        if (audioUrl.startsWith("http") && !isTrial) {
                            return new ResolvedStream(audioUrl.replaceFirst("^http://", "https://"), "", "", "netease-official");
                        }
                    }
                }
            } catch (Throwable ignored) {
            }
        }
        return null;
    }

    @Nullable
    private static ResolvedStream resolveTencentUrl(String mid, String id, @Nullable String qqCookie, String prefBr) {
        String songMid = mid != null ? mid.trim() : "";
        // 1) 官方 CgiGetVkey（支持已登录 QQ Cookie 解锁 VIP 或免登录免费曲）
        if (!songMid.isEmpty()) {
            try {
                String uin = "0";
                if (qqCookie != null && !qqCookie.isEmpty()) {
                    java.util.regex.Matcher m = java.util.regex.Pattern.compile("(?:^|;\\s*)(?:uin|p_uin)=o?(\\d+)").matcher(qqCookie);
                    if (m.find() && m.group(1) != null) uin = m.group(1);
                }
                Map<String, String> headers = new HashMap<>();
                headers.put("Content-Type", "application/json");
                headers.put("Referer", "https://y.qq.com/");
                headers.put("User-Agent", DESKTOP_UA);
                if (qqCookie != null && !qqCookie.trim().isEmpty()) {
                    headers.put("Cookie", qqCookie.trim());
                }

                // 先探测真实 media_mid（原代码误用 songMid+songMid 导致 CgiGetVkey 恒返回空 purl）
                String mediaMid = songMid;
                try {
                    JSONObject probeParam = new JSONObject();
                    probeParam.put("guid", "10000");
                    probeParam.put("songmid", new JSONArray().put(songMid));
                    probeParam.put("songtype", new JSONArray().put(0));
                    probeParam.put("uin", uin);
                    probeParam.put("loginflag", 1);
                    probeParam.put("platform", "20");
                    JSONObject probeReq = new JSONObject();
                    probeReq.put("module", "vkey.GetVkeyServer");
                    probeReq.put("method", "CgiGetVkey");
                    probeReq.put("param", probeParam);
                    JSONObject probeComm = new JSONObject();
                    probeComm.put("uin", uin);
                    probeComm.put("format", "json");
                    probeComm.put("ct", 24);
                    probeComm.put("cv", 0);
                    JSONObject probePayload = new JSONObject();
                    probePayload.put("req_0", probeReq);
                    probePayload.put("comm", probeComm);
                    String pResp = httpText("POST", "https://u.y.qq.com/cgi-bin/musicu.fcg", probePayload.toString(), headers, 5500);
                    if (pResp != null && !pResp.isEmpty()) {
                        JSONObject pRoot = new JSONObject(pResp);
                        JSONObject pData = pRoot.optJSONObject("req_0") != null ? pRoot.optJSONObject("req_0").optJSONObject("data") : null;
                        JSONArray pInfos = pData != null ? pData.optJSONArray("midurlinfo") : null;
                        JSONObject pInfo = (pInfos != null && pInfos.length() > 0) ? pInfos.optJSONObject(0) : null;
                        if (pInfo != null) {
                            String fn = pInfo.optString("filename", "");
                            java.util.regex.Matcher mm = java.util.regex.Pattern.compile("^[A-Z]\\d{3}([0-9A-Za-z]{12,18})\\.").matcher(fn);
                            if (mm.find() && mm.group(1) != null) mediaMid = mm.group(1);
                        }
                    }
                } catch (Throwable ignored) {
                }

                String[] prefixes = ("999".equals(prefBr) || "740".equals(prefBr))
                        ? new String[]{"F000", "M800", "M500", "C400"}
                        : new String[]{"M800", "M500", "C400"};
                String[] exts = ("999".equals(prefBr) || "740".equals(prefBr))
                        ? new String[]{".flac", ".mp3", ".mp3", ".m4a"}
                        : new String[]{".mp3", ".mp3", ".m4a"};

                JSONArray filenames = new JSONArray();
                JSONArray songmids = new JSONArray();
                JSONArray songtypes = new JSONArray();
                for (int i = 0; i < prefixes.length; i++) {
                    filenames.put(prefixes[i] + mediaMid + exts[i]);
                    songmids.put(songMid);
                    songtypes.put(0);
                }
                JSONObject param = new JSONObject();
                param.put("guid", "10000");
                param.put("songmid", songmids);
                param.put("songtype", songtypes);
                param.put("filename", filenames);
                param.put("uin", uin);
                param.put("loginflag", 1);
                param.put("platform", "20");

                JSONObject req0 = new JSONObject();
                req0.put("module", "vkey.GetVkeyServer");
                req0.put("method", "CgiGetVkey");
                req0.put("param", param);

                JSONObject comm = new JSONObject();
                comm.put("uin", uin);
                comm.put("format", "json");
                comm.put("ct", 24);
                comm.put("cv", 0);

                JSONObject payload = new JSONObject();
                payload.put("req_0", req0);
                payload.put("comm", comm);

                String resp = httpText("POST", "https://u.y.qq.com/cgi-bin/musicu.fcg", payload.toString(), headers, 7000);
                if (resp != null && !resp.isEmpty()) {
                    JSONObject root = new JSONObject(resp);
                    JSONObject data = root.optJSONObject("req_0") != null ? root.optJSONObject("req_0").optJSONObject("data") : null;
                    if (data != null) {
                        JSONArray sips = data.optJSONArray("sip");
                        String sip = (sips != null && sips.length() > 0) ? sips.optString(0, "https://aqqmusic.tc.qq.com/") : "https://aqqmusic.tc.qq.com/";
                        JSONArray infos = data.optJSONArray("midurlinfo");
                        if (infos != null) {
                            for (int i = 0; i < infos.length(); i++) {
                                JSONObject info = infos.optJSONObject(i);
                                if (info == null) continue;
                                String purl = info.optString("purl", "");
                                if (purl != null && !purl.isEmpty() && !purl.startsWith("RS02")) {
                                    String full = (sip.endsWith("/") ? sip : (sip + "/")) + purl;
                                    return new ResolvedStream(full.replaceFirst("^http://", "https://"), "https://y.qq.com/", DESKTOP_UA, "tencent-official");
                                }
                            }
                        }
                    }
                }
            } catch (Throwable ignored) {
            }

            // 2) vkeys 通道（质量级联降档 8 -> 6 -> 4，优先放行完整版、拒绝 RS02 试听）
            int[] qualities = ("999".equals(prefBr) || "740".equals(prefBr))
                    ? new int[]{10, 8, 6, 4}
                    : new int[]{8, 6, 4};
            for (int qVal : qualities) {
                try {
                    String qUrl = getVkeysBase() + "/tencent?mid=" + URLEncoder.encode(songMid, "UTF-8") + "&quality=" + qVal;
                    String resp = httpText("GET", qUrl, null, null, 6500);
                    if (resp != null && !resp.isEmpty()) {
                        JSONObject root = new JSONObject(resp);
                        if (root.optInt("code", 0) != 200) continue;
                        JSONObject d = root.optJSONObject("data");
                        if (d != null) {
                            String u = d.optString("url", "");
                            String qLabel = d.optString("quality", "");
                            if (u.startsWith("http")) {
                                if (u.contains("/RS02") || qLabel.contains("试听")) break;
                                return new ResolvedStream(u.replaceFirst("^http://", "https://"), "https://y.qq.com/", DESKTOP_UA, "vkeys-tencent");
                            }
                        }
                    }
                } catch (Throwable ignored) {
                }
            }
        }
        return null;
    }

    @Nullable
    private static ResolvedStream resolveAudiusUrl(String trackId) {
        if (trackId == null || trackId.trim().isEmpty()) return null;
        HttpURLConnection conn = null;
        try {
            String cur = "https://discoveryprovider.audius.co/v1/tracks/"
                    + URLEncoder.encode(trackId.trim(), "UTF-8")
                    + "/stream?app_name=JoeFree";
            for (int r = 0; r < 5; r++) {
                URL u = new URL(cur);
                conn = (HttpURLConnection) u.openConnection();
                conn.setRequestMethod("HEAD");
                conn.setConnectTimeout(6000);
                conn.setReadTimeout(6000);
                conn.setInstanceFollowRedirects(false);
                conn.setRequestProperty("User-Agent", MOBILE_UA);
                int st = conn.getResponseCode();
                if (st == 301 || st == 302 || st == 303 || st == 307 || st == 308) {
                    String loc = conn.getHeaderField("Location");
                    conn.disconnect();
                    conn = null;
                    if (loc == null || loc.isEmpty()) break;
                    cur = new URL(u, loc).toString();
                    continue;
                }
                if (st >= 200 && st < 400 && cur.startsWith("http")) {
                    return new ResolvedStream(cur, "", "", "audius");
                }
                break;
            }
            return new ResolvedStream(cur, "", "", "audius");
        } catch (Throwable ignored) {
            return null;
        } finally {
            if (conn != null) {
                try { conn.disconnect(); } catch (Exception ignored) {}
            }
        }
    }

    @Nullable
    private static ResolvedStream resolveGdUrl(String source, String trackId, String prefBr) {
        if (isGdTripped()) return null;
        if (!"netease".equals(source) && !"joox".equals(source) && !"kuwo".equals(source) && !"kugou".equals(source)) return null;
        String[] allOrder = new String[]{"999", "740", "320", "192", "128"};
        int start = 2;
        for (int i = 0; i < allOrder.length; i++) {
            if (allOrder[i].equals(prefBr)) {
                start = i;
                break;
            }
        }
        List<String> bases = sGdApiBases;
        if (bases == null || bases.isEmpty()) bases = Collections.singletonList(DEFAULT_GD_API_BASE);
        for (String gdBase : bases) {
            if (isGdTripped()) return null;
            for (int i = start; i < allOrder.length; i++) {
                try {
                    String url = gdBase + "?types=url&source=" + URLEncoder.encode(source, "UTF-8")
                            + "&id=" + URLEncoder.encode(trackId, "UTF-8")
                            + "&br=" + allOrder[i];
                    HttpResult hr = httpRequestResult("GET", url, null, null, GD_TIMEOUT_MS);
                    if (hr.timedOut || hr.status == 521 || hr.status == 522 || hr.status == 524 || hr.status == 403) {
                        tripGdBreaker();
                        return null;
                    }
                    String resp = hr.body;
                    if (resp == null || !resp.trim().startsWith("{")) continue;
                    JSONObject obj = new JSONObject(resp);
                    String audioUrl = obj.optString("url", "");
                    long size = obj.optLong("size", 0L);
                    long minSize = "netease".equals(source) ? 1400000L : 150000L;
                    if (audioUrl.startsWith("http") && (size == 0L || size >= minSize)) {
                        return new ResolvedStream(audioUrl, "", "", "gd-" + source);
                    }
                } catch (Throwable ignored) {
                }
            }
        }
        return null;
    }

    @Nullable
    private static ResolvedStream resolveVkeysNeteaseUrl(String neteaseId, String prefBr) {
        if (neteaseId == null || neteaseId.trim().isEmpty()) return null;
        int[] qualities = ("999".equals(prefBr) || "740".equals(prefBr))
                ? new int[]{4, 3, 2, 1}
                : new int[]{3, 2, 1};
        for (int qVal : qualities) {
            try {
                String qUrl = getVkeysBase() + "/netease?id=" + URLEncoder.encode(neteaseId.trim(), "UTF-8") + "&quality=" + qVal;
                String resp = httpText("GET", qUrl, null, null, 5500);
                if (resp == null || resp.isEmpty()) continue;
                JSONObject root = new JSONObject(resp);
                if (root.optInt("code", 0) != 200) continue;
                JSONObject d = root.optJSONObject("data");
                if (d != null) {
                    String u = d.optString("url", "");
                    String qLabel = d.optString("quality", "");
                    if (u.startsWith("http") && !qLabel.contains("试听")) {
                        return new ResolvedStream(u.replaceFirst("^http://", "https://"), "https://music.163.com/", DESKTOP_UA, "vkeys-netease");
                    }
                }
            } catch (Throwable ignored) {
            }
        }
        return null;
    }

    @Nullable
    private static ResolvedStream searchAndResolveVkeysTencent(String query, String targetTitle, String targetArtist, long expectedDurSec, @Nullable String qqCookie, String prefBr) {
        try {
            String url = getVkeysBase() + "/tencent?word=" + URLEncoder.encode(query, "UTF-8") + "&num=8";
            String resp = httpText("GET", url, null, null, 5500);
            if (resp == null || resp.isEmpty()) return null;
            JSONObject root = new JSONObject(resp);
            JSONArray arr = root.optJSONArray("data");
            if (arr == null || arr.length() == 0) return null;
            String bestMid = "";
            String bestId = "";
            int bestScore = -9999;
            String normTitle = normText(targetTitle);
            String normArtist = normText(targetArtist);
            boolean origHasVariantTag = hasVariantTag(targetTitle);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item == null) continue;
                String mid = item.optString("mid", "");
                String id = item.optString("id", "");
                String song = item.optString("song", "");
                String singer = item.optString("singer", "");
                if ((mid.isEmpty() && id.isEmpty()) || song.isEmpty()) continue;
                long durSec = parseIntervalSeconds(item.optString("interval", ""));
                int sc = scoreCandidate(song, singer, durSec, normTitle, normArtist, expectedDurSec, origHasVariantTag);
                if (sc > bestScore) {
                    bestScore = sc;
                    bestMid = mid;
                    bestId = id;
                }
            }
            if ((!bestMid.isEmpty() || !bestId.isEmpty()) && bestScore >= 15) {
                return resolveTencentUrl(bestMid, bestId, qqCookie, prefBr);
            }
        } catch (Throwable ignored) {
        }
        return null;
    }

    @Nullable
    private static ResolvedStream searchAndResolveVkeysNetease(String query, String targetTitle, String targetArtist, long expectedDurSec, @Nullable String neteaseCookie, String prefBr) {
        try {
            String url = getVkeysBase() + "/netease?word=" + URLEncoder.encode(query, "UTF-8") + "&num=8";
            String resp = httpText("GET", url, null, null, 5500);
            if (resp == null || resp.isEmpty()) return null;
            JSONObject root = new JSONObject(resp);
            JSONArray arr = root.optJSONArray("data");
            if (arr == null || arr.length() == 0) return null;
            String bestId = "";
            int bestScore = -9999;
            String normTitle = normText(targetTitle);
            String normArtist = normText(targetArtist);
            boolean origHasVariantTag = hasVariantTag(targetTitle);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item == null) continue;
                String id = item.optString("id", "");
                String song = item.optString("song", "");
                String singer = item.optString("singer", "");
                if (id.isEmpty() || song.isEmpty()) continue;
                long durSec = parseIntervalSeconds(item.optString("interval", ""));
                int sc = scoreCandidate(song, singer, durSec, normTitle, normArtist, expectedDurSec, origHasVariantTag);
                if (sc > bestScore) {
                    bestScore = sc;
                    bestId = id;
                }
            }
            if (!bestId.isEmpty() && bestScore >= 15) {
                ResolvedStream auth = resolveNeteaseAuth(bestId, neteaseCookie, prefBr);
                if (auth != null) return auth;
                ResolvedStream vk = resolveVkeysNeteaseUrl(bestId, prefBr);
                if (vk != null) return vk;
                return resolveMetingNetease(bestId);
            }
        } catch (Throwable ignored) {
        }
        return null;
    }

    private static long parseIntervalSeconds(@Nullable String raw) {
        if (raw == null || raw.trim().isEmpty()) return 0L;
        try {
            String s = raw.trim();
            if (s.contains(":")) {
                String[] parts = s.split(":");
                if (parts.length == 2) {
                    return Long.parseLong(parts[0].trim()) * 60L + Long.parseLong(parts[1].trim());
                }
            }
            long v = Long.parseLong(s);
            return v > 2000L ? (v / 1000L) : v;
        } catch (Throwable ignored) {
            return 0L;
        }
    }

    @Nullable
    private static ResolvedStream resolveKuwoPublicUrl(String rawId) {
        if (rawId == null || rawId.trim().isEmpty()) return null;
        try {
            String rid = rawId.trim().replaceFirst("^MUSIC_", "");
            Map<String, String> h = new HashMap<>();
            h.put("Referer", "https://www.kuwo.cn/");
            List<String> candidates = new ArrayList<>();
            // 1) JSON convert_url3
            try {
                String r3 = httpText("GET", "https://antiserver.kuwo.cn/anti.s?type=convert_url3&rid="
                        + URLEncoder.encode(rid, "UTF-8") + "&format=mp3", null, h, 5500);
                if (r3 != null && r3.trim().startsWith("{")) {
                    JSONObject obj = new JSONObject(r3.trim());
                    String u = obj.optString("url", "").trim();
                    if (u.startsWith("http://") || u.startsWith("https://")) candidates.add(u);
                }
            } catch (Throwable ignored) {
            }
            // 2) Legacy text convert_url
            try {
                String r1 = httpText("GET", "https://antiserver.kuwo.cn/anti.s?type=convert_url&rid=MUSIC_"
                        + URLEncoder.encode(rid, "UTF-8") + "&format=mp3&response=url", null, h, 5500);
                if (r1 != null) {
                    String trimmed = r1.trim();
                    if ((trimmed.startsWith("http://") || trimmed.startsWith("https://")) && !candidates.contains(trimmed)) {
                        candidates.add(trimmed);
                    }
                }
            } catch (Throwable ignored) {
            }
            for (String cand : candidates) {
                String playUrl = cand.replaceFirst("^http://", "https://");
                long cl = headContentLength(playUrl, "https://www.kuwo.cn/");
                // 过滤酷我受限曲返回的约 181KB“请开通会员”提示音频
                if (cl > 0L && cl < 600_000L) continue;
                return new ResolvedStream(playUrl, "https://www.kuwo.cn/", MOBILE_UA, "kuwo-public");
            }
        } catch (Throwable ignored) {
        }
        return null;
    }

    private static long headContentLength(String targetUrl, String referer) {
        HttpURLConnection conn = null;
        try {
            URL u = new URL(targetUrl);
            conn = (HttpURLConnection) u.openConnection();
            conn.setRequestMethod("HEAD");
            conn.setConnectTimeout(4200);
            conn.setReadTimeout(4200);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestProperty("User-Agent", MOBILE_UA);
            if (referer != null && !referer.isEmpty()) {
                conn.setRequestProperty("Referer", referer);
            }
            int st = conn.getResponseCode();
            if (st >= 200 && st < 300) {
                return conn.getContentLengthLong();
            }
        } catch (Throwable ignored) {
        } finally {
            if (conn != null) {
                try { conn.disconnect(); } catch (Exception ignored) {}
            }
        }
        return -1L;
    }

    @Nullable
    private static ResolvedStream resolveMetingNetease(String neteaseId) {
        if (neteaseId == null || !neteaseId.matches("\\d+")) return null;
        List<String> bases = sMetingBases != null && !sMetingBases.isEmpty() ? sMetingBases : DEFAULT_METING_BASES;
        for (String base : bases) {
            if (base == null || !base.startsWith("http")) continue;
            HttpURLConnection conn = null;
            try {
                String cur = base + "?server=netease&type=url&id=" + URLEncoder.encode(neteaseId, "UTF-8");
                for (int r = 0; r < 6; r++) {
                    URL u = new URL(cur);
                    conn = (HttpURLConnection) u.openConnection();
                    conn.setRequestMethod("HEAD");
                    conn.setConnectTimeout(5500);
                    conn.setReadTimeout(5500);
                    conn.setInstanceFollowRedirects(false);
                    conn.setRequestProperty("User-Agent", MOBILE_UA);
                    int st = conn.getResponseCode();
                    if (st == 301 || st == 302 || st == 303 || st == 307 || st == 308) {
                        String loc = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (loc == null || loc.isEmpty()) break;
                        cur = new URL(u, loc).toString();
                        continue;
                    }
                    long cl = conn.getContentLengthLong();
                    if (st >= 200 && st < 300 && cl >= 1500000L && cur.startsWith("http")) {
                        return new ResolvedStream(cur, "", "", "meting-netease");
                    }
                    break;
                }
            } catch (Throwable ignored) {
            } finally {
                if (conn != null) {
                    try { conn.disconnect(); } catch (Exception ignored) {}
                }
            }
        }
        return null;
    }

    @Nullable
    private static ResolvedStream resolveBilibiliAudio(String bvid) {
        try {
            Map<String, String> h = new HashMap<>();
            h.put("Referer", "https://www.bilibili.com/");
            h.put("User-Agent", DESKTOP_UA);
            String viewJson = httpText("GET", "https://api.bilibili.com/x/web-interface/view?bvid=" + URLEncoder.encode(bvid, "UTF-8"), null, h, 7000);
            if (viewJson == null || viewJson.isEmpty()) return null;
            JSONObject vRoot = new JSONObject(viewJson);
            JSONObject vData = vRoot.optJSONObject("data");
            if (vData == null) return null;
            long cid = vData.optLong("cid", 0L);
            if (cid <= 0L) return null;

            String playUrl = "https://api.bilibili.com/x/player/playurl?bvid=" + URLEncoder.encode(bvid, "UTF-8")
                    + "&cid=" + cid + "&fnval=16&fnver=0&fourk=0";
            String playJson = httpText("GET", playUrl, null, h, 7500);
            if (playJson != null && !playJson.isEmpty()) {
                JSONObject pRoot = new JSONObject(playJson);
                JSONObject pData = pRoot.optJSONObject("data");
                JSONObject dash = pData != null ? pData.optJSONObject("dash") : null;
                JSONArray audios = dash != null ? dash.optJSONArray("audio") : null;
                if (audios != null && audios.length() > 0) {
                    int[] preferIds = new int[]{30280, 30232, 30216};
                    JSONObject chosen = null;
                    for (int pid : preferIds) {
                        for (int i = 0; i < audios.length(); i++) {
                            JSONObject a = audios.optJSONObject(i);
                            if (a != null && a.optInt("id", 0) == pid) {
                                chosen = a;
                                break;
                            }
                        }
                        if (chosen != null) break;
                    }
                    if (chosen == null) chosen = audios.optJSONObject(0);
                    if (chosen != null) {
                        String bestUrl = chosen.optString("baseUrl", chosen.optString("base_url", ""));
                        if (bestUrl.startsWith("http")) {
                            return new ResolvedStream(bestUrl, "https://www.bilibili.com/", DESKTOP_UA, "bilibili");
                        }
                    }
                }
            }
            // HTML5 渐进式 MP4 兜底
            String h5Url = "https://api.bilibili.com/x/player/playurl?bvid=" + URLEncoder.encode(bvid, "UTF-8")
                    + "&cid=" + cid + "&qn=64&platform=html5&high_quality=1";
            String h5Json = httpText("GET", h5Url, null, h, 7000);
            if (h5Json != null && !h5Json.isEmpty()) {
                JSONObject hRoot = new JSONObject(h5Json);
                JSONObject hData = hRoot.optJSONObject("data");
                JSONArray durl = hData != null ? hData.optJSONArray("durl") : null;
                if (durl != null && durl.length() > 0) {
                    String u = durl.optJSONObject(0).optString("url", "");
                    if (u.startsWith("http")) {
                        return new ResolvedStream(u, "https://www.bilibili.com/", DESKTOP_UA, "bilibili-h5");
                    }
                }
            }
        } catch (Throwable ignored) {
        }
        return null;
    }

    @Nullable
    private static ResolvedStream searchAndResolveGd(String source, String query, String targetTitle, String targetArtist, long expectedDurSec, String prefBr) {
        if (isGdTripped()) return null;
        try {
            String url = getGdApiBase() + "?types=search&source=" + URLEncoder.encode(source, "UTF-8")
                    + "&name=" + URLEncoder.encode(query, "UTF-8") + "&count=8&pages=1";
            HttpResult hr = httpRequestResult("GET", url, null, null, GD_TIMEOUT_MS);
            if (hr.timedOut || hr.status == 521 || hr.status == 522 || hr.status == 524 || hr.status == 403) {
                tripGdBreaker();
                return null;
            }
            String resp = hr.body;
            if (resp == null || !resp.trim().startsWith("[")) return null;
            JSONArray arr = new JSONArray(resp);
            String bestId = "";
            int bestScore = -9999;
            String normTitle = normText(targetTitle);
            String normArtist = normText(targetArtist);
            boolean origHasVariantTag = hasVariantTag(targetTitle);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item == null) continue;
                String id = item.optString("id", "");
                String name = item.optString("name", "");
                if (id.isEmpty() || name.isEmpty()) continue;
                StringBuilder artistSb = new StringBuilder();
                JSONArray aArr = item.optJSONArray("artist");
                if (aArr != null) {
                    for (int j = 0; j < aArr.length(); j++) {
                        if (j > 0) artistSb.append("/");
                        artistSb.append(aArr.optString(j, ""));
                    }
                } else {
                    artistSb.append(item.optString("artist", ""));
                }
                String aStr = artistSb.toString();
                long candDurSec = item.optLong("duration", item.optLong("dt", 0L));
                if (candDurSec > 2000L) candDurSec = candDurSec / 1000L;
                int sc = scoreCandidate(name, aStr, candDurSec, normTitle, normArtist, expectedDurSec, origHasVariantTag);
                if (sc > bestScore) {
                    bestScore = sc;
                    bestId = id;
                }
            }
            if (!bestId.isEmpty() && bestScore >= 15) {
                return resolveGdUrl(source, bestId, prefBr);
            }
        } catch (Throwable ignored) {
        }
        return null;
    }

    @Nullable
    private static ResolvedStream searchAndResolveBilibili(String query, String targetTitle, String targetArtist) {
        try {
            Map<String, String> h = new HashMap<>();
            h.put("Referer", "https://www.bilibili.com/");
            h.put("User-Agent", DESKTOP_UA);
            h.put("Cookie", "buvid3=JOEFREE-NATIVE-BG-001");
            String url = "https://api.bilibili.com/x/web-interface/search/type?search_type=video&keyword="
                    + URLEncoder.encode(query + " 原唱", "UTF-8") + "&page=1&page_size=8";
            String resp = httpText("GET", url, null, h, 7000);
            if (resp == null || resp.isEmpty()) return null;
            JSONObject root = new JSONObject(resp);
            JSONObject data = root.optJSONObject("data");
            JSONArray result = data != null ? data.optJSONArray("result") : null;
            if (result == null) return null;
            String normTitle = normText(targetTitle);
            String normArtist = normText(targetArtist);
            for (int i = 0; i < Math.min(result.length(), 6); i++) {
                JSONObject item = result.optJSONObject(i);
                if (item == null) continue;
                String bvid = item.optString("bvid", "");
                String rawTitle = item.optString("title", "").replaceAll("<[^>]+>", "");
                if (bvid.isEmpty()) continue;
                String nt = normText(rawTitle);
                if (nt.contains("翻唱") || nt.contains("cover") || nt.contains("dj") || nt.contains("伴奏")) continue;
                if (!normTitle.isEmpty() && !nt.contains(normTitle)) continue;
                if (!normArtist.isEmpty() && normArtist.length() >= 2 && !nt.contains(normArtist)) continue;
                ResolvedStream rs = resolveBilibiliAudio(bvid);
                if (rs != null) return rs;
            }
        } catch (Throwable ignored) {
        }
        return null;
    }

    private static boolean hasVariantTag(@Nullable String raw) {
        if (raw == null || raw.isEmpty()) return false;
        String low = raw.toLowerCase(Locale.ROOT);
        return low.contains("翻唱") || low.contains("翻自") || low.contains("原唱:") || low.contains("原唱：")
                || low.contains("cover") || low.contains("live") || low.contains("现场")
                || low.contains("dj") || low.contains("remix") || low.contains("伴奏")
                || low.contains("纯音乐") || low.contains("0.8x") || low.contains("1.2x")
                || low.contains("加速") || low.contains("变速") || low.contains("网红版") || low.contains("热播版");
    }

    private static int scoreCandidate(String name, String artist, long candDurSec, String normTitle, String normArtist, long expectedDurSec, boolean origHasVariantTag) {
        String n = normText(name);
        String a = normText(artist);
        int sc = 0;
        if (!origHasVariantTag && (hasVariantTag(name) || hasVariantTag(artist))) {
            sc -= 120;
        }
        if (n.equals(normTitle)) sc += 60;
        else if (!normTitle.isEmpty() && n.contains(normTitle)) sc += 25;
        else sc -= 40;

        if (!normArtist.isEmpty()) {
            boolean artistHit = a.contains(normArtist) || normArtist.contains(a);
            if (!artistHit) {
                String[] parts = normArtist.split("[/,&、\\s]+");
                for (String p : parts) {
                    if (p.length() >= 2 && a.contains(p)) {
                        artistHit = true;
                        break;
                    }
                }
            }
            sc += artistHit ? 45 : -90;
        }
        // 归一化曲目指纹时长校验（±6s 强匹配，30s 试听或严重偏离重罚）
        if (candDurSec > 10L && expectedDurSec > 40L) {
            long diff = Math.abs(candDurSec - expectedDurSec);
            if (candDurSec < 45L && expectedDurSec > 90L) {
                sc -= 110;
            } else if (diff <= 6L) {
                sc += 28;
            } else if (diff <= 15L) {
                sc += 12;
            } else if (diff > 45L) {
                sc -= 65;
            }
        }
        return sc;
    }

    private static String buildCleanSearchQuery(String title, String artist) {
        String t = title != null ? title.replaceAll("\\s*[\\(（\\[【].*?[\\)）\\]】]", "").trim() : "";
        String a = artist != null ? artist.split("[/,&、]")[0].trim() : "";
        return (t + " " + a).trim();
    }

    private static final String TRAD_CHARS = "愛錯聽說説聲傷夢戀遺離開關飛雲風淚還沒這為與雙獨溫暖紅藍黃歲舊樂語華國體覺變轉遠精選單純紀念專輯臺馬龍區廣東粵會場動畫面電頭髮發願邊界際時間長樣閃陽陰隨難無過給裡裏總斷寫讀認識試謝誰該調談賣買輕載連遲達適錄鏡鎖鐘鐵鋼鑽寶貝煙塵霧橋樹葉島灣櫻蘭鈴銀萬學張強歸當徹恆悅惡驚懼慘慣應懷懸戲戶擴擔擁換據捲擇擋損採搶護擊數決淨滿激濃濤燈煉煩燒營燦環現產瘋療監盤眾確碼禮種穩窮競筆節範簡類緊級紙細絡經統絲絕維網編練緣縱繼續繩繪職腸臉臨舉艦裝補觀規視覽觸訂記設許評詳誇誌誤請論諾議譯負財責質貨貴費資賞賠賺賽贊贏躍蹤車軍軟輝輩輸辭辦農郵鄭鄰閒閱隊階閉隱靈靜頂項順須預領頻題額顏顯飄飾養館驅駛驕驗鮮鳥鳳鳴麗麥點黨齊齡龜藝億僅從儀們價優傳倫側偵倆個備劃劇創勁勞勢勵勸醫員啞喚喪喬嘗嚴壞堅塊報執墊墜墮墳牆處複夠獎奧奮妝媽姊婦娛嬌嬰爭習鄉亂虧壓厭厲參叢嘆啟吳吶孫陳周鄧蔡蘇楊羅劉趙蕭盧蔣韓韋譚鍾鄺許賴鄒竇顧伊傑澤凱瑋駿軒鵬榮偉穎韻潔瑩瑤珊薇蓮樺楓銘鈞鴻鶴鷹鷗嶼嶽巔峽淵溪淺遙迴覓晝曉惜憐恨哭笑悲祕擱謙憶後騰緯綠對團詠鋒兒樑聖彥";
    private static final String SIMP_CHARS = "爱错听说说声伤梦恋遗离开关飞云风泪还没这为与双独温暖红蓝黄岁旧乐语华国体觉变转远精选单纯纪念专辑台马龙区广东粤会场动画面电头发发愿边界际时间长样闪阳阴随难无过给里里总断写读认识试谢谁该调谈买卖轻载连迟达适录镜锁钟铁钢钻宝贝烟尘雾桥树叶岛湾樱兰铃银万学张强归当彻恒悦恶惊惧惨惯应怀悬戏户扩担拥换据卷择挡损采抢护击数决净满激浓涛灯炼烦烧营灿环现产疯疗监盘众确码礼种稳穷竞笔节范简类紧级纸细络经统丝绝维网编练缘纵继续绳绘职肠脸临举舰装补观规视览触订记设许评详夸志误请论诺议译负财责质货贵费资赏赔赚赛赞赢跃踪车军软辉辈输辞办农邮郑邻闲阅队阶闭隐灵静顶项顺须预领频题额颜显飘饰养馆驱驶骄验鲜鸟凤鸣丽麦点党齐龄龟艺亿仅从仪们价优传伦侧侦俩个备划剧创劲劳势励劝医员哑唤丧乔尝严坏坚块报执垫坠堕坟墙处复够奖奥奋妆妈姊妇娱娇婴争习乡乱亏压厌厉参丛叹启吴呐孙陈周邓蔡苏杨罗刘赵萧卢蒋韩韦谭钟邝许赖邹窦顾伊杰泽凯玮骏轩鹏荣伟颖韵洁莹瑶珊薇莲桦枫铭钧鸿鹤鹰鸥屿岳巅峡渊溪浅遥回觅昼晓惜怜恨哭笑悲秘搁谦忆后腾纬绿对团咏锋儿梁圣彦";

    private static String md5Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("MD5");
            byte[] dig = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(dig.length * 2);
            for (byte b : dig) {
                sb.append(String.format(Locale.ROOT, "%02x", b & 0xff));
            }
            return sb.toString();
        } catch (Throwable ignored) {
            return "";
        }
    }

    private static String kugouSignParams(TreeMap<String, String> sorted, String salt) {
        StringBuilder sb = new StringBuilder(salt);
        for (Map.Entry<String, String> e : sorted.entrySet()) {
            sb.append(e.getKey()).append('=').append(e.getValue());
        }
        sb.append(salt);
        return md5Hex(sb.toString());
    }

    private static String kugouBuildQuery(Map<String, String> params) {
        StringBuilder sb = new StringBuilder();
        boolean first = true;
        for (Map.Entry<String, String> e : params.entrySet()) {
            if (!first) sb.append('&');
            first = false;
            try {
                sb.append(URLEncoder.encode(e.getKey(), "UTF-8"))
                        .append('=')
                        .append(URLEncoder.encode(e.getValue() != null ? e.getValue() : "", "UTF-8"));
            } catch (Throwable ignored) {
            }
        }
        return sb.toString();
    }

    @Nullable
    private static ResolvedStream resolveKugouDirect(
            String hash,
            @Nullable String sqHash,
            @Nullable String hqHash,
            @Nullable String lowHash,
            @Nullable String mixSongId,
            long expDurSec,
            @Nullable String kugouAuthJson,
            @Nullable String prefBr
    ) {
        String primaryHash = (hash != null && hash.trim().length() >= 24) ? hash.trim().toLowerCase(Locale.ROOT)
                : ((hqHash != null && hqHash.trim().length() >= 24) ? hqHash.trim().toLowerCase(Locale.ROOT)
                : ((lowHash != null && lowHash.trim().length() >= 24) ? lowHash.trim().toLowerCase(Locale.ROOT)
                : ((sqHash != null && sqHash.trim().length() >= 24) ? sqHash.trim().toLowerCase(Locale.ROOT) : "")));
        if (primaryHash.isEmpty()) return null;
        String sqClean = (sqHash != null && sqHash.trim().length() >= 24) ? sqHash.trim().toLowerCase(Locale.ROOT) : "";
        String hqClean = (hqHash != null && hqHash.trim().length() >= 24) ? hqHash.trim().toLowerCase(Locale.ROOT) : primaryHash;
        String lowClean = (lowHash != null && lowHash.trim().length() >= 24) ? lowHash.trim().toLowerCase(Locale.ROOT) : primaryHash;

        boolean isLite = true;
        String appid = "3116";
        String clientver = "11440";
        String userid = "0";
        String token = "";
        String mid = md5Hex("joefree-kg-device-v1");
        String dfid = "-";
        String authVipType = "";
        if (kugouAuthJson != null && !kugouAuthJson.trim().isEmpty()) {
            try {
                JSONObject auth = new JSONObject(kugouAuthJson);
                String t = auth.optString("token", "").trim();
                String u = auth.optString("userid", "").trim();
                if (!t.isEmpty() && !u.isEmpty() && !"0".equals(u)) {
                    token = t;
                    userid = u;
                    isLite = auth.optBoolean("isLite", true);
                    appid = auth.optString("appid", isLite ? "3116" : "1005");
                    clientver = auth.optString("clientver", isLite ? "11440" : "12029");
                    String m = auth.optString("mid", "").trim();
                    if (!m.isEmpty()) mid = m;
                    String d = auth.optString("dfid", "-").trim();
                    if (!d.isEmpty()) dfid = d;
                    String vt = auth.optString("vipType", "").trim();
                    if (!vt.isEmpty()) authVipType = vt;
                }
            } catch (Throwable ignored) {
            }
        }
        String pid = isLite ? "411" : "2";
        String defaultVip = !authVipType.isEmpty() ? authVipType : (!token.isEmpty() ? "6" : "0");
        String[] vipTypes = (!token.isEmpty() && !"0".equals(defaultVip)) ? new String[]{defaultVip, "0"} : new String[]{defaultVip};
        String keySalt = isLite ? "185672dd44712f60bb1736df5a377e82" : "57ae12eb6890223e355ccfcb74edf70d";
        int prefNum = 128;
        try {
            if (prefBr != null && !prefBr.trim().isEmpty()) prefNum = Integer.parseInt(prefBr.trim());
        } catch (Throwable ignored) {
        }

        List<String[]> qualityAttempts = new ArrayList<>();
        if (!token.isEmpty() && prefNum >= 740) {
            if (!sqClean.isEmpty()) qualityAttempts.add(new String[]{"flac", sqClean});
            qualityAttempts.add(new String[]{"320", hqClean});
            qualityAttempts.add(new String[]{"128", lowClean});
        } else if (!token.isEmpty() && prefNum >= 320) {
            qualityAttempts.add(new String[]{"320", hqClean});
            qualityAttempts.add(new String[]{"128", lowClean});
        } else {
            qualityAttempts.add(new String[]{"128", lowClean});
            if (!hqClean.equals(lowClean)) qualityAttempts.add(new String[]{"128", hqClean});
        }

        for (String[] attempt : qualityAttempts) {
            String qLevel = attempt[0];
            String hashLower = attempt[1];
            for (String vipType : vipTypes) {
                try {
                    String key = md5Hex(hashLower + keySalt + appid + mid + userid);
                    TreeMap<String, String> p = new TreeMap<>();
                    p.put("album_audio_id", (mixSongId != null && !mixSongId.trim().isEmpty()) ? mixSongId.trim() : "0");
                    p.put("appid", appid);
                    p.put("area_code", "1");
                    p.put("behavior", "play");
                    p.put("clienttime", String.valueOf(System.currentTimeMillis() / 1000L));
                    p.put("clientver", clientver);
                    p.put("cmd", "26");
                    p.put("dfid", dfid);
                    p.put("hash", hashLower);
                    p.put("key", key);
                    p.put("mid", mid);
                    p.put("pid", pid);
                    p.put("pidversion", "3001");
                    p.put("quality", qLevel);
                    if (!token.isEmpty()) p.put("token", token);
                    p.put("userid", userid);
                    p.put("version", clientver);
                    p.put("vipType", vipType);
                    String sig = kugouSignParams(p, isLite ? "LnT6xpN3khm36zse0QzvmgTZ3waWdRSA" : "OIlwieks28dk2k092lksi2UIkp");
                    p.put("signature", sig);

                    Map<String, String> headers = new HashMap<>();
                    headers.put("User-Agent", "Android12-AndroidPhone-" + clientver + "-201-0-playlist-wifi");
                    headers.put("x-router", "trackercdn.kugou.com");
                    headers.put("Referer", "https://www.kugou.com/");
                    if (!token.isEmpty() && !"0".equals(userid)) {
                        headers.put("Cookie", "KugooID=" + userid + "; t=" + token + "; dfid=" + dfid + "; mid=" + mid);
                    }

                    String body = httpText("GET", "https://trackercdn.kugou.com/v5/url?" + kugouBuildQuery(p), null, headers, 6000);
                    if (body == null || body.isEmpty()) continue;
                    JSONObject obj = new JSONObject(body);
                    long fileSize = obj.optLong("fileSize", 0L);
                    long durSec = obj.optLong("timeLength", 0L);
                    if (durSec <= 0L) durSec = obj.optLong("std_hash_time", 0L) / 1000L;
                    if (obj.optInt("is_free_part", 0) == 1) continue;
                    if (expDurSec > 90L && ((durSec > 0L && durSec < 45L) || (fileSize > 0L && fileSize < 1_100_000L))) {
                        continue;
                    }
                    String playUrl = pickFirstHttpUrl(obj.optJSONArray("url"));
                    if (playUrl.isEmpty()) playUrl = pickFirstHttpUrl(obj.optJSONArray("backup_url"));
                    if (playUrl.isEmpty()) continue;
                    if (playUrl.startsWith("http://")) {
                        playUrl = "https://" + playUrl.substring(7);
                    }
                    return new ResolvedStream(playUrl, "https://www.kugou.com/", MOBILE_UA, "kugou");
                } catch (Throwable ignored) {
                }
            }
        }
        return null;
    }

    private static String pickFirstHttpUrl(@Nullable JSONArray arr) {
        if (arr == null) return "";
        for (int i = 0; i < arr.length(); i++) {
            String u = arr.optString(i, "").trim();
            if (u.startsWith("http://") || u.startsWith("https://")) return u;
        }
        return "";
    }

    @Nullable
    private static ResolvedStream searchAndResolveKugou(
            String query,
            String targetTitle,
            String targetArtist,
            long expDurSec,
            @Nullable String kugouAuthJson,
            @Nullable String prefBr
    ) {
        try {
            String mid = md5Hex("joefree-kg-device-v1");
            String dfid = "-";
            String userid = "0";
            String token = "";
            if (kugouAuthJson != null && !kugouAuthJson.trim().isEmpty()) {
                try {
                    JSONObject auth = new JSONObject(kugouAuthJson);
                    String m = auth.optString("mid", "").trim();
                    if (!m.isEmpty()) mid = m;
                    String d = auth.optString("dfid", "-").trim();
                    if (!d.isEmpty()) dfid = d;
                    String u = auth.optString("userid", "0").trim();
                    if (!u.isEmpty()) userid = u;
                    token = auth.optString("token", "").trim();
                } catch (Throwable ignored) {
                }
            }
            TreeMap<String, String> p = new TreeMap<>();
            p.put("appid", "1014");
            p.put("bitrate", "0");
            p.put("clienttime", String.valueOf(System.currentTimeMillis()));
            p.put("clientver", "1000");
            p.put("dfid", dfid);
            p.put("filter", "10");
            p.put("inputtype", "0");
            p.put("iscorrection", "1");
            p.put("isfuzzy", "0");
            p.put("keyword", query);
            p.put("mid", mid);
            p.put("page", "1");
            p.put("pagesize", "8");
            p.put("platform", "WebFilter");
            p.put("privilege_filter", "0");
            p.put("srcappid", "2919");
            p.put("token", token);
            p.put("userid", userid);
            p.put("uuid", mid);
            String sig = kugouSignParams(p, "NVPh5oo715z5DIWAeQlhMDsWXXQV4hwt").toUpperCase(Locale.ROOT);
            p.put("signature", sig);

            Map<String, String> headers = new HashMap<>();
            headers.put("Referer", "https://www.kugou.com/");
            String body = httpText("GET", "https://complexsearch.kugou.com/v2/search/song?" + kugouBuildQuery(p), null, headers, 6000);
            if (body == null || body.isEmpty()) return null;
            JSONObject root = new JSONObject(body);
            JSONObject data = root.optJSONObject("data");
            JSONArray lists = data != null ? data.optJSONArray("lists") : null;
            if (lists == null || lists.length() == 0) return null;

            String targetT = normText(targetTitle);
            String targetA = normText(primaryArtist(targetArtist));
            for (int i = 0; i < Math.min(4, lists.length()); i++) {
                JSONObject it = lists.optJSONObject(i);
                if (it == null) continue;
                String name = it.optString("SongName", "").replaceAll("<[^>]+>", "");
                String singer = it.optString("SingerName", "").replaceAll("<[^>]+>", "");
                String sqHash = it.optString("SQFileHash", "");
                String hqHash = it.optString("HQFileHash", "");
                String lowHash = it.optString("FileHash", "");
                String hash = !hqHash.isEmpty() ? hqHash : (!lowHash.isEmpty() ? lowHash : sqHash);
                if (hash.isEmpty()) continue;
                String nt = normText(name);
                String na = normText(singer);
                if (!targetT.isEmpty() && !nt.contains(targetT) && !targetT.contains(nt)) continue;
                if (!targetA.isEmpty() && !na.contains(targetA) && !targetA.contains(na)) continue;
                String mixId = it.optString("MixSongID", "");
                ResolvedStream rs = resolveKugouDirect(hash, sqHash, hqHash, lowHash, mixId, expDurSec, kugouAuthJson, prefBr);
                if (rs != null) return rs;
            }
        } catch (Throwable ignored) {
        }
        return null;
    }

    private static String primaryArtist(String artist) {
        if (artist == null) return "";
        return artist.split("[/,&、]")[0].trim();
    }

    private static String normText(String s) {
        if (s == null) return "";
        StringBuilder sb = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            int idx = TRAD_CHARS.indexOf(ch);
            sb.append(idx >= 0 && idx < SIMP_CHARS.length() ? SIMP_CHARS.charAt(idx) : ch);
        }
        return sb.toString().toLowerCase(Locale.ROOT)
                .replaceAll("[\\s\\-_·•'\"`~!@#$%^&*()（）\\[\\]【】<>《》,，.。:：;；?？/\\\\]", "");
    }

    @Nullable
    private static String httpText(String method, String urlStr, @Nullable String body, @Nullable Map<String, String> headers, int timeoutMs) {
        HttpResult hr = httpRequestResult(method, urlStr, body, headers, timeoutMs);
        return hr.body;
    }

    @NonNull
    private static HttpResult httpRequestResult(String method, String urlStr, @Nullable String body, @Nullable Map<String, String> headers, int timeoutMs) {
        HttpURLConnection conn = null;
        long startMs = System.currentTimeMillis();
        int status = 0;
        try {
            String cur = urlStr;
            for (int r = 0; r < 6; r++) {
                URL u = new URL(cur);
                conn = (HttpURLConnection) u.openConnection();
                conn.setRequestMethod(method);
                conn.setConnectTimeout(timeoutMs);
                conn.setReadTimeout(timeoutMs);
                conn.setInstanceFollowRedirects(false);
                conn.setRequestProperty("User-Agent", MOBILE_UA);
                conn.setRequestProperty("Accept", "application/json, text/plain, */*");
                if (headers != null) {
                    for (Map.Entry<String, String> e : headers.entrySet()) {
                        if (e.getKey() != null && e.getValue() != null) {
                            conn.setRequestProperty(e.getKey(), e.getValue());
                        }
                    }
                }
                if ("POST".equals(method)) {
                    conn.setDoOutput(true);
                    byte[] bytes = (body != null ? body : "").getBytes(StandardCharsets.UTF_8);
                    conn.setFixedLengthStreamingMode(bytes.length);
                    try (OutputStream os = conn.getOutputStream()) {
                        if (bytes.length > 0) os.write(bytes);
                        os.flush();
                    }
                }
                status = conn.getResponseCode();
                if ("GET".equals(method) && (status == 301 || status == 302 || status == 303 || status == 307 || status == 308)) {
                    String loc = conn.getHeaderField("Location");
                    conn.disconnect();
                    if (loc == null || loc.isEmpty()) break;
                    cur = new URL(u, loc).toString();
                    continue;
                }
                break;
            }
            if (conn == null || status < 200 || status >= 400) {
                return new HttpResult(status, null, false);
            }
            try (InputStream is = conn.getInputStream(); ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                byte[] buf = new byte[8192];
                int n;
                int total = 0;
                while ((n = is.read(buf)) != -1) {
                    total += n;
                    if (total > 1024 * 1024) break;
                    bos.write(buf, 0, n);
                }
                return new HttpResult(status, bos.toString("UTF-8"), false);
            }
        } catch (java.net.SocketTimeoutException ste) {
            return new HttpResult(status, null, true);
        } catch (Throwable ignored) {
            boolean timedOut = (System.currentTimeMillis() - startMs) >= Math.max(1000, timeoutMs - 200);
            return new HttpResult(status, null, timedOut);
        } finally {
            if (conn != null) {
                try { conn.disconnect(); } catch (Exception ignored) {}
            }
        }
    }
}
