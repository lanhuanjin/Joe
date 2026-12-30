package com.coda.musicplayer;

import android.media.AudioFormat;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.os.Build;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * AutoMix 2.0 后台轻量 PCM 预扫描器（零扬声器输出、零主线程阻塞、随时可抢占取消）。
 *
 * 解决的问题：
 *   过去 nextDeckPlayer 在开始交叉淡化前处于暂停态，未解码任何 PCM，导致
 *   nextSpectrumProcessor.getEstimatedBpm() 永远返回 0，±6% 不变调对拍无法生效。
 *
 * 现在在预加载完成后，用低优先级守护线程通过 MediaExtractor + MediaCodec 快速解码
 * 下一首前 10–22 秒 PCM16（典型耗时 ~150–400ms），一次算出：
 *   1) bpm + confidence（与 SpectrumAudioProcessor 同构低通起始检测 + 众数簇聚合）
 *   2) introSilenceMs（跳过开头 >300ms 的死寂空白，避免接歌冷场）
 */
public final class AutoMixPreScanner {
    private static final int MAX_SCAN_DURATION_US = 22_000_000;
    private static final int EARLY_STOP_DURATION_US = 10_000_000;
    private static final long MAX_TRACK_DURATION_MS = 15L * 60L * 1000L;
    private static final long MAX_INTRO_TRIM_MS = 4000L;
    private static final int ONSET_HIST_SIZE = 28;
    private static final float INTRO_ACTIVE_RMS = 0.00316f; // ~ -50 dBFS（仅用于计算有效前奏平均响度，绝不裁剪轻柔前奏）
    private static final float DIGITAL_DEAD_RMS = 0.00015f; // ~ -76 dBFS（仅裁剪纯编码器数字零，绝不误切极轻雨声/氛围前奏）
    private static final long MAX_DEAD_HEAD_TRIM_MS = 4000L;
    private static final long INTRO_ACTIVE_HOLD_MS = 24L;
    private static final long DEQUEUE_TIMEOUT_US = 12_000L;
    private static final int MAX_WALL_MS = 6500;

    private static final float[] CHROMA_FREQS_C4 = new float[]{
            261.63f, 277.18f, 293.66f, 311.13f, 329.63f, 349.23f,
            369.99f, 392.00f, 415.30f, 440.00f, 466.16f, 493.88f
    };

    public static final class ScanResult {
        public final float bpm;
        public final float confidence;
        public final long introSilenceMs;
        public final long firstBeatMs;
        public final long introVocalStartMs;
        public final float introRmsDb;
        /** AutoMix 4.5：真正开头 0–4.5s 的立体声均方根响度（不含 15s 后爆发的鼓点/主唱，用于精准触发 Intro Lift） */
        public final float introOpenRmsDb;
        /** AutoMix 4.9：首个达到 -42dBFS（连续 24ms）的可听音符位置（ms，诊断区分数字零 vs 极轻底噪空档） */
        public final long introAudibleMs;
        /** AutoMix 5.2：跳过数字零后真正第 1 秒（0–1.0s）的立体声均方根响度，用于精准区分“爆发型前奏”与“渐进轻柔前奏” */
        public final float introFirst1sDb;
        /** AutoMix 5.2：从首个非零音符起爬升至 -22dBFS 主体电平所需时长（ms），用于联合计算最佳衔接提前量 */
        public final long introRiseMs;
        public final float[] introChroma;

        public ScanResult(float bpm, float confidence, long introSilenceMs) {
            this(bpm, confidence, introSilenceMs, 0L, 0L, -60f, -60f, 0L, -60f, 0L, null);
        }

        public ScanResult(float bpm, float confidence, long introSilenceMs, long firstBeatMs) {
            this(bpm, confidence, introSilenceMs, firstBeatMs, 0L, -60f, -60f, 0L, -60f, 0L, null);
        }

        public ScanResult(
                float bpm,
                float confidence,
                long introSilenceMs,
                long firstBeatMs,
                long introVocalStartMs,
                float introRmsDb,
                float[] introChroma
        ) {
            this(bpm, confidence, introSilenceMs, firstBeatMs, introVocalStartMs, introRmsDb, introRmsDb, 0L, introRmsDb, 0L, introChroma);
        }

        public ScanResult(
                float bpm,
                float confidence,
                long introSilenceMs,
                long firstBeatMs,
                long introVocalStartMs,
                float introRmsDb,
                float introOpenRmsDb,
                float[] introChroma
        ) {
            this(bpm, confidence, introSilenceMs, firstBeatMs, introVocalStartMs, introRmsDb, introOpenRmsDb, 0L, introOpenRmsDb, 0L, introChroma);
        }

        public ScanResult(
                float bpm,
                float confidence,
                long introSilenceMs,
                long firstBeatMs,
                long introVocalStartMs,
                float introRmsDb,
                float introOpenRmsDb,
                long introAudibleMs,
                float[] introChroma
        ) {
            this(bpm, confidence, introSilenceMs, firstBeatMs, introVocalStartMs, introRmsDb, introOpenRmsDb, introAudibleMs, introOpenRmsDb, 0L, introChroma);
        }

        public ScanResult(
                float bpm,
                float confidence,
                long introSilenceMs,
                long firstBeatMs,
                long introVocalStartMs,
                float introRmsDb,
                float introOpenRmsDb,
                long introAudibleMs,
                float introFirst1sDb,
                long introRiseMs,
                float[] introChroma
        ) {
            this.bpm = bpm;
            this.confidence = confidence;
            this.introSilenceMs = introSilenceMs;
            this.firstBeatMs = firstBeatMs;
            this.introVocalStartMs = introVocalStartMs;
            this.introRmsDb = introRmsDb;
            this.introOpenRmsDb = introOpenRmsDb;
            this.introAudibleMs = introAudibleMs;
            this.introFirst1sDb = introFirst1sDb;
            this.introRiseMs = introRiseMs;
            this.introChroma = introChroma;
        }

        public static ScanResult empty() {
            return new ScanResult(0f, 0f, 0L, 0L, 0L, -60f, -60f, 0L, -60f, 0L, null);
        }
    }

    public static final class OutroResult {
        public final long vocalEndMs;
        public final long tailSilenceStartMs;
        public final float outroRmsDb;
        public final float[] outroChroma;
        /** AutoMix 4.0：尾奏直到末尾仍保持稳态能量、无衰减无死寂（典型如 Dawn FM 等母带级无缝连播专辑） */
        public final boolean continuousTail;
        /** 尾奏能量真正开始持续跌落的起点（ms，0 表示无明显渐弱） */
        public final long fadeStartMs;
        /** 尾奏持续衰减并跌破临界点且不回弹的触发点（ms，0 表示未检测到可靠衰减临界点） */
        public final long criticalFadeMs;
        /** 尾奏有效乐段参考响度（75 分位 dBFS） */
        public final float outroRefDb;
        /** 最后 2 秒平均响度（dBFS） */
        public final float last2sDb;
        /** AutoMix 4.9：实测解码最后一帧时间戳（ms，核对容器 durationMs 与真实尾帧差） */
        public final long actualEndMs;

        public OutroResult(long vocalEndMs, long tailSilenceStartMs) {
            this(vocalEndMs, tailSilenceStartMs, -60f, null, false, 0L, 0L, -60f, -60f, 0L);
        }

        public OutroResult(long vocalEndMs, long tailSilenceStartMs, float outroRmsDb, float[] outroChroma) {
            this(vocalEndMs, tailSilenceStartMs, outroRmsDb, outroChroma, false, 0L, 0L, outroRmsDb, outroRmsDb, 0L);
        }

        public OutroResult(
                long vocalEndMs,
                long tailSilenceStartMs,
                float outroRmsDb,
                float[] outroChroma,
                boolean continuousTail,
                long fadeStartMs,
                long criticalFadeMs,
                float outroRefDb,
                float last2sDb
        ) {
            this(vocalEndMs, tailSilenceStartMs, outroRmsDb, outroChroma, continuousTail, fadeStartMs, criticalFadeMs, outroRefDb, last2sDb, 0L);
        }

        public OutroResult(
                long vocalEndMs,
                long tailSilenceStartMs,
                float outroRmsDb,
                float[] outroChroma,
                boolean continuousTail,
                long fadeStartMs,
                long criticalFadeMs,
                float outroRefDb,
                float last2sDb,
                long actualEndMs
        ) {
            this.vocalEndMs = vocalEndMs;
            this.tailSilenceStartMs = tailSilenceStartMs;
            this.outroRmsDb = outroRmsDb;
            this.outroChroma = outroChroma;
            this.continuousTail = continuousTail;
            this.fadeStartMs = fadeStartMs;
            this.criticalFadeMs = criticalFadeMs;
            this.outroRefDb = outroRefDb;
            this.last2sDb = last2sDb;
            this.actualEndMs = actualEndMs;
        }

        public static OutroResult empty() {
            return new OutroResult(0L, 0L, -60f, null, false, 0L, 0L, -60f, -60f, 0L);
        }
    }

    /** 12 音色度向量余弦相似度（[0..1]，缺任一向量返回 -1f）。 */
    public static float chromaSimilarity(float[] a, float[] b) {
        if (a == null || b == null || a.length != 12 || b.length != 12) return -1f;
        double dot = 0.0;
        double na = 0.0;
        double nb = 0.0;
        for (int i = 0; i < 12; i++) {
            dot += a[i] * b[i];
            na += a[i] * a[i];
            nb += b[i] * b[i];
        }
        if (na < 1e-6 || nb < 1e-6) return -1f;
        return (float) Math.max(0.0, Math.min(1.0, dot / (Math.sqrt(na) * Math.sqrt(nb))));
    }

    private static void accumulateChromaBlock(float[] block, int len, float effSampleRate, float[] chromaAcc) {
        if (len < 128 || effSampleRate < 4000f) return;
        for (int pc = 0; pc < 12; pc++) {
            float f4 = CHROMA_FREQS_C4[pc];
            float f3 = f4 * 0.5f;
            float e = goertzelPower(block, len, f4, effSampleRate) + goertzelPower(block, len, f3, effSampleRate);
            chromaAcc[pc] += e;
        }
    }

    private static float goertzelPower(float[] buf, int len, float freq, float sr) {
        float w = (float) (2.0 * Math.PI * freq / sr);
        float coeff = (float) (2.0 * Math.cos(w));
        float s0 = 0f, s1 = 0f, s2 = 0f;
        for (int i = 0; i < len; i++) {
            s0 = buf[i] + coeff * s1 - s2;
            s2 = s1;
            s1 = s0;
        }
        float p = s1 * s1 + s2 * s2 - coeff * s1 * s2;
        return p > 0f ? p : 0f;
    }

    private static float[] normalizeChroma(float[] acc) {
        double sumSq = 0.0;
        for (int i = 0; i < 12; i++) sumSq += acc[i] * acc[i];
        if (sumSq < 1e-6) return null;
        float inv = (float) (1.0 / Math.sqrt(sumSq));
        float[] out = new float[12];
        for (int i = 0; i < 12; i++) out[i] = acc[i] * inv;
        return out;
    }

    private AutoMixPreScanner() {
    }

    public static ScanResult scanIntroBpmAndSilence(
            String url,
            String referer,
            String userAgent,
            long durationMs,
            AtomicBoolean cancelled
    ) {
        if (url == null || !url.startsWith("http")) return ScanResult.empty();
        if (durationMs > MAX_TRACK_DURATION_MS) return ScanResult.empty();
        String lower = url.toLowerCase(Locale.ROOT);
        if (lower.contains(".m3u8") || lower.contains(".mpd")) return ScanResult.empty();
        if (cancelled != null && cancelled.get()) return ScanResult.empty();

        final long wallStartMs = System.currentTimeMillis();
        MediaExtractor extractor = null;
        MediaCodec codec = null;
        try {
            extractor = new MediaExtractor();
            Map<String, String> headers = new HashMap<>();
            if (userAgent != null && !userAgent.isEmpty()) {
                headers.put("User-Agent", userAgent);
            }
            if (referer != null && !referer.isEmpty()) {
                headers.put("Referer", referer);
            }
            if (headers.isEmpty()) {
                extractor.setDataSource(url);
            } else {
                extractor.setDataSource(url, headers);
            }

            int audioTrackIdx = -1;
            MediaFormat inputFormat = null;
            int trackCount = extractor.getTrackCount();
            for (int i = 0; i < trackCount; i++) {
                MediaFormat fmt = extractor.getTrackFormat(i);
                String mime = fmt.getString(MediaFormat.KEY_MIME);
                if (mime != null && mime.startsWith("audio/")) {
                    audioTrackIdx = i;
                    inputFormat = fmt;
                    break;
                }
            }
            if (audioTrackIdx < 0 || inputFormat == null) return ScanResult.empty();
            String mime = inputFormat.getString(MediaFormat.KEY_MIME);
            if (mime == null || mime.isEmpty()) return ScanResult.empty();

            extractor.selectTrack(audioTrackIdx);
            codec = MediaCodec.createDecoderByType(mime);
            codec.configure(inputFormat, null, null, 0);
            codec.start();

            int sampleRateHz = inputFormat.containsKey(MediaFormat.KEY_SAMPLE_RATE)
                    ? Math.max(8000, inputFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE)) : 44100;
            int channelCount = inputFormat.containsKey(MediaFormat.KEY_CHANNEL_COUNT)
                    ? Math.max(1, inputFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT)) : 2;
            int pcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && inputFormat.containsKey(MediaFormat.KEY_PCM_ENCODING)) {
                pcmEncoding = inputFormat.getInteger(MediaFormat.KEY_PCM_ENCODING);
            }

            float bassLpfState = 0f;
            float prevBassEnv = 0f;
            float bassEnvAvg = 0.02f;
            float bassEnvPeak = 0.05f;
            long processedFramesTotal = 0L;
            long lastOnsetFrame = -1L;
            float[] ioiBpmRing = new float[ONSET_HIST_SIZE];
            int ioiRingCount = 0;
            int ioiRingPos = 0;
            float estimatedBpm = 0f;
            float bpmConfidence = 0f;

            boolean introFound = false;
            long introActiveAccumFrames = 0L;
            long introCandidateStartMs = 0L;
            boolean deadFound = false;
            long deadActiveAccumFrames = 0L;
            long deadCandidateStartMs = 0L;
            long digitalDeadTrimMs = 0L;
            long softIntroTrimMs = 0L;
            long introSilenceMs = 0L;
            boolean audibleFound = false;
            long audibleAccumFrames = 0L;
            long audibleCandidateStartMs = 0L;
            long introAudibleMs = 0L;
            long firstBeatMs = 0L;
            long introVocalStartMs = 0L;
            long introVocalAccumMs = 0L;
            long introVocalCandMs = 0L;
            float lpVocLow = 0f;
            float lpVocMid = 0f;
            double activeRmsSqSum = 0.0;
            int activeRmsCount = 0;
            double openRmsSqSum = 0.0;
            int openRmsCount = 0;
            double first1sSqSum = 0.0;
            int first1sCount = 0;
            boolean riseFound = false;
            long riseAccumFrames = 0L;
            long riseCandMs = 0L;
            long introRiseMs = 0L;
            final float[] introChromaAcc = new float[12];
            final float[] chromaBlock = new float[512];
            int chromaPos = 0;
            int chromaSkip = 0;

            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            boolean inputDone = false;
            boolean outputDone = false;
            long lastPtsUs = 0L;

            while (!outputDone) {
                if ((cancelled != null && cancelled.get())
                        || Thread.currentThread().isInterrupted()) {
                    return ScanResult.empty();
                }
                if ((System.currentTimeMillis() - wallStartMs) > MAX_WALL_MS) {
                    // AutoMix 4.6：若前 4.5s 开口响度已算出，超时保留已有成果直接收尾，绝不全部丢弃成 -60dB！
                    if (openRmsCount > 0) {
                        break;
                    }
                    return ScanResult.empty();
                }

                if (!inputDone) {
                    int inIdx = codec.dequeueInputBuffer(DEQUEUE_TIMEOUT_US);
                    if (inIdx >= 0) {
                        ByteBuffer inBuf = codec.getInputBuffer(inIdx);
                        if (inBuf != null) {
                            int sampleSize = extractor.readSampleData(inBuf, 0);
                            long sampleTimeUs = extractor.getSampleTime();
                            if (sampleSize < 0 || sampleTimeUs > MAX_SCAN_DURATION_US) {
                                codec.queueInputBuffer(inIdx, 0, 0, Math.max(0L, sampleTimeUs), MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                                inputDone = true;
                            } else {
                                codec.queueInputBuffer(inIdx, 0, sampleSize, Math.max(0L, sampleTimeUs), 0);
                                extractor.advance();
                            }
                        }
                    }
                }

                int outIdx = codec.dequeueOutputBuffer(info, DEQUEUE_TIMEOUT_US);
                if (outIdx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    MediaFormat outFmt = codec.getOutputFormat();
                    if (outFmt.containsKey(MediaFormat.KEY_SAMPLE_RATE)) {
                        sampleRateHz = Math.max(8000, outFmt.getInteger(MediaFormat.KEY_SAMPLE_RATE));
                    }
                    if (outFmt.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) {
                        channelCount = Math.max(1, outFmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT));
                    }
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && outFmt.containsKey(MediaFormat.KEY_PCM_ENCODING)) {
                        pcmEncoding = outFmt.getInteger(MediaFormat.KEY_PCM_ENCODING);
                    }
                } else if (outIdx >= 0) {
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                        outputDone = true;
                    }
                    ByteBuffer outBuf = codec.getOutputBuffer(outIdx);
                    if (outBuf != null && info.size > 0 && pcmEncoding == AudioFormat.ENCODING_PCM_16BIT) {
                        outBuf.position(info.offset);
                        outBuf.limit(info.offset + info.size);
                        ByteBuffer le = outBuf.slice().order(ByteOrder.LITTLE_ENDIAN);
                        int frameBytes = channelCount * 2;
                        int frameCount = info.size / Math.max(2, frameBytes);
                        if (frameCount > 0) {
                            lastPtsUs = Math.max(lastPtsUs, info.presentationTimeUs);
                            final float lpfAlpha = (float) Math.min(0.65, ((2.0 * Math.PI * 190.0) / sampleRateHz) * 4.0);
                            final float vocLowAlpha = (float) Math.min(0.65, ((2.0 * Math.PI * 260.0) / sampleRateHz) * 4.0);
                            final float vocMidAlpha = (float) Math.min(0.85, ((2.0 * Math.PI * 3000.0) / sampleRateHz) * 4.0);
                            double sumSq = 0.0;
                            double bassSq = 0.0;
                            double midSq = 0.0;
                            int sampled = 0;
                            for (int f = 0; f < frameCount; f += 4) {
                                int byteOff = f * frameBytes;
                                if (byteOff + 2 > info.size) break;
                                float lSamp = le.getShort(byteOff) / 32768f;
                                float mono = lSamp;
                                double power = lSamp * lSamp;
                                if (channelCount >= 2 && (byteOff + 4) <= info.size) {
                                    float rSamp = le.getShort(byteOff + 2) / 32768f;
                                    power = 0.5 * (lSamp * lSamp + rSamp * rSamp);
                                    mono = 0.5f * (lSamp + rSamp);
                                }
                                sumSq += power;
                                bassLpfState += lpfAlpha * (mono - bassLpfState);
                                bassSq += bassLpfState * bassLpfState;
                                lpVocLow += vocLowAlpha * (mono - lpVocLow);
                                lpVocMid += vocMidAlpha * (mono - lpVocMid);
                                float mid = lpVocMid - lpVocLow;
                                midSq += mid * mid;
                                chromaBlock[chromaPos++] = lpVocMid;
                                if (chromaPos >= chromaBlock.length) {
                                    if (chromaSkip == 0) {
                                        accumulateChromaBlock(chromaBlock, chromaBlock.length, sampleRateHz * 0.25f, introChromaAcc);
                                    }
                                    chromaSkip = (chromaSkip + 1) % 3;
                                    chromaPos = 0;
                                }
                                sampled++;
                            }
                            if (sampled > 0) {
                                float rms = (float) Math.sqrt(sumSq / sampled);
                                float bassRms = (float) Math.sqrt(bassSq / sampled);
                                float midRms = (float) Math.sqrt(midSq / sampled);
                                if (rms >= INTRO_ACTIVE_RMS) {
                                    activeRmsSqSum += rms * rms;
                                    activeRmsCount++;
                                }
                                if (!deadFound) {
                                    long curMsDead = Math.max(0L, (processedFramesTotal * 1000L) / sampleRateHz);
                                    if (curMsDead <= MAX_INTRO_TRIM_MS) {
                                        if (rms >= DIGITAL_DEAD_RMS) {
                                            if (deadActiveAccumFrames == 0L) deadCandidateStartMs = curMsDead;
                                            deadActiveAccumFrames += frameCount;
                                            if (((deadActiveAccumFrames * 1000L) / sampleRateHz) >= 12L) {
                                                long rawDead = Math.min(MAX_DEAD_HEAD_TRIM_MS, deadCandidateStartMs);
                                                digitalDeadTrimMs = rawDead >= 150L ? Math.max(0L, rawDead - 30L) : 0L;
                                                introSilenceMs = digitalDeadTrimMs;
                                                deadFound = true;
                                            }
                                        } else {
                                            deadActiveAccumFrames = 0L;
                                        }
                                    } else {
                                        deadFound = true;
                                        digitalDeadTrimMs = 0L;
                                    }
                                }

                                long curMsOpen = Math.max(0L, (processedFramesTotal * 1000L) / sampleRateHz);
                                if (deadFound && rms >= DIGITAL_DEAD_RMS && curMsOpen >= introSilenceMs) {
                                    if (curMsOpen <= (introSilenceMs + 4500L)) {
                                        openRmsSqSum += rms * rms;
                                        openRmsCount++;
                                    }
                                    if (curMsOpen <= (introSilenceMs + 1000L)) {
                                        first1sSqSum += rms * rms;
                                        first1sCount++;
                                    }
                                    if (!riseFound) {
                                        if (curMsOpen <= (introSilenceMs + 3000L)) {
                                            if (rms >= 0.0794f) { // ~ -22 dBFS 达到饱满前奏主体
                                                if (riseAccumFrames == 0L) riseCandMs = curMsOpen;
                                                riseAccumFrames += frameCount;
                                                if (((riseAccumFrames * 1000L) / sampleRateHz) >= INTRO_ACTIVE_HOLD_MS) {
                                                    introRiseMs = Math.max(0L, riseCandMs - introSilenceMs);
                                                    riseFound = true;
                                                }
                                            } else {
                                                riseAccumFrames = 0L;
                                            }
                                        } else {
                                            introRiseMs = 2200L;
                                            riseFound = true;
                                        }
                                    }
                                }

                                if (!introFound) {
                                    long curMs = Math.max(0L, (processedFramesTotal * 1000L) / sampleRateHz);
                                    if (curMs <= MAX_INTRO_TRIM_MS) {
                                        if (rms >= INTRO_ACTIVE_RMS) {
                                            if (introActiveAccumFrames == 0L) introCandidateStartMs = curMs;
                                            introActiveAccumFrames += frameCount;
                                            if (((introActiveAccumFrames * 1000L) / sampleRateHz) >= INTRO_ACTIVE_HOLD_MS) {
                                                // 仅标记已检测到有效前奏，绝不裁剪 -50 dBFS 左右的轻柔钢琴/吉他/氛围前奏！
                                                softIntroTrimMs = 0L;
                                                introSilenceMs = digitalDeadTrimMs;
                                                introFound = true;
                                            }
                                        } else {
                                            introActiveAccumFrames = 0L;
                                        }
                                    } else {
                                        introFound = true;
                                        softIntroTrimMs = 0L;
                                        introSilenceMs = Math.max(digitalDeadTrimMs, softIntroTrimMs);
                                    }
                                }

                                if (!audibleFound) {
                                    long curMsAud = Math.max(0L, (processedFramesTotal * 1000L) / sampleRateHz);
                                    if (curMsAud <= 8000L) {
                                        if (rms >= 0.0079f) { // ~ -42 dBFS 首个明显可听音符
                                            if (audibleAccumFrames == 0L) audibleCandidateStartMs = curMsAud;
                                            audibleAccumFrames += frameCount;
                                            if (((audibleAccumFrames * 1000L) / sampleRateHz) >= INTRO_ACTIVE_HOLD_MS) {
                                                introAudibleMs = audibleCandidateStartMs;
                                                audibleFound = true;
                                            }
                                        } else {
                                            audibleAccumFrames = 0L;
                                        }
                                    } else {
                                        audibleFound = true;
                                    }
                                }

                                if (introVocalStartMs == 0L) {
                                    long curMs = Math.max(0L, (processedFramesTotal * 1000L) / sampleRateHz);
                                    long chunkMs = Math.max(1L, (frameCount * 1000L) / sampleRateHz);
                                    if (curMs >= introSilenceMs && curMs <= 20000L) {
                                        if (midRms >= 0.024f && (midRms / Math.max(0.005f, rms)) >= 0.42f) {
                                            if (introVocalAccumMs == 0L) introVocalCandMs = curMs;
                                            introVocalAccumMs += chunkMs;
                                            if (introVocalAccumMs >= 160L) {
                                                introVocalStartMs = introVocalCandMs;
                                            }
                                        } else {
                                            introVocalAccumMs = 0L;
                                        }
                                    }
                                }

                                processedFramesTotal += frameCount;
                                bassEnvAvg = bassEnvAvg * 0.94f + bassRms * 0.06f;
                                bassEnvPeak = Math.max(bassRms, bassEnvPeak * 0.992f);
                                float flux = bassRms - prevBassEnv;
                                prevBassEnv = bassRms;
                                float minSpacingFrames = sampleRateHz * 0.31f;
                                float maxSpacingFrames = sampleRateHz * 0.92f;
                                boolean strongBeat = bassRms > Math.max(0.055f, bassEnvAvg * 1.32f)
                                        && flux > Math.max(0.012f, bassEnvPeak * 0.08f);
                                if (strongBeat && (lastOnsetFrame < 0L || (processedFramesTotal - lastOnsetFrame) >= minSpacingFrames)) {
                                    if (lastOnsetFrame >= 0L) {
                                        long deltaFrames = processedFramesTotal - lastOnsetFrame;
                                        if (deltaFrames >= minSpacingFrames && deltaFrames <= maxSpacingFrames) {
                                            float instBpm = (60f * sampleRateHz) / deltaFrames;
                                            if (instBpm >= 70f && instBpm <= 178f) {
                                                ioiBpmRing[ioiRingPos] = instBpm;
                                                ioiRingPos = (ioiRingPos + 1) % ONSET_HIST_SIZE;
                                                if (ioiRingCount < ONSET_HIST_SIZE) ioiRingCount++;
                                                if (ioiRingCount >= 6) {
                                                    float[] res = estimateBpmCluster(ioiBpmRing, ioiRingCount, estimatedBpm);
                                                    if (res[0] > 0f) {
                                                        estimatedBpm = res[0];
                                                        bpmConfidence = res[1];
                                                    }
                                                }
                                            }
                                        }
                                    }
                                    if (firstBeatMs == 0L) {
                                        long onsetMs = Math.max(0L, (processedFramesTotal * 1000L) / sampleRateHz);
                                        if (onsetMs >= introSilenceMs && onsetMs <= 8000L) {
                                            firstBeatMs = onsetMs;
                                        }
                                    }
                                    lastOnsetFrame = processedFramesTotal;
                                }
                            }
                        }
                    }
                    codec.releaseOutputBuffer(outIdx, false);

                    if (lastPtsUs >= MAX_SCAN_DURATION_US || (lastPtsUs >= EARLY_STOP_DURATION_US && bpmConfidence >= 0.74f && introFound)) {
                        outputDone = true;
                    }
                }
            }

            float introRmsDb = activeRmsCount > 0
                    ? (float) (20.0 * Math.log10(Math.max(1e-5, Math.sqrt(activeRmsSqSum / activeRmsCount))))
                    : -60f;
            float introOpenRmsDb = openRmsCount > 0
                    ? (float) (20.0 * Math.log10(Math.max(1e-5, Math.sqrt(openRmsSqSum / openRmsCount))))
                    : introRmsDb;
            float introFirst1sDb = first1sCount > 0
                    ? (float) (20.0 * Math.log10(Math.max(1e-5, Math.sqrt(first1sSqSum / first1sCount))))
                    : introOpenRmsDb;
            long finalRiseMs = riseFound ? introRiseMs : (introFirst1sDb <= -22f ? 1800L : 0L);
            return new ScanResult(
                    estimatedBpm,
                    bpmConfidence,
                    introFound ? introSilenceMs : 0L,
                    firstBeatMs,
                    introVocalStartMs,
                    introRmsDb,
                    introOpenRmsDb,
                    audibleFound ? introAudibleMs : 0L,
                    introFirst1sDb,
                    finalRiseMs,
                    normalizeChroma(introChromaAcc)
            );
        } catch (Throwable ignored) {
            return ScanResult.empty();
        } finally {
            if (codec != null) {
                try {
                    codec.stop();
                } catch (Throwable ignored) {
                }
                try {
                    codec.release();
                } catch (Throwable ignored) {
                }
            }
            if (extractor != null) {
                try {
                    extractor.release();
                } catch (Throwable ignored) {
                }
            }
        }
    }

    private static float[] estimateBpmCluster(float[] ring, int count, float prevBpm) {
        float bestBpm = 0f;
        float bestScore = 0f;
        for (int i = 0; i < count; i++) {
            float cand = ring[i];
            if (cand < 70f || cand > 178f) continue;
            float sum = 0f;
            float score = 0f;
            for (int j = 0; j < count; j++) {
                float other = ring[j];
                float diff = Math.abs(other - cand);
                if (diff <= 5.5f) {
                    float w = 1f - (diff / 6.5f);
                    sum += other * w;
                    score += w;
                }
            }
            if (score > bestScore) {
                bestScore = score;
                bestBpm = sum / Math.max(0.01f, score);
            }
        }
        if (bestBpm >= 70f && bestBpm <= 178f && bestScore >= 2.6f) {
            float conf = Math.max(0f, Math.min(1f, bestScore / Math.max(6f, count * 0.72f)));
            float smoothed = prevBpm > 10f ? (prevBpm * 0.75f + bestBpm * 0.25f) : bestBpm;
            return new float[]{smoothed, conf};
        }
        return new float[]{0f, 0f};
    }

    /**
     * AutoMix 2.2：轻量化预扫描当前歌曲最后 ~26 秒 PCM，估算真实「收声点」与「死寂尾起点」，
     * 仅在临近曲尾且 AutoMix 开启时执行一次（零扬声器输出、可随时取消、不占主线程）。
     */
    public static OutroResult scanOutroTail(
            String url,
            String referer,
            String userAgent,
            long durationMs,
            AtomicBoolean cancelled
    ) {
        if (url == null || !url.startsWith("http")) return OutroResult.empty();
        if (durationMs < 18_000L || durationMs > MAX_TRACK_DURATION_MS) return OutroResult.empty();
        String lower = url.toLowerCase(Locale.ROOT);
        if (lower.contains(".m3u8") || lower.contains(".mpd")) return OutroResult.empty();
        if (cancelled != null && cancelled.get()) return OutroResult.empty();

        final long wallStartMs = System.currentTimeMillis();
        final long tailWindowStartMs = Math.max(0L, durationMs - 26_000L);
        final long clampMinMs = Math.max(0L, durationMs - 22_000L);
        final long clampMaxMs = Math.max(clampMinMs, durationMs - 300L);
        final int maxBuckets = 340; // AutoMix 5.2：100ms 精细桶，覆盖最多 34s（精度较旧版 250ms 提升 2.5 倍）
        final float[] bucketRms = new float[maxBuckets];
        final float[] bucketMid = new float[maxBuckets];
        final long[] bucketTsMs = new long[maxBuckets];
        int bucketCount = 0;

        MediaExtractor extractor = null;
        MediaCodec codec = null;
        try {
            extractor = new MediaExtractor();
            Map<String, String> headers = new HashMap<>();
            if (userAgent != null && !userAgent.isEmpty()) {
                headers.put("User-Agent", userAgent);
            }
            if (referer != null && !referer.isEmpty()) {
                headers.put("Referer", referer);
            }
            if (headers.isEmpty()) {
                extractor.setDataSource(url);
            } else {
                extractor.setDataSource(url, headers);
            }

            int audioTrackIdx = -1;
            MediaFormat inputFormat = null;
            int trackCount = extractor.getTrackCount();
            for (int i = 0; i < trackCount; i++) {
                MediaFormat fmt = extractor.getTrackFormat(i);
                String mime = fmt.getString(MediaFormat.KEY_MIME);
                if (mime != null && mime.startsWith("audio/")) {
                    audioTrackIdx = i;
                    inputFormat = fmt;
                    break;
                }
            }
            if (audioTrackIdx < 0 || inputFormat == null) return OutroResult.empty();
            String mime = inputFormat.getString(MediaFormat.KEY_MIME);
            if (mime == null || mime.isEmpty()) return OutroResult.empty();

            extractor.selectTrack(audioTrackIdx);
            extractor.seekTo(tailWindowStartMs * 1000L, MediaExtractor.SEEK_TO_PREVIOUS_SYNC);
            codec = MediaCodec.createDecoderByType(mime);
            codec.configure(inputFormat, null, null, 0);
            codec.start();

            int sampleRateHz = inputFormat.containsKey(MediaFormat.KEY_SAMPLE_RATE)
                    ? Math.max(8000, inputFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE)) : 44100;
            int channelCount = inputFormat.containsKey(MediaFormat.KEY_CHANNEL_COUNT)
                    ? Math.max(1, inputFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT)) : 2;
            int pcmEncoding = AudioFormat.ENCODING_PCM_16BIT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && inputFormat.containsKey(MediaFormat.KEY_PCM_ENCODING)) {
                pcmEncoding = inputFormat.getInteger(MediaFormat.KEY_PCM_ENCODING);
            }

            float lpLow = 0f;
            float lpMid = 0f;
            double accSq = 0.0;
            double accMidSq = 0.0;
            int accSamples = 0;
            long accFrames = 0L;
            long curBucketStartMs = -1L;
            final float[] outroChromaAcc = new float[12];
            final float[] outroChromaBlock = new float[512];
            int outroChromaPos = 0;
            int outroChromaSkip = 0;

            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            boolean inputDone = false;
            boolean outputDone = false;

            while (!outputDone) {
                if ((cancelled != null && cancelled.get())
                        || Thread.currentThread().isInterrupted()
                        || (System.currentTimeMillis() - wallStartMs) > MAX_WALL_MS) {
                    return OutroResult.empty();
                }
                if (!inputDone) {
                    int inIdx = codec.dequeueInputBuffer(DEQUEUE_TIMEOUT_US);
                    if (inIdx >= 0) {
                        ByteBuffer inBuf = codec.getInputBuffer(inIdx);
                        if (inBuf != null) {
                            int sampleSize = extractor.readSampleData(inBuf, 0);
                            long sampleTimeUs = extractor.getSampleTime();
                            if (sampleSize < 0) {
                                codec.queueInputBuffer(inIdx, 0, 0, Math.max(0L, sampleTimeUs), MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                                inputDone = true;
                            } else {
                                codec.queueInputBuffer(inIdx, 0, sampleSize, Math.max(0L, sampleTimeUs), 0);
                                extractor.advance();
                            }
                        }
                    }
                }
                int outIdx = codec.dequeueOutputBuffer(info, DEQUEUE_TIMEOUT_US);
                if (outIdx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    MediaFormat outFmt = codec.getOutputFormat();
                    if (outFmt.containsKey(MediaFormat.KEY_SAMPLE_RATE)) {
                        sampleRateHz = Math.max(8000, outFmt.getInteger(MediaFormat.KEY_SAMPLE_RATE));
                    }
                    if (outFmt.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) {
                        channelCount = Math.max(1, outFmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT));
                    }
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && outFmt.containsKey(MediaFormat.KEY_PCM_ENCODING)) {
                        pcmEncoding = outFmt.getInteger(MediaFormat.KEY_PCM_ENCODING);
                    }
                } else if (outIdx >= 0) {
                    if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                        outputDone = true;
                    }
                    ByteBuffer outBuf = codec.getOutputBuffer(outIdx);
                    if (outBuf != null && info.size > 0 && pcmEncoding == AudioFormat.ENCODING_PCM_16BIT) {
                        long ptsMs = Math.max(0L, info.presentationTimeUs / 1000L);
                        outBuf.position(info.offset);
                        outBuf.limit(info.offset + info.size);
                        ByteBuffer le = outBuf.slice().order(ByteOrder.LITTLE_ENDIAN);
                        int frameBytes = channelCount * 2;
                        int frameCount = info.size / Math.max(2, frameBytes);
                        if (frameCount > 0 && ptsMs >= tailWindowStartMs - 1500L) {
                            if (curBucketStartMs < 0L) curBucketStartMs = ptsMs;
                            final float alphaLow = (float) Math.min(0.65, ((2.0 * Math.PI * 260.0) / sampleRateHz) * 4.0);
                            final float alphaMid = (float) Math.min(0.85, ((2.0 * Math.PI * 3000.0) / sampleRateHz) * 4.0);
                            for (int f = 0; f < frameCount; f += 4) {
                                int byteOff = f * frameBytes;
                                if (byteOff + 2 > info.size) break;
                                float lSamp = le.getShort(byteOff) / 32768f;
                                float mono = lSamp;
                                double power = lSamp * lSamp;
                                if (channelCount >= 2 && (byteOff + 4) <= info.size) {
                                    float rSamp = le.getShort(byteOff + 2) / 32768f;
                                    power = 0.5 * (lSamp * lSamp + rSamp * rSamp);
                                    mono = 0.5f * (lSamp + rSamp);
                                }
                                lpLow += alphaLow * (mono - lpLow);
                                lpMid += alphaMid * (mono - lpMid);
                                float mid = lpMid - lpLow;
                                accSq += power;
                                accMidSq += mid * mid;
                                outroChromaBlock[outroChromaPos++] = lpMid;
                                if (outroChromaPos >= outroChromaBlock.length) {
                                    if (outroChromaSkip == 0) {
                                        accumulateChromaBlock(outroChromaBlock, outroChromaBlock.length, sampleRateHz * 0.25f, outroChromaAcc);
                                    }
                                    outroChromaSkip = (outroChromaSkip + 1) % 3;
                                    outroChromaPos = 0;
                                }
                                accSamples++;
                            }
                            accFrames += frameCount;
                            long bufDurMs = (frameCount * 1000L) / Math.max(8000, sampleRateHz);
                            long bucketDurMs = (accFrames * 1000L) / Math.max(8000, sampleRateHz);
                            if (bucketDurMs >= 100L && accSamples > 0 && bucketCount < maxBuckets) {
                                bucketRms[bucketCount] = (float) Math.sqrt(accSq / accSamples);
                                bucketMid[bucketCount] = (float) Math.sqrt(accMidSq / accSamples);
                                bucketTsMs[bucketCount] = curBucketStartMs;
                                bucketCount++;
                                accSq = 0.0;
                                accMidSq = 0.0;
                                accSamples = 0;
                                accFrames = 0L;
                                // 修复双重累加：ptsMs 已接近当前桶末尾，下一桶起点必须取当前帧末尾而非 ptsMs + bucketDurMs！
                                curBucketStartMs = ptsMs + Math.max(1L, bufDurMs);
                            }
                        }
                    }
                    codec.releaseOutputBuffer(outIdx, false);
                }
            }

            if (bucketCount < 15) return OutroResult.empty();

            float peakRms = 0f;
            float peakMid = 0f;
            for (int i = 0; i < bucketCount; i++) {
                if (bucketRms[i] > peakRms) peakRms = bucketRms[i];
                if (bucketMid[i] > peakMid) peakMid = bucketMid[i];
            }
            if (peakRms < 0.02f) return OutroResult.empty();

            // 1) 从末尾往前找连续死寂尾（100ms 精细桶：>=400ms <=-42dB 或 >=200ms <=-60dB 即识别为死寂尾）
            final long actualEndMs = Math.max(bucketTsMs[bucketCount - 1] + 100L, 1000L);
            final long effClampMinMs = Math.max(0L, actualEndMs - 22_000L);
            final long effClampMaxMs = Math.max(effClampMinMs, actualEndMs - 200L);
            final float silenceThresh = 0.0079f;
            final float digitalZeroThresh = 0.0010f;
            int firstSilentIdx = bucketCount;
            int digitalZeroTailCount = 0;
            for (int i = bucketCount - 1; i >= 0; i--) {
                if (bucketRms[i] <= silenceThresh) {
                    firstSilentIdx = i;
                    if (digitalZeroTailCount == (bucketCount - 1 - i) && bucketRms[i] <= digitalZeroThresh) {
                        digitalZeroTailCount++;
                    }
                } else {
                    break;
                }
            }
            boolean hasTrailingSilence = firstSilentIdx < bucketCount
                    && ((bucketCount - firstSilentIdx) >= 4 || digitalZeroTailCount >= 2);
            long tailSilenceStartMs = 0L;
            if (hasTrailingSilence) {
                long cand = bucketTsMs[firstSilentIdx];
                if (cand >= effClampMinMs && cand <= effClampMaxMs) {
                    tailSilenceStartMs = cand;
                }
            }
            int bodyEndIdx = hasTrailingSilence ? firstSilentIdx : bucketCount;

            // 2) 计算尾奏稳态参考响度（活跃桶 75 分位，不受短暂空拍干扰）与最后 2.0s / 0.8s 实测响度
            float[] activeSorted = new float[Math.max(1, bodyEndIdx)];
            int activeCnt = 0;
            double tailSqSum = 0.0;
            int tailSqCnt = 0;
            for (int i = 0; i < bodyEndIdx; i++) {
                float r = bucketRms[i];
                if (r > silenceThresh) {
                    activeSorted[activeCnt++] = r;
                    tailSqSum += r * r;
                    tailSqCnt++;
                }
            }
            float outroRmsDb = tailSqCnt > 0
                    ? (float) (20.0 * Math.log10(Math.max(1e-5, Math.sqrt(tailSqSum / tailSqCnt))))
                    : -60f;
            float tailRefRms = peakRms;
            if (activeCnt > 0) {
                Arrays.sort(activeSorted, 0, activeCnt);
                int p75Idx = Math.min(activeCnt - 1, (int) Math.floor(activeCnt * 0.75));
                tailRefRms = Math.max(0.01f, activeSorted[p75Idx]);
            }
            float tailRefDb = (float) (20.0 * Math.log10(Math.max(1e-5, tailRefRms)));

            double last2Sq = 0.0;
            int last2Cnt = 0;
            for (int i = Math.max(0, bucketCount - 20); i < bucketCount; i++) {
                last2Sq += bucketRms[i] * bucketRms[i];
                last2Cnt++;
            }
            float last2sDb = last2Cnt > 0
                    ? (float) (20.0 * Math.log10(Math.max(1e-5, Math.sqrt(last2Sq / last2Cnt))))
                    : -60f;

            double last750Sq = 0.0;
            int last750Cnt = 0;
            for (int i = Math.max(0, bucketCount - 8); i < bucketCount; i++) {
                last750Sq += bucketRms[i] * bucketRms[i];
                last750Cnt++;
            }
            float last750msDb = last750Cnt > 0
                    ? (float) (20.0 * Math.log10(Math.max(1e-5, Math.sqrt(last750Sq / last750Cnt))))
                    : -60f;

            // 3) AutoMix 4.4：判断是否为「母带级连续尾奏」（放宽相对副歌落差，确保 -8dB 副歌后的 -14dB 稳态尾奏也走 0ms Gapless 直连）
            boolean continuousTail = !hasTrailingSilence
                    && bodyEndIdx >= 15
                    && tailRefDb >= -28f
                    && last2sDb >= -28f
                    && last750msDb >= -28f
                    && (tailRefDb - last2sDb) <= 7.0f
                    && (tailRefDb - last750msDb) <= 8.0f;

            // 4) AutoMix 5.2：100ms 精细桶定位不可逆的「听感尾音将尽临界点」(fadeStartMs / criticalFadeMs)
            long fadeStartMs = 0L;
            long criticalFadeMs = 0L;
            if (!continuousTail && bodyEndIdx >= 12 && tailRefRms >= 0.025f) {
                boolean provenDyingEnd = hasTrailingSilence || last750msDb <= -35.0f;
                float fullThresh = provenDyingEnd
                        ? Math.min(0.0891f, Math.max(0.0501f, tailRefRms * 0.50f))
                        : 0.0501f;
                int lastFullIdx = -1;
                for (int i = bodyEndIdx - 1; i >= 0; i--) {
                    if (bucketRms[i] >= fullThresh) {
                        lastFullIdx = i;
                        break;
                    }
                }
                int minDecayBuckets = provenDyingEnd ? 4 : 8;
                if (lastFullIdx >= 0 && lastFullIdx <= bodyEndIdx - minDecayBuckets) {
                    int critIdx = -1;
                    if (provenDyingEnd) {
                        float critThresh = Math.min(0.0531f, Math.max(0.0251f, tailRefRms * 0.38f));
                        float reboundMax = Math.max(0.0668f, critThresh * 1.35f);
                        int searchStart = Math.max(lastFullIdx + 1, bodyEndIdx - 25);
                        for (int i = searchStart; i < bodyEndIdx; i++) {
                            float nextRms = bucketRms[Math.min(bodyEndIdx - 1, i + 1)];
                            float smooth = (bucketRms[i] + nextRms) * 0.5f;
                            if (smooth <= critThresh && (bucketCount - i) >= 4) {
                                boolean rebounded = false;
                                for (int j = i + 1; j < bodyEndIdx; j++) {
                                    if (bucketRms[j] > reboundMax) {
                                        rebounded = true;
                                        break;
                                    }
                                }
                                if (!rebounded) {
                                    critIdx = i;
                                    break;
                                }
                            }
                        }
                    } else {
                        float critThresh = 0.0251f;
                        float reboundMax = 0.0398f;
                        for (int i = lastFullIdx + 1; i < bodyEndIdx; i++) {
                            float nextRms = bucketRms[Math.min(bodyEndIdx - 1, i + 1)];
                            float smooth = (bucketRms[i] + nextRms) * 0.5f;
                            if (smooth <= critThresh && (bucketCount - i) >= 6) {
                                boolean rebounded = false;
                                for (int j = i + 1; j < bodyEndIdx; j++) {
                                    if (bucketRms[j] > reboundMax) {
                                        rebounded = true;
                                        break;
                                    }
                                }
                                if (!rebounded) {
                                    critIdx = i;
                                    break;
                                }
                            }
                        }
                        if (critIdx < 0 && last750msDb <= -34.0f && (bodyEndIdx - lastFullIdx - 1) >= 10) {
                            float softCrit = 0.0316f;
                            float softRebound = 0.0422f;
                            for (int i = lastFullIdx + 1; i < bodyEndIdx; i++) {
                                float nextRms = bucketRms[Math.min(bodyEndIdx - 1, i + 1)];
                                float smooth = (bucketRms[i] + nextRms) * 0.5f;
                                if (smooth <= softCrit && (bucketCount - i) >= 6) {
                                    boolean rebounded = false;
                                    for (int j = i + 1; j < bodyEndIdx; j++) {
                                        if (bucketRms[j] > softRebound) {
                                            rebounded = true;
                                            break;
                                        }
                                    }
                                    if (!rebounded) {
                                        critIdx = i;
                                        break;
                                    }
                                }
                            }
                        }
                    }
                    if (critIdx >= 0) {
                        long fsCand = bucketTsMs[lastFullIdx] + 100L;
                        long cfCand = bucketTsMs[critIdx];
                        if (cfCand >= effClampMinMs && cfCand <= effClampMaxMs) {
                            fadeStartMs = fsCand;
                            criticalFadeMs = cfCand;
                        }
                    }
                }
            }

            // 5) 从末尾往前找最后一个明显人声/主旋律活跃桶（保留兼容字段供诊断）
            final float activeRmsThresh = Math.max(0.032f, peakRms * 0.34f);
            final float activeMidThresh = Math.max(0.018f, peakMid * 0.36f);
            int lastActiveIdx = -1;
            for (int i = bucketCount - 1; i >= 0; i--) {
                if (bucketRms[i] >= activeRmsThresh || bucketMid[i] >= activeMidThresh) {
                    lastActiveIdx = i;
                    break;
                }
            }
            long vocalEndMs = 0L;
            if (lastActiveIdx >= 0 && lastActiveIdx < bucketCount - 4) {
                long cand = bucketTsMs[lastActiveIdx] + 100L;
                if (cand >= effClampMinMs && cand <= effClampMaxMs) {
                    vocalEndMs = cand;
                }
            }
            return new OutroResult(
                    vocalEndMs,
                    tailSilenceStartMs,
                    outroRmsDb,
                    normalizeChroma(outroChromaAcc),
                    continuousTail,
                    fadeStartMs,
                    criticalFadeMs,
                    tailRefDb,
                    last2sDb,
                    actualEndMs
            );
        } catch (Throwable ignored) {
            return OutroResult.empty();
        } finally {
            if (codec != null) {
                try {
                    codec.stop();
                } catch (Throwable ignored) {
                }
                try {
                    codec.release();
                } catch (Throwable ignored) {
                }
            }
            if (extractor != null) {
                try {
                    extractor.release();
                } catch (Throwable ignored) {
                }
            }
        }
    }
}
