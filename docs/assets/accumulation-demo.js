// 交互演示：变上限积分 A(x) = ∫₀ˣ f(t) dt 的累计面积
// 固定 f(t) = 1 + sin t、下限 a = 0；滑动上限 x 与步长 h，
// 观察蓝色累计面积、橙色增量窄条，以及平均变化率（差商）ΔA/h 趋于 f(x)。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "rgba(232, 244, 255, 0.9)",
    areaFill: "rgba(76, 201, 240, 0.18)",
    areaLine: "rgba(76, 201, 240, 0.55)",
    stripFill: "rgba(255, 183, 3, 0.30)",
    stripLine: "rgba(255, 183, 3, 0.85)",
    curve: "#e8f4ff",
    point: "#4cc9f0",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    text: "rgba(31, 41, 55, 0.9)",
    areaFill: "rgba(14, 116, 144, 0.14)",
    areaLine: "rgba(14, 116, 144, 0.55)",
    stripFill: "rgba(180, 83, 9, 0.22)",
    stripLine: "rgba(180, 83, 9, 0.85)",
    curve: "#1f2937",
    point: "#0e7490",
  },
};

export function initAccumulationDemo(root) {
  const canvas = root.querySelector("#accumulation-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const xEl = root.querySelector("[data-ctrl='x']");
  const hEl = root.querySelector("[data-ctrl='h']");
  const xOut = root.querySelector("[data-out='x']");
  const hOut = root.querySelector("[data-out='h']");
  const resetBtn = root.querySelector(".accumulation-reset");
  const stX = root.querySelector("[data-stat='x']");
  const stArea = root.querySelector("[data-stat='area']");
  const stHeight = root.querySelector("[data-stat='height']");
  const stQuotient = root.querySelector("[data-stat='quotient']");

  const T_MAX = 3.6;
  const Y_MAX = 2.2;
  const DEFAULTS = { x: 1.5, h: 0.2 };
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function f(t) {
    return 1 + Math.sin(t);
  }

  function A(x) {
    return x + 1 - Math.cos(x);
  }

  function values() {
    const x = parseFloat(xEl.value);
    const h = parseFloat(hEl.value);
    const height = f(x);
    const quotient = (A(x + h) - A(x)) / h;
    return { x, h, area: A(x), height, quotient };
  }

  function updateStats() {
    const { x, h, area, height, quotient } = values();
    if (xOut) xOut.textContent = x.toFixed(1);
    if (hOut) hOut.textContent = h.toFixed(2);
    if (stX) stX.textContent = x.toFixed(1);
    if (stArea) stArea.textContent = area.toFixed(3);
    if (stHeight) stHeight.textContent = height.toFixed(3);
    if (stQuotient) stQuotient.textContent = quotient.toFixed(3);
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
    const padR = 20;
    const padT = 32;
    const padB = 34;
    geom = {
      w,
      h,
      x0: padL,
      x1: w - padR,
      top: padT,
      bottom: h - padB,
    };
    draw();
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { x, h } = values();
    const { w, h: cH, x0, x1, top, bottom } = geom;
    const tx = (t) => x0 + (t / T_MAX) * (x1 - x0);
    const fy = (v) => bottom - (v / Y_MAX) * (bottom - top);
    const N = 240;

    ctx.clearRect(0, 0, w, cH);

    // 标题
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("累计面积 A(x) 与增量窄条", x0, top - 18);

    // 网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let t = 1; t <= 3; t++) line(tx(t), top, tx(t), bottom);
    for (const v of [0.5, 1, 1.5, 2]) line(x0, fy(v), x1, fy(v));
    ctx.restore();

    // 蓝色累计面积 A(x)
    ctx.beginPath();
    ctx.moveTo(tx(0), fy(0));
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * x;
      ctx.lineTo(tx(t), fy(f(t)));
    }
    ctx.lineTo(tx(x), fy(0));
    ctx.closePath();
    ctx.fillStyle = p.areaFill;
    ctx.fill();

    // 橙色增量窄条 [x, x+h]
    ctx.beginPath();
    ctx.moveTo(tx(x), fy(0));
    for (let i = 0; i <= 60; i++) {
      const t = x + (i / 60) * h;
      ctx.lineTo(tx(t), fy(f(t)));
    }
    ctx.lineTo(tx(x + h), fy(0));
    ctx.closePath();
    ctx.fillStyle = p.stripFill;
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = p.stripLine;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // 曲线 f(t) = 1 + sin t
    ctx.strokeStyle = p.curve;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * T_MAX;
      const px = tx(t);
      const py = fy(f(t));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // 上限 x 处虚线、x+h 处虚线与高度标记
    ctx.save();
    ctx.strokeStyle = p.areaLine;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    line(tx(x), fy(0), tx(x), fy(f(x)));
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = p.stripLine;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    line(tx(x + h), fy(0), tx(x + h), fy(f(x + h)));
    ctx.restore();

    // 坐标轴
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(x0, bottom, x1, bottom);
    line(x0, top, x0, bottom);

    // 刻度
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let t = 0; t <= 3; t++) ctx.fillText(String(t), tx(t), bottom + 7);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [0, 1, 2]) ctx.fillText(String(v), x0 - 7, fy(v));
    ctx.fillStyle = p.muted;
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.fillText("t", x1 - 2, bottom - 12);
    ctx.textAlign = "right";
    ctx.fillText("f", x0 - 7, top - 8);

    // x 处的曲线点
    ctx.fillStyle = p.point;
    ctx.beginPath();
    ctx.arc(tx(x), fy(f(x)), 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  xEl.addEventListener("input", () => {
    updateStats();
    draw();
  });
  hEl.addEventListener("input", () => {
    updateStats();
    draw();
  });

  function reset() {
    xEl.value = String(DEFAULTS.x);
    hEl.value = String(DEFAULTS.h);
    updateStats();
    draw();
  }

  if (resetBtn) resetBtn.addEventListener("click", reset);

  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._accumulationDemo = {
    x: () => values().x,
    h: () => values().h,
    area: () => values().area,
    height: () => values().height,
    quotient: () => values().quotient,
    reset,
    set: (x, h) => {
      xEl.value = String(x);
      hEl.value = String(h);
      updateStats();
      draw();
    },
  };
}
