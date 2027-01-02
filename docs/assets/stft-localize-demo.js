// 交互演示：全局 FFT 与滑动窗口局部 FFT 的对比
// 信号 fs=1000 Hz、时长 1 s：前 0.5 s 为 150 Hz 余弦，后 0.5 s 为 350 Hz 余弦。

import { fftRadix2 } from "./stft-dsp.js";

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    title: "rgba(230, 237, 247, 0.92)",
    signal: "#4cc9f0",
    global: "#ffb703",
    local: "#35d07f",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    title: "rgba(31, 41, 55, 0.9)",
    signal: "#0e7490",
    global: "#b45309",
    local: "#15803d",
  },
};

const FS = 1000;
const N_SIG = 1000;
const L = 128;
const NFFT = 1024;
const DEFAULT_POS_MS = 300;
const POS_MIN_MS = (L / FS) * 1000 / 2; // 64 ms
const POS_MAX_MS = 1000 - POS_MIN_MS; // 936 ms
const F_SHOW = FS / 2;
const TONE1 = 150;
const TONE2 = 350;

function signalAt(n) {
  const f = n < 500 ? TONE1 : TONE2;
  return Math.cos((2 * Math.PI * f * n) / FS);
}

function hannWindow(L) {
  const w = new Float64Array(L);
  for (let n = 0; n < L; n++) w[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / L);
  return w;
}

function normalizedSpectrum(re, im, sumw) {
  fftRadix2(re, im);
  const half = NFFT / 2;
  const mag = new Float64Array(half + 1);
  for (let k = 0; k <= half; k++) {
    const scale = k === 0 || k === half ? 1 : 2;
    mag[k] = (Math.hypot(re[k], im[k]) / sumw) * scale;
  }
  return mag;
}

export function initStftLocalizeDemo(root) {
  const canvas = root.querySelector("#stft-localize-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const posEl = root.querySelector("[data-ctrl='pos']");
  const posOut = root.querySelector("[data-out='pos']");
  const stL = root.querySelector("[data-stat='L']");
  const stRange = root.querySelector("[data-stat='range']");
  const stGlobal = root.querySelector("[data-stat='global']");
  const stLocal = root.querySelector("[data-stat='local']");
  const resetBtn = root.querySelector(".stft-localize-reset");

  const win = hannWindow(L);
  const sumw = win.reduce((a, b) => a + b, 0);
  const freqs = new Float64Array(NFFT / 2 + 1);
  for (let k = 0; k <= NFFT / 2; k++) freqs[k] = (k * FS) / NFFT;

  // 全局频谱（固定不变）
  const gRe = new Float64Array(NFFT);
  const gIm = new Float64Array(NFFT);
  for (let n = 0; n < N_SIG; n++) gRe[n] = signalAt(n);
  const globalMag = normalizedSpectrum(gRe, gIm, N_SIG);

  // 找前两个局部极大值峰
  function topPeaks(mag, count) {
    const peaks = [];
    for (let k = 1; k < mag.length - 1; k++) {
      if (mag[k] > mag[k - 1] && mag[k] >= mag[k + 1] && mag[k] > 0.08) {
        peaks.push({ k, v: mag[k] });
      }
    }
    peaks.sort((a, b) => b.v - a.v);
    const picked = [];
    for (const p of peaks) {
      if (picked.every((q) => Math.abs(q.k - p.k) > 12)) picked.push(p);
      if (picked.length >= count) break;
    }
    return picked.map((p) => Math.round(freqs[p.k]));
  }

  const globalPeaks = topPeaks(globalMag, 2).sort((a, b) => a - b);

  let posMs = DEFAULT_POS_MS;
  let geom = null;
  let localMag = new Float64Array(NFFT / 2 + 1);
  let localPeakHz = 0;
  let frameStart = 0;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function computeLocal() {
    const centerSample = (posMs / 1000) * FS;
    frameStart = Math.round(centerSample - L / 2);
    frameStart = Math.max(0, Math.min(N_SIG - L, frameStart));
    const re = new Float64Array(NFFT);
    const im = new Float64Array(NFFT);
    for (let n = 0; n < L; n++) re[n] = signalAt(frameStart + n) * win[n];
    localMag = normalizedSpectrum(re, im, sumw);
    let bestK = 1;
    for (let k = 1; k <= NFFT / 2; k++) {
      if (localMag[k] > localMag[bestK]) bestK = k;
    }
    localPeakHz = Math.round(freqs[bestK]);
  }

  function updateStats() {
    if (posOut) posOut.textContent = `${(posMs / 1000).toFixed(2)} s`;
    if (stL) stL.textContent = `${L} 样本`;
    if (stRange) {
      const a = Math.round((frameStart / FS) * 1000);
      const b = Math.round(((frameStart + L) / FS) * 1000);
      stRange.textContent = `${a}–${b} ms`;
    }
    if (stGlobal) stGlobal.textContent = `${globalPeaks[0]} / ${globalPeaks[1]} Hz`;
    if (stLocal) stLocal.textContent = `${localPeakHz} Hz`;
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const compact = w < 500;
    const left = compact ? 42 : 54;
    const right = w - (compact ? 14 : 20);
    const p1 = { top: 50, bottom: 50 + Math.round(h * 0.21) };
    const p2 = { top: p1.bottom + 40, bottom: p1.bottom + 40 + Math.round(h * 0.22) };
    const p3 = { top: p2.bottom + 40, bottom: h - 28 };
    geom = { w, h, compact, left, right, p1, p2, p3 };
    draw();
  }

  function drawAxes(x0, y0, x1, y1, p) {
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x0, y1);
    ctx.lineTo(x1, y1);
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0, y1);
    ctx.stroke();
    ctx.restore();
  }

  function drawFreqPanel(yTop, mag, color, panelTitle, yBottom, showXLabel) {
    const { compact, left, right } = geom;
    const p = palette();
    const x0 = left;
    const x1 = right;
    const wPlot = x1 - x0;
    const hPlot = yBottom - yTop;
    const kMax = Math.floor((F_SHOW / FS) * NFFT);
    const mapX = (k) => x0 + (k / kMax) * wPlot;
    const mapY = (v) => yBottom - Math.min(1.05, Math.max(0, v)) / 1.05 * hPlot;

    // 网格与坐标轴
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let f = 100; f < F_SHOW; f += 100) {
      const px = x0 + (f / F_SHOW) * wPlot;
      ctx.beginPath();
      ctx.moveTo(px, yTop);
      ctx.lineTo(px, yBottom);
      ctx.stroke();
    }
    for (const v of [0.5, 1]) {
      const py = mapY(v);
      ctx.beginPath();
      ctx.moveTo(x0, py);
      ctx.lineTo(x1, py);
      ctx.stroke();
    }
    ctx.restore();
    drawAxes(x0, yTop, x1, yBottom, p);

    // 频谱曲线
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, yTop - 2, wPlot, hPlot + 4);
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = compact ? 1.5 : 1.8;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let k = 0; k <= kMax; k++) {
      const px = mapX(k);
      const py = mapY(mag[k]);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // 面板标题
    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 10 : 11.5}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(panelTitle, x0, yTop - 6);

    // 刻度
    ctx.fillStyle = p.tick;
    ctx.font = `${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let f = 0; f <= F_SHOW; f += 100) {
      ctx.fillText(String(f), x0 + (f / F_SHOW) * wPlot, yBottom + 5);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [0, 0.5, 1]) {
      ctx.fillText(String(v), x0 - 6, mapY(v));
    }
    if (showXLabel) {
      ctx.fillStyle = p.muted;
      ctx.textAlign = "right";
      ctx.font = `600 ${compact ? 9.5 : 11}px ui-monospace, Menlo, monospace`;
      ctx.fillText("频率（Hz）", x1, yBottom - 12);
    }
    return { mapX, mapY };
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h, compact, left, right, p1, p2, p3 } = geom;
    ctx.clearRect(0, 0, w, h);

    // 标题
    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 10 : 11.5}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("滑动窗口：全局 FFT 不变，局部 FFT 随窗口移动", left, 10);

    // 顶部：时域波形 + 窗口
    const wPlot = right - left;
    const timeToX = (sample) => left + (sample / (N_SIG - 1)) * wPlot;
    const yMid = (p1.top + p1.bottom) / 2;
    const ampY = (p1.bottom - p1.top) * 0.42;

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const s of [0, 250, 500, 750, 999]) {
      const px = timeToX(s);
      ctx.beginPath();
      ctx.moveTo(px, p1.top);
      ctx.lineTo(px, p1.bottom);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(left, yMid);
    ctx.lineTo(right, yMid);
    ctx.stroke();
    ctx.restore();
    drawAxes(left, p1.top, right, p1.bottom, p);

    // 窗口高亮区域（覆盖在波形下面）
    const startSample = Math.round((posMs / 1000) * FS - L / 2);
    const clampedStart = Math.max(0, Math.min(N_SIG - L, startSample));
    const ax = timeToX(clampedStart);
    const bx = timeToX(clampedStart + L - 1);
    ctx.save();
    ctx.fillStyle = p.local;
    ctx.globalAlpha = 0.12;
    ctx.fillRect(ax, p1.top, bx - ax, p1.bottom - p1.top);
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = p.local;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(ax, p1.top);
    ctx.lineTo(ax, p1.bottom);
    ctx.moveTo(bx, p1.top);
    ctx.lineTo(bx, p1.bottom);
    ctx.stroke();
    ctx.restore();

    // 信号波形
    ctx.save();
    ctx.strokeStyle = p.signal;
    ctx.lineWidth = compact ? 1.1 : 1.4;
    ctx.beginPath();
    for (let i = 0; i <= wPlot; i++) {
      const n = Math.round((i / wPlot) * (N_SIG - 1));
      const px = left + i;
      const py = yMid - signalAt(n) * ampY;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // 顶部面板标题与刻度
    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 10 : 11.5}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText("时域信号（fs = 1000 Hz，窗口 = 128 点 Hann 窗）", left, p1.top - 6);
    ctx.fillStyle = p.tick;
    ctx.font = `${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      ctx.fillText(`${t} s`, timeToX(t * (N_SIG - 1)), p1.bottom + 5);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("+1", left - 6, yMid - ampY);
    ctx.fillText("0", left - 6, yMid);
    ctx.fillText("−1", left - 6, yMid + ampY);

    // 中间：全局 FFT
    drawFreqPanel(p2.top, globalMag, p.global, "全局 FFT（整个 1 s 信号）", p2.bottom, false);

    // 底部：局部 FFT
    const { mapX, mapY } = drawFreqPanel(p3.top, localMag, p.local, "当前窗口内 FFT（局部频谱）", p3.bottom, true);

    // 局部主峰标注
    let bestK = 1;
    for (let k = 1; k <= NFFT / 2; k++) {
      if (localMag[k] > localMag[bestK]) bestK = k;
    }
    const pxPeak = mapX(bestK);
    const pyPeak = mapY(localMag[bestK]);
    ctx.save();
    ctx.fillStyle = p.local;
    ctx.beginPath();
    ctx.arc(pxPeak, pyPeak, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `600 ${compact ? 9.5 : 11}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = pxPeak > right - 55 ? "right" : "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(`${localPeakHz} Hz`, pxPeak + (pxPeak > right - 55 ? -6 : 6), Math.max(p3.top + 12, pyPeak - 4));
    ctx.restore();
  }

  function setPos(ms) {
    posMs = Math.max(POS_MIN_MS, Math.min(POS_MAX_MS, Math.round(Number(ms))));
    if (posEl) posEl.value = String(posMs);
    computeLocal();
    updateStats();
    draw();
  }

  // 初始化一次
  computeLocal();

  if (posEl) {
    posEl.min = String(POS_MIN_MS);
    posEl.max = String(POS_MAX_MS);
    posEl.value = String(DEFAULT_POS_MS);
    posEl.addEventListener("input", () => setPos(parseFloat(posEl.value)));
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => setPos(DEFAULT_POS_MS));
  }
  updateStats();
  window.addEventListener("theme-change", draw);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => draw());
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._stftLocalizeDemo = {
    pos: () => posMs,
    localPeak: () => localPeakHz,
    globalPeaks: () => globalPeaks.slice(),
    set: (ms) => setPos(ms),
  };
}
