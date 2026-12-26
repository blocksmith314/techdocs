// 交互演示：常数序列 x[n] = 1 的 N 点 DFT
// 时域为 N 个高度为 1 的样本，幅度谱只在 k=0 处有高度 N 的谱线。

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

const DEFAULT_N = 8;
const N_MIN = 4;
const N_MAX = 32;

export function initDftConstantDemo(root) {
  const canvas = root.querySelector("#dft-constant-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const nEl = root.querySelector("[data-ctrl='N']");
  const nOut = root.querySelector("[data-out='N']");
  const stN = root.querySelector("[data-stat='N']");
  const stX0 = root.querySelector("[data-stat='x0']");
  const stRest = root.querySelector("[data-stat='rest']");
  const resetBtn = root.querySelector(".dft-constant-reset");

  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function nValue() {
    const raw = nEl ? parseFloat(nEl.value) : DEFAULT_N;
    return Math.max(N_MIN, Math.min(N_MAX, Math.round(raw)));
  }

  function updateStats() {
    const N = nValue();
    if (nOut) nOut.textContent = String(N);
    if (stN) stN.textContent = String(N);
    if (stX0) stX0.textContent = String(N);
    if (stRest) stRest.textContent = "0";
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
      bottom1: Math.round(h * 0.37),
      top2: Math.round(h * 0.37) + 46,
      bottom2: h - 34,
    };
    draw();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const N = nValue();
    const { w, h, left, right, top1, bottom1, top2, bottom2 } = geom;
    const plotW = right - left;

    ctx.clearRect(0, 0, w, h);

    // 上半部分：时域常数序列
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("时域：x[n] = 1（0 ≤ n < N）", left, top1 - 20);

    const Y1 = 1.3;
    const ty1 = (v) => bottom1 - (v / Y1) * (bottom1 - top1);
    const tx1 = (idx) => left + ((idx + 0.5) / N) * plotW;

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, ty1(1));
    ctx.lineTo(right, ty1(1));
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(left, bottom1);
    ctx.lineTo(right, bottom1);
    ctx.moveTo(left, top1);
    ctx.lineTo(left, bottom1);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = p.time;
    ctx.fillStyle = p.time;
    ctx.lineWidth = 1.8;
    for (let n = 0; n < N; n++) {
      const px = tx1(n);
      const py = ty1(1);
      ctx.beginPath();
      ctx.moveTo(px, bottom1);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, N > 24 ? 2.1 : 2.8, 0, Math.PI * 2);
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
    ctx.fillText("0", left - 7, bottom1);

    // 下半部分：DFT 幅度谱
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("DFT 幅度谱 |X[k]|（仅 k = 0 非零）", left, top2 - 20);

    const Y2 = 34;
    const ty2 = (v) => bottom2 - (v / Y2) * (bottom2 - top2);
    const tx2 = (k) => left + ((k + 0.5) / N) * plotW;

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const v of [16, 32]) {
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
      const val = k === 0 ? N : 0;
      if (k === 0) {
        ctx.strokeStyle = p.mag;
        ctx.fillStyle = p.mag;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(px, bottom2);
        ctx.lineTo(px, ty2(val));
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, ty2(val), 3.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.muted;
        ctx.beginPath();
        ctx.arc(px, ty2(0), 1.8, 0, Math.PI * 2);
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
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [0, 16, 32]) {
      ctx.fillText(String(v), left - 7, ty2(v));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("k", right - 2, bottom2 - 12);
  }

  if (nEl) nEl.addEventListener("input", () => { updateStats(); draw(); });
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (nEl) nEl.value = String(DEFAULT_N);
      updateStats();
      draw();
    });
  }
  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._dftConstantDemo = {
    N: () => nValue(),
    set: (v) => {
      if (nEl) nEl.value = String(v);
      updateStats();
      draw();
    },
  };
}
