// 交互演示：三角函数系的正交性
// 选择 m、n 与函数组合，实时计算 ∫₀^{2π} f(x)g(x)dx 并可视化正负面积。

const PALETTES = {
  dark: {
    grid: "rgba(139, 160, 192, 0.10)",
    axis: "rgba(139, 160, 192, 0.4)",
    text: "rgba(232, 244, 255, 0.82)",
    muted: "rgba(139, 160, 192, 0.9)",
    f: "#4cc9f0",
    g: "#ffb703",
    prod: "#e8f4ff",
    posFill: "rgba(53, 208, 127, 0.20)",
    negFill: "rgba(255, 107, 107, 0.16)",
  },
  light: {
    grid: "rgba(31, 41, 55, 0.09)",
    axis: "rgba(31, 41, 55, 0.35)",
    text: "rgba(31, 41, 55, 0.82)",
    muted: "rgba(107, 114, 128, 0.95)",
    f: "#0e7490",
    g: "#b45309",
    prod: "#1f2937",
    posFill: "rgba(21, 128, 61, 0.16)",
    negFill: "rgba(185, 28, 28, 0.13)",
  },
};

export function initOrthogonalityDemo(root) {
  const canvas = root.querySelector("canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const mEl = root.querySelector("[data-ctrl='m']");
  const nEl = root.querySelector("[data-ctrl='n']");
  const mOut = root.querySelector("[data-out='m']");
  const nOut = root.querySelector("[data-out='n']");
  const btns = [...root.querySelectorAll(".seg button")];
  const stVal = root.querySelector("[data-stat='value']");
  const stVerdict = root.querySelector("[data-stat='verdict']");
  const stTheory = root.querySelector("[data-stat='theory']");

  const N = 1200;
  const TAU = Math.PI * 2;
  let mode = "ss"; // ss | cc | sc

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function calc() {
    const m = parseInt(mEl.value, 10);
    const n = parseInt(nEl.value, 10);
    const xs = new Float64Array(N + 1);
    const fv = new Float64Array(N + 1);
    const gv = new Float64Array(N + 1);
    const pv = new Float64Array(N + 1);

    for (let i = 0; i <= N; i++) {
      const x = (i / N) * TAU;
      let f, g;
      if (mode === "ss") { f = Math.sin(m * x); g = Math.sin(n * x); }
      else if (mode === "cc") { f = Math.cos(m * x); g = Math.cos(n * x); }
      else { f = Math.sin(m * x); g = Math.cos(n * x); }
      xs[i] = x;
      fv[i] = f;
      gv[i] = g;
      pv[i] = f * g;
    }

    const dx = TAU / N;
    let integral = 0;
    for (let i = 0; i < N; i++) integral += ((pv[i] + pv[i + 1]) / 2) * dx;

    const theory = mode !== "sc" && m === n ? Math.PI : 0;
    return { m, n, xs, fv, gv, pv, integral, theory };
  }

  function labelOf(kind, k) {
    if (mode === "ss") return `sin(${k}x)`;
    if (mode === "cc") return `cos(${k}x)`;
    return kind === "f" ? `sin(${k}x)` : `cos(${k}x)`;
  }

  function resizeAndRender() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    render(w, h);
  }

  function render(w, h) {
    const p = palette();
    const d = calc();

    const pad = { l: 56, r: 18, t: 34, b: 30 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const X = (x) => pad.l + (x / TAU) * pw;
    const yScale = ph / 2 / 1.15;
    const Y = (v) => pad.t + ph / 2 - v * yScale;
    const y0 = Y(0);

    ctx.clearRect(0, 0, w, h);

    // 网格
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.grid;
    const xTicks = [
      [0, "0"], [Math.PI / 2, "π/2"], [Math.PI, "π"],
      [(3 * Math.PI) / 2, "3π/2"], [TAU, "2π"],
    ];
    for (const [xv] of xTicks) {
      ctx.beginPath();
      ctx.moveTo(X(xv), pad.t);
      ctx.lineTo(X(xv), pad.t + ph);
      ctx.stroke();
    }
    for (const yv of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(pad.l, Y(yv));
      ctx.lineTo(pad.l + pw, Y(yv));
      ctx.stroke();
    }

    // 轴标签
    ctx.font = "10.5px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    for (const [xv, lab] of xTicks) ctx.fillText(lab, X(xv), pad.t + ph + 16);
    ctx.textAlign = "right";
    for (const yv of [-1, 0, 1]) ctx.fillText(String(yv), pad.l - 8, Y(yv) + 3.5);

    // 正负面积填充
    let start = 0;
    let sign = Math.sign(d.pv[0]) || 1;
    for (let i = 1; i <= N; i++) {
      const s = Math.sign(d.pv[i]) || sign;
      if (s !== sign || i === N) {
        ctx.beginPath();
        ctx.moveTo(X(d.xs[start]), y0);
        for (let j = start; j <= i; j++) ctx.lineTo(X(d.xs[j]), Y(d.pv[j]));
        ctx.lineTo(X(d.xs[i]), y0);
        ctx.closePath();
        ctx.fillStyle = sign > 0 ? p.posFill : p.negFill;
        ctx.fill();
        start = i;
        sign = s;
      }
    }

    // f、g 曲线
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = p.f;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const gx = X(d.xs[i]);
      const gy = Y(d.fv[i]);
      if (i === 0) ctx.moveTo(gx, gy); else ctx.lineTo(gx, gy);
    }
    ctx.stroke();

    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = p.g;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const gx = X(d.xs[i]);
      const gy = Y(d.gv[i]);
      if (i === 0) ctx.moveTo(gx, gy); else ctx.lineTo(gx, gy);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 乘积曲线
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const gx = X(d.xs[i]);
      const gy = Y(d.pv[i]);
      if (i === 0) ctx.moveTo(gx, gy); else ctx.lineTo(gx, gy);
    }
    ctx.strokeStyle = p.prod;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.stroke();

    // 零线
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, y0);
    ctx.lineTo(pad.l + pw, y0);
    ctx.stroke();

    // 图例
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = p.f;
    ctx.fillText(`f = ${labelOf("f", d.m)}`, pad.l, 18);
    const fWidth = ctx.measureText(`f = ${labelOf("f", d.m)}`).width;
    ctx.fillStyle = p.g;
    ctx.fillText(`g = ${labelOf("g", d.n)}`, pad.l + fWidth + 26, 18);
    ctx.fillStyle = p.prod;
    ctx.fillText("f·g", pad.l + fWidth + 26 + ctx.measureText(`g = ${labelOf("g", d.n)}`).width + 26, 18);

    // 统计
    if (stVal) stVal.textContent = d.integral.toFixed(3);
    if (stVerdict) {
      if (d.theory === 0 && Math.abs(d.integral) < 0.01) stVerdict.textContent = "正交（内积 ≈ 0）";
      else if (d.theory !== 0 && Math.abs(d.integral - Math.PI) < 0.01) stVerdict.textContent = "自身内积 ≈ π";
      else stVerdict.textContent = "—";
    }
    if (stTheory) stTheory.textContent = d.theory === 0 ? "0" : "π ≈ 3.1416";
  }

  function syncLabels() {
    mOut.textContent = mEl.value;
    nOut.textContent = nEl.value;
  }

  mEl.addEventListener("input", () => { syncLabels(); resizeAndRender(); });
  nEl.addEventListener("input", () => { syncLabels(); resizeAndRender(); });

  for (const b of btns) {
    b.addEventListener("click", () => {
      mode = b.dataset.mode;
      for (const x of btns) {
        x.classList.toggle("active", x === b);
        x.setAttribute("aria-pressed", String(x === b));
      }
      resizeAndRender();
    });
  }

  window.addEventListener("theme-change", () => resizeAndRender());
  new ResizeObserver(resizeAndRender).observe(canvas);

  syncLabels();
  resizeAndRender();
}
