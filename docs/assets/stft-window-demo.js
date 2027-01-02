// 交互演示：窗函数时域形状、归一化幅度响应（dB）与实际测试信号频谱

import { fftRadix2 } from "./stft-dsp.js";

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    title: "rgba(230, 237, 247, 0.92)",
    win: "#4cc9f0",
    resp: "#ffb703",
    test: "#35d07f",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    title: "rgba(31, 41, 55, 0.9)",
    win: "#0e7490",
    resp: "#b45309",
    test: "#15803d",
  },
};

const L = 64;
const FS = 1024;
const DEFAULT_TYPE = "hann";
const TYPE_NAMES = { rect: "矩形窗", hann: "Hann 窗", hamming: "Hamming 窗" };

// 实际测试信号：强音 250 Hz（幅度 1）+ 弱音 350 Hz（幅度 0.03，约 -30.5 dB）
const STRONG_F = 250;
const WEAK_F = 350;
const WEAK_AMP = 0.03;
const WEAK_DB = 20 * Math.log10(WEAK_AMP);
const TEST_NFFT = 2048;

function windowValues(type) {
  const w = new Float64Array(L);
  for (let n = 0; n < L; n++) {
    const c = Math.cos((2 * Math.PI * n) / L);
    if (type === "rect") w[n] = 1;
    else if (type === "hann") w[n] = 0.5 - 0.5 * c;
    else w[n] = 0.54 - 0.46 * c;
  }
  return w;
}

function testSignal(n) {
  return (
    Math.cos((2 * Math.PI * STRONG_F * n) / FS) +
    WEAK_AMP * Math.cos((2 * Math.PI * WEAK_F * n) / FS)
  );
}

function computeResponse(type) {
  const w = windowValues(type);
  let sumw = 0;
  for (let n = 0; n < L; n++) sumw += w[n];

  const N_PTS = 1600;
  const NU_MAX = 8;
  const pts = [];
  for (let i = 0; i <= N_PTS; i++) {
    const nu = -NU_MAX + (2 * NU_MAX * i) / N_PTS;
    let re = 0;
    let im = 0;
    for (let n = 0; n < L; n++) {
      const a = (2 * Math.PI * nu * n) / L;
      re += w[n] * Math.cos(a);
      im -= w[n] * Math.sin(a);
    }
    const mag = Math.hypot(re, im) / sumw;
    pts.push({ nu, db: 20 * Math.log10(Math.max(mag, 1e-6)) });
  }

  // 主瓣零到零宽度：从峰值向右找第一个局部极小值
  let nullNu = null;
  for (let i = 1; i < pts.length - 1; i++) {
    if (pts[i].nu > 0.2 && pts[i].db <= pts[i - 1].db && pts[i].db < pts[i + 1].db) {
      nullNu = pts[i].nu;
      break;
    }
  }
  if (nullNu === null) nullNu = 1;
  let maxSide = -Infinity;
  for (const pt of pts) {
    if (Math.abs(pt.nu) > nullNu + 0.08 && pt.db > maxSide) maxSide = pt.db;
  }

  // 实际测试信号的加窗频谱（dB）
  const re = new Float64Array(TEST_NFFT);
  const im = new Float64Array(TEST_NFFT);
  for (let n = 0; n < L; n++) re[n] = testSignal(n) * w[n];
  fftRadix2(re, im);
  const K = TEST_NFFT / 2 + 1;
  const spec = new Float32Array(K);
  for (let k = 0; k < K; k++) {
    const scale = k === 0 || k === TEST_NFFT / 2 ? 1 : 2;
    const amp = (Math.hypot(re[k], im[k]) / sumw) * scale;
    spec[k] = Math.max(-80, Math.min(0, 20 * Math.log10(Math.max(amp, 1e-5))));
  }

  return { w, sumw, pts, nullNu, width: 2 * nullNu, sidelobe: maxSide, spec };
}

export function initStftWindowDemo(root) {
  const canvas = root.querySelector("#stft-window-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const winBtns = [...root.querySelectorAll(".stft-win-toggle button[data-win]")];
  const resetBtn = root.querySelector(".stft-window-reset");
  const stWin = root.querySelector("[data-stat='win']");
  const stL = root.querySelector("[data-stat='L']");
  const stLobe = root.querySelector("[data-stat='lobe']");
  const stSidelobe = root.querySelector("[data-stat='sidelobe']");

  let currentType = DEFAULT_TYPE;
  let geom = null;
  const cache = {};

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function responseFor(type) {
    if (!cache[type]) cache[type] = computeResponse(type);
    return cache[type];
  }

  function updateStats() {
    const r = responseFor(currentType);
    if (stWin) stWin.textContent = TYPE_NAMES[currentType];
    if (stL) stL.textContent = `${L} 样本`;
    if (stLobe) stLobe.textContent = `≈ ${r.width.toFixed(1)} bin`;
    if (stSidelobe) {
      const v = r.sidelobe.toFixed(1).replace("-", "−");
      stSidelobe.textContent = `${v} dB`;
    }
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
    const left = compact ? 44 : 58;
    const right = w - (compact ? 14 : 20);
    const p1 = { top: 52, bottom: 52 + Math.round(h * 0.15) };
    const p2 = { top: p1.bottom + 42, bottom: p1.bottom + 42 + Math.round(h * 0.22) };
    const p3 = { top: p2.bottom + 58, bottom: h - 42 };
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

  function draw() {
    if (!geom) return;
    const p = palette();
    const r = responseFor(currentType);
    const { w, h, compact, left, right, p1, p2, p3 } = geom;
    const wPlot = right - left;
    ctx.clearRect(0, 0, w, h);

    // 总标题
    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 10 : 11.5}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`窗函数：${TYPE_NAMES[currentType]}（L = ${L}）`, left, 10);

    // 上：时域窗形
    const yMap = (v) => p1.bottom - v * (p1.bottom - p1.top);
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const v of [0.5, 1]) {
      ctx.beginPath();
      ctx.moveTo(left, yMap(v));
      ctx.lineTo(right, yMap(v));
      ctx.stroke();
    }
    for (const n of [0, L / 2, L - 1]) {
      const px = left + (n / (L - 1)) * wPlot;
      ctx.beginPath();
      ctx.moveTo(px, p1.top);
      ctx.lineTo(px, p1.bottom);
      ctx.stroke();
    }
    ctx.restore();
    drawAxes(left, p1.top, right, p1.bottom, p);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left, p1.bottom);
    for (let n = 0; n < L; n++) {
      const px = left + (n / (L - 1)) * wPlot;
      ctx.lineTo(px, yMap(r.w[n]));
    }
    ctx.lineTo(right, p1.bottom);
    ctx.closePath();
    ctx.fillStyle = p.win;
    ctx.globalAlpha = 0.13;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = p.win;
    ctx.lineWidth = compact ? 1.6 : 2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let n = 0; n < L; n++) {
      const px = left + (n / (L - 1)) * wPlot;
      const py = yMap(r.w[n]);
      if (n === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 10 : 11.5}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText("时域窗函数 w[n]", left, p1.top - 6);
    ctx.fillStyle = p.tick;
    ctx.font = `${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const n of [0, L / 2, L - 1]) {
      ctx.fillText(String(n), left + (n / (L - 1)) * wPlot, p1.bottom + 5);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [0, 0.5, 1]) {
      ctx.fillText(String(v), left - 6, yMap(v));
    }

    // 中：归一化幅度响应（dB）
    const nuMax = 8;
    const dbMin = -80;
    const xMap = (nu) => left + ((nu + nuMax) / (2 * nuMax)) * wPlot;
    const dbMap = (db) =>
      p2.bottom - ((Math.max(dbMin, Math.min(0, db)) - dbMin) / (0 - dbMin)) * (p2.bottom - p2.top);

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let nu = -6; nu <= 6; nu += 2) {
      ctx.beginPath();
      ctx.moveTo(xMap(nu), p2.top);
      ctx.lineTo(xMap(nu), p2.bottom);
      ctx.stroke();
    }
    for (const db of [0, -20, -40, -60, -80]) {
      ctx.beginPath();
      ctx.moveTo(left, dbMap(db));
      ctx.lineTo(right, dbMap(db));
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.fillStyle = p.resp;
    ctx.globalAlpha = 0.09;
    ctx.fillRect(xMap(-r.nullNu), p2.top, xMap(r.nullNu) - xMap(-r.nullNu), p2.bottom - p2.top);
    ctx.restore();
    drawAxes(left, p2.top, right, p2.bottom, p);

    ctx.save();
    ctx.beginPath();
    ctx.rect(left, p2.top - 2, wPlot, p2.bottom - p2.top + 4);
    ctx.clip();
    ctx.strokeStyle = p.resp;
    ctx.lineWidth = compact ? 1.5 : 1.9;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < r.pts.length; i++) {
      const pt = r.pts[i];
      const px = xMap(pt.nu);
      const py = dbMap(pt.db);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 10 : 11.5}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText("归一化幅度响应（dB）", left, p2.top - 6);
    ctx.fillStyle = p.tick;
    ctx.font = `${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const nu of [-8, -4, 0, 4, 8]) {
      ctx.fillText(String(nu).replace("-", "−"), xMap(nu), p2.bottom + 5);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const db of [0, -20, -40, -60, -80]) {
      ctx.fillText(db === 0 ? "0" : String(db).replace("-", "−"), left - 6, dbMap(db));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = `600 ${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.fillText("归一化频率（bin，1 bin = fs/L）", left + wPlot / 2, p2.bottom + (compact ? 19 : 20));

    // 下：实际测试信号频谱（dB）
    const fMax = FS / 2;
    const x3 = (f) => left + (f / fMax) * wPlot;
    const y3 = (db) =>
      p3.bottom - ((Math.max(dbMin, Math.min(0, db)) - dbMin) / (0 - dbMin)) * (p3.bottom - p3.top);
    const K = r.spec.length;

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const f of [128, 256, 384]) {
      ctx.beginPath();
      ctx.moveTo(x3(f), p3.top);
      ctx.lineTo(x3(f), p3.bottom);
      ctx.stroke();
    }
    for (const db of [0, -20, -40, -60, -80]) {
      ctx.beginPath();
      ctx.moveTo(left, y3(db));
      ctx.lineTo(right, y3(db));
      ctx.stroke();
    }
    ctx.restore();
    drawAxes(left, p3.top, right, p3.bottom, p);

    // 强音与弱音位置参考虚线 + 弱音电平
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const f of [STRONG_F, WEAK_F]) {
      ctx.beginPath();
      ctx.moveTo(x3(f), p3.top);
      ctx.lineTo(x3(f), p3.bottom);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = p.tick;
    ctx.globalAlpha = 0.7;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(left, y3(WEAK_DB));
    ctx.lineTo(right, y3(WEAK_DB));
    ctx.stroke();
    ctx.restore();

    // 实际频谱曲线
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, p3.top - 2, wPlot, p3.bottom - p3.top + 4);
    ctx.clip();
    ctx.strokeStyle = p.test;
    ctx.lineWidth = compact ? 1.25 : 1.6;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let k = 0; k < K; k++) {
      const f = (k * FS) / TEST_NFFT;
      const px = x3(f);
      const py = y3(r.spec[k]);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // 下标题与刻度
    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 9.5 : 11.5}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(
      compact
        ? "实际信号频谱（250 Hz 强音 + 350 Hz 弱音）"
        : "实际测试信号频谱（dB）：250 Hz 强音 + 350 Hz 弱音（幅度 0.03）",
      left,
      p3.top - 6
    );
    ctx.fillStyle = p.tick;
    ctx.font = `${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const f of [0, 128, 256, 384, 512]) {
      ctx.fillText(String(f), x3(f), p3.bottom + 5);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const db of [0, -20, -40, -60, -80]) {
      ctx.fillText(db === 0 ? "0" : String(db).replace("-", "−"), left - 6, y3(db));
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.font = `600 ${compact ? 8 : 9.5}px ui-monospace, Menlo, monospace`;
    ctx.fillText("弱音电平 −30.5 dB", right - 3, y3(WEAK_DB) - 3);
    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = `600 ${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.fillText("频率（Hz）", left + wPlot / 2, p3.bottom + (compact ? 19 : 20));
  }

  function setType(type) {
    currentType = ["rect", "hann", "hamming"].includes(type) ? type : DEFAULT_TYPE;
    for (const btn of winBtns) {
      const on = btn.dataset.win === currentType;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
    updateStats();
    draw();
  }

  for (const btn of winBtns) {
    btn.addEventListener("click", () => setType(btn.dataset.win));
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => setType(DEFAULT_TYPE));
  }

  updateStats();
  window.addEventListener("theme-change", draw);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => draw());
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._stftWindowDemo = {
    type: () => currentType,
    set: (type) => setType(type),
    metrics: () => {
      const r = responseFor(currentType);
      return { width: r.width, sidelobe: r.sidelobe };
    },
  };
}
