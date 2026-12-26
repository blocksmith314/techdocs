// 交互演示：单频余弦序列 x[n] = cos(2πmn/N) 的 N 点 DFT
// 时域为 m 个完整周期的余弦采样，幅度谱只在 k = m 与 k = N − m 两处有高度 N/2 的谱线。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    time: "#4cc9f0",
    mag: "#ffb703",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    time: "#0e7490",
    mag: "#b45309",
  },
};

const DEFAULT_N = 16;
const DEFAULT_M = 3;
const N_MIN = 8;
const N_MAX = 32;

export function initDftCosineDemo(root) {
  const canvas = root.querySelector("#dft-cosine-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const nEl = root.querySelector("[data-ctrl='N']");
  const mEl = root.querySelector("[data-ctrl='m']");
  const nOut = root.querySelector("[data-out='N']");
  const mOut = root.querySelector("[data-out='m']");
  const stN = root.querySelector("[data-stat='N']");
  const stM = root.querySelector("[data-stat='m']");
  const stPeaks = root.querySelector("[data-stat='peaks']");
  const stMag = root.querySelector("[data-stat='mag']");
  const resetBtn = root.querySelector(".dft-cosine-reset");

  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function nValue() {
    const raw = nEl ? parseFloat(nEl.value) : DEFAULT_N;
    return Math.max(N_MIN, Math.min(N_MAX, Math.round(raw)));
  }

  function maxM(N) {
    return Math.max(1, N / 2 - 1);
  }

  function syncMRange() {
    if (!mEl) return;
    const cap = maxM(nValue());
    mEl.max = String(cap);
    let m = parseFloat(mEl.value);
    if (!isFinite(m)) m = DEFAULT_M;
    m = Math.max(1, Math.min(cap, Math.round(m)));
    mEl.value = String(m);
  }

  function mValue() {
    const cap = maxM(nValue());
    const raw = mEl ? parseFloat(mEl.value) : DEFAULT_M;
    return Math.max(1, Math.min(cap, Math.round(raw)));
  }

  // 直接按定义计算 N 点 DFT，用于验证谱峰确实落在 k=m 与 k=N−m
  function dftMagnitudes(N, m) {
    const mags = new Array(N);
    for (let k = 0; k < N; k++) {
      let re = 0;
      let im = 0;
      for (let n = 0; n < N; n++) {
        const x = Math.cos((2 * Math.PI * m * n) / N);
        const ang = (-2 * Math.PI * k * n) / N;
        re += x * Math.cos(ang);
        im += x * Math.sin(ang);
      }
      mags[k] = Math.hypot(re, im);
    }
    return mags;
  }

  function updateStats() {
    const N = nValue();
    const m = mValue();
    if (nOut) nOut.textContent = String(N);
    if (mOut) mOut.textContent = String(m);
    if (stN) stN.textContent = String(N);
    if (stM) stM.textContent = String(m);
    if (stPeaks) stPeaks.textContent = m + ", " + (N - m);
    if (stMag) stMag.textContent = String(N / 2);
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
      bottom2: h - 42,
    };
    draw();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const N = nValue();
    const m = mValue();
    const { w, h, left, right, top1, bottom1, top2, bottom2 } = geom;
    const plotW = right - left;

    ctx.clearRect(0, 0, w, h);

    // 上半部分：时域单频余弦
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("时域：x[n] = cos(2πmn/N)", left, top1 - 20);

    const midY = (top1 + bottom1) / 2;
    const Y1 = 1.3;
    const yScale = (bottom1 - top1) / 2 / Y1;
    const ty1 = (v) => midY - v * yScale;
    const tx1 = (idx) => left + ((idx + 0.5) / N) * plotW;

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

    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(left, midY);
    ctx.lineTo(right, midY);
    ctx.moveTo(left, top1);
    ctx.lineTo(left, bottom1);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = p.time;
    ctx.fillStyle = p.time;
    ctx.lineWidth = 1.6;
    const dotR = N > 24 ? 2.0 : 2.6;
    for (let n = 0; n < N; n++) {
      const px = tx1(n);
      const val = Math.cos((2 * Math.PI * m * n) / N);
      const py = ty1(val);
      ctx.beginPath();
      ctx.moveTo(px, midY);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("0", tx1(0), bottom1 + 6);
    ctx.fillText(String(N - 1), tx1(N - 1), bottom1 + 6);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("1", left - 7, ty1(1));
    ctx.fillText("0", left - 7, midY);
    ctx.fillText("−1", left - 7, ty1(-1));

    // 下半部分：DFT 幅度谱
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("DFT 幅度谱 |X[k]|（谱峰在 k = m 与 k = N − m）", left, top2 - 20);

    const Y2 = 17.5;
    const ty2 = (v) => bottom2 - (v / Y2) * (bottom2 - top2);
    const tx2 = (k) => left + ((k + 0.5) / N) * plotW;
    const mags = dftMagnitudes(N, m);

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const v of [8, 16]) {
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
    ctx.moveTo(left, top2);
    ctx.lineTo(left, bottom2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    for (let k = 0; k < N; k++) {
      const px = tx2(k);
      const mag = mags[k];
      if (mag > 1e-6) {
        ctx.strokeStyle = p.mag;
        ctx.fillStyle = p.mag;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(px, bottom2);
        ctx.lineTo(px, ty2(mag));
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, ty2(mag), 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.muted;
        ctx.beginPath();
        ctx.arc(px, bottom2, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("0", tx2(0), bottom2 + 6);
    ctx.fillText(String(N - 1), tx2(N - 1), bottom2 + 6);
    ctx.fillStyle = p.mag;
    ctx.fillText("k = m", tx2(m), bottom2 + 19);
    ctx.fillText("k = N − m", tx2(N - m), bottom2 + 19);
    ctx.fillStyle = p.tick;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [0, 8, 16]) {
      ctx.fillText(String(v), left - 7, ty2(v));
    }
  }

  function handleNInput() {
    syncMRange();
    updateStats();
    draw();
  }

  if (nEl) nEl.addEventListener("input", handleNInput);
  if (mEl) mEl.addEventListener("input", () => { updateStats(); draw(); });
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (nEl) nEl.value = String(DEFAULT_N);
      if (mEl) mEl.value = String(DEFAULT_M);
      syncMRange();
      updateStats();
      draw();
    });
  }
  syncMRange();
  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._dftCosineDemo = {
    N: () => nValue(),
    m: () => mValue(),
    peaks: () => [mValue(), nValue() - mValue()],
    set: (N, m) => {
      if (nEl && N !== undefined) nEl.value = String(N);
      syncMRange();
      if (mEl && m !== undefined) mEl.value = String(m);
      syncMRange();
      updateStats();
      draw();
    },
  };
}
