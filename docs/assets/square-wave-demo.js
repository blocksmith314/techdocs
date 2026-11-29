// 交互演示：方波的部分和与幅度谱
// 拖动 N 叠加奇次谐波，观察波形逼近与 Gibbs 过冲。

const TAU = Math.PI * 2;
const MAX_N = 31;
const GIBBS_PEAK = 1.1789797444721672;

const PALETTES = {
  dark: {
    grid: "rgba(139, 160, 192, 0.10)",
    axis: "rgba(139, 160, 192, 0.4)",
    text: "rgba(232, 244, 255, 0.82)",
    muted: "rgba(139, 160, 192, 0.9)",
    square: "#8b9bb4",
    partial: "#4cc9f0",
    harmonic: "rgba(255, 183, 3, 0.30)",
    harmonicLabel: "#ffb703",
    peak: "#ff6b6b",
    bar: "#4cc9f0",
    barOff: "rgba(139, 160, 192, 0.22)",
  },
  light: {
    grid: "rgba(31, 41, 55, 0.09)",
    axis: "rgba(31, 41, 55, 0.35)",
    text: "rgba(31, 41, 55, 0.82)",
    muted: "rgba(107, 114, 128, 0.95)",
    square: "#6b7280",
    partial: "#0e7490",
    harmonic: "rgba(180, 83, 9, 0.28)",
    harmonicLabel: "#b45309",
    peak: "#b91c1c",
    bar: "#0e7490",
    barOff: "rgba(107, 114, 128, 0.22)",
  },
};

export function initSquareDemo(root) {
  const canvas = root.querySelector("#square-canvas");
  const specCanvas = root.querySelector("#square-spectrum");
  if (!canvas || !specCanvas) return;
  const ctx = canvas.getContext("2d");
  const sctx = specCanvas.getContext("2d");

  const nEl = root.querySelector("[data-ctrl='N']");
  const nOut = root.querySelector("[data-out='N']");
  const harmonicsEl = root.querySelector("[data-ctrl='showHarmonics']");
  const peakEl = root.querySelector("[data-ctrl='showPeak']");
  const resetBtn = root.querySelector(".square-reset");

  const stTerms = root.querySelector("[data-stat='terms']");
  const stMaxn = root.querySelector("[data-stat='maxn']");
  const stPeak = root.querySelector("[data-stat='peak']");
  const stOver = root.querySelector("[data-stat='overshoot']");

  let N = clampN(Number(nEl && nEl.value) || 7);

  function clampN(v) {
    const n = Math.round((v - 1) / 2) * 2 + 1;
    return Math.min(MAX_N, Math.max(1, n));
  }

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function square(t) {
    return t % TAU < Math.PI ? 1 : -1;
  }

  function coeff(n) {
    return n % 2 ? 4 / (n * Math.PI) : 0;
  }

  function partial(t, nMax) {
    let s = 0;
    for (let n = 1; n <= nMax; n += 2) s += coeff(n) * Math.sin(n * t);
    return s;
  }

  function analyze(nMax) {
    const M = 8000;
    let peak = -Infinity;
    let peakAt = 0;
    for (let i = 0; i <= M; i++) {
      const t = (i / M) * TAU;
      const v = partial(t, nMax);
      if (v > peak) {
        peak = v;
        peakAt = t;
      }
    }
    return { peak, peakAt, terms: (nMax + 1) / 2 };
  }

  function fit(c, context) {
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (!w || !h) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function drawWave(w, h) {
    const p = palette();
    const d = analyze(N);
    const pad = { l: 56, r: 20, t: 38, b: 30 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const yMax = 1.45;
    const X = (t) => pad.l + (t / TAU) * pw;
    const Y = (v) => pad.t + ph / 2 - (v / yMax) * (ph / 2);
    const y0 = Y(0);

    ctx.clearRect(0, 0, w, h);

    // 网格与刻度
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.grid;
    for (const v of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(pad.l, Y(v));
      ctx.lineTo(pad.l + pw, Y(v));
      ctx.stroke();
    }
    const xTicks = [
      [0, "0"], [Math.PI / 2, "π/2"], [Math.PI, "π"],
      [(3 * Math.PI) / 2, "3π/2"], [TAU, "2π"],
    ];
    for (const [tv] of xTicks) {
      ctx.beginPath();
      ctx.moveTo(X(tv), pad.t);
      ctx.lineTo(X(tv), pad.t + ph);
      ctx.stroke();
    }

    ctx.font = "10.5px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    for (const [tv, lab] of xTicks) ctx.fillText(lab, X(tv), pad.t + ph + 17);
    ctx.textAlign = "right";
    for (const v of [-1, 0, 1]) ctx.fillText(String(v), pad.l - 8, Y(v) + 3.5);

    // 各次谐波（可选）
    if (harmonicsEl && harmonicsEl.checked) {
      ctx.strokeStyle = p.harmonic;
      ctx.lineWidth = 1;
      for (let n = 1; n <= N; n += 2) {
        ctx.beginPath();
        for (let i = 0; i <= 1200; i++) {
          const t = (i / 1200) * TAU;
          const y = Y(coeff(n) * Math.sin(n * t));
          if (i === 0) ctx.moveTo(X(t), y);
          else ctx.lineTo(X(t), y);
        }
        ctx.stroke();
      }
    }

    // 方波（虚线）
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = p.square;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(1));
    ctx.lineTo(X(Math.PI), Y(1));
    ctx.lineTo(X(Math.PI), Y(-1));
    ctx.lineTo(X(TAU), Y(-1));
    ctx.stroke();
    ctx.setLineDash([]);

    // 零线
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, y0);
    ctx.lineTo(pad.l + pw, y0);
    ctx.stroke();

    // 部分和 S_N
    ctx.strokeStyle = p.partial;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i <= 1600; i++) {
      const t = (i / 1600) * TAU;
      const y = Y(partial(t, N));
      if (i === 0) ctx.moveTo(X(t), y);
      else ctx.lineTo(X(t), y);
    }
    ctx.stroke();

    // 峰值标记
    if (!peakEl || peakEl.checked) {
      const px = X(d.peakAt);
      const py = Y(d.peak);
      ctx.strokeStyle = p.peak;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.l, py);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = p.peak;
      ctx.beginPath();
      ctx.arc(px, py, 3.4, 0, TAU);
      ctx.fill();

      ctx.font = "600 11px ui-monospace, Menlo, monospace";
      ctx.textAlign = px > pad.l + pw * 0.65 ? "right" : "left";
      ctx.fillText(`峰值 ${d.peak.toFixed(3)}`, px + (ctx.textAlign === "right" ? -8 : 8), py - 9);
    }

    // 图例与 Gibbs 极限
    ctx.font = "600 11.5px ui-monospace, Menlo, monospace";
    ctx.textAlign = "left";
    let lx = pad.l;
    ctx.fillStyle = p.square;
    ctx.fillText("方波", lx, 19);
    lx += ctx.measureText("方波").width + 20;
    ctx.fillStyle = p.partial;
    ctx.fillText("S_N(t)", lx, 19);
    lx += ctx.measureText("S_N(t)").width + 20;
    const showHarm = harmonicsEl && harmonicsEl.checked;
    if (showHarm) {
      ctx.fillStyle = p.harmonicLabel;
      ctx.fillText("各次谐波", lx, 19);
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.fillText(`Gibbs 极限 ≈ ${GIBBS_PEAK.toFixed(3)}`, pad.l + pw, showHarm && w < 560 ? 34 : 19);
  }

  function drawSpectrum(w, h) {
    const p = palette();
    const pad = { l: 46, r: 18, t: 24, b: 28 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const base = pad.t + ph;
    const yMax = 1.4;
    const xFor = (n) => pad.l + ((n - 0.5) / MAX_N) * pw;
    const barW = Math.min(12, (pw / MAX_N) * 0.56);

    sctx.clearRect(0, 0, w, h);

    // 网格
    sctx.strokeStyle = p.grid;
    sctx.lineWidth = 1;
    for (const v of [0.5, 1.0]) {
      const y = base - (v / yMax) * ph;
      sctx.beginPath();
      sctx.moveTo(pad.l, y);
      sctx.lineTo(pad.l + pw, y);
      sctx.stroke();
    }

    // 频谱柱：未叠加的奇次谐波用淡色表示
    for (let n = 1; n <= MAX_N; n += 2) {
      const bh = (coeff(n) / yMax) * ph;
      sctx.fillStyle = n <= N ? p.bar : p.barOff;
      sctx.fillRect(xFor(n) - barW / 2, base - bh, barW, bh);
    }

    // 轴与刻度
    sctx.strokeStyle = p.axis;
    sctx.beginPath();
    sctx.moveTo(pad.l, base);
    sctx.lineTo(pad.l + pw, base);
    sctx.stroke();

    sctx.fillStyle = p.muted;
    sctx.font = "10.5px ui-monospace, Menlo, monospace";
    sctx.textAlign = "center";
    for (const n of [1, 5, 11, 21, 31]) {
      sctx.fillText(String(n), xFor(n), base + 16);
    }
    sctx.textAlign = "right";
    sctx.fillText("0", pad.l - 8, base + 3.5);
    sctx.fillText("0.5", pad.l - 8, base - (0.5 / yMax) * ph + 3.5);
    sctx.fillText("1.0", pad.l - 8, base - (1.0 / yMax) * ph + 3.5);

    sctx.textAlign = "left";
    sctx.font = "600 11px ui-monospace, Menlo, monospace";
    sctx.fillText("b_n = 4 / (nπ)，n 为奇数", pad.l, 15);
  }

  function draw() {
    const a = fit(canvas, ctx);
    if (a) drawWave(a.w, a.h);
    const b = fit(specCanvas, sctx);
    if (b) drawSpectrum(b.w, b.h);

    const d = analyze(N);
    if (stTerms) stTerms.textContent = String(d.terms);
    if (stMaxn) stMaxn.textContent = String(N);
    if (stPeak) stPeak.textContent = d.peak.toFixed(3);
    if (stOver) stOver.textContent = (d.peak - 1).toFixed(3);
    if (nOut) nOut.textContent = String(N);
  }

  function setN(value) {
    N = clampN(value);
    if (nEl) nEl.value = String(N);
    draw();
  }

  if (nEl) nEl.addEventListener("input", () => setN(Number(nEl.value)));
  if (harmonicsEl) harmonicsEl.addEventListener("change", draw);
  if (peakEl) peakEl.addEventListener("change", draw);
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (harmonicsEl) harmonicsEl.checked = false;
      if (peakEl) peakEl.checked = true;
      setN(7);
    });
  }

  window.addEventListener("theme-change", draw);
  const ro = new ResizeObserver(draw);
  ro.observe(canvas);
  ro.observe(specCanvas);

  root._squareDemo = {
    n: () => N,
    peak: () => analyze(N).peak,
    terms: () => analyze(N).terms,
    setN,
  };

  draw();
}
