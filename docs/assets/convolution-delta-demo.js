// 交互演示：冲激函数的卷积性质（筛选 f*δ=f 与平移 f*δ(t−t0)=f(t−t0)）

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    title: "rgba(230, 237, 247, 0.92)",
    input: "#4cc9f0",
    impulse: "#ffb703",
    output: "#35d07f",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    title: "rgba(31, 41, 55, 0.9)",
    input: "#0e7490",
    impulse: "#b45309",
    output: "#15803d",
  },
};

const T_MIN = -4;
const T_MAX = 4;
const Y_MAX = 1.18;
const SCREEN_MAX = 2.5;
const SHIFT_MAX = 2;
const SCREEN_DEFAULT = 0;
const SHIFT_DEFAULT = 1;

// 不对称示意波形：两个不同宽度/高度的高斯峰，便于观察平移
function f(t) {
  const a = Math.exp(-Math.pow((t + 0.8) / 0.45, 2));
  const b = 0.55 * Math.exp(-Math.pow((t - 0.9) / 0.9, 2));
  return a + b;
}

// 找到原波形的主峰位置（用于平移演示中的箭头标记）
let peakPos = 0;
let peakVal = -Infinity;
for (let i = 0; i <= 3000; i++) {
  const t = T_MIN + ((T_MAX - T_MIN) * i) / 3000;
  const v = f(t);
  if (v > peakVal) {
    peakVal = v;
    peakPos = t;
  }
}

export function initConvolutionDeltaDemo(root) {
  const canvas = root.querySelector("#convolution-delta-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const modeBtns = [...root.querySelectorAll(".conv-delta-mode button[data-mode]")];
  const valEl = root.querySelector("[data-ctrl='val']");
  const valOut = root.querySelector("[data-out='val']");
  const valLabel = root.querySelector("[data-ctrl-label]");
  const resetBtn = root.querySelector(".conv-delta-reset");
  const legendImpulse = root.querySelector(".demo-legend [data-legend='impulse']");
  const stMode = root.querySelector("[data-stat='mode']");
  const stParam = root.querySelector("[data-stat='param']");
  const stRead = root.querySelector("[data-stat='read']");
  const stResult = root.querySelector("[data-stat='result']");

  let mode = "screen";
  let screenVal = SCREEN_DEFAULT;
  let shiftVal = SHIFT_DEFAULT;
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function currentValue() {
    return mode === "screen" ? screenVal : shiftVal;
  }

  function fmt(v) {
    return v.toFixed(2).replace("-", "−");
  }

  function applySlider() {
    if (!valEl) return;
    const max = mode === "screen" ? SCREEN_MAX : SHIFT_MAX;
    valEl.min = String(-max);
    valEl.max = String(max);
    valEl.value = String(currentValue());
    if (valLabel) valLabel.textContent = mode === "screen" ? "t" : "t₀";
    valEl.setAttribute(
      "aria-label",
      mode === "screen" ? "筛选性质中的观察时刻 t" : "冲激的时移量 t₀"
    );
    if (valOut) valOut.textContent = fmt(currentValue());
  }

  function updateStats() {
    const v = currentValue();
    if (stMode) stMode.textContent = mode === "screen" ? "筛选" : "平移";
    if (stParam) stParam.textContent = mode === "screen" ? `t = ${fmt(v)}` : `t₀ = ${fmt(v)}`;
    if (stRead) {
      if (mode === "screen") {
        stRead.textContent = `f(t) = ${fmt(f(screenVal))}`;
      } else {
        const dir = Math.abs(v) < 0.005 ? "不移动" : v > 0 ? `右移 ${fmt(v)}` : `左移 ${fmt(Math.abs(v))}`;
        stRead.textContent = dir;
      }
    }
    if (stResult) stResult.textContent = mode === "screen" ? "f(t)" : "f(t−t₀)";
    if (legendImpulse) legendImpulse.hidden = mode !== "screen";
    updateAria();
  }

  function updateAria() {
    const v = currentValue();
    canvas.setAttribute(
      "aria-label",
      mode === "screen"
        ? `冲激卷积的筛选性质演示：上方是示意波形 f(τ) 与位于 τ = ${fmt(v)} 的强度为 1 的冲激箭头，下方是卷积结果 g(t)=f(t)，当前读数 f(t) = ${fmt(f(v))}`
        : `冲激卷积的平移性质演示：上方是原波形 f(τ)，下方同时画出原波形 f(t) 与卷积结果 ${v >= 0 ? `f(t − ${fmt(v)})` : `f(t + ${fmt(Math.abs(v))})`}，当前整体${v < 0 ? "左移" : v > 0 ? "右移" : "不移动"} ${fmt(Math.abs(v))}`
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

  function drawAxes(x0, y0, x1, y1, p) {
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x0, y1);
    ctx.lineTo(x1, y1);
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0, y1);
    ctx.stroke();
    ctx.restore();
  }

  function drawPanelGrid(left, right, top, bottom, xMap, yMap, p) {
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

  function drawCurve(xMap, yMap, fn, color, width, dashed, alpha) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(geom.left, geom.p1.top - 2, geom.right - geom.left, geom.p2.bottom - geom.p1.top + 4);
    ctx.clip();
    ctx.globalAlpha = alpha || 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    if (dashed) ctx.setLineDash([5, 4]);
    ctx.beginPath();
    const steps = 420;
    for (let i = 0; i <= steps; i++) {
      const t = T_MIN + ((T_MAX - T_MIN) * i) / steps;
      const px = xMap(t);
      const py = yMap(fn(t));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawImpulseArrow(x, bottom, top, p) {
    const yTop = top + 4;
    ctx.save();
    ctx.strokeStyle = p.impulse;
    ctx.fillStyle = p.impulse;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, bottom - 1);
    ctx.lineTo(x, yTop + 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, yTop);
    ctx.lineTo(x - 4.5, yTop + 9);
    ctx.lineTo(x + 4.5, yTop + 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawAxisLabels(left, right, top, bottom, xMap, yMap, p, xLabel, panelTitle) {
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
    for (const t of [-4, -2, 0, 2, 4]) {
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

    // 总标题
    ctx.fillStyle = p.muted;
    ctx.font = `600 ${compact ? 9.5 : 11}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(
      mode === "screen"
        ? "筛选性质：f(t) * δ(t) = f(t)"
        : "平移性质：f(t) * δ(t − t₀) = f(t − t₀)",
      left,
      10
    );

    // 上面板
    const y1 = (v) => yMap(v, p1.top, p1.bottom);
    drawPanelGrid(left, right, p1.top, p1.bottom, xMap, y1, p);
    drawAxes(left, p1.top, right, p1.bottom, p);
    drawCurve(xMap, y1, f, p.input, compact ? 1.6 : 2, false, 1);
    drawAxisLabels(
      left, right, p1.top, p1.bottom, xMap, y1, p,
      mode === "screen" ? "τ" : "τ",
      mode === "screen" ? "输入信号 f(τ) 与冲激 δ(t−τ)" : "输入信号 f(τ)"
    );

    if (mode === "screen") {
      const v = screenVal;
      const px = xMap(v);
      drawImpulseArrow(px, p1.bottom, p1.top, p);
      // 在 f(τ) 上标出被筛选出的点
      ctx.save();
      ctx.fillStyle = p.output;
      ctx.beginPath();
      ctx.arc(px, y1(f(v)), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 下面板
    const y2 = (v) => yMap(v, p2.top, p2.bottom);
    drawPanelGrid(left, right, p2.top, p2.bottom, xMap, y2, p);
    drawAxes(left, p2.top, right, p2.bottom, p);

    if (mode === "screen") {
      drawCurve(xMap, y2, f, p.output, compact ? 1.6 : 2, false, 1);
      const v = screenVal;
      const px = xMap(v);
      ctx.save();
      ctx.strokeStyle = p.axis;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px, p2.top);
      ctx.lineTo(px, p2.bottom);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.fillStyle = p.impulse;
      ctx.beginPath();
      ctx.arc(px, y2(f(v)), 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.axis;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
      drawAxisLabels(
        left, right, p2.top, p2.bottom, xMap, y2, p,
        "t",
        "卷积结果 g(t) = f(t)"
      );
    } else {
      const v = shiftVal;
      // 原波形（淡色虚线）与平移结果
      drawCurve(xMap, y2, f, p.input, compact ? 1.3 : 1.6, true, 0.35);
      drawCurve(xMap, y2, (t) => f(t - v), p.output, compact ? 1.7 : 2.1, false, 1);

      // 主峰位移箭头
      const pOld = xMap(peakPos);
      const pNew = xMap(peakPos + v);
      const yArrow = p2.top + 16;
      if (Math.abs(pNew - pOld) > 3) {
        ctx.save();
        ctx.strokeStyle = p.impulse;
        ctx.fillStyle = p.impulse;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pOld, yArrow);
        ctx.lineTo(pNew, yArrow);
        ctx.stroke();
        const dir = pNew >= pOld ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(pNew, yArrow);
        ctx.lineTo(pNew - dir * 7, yArrow - 3.5);
        ctx.lineTo(pNew - dir * 7, yArrow + 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.font = `600 ${compact ? 8 : 9.5}px ui-monospace, Menlo, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(
          `${v >= 0 ? "右移" : "左移"} ${fmt(Math.abs(v))}`,
          (pOld + pNew) / 2,
          yArrow - 4
        );
        ctx.restore();
      }
      drawAxisLabels(
        left, right, p2.top, p2.bottom, xMap, y2, p,
        "t",
        "原信号 f(t) 与卷积结果 f(t−t₀)"
      );
    }
  }

  function setMode(next) {
    mode = next === "shift" ? "shift" : "screen";
    for (const btn of modeBtns) {
      const on = btn.dataset.mode === mode;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
    applySlider();
    updateStats();
    draw();
  }

  function setValue(v) {
    const max = mode === "screen" ? SCREEN_MAX : SHIFT_MAX;
    const clamped = Math.max(-max, Math.min(max, Math.round(Number(v) * 20) / 20));
    if (mode === "screen") screenVal = clamped;
    else shiftVal = clamped;
    applySlider();
    updateStats();
    draw();
  }

  for (const btn of modeBtns) {
    btn.addEventListener("click", () => setMode(btn.dataset.mode));
  }
  if (valEl) {
    valEl.addEventListener("input", () => setValue(parseFloat(valEl.value)));
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      screenVal = SCREEN_DEFAULT;
      shiftVal = SHIFT_DEFAULT;
      setMode("screen");
    });
  }

  applySlider();
  updateStats();
  window.addEventListener("theme-change", draw);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => draw());
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._convolutionDeltaDemo = {
    mode: () => mode,
    value: () => currentValue(),
    setMode: (m) => setMode(m),
    setValue: (v) => setValue(v),
    fAt: (t) => f(t),
  };
}
