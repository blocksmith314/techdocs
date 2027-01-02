// 交互演示：STFT 语谱图与窗长权衡
// 固定 fs=1600 Hz、时长 2 s、帧移 hop=32、N_fft=512、Hann 窗；只改变窗长 L。

import { fftRadix2 } from "./stft-dsp.js";

const VIRIDIS = [
  [0, [68, 1, 84]],
  [16, [72, 24, 106]],
  [32, [71, 45, 123]],
  [48, [66, 64, 134]],
  [64, [59, 82, 139]],
  [80, [51, 99, 141]],
  [96, [44, 114, 142]],
  [112, [38, 130, 142]],
  [128, [33, 145, 140]],
  [144, [31, 160, 136]],
  [160, [40, 174, 128]],
  [176, [63, 188, 115]],
  [192, [94, 201, 98]],
  [208, [132, 212, 75]],
  [224, [173, 220, 48]],
  [240, [216, 226, 25]],
  [255, [253, 231, 37]],
];

const PALETTES = {
  dark: {
    ramp: VIRIDIS,
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    title: "rgba(230, 237, 247, 0.92)",
    wave: "#4cc9f0",
    crosshair: "rgba(255, 255, 255, 0.75)",
    readoutBg: "rgba(8, 14, 27, 0.86)",
    readoutText: "#e6edf7",
  },
  light: {
    ramp: VIRIDIS,
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    title: "rgba(31, 41, 55, 0.9)",
    wave: "#0e7490",
    crosshair: "rgba(31, 41, 55, 0.65)",
    readoutBg: "rgba(255, 254, 250, 0.92)",
    readoutText: "#1f2937",
  },
};

const FS = 1600;
const DURATION = 2;
const N_SIG = FS * DURATION;
const HOP = 32;
const NFFT = 512;
const K_BINS = NFFT / 2 + 1;
const L_MIN = 32;
const L_MAX = 512;
const DEFAULT_L = 128;
const DEFAULT_SIGNAL = "chirp";
const DEFAULT_WIN = "hann";
const SIGNAL_NAMES = { chirp: "线性调频", switch: "双音切换" };
const WINDOW_NAMES = { rect: "矩形窗", hann: "Hann 窗", hamming: "Hamming 窗" };

function signalAt(kind, n) {
  const t = n / FS;
  if (kind === "chirp") {
    // 瞬时频率 100 + 300 t Hz，2 s 内从 100 Hz 升到 700 Hz
    return Math.cos(2 * Math.PI * (100 * t + 150 * t * t));
  }
  const f = t < 1 ? 150 : 600;
  return Math.cos(2 * Math.PI * f * t);
}

function windowFor(type, L) {
  const w = new Float64Array(L);
  for (let n = 0; n < L; n++) {
    const c = Math.cos((2 * Math.PI * n) / L);
    if (type === "rect") w[n] = 1;
    else if (type === "hann") w[n] = 0.5 - 0.5 * c;
    else w[n] = 0.54 - 0.46 * c;
  }
  return w;
}

function rampColor(stops, value) {
  const x = Math.max(0, Math.min(1, value)) * 255;
  let i = 0;
  while (i < stops.length - 2 && x > stops[i + 1][0]) i++;
  const [p0, c0] = stops[i];
  const [p1, c1] = stops[i + 1];
  const t = (x - p0) / (p1 - p0);
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * t),
    Math.round(c0[1] + (c1[1] - c0[1]) * t),
    Math.round(c0[2] + (c1[2] - c0[2]) * t),
  ];
}

function computeSpectrogram(kind, L, winType) {
  const w = windowFor(winType, L);
  let sumw = 0;
  for (let n = 0; n < L; n++) sumw += w[n];
  const M = Math.floor((N_SIG - L) / HOP) + 1;
  const grid = new Float32Array(M * K_BINS);
  const re = new Float64Array(NFFT);
  const im = new Float64Array(NFFT);
  for (let m = 0; m < M; m++) {
    re.fill(0);
    im.fill(0);
    const start = m * HOP;
    for (let n = 0; n < L; n++) re[n] = signalAt(kind, start + n) * w[n];
    fftRadix2(re, im);
    for (let k = 0; k < K_BINS; k++) {
      const scale = k === 0 || k === NFFT / 2 ? 1 : 2;
      const amp = (Math.hypot(re[k], im[k]) / sumw) * scale;
      const db = 20 * Math.log10(Math.max(amp, 1e-4));
      grid[m * K_BINS + k] = Math.max(-60, Math.min(0, db));
    }
  }
  return { M, K: K_BINS, L, grid };
}

function buildHeatmap(spec, ramp) {
  const { M, K, grid } = spec;
  const off = document.createElement("canvas");
  off.width = M;
  off.height = K;
  const octx = off.getContext("2d");
  const img = octx.createImageData(M, K);
  const data = img.data;
  for (let m = 0; m < M; m++) {
    for (let k = 0; k < K; k++) {
      const db = grid[m * K + k];
      const c = rampColor(ramp, (db + 60) / 60);
      // 频率轴向上增大：图像第 0 行对应高频
      const row = K - 1 - k;
      const i = (row * M + m) * 4;
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
      data[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return off;
}

export function initStftSpectrogramDemo(root) {
  const canvas = root.querySelector("#stft-spectrogram-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const lEl = root.querySelector("[data-ctrl='L']");
  const lOut = root.querySelector("[data-out='L']");
  const sigBtns = [...root.querySelectorAll(".stft-signal-toggle button[data-signal]")];
  const winBtns = [...root.querySelectorAll(".stft-spectrogram-win button[data-win]")];
  const resetBtn = root.querySelector(".stft-spectrogram-reset");
  const stL = root.querySelector("[data-stat='L']");
  const stTw = root.querySelector("[data-stat='tw']");
  const stDf = root.querySelector("[data-stat='df']");
  const stFrames = root.querySelector("[data-stat='frames']");

  let L = DEFAULT_L;
  let signalKind = DEFAULT_SIGNAL;
  let winType = DEFAULT_WIN;
  let geom = null;
  let spec = null;
  let heat = null;
  let hover = null;
  const cache = new Map();

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function specFor(kind, len, win) {
    const key = `${kind}|${len}|${win}`;
    if (!cache.has(key)) cache.set(key, computeSpectrogram(kind, len, win));
    return cache.get(key);
  }

  function updateAria() {
    const M = spec ? spec.M : 0;
    const tw = (L / FS) * 1000;
    const df = FS / L;
    canvas.setAttribute(
      "aria-label",
      `STFT 语谱图演示：当前信号为${SIGNAL_NAMES[signalKind]}，窗函数为${WINDOW_NAMES[winType]}，窗长 ${L} 样本，窗时长 ${tw.toFixed(0)} 毫秒，频率分辨率尺度 ${df.toFixed(1)} 赫兹，帧数 ${M}；固定采样率 1600 赫兹、时长 2 秒、帧移 32 样本、FFT 点数 512；横轴时间 0 到 2 秒，纵轴频率 0 到 800 赫兹，颜色从深紫到亮黄表示 -60 到 0 分贝`
    );
  }

  function updateStats() {
    const M = spec.M;
    const twMs = (L / FS) * 1000;
    const df = FS / L;
    const dfText = Number.isInteger(df) ? String(df) : df.toFixed(1);
    if (lOut) lOut.textContent = String(L);
    if (stL) stL.textContent = `${L} 样本`;
    if (stTw) stTw.textContent = `${twMs.toFixed(0)} ms`;
    if (stDf) stDf.textContent = `${dfText} Hz`;
    if (stFrames) stFrames.textContent = String(M);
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
    const left = compact ? 40 : 54;
    const right = w - (compact ? 14 : 20);
    const waveTop = 50;
    const waveBottom = waveTop + Math.round(h * 0.12);
    const specTop = waveBottom + 30;
    const specBottom = h - 38;
    geom = { w, h, compact, left, right, waveTop, waveBottom, specTop, specBottom };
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

  function draw() {
    if (!geom || !spec) return;
    const p = palette();
    const { w, h, compact, left, right, waveTop, waveBottom, specTop, specBottom } = geom;
    const plotW = right - left;
    const specH = specBottom - specTop;
    ctx.clearRect(0, 0, w, h);

    // 总标题
    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 9.5 : 11.5}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(
      compact
        ? `语谱图 · ${SIGNAL_NAMES[signalKind]} · ${WINDOW_NAMES[winType]}`
        : `语谱图：${SIGNAL_NAMES[signalKind]} · ${WINDOW_NAMES[winType]} · N_fft = 512 · 帧移 R = 32`,
      left,
      10
    );

    // 顶部时域波形
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const t of [0.5, 1, 1.5]) {
      const px = left + (t / DURATION) * plotW;
      ctx.beginPath();
      ctx.moveTo(px, waveTop);
      ctx.lineTo(px, waveBottom);
      ctx.stroke();
    }
    const yMid = (waveTop + waveBottom) / 2;
    ctx.beginPath();
    ctx.moveTo(left, yMid);
    ctx.lineTo(right, yMid);
    ctx.stroke();
    ctx.restore();
    drawAxes(left, waveTop, right, waveBottom, p);

    ctx.save();
    ctx.strokeStyle = p.wave;
    ctx.lineWidth = compact ? 1 : 1.25;
    ctx.beginPath();
    for (let i = 0; i <= Math.round(plotW); i++) {
      const n = Math.round((i / plotW) * (N_SIG - 1));
      const px = left + i;
      const py = yMid - signalAt(signalKind, n) * ((waveBottom - waveTop) * 0.42);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 9 : 10.5}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(
      signalKind === "chirp" ? "时域信号（100 → 700 Hz 线性调频）" : "时域信号（150 Hz → 600 Hz 双音切换）",
      left,
      waveTop - 5
    );

    // 语谱图热图
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(heat, left, specTop, plotW, specH);
    ctx.imageSmoothingEnabled = true;
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1;
    ctx.strokeRect(left + 0.5, specTop + 0.5, plotW - 1, specH - 1);
    ctx.restore();

    // 横轴时间刻度
    ctx.fillStyle = p.tick;
    ctx.font = `${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const t of [0, 0.5, 1, 1.5, 2]) {
      ctx.fillText(t === 2 ? "2 s" : String(t), left + (t / DURATION) * plotW, specBottom + 6);
    }
    // 纵轴频率刻度
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const f of [0, 200, 400, 600, 800]) {
      ctx.fillText(String(f), left - 6, specBottom - (f / (FS / 2)) * specH);
    }
    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("f（Hz）", left - 6, specTop - 7);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("t（s）", right, specBottom + (compact ? 20 : 22));

    // 悬停读数与十字线
    if (hover) {
      const { mx, my, m, k } = hover;
      const db = spec.grid[m * K_BINS + k];
      const time = ((m * HOP + L / 2) / FS).toFixed(2);
      const freq = ((k * FS) / NFFT).toFixed(0);
      const text = `t ≈ ${time} s, f ≈ ${freq} Hz, ${db.toFixed(1).replace("-", "−")} dB`;
      ctx.save();
      ctx.strokeStyle = p.crosshair;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(mx, specTop);
      ctx.lineTo(mx, specBottom);
      ctx.moveTo(left, my);
      ctx.lineTo(right, my);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = p.crosshair;
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.font = `600 ${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
      const tw = ctx.measureText(text).width;
      const padX = 6;
      const boxH = compact ? 18 : 20;
      const bx = Math.min(right - tw - padX * 2 - 4, left + 6);
      const by = specTop + 6;
      ctx.fillStyle = p.readoutBg;
      ctx.fillRect(bx, by, tw + padX * 2, boxH);
      ctx.fillStyle = p.readoutText;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(text, bx + padX, by + boxH / 2);
      ctx.restore();
    }
  }

  function updateWinButtons() {
    for (const btn of winBtns) {
      const on = btn.dataset.win === winType;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function refresh(compute) {
    if (compute) {
      spec = specFor(signalKind, L, winType);
      heat = buildHeatmap(spec, palette().ramp);
    }
    updateStats();
    updateAria();
    draw();
  }

  function setL(value) {
    const next = Math.round(Number(value) / 32) * 32;
    L = Math.max(L_MIN, Math.min(L_MAX, next));
    if (lEl) lEl.value = String(L);
    hover = null;
    refresh(true);
  }

  function setSignal(kind) {
    signalKind = kind === "switch" ? "switch" : "chirp";
    for (const btn of sigBtns) {
      const on = btn.dataset.signal === signalKind;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
    hover = null;
    refresh(true);
  }

  function setWin(type) {
    winType = ["rect", "hann", "hamming"].includes(type) ? type : DEFAULT_WIN;
    updateWinButtons();
    hover = null;
    refresh(true);
  }

  if (lEl) {
    lEl.addEventListener("input", () => setL(parseFloat(lEl.value)));
  }
  for (const btn of sigBtns) {
    btn.addEventListener("click", () => setSignal(btn.dataset.signal));
  }
  for (const btn of winBtns) {
    btn.addEventListener("click", () => setWin(btn.dataset.win));
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      signalKind = DEFAULT_SIGNAL;
      winType = DEFAULT_WIN;
      L = DEFAULT_L;
      if (lEl) lEl.value = String(L);
      for (const btn of sigBtns) {
        const on = btn.dataset.signal === signalKind;
        btn.classList.toggle("active", on);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
      }
      updateWinButtons();
      hover = null;
      refresh(true);
    });
  }

  canvas.addEventListener("pointermove", (ev) => {
    if (!geom || !spec) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const mx = ((ev.clientX - rect.left) * geom.w) / rect.width;
    const my = ((ev.clientY - rect.top) * geom.h) / rect.height;
    const { left, right, specTop, specBottom } = geom;
    if (mx < left || mx > right || my < specTop || my > specBottom) {
      if (hover) {
        hover = null;
        draw();
      }
      return;
    }
    const tSec = ((mx - left) / (right - left)) * DURATION;
    const freq = (1 - (my - specTop) / (specBottom - specTop)) * (FS / 2);
    const m = Math.max(0, Math.min(spec.M - 1, Math.round((tSec * FS - L / 2) / HOP)));
    const k = Math.max(0, Math.min(K_BINS - 1, Math.round(freq / (FS / NFFT))));
    hover = { mx, my, m, k };
    draw();
  });
  canvas.addEventListener("pointerleave", () => {
    if (hover) {
      hover = null;
      draw();
    }
  });

  spec = specFor(signalKind, L, winType);
  heat = buildHeatmap(spec, palette().ramp);
  updateStats();
  updateAria();
  updateWinButtons();
  window.addEventListener("theme-change", () => {
    heat = buildHeatmap(spec, palette().ramp);
    draw();
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => draw());
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._stftSpectrogramDemo = {
    L: () => L,
    signal: () => signalKind,
    win: () => winType,
    frames: () => spec.M,
    resolution: () => FS / L,
    setL: (v) => setL(v),
    setSignal: (k) => setSignal(k),
    setWin: (w) => setWin(w),
  };
}
