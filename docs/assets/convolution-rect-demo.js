// 交互演示：两个矩形脉冲的卷积（重叠面积 = 卷积值）

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    title: "rgba(230, 237, 247, 0.92)",
    input: "#4cc9f0",
    kernel: "#ffb703",
    output: "#35d07f",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    title: "rgba(31, 41, 55, 0.9)",
    input: "#0e7490",
    kernel: "#b45309",
    output: "#15803d",
  },
};

const T_MIN = -3;
const T_MAX = 3;
const Y_MAX = 1.22;
const KERNEL_HALF = 0.5;
const DEFAULT_T = -2.2;
const T_LIMIT = 2.2;
const STEP = 0.05;
const N_POINTS = Math.round((2 * T_LIMIT) / STEP) + 1;
const F_HALF = 1;

function g(t) {
  const a = Math.abs(t);
  if (a >= 1.5) return 0;
  if (a <= 0.5) return 1;
  return 1.5 - a;
}

export function initConvolutionRectDemo(root) {
  const canvas = root.querySelector("#convolution-rect-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const tEl = root.querySelector("[data-ctrl='t']");
  const tOut = root.querySelector("[data-out='t']");
  const resetBtn = root.querySelector(".conv-rect-reset");
  const stT = root.querySelector("[data-stat='t']");
  const stWindow = root.querySelector("[data-stat='window']");
  const stOverlap = root.querySelector("[data-stat='overlap']");
  const stG = root.querySelector("[data-stat='g']");

  let tVal = DEFAULT_T;
  let geom = null;
  const trail = new Uint8Array(N_POINTS);

  function idxOf(v) {
    return Math.max(0, Math.min(N_POINTS - 1, Math.round((v + T_LIMIT) / STEP)));
  }

  function tOfIdx(i) {
    return -T_LIMIT + i * STEP;
  }

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function fmt(v) {
    return v.toFixed(2).replace("-", "−");
  }

  function updateStats() {
    const a = tVal - KERNEL_HALF;
    const b = tVal + KERNEL_HALF;
    const lo = Math.max(-F_HALF, a);
    const hi = Math.min(F_HALF, b);
    const overlap = Math.max(0, hi - lo);
    if (tOut) tOut.textContent = fmt(tVal);
    if (stT) stT.textContent = `t = ${fmt(tVal)}`;
    if (stWindow) stWindow.textContent = `[${fmt(a)}, ${fmt(b)}]`;
    if (stOverlap) stOverlap.textContent = overlap > 0 ? `[${fmt(lo)}, ${fmt(hi)}]` : "无重叠";
    if (stG) stG.textContent = g(tVal).toFixed(2);
    updateAria(overlap);
  }

  function updateAria(overlap) {
    const a = tVal - KERNEL_HALF;
    const b = tVal + KERNEL_HALF;
    canvas.setAttribute(
      "aria-label",
      `两个矩形脉冲的卷积演示：输入脉冲 f(τ) 在 −1 到 1 之间高度为 1，宽度为 1 的窗口 h(t−τ) 位于 ${fmt(a)} 到 ${fmt(b)}，当前 t = ${fmt(tVal)}，重叠长度（即卷积值 g(t)）为 ${overlap.toFixed(2)}；下方是梯形卷积结果曲线 g(t)`
    );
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
    const compact = w < 500;
    const left = compact ? 42 : 54;
    const right = w - (compact ? 14 : 20);
    const topPad = 48;
    const gap = 52;
    const bottomPad = 46;
    const panelH = Math.floor((h - topPad - gap - bottomPad) / 2);
    const p1 = { top: topPad, bottom: topPad + panelH };
    const p2 = { top: p1.bottom + gap, bottom: p1.bottom + gap + panelH };
    geom = { w, h, compact, left, right, p1, p2 };
    draw();
  }

  function drawAxes(left, top, right, bottom, p) {
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(left, bottom);
    ctx.lineTo(right, bottom);
    ctx.moveTo(left, top);
    ctx.lineTo(left, bottom);
    ctx.stroke();
    ctx.restore();
  }

  function drawGrid(left, right, top, bottom, xMap, yMap, p) {
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const t of [-2, 0, 2]) {
      ctx.beginPath();
      ctx.moveTo(xMap(t), top);
      ctx.lineTo(xMap(t), bottom);
      ctx.stroke();
    }
    for (const y of [0.5, 1]) {
      ctx.beginPath();
      ctx.moveTo(left, yMap(y));
      ctx.lineTo(right, yMap(y));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPanelLabels(left, right, top, bottom, xMap, yMap, p, panelTitle, xLabel) {
    const { compact } = geom;
    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 9.5 : 11}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(panelTitle, left, top - 6);

    ctx.fillStyle = p.tick;
    ctx.font = `${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const t of [-3, -2, -1, 0, 1, 2, 3]) {
      ctx.fillText(String(t).replace("-", "−"), xMap(t), bottom + 5);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const y of [0, 0.5, 1]) {
      ctx.fillText(String(y), left - 6, yMap(y));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.font = `600 ${compact ? 8.5 : 10}px ui-monospace, Menlo, monospace`;
    ctx.fillText(xLabel, right - 2, bottom + (compact ? 19 : 20));
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h, compact, left, right, p1, p2 } = geom;
    const wPlot = right - left;
    const xMap = (t) => left + ((t - T_MIN) / (T_MAX - T_MIN)) * wPlot;
    const yMap = (v, top, bottom) =>
      bottom - (Math.max(-0.05, Math.min(Y_MAX, v)) + 0.05) / (Y_MAX + 0.05) * (bottom - top);

    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 9.5 : 11}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("两个矩形脉冲的卷积", left, 10);

    // 上面板：f(τ)、h(t−τ) 与重叠区域
    const y1 = (v) => yMap(v, p1.top, p1.bottom);
    drawGrid(left, right, p1.top, p1.bottom, xMap, y1, p);
    drawAxes(left, p1.top, right, p1.bottom, p);

    const yZero = y1(0);
    const yOne = y1(1);
    const a = tVal - KERNEL_HALF;
    const b = tVal + KERNEL_HALF;
    const lo = Math.max(-F_HALF, a);
    const hi = Math.min(F_HALF, b);

    // f(τ) 填充和边框
    ctx.save();
    ctx.fillStyle = p.input;
    ctx.globalAlpha = 0.16;
    ctx.fillRect(xMap(-F_HALF), yOne, xMap(F_HALF) - xMap(-F_HALF), yZero - yOne);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = p.input;
    ctx.lineWidth = compact ? 1.6 : 2;
    ctx.strokeRect(xMap(-F_HALF), yOne, xMap(F_HALF) - xMap(-F_HALF), yZero - yOne);
    ctx.restore();

    // 重叠区域（绿色填充）
    if (hi > lo) {
      ctx.save();
      ctx.fillStyle = p.output;
      ctx.globalAlpha = 0.38;
      ctx.fillRect(xMap(lo), yOne, xMap(hi) - xMap(lo), yZero - yOne);
      ctx.restore();
    }

    // h(t−τ) 窗口边框（橙色）
    ctx.save();
    ctx.strokeStyle = p.kernel;
    ctx.lineWidth = compact ? 1.8 : 2.2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(xMap(a), yOne, xMap(b) - xMap(a), yZero - yOne);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = p.kernel;
    ctx.globalAlpha = 0.08;
    ctx.fillRect(xMap(a), yOne, xMap(b) - xMap(a), yZero - yOne);
    ctx.restore();

    drawPanelLabels(
      left, right, p1.top, p1.bottom, xMap, y1, p,
      "f(τ)、h(t−τ) 与重叠区域", "τ"
    );

    // 下面板：当前 g(t) 柱子 + 已探索轨迹
    const y2 = (v) => yMap(v, p2.top, p2.bottom);
    drawGrid(left, right, p2.top, p2.bottom, xMap, y2, p);
    drawAxes(left, p2.top, right, p2.bottom, p);

    // 已探索过的 t 对应的轨迹（拖动滑块逐步留下）
    ctx.save();
    ctx.strokeStyle = p.output;
    ctx.globalAlpha = 0.62;
    ctx.lineWidth = compact ? 1.6 : 2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    let drawing = false;
    for (let i = 0; i < N_POINTS; i++) {
      if (trail[i]) {
        const tt = tOfIdx(i);
        const px = xMap(tt);
        const py = y2(g(tt));
        if (!drawing) {
          ctx.beginPath();
          ctx.moveTo(px, py);
          drawing = true;
        } else {
          ctx.lineTo(px, py);
        }
      } else if (drawing) {
        ctx.stroke();
        drawing = false;
      }
    }
    if (drawing) ctx.stroke();
    ctx.restore();

    // 当前 t 的位置与高度柱
    const tx = xMap(tVal);
    const gy = y2(g(tVal));
    const yZero2 = y2(0);
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(tx, p2.top);
    ctx.lineTo(tx, p2.bottom);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = p.output;
    ctx.lineWidth = compact ? 4.5 : 5.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(tx, yZero2);
    ctx.lineTo(tx, gy);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = p.kernel;
    ctx.beginPath();
    ctx.arc(tx, gy, compact ? 4 : 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    drawPanelLabels(
      left, right, p2.top, p2.bottom, xMap, y2, p,
      "卷积值 g(t)：当前高度与已探索轨迹", "t"
    );
  }

  function setValue(v, record = true) {
    const clamped = Math.max(-T_LIMIT, Math.min(T_LIMIT, Math.round(Number(v) * 20) / 20));
    if (record) {
      const i0 = idxOf(tVal);
      const i1 = idxOf(clamped);
      for (let i = Math.min(i0, i1); i <= Math.max(i0, i1); i++) trail[i] = 1;
    }
    tVal = clamped;
    if (tEl) tEl.value = String(tVal);
    updateStats();
    draw();
  }

  if (tEl) {
    tEl.addEventListener("input", () => setValue(parseFloat(tEl.value)));
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      trail.fill(0);
      setValue(DEFAULT_T, false);
    });
  }

  updateStats();
  window.addEventListener("theme-change", draw);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => draw());
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._convolutionRectDemo = {
    value: () => tVal,
    gAt: (t) => g(t),
    set: (v) => setValue(v),
  };
}
