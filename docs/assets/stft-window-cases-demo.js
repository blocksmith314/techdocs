// 交互演示：三种窗函数各自的典型场景（每个演示都可在三种窗之间切换对比）

import { fftRadix2 } from "./stft-dsp.js";

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    spec: "#35d07f",
    guide: "rgba(139, 160, 192, 0.55)",
    band: "rgba(53, 208, 127, 0.10)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    spec: "#15803d",
    guide: "rgba(31, 41, 55, 0.38)",
    band: "rgba(21, 128, 61, 0.08)",
  },
};

const FS = 1024;
const L = 64;
const NFFT = 4096;
const K_BINS = NFFT / 2 + 1;
const WINDOW_NAMES = { rect: "矩形窗", hann: "Hann 窗", hamming: "Hamming 窗" };
const TYPE_IDS = ["rect", "hann", "hamming"];

const CASES = {
  rect: {
    defaultWin: "rect",
    title: "场景：250 Hz 与 280 Hz 两个等幅音",
    components: [
      { f: 250, a: 1 },
      { f: 280, a: 1 },
    ],
    guides: [250, 280],
    metricLabel: "双峰分辨",
    metric: "resolve",
  },
  hann: {
    defaultWin: "hann",
    title: "场景：250 Hz 强音 + 410 Hz 弱音（−50.5 dB）",
    components: [
      { f: 250, a: 1 },
      { f: 410, a: 0.003 },
    ],
    guides: [250, 410],
    weakDb: 20 * Math.log10(0.003),
    weakF: 410,
    metricLabel: "弱音可见性",
    metric: "visibility",
  },
  hamming: {
    defaultWin: "hamming",
    title: "场景：256 Hz 单频强音与邻道 296 Hz",
    components: [{ f: 256, a: 1 }],
    guides: [256, 296],
    band: [292, 300],
    metricLabel: "邻道泄漏（296 Hz）",
    metric: "leak",
    leakF: 296,
  },
};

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

// 窗函数的主瓣宽度与最高旁瓣（与 10.3.1 演示一致）
function windowMetrics(type) {
  const w = windowValues(type);
  let sumw = 0;
  for (let n = 0; n < L; n++) sumw += w[n];
  const N_PTS = 800;
  const NU_MAX = 8;
  const pts = [];
  for (let i = 0; i <= N_PTS; i++) {
    const nu = (-NU_MAX + (2 * NU_MAX * i) / N_PTS);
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
  let nullNu = null;
  for (let i = 1; i < pts.length - 1; i++) {
    if (pts[i].nu > 0.2 && pts[i].db <= pts[i - 1].db && pts[i].db < pts[i + 1].db) {
      nullNu = pts[i].nu;
      break;
    }
  }
  if (nullNu === null) nullNu = 1;
  let sidelobe = -Infinity;
  for (const pt of pts) {
    if (Math.abs(pt.nu) > nullNu + 0.1 && pt.db > sidelobe) sidelobe = pt.db;
  }
  return { width: 2 * nullNu, sidelobe };
}

function computeSpectrum(components, winType) {
  const w = windowValues(winType);
  let sumw = 0;
  for (let n = 0; n < L; n++) sumw += w[n];
  const re = new Float64Array(NFFT);
  const im = new Float64Array(NFFT);
  for (let n = 0; n < L; n++) {
    let x = 0;
    for (const c of components) x += c.a * Math.cos((2 * Math.PI * c.f * n) / FS);
    re[n] = x * w[n];
  }
  fftRadix2(re, im);
  const spec = new Float32Array(K_BINS);
  for (let k = 0; k < K_BINS; k++) {
    const scale = k === 0 || k === NFFT / 2 ? 1 : 2;
    const amp = (Math.hypot(re[k], im[k]) / sumw) * scale;
    spec[k] = 20 * Math.log10(Math.max(amp, 1e-5));
  }
  return spec;
}

function maxDbInRange(spec, f0, f1) {
  const df = FS / NFFT;
  const k0 = Math.max(0, Math.round(f0 / df));
  const k1 = Math.min(K_BINS - 1, Math.round(f1 / df));
  let v = -Infinity;
  for (let k = k0; k <= k1; k++) if (spec[k] > v) v = spec[k];
  return v;
}

function minDbInRange(spec, f0, f1) {
  const df = FS / NFFT;
  const k0 = Math.max(0, Math.round(f0 / df));
  const k1 = Math.min(K_BINS - 1, Math.round(f1 / df));
  let v = Infinity;
  for (let k = k0; k <= k1; k++) if (spec[k] < v) v = spec[k];
  return v;
}

function dbAt(spec, f) {
  const k = Math.max(0, Math.min(K_BINS - 1, Math.round(f / (FS / NFFT))));
  return spec[k];
}

export function initStftWindowCaseDemo(root) {
  const caseKey = root.dataset.case;
  const cfg = CASES[caseKey];
  if (!cfg) return;
  const canvas = root.querySelector("canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const winBtns = [...root.querySelectorAll(".stft-case-win button[data-win]")];
  const resetBtn = root.querySelector(".stft-case-reset");
  const stWin = root.querySelector("[data-stat='win']");
  const stL = root.querySelector("[data-stat='L']");
  const stLobe = root.querySelector("[data-stat='lobe']");
  const stSide = root.querySelector("[data-stat='sidelobe']");
  const stResult = root.querySelector("[data-stat='result']");

  let winType = cfg.defaultWin;
  let geom = null;
  let spec = null;
  let resultText = "";
  let metrics = windowMetrics(winType);
  const cache = new Map();

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function spectrumFor(components, type) {
    const key = `${type}|${components.map((c) => `${c.f}:${c.a}`).join(",")}`;
    if (!cache.has(key)) cache.set(key, computeSpectrum(components, type));
    return cache.get(key);
  }

  function recompute() {
    metrics = windowMetrics(winType);
    spec = spectrumFor(cfg.components, winType);
    if (cfg.metric === "resolve") {
      const f1 = cfg.components[0].f;
      const f2 = cfg.components[1].f;
      const p1 = maxDbInRange(spec, f1 - 5, f1 + 5);
      const p2 = maxDbInRange(spec, f2 - 5, f2 + 5);
      const valley = minDbInRange(spec, f1 + 6, f2 - 6);
      const contrast = Math.min(p1, p2) - valley;
      resultText = contrast >= 3 ? "能分辨" : "合并为一个峰";
    } else if (cfg.metric === "visibility") {
      const strongSpec = spectrumFor([cfg.components[0]], winType);
      const leak = maxDbInRange(strongSpec, cfg.weakF - 6, cfg.weakF + 6);
      resultText = leak < cfg.weakDb - 3 ? "可见" : "被淹没";
    } else {
      const leak = dbAt(spec, cfg.leakF);
      resultText = `${leak.toFixed(1).replace("-", "−")} dB`;
    }
    if (stWin) stWin.textContent = WINDOW_NAMES[winType];
    if (stL) stL.textContent = `${L} 样本`;
    if (stLobe) stLobe.textContent = `≈ ${metrics.width.toFixed(1)} bin`;
    if (stSide) stSide.textContent = `−${Math.abs(metrics.sidelobe).toFixed(1)} dB`;
    if (stResult) stResult.textContent = resultText;
    updateAria();
  }

  function updateAria() {
    canvas.setAttribute(
      "aria-label",
      `${cfg.title}，当前窗函数为${WINDOW_NAMES[winType]}；频谱横轴为频率 0 到 ${FS / 2} 赫兹，纵轴为相对幅度分贝值；当前主瓣宽度约 ${metrics.width.toFixed(1)} bin，最高旁瓣约 ${metrics.sidelobe.toFixed(1)} 分贝，${cfg.metricLabel}：${resultText}`
    );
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
    geom = {
      w,
      h,
      compact,
      left: compact ? 42 : 54,
      right: w - (compact ? 14 : 20),
      top: 56,
      bottom: h - 44,
    };
    draw();
  }

  function draw() {
    if (!geom || !spec) return;
    const p = palette();
    const { w, h, compact, left, right, top, bottom } = geom;
    const wPlot = right - left;
    const hPlot = bottom - top;
    const fMax = FS / 2;
    const yMin = -80;
    const yMax = 5;
    const xMap = (f) => left + (f / fMax) * wPlot;
    const yMap = (db) =>
      bottom - ((Math.max(yMin, Math.min(yMax, db)) - yMin) / (yMax - yMin)) * hPlot;

    ctx.clearRect(0, 0, w, h);

    // 两行标题
    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 9.5 : 11}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(cfg.title, left, 8);
    ctx.fillStyle = p.tick;
    ctx.font = `${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.fillText(`当前：${WINDOW_NAMES[winType]} · fs = ${FS} Hz · L = ${L}`, left, 23);

    // 高亮频带（Hamming 场景的邻道）
    if (cfg.band) {
      ctx.save();
      ctx.fillStyle = p.band;
      ctx.fillRect(
        xMap(cfg.band[0]),
        top,
        xMap(cfg.band[1]) - xMap(cfg.band[0]),
        hPlot
      );
      ctx.restore();
    }

    // 网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const f of [128, 256, 384]) {
      ctx.beginPath();
      ctx.moveTo(xMap(f), top);
      ctx.lineTo(xMap(f), bottom);
      ctx.stroke();
    }
    for (const db of [0, -20, -40, -60, -80]) {
      ctx.beginPath();
      ctx.moveTo(left, yMap(db));
      ctx.lineTo(right, yMap(db));
      ctx.stroke();
    }
    ctx.restore();

    // 坐标轴
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(left, bottom);
    ctx.lineTo(right, bottom);
    ctx.moveTo(left, top);
    ctx.lineTo(left, bottom);
    ctx.stroke();
    ctx.restore();

    // 频率参考虚线
    ctx.save();
    ctx.strokeStyle = p.guide;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const f of cfg.guides) {
      ctx.beginPath();
      ctx.moveTo(xMap(f), top);
      ctx.lineTo(xMap(f), bottom);
      ctx.stroke();
    }
    ctx.restore();

    // 弱音电平参考线
    if (cfg.weakDb !== undefined) {
      ctx.save();
      ctx.strokeStyle = p.tick;
      ctx.globalAlpha = 0.75;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(left, yMap(cfg.weakDb));
      ctx.lineTo(right, yMap(cfg.weakDb));
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = p.muted;
      ctx.font = `600 ${compact ? 8 : 9.5}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText("弱音电平 −50.5 dB", right - 3, yMap(cfg.weakDb) - 3);
    }

    // 频谱曲线
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top - 2, wPlot, hPlot + 4);
    ctx.clip();
    ctx.strokeStyle = p.spec;
    ctx.lineWidth = compact ? 1.35 : 1.8;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let k = 0; k < K_BINS; k++) {
      const px = xMap((k * FS) / NFFT);
      const py = yMap(spec[k]);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // 刻度
    ctx.fillStyle = p.tick;
    ctx.font = `${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const f of [0, 128, 256, 384, 512]) {
      ctx.fillText(String(f), xMap(f), bottom + 5);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const db of [0, -20, -40, -60, -80]) {
      ctx.fillText(db === 0 ? "0" : String(db).replace("-", "−"), left - 6, yMap(db));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = `600 ${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.fillText("频率（Hz）", left + wPlot / 2, bottom + (compact ? 19 : 20));
  }

  function setWin(type) {
    winType = TYPE_IDS.includes(type) ? type : cfg.defaultWin;
    for (const btn of winBtns) {
      const on = btn.dataset.win === winType;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
    recompute();
    draw();
  }

  for (const btn of winBtns) {
    btn.addEventListener("click", () => setWin(btn.dataset.win));
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => setWin(cfg.defaultWin));
  }

  recompute();
  for (const btn of winBtns) {
    const on = btn.dataset.win === winType;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }
  window.addEventListener("theme-change", draw);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => draw());
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._stftWindowCaseDemo = {
    case: caseKey,
    win: () => winType,
    set: (type) => setWin(type),
    metric: () => resultText,
    metrics: () => ({ width: metrics.width, sidelobe: metrics.sidelobe }),
  };
}
