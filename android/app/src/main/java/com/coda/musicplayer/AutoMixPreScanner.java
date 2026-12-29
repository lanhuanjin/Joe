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
    private static final long MAX_INTRO_TRIM_MS = 5500L;
    private static final int ONSET_HIST_SIZE = 28;
    private static final float INTRO_ACTIVE_RMS = 0.0126f; // ~ -38 dBFS
    private static final long INTRO_ACTIVE_HOLD_MS = 40L;
    private static final long DEQUEUE_TIMEOUT_US = 12_000L;
    private static final int MAX_WALL_MS = 6500;

    public static final class ScanResult {
        public final float bpm;
        public final float confidence;
        public final long introSilenceMs;

        public ScanResult(float bpm, float confidence, long introSilenceMs) {
            this.bpm = bpm;
            this.confidence = confidence;
            this.introSilenceMs = introSilenceMs;
        }

        public static ScanResult empty() {
            return new ScanResult(0f, 0f, 0L);
        }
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
                            double sumSq = 0.0;
                            double bassSq = 0.0;
                            int sampled = 0;
                            for (int f = 0; f < frameCount; f += 4) {
                                int byteOff = f * frameBytes;
                                if (byteOff + 2 > info.size) break;
                                float mono = le.getShort(byteOff) / 32768f;
                                sumSq += mono * mono;
                                bassLpfState += lpfAlpha * (mono - bassLpfState);
                                bassSq += bassLpfState * bassLpfState;
                                sampled++;
                            }
                            if (sampled > 0) {
                                float rms = (float) Math.sqrt(sumSq / sampled);
                                float bassRms = (float) Math.sqrt(bassSq / sampled);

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

            return new ScanResult(estimatedBpm, bpmConfidence, introFound ? introSilenceMs : 0L);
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
}
