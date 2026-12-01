// 交互演示：用黎曼和逼近 ∫₀¹ x² dx
// 支持左端点、右端点、中点三种取样方式。

const PALETTES = {
  dark: {
    grid: "rgba(139, 160, 192, 0.12)",
    axis: "rgba(139, 160, 192, 0.45)",
    text: "rgba(232, 244, 255, 0.85)",
    muted: "rgba(139, 160, 192, 0.9)",
    curve: "#4cc9f0",
    rectFill: "rgba(76, 201, 240, 0.14)",
    rectStroke: "rgba(76, 201, 240, 0.55)",
    sample: "#ffb703",
  },
  light: {
    grid: "rgba(31, 41, 55, 0.09)",
    axis: "rgba(31, 41, 55, 0.35)",
    text: "rgba(31, 41, 55, 0.85)",
    muted: "rgba(107, 114, 128, 0.95)",
    curve: "#0e7490",
    rectFill: "rgba(14, 116, 144, 0.10)",
    rectStroke: "rgba(14, 116, 144, 0.5)",
    sample: "#b45309",
  },
};

const MODE_LABELS = {
  left: "左端点",
  right: "右端点",
  mid: "中点",
};

export function initRiemannDemo(root) {
  const canvas = root.querySelector("#riemann-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const nEl = root.querySelector("[data-ctrl='n']");
  const nOut = root.querySelector("[data-out='n']");
  const modeButtons = [...root.querySelectorAll(".seg button")];
  const stN = root.querySelector("[data-stat='n']");
  const stSum = root.querySelector("[data-stat='sum']");
  const stError = root.querySelector("[data-stat='error']");

  let n = clampN(Number(nEl && nEl.value) || 4);
  let mode = "right";

  function clampN(value) {
    return Math.max(1, Math.min(80, Math.round(value)));
  }

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function sampleX(k) {
    if (mode === "left") return (k - 1) / n;
    if (mode === "mid") return (k - 0.5) / n;
    return k / n;
  }

  function f(x) {
    return x * x;
  }

  function riemannSum() {
    let s = 0;
    for (let k = 1; k <= n; k++) s += f(sampleX(k)) / n;
    return s;
  }

  function updateStats() {
    const sum = riemannSum();
    if (stN) stN.textContent = String(n);
    if (stSum) stSum.textContent = sum.toFixed(4);
    if (stError) stError.textContent = Math.abs(sum - 1 / 3).toFixed(4);
    if (nOut) nOut.textContent = String(n);
  }

  function fit() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function draw() {
    updateStats();
    canvas.setAttribute(
      "aria-label",
      `函数 x² 的曲线与${MODE_LABELS[mode]}黎曼和矩形`
    );
    const size = fit();
    if (!size) return;
    const { w, h } = size;
    const p = palette();

    const pad = { l: 46, r: 18, t: 34, b: 30 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const yMax = 1.1;
    const px = (x) => pad.l + x * pw;
    const py = (y) => pad.t + ph * (1 - y / yMax);
    const base = py(0);

    ctx.clearRect(0, 0, w, h);

    // 网格
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.grid;
    for (const x of [0, 0.25, 0.5, 0.75, 1]) {
      ctx.beginPath();
      ctx.moveTo(px(x), pad.t);
      ctx.lineTo(px(x), base);
      ctx.stroke();
    }
    for (const y of [0, 0.25, 0.5, 0.75, 1]) {
      ctx.beginPath();
      ctx.moveTo(pad.l, py(y));
      ctx.lineTo(pad.l + pw, py(y));
      ctx.stroke();
    }

    // 矩形
    ctx.lineWidth = 1;
    for (let k = 1; k <= n; k++) {
      const x0 = (k - 1) / n;
      const x1 = k / n;
      const height = f(sampleX(k));
      const top = py(height);
      const rectW = px(x1) - px(x0);
      const rectH = base - top;
      if (rectH > 0.05) {
        ctx.fillStyle = p.rectFill;
        ctx.fillRect(px(x0), top, rectW, rectH);
        ctx.strokeStyle = p.rectStroke;
        ctx.strokeRect(px(x0), top, rectW, rectH);
      }
    }

    // 曲线
    ctx.strokeStyle = p.curve;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i <= 240; i++) {
      const x = i / 240;
      const y = f(x);
      if (i === 0) ctx.moveTo(px(x), py(y));
      else ctx.lineTo(px(x), py(y));
    }
    ctx.stroke();

    // 取样点（n 较大时省略，避免遮住曲线）
    if (n <= 40) {
      ctx.fillStyle = p.sample;
      for (let k = 1; k <= n; k++) {
        const sx = sampleX(k);
        ctx.beginPath();
        ctx.arc(px(sx), py(f(sx)), n > 24 ? 1.8 : 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 坐标轴
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, base);
    ctx.lineTo(pad.l + pw, base);
    ctx.stroke();

    // 刻度标签
    ctx.fillStyle = p.muted;
    ctx.font = "10.5px ui-monospace, Menlo, monospace";
    ctx.textAlign = "center";
    for (const x of [0, 0.5, 1]) {
      ctx.fillText(String(x), px(x), base + 16);
    }
    ctx.textAlign = "right";
    for (const y of [0, 0.5, 1]) {
      ctx.fillText(String(y), pad.l - 8, py(y) + 3.5);
    }

    // 标题与当前取样方式
    ctx.textAlign = "left";
    ctx.fillStyle = p.text;
    ctx.font = "600 12.5px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillText("f(x) = x² 的黎曼和", pad.l, 19);
    ctx.textAlign = "right";
    ctx.fillStyle = p.muted;
    ctx.font = "11.5px ui-monospace, Menlo, monospace";
    ctx.fillText(MODE_LABELS[mode], pad.l + pw, 19);
  }

  function setN(value) {
    n = clampN(value);
    if (nEl) nEl.value = String(n);
    draw();
  }

  function setMode(value) {
    if (!MODE_LABELS[value]) return;
    mode = value;
    for (const b of modeButtons) {
      const on = b.dataset.mode === mode;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    }
    draw();
  }

  if (nEl) nEl.addEventListener("input", () => setN(Number(nEl.value)));
  for (const b of modeButtons) {
    b.addEventListener("click", () => setMode(b.dataset.mode));
  }

  window.addEventListener("theme-change", draw);
  const ro = new ResizeObserver(draw);
  ro.observe(canvas);

  root._riemannDemo = {
    n: () => n,
    sum: riemannSum,
    mode: () => mode,
    setN,
    setMode,
  };

  draw();
}
