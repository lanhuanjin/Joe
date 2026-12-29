package com.coda.musicplayer;

import android.media.AudioFormat;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.os.Build;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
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
    private static final long MAX_INTRO_TRIM_MS = 3500L;
    private static final int ONSET_HIST_SIZE = 28;
    private static final float INTRO_ACTIVE_RMS = 0.0079f; // ~ -42 dBFS（保留轻柔钢琴/木吉他前奏，不误裁）
    private static final long INTRO_ACTIVE_HOLD_MS = 40L;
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
        public final float[] introChroma;

        public ScanResult(float bpm, float confidence, long introSilenceMs) {
            this(bpm, confidence, introSilenceMs, 0L, 0L, -60f, null);
        }

        public ScanResult(float bpm, float confidence, long introSilenceMs, long firstBeatMs) {
            this(bpm, confidence, introSilenceMs, firstBeatMs, 0L, -60f, null);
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
            this.bpm = bpm;
            this.confidence = confidence;
            this.introSilenceMs = introSilenceMs;
            this.firstBeatMs = firstBeatMs;
            this.introVocalStartMs = introVocalStartMs;
            this.introRmsDb = introRmsDb;
            this.introChroma = introChroma;
        }

        public static ScanResult empty() {
            return new ScanResult(0f, 0f, 0L, 0L, 0L, -60f, null);
        }
    }

    public static final class OutroResult {
        public final long vocalEndMs;
        public final long tailSilenceStartMs;
        public final float outroRmsDb;
        public final float[] outroChroma;

        public OutroResult(long vocalEndMs, long tailSilenceStartMs) {
            this(vocalEndMs, tailSilenceStartMs, -60f, null);
        }

        public OutroResult(long vocalEndMs, long tailSilenceStartMs, float outroRmsDb, float[] outroChroma) {
            this.vocalEndMs = vocalEndMs;
            this.tailSilenceStartMs = tailSilenceStartMs;
            this.outroRmsDb = outroRmsDb;
            this.outroChroma = outroChroma;
        }

        public static OutroResult empty() {
            return new OutroResult(0L, 0L, -60f, null);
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
            long introSilenceMs = 0L;
            long firstBeatMs = 0L;
            long introVocalStartMs = 0L;
            long introVocalAccumMs = 0L;
            long introVocalCandMs = 0L;
            float lpVocLow = 0f;
            float lpVocMid = 0f;
            double activeRmsSqSum = 0.0;
            int activeRmsCount = 0;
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
                        || Thread.currentThread().isInterrupted()
                        || (System.currentTimeMillis() - wallStartMs) > MAX_WALL_MS) {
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
                                float mono = le.getShort(byteOff) / 32768f;
                                sumSq += mono * mono;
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

                                if (!introFound) {
                                    long curMs = Math.max(0L, (processedFramesTotal * 1000L) / sampleRateHz);
                                    if (curMs <= MAX_INTRO_TRIM_MS) {
                                        if (rms >= INTRO_ACTIVE_RMS) {
                                            if (introActiveAccumFrames == 0L) introCandidateStartMs = curMs;
                                            introActiveAccumFrames += frameCount;
                                            if (((introActiveAccumFrames * 1000L) / sampleRateHz) >= INTRO_ACTIVE_HOLD_MS) {
                                                introSilenceMs = Math.min(MAX_INTRO_TRIM_MS, introCandidateStartMs);
                                                introFound = true;
                                            }
                                        } else {
                                            introActiveAccumFrames = 0L;
                                        }
                                    } else {
                                        introFound = true;
                                        introSilenceMs = 0L;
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
            return new ScanResult(
                    estimatedBpm,
                    bpmConfidence,
                    introFound ? introSilenceMs : 0L,
                    firstBeatMs,
                    introVocalStartMs,
                    introRmsDb,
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
        if (durationMs < 35_000L || durationMs > MAX_TRACK_DURATION_MS) return OutroResult.empty();
        String lower = url.toLowerCase(Locale.ROOT);
        if (lower.contains(".m3u8") || lower.contains(".mpd")) return OutroResult.empty();
        if (cancelled != null && cancelled.get()) return OutroResult.empty();

        final long wallStartMs = System.currentTimeMillis();
        final long tailWindowStartMs = Math.max(0L, durationMs - 26_000L);
        final long clampMinMs = Math.max(0L, durationMs - 22_000L);
        final long clampMaxMs = Math.max(clampMinMs, durationMs - 1_000L);
        final int maxBuckets = 160; // 250ms/桶，覆盖最多 40s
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
                                float mono = le.getShort(byteOff) / 32768f;
                                lpLow += alphaLow * (mono - lpLow);
                                lpMid += alphaMid * (mono - lpMid);
                                float mid = lpMid - lpLow;
                                accSq += mono * mono;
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
                            long bucketDurMs = (accFrames * 1000L) / Math.max(8000, sampleRateHz);
                            if (bucketDurMs >= 250L && accSamples > 0 && bucketCount < maxBuckets) {
                                bucketRms[bucketCount] = (float) Math.sqrt(accSq / accSamples);
                                bucketMid[bucketCount] = (float) Math.sqrt(accMidSq / accSamples);
                                bucketTsMs[bucketCount] = curBucketStartMs;
                                bucketCount++;
                                accSq = 0.0;
                                accMidSq = 0.0;
                                accSamples = 0;
                                accFrames = 0L;
                                curBucketStartMs = ptsMs + bucketDurMs;
                            }
                        }
                    }
                    codec.releaseOutputBuffer(outIdx, false);
                }
            }

            if (bucketCount < 6) return OutroResult.empty();

            float peakRms = 0f;
            float peakMid = 0f;
            for (int i = 0; i < bucketCount; i++) {
                if (bucketRms[i] > peakRms) peakRms = bucketRms[i];
                if (bucketMid[i] > peakMid) peakMid = bucketMid[i];
            }
            if (peakRms < 0.02f) return OutroResult.empty();

            // 1) 从末尾往前找连续死寂尾（< -42 dBFS ≈ 0.0079）
            final float silenceThresh = 0.0079f;
            int firstSilentIdx = bucketCount;
            for (int i = bucketCount - 1; i >= 0; i--) {
                if (bucketRms[i] <= silenceThresh) {
                    firstSilentIdx = i;
                } else {
                    break;
                }
            }
            long tailSilenceStartMs = 0L;
            if (firstSilentIdx < bucketCount && (bucketCount - firstSilentIdx) >= 3) {
                long cand = bucketTsMs[firstSilentIdx];
                if (cand >= clampMinMs && cand <= clampMaxMs) {
                    tailSilenceStartMs = cand;
                }
            }

            // 2) 从末尾往前找最后一个明显人声/主旋律活跃桶，作为平滑收声切入点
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
            if (lastActiveIdx >= 0 && lastActiveIdx < bucketCount - 2) {
                long cand = bucketTsMs[lastActiveIdx] + 250L;
                if (cand >= clampMinMs && cand <= clampMaxMs) {
                    vocalEndMs = cand;
                }
            }
            double tailSqSum = 0.0;
            int tailSqCnt = 0;
            for (int i = 0; i < bucketCount; i++) {
                if (bucketRms[i] > silenceThresh) {
                    tailSqSum += bucketRms[i] * bucketRms[i];
                    tailSqCnt++;
                }
            }
            float outroRmsDb = tailSqCnt > 0
                    ? (float) (20.0 * Math.log10(Math.max(1e-5, Math.sqrt(tailSqSum / tailSqCnt))))
                    : -60f;
            return new OutroResult(vocalEndMs, tailSilenceStartMs, outroRmsDb, normalizeChroma(outroChromaAcc));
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
