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
    public static final int BAND_COUNT = 32;
    private static final int FFT_SIZE = 1024;
    private static final long MIN_EMIT_INTERVAL_MS = 33L; // ~30Hz 稳定桥接（前端环形缓冲线性插值至 60/120Hz，显著降低 WebView JSON 压力）
    private static final float MIN_FREQ = 40f;
    private static final float MAX_FREQ = 15000f;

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

    // AutoMix 2.1 · 轻量级实时 Biquad 低频高通避让 (Bass Swap HPF) + 尾奏柔化低通扫频 (DJ Filter Fade-Out LPF)
    // cutoff <= 25Hz (HPF) / <= 0 或 >= 18000Hz (LPF) 时 100% 字节级直通（0 计算、0 音染）
    private static final int MAX_HPF_CH = 8;
    private volatile float hpfCutoffHz = 0f;
    private float appliedHpfCutoffHz = 0f;
    private float hpfB0 = 1f, hpfB1 = 0f, hpfB2 = 0f, hpfA1 = 0f, hpfA2 = 0f;
    private final float[] hpfX1 = new float[MAX_HPF_CH];
    private final float[] hpfX2 = new float[MAX_HPF_CH];
    private final float[] hpfY1 = new float[MAX_HPF_CH];
    private final float[] hpfY2 = new float[MAX_HPF_CH];

    private volatile float lpfCutoffHz = 0f;
    private float appliedLpfCutoffHz = 0f;
    private float lpfB0 = 1f, lpfB1 = 0f, lpfB2 = 0f, lpfA1 = 0f, lpfA2 = 0f;
    private final float[] lpfX1 = new float[MAX_HPF_CH];
    private final float[] lpfX2 = new float[MAX_HPF_CH];
    private final float[] lpfY1 = new float[MAX_HPF_CH];
    private final float[] lpfY2 = new float[MAX_HPF_CH];

    // AutoMix 3.0 · 1.65kHz 中频人声动态避让（Peaking Notch EQ，0dB 字节级直通）
    private volatile float midDuckDb = 0f;
    private float appliedMidDuckDb = 0f;
    private float mdB0 = 1f, mdB1 = 0f, mdB2 = 0f, mdA1 = 0f, mdA2 = 0f;
    private final float[] mdX1 = new float[MAX_HPF_CH];
    private final float[] mdX2 = new float[MAX_HPF_CH];
    private final float[] mdY1 = new float[MAX_HPF_CH];
    private final float[] mdY2 = new float[MAX_HPF_CH];
    private volatile long lastBeatWallMs = 0L;
    private volatile long beatCounter = 0L;
    private final float[] beatPhaseEnergy = new float[4];
    private volatile int downbeatPhase = 0;

    // AutoMix 2.0 · 零分配轻量级实时 BPM / 节拍律动估计器（仅 AutoMix 开启时运行，平时 0% CPU）
    private static final int ONSET_HIST_SIZE = 28;
    private float bassLpfState = 0f;
    private float prevBassEnv = 0f;
    private float bassEnvAvg = 0.02f;
    private float bassEnvPeak = 0.05f;
    private long processedFramesTotal = 0L;
    private long lastOnsetFrame = -1L;
    private final float[] ioiBpmRing = new float[ONSET_HIST_SIZE];
    private int ioiRingCount = 0;
    private int ioiRingPos = 0;
    private volatile float estimatedBpm = 0f;
    private volatile float bpmConfidence = 0f;
    private volatile float currentBassRatio = 0.5f;
    private float lastMidRms = 0.01f;
    private float lastBassRms = 0.01f;
    private float vocalActivitySmooth = 0f;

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

    /** 是否已实际解码过 PCM16 音频帧（未支持格式如 24-bit/float 时返回 false，避免 -60dB 默认值被误判死寂抢切） */
    public boolean isActiveStreaming() {
        return activeStreaming;
    }

    /** 整曲长期响度（约 20s 指数积分），AutoMix 的相对阈值基准 */
    public float getIntegratedRmsDb() {
        return integratedRmsDb;
    }

    /** AutoMix 2.0：设置实时高通截止频率（Hz）。<= 25Hz 自动直通零音染。 */
    public void setHpfCutoffHz(float hz) {
        float clamped = hz <= 25f ? 0f : Math.min(900f, hz);
        this.hpfCutoffHz = clamped;
    }

    /** AutoMix 2.1：设置尾奏柔化低通截止频率（Hz）。<= 0 或 >= 18000Hz 自动直通零音染。 */
    public void setLpfCutoffHz(float hz) {
        float clamped = (hz <= 0f || hz >= 18000f) ? 0f : Math.max(400f, hz);
        this.lpfCutoffHz = clamped;
    }

    // AutoMix 4.4 · 前奏专有动态托举（PCM 软限幅预增益 0..+4.5dB，<=0.05dB 字节级直通零音染）
    private volatile float extraGainLin = 1.0f;
    // 跨音源温和响度均衡（如 B 站视频/MV 音轨补偿 + Sound Check 实测响度对齐，与 AutoMix 前奏托举独立叠加且平滑斜坡无爆音）
    private volatile float targetSourceGainLin = 1.0f;
    private volatile float appliedSourceGainLin = 1.0f;
    private volatile float recentPeakLin = 0f;

    /** AutoMix 3.0：设置 1.65kHz 中频人声动态避让（-5.5dB..0dB，>= -0.1dB 自动直通零音染）。 */
    public void setMidDuckDb(float db) {
        float clamped = db >= -0.1f ? 0f : Math.max(-5.5f, db);
        this.midDuckDb = clamped;
    }

    /** AutoMix 4.5：设置偏轻前奏柔和托举增益（0..+5.5dB，搭配软限幅防削波；<=0.05dB 自动归 1.0 零开销直通）。 */
    public void setExtraGainDb(float db) {
        if (db <= 0.05f) {
            this.extraGainLin = 1.0f;
            return;
        }
        float clamped = Math.min(5.5f, db);
        this.extraGainLin = (float) Math.pow(10.0, clamped / 20.0);
    }

    /** 设置温和响度均衡增益（-6.0..+2.0dB），配合峰值余量防削波保护，杜绝底噪放大与过载失真。 */
    public void setSourceGainDb(float db) {
        if (Math.abs(db) <= 0.08f) {
            this.targetSourceGainLin = 1.0f;
            return;
        }
        float clamped = Math.max(-6.0f, Math.min(2.0f, db));
        this.targetSourceGainLin = (float) Math.pow(10.0, clamped / 20.0);
    }

    /** 立即重置响度均衡增益（切歌/关闭开关时归零恢复原声）。 */
    public void resetSourceGain(float initialDb) {
        setSourceGainDb(initialDb);
        this.appliedSourceGainLin = this.targetSourceGainLin;
    }

    /** 已参与长期响度积分的有效音频秒数（供自适应响度补偿门控）。 */
    public float getIntegratedSeconds() {
        return sampleRateHz > 0 ? (float) (integratedSamples / (double) sampleRateHz) : 0f;
    }

    /** 近期输入波形峰值（0..1，慢衰减），用于正增益前检查防削波余量。 */
    public float getRecentPeakLin() {
        return recentPeakLin;
    }

    /** 最近一次侦测到强鼓点起拍的墙上时钟（ms），供相位对齐踩拍切入 */
    public long getLastBeatWallMs() {
        return lastBeatWallMs;
    }

    /** 累计侦测到的强鼓点数量 */
    public long getBeatCounter() {
        return beatCounter;
    }

    /** 距下一个 4 拍小节强拍还剩几拍（0..3），样本不足时返回 0（退回单拍对齐） */
    public int getBeatsToNextDownbeat() {
        if (beatCounter < 8L) return 0;
        int curPhase = (int) (beatCounter % 4L);
        return (downbeatPhase - curPhase + 4) % 4;
    }

    public float getEstimatedBpm() {
        return estimatedBpm;
    }

    public float getBpmConfidence() {
        return bpmConfidence;
    }

    public float getBassEnergyRatio() {
        return currentBassRatio;
    }

    /** 0..1 近似当前乐段中高频人声/主旋律活跃度，用于「上一句收住，下一句再开口」 */
    public float getVocalActivity() {
        return vocalActivitySmooth;
    }

    private void updateHpfCoeffs(float cutoffHz) {
        float sr = Math.max(8000, sampleRateHz);
        double fc = Math.max(25.0, Math.min(sr * 0.42, cutoffHz));
        double w0 = 2.0 * Math.PI * fc / sr;
        double cosW = Math.cos(w0);
        double sinW = Math.sin(w0);
        double q = 0.70710678; // Butterworth maximally flat passband
        double alpha = sinW / (2.0 * q);
        double a0 = 1.0 + alpha;
        hpfB0 = (float) (((1.0 + cosW) * 0.5) / a0);
        hpfB1 = (float) ((-(1.0 + cosW)) / a0);
        hpfB2 = (float) (((1.0 + cosW) * 0.5) / a0);
        hpfA1 = (float) ((-2.0 * cosW) / a0);
        hpfA2 = (float) ((1.0 - alpha) / a0);
        appliedHpfCutoffHz = cutoffHz;
    }

    private void updateLpfCoeffs(float cutoffHz) {
        float sr = Math.max(8000, sampleRateHz);
        double fc = Math.max(400.0, Math.min(sr * 0.44, cutoffHz));
        double w0 = 2.0 * Math.PI * fc / sr;
        double cosW = Math.cos(w0);
        double sinW = Math.sin(w0);
        double q = 0.70710678;
        double alpha = sinW / (2.0 * q);
        double a0 = 1.0 + alpha;
        lpfB0 = (float) (((1.0 - cosW) * 0.5) / a0);
        lpfB1 = (float) ((1.0 - cosW) / a0);
        lpfB2 = (float) (((1.0 - cosW) * 0.5) / a0);
        lpfA1 = (float) ((-2.0 * cosW) / a0);
        lpfA2 = (float) ((1.0 - alpha) / a0);
        appliedLpfCutoffHz = cutoffHz;
    }

    private void clearHpfState() {
        appliedHpfCutoffHz = 0f;
        for (int c = 0; c < MAX_HPF_CH; c++) {
            hpfX1[c] = 0f;
            hpfX2[c] = 0f;
            hpfY1[c] = 0f;
            hpfY2[c] = 0f;
        }
    }

    private void clearLpfState() {
        appliedLpfCutoffHz = 0f;
        for (int c = 0; c < MAX_HPF_CH; c++) {
            lpfX1[c] = 0f;
            lpfX2[c] = 0f;
            lpfY1[c] = 0f;
            lpfY2[c] = 0f;
        }
    }

    private void updateMidDuckCoeffs(float gainDb) {
        float sr = Math.max(8000, sampleRateHz);
        double fc = Math.min(sr * 0.35, 1650.0);
        double a = Math.pow(10.0, gainDb / 40.0);
        double w0 = 2.0 * Math.PI * fc / sr;
        double cosW = Math.cos(w0);
        double sinW = Math.sin(w0);
        double q = 1.15;
        double alpha = sinW / (2.0 * q);
        double a0 = 1.0 + alpha / a;
        mdB0 = (float) ((1.0 + alpha * a) / a0);
        mdB1 = (float) ((-2.0 * cosW) / a0);
        mdB2 = (float) ((1.0 - alpha * a) / a0);
        mdA1 = (float) ((-2.0 * cosW) / a0);
        mdA2 = (float) ((1.0 - alpha / a) / a0);
        appliedMidDuckDb = gainDb;
    }

    private void clearMidDuckState() {
        appliedMidDuckDb = 0f;
        for (int c = 0; c < MAX_HPF_CH; c++) {
            mdX1[c] = 0f;
            mdX2[c] = 0f;
            mdY1[c] = 0f;
            mdY2[c] = 0f;
        }
    }

    private void recomputeBpmEstimate() {
        if (ioiRingCount < 6) {
            bpmConfidence = Math.min(0.25f, ioiRingCount * 0.04f);
            return;
        }
        // 在 [70, 178] BPM 区间做轻量众数簇聚合（抗倍速/半速误判，零堆分配）
        float bestBpm = 0f;
        float bestScore = 0f;
        for (int i = 0; i < ioiRingCount; i++) {
            float cand = ioiBpmRing[i];
            if (cand < 70f || cand > 178f) continue;
            float sum = 0f;
            float score = 0f;
            for (int j = 0; j < ioiRingCount; j++) {
                float other = ioiBpmRing[j];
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
            float conf = Math.max(0f, Math.min(1f, bestScore / Math.max(6f, ioiRingCount * 0.72f)));
            estimatedBpm = estimatedBpm > 10f ? (estimatedBpm * 0.75f + bestBpm * 0.25f) : bestBpm;
            bpmConfidence = conf;
        } else {
            bpmConfidence = Math.max(0f, bpmConfidence * 0.90f);
        }
    }

    public void resetEnergy() {
        currentRmsDb = -60f;
        integratedRmsDb = -20f;
        integratedSamples = 0L;
        recentPeakLin = 0f;
        activeStreaming = false;
        hpfCutoffHz = 0f;
        lpfCutoffHz = 0f;
        midDuckDb = 0f;
        extraGainLin = 1.0f;
        clearHpfState();
        clearLpfState();
        clearMidDuckState();
        lastBeatWallMs = 0L;
        beatCounter = 0L;
        downbeatPhase = 0;
        for (int p = 0; p < 4; p++) {
            beatPhaseEnergy[p] = 0f;
        }
        bassLpfState = 0f;
        prevBassEnv = 0f;
        bassEnvAvg = 0.02f;
        bassEnvPeak = 0.05f;
        processedFramesTotal = 0L;
        lastOnsetFrame = -1L;
        ioiRingCount = 0;
        ioiRingPos = 0;
        estimatedBpm = 0f;
        bpmConfidence = 0f;
        currentBassRatio = 0.5f;
        lastMidRms = 0.01f;
        lastBassRms = 0.01f;
        vocalActivitySmooth = 0f;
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
        final float targetHpf = hpfCutoffHz;
        final float targetLpf = lpfCutoffHz;
        final float targetDuck = midDuckDb;
        final float targetExtraGain = extraGainLin;
        final float targetSrcGain = targetSourceGainLin;
        final boolean doHpf = targetHpf > 25f && channelCount <= MAX_HPF_CH;
        final boolean doLpf = targetLpf > 0f && targetLpf < 18000f && channelCount <= MAX_HPF_CH;
        final boolean doDuck = targetDuck < -0.1f && channelCount <= MAX_HPF_CH;
        final boolean doGain = targetExtraGain > 1.005f
                || Math.abs(targetSrcGain - 1.0f) > 0.008f
                || Math.abs(appliedSourceGainLin - 1.0f) > 0.008f;

        // 后台听歌/游戏时：直通零计算（0% FFT/PCM/EQ 分析开销，手机彻底降温不抢游戏帧率！）
        if (!doFft && !doRms && !doHpf && !doLpf && !doDuck && !doGain) {
            if (appliedHpfCutoffHz > 0f) {
                clearHpfState();
            }
            if (appliedLpfCutoffHz > 0f) {
                clearLpfState();
            }
            if (appliedMidDuckDb < 0f) {
                clearMidDuckState();
            }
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
        double bassSq = 0.0;
        double midSq = 0.0;
        float blockPeak = 0f;
        final float lpfAlpha = (float) Math.min(0.45, (2.0 * Math.PI * 190.0) / Math.max(8000, sampleRateHz));
        if (doFft) {
            for (int f = 0; f < frameCount; f++) {
                int offset = startPos + f * frameBytes;
                float mono = 0f;
                for (int c = 0; c < channelCount; c++) {
                    float smp = slice.getShort(offset + c * 2) / 32768f;
                    float absS = Math.abs(smp);
                    if (absS > blockPeak) blockPeak = absS;
                    mono += smp;
                }
                mono /= channelCount;
                sumSq += mono * mono;
                bassLpfState += lpfAlpha * (mono - bassLpfState);
                float highResid = mono - bassLpfState;
                bassSq += bassLpfState * bassLpfState;
                midSq += highResid * highResid;
                ringMono[ringWritePos] = mono;
                ringWritePos = (ringWritePos + 1) & (FFT_SIZE - 1);
            }
            samplesSinceEmit += frameCount;
        } else if (doRms) {
            // 仅 AutoMix / Sound Check 需要 RMS + 峰值时按 4 帧步长轻量化采样，零环形写、零 FFT
            int sampled = 0;
            final float lpfStepAlpha = Math.min(0.65f, lpfAlpha * 4f);
            for (int f = 0; f < frameCount; f += 4) {
                int offset = startPos + f * frameBytes;
                float mono = slice.getShort(offset) / 32768f;
                float absS = Math.abs(mono);
                if (absS > blockPeak) blockPeak = absS;
                if (channelCount > 1) {
                    float absR = Math.abs(slice.getShort(offset + 2) / 32768f);
                    if (absR > blockPeak) blockPeak = absR;
                }
                sumSq += mono * mono;
                bassLpfState += lpfStepAlpha * (mono - bassLpfState);
                float highResid = mono - bassLpfState;
                bassSq += bassLpfState * bassLpfState;
                midSq += highResid * highResid;
                sampled++;
            }
            if (sampled > 0) {
                double scale = frameCount / (double) sampled;
                sumSq *= scale;
                bassSq *= scale;
                midSq *= scale;
            }
        }

        if (doRms && frameCount > 0) {
            double rms = Math.sqrt(sumSq / frameCount);
            float bassRms = (float) Math.sqrt(bassSq / frameCount);
            float midRms = (float) Math.sqrt(midSq / frameCount);
            float db = (float) (20.0 * Math.log10(Math.max(1e-5, rms)));
            currentRmsDb = activeStreaming ? (currentRmsDb * 0.72f + db * 0.28f) : db;
            recentPeakLin = Math.max(blockPeak, recentPeakLin * 0.996f);
            activeStreaming = true;

            lastBassRms = lastBassRms * 0.70f + bassRms * 0.30f;
            lastMidRms = lastMidRms * 0.70f + midRms * 0.30f;
            currentBassRatio = Math.max(0f, Math.min(1f, lastBassRms / Math.max(1e-4f, lastBassRms + lastMidRms)));
            float midDb = (float) (20.0 * Math.log10(Math.max(1e-5f, lastMidRms)));
            float vocalNorm = Math.max(0f, Math.min(1f, (midDb - (integratedRmsDb - 14f)) / 14f));
            vocalActivitySmooth = vocalActivitySmooth * 0.76f + vocalNorm * 0.24f;

            // 轻量级鼓点/低频起始检测 -> 实时 BPM 区间众数估计（AutoMix 开启期间始终更新，不再被频谱视图开关屏蔽）
            if (rmsEnabled) {
                processedFramesTotal += frameCount;
                bassEnvAvg = bassEnvAvg * 0.94f + bassRms * 0.06f;
                bassEnvPeak = Math.max(bassRms, bassEnvPeak * 0.992f);
                float flux = bassRms - prevBassEnv;
                prevBassEnv = bassRms;
                float minSpacingFrames = sampleRateHz * 0.31f; // max ~193 BPM
                float maxSpacingFrames = sampleRateHz * 0.92f; // min ~65 BPM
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
                                    recomputeBpmEstimate();
                                }
                            }
                        }
                    }
                    lastOnsetFrame = processedFramesTotal;
                    lastBeatWallMs = System.currentTimeMillis();
                    beatCounter++;
                    int phaseIdx = (int) (beatCounter % 4L);
                    beatPhaseEnergy[phaseIdx] = beatPhaseEnergy[phaseIdx] * 0.78f + bassRms * 0.22f;
                    if (beatCounter >= 8L) {
                        int bestPhase = 0;
                        float bestEnergy = beatPhaseEnergy[0];
                        for (int p = 1; p < 4; p++) {
                            if (beatPhaseEnergy[p] > bestEnergy) {
                                bestEnergy = beatPhaseEnergy[p];
                                bestPhase = p;
                            }
                        }
                        downbeatPhase = bestPhase;
                    }
                }
            }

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
        if (doHpf || doLpf || doDuck || doGain) {
            if (doHpf && (Math.abs(targetHpf - appliedHpfCutoffHz) >= 4f || appliedHpfCutoffHz == 0f)) {
                updateHpfCoeffs(targetHpf);
            } else if (!doHpf && appliedHpfCutoffHz > 0f) {
                clearHpfState();
            }
            if (doLpf && (Math.abs(targetLpf - appliedLpfCutoffHz) >= 120f || appliedLpfCutoffHz == 0f)) {
                updateLpfCoeffs(targetLpf);
            } else if (!doLpf && appliedLpfCutoffHz > 0f) {
                clearLpfState();
            }
            if (doDuck && (Math.abs(targetDuck - appliedMidDuckDb) >= 0.15f || appliedMidDuckDb == 0f)) {
                updateMidDuckCoeffs(targetDuck);
            } else if (!doDuck && appliedMidDuckDb < 0f) {
                clearMidDuckState();
            }
            out.order(ByteOrder.LITTLE_ENDIAN);
            final float b0 = hpfB0, b1 = hpfB1, b2 = hpfB2, a1 = hpfA1, a2 = hpfA2;
            final float lb0 = lpfB0, lb1 = lpfB1, lb2 = lpfB2, la1 = lpfA1, la2 = lpfA2;
            final float db0 = mdB0, db1 = mdB1, db2 = mdB2, da1 = mdA1, da2 = mdA2;
            final float gainSlewAlpha = 1f / Math.max(256f, sampleRateHz * 0.25f);
            float curSrcGain = appliedSourceGainLin;
            for (int f = 0; f < frameCount; f++) {
                if (Math.abs(targetSrcGain - curSrcGain) > 0.0005f) {
                    curSrcGain += (targetSrcGain - curSrcGain) * gainSlewAlpha;
                } else {
                    curSrcGain = targetSrcGain;
                }
                final float effGain = Math.min(2.51f, curSrcGain * targetExtraGain);
                int baseOff = startPos + f * frameBytes;
                for (int c = 0; c < channelCount; c++) {
                    float sig = slice.getShort(baseOff + c * 2);
                    if (doHpf) {
                        float y0 = b0 * sig + b1 * hpfX1[c] + b2 * hpfX2[c] - a1 * hpfY1[c] - a2 * hpfY2[c];
                        hpfX2[c] = hpfX1[c];
                        hpfX1[c] = sig;
                        hpfY2[c] = hpfY1[c];
                        hpfY1[c] = y0;
                        sig = y0;
                    }
                    if (doLpf) {
                        float ly0 = lb0 * sig + lb1 * lpfX1[c] + lb2 * lpfX2[c] - la1 * lpfY1[c] - la2 * lpfY2[c];
                        lpfX2[c] = lpfX1[c];
                        lpfX1[c] = sig;
                        lpfY2[c] = lpfY1[c];
                        lpfY1[c] = ly0;
                        sig = ly0;
                    }
                    if (doDuck) {
                        float dy0 = db0 * sig + db1 * mdX1[c] + db2 * mdX2[c] - da1 * mdY1[c] - da2 * mdY2[c];
                        mdX2[c] = mdX1[c];
                        mdX1[c] = sig;
                        mdY2[c] = mdY1[c];
                        mdY1[c] = dy0;
                        sig = dy0;
                    }
                    if (doGain) {
                        sig *= effGain;
                    }
                    // 轻量软限幅（仅在过渡滤波或前奏托举激活期介入，超过 0.92 满度温柔压缩防削波）
                    if (sig > 30146f) {
                        sig = 30146f + 2621f * (float) Math.tanh((sig - 30146f) / 2621f);
                    } else if (sig < -30146f) {
                        sig = -30146f + 2621f * (float) Math.tanh((sig + 30146f) / 2621f);
                    }
                    int iv = (int) sig;
                    if (iv > 32767) iv = 32767;
                    else if (iv < -32768) iv = -32768;
                    out.putShort((short) iv);
                }
            }
            appliedSourceGainLin = curSrcGain;
            inputBuffer.position(inputBuffer.limit());
            out.flip();
        } else {
            if (appliedHpfCutoffHz > 0f) {
                clearHpfState();
            }
            if (appliedLpfCutoffHz > 0f) {
                clearLpfState();
            }
            if (appliedMidDuckDb < 0f) {
                clearMidDuckState();
            }
            if (appliedLpfCutoffHz > 0f) {
                clearLpfState();
            }
            out.put(inputBuffer);
            out.flip();
        }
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
            // 32 频段高动态对比：静音低谷干脆回落，真实鼓点与人声峰值清晰弹出！
            float tilt = (float) Math.pow(2.0, b * (Math.log(MAX_FREQ / MIN_FREQ) / Math.log(2.0)) / BAND_COUNT * 0.46);
            float db = (float) (20.0 * Math.log10(Math.max(1e-7, raw * tilt)));
            float lin = Math.max(0f, Math.min(1f, (db + 54f) / 48f));
            float norm = (float) Math.pow(lin, 1.55);
            float prev = smoothedBands[b];
            // 减轻原生端过度平滑，把真瞬态细节交给前端 60/120Hz SuperFlux 与分频包络渲染
            float alpha = norm > prev ? 0.96f : 0.68f;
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
