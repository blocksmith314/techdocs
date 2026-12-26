// 交互演示：采样模型
// 连续信号 x(t) = e^{-0.35t} cos(2πt) 与均匀采样 x[n] = x(nTs)；
// 拖动采样周期 Ts，观察加权冲激串与离散序列如何变化。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    continuous: "#4cc9f0",
    sampled: "#ffb703",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    continuous: "#0e7490",
    sampled: "#b45309",
  },
};

const T_MAX = 2;
const DEFAULT_TS = 0.25;
const TS_MIN = 0.1;
const TS_MAX = 0.5;

function signal(t) {
  return Math.exp(-0.35 * t) * Math.cos(2 * Math.PI * t);
}

export function initSamplingModelDemo(root) {
  const canvas = root.querySelector("#sampling-model-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const tsEl = root.querySelector("[data-ctrl='Ts']");
  const tsOut = root.querySelector("[data-out='Ts']");
  const stTs = root.querySelector("[data-stat='Ts']");
  const stFs = root.querySelector("[data-stat='fs']");
  const stWs = root.querySelector("[data-stat='ws']");
  const stN = root.querySelector("[data-stat='N']");
  const resetBtn = root.querySelector(".sampling-model-reset");

  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function tsValue() {
    const raw = tsEl ? parseFloat(tsEl.value) : DEFAULT_TS;
    return Math.max(TS_MIN, Math.min(TS_MAX, raw));
  }

  function sampleInfo() {
    const Ts = tsValue();
    const fs = 1 / Ts;
    const count = Math.floor(T_MAX / Ts + 1e-9) + 1;
    const samples = [];
    for (let n = 0; n < count; n++) {
      const t = n * Ts;
      if (t > T_MAX + 1e-9) break;
      samples.push({ n, t, v: signal(t) });
    }
    return { Ts, fs, ws: 2 * Math.PI * fs, samples };
  }

  function updateStats() {
    const { Ts, fs, ws, samples } = sampleInfo();
    if (tsOut) tsOut.textContent = `${Ts.toFixed(2)} s`;
    if (stTs) stTs.textContent = `${Ts.toFixed(2)} s`;
    if (stFs) stFs.textContent = `${fs.toFixed(2)} Hz`;
    if (stWs) stWs.textContent = `${ws.toFixed(2)} rad/s`;
    if (stN) stN.textContent = String(samples.length);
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
    geom = {
      w,
      h,
      left: 46,
      right: w - 20,
      top1: 32,
      bottom1: Math.round(h * 0.52),
      top2: Math.round(h * 0.52) + 60,
      bottom2: h - 34,
    };
    draw();
  }

  function arrowHead(px, py, dirY, color) {
    const size = 5;
    const angle = dirY >= 0 ? -Math.PI / 2 : Math.PI / 2;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - size * Math.cos(angle - 0.5), py - size * Math.sin(angle - 0.5));
    ctx.lineTo(px - size * Math.cos(angle + 0.5), py - size * Math.sin(angle + 0.5));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { Ts, samples } = sampleInfo();
    const { w, h, left, right, top1, bottom1, top2, bottom2 } = geom;
    const Y_MAX = 1.15;

    ctx.clearRect(0, 0, w, h);

    // ── 上图：连续信号与加权冲激串 ──
    const mid1 = (top1 + bottom1) / 2;
    const half1 = (bottom1 - top1) / 2;
    const tx1 = (t) => left + (t / T_MAX) * (right - left);
    const ty1 = (v) => mid1 - (v / Y_MAX) * half1;

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("连续信号 x(t) 与加权冲激串 xs(t)", left, top1 - 20);

    // 网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const t of [0.5, 1, 1.5]) {
      ctx.beginPath();
      ctx.moveTo(tx1(t), top1);
      ctx.lineTo(tx1(t), bottom1);
      ctx.stroke();
    }
    for (const v of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(left, ty1(v));
      ctx.lineTo(right, ty1(v));
      ctx.stroke();
    }
    ctx.restore();

    // 轴
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(left, ty1(0));
    ctx.lineTo(right, ty1(0));
    ctx.moveTo(left, top1);
    ctx.lineTo(left, bottom1);
    ctx.stroke();
    ctx.restore();

    // 连续曲线
    ctx.save();
    ctx.strokeStyle = p.continuous;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    const N = 320;
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * T_MAX;
      const px = tx1(t);
      const py = ty1(signal(t));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // 加权冲激（箭头）
    ctx.save();
    ctx.strokeStyle = p.sampled;
    ctx.lineWidth = 1.7;
    for (const s of samples) {
      const px = tx1(s.t);
      const py = ty1(s.v);
      ctx.beginPath();
      ctx.moveTo(px, ty1(0));
      ctx.lineTo(px, py);
      ctx.stroke();
      if (Math.abs(s.v) > 0.02) arrowHead(px, py, s.v, p.sampled);
      else {
        ctx.fillStyle = p.sampled;
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 上图刻度
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const t of [0, 0.5, 1, 1.5, 2]) {
      ctx.fillText(String(t), tx1(t), bottom1 + 7);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [1, 0, -1]) {
      ctx.fillText(String(v).replace("-", "−"), left - 7, ty1(v));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("t（秒）", right - 2, bottom1 - 12);

    // ── 下图：离散序列 x[n] ──
    const mid2 = (top2 + bottom2) / 2;
    const half2 = (bottom2 - top2) / 2;
    const count = samples.length;
    const tx2 = (idx) => (count <= 1 ? left : left + (idx / (count - 1)) * (right - left));
    const ty2 = (v) => mid2 - (v / Y_MAX) * half2;

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("离散序列 x[n] = x(nTs)", left, top2 - 20);

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const v of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(left, ty2(v));
      ctx.lineTo(right, ty2(v));
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(left, ty2(0));
    ctx.lineTo(right, ty2(0));
    ctx.moveTo(left, top2);
    ctx.lineTo(left, bottom2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = p.sampled;
    ctx.fillStyle = p.sampled;
    ctx.lineWidth = 1.5;
    for (const s of samples) {
      const px = tx2(s.n);
      const py = ty2(s.v);
      ctx.beginPath();
      ctx.moveTo(px, ty2(0));
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("0", tx2(0), bottom2 + 6);
    if (count > 1) ctx.fillText(String(count - 1), tx2(count - 1), bottom2 + 6);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [1, 0, -1]) {
      ctx.fillText(String(v).replace("-", "−"), left - 7, ty2(v));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("n", right - 2, bottom2 - 12);
  }

  if (tsEl) {
    tsEl.addEventListener("input", () => {
      updateStats();
      draw();
    });
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (tsEl) tsEl.value = String(DEFAULT_TS);
      updateStats();
      draw();
    });
  }
  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._samplingModelDemo = {
    Ts: () => sampleInfo().Ts,
    fs: () => sampleInfo().fs,
    count: () => sampleInfo().samples.length,
    set: (v) => {
      if (tsEl) tsEl.value = String(v);
      updateStats();
      draw();
    },
  };
}
