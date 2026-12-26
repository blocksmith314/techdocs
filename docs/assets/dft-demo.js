// 交互演示：N 点 DFT 与频率栅格
// 固定 fs = 800 Hz，信号含 100 Hz 与 250 Hz 两个余弦；
// 拖动 N 观察时域采样、DFT 幅度谱与频率间隔 Δf = fs / N。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    time: "#4cc9f0",
    mag: "#ffb703",
    guide: "rgba(139, 160, 192, 0.32)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    time: "#0e7490",
    mag: "#b45309",
    guide: "rgba(31, 41, 55, 0.26)",
  },
};

const FS = 800;
const F1 = 100;
const F2 = 250;
const A1 = 1.0;
const A2 = 0.6;
const DEFAULT_N = 32;
const N_MIN = 16;
const N_MAX = 64;
const ALIGN_STEP = 16;

export function initDftDemo(root) {
  const canvas = root.querySelector("#dft-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const nEl = root.querySelector("[data-ctrl='N']");
  const alignEl = root.querySelector("[data-ctrl='align']");
  const nOut = root.querySelector("[data-out='N']");
  const stN = root.querySelector("[data-stat='N']");
  const stDf = root.querySelector("[data-stat='deltaf']");
  const stK1 = root.querySelector("[data-stat='k1']");
  const stK2 = root.querySelector("[data-stat='k2']");
  const resetBtn = root.querySelector(".dft-reset");

  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function aligned() {
    return !!(alignEl && alignEl.checked);
  }

  function snapToGrid(raw) {
    const clamped = Math.max(N_MIN, Math.min(N_MAX, raw));
    return N_MIN + Math.round((clamped - N_MIN) / ALIGN_STEP) * ALIGN_STEP;
  }

  function nValue() {
    const raw = nEl ? parseFloat(nEl.value) : DEFAULT_N;
    const clamped = Math.max(N_MIN, Math.min(N_MAX, Math.round(raw)));
    return aligned() ? snapToGrid(clamped) : clamped;
  }

  function applyAlignment() {
    const on = aligned();
    if (nEl) {
      nEl.step = on ? String(ALIGN_STEP) : "1";
      if (on) nEl.value = String(snapToGrid(nValue()));
    }
    if (nOut) nOut.textContent = String(nValue());
    updateStats();
    draw();
  }

  function compute() {
    const N = nValue();
    const x = new Array(N);
    for (let n = 0; n < N; n++) {
      x[n] = A1 * Math.cos((2 * Math.PI * F1 * n) / FS) + A2 * Math.cos((2 * Math.PI * F2 * n) / FS);
    }
    const mag = new Array(N);
    for (let k = 0; k < N; k++) {
      let re = 0;
      let im = 0;
      for (let n = 0; n < N; n++) {
        const a = (-2 * Math.PI * k * n) / N;
        re += x[n] * Math.cos(a);
        im += x[n] * Math.sin(a);
      }
      mag[k] = Math.hypot(re, im) / (N / 2);
    }
    const deltaf = FS / N;
    const k1 = Math.round((F1 * N) / FS);
    const k2 = Math.round((F2 * N) / FS);
    const f1grid = (k1 * FS) / N;
    const f2grid = (k2 * FS) / N;
    return { N, x, mag, deltaf, k1, k2, f1grid, f2grid };
  }

  function updateStats() {
    const { N, deltaf, k1, k2, f1grid, f2grid } = compute();
    if (nOut) nOut.textContent = String(N);
    if (stN) stN.textContent = String(N);
    if (stDf) stDf.textContent = `${deltaf.toFixed(1)} Hz`;
    if (stK1) stK1.textContent = `k=${k1}（${f1grid.toFixed(1)} Hz）`;
    if (stK2) stK2.textContent = `k=${k2}（${f2grid.toFixed(1)} Hz）`;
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
      bottom1: Math.round(h * 0.31),
      top2: Math.round(h * 0.31) + 48,
      bottom2: h - 38,
    };
    draw();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { N, x, mag, deltaf } = compute();
    const { w, h, left, right, top1, bottom1, top2, bottom2 } = geom;
    const plotW = right - left;

    ctx.clearRect(0, 0, w, h);

    // ── 上半部分：时域采样 ──
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("时域采样 x[n]（N 点）", left, top1 - 20);

    const mid1 = (top1 + bottom1) / 2;
    const half1 = (bottom1 - top1) / 2;
    const Y1 = 1.8;
    const ty1 = (v) => mid1 - (v / Y1) * half1;
    const tx1 = (idx) => (N === 1 ? left : left + (idx / (N - 1)) * plotW);

    // 网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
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

    // 样本杆状图
    ctx.save();
    ctx.strokeStyle = p.time;
    ctx.fillStyle = p.time;
    ctx.lineWidth = 1.3;
    for (let n = 0; n < N; n++) {
      const px = tx1(n);
      const py = ty1(x[n]);
      ctx.beginPath();
      ctx.moveTo(px, ty1(0));
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, N > 48 ? 1.6 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 上半部分刻度
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [1, 0, -1]) {
      ctx.fillText(String(v).replace("-", "−"), left - 7, ty1(v));
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("0", tx1(0), bottom1 + 5);
    ctx.fillText(String(N - 1), tx1(N - 1), bottom1 + 5);

    // ── 下半部分：DFT 幅度谱 ──
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`DFT 幅度谱 |X[k]|/(N/2)，频率间隔 Δf = ${deltaf.toFixed(1)} Hz`, left, top2 - 20);

    const Y2 = 1.2;
    const ty2 = (v) => bottom2 - (v / Y2) * (bottom2 - top2);
    const F_MAX = FS / 2;
    const tx2 = (f) => left + ((f + F_MAX) / (2 * F_MAX)) * plotW;

    // 网格与基线
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const f of [-400, -200, 200, 400]) {
      ctx.beginPath();
      ctx.moveTo(tx2(f), top2);
      ctx.lineTo(tx2(f), bottom2);
      ctx.stroke();
    }
    for (const v of [0.5, 1]) {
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
    ctx.moveTo(left, bottom2);
    ctx.lineTo(right, bottom2);
    ctx.moveTo(tx2(0), top2);
    ctx.lineTo(tx2(0), bottom2);
    ctx.stroke();
    ctx.restore();

    // 谱线
    ctx.save();
    ctx.strokeStyle = p.mag;
    ctx.fillStyle = p.mag;
    ctx.lineWidth = 1.4;
    for (let k = 0; k < N; k++) {
      const freq = k <= N / 2 ? (k * FS) / N : ((k - N) * FS) / N;
      const px = tx2(freq);
      const py = ty2(Math.min(mag[k], Y2));
      ctx.beginPath();
      ctx.moveTo(px, bottom2);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, N > 48 ? 1.5 : 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 下半部分刻度
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const f of [-400, -200, 0, 200, 400]) {
      ctx.fillText(String(f).replace("-", "−"), tx2(f), bottom2 + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [0, 0.5, 1]) {
      ctx.fillText(String(v), left - 7, ty2(v));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("f（Hz）", right - 2, bottom2 - 12);
  }

  if (nEl) {
    nEl.addEventListener("input", () => {
      if (aligned()) {
        const snapped = snapToGrid(nValue());
        if (Number(nEl.value) !== snapped) nEl.value = String(snapped);
      }
      if (nOut) nOut.textContent = String(nValue());
      updateStats();
      draw();
    });
  }
  if (alignEl) {
    alignEl.addEventListener("change", applyAlignment);
    alignEl.addEventListener("input", applyAlignment);
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (alignEl) alignEl.checked = false;
      if (nEl) {
        nEl.step = "1";
        nEl.value = String(DEFAULT_N);
      }
      if (nOut) nOut.textContent = String(nValue());
      updateStats();
      draw();
    });
  }
  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._dftDemo = {
    N: () => nValue(),
    deltaf: () => compute().deltaf,
    aligned,
    peaks: () => {
      const { mag, k1, k2 } = compute();
      return { k1, k2, m1: mag[k1], m2: mag[k2] };
    },
    setAlign: (on) => {
      if (alignEl) alignEl.checked = !!on;
      applyAlignment();
    },
    set: (v) => {
      if (nEl) {
        if (aligned()) {
          nEl.value = String(snapToGrid(v));
        } else {
          nEl.value = String(v);
        }
      }
      if (nOut) nOut.textContent = String(nValue());
      updateStats();
      draw();
    },
  };
}
