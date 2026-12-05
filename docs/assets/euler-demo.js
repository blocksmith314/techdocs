// 交互演示：复平面上的单位圆与欧拉公式
// 拖动角度 θ，观察 e^{jθ} 的实部/虚部投影；纯 Canvas，无依赖。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.45)",
    grid: "rgba(139, 160, 192, 0.10)",
    circle: "rgba(139, 160, 192, 0.40)",
    text: "rgba(232, 244, 255, 0.9)",
    muted: "rgba(139, 160, 192, 0.9)",
    vec: "#4cc9f0",
    proj: "rgba(232, 244, 255, 0.5)",
    projDot: "rgba(232, 244, 255, 0.9)",
    arc: "rgba(232, 244, 255, 0.35)",
    labelBg: "rgba(11, 16, 32, 0.86)",
    labelBorder: "rgba(139, 160, 192, 0.35)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.38)",
    grid: "rgba(31, 41, 55, 0.08)",
    circle: "rgba(31, 41, 55, 0.35)",
    text: "rgba(31, 41, 55, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    vec: "#0e7490",
    proj: "rgba(31, 41, 55, 0.45)",
    projDot: "rgba(31, 41, 55, 0.8)",
    arc: "rgba(31, 41, 55, 0.3)",
    labelBg: "rgba(255, 253, 248, 0.92)",
    labelBorder: "rgba(31, 41, 55, 0.22)",
  },
};

export function initEulerDemo(root) {
  const canvas = root.querySelector("#euler-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const thetaEl = root.querySelector("[data-ctrl='theta']");
  const thetaOut = root.querySelector("[data-out='theta']");
  const resetBtn = root.querySelector(".euler-reset");
  const stTheta = root.querySelector("[data-stat='theta']");
  const stCos = root.querySelector("[data-stat='cos']");
  const stSin = root.querySelector("[data-stat='sin']");
  const stMag = root.querySelector("[data-stat='mag']");

  const TAU = Math.PI * 2;
  const DEFAULTS = { theta: 60 };
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function updateStats() {
    const deg = parseFloat(thetaEl.value);
    const rad = (deg * Math.PI) / 180;
    if (thetaOut) thetaOut.textContent = `${Math.round(deg)}°`;
    if (stTheta) stTheta.textContent = `${Math.round(deg)}°`;
    const fmt = (v) => (Math.abs(v) < 0.0005 ? "0.000" : v.toFixed(3));
    if (stCos) stCos.textContent = fmt(Math.cos(rad));
    if (stSin) stSin.textContent = fmt(Math.sin(rad));
    if (stMag) stMag.textContent = "1.000";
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
    const r = Math.min(w * 0.30, h * 0.40);
    geom = { w, h, cx: w / 2, cy: h / 2, r };
    draw();
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function arrowHead(x, y, angle, size, color) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - size * Math.cos(angle - 0.42), y - size * Math.sin(angle - 0.42));
    ctx.lineTo(x - size * Math.cos(angle + 0.42), y - size * Math.sin(angle + 0.42));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function label(text, x, y, color, align) {
    ctx.save();
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    const tw = ctx.measureText(text).width;
    const padX = 5;
    const boxW = tw + padX * 2;
    let bx = align === "center" ? x - boxW / 2 : align === "right" ? x - boxW : x;
    bx = Math.max(4, Math.min(geom.w - boxW - 4, bx));
    const by = Math.max(4, Math.min(geom.h - 22, y - 13));
    ctx.fillStyle = palette().labelBg;
    ctx.fillRect(bx, by, boxW, 18);
    ctx.strokeStyle = palette().labelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, boxW, 18);
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, bx + padX, by + 10);
    ctx.restore();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h, cx, cy, r } = geom;
    ctx.clearRect(0, 0, w, h);

    // 坐标轴
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(0, cy, w, cy);
    line(cx, 0, cx, h);
    arrowHead(w - 4, cy, 0, 8, p.axis);
    arrowHead(cx, 4, -Math.PI / 2, 8, p.axis);
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Re", w - 28, cy - 14);
    ctx.fillText("Im", cx + 12, 14);

    // 单位圆
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.strokeStyle = p.circle;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 刻度
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    ctx.fillText("1", cx + r, cy + 16);
    ctx.fillText("-1", cx - r, cy + 16);
    ctx.fillText("j", cx + 16, cy - r);
    ctx.fillText("-j", cx + 18, cy + r);

    const deg = parseFloat(thetaEl.value);
    const rad = (deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const px = cx + cos * r;
    const py = cy - sin * r;

    // 投影
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = p.proj;
    ctx.lineWidth = 1.3;
    line(px, py, px, cy);
    line(px, py, cx, py);
    ctx.restore();
    ctx.fillStyle = p.projDot;
    ctx.beginPath();
    ctx.arc(px, cy, 3, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, py, 3, 0, TAU);
    ctx.fill();

    // 旋转向量
    ctx.strokeStyle = p.vec;
    ctx.lineWidth = 2.6;
    line(cx, cy, px, py);
    arrowHead(px, py, Math.atan2(py - cy, px - cx), 10, p.vec);
    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, TAU);
    ctx.fillStyle = p.vec;
    ctx.fill();

    // 夹角弧线
    if (deg > 2 && deg < 358) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.22, 0, -rad, true);
      ctx.strokeStyle = p.arc;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      const mid = -rad / 2;
      label("θ", cx + Math.cos(mid) * r * 0.31, cy + Math.sin(mid) * r * 0.31, p.muted, "center");
    }

    // 投影标签：放在远离坐标刻度的一侧
    if (Math.abs(cos) > 0.12) {
      label("cos θ", px, cy + 36, p.projDot, "center");
    }
    if (Math.abs(sin) > 0.12) {
      const align = cos > 0.05 ? "right" : cos < -0.05 ? "left" : "right";
      const lx = align === "right" ? cx - 10 : cx + 10;
      label("sin θ", lx, py, p.projDot, align);
    }

    // 点的标签
    const lx = px + 12;
    const ly = py - 14;
    label("e^(jθ)", lx + (lx > w - 70 ? -48 : 0), ly, p.vec, "left");
  }

  thetaEl.addEventListener("input", () => {
    updateStats();
    draw();
  });
  updateStats();

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      thetaEl.value = String(DEFAULTS.theta);
      updateStats();
      draw();
    });
  }

  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._eulerDemo = {
    theta: () => parseFloat(thetaEl.value),
    reset: () => {
      thetaEl.value = String(DEFAULTS.theta);
      updateStats();
      draw();
    },
  };
}
