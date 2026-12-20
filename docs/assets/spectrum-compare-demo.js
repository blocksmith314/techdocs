// 交互演示：对比 5.4 的归一化谱线高度 Tc_n 与 6.3 的冲激权重 2πc_n
// 两图共用纵轴；改变 T 时上图包络不变，下图冲激高度按 ω0=2π/T 缩放。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.5)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "rgba(232, 244, 255, 0.9)",
    topStem: "#ffb703",
    topEnv: "#35d07f",
    bottomStem: "#4cc9f0",
    bottomEnv: "rgba(76, 201, 240, 0.55)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    text: "rgba(31, 41, 55, 0.9)",
    topStem: "#b45309",
    topEnv: "#15803d",
    bottomStem: "#0e7490",
    bottomEnv: "rgba(14, 116, 144, 0.55)",
  },
};

export function initSpectrumCompareDemo(root) {
  const canvas = root.querySelector("#spectrum-compare-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const periodEl = root.querySelector("[data-ctrl='period']");
  const tauEl = root.querySelector("[data-ctrl='tau']");
  const periodOut = root.querySelector("[data-out='period']");
  const tauOut = root.querySelector("[data-out='tau']");
  const resetBtn = root.querySelector(".spectrum-compare-reset");
  const stPeriod = root.querySelector("[data-stat='period']");
  const stW0 = root.querySelector("[data-stat='w0']");
  const stTc1 = root.querySelector("[data-stat='tc1']");
  const stImp1 = root.querySelector("[data-stat='imp1']");

  const TAU = Math.PI * 2;
  const W_MAX = 25;
  const Y_MIN = -1.0;
  const Y_MAX = 3.5;
  const DEFAULTS = { period: 8, tau: 1 };
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function values() {
    const period = parseFloat(periodEl.value);
    const tau = parseFloat(tauEl.value);
    return { period, tau, w0: TAU / period };
  }

  function spectrum(w, tau) {
    if (Math.abs(w) < 1e-9) return tau;
    return (2 * Math.sin((w * tau) / 2)) / w;
  }

  function fmt(v) {
    return Math.abs(v) < 0.0005 ? "0.000" : v.toFixed(3);
  }

  function updateStats() {
    const { period, tau, w0 } = values();
    const tc1 = spectrum(w0, tau);
    const imp1 = w0 * tc1;
    if (periodOut) periodOut.textContent = period.toFixed(1);
    if (tauOut) tauOut.textContent = tau.toFixed(1);
    if (stPeriod) stPeriod.textContent = period.toFixed(1);
    if (stW0) stW0.textContent = fmt(w0);
    if (stTc1) stTc1.textContent = fmt(tc1);
    if (stImp1) stImp1.textContent = fmt(imp1);
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const padL = 44;
    const padR = 22;
    const padT = 26;
    const padB = 24;
    const innerH = h - padT - padB;
    const gap = 48;
    const panelH = (innerH - gap) / 2;
    geom = {
      w,
      h,
      x0: padL,
      x1: w - padR,
      panels: [
        { top: padT, height: panelH },
        { top: padT + panelH + gap, height: panelH },
      ],
    };
    draw();
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawPanel(p, panel, mode, tau, w0) {
    const { x0, x1 } = geom;
    const top = panel.top;
    const bottom = top + panel.height - 4;
    const wx = (w) => x0 + ((w + W_MAX) / (2 * W_MAX)) * (x1 - x0);
    const wy = (v) => bottom - ((v - Y_MIN) / (Y_MAX - Y_MIN)) * (bottom - top);
    const y0 = wy(0);

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(
      mode === "top" ? "上图：傅里叶级数谱线高度 Tc_n" : "下图：广义傅里叶变换冲激权重 2πc_n",
      x0,
      top - 18
    );

    // 网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let w = -20; w <= 20; w += 10) {
      line(wx(w), top, wx(w), bottom);
    }
    for (const v of [1, 2, 3]) {
      line(x0, wy(v), x1, wy(v));
    }
    ctx.restore();

    // 坐标轴
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(x0, y0, x1, y0);
    line(x0, top, x0, bottom);

    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let w = -20; w <= 20; w += 10) {
      const x = wx(w);
      line(x, y0 - 4, x, y0 + 4);
      ctx.fillText(String(w), x, y0 + 7);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [1, 2, 3]) {
      ctx.fillText(String(v), x0 - 7, wy(v));
    }
    ctx.fillText("0", x0 - 7, y0);
    ctx.fillStyle = p.muted;
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("ω", x1 - 2, y0 - 12);

    const nMin = Math.ceil(-W_MAX / w0);
    const nMax = Math.floor(W_MAX / w0);
    const N = 700;

    if (mode === "top") {
      // 包络 Pτ(ω)
      ctx.strokeStyle = p.topEnv;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const w = -W_MAX + (i / N) * 2 * W_MAX;
        const x = wx(w);
        const y = wy(spectrum(w, tau));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 谱线 Tc_n
      ctx.strokeStyle = p.topStem;
      ctx.fillStyle = p.topStem;
      ctx.lineWidth = 1.1;
      for (let n = nMin; n <= nMax; n++) {
        const w = n * w0;
        const x = wx(w);
        const y = wy(spectrum(w, tau));
        line(x, y0, x, y);
        ctx.beginPath();
        ctx.arc(x, y, 2.1, 0, TAU);
        ctx.fill();
      }
    } else {
      // 缩放后的包络 ω0 Pτ(ω)
      ctx.save();
      ctx.strokeStyle = p.bottomEnv;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const w = -W_MAX + (i / N) * 2 * W_MAX;
        const x = wx(w);
        const y = wy(w0 * spectrum(w, tau));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // 冲激权重 2πc_n = ω0 Tc_n
      ctx.strokeStyle = p.bottomStem;
      ctx.fillStyle = p.bottomStem;
      ctx.lineWidth = 1.2;
      for (let n = nMin; n <= nMax; n++) {
        const w = n * w0;
        const val = w0 * spectrum(w, tau);
        const x = wx(w);
        const y = wy(val);
        line(x, y0, x, y);
        const dir = val >= 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 2.6, y + dir * 4.5);
        ctx.lineTo(x + 2.6, y + dir * 4.5);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { period: _period, tau, w0 } = values();
    ctx.clearRect(0, 0, geom.w, geom.h);
    drawPanel(p, geom.panels[0], "top", tau, w0);
    drawPanel(p, geom.panels[1], "bottom", tau, w0);
  }

  periodEl.addEventListener("input", () => {
    updateStats();
    draw();
  });
  tauEl.addEventListener("input", () => {
    updateStats();
    draw();
  });

  function reset() {
    periodEl.value = String(DEFAULTS.period);
    tauEl.value = String(DEFAULTS.tau);
    updateStats();
    draw();
  }

  if (resetBtn) resetBtn.addEventListener("click", reset);

  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._spectrumCompareDemo = {
    period: () => values().period,
    tau: () => values().tau,
    w0: () => values().w0,
    tc1: () => spectrum(values().w0, values().tau),
    imp1: () => values().w0 * spectrum(values().w0, values().tau),
    reset,
    set: (period, tau) => {
      periodEl.value = String(period);
      tauEl.value = String(tau);
      updateStats();
      draw();
    },
  };
}
