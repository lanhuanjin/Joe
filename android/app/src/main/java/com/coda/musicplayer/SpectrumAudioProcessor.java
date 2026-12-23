package com.coda.musicplayer;

import androidx.annotation.NonNull;
import androidx.annotation.OptIn;
import androidx.media3.common.C;
import androidx.media3.common.audio.BaseAudioProcessor;
import androidx.media3.common.util.UnstableApi;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/**
 * 零麦克风权限原生 PCM 实时频谱 & 响度分析处理器（挂接 ExoPlayer 解码管线，音频直通零失真）。
 *
 * V1.0.17 修正：
 * 1) 旧版按 frameCount/256 抽样写入环形缓冲 = 变相降采样，FFT 的频率轴整体错位（低音/高音被混叠）。
 *    现在全速率逐帧写入 1024 点环形缓冲（44.1kHz 下 23ms 窗口、43Hz 频率分辨率），频段才是真实频率。
 * 2) 16 个频段按采样率动态计算对数边界（40Hz → 16kHz），不再写死 bin 索引。
 * 3) 新增「整曲长期响度」（借鉴广播响度标准 EBU R128 的长时积分思路，用 ~20 秒指数积分近似），
 *    供 AutoMix 做相对阈值尾奏检测与交叉淡化响度匹配。
 */
@OptIn(markerClass = UnstableApi.class)
public class SpectrumAudioProcessor extends BaseAudioProcessor {
    public static final int BAND_COUNT = 16;
    private static final int FFT_SIZE = 1024;
    private static final long MIN_EMIT_INTERVAL_MS = 33L; // ~30Hz
    private static final float MIN_FREQ = 40f;
    private static final float MAX_FREQ = 16000f;

    public interface SpectrumListener {
        void onSpectrumFrame(float[] bands, float rmsDb);
    }

    private volatile SpectrumListener listener;
    private volatile boolean fftEnabled = false;
    private volatile boolean rmsEnabled = false;
    private volatile float currentRmsDb = -60f;
    private volatile float integratedRmsDb = -20f;
    private volatile boolean activeStreaming = false;
    private long integratedSamples = 0L;

    private final float[] ringMono = new float[FFT_SIZE];
    private int ringWritePos = 0;
    private int samplesSinceEmit = 0;
    private long lastEmitTs = 0L;

    private final float[] fftReal = new float[FFT_SIZE];
    private final float[] fftImag = new float[FFT_SIZE];
    private final float[] hannWindow = new float[FFT_SIZE];
    private final float[] smoothedBands = new float[BAND_COUNT];
    private final int[] bandBinEdges = new int[BAND_COUNT + 1];
    private int sampleRateHz = 44100;
    private int channelCount = 2;

    public SpectrumAudioProcessor() {
        for (int i = 0; i < FFT_SIZE; i++) {
            hannWindow[i] = (float) (0.5 * (1.0 - Math.cos(2.0 * Math.PI * i / (FFT_SIZE - 1))));
        }
        computeBandEdges();
    }

    private void computeBandEdges() {
        int nyquistBin = FFT_SIZE / 2 - 1;
        double ratio = MAX_FREQ / MIN_FREQ;
        int prev = 0;
        for (int i = 0; i <= BAND_COUNT; i++) {
            double f = MIN_FREQ * Math.pow(ratio, i / (double) BAND_COUNT);
            int bin = (int) Math.round(f * FFT_SIZE / Math.max(8000, sampleRateHz));
            bin = Math.max(1, Math.min(nyquistBin, bin));
            if (i > 0 && bin <= prev) bin = Math.min(nyquistBin, prev + 1);
            bandBinEdges[i] = bin;
            prev = bin;
        }
    }

    public void setListener(SpectrumListener listener) {
        this.listener = listener;
    }

    public void setFftEnabled(boolean enabled) {
        this.fftEnabled = enabled;
        if (!enabled) {
            for (int i = 0; i < BAND_COUNT; i++) {
                smoothedBands[i] = 0f;
            }
        }
    }

    public void setRmsEnabled(boolean enabled) {
        this.rmsEnabled = enabled;
    }

    /** 短时响度（约 0.1s 平滑） */
    public float getCurrentRmsDb() {
        return currentRmsDb;
    }

    /** 整曲长期响度（约 20s 指数积分），AutoMix 的相对阈值基准 */
    public float getIntegratedRmsDb() {
        return integratedRmsDb;
    }

    public void resetEnergy() {
        currentRmsDb = -60f;
        integratedRmsDb = -20f;
        integratedSamples = 0L;
        activeStreaming = false;
        for (int i = 0; i < BAND_COUNT; i++) {
            smoothedBands[i] = 0f;
        }
    }

    @NonNull
    @Override
    protected AudioFormat onConfigure(@NonNull AudioFormat inputAudioFormat) throws UnhandledAudioFormatException {
        if (inputAudioFormat.encoding != C.ENCODING_PCM_16BIT) {
            return AudioFormat.NOT_SET;
        }
        sampleRateHz = inputAudioFormat.sampleRate > 0 ? inputAudioFormat.sampleRate : 44100;
        channelCount = Math.max(1, inputAudioFormat.channelCount);
        computeBandEdges();
        return inputAudioFormat;
    }

    @Override
    public void queueInput(@NonNull ByteBuffer inputBuffer) {
        int remaining = inputBuffer.remaining();
        if (remaining <= 0) return;

        final boolean doFft = fftEnabled && listener != null;
        final boolean doRms = doFft || rmsEnabled;

        // 后台听歌/游戏时：直通零计算（0% FFT/PCM 分析开销，手机彻底降温不抢游戏帧率！）
        if (!doFft && !doRms) {
            ByteBuffer out = replaceOutputBuffer(remaining);
            out.put(inputBuffer);
            out.flip();
            return;
        }

        int startPos = inputBuffer.position();
        ByteBuffer slice = inputBuffer.duplicate().order(ByteOrder.LITTLE_ENDIAN);
        int frameBytes = channelCount * 2;
        int frameCount = remaining / frameBytes;

        double sumSq = 0.0;
        if (doFft) {
            for (int f = 0; f < frameCount; f++) {
                int offset = startPos + f * frameBytes;
                float mono = 0f;
                for (int c = 0; c < channelCount; c++) {
                    mono += slice.getShort(offset + c * 2) / 32768f;
                }
                mono /= channelCount;
                sumSq += mono * mono;
                ringMono[ringWritePos] = mono;
                ringWritePos = (ringWritePos + 1) & (FFT_SIZE - 1);
            }
            samplesSinceEmit += frameCount;
        } else {
            // 仅 AutoMix 需要 RMS 时按 4 帧步长轻量化采样，零环形写、零 FFT
            int sampled = 0;
            for (int f = 0; f < frameCount; f += 4) {
                int offset = startPos + f * frameBytes;
                float mono = slice.getShort(offset) / 32768f;
                sumSq += mono * mono;
                sampled++;
            }
            if (sampled > 0) {
                sumSq = sumSq * (frameCount / (double) sampled);
            }
        }

        if (frameCount > 0) {
            double rms = Math.sqrt(sumSq / frameCount);
            float db = (float) (20.0 * Math.log10(Math.max(1e-5, rms)));
            currentRmsDb = activeStreaming ? (currentRmsDb * 0.72f + db * 0.28f) : db;
            activeStreaming = true;

            // 长时积分：只统计非静音片段（> -50dB，类似 R128 的门限），时间常数约 20 秒
            if (db > -50f) {
                double seconds = frameCount / (double) Math.max(8000, sampleRateHz);
                integratedSamples += frameCount;
                double warmup = integratedSamples < (long) sampleRateHz * 3L ? 0.35 : 0.0;
                double alpha = Math.min(1.0, seconds / 20.0 + warmup);
                integratedRmsDb = (float) (integratedRmsDb * (1.0 - alpha) + db * alpha);
            }
        }

        if (doFft) {
            long now = System.currentTimeMillis();
            if (samplesSinceEmit >= FFT_SIZE / 2 && (now - lastEmitTs) >= MIN_EMIT_INTERVAL_MS) {
                lastEmitTs = now;
                samplesSinceEmit = 0;
                computeAndDispatchFft();
            }
        }

        ByteBuffer out = replaceOutputBuffer(remaining);
        out.put(inputBuffer);
        out.flip();
    }

    private void computeAndDispatchFft() {
        SpectrumListener l = listener;
        if (l == null) return;

        for (int i = 0; i < FFT_SIZE; i++) {
            int idx = (ringWritePos + i) & (FFT_SIZE - 1);
            fftReal[i] = ringMono[idx] * hannWindow[i];
            fftImag[i] = 0f;
        }
        fftRadix2(fftReal, fftImag, FFT_SIZE);

        float[] out = new float[BAND_COUNT];
        for (int b = 0; b < BAND_COUNT; b++) {
            int from = bandBinEdges[b];
            int to = Math.max(from + 1, bandBinEdges[b + 1]);
            float peak = 0f;
            float sum = 0f;
            int cnt = 0;
            for (int k = from; k < to && k < FFT_SIZE / 2; k++) {
                float mag = (float) Math.hypot(fftReal[k], fftImag[k]) / (FFT_SIZE * 0.25f);
                if (mag > peak) peak = mag;
                sum += mag;
                cnt++;
            }
            float raw = cnt > 0 ? (peak * 0.72f + (sum / cnt) * 0.28f) : 0f;
            // 保留每首歌自身的真实动态差异（轻柔民谣舒缓低伏、重鼓摇滚/电音爆发冲顶），拒绝把安静段落强行拉满成千篇一律！
            float tilt = (float) Math.pow(2.0, b * (Math.log(MAX_FREQ / MIN_FREQ) / Math.log(2.0)) / BAND_COUNT * 0.46);
            float db = (float) (20.0 * Math.log10(Math.max(1e-7, raw * tilt)));
            float lin = Math.max(0f, Math.min(1f, (db + 58f) / 54f));
            // 轻微指数扩张拉大强弱对比（弱音柔、强拍爆）
            float norm = (float) Math.pow(lin, 1.32);
            float prev = smoothedBands[b];
            float alpha = norm > prev ? 0.78f : 0.16f;
            smoothedBands[b] = prev + (norm - prev) * alpha;
            out[b] = smoothedBands[b];
        }

        try {
            l.onSpectrumFrame(out, currentRmsDb);
        } catch (Throwable ignored) {
        }
    }

    private static void fftRadix2(float[] re, float[] im, int n) {
        int j = 0;
        for (int i = 1; i < n; i++) {
            int bit = n >> 1;
            while ((j & bit) != 0) {
                j ^= bit;
                bit >>= 1;
            }
            j ^= bit;
            if (i < j) {
                float tr = re[i]; re[i] = re[j]; re[j] = tr;
                float ti = im[i]; im[i] = im[j]; im[j] = ti;
            }
        }
        for (int len = 2; len <= n; len <<= 1) {
            double ang = -2.0 * Math.PI / len;
            float wLenRe = (float) Math.cos(ang);
            float wLenIm = (float) Math.sin(ang);
            for (int i = 0; i < n; i += len) {
                float wRe = 1f;
                float wIm = 0f;
                int half = len >> 1;
                for (int k = 0; k < half; k++) {
                    int u = i + k;
                    int v = u + half;
                    float vr = re[v] * wRe - im[v] * wIm;
                    float vi = re[v] * wIm + im[v] * wRe;
                    re[v] = re[u] - vr;
                    im[v] = im[u] - vi;
                    re[u] += vr;
                    im[u] += vi;
                    float nextWRe = wRe * wLenRe - wIm * wLenIm;
                    wIm = wRe * wLenIm + wIm * wLenRe;
                    wRe = nextWRe;
                }
            }
        }
    }
}
