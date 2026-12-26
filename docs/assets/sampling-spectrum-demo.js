// 交互演示：采样后频谱的周期延拓
// 用归一化频率 f/fm 展示基带频谱与中心位于 k*fs 的副本，
// 调整 fs/fm 观察副本是否重叠（混叠）。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    baseFill: "rgba(76, 201, 240, 0.28)",
    baseStroke: "#4cc9f0",
    copyFill: "rgba(255, 183, 3, 0.16)",
    copyStroke: "rgba(255, 183, 3, 0.75)",
    overlap: "rgba(255, 107, 107, 0.28)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    baseFill: "rgba(14, 116, 144, 0.22)",
    baseStroke: "#0e7490",
    copyFill: "rgba(180, 83, 9, 0.12)",
    copyStroke: "rgba(180, 83, 9, 0.75)",
    overlap: "rgba(220, 38, 38, 0.22)",
  },
};

const X_MIN = -5.5;
const X_MAX = 5.5;
const DEFAULT_RATIO = 3;

export function initSamplingSpectrumDemo(root) {
  const canvas = root.querySelector("#sampling-spectrum-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const ratioEl = root.querySelector("[data-ctrl='ratio']");
  const ratioOut = root.querySelector("[data-out='ratio']");
  const stRatio = root.querySelector("[data-stat='ratio']");
  const stNyquist = root.querySelector("[data-stat='nyquist']");
  const stState = root.querySelector("[data-stat='state']");
  const resetBtn = root.querySelector(".sampling-spectrum-reset");

  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function ratio() {
    return ratioEl ? parseFloat(ratioEl.value) : DEFAULT_RATIO;
  }

  function stateText(r) {
    if (Math.abs(r - 2) < 1e-9) return "临界";
    return r > 2 ? "未混叠" : "发生混叠";
  }

  function updateStats() {
    const r = ratio();
    if (ratioOut) ratioOut.textContent = r.toFixed(2);
    if (stRatio) stRatio.textContent = r.toFixed(2);
    if (stNyquist) stNyquist.textContent = "2.00";
    if (stState) stState.textContent = stateText(r);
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
      left: 44,
      right: w - 20,
      top: 34,
      bottom: h - 34,
    };
    draw();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const r = ratio();
    const { w, h, left, right, top, bottom } = geom;
    const tx = (v) => left + ((v - X_MIN) / (X_MAX - X_MIN)) * (right - left);
    const yMax = 1.15;
    const ty = (v) => bottom - (v / yMax) * (bottom - top);
    const heightPx = bottom - ty(1);

    ctx.clearRect(0, 0, w, h);

    // 标题
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("采样后的频谱：以 fs 为周期无限延拓（幅度归一化）", left, top - 20);

    // 网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let k = -5; k <= 5; k++) {
      const x = tx(k);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
    }
    for (const v of [0.5, 1]) {
      ctx.beginPath();
      ctx.moveTo(left, ty(v));
      ctx.lineTo(right, ty(v));
      ctx.stroke();
    }
    ctx.restore();

    // 裁剪到绘图区
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();

    // 各频谱副本
    for (let k = -8; k <= 8; k++) {
      if (k === 0) continue;
      const center = k * r;
      if (center + 1 < X_MIN || center - 1 > X_MAX) continue;
      const x1 = tx(center - 1);
      const x2 = tx(center + 1);
      ctx.fillStyle = p.copyFill;
      ctx.fillRect(x1, ty(1), x2 - x1, heightPx);
      ctx.save();
      ctx.strokeStyle = p.copyStroke;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(x1, ty(1), x2 - x1, heightPx);
      ctx.restore();
    }

    // 混叠区：基带与最近副本的重叠部分
    if (r < 2) {
      const half = 1;
      const overlap = Math.max(0, half - (r - half));
      if (overlap > 0) {
        ctx.fillStyle = p.overlap;
        ctx.fillRect(tx(r - 1), ty(1), tx(1) - tx(r - 1), heightPx);
        ctx.fillRect(tx(-1), ty(1), tx(1 - r) - tx(-1), heightPx);
      }
    }

    // 基带副本
    ctx.fillStyle = p.baseFill;
    ctx.fillRect(tx(-1), ty(1), tx(1) - tx(-1), heightPx);
    ctx.strokeStyle = p.baseStroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(tx(-1), ty(1), tx(1) - tx(-1), heightPx);
    ctx.restore();

    // 坐标轴
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(left, ty(0));
    ctx.lineTo(right, ty(0));
    ctx.moveTo(left, top);
    ctx.lineTo(left, bottom);
    ctx.stroke();
    ctx.restore();

    // 刻度
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const v of [-4, -2, 0, 2, 4]) {
      ctx.fillText(String(v).replace("-", "−"), tx(v), bottom + 7);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [0, 1]) {
      ctx.fillText(String(v), left - 7, ty(v));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("f / fm", right - 2, bottom - 12);
  }

  if (ratioEl) {
    ratioEl.addEventListener("input", () => {
      updateStats();
      draw();
    });
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (ratioEl) ratioEl.value = String(DEFAULT_RATIO);
      updateStats();
      draw();
    });
  }
  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._samplingSpectrumDemo = {
    ratio: () => ratio(),
    state: () => stateText(ratio()),
    set: (v) => {
      if (ratioEl) ratioEl.value = String(v);
      updateStats();
      draw();
    },
  };
}
