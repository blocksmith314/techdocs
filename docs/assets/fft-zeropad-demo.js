// 交互演示：补零只加密频率栅格，不改变 DTFT 包络
// 原记录长度 N0=16、fs=16 Hz，x[n]=cos(2π·2n/16)；
// 补零到 N=P·N0 后做 N 点 DFT，与同一 DTFT 包络对比。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    envelope: "#4cc9f0",
    stem: "#ffb703",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    envelope: "#0e7490",
    stem: "#b45309",
  },
};

const N0 = 16;
const FS = 16;
const F0 = 2;
const DEFAULT_P = 4;
const P_MIN = 1;
const P_MAX = 8;

function signal(n) {
  return Math.cos((2 * Math.PI * F0 * n) / FS);
}

// 原序列的连续 DTFT 幅度（按 N0/2 归一化，峰值约为 1）
function dtftMagnitude(freq) {
  const omega = (2 * Math.PI * freq) / FS;
  let re = 0;
  let im = 0;
  for (let n = 0; n < N0; n++) {
    const v = signal(n);
    re += v * Math.cos(omega * n);
    im -= v * Math.sin(omega * n);
  }
  return Math.hypot(re, im) / (N0 / 2);
}

function fmtDelta(v) {
  return String(Math.round(v * 1000) / 1000);
}

export function initFftZeroPadDemo(root) {
  const canvas = root.querySelector("#fft-zeropad-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const pEl = root.querySelector("[data-ctrl='P']");
  const pOut = root.querySelector("[data-out='P']");
  const stN0 = root.querySelector("[data-stat='N0']");
  const stN = root.querySelector("[data-stat='N']");
  const stDf = root.querySelector("[data-stat='deltaf']");
  const stLobe = root.querySelector("[data-stat='lobe']");
  const resetBtn = root.querySelector(".fft-zeropad-reset");

  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function pValue() {
    const raw = pEl ? parseFloat(pEl.value) : DEFAULT_P;
    return Math.max(P_MIN, Math.min(P_MAX, Math.round(raw)));
  }

  function valuesFor(P) {
    const N = P * N0;
    return { P, N, deltaf: FS / N };
  }

  function updateStats() {
    const P = pValue();
    const { N, deltaf } = valuesFor(P);
    if (pOut) pOut.textContent = `${P}×`;
    if (stN0) stN0.textContent = String(N0);
    if (stN) stN.textContent = String(N);
    if (stDf) stDf.textContent = `${fmtDelta(deltaf)} Hz`;
    if (stLobe) stLobe.textContent = "2.0 Hz";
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
      top: 34,
      bottom: h - 42,
    };
    draw();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const P = pValue();
    const { N } = valuesFor(P);
    const { w, h, left, right, top, bottom } = geom;
    const plotW = right - left;
    const plotH = bottom - top;
    const F_MAX = FS / 2;
    const Y_MAX = 1.18;

    const tx = (f) => left + (f / F_MAX) * plotW;
    const ty = (v) => bottom - (v / Y_MAX) * plotH;

    ctx.clearRect(0, 0, w, h);

    // 标题
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("补零：DFT 谱线加密，DTFT 包络不变", left, 12);

    // 网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const f of [2, 4, 6]) {
      ctx.beginPath();
      ctx.moveTo(tx(f), top);
      ctx.lineTo(tx(f), bottom);
      ctx.stroke();
    }
    for (const v of [0.5, 1]) {
      ctx.beginPath();
      ctx.moveTo(left, ty(v));
      ctx.lineTo(right, ty(v));
      ctx.stroke();
    }
    ctx.restore();

    // 坐标轴
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(left, bottom);
    ctx.lineTo(right, bottom);
    ctx.moveTo(left, top);
    ctx.lineTo(left, bottom);
    ctx.stroke();
    ctx.restore();

    // 包络曲线（裁剪到绘图区）
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, plotW, plotH);
    ctx.clip();
    ctx.strokeStyle = p.envelope;
    ctx.lineWidth = 2.0;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    const samples = 420;
    for (let i = 0; i <= samples; i++) {
      const f = (F_MAX * i) / samples;
      const px = tx(f);
      const py = ty(dtftMagnitude(f));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // 补零后的 DFT 谱线（正频率 k=0..N/2）
    const half = N / 2;
    const dotR = half > 48 ? 1.5 : half > 24 ? 1.9 : 2.5;
    ctx.save();
    for (let k = 0; k <= half; k++) {
      const f = (k * FS) / N;
      const mag = dtftMagnitude(f);
      const px = tx(f);
      const py = ty(mag);
      if (mag > 0.004) {
        ctx.strokeStyle = p.stem;
        ctx.fillStyle = p.stem;
        ctx.lineWidth = half > 48 ? 1 : 1.4;
        ctx.beginPath();
        ctx.moveTo(px, bottom);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, dotR, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.muted;
        ctx.beginPath();
        ctx.arc(px, bottom, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 刻度
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const f of [0, 2, 4, 6, 8]) {
      ctx.fillText(String(f), tx(f), bottom + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [0, 0.5, 1]) {
      ctx.fillText(String(v), left - 7, ty(v));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillText("f（Hz）", right - 2, bottom + 24);
  }

  if (pEl) {
    pEl.addEventListener("input", () => {
      updateStats();
      draw();
    });
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (pEl) pEl.value = String(DEFAULT_P);
      updateStats();
      draw();
    });
  }
  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._fftZeroPadDemo = {
    values: () => valuesFor(pValue()),
    set: (vv) => {
      if (pEl) pEl.value = String(vv);
      updateStats();
      draw();
    },
  };
}
