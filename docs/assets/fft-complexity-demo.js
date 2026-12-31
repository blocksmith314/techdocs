// 交互演示：直接 DFT 与基 2 FFT 的复数乘法次数对比
// 横轴为指数 m（N = 2^m），纵轴为对数刻度。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    direct: "#ffb703",
    fast: "#4cc9f0",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    direct: "#b45309",
    fast: "#0e7490",
  },
};

const M_MIN = 3;
const M_MAX = 32;
const DEFAULT_M = 10;
const SCI_THRESHOLD = 1e12;
const SUP_DIGITS = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];

function superscript(n) {
  return String(n)
    .split("")
    .map((d) => SUP_DIGITS[Number(d)])
    .join("");
}

function fmtSci(v) {
  const [mant, exp] = v.toExponential(2).split("e");
  return `${mant}×10${superscript(Number(exp))}`;
}

function fmtInt(v) {
  if (v >= SCI_THRESHOLD) return fmtSci(v);
  return Math.round(v).toLocaleString("en-US");
}

function fmtRatio(v) {
  if (v >= 1e10) return fmtSci(v);
  return v.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

export function initFftComplexityDemo(root) {
  const canvas = root.querySelector("#fft-complexity-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const mEl = root.querySelector("[data-ctrl='m']");
  const mOut = root.querySelector("[data-out='m']");
  const stN = root.querySelector("[data-stat='N']");
  const stDirect = root.querySelector("[data-stat='direct']");
  const stFft = root.querySelector("[data-stat='fft']");
  const stRatio = root.querySelector("[data-stat='ratio']");
  const resetBtn = root.querySelector(".fft-complexity-reset");

  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function mValue() {
    const raw = mEl ? parseFloat(mEl.value) : DEFAULT_M;
    return Math.max(M_MIN, Math.min(M_MAX, Math.round(raw)));
  }

  function valuesFor(m) {
    const N = Math.pow(2, m);
    const direct = N * N;
    const fft = (N / 2) * m;
    return { m, N, direct, fft, ratio: direct / fft };
  }

  function updateStats() {
    const m = mValue();
    const { N, direct, fft, ratio } = valuesFor(m);
    if (mOut) mOut.textContent = String(m);
    if (stN) stN.textContent = fmtInt(N);
    if (stDirect) stDirect.textContent = fmtInt(direct);
    if (stFft) stFft.textContent = fmtInt(fft);
    if (stRatio) stRatio.textContent = fmtRatio(ratio);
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
      left: 66,
      right: w - 20,
      top: 34,
      bottom: h - 48,
    };
    draw();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const m = mValue();
    const { w, h, left, right, top, bottom } = geom;
    const plotW = right - left;
    const plotH = bottom - top;
    const Y_MIN = 0;
    const Y_MAX = 20;
    const xStep = 4;
    const yTicks = [0, 5, 10, 15, 20];

    const tx = (mm) => left + ((mm - M_MIN) / (M_MAX - M_MIN)) * plotW;
    const ty = (logv) => bottom - ((logv - Y_MIN) / (Y_MAX - Y_MIN)) * plotH;

    ctx.clearRect(0, 0, w, h);

    // 标题
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("复数乘法次数：直接 DFT 与基 2 FFT（对数纵轴）", left, 12);

    // 网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let mm = Math.ceil(M_MIN / xStep) * xStep; mm <= M_MAX; mm += xStep) {
      ctx.beginPath();
      ctx.moveTo(tx(mm), top);
      ctx.lineTo(tx(mm), bottom);
      ctx.stroke();
    }
    for (const lv of yTicks) {
      if (lv === Y_MIN) continue;
      ctx.beginPath();
      ctx.moveTo(left, ty(lv));
      ctx.lineTo(right, ty(lv));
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

    // 当前 m 的参考线
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(tx(m), top);
    ctx.lineTo(tx(m), bottom);
    ctx.stroke();
    ctx.restore();

    // 两条曲线
    const series = [
      { key: "direct", color: p.direct, fn: (mm) => Math.log10(valuesFor(mm).direct) },
      { key: "fast", color: p.fast, fn: (mm) => Math.log10(valuesFor(mm).fft) },
    ];
    for (const s of series) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(left - 8, top - 8, plotW + 16, plotH + 16);
      ctx.clip();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let mm = M_MIN; mm <= M_MAX; mm++) {
        const px = tx(mm);
        const py = ty(s.fn(mm));
        if (mm === M_MIN) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.fillStyle = s.color;
      const dotR = Math.max(1.2, Math.min(2.1, (plotW / (M_MAX - M_MIN)) * 0.28));
      for (let mm = M_MIN; mm <= M_MAX; mm++) {
        const cur = mm === m;
        ctx.beginPath();
        ctx.arc(tx(mm), ty(s.fn(mm)), cur ? 4.2 : dotR, 0, Math.PI * 2);
        ctx.fill();
        if (cur) {
          ctx.strokeStyle = p.axis;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(tx(mm), ty(s.fn(mm)), 6.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = s.color;
        }
      }
      ctx.restore();
    }

    // 刻度
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let mm = Math.ceil(M_MIN / xStep) * xStep; mm <= M_MAX; mm += xStep) {
      ctx.fillText(String(mm), tx(mm), bottom + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const lv of yTicks) {
      ctx.fillText("10" + superscript(lv), left - 7, ty(lv));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillText("指数 m（N = 2^m）", right - 2, bottom - 15);
  }

  if (mEl) {
    mEl.addEventListener("input", () => {
      updateStats();
      draw();
    });
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (mEl) mEl.value = String(DEFAULT_M);
      updateStats();
      draw();
    });
  }
  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._fftComplexityDemo = {
    m: () => mValue(),
    values: () => valuesFor(mValue()),
    set: (mm) => {
      if (mEl) mEl.value = String(mm);
      updateStats();
      draw();
    },
  };
}
