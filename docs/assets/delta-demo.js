// 交互演示：δ 函数的矩形近似与筛选性质
// 调节窗口宽度 ε 与取样位置 t0，观察 f(t) 在窗口内的平均值趋于 f(t0)。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.5)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "rgba(232, 244, 255, 0.9)",
    curve: "#4cc9f0",
    windowFill: "rgba(255, 183, 3, 0.14)",
    windowStroke: "rgba(255, 183, 3, 0.55)",
    average: "#ffb703",
    target: "rgba(139, 160, 192, 0.95)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    text: "rgba(31, 41, 55, 0.9)",
    curve: "#0e7490",
    windowFill: "rgba(180, 83, 9, 0.10)",
    windowStroke: "rgba(180, 83, 9, 0.55)",
    average: "#b45309",
    target: "rgba(107, 114, 128, 0.95)",
  },
};

export function initDeltaDemo(root) {
  const canvas = root.querySelector("#delta-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const epsEl = root.querySelector("[data-ctrl='eps']");
  const t0El = root.querySelector("[data-ctrl='t0']");
  const epsOut = root.querySelector("[data-out='eps']");
  const t0Out = root.querySelector("[data-out='t0']");
  const resetBtn = root.querySelector(".delta-reset");
  const stWidth = root.querySelector("[data-stat='width']");
  const stIntegral = root.querySelector("[data-stat='integral']");
  const stTarget = root.querySelector("[data-stat='target']");
  const stError = root.querySelector("[data-stat='error']");

  const DEFAULTS = { eps: 0.5, t0: 1 };
  const X_MIN = -3.2;
  const X_MAX = 3.2;
  const Y_MIN = 0.2;
  const Y_MAX = 1.8;
  const TAU = Math.PI * 2;
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function values() {
    const eps = parseFloat(epsEl.value);
    const t0 = parseFloat(t0El.value);
    const target = f(t0);
    // (1/(2ε)) ∫_{t0-ε}^{t0+ε} (1 + 0.5 cos 2t) dt 的解析结果
    const integral = 1 + 0.5 * Math.cos(2 * t0) * Math.sin(2 * eps) / (2 * eps);
    return { eps, t0, integral, target };
  }

  function f(t) {
    return 1 + 0.5 * Math.cos(2 * t);
  }

  function updateStats() {
    const { eps, integral, target } = values();
    if (epsOut) epsOut.textContent = eps.toFixed(2);
    if (t0Out) t0Out.textContent = parseFloat(t0El.value).toFixed(1);
    if (stWidth) stWidth.textContent = (2 * eps).toFixed(2);
    if (stIntegral) stIntegral.textContent = integral.toFixed(3);
    if (stTarget) stTarget.textContent = target.toFixed(3);
    if (stError) stError.textContent = Math.abs(integral - target).toFixed(3);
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
    geom = {
      w,
      h,
      padL: 46,
      padR: 22,
      padT: 30,
      padB: 34,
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
    const { eps, t0, integral, target } = values();
    const { w, h, padL, padR, padT, padB } = geom;
    const x0 = padL;
    const x1 = w - padR;
    const top = padT;
    const bottom = h - padB;
    const tx = (t) => x0 + ((t - X_MIN) / (X_MAX - X_MIN)) * (x1 - x0);
    const ty = (v) => bottom - ((v - Y_MIN) / (Y_MAX - Y_MIN)) * (bottom - top);

    ctx.clearRect(0, 0, w, h);

    // 面板标题
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("时域：f(t) 与窗口内平均值", x0, top - 20);

    // 网格与刻度
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let t = -3; t <= 3; t++) {
      line(tx(t), top, tx(t), bottom);
    }
    for (const v of [0.5, 1, 1.5]) {
      line(x0, ty(v), x1, ty(v));
    }
    ctx.restore();

    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(x0, bottom, x1, bottom);
    ctx.strokeStyle = p.axis;
    line(x0, top, x0, bottom);

    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let t = -3; t <= 3; t++) {
      const x = tx(t);
      line(x, bottom - 4, x, bottom + 4);
      ctx.fillText(String(t), x, bottom + 7);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [0.5, 1, 1.5]) {
      ctx.fillText(v.toFixed(1), x0 - 7, ty(v));
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = p.muted;
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("t", x1 - 2, bottom - 12);
    ctx.fillText("f", x0 - 7, top + 2);

    // 积分窗口
    const bandL = tx(t0 - eps);
    const bandR = tx(t0 + eps);
    ctx.fillStyle = p.windowFill;
    ctx.fillRect(bandL, top, bandR - bandL, bottom - top);
    ctx.save();
    ctx.strokeStyle = p.windowStroke;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    line(bandL, top, bandL, bottom);
    line(bandR, top, bandR, bottom);
    ctx.restore();

    // 真值水平线 f(t0)
    ctx.save();
    ctx.strokeStyle = p.target;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([5, 4]);
    line(x0, ty(target), x1, ty(target));
    ctx.restore();

    // f(t) 曲线
    ctx.strokeStyle = p.curve;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const N = 360;
    for (let i = 0; i <= N; i++) {
      const t = X_MIN + (i / N) * (X_MAX - X_MIN);
      const x = tx(t);
      const y = ty(f(t));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 窗口内平均值线段
    ctx.strokeStyle = p.average;
    ctx.lineWidth = 3;
    line(bandL, ty(integral), bandR, ty(integral));
    ctx.fillStyle = p.average;
    ctx.beginPath();
    ctx.arc(tx(t0), ty(integral), 3.5, 0, TAU);
    ctx.fill();

    // 取样点与真值标记
    ctx.strokeStyle = p.target;
    ctx.lineWidth = 1.2;
    line(tx(t0), bottom, tx(t0), top);
    ctx.fillStyle = p.target;
    ctx.beginPath();
    ctx.arc(tx(t0), ty(target), 3.2, 0, TAU);
    ctx.fill();

    // 图中直方标注：窗口宽度
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.average;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(`2ε = ${(2 * eps).toFixed(2)}`, tx(t0), top - 5);
  }

  epsEl.addEventListener("input", () => {
    updateStats();
    draw();
  });
  t0El.addEventListener("input", () => {
    updateStats();
    draw();
  });

  function reset() {
    epsEl.value = String(DEFAULTS.eps);
    t0El.value = String(DEFAULTS.t0);
    updateStats();
    draw();
  }

  if (resetBtn) resetBtn.addEventListener("click", reset);

  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._deltaDemo = {
    eps: () => values().eps,
    t0: () => values().t0,
    integral: () => values().integral,
    target: () => values().target,
    reset,
    set: (eps, t0) => {
      epsEl.value = String(eps);
      t0El.value = String(t0);
      updateStats();
      draw();
    },
  };
}
