// 交互演示：矩形波的部分和与幅度谱
// f(t) = 5 + Σ_{n odd} 8/(nπ) sin(nπt/10)，周期 T = 20。

const PERIOD = 20;
const HALF = 10;
const MAX_N = 31;
const OFFSET = 5;
const HIGH = 7;
const LOW = 3;
const GIBBS_PEAK = OFFSET + 2 * 1.1789797444721672;

const PALETTES = {
  dark: {
    grid: "rgba(139, 160, 192, 0.10)",
    axis: "rgba(139, 160, 192, 0.4)",
    text: "rgba(232, 244, 255, 0.82)",
    muted: "rgba(139, 160, 192, 0.9)",
    rect: "#8b9bb4",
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
    rect: "#6b7280",
    partial: "#0e7490",
    harmonic: "rgba(180, 83, 9, 0.28)",
    harmonicLabel: "#b45309",
    peak: "#b91c1c",
    bar: "#0e7490",
    barOff: "rgba(107, 114, 128, 0.22)",
  },
};

export function initRectangleDemo(root) {
  const canvas = root.querySelector("#rect-canvas");
  const specCanvas = root.querySelector("#rect-spectrum");
  if (!canvas || !specCanvas) return;
  const ctx = canvas.getContext("2d");
  const sctx = specCanvas.getContext("2d");

  const nEl = root.querySelector("[data-ctrl='N']");
  const nOut = root.querySelector("[data-out='N']");
  const harmonicsEl = root.querySelector("[data-ctrl='showHarmonics']");
  const peakEl = root.querySelector("[data-ctrl='showPeak']");
  const resetBtn = root.querySelector(".rect-reset");
  const stTerms = root.querySelector("[data-stat='terms']");
  const stMaxn = root.querySelector("[data-stat='maxn']");
  const stPeak = root.querySelector("[data-stat='peak']");
  const stOver = root.querySelector("[data-stat='overshoot']");

  let N = clampN(Number(nEl && nEl.value) || 5);

  function clampN(v) {
    const n = Math.round((v - 1) / 2) * 2 + 1;
    return Math.min(MAX_N, Math.max(1, n));
  }

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function coeff(n) {
    return n % 2 ? 8 / (n * Math.PI) : 0;
  }

  function term(n, t) {
    return coeff(n) * Math.sin((n * Math.PI * t) / HALF);
  }

  function partial(t, nMax) {
    let s = OFFSET;
    for (let n = 1; n <= nMax; n += 2) s += term(n, t);
    return s;
  }

  function analyze(nMax) {
    const M = 8000;
    let peak = -Infinity;
    let peakAt = 0;
    for (let i = 0; i <= M; i++) {
      const t = (i / M) * 2 * PERIOD;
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
    const pad = { l: 52, r: 20, t: 38, b: 30 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const xMax = 2 * PERIOD;
    const yMin = 2;
    const yMax = 8;
    const X = (t) => pad.l + (t / xMax) * pw;
    const Y = (v) => pad.t + ph * ((yMax - v) / (yMax - yMin));
    const yMean = Y(OFFSET);

    ctx.clearRect(0, 0, w, h);

    // 网格
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.grid;
    for (const v of [LOW, OFFSET, HIGH]) {
      ctx.beginPath();
      ctx.moveTo(pad.l, Y(v));
      ctx.lineTo(pad.l + pw, Y(v));
      ctx.stroke();
    }
    for (const t of [0, 10, 20, 30, 40]) {
      ctx.beginPath();
      ctx.moveTo(X(t), pad.t);
      ctx.lineTo(X(t), pad.t + ph);
      ctx.stroke();
    }

    ctx.font = "10.5px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    for (const t of [0, 10, 20, 30, 40]) ctx.fillText(String(t), X(t), pad.t + ph + 17);
    ctx.textAlign = "right";
    for (const v of [3, 5, 7]) ctx.fillText(String(v), pad.l - 8, Y(v) + 3.5);

    // 各次谐波（相对均值 5）
    if (harmonicsEl && harmonicsEl.checked) {
      ctx.strokeStyle = p.harmonic;
      ctx.lineWidth = 1;
      for (let n = 1; n <= N; n += 2) {
        ctx.beginPath();
        for (let i = 0; i <= 1400; i++) {
          const t = (i / 1400) * xMax;
          const y = Y(OFFSET + term(n, t));
          if (i === 0) ctx.moveTo(X(t), y);
          else ctx.lineTo(X(t), y);
        }
        ctx.stroke();
      }
    }

    // 矩形波（虚线）
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = p.rect;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(HIGH));
    ctx.lineTo(X(10), Y(HIGH));
    ctx.lineTo(X(10), Y(LOW));
    ctx.lineTo(X(20), Y(LOW));
    ctx.lineTo(X(20), Y(HIGH));
    ctx.lineTo(X(30), Y(HIGH));
    ctx.lineTo(X(30), Y(LOW));
    ctx.lineTo(X(40), Y(LOW));
    ctx.stroke();
    ctx.setLineDash([]);

    // 均值线
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, yMean);
    ctx.lineTo(pad.l + pw, yMean);
    ctx.stroke();

    // 部分和 S_N
    ctx.strokeStyle = p.partial;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i <= 1800; i++) {
      const t = (i / 1800) * xMax;
      const y = Y(partial(t, N));
      if (i === 0) ctx.moveTo(X(t), y);
      else ctx.lineTo(X(t), y);
    }
    ctx.stroke();

    // 峰值标记
    if (!peakEl || peakEl.checked) {
      const px = X(d.peakAt);
      const py = Y(d.peak);
      ctx.fillStyle = p.peak;
      ctx.beginPath();
      ctx.arc(px, py, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "600 11px ui-monospace, Menlo, monospace";
      ctx.textAlign = px > pad.l + pw * 0.65 ? "right" : "left";
      ctx.fillText(`峰值 ${d.peak.toFixed(3)}`, px + (ctx.textAlign === "right" ? -8 : 8), py - 9);
    }

    // 图例与 Gibbs 极限
    ctx.font = "600 11.5px ui-monospace, Menlo, monospace";
    ctx.textAlign = "left";
    let lx = pad.l;
    ctx.fillStyle = p.rect;
    ctx.fillText("矩形波", lx, 19);
    lx += ctx.measureText("矩形波").width + 20;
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
    const yMax = 2.8;
    const xFor = (n) => pad.l + ((n - 0.5) / MAX_N) * pw;
    const barW = Math.min(12, (pw / MAX_N) * 0.56);

    sctx.clearRect(0, 0, w, h);

    sctx.strokeStyle = p.grid;
    sctx.lineWidth = 1;
    for (const v of [1, 2]) {
      const y = base - (v / yMax) * ph;
      sctx.beginPath();
      sctx.moveTo(pad.l, y);
      sctx.lineTo(pad.l + pw, y);
      sctx.stroke();
    }

    for (let n = 1; n <= MAX_N; n += 2) {
      const bh = (coeff(n) / yMax) * ph;
      sctx.fillStyle = n <= N ? p.bar : p.barOff;
      sctx.fillRect(xFor(n) - barW / 2, base - bh, barW, bh);
    }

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
    sctx.fillText("1", pad.l - 8, base - (1 / yMax) * ph + 3.5);
    sctx.fillText("2", pad.l - 8, base - (2 / yMax) * ph + 3.5);

    sctx.textAlign = "left";
    sctx.font = "600 11px ui-monospace, Menlo, monospace";
    sctx.fillText("幅度谱（频域）· b_n = 8/(nπ) · 高亮 = 当前已叠加", pad.l, 15);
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
    if (stOver) stOver.textContent = (d.peak - HIGH).toFixed(3);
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
      setN(5);
    });
  }

  window.addEventListener("theme-change", draw);
  const ro = new ResizeObserver(draw);
  ro.observe(canvas);
  ro.observe(specCanvas);

  root._rectDemo = {
    n: () => N,
    peak: () => analyze(N).peak,
    terms: () => analyze(N).terms,
    setN,
  };

  draw();
}
