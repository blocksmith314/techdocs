// 交互演示：极坐标与直角坐标
// 拖动点 P，或用滑块/方向键调整极径 r 与极角 θ，观察 (r,θ) 与 (x,y) 的对应关系。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.5)",
    grid: "rgba(139, 160, 192, 0.12)",
    ringLabel: "rgba(139, 160, 192, 0.75)",
    text: "rgba(232, 244, 255, 0.9)",
    muted: "rgba(139, 160, 192, 0.9)",
    vec: "#4cc9f0",
    proj: "rgba(232, 244, 255, 0.5)",
    projDot: "rgba(232, 244, 255, 0.9)",
    arc: "#ffb703",
    point: "#ffb703",
    labelBg: "rgba(11, 16, 32, 0.86)",
    labelBorder: "rgba(139, 160, 192, 0.35)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    ringLabel: "rgba(107, 114, 128, 0.9)",
    text: "rgba(31, 41, 55, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    vec: "#0e7490",
    proj: "rgba(31, 41, 55, 0.45)",
    projDot: "rgba(31, 41, 55, 0.8)",
    arc: "#b45309",
    point: "#b45309",
    labelBg: "rgba(255, 253, 248, 0.92)",
    labelBorder: "rgba(31, 41, 55, 0.22)",
  },
};

export function initPolarDemo(root) {
  const canvas = root.querySelector("#polar-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const rEl = root.querySelector("[data-ctrl='r']");
  const thetaEl = root.querySelector("[data-ctrl='theta']");
  const rOut = root.querySelector("[data-out='r']");
  const thetaOut = root.querySelector("[data-out='theta']");
  const resetBtn = root.querySelector(".polar-reset");
  const stR = root.querySelector("[data-stat='r']");
  const stTheta = root.querySelector("[data-stat='theta']");
  const stX = root.querySelector("[data-stat='x']");
  const stY = root.querySelector("[data-stat='y']");

  const TAU = Math.PI * 2;
  const R_MIN = 0.5;
  const R_MAX = 3;
  const DEFAULTS = { r: 2, theta: 60 };
  let geom = null;
  let dragging = false;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function values() {
    const r = parseFloat(rEl.value);
    const deg = parseFloat(thetaEl.value);
    const rad = (deg * Math.PI) / 180;
    return { r, deg, rad, x: r * Math.cos(rad), y: r * Math.sin(rad) };
  }

  function fmt(v) {
    return Math.abs(v) < 0.0005 ? "0.000" : v.toFixed(3);
  }

  function updateStats() {
    const { r, deg, x, y } = values();
    if (rOut) rOut.textContent = r.toFixed(1);
    if (thetaOut) thetaOut.textContent = `${Math.round(deg)}°`;
    if (stR) stR.textContent = r.toFixed(2);
    if (stTheta) stTheta.textContent = `${Math.round(deg)}°`;
    if (stX) stX.textContent = fmt(x);
    if (stY) stY.textContent = fmt(y);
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
    const unit = Math.min(w, h) * 0.135;
    geom = { w, h, cx: w / 2, cy: h / 2, unit };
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
    const { w, h, cx, cy, unit } = geom;
    ctx.clearRect(0, 0, w, h);

    // 极坐标网格：同心圆与 30° 辐条
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let k = 1; k <= R_MAX; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy, k * unit, 0, TAU);
      ctx.stroke();
    }
    for (let deg = 0; deg < 360; deg += 30) {
      const rad = (deg * Math.PI) / 180;
      line(
        cx,
        cy,
        cx + Math.cos(rad) * R_MAX * unit,
        cy - Math.sin(rad) * R_MAX * unit
      );
    }
    ctx.restore();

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
    ctx.fillText("x", w - 18, cy - 14);
    ctx.fillText("y", cx + 12, 14);
    ctx.fillText("O", cx - 16, cy + 15);

    // 坐标轴刻度与数值
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1;
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.ringLabel;
    for (let k = -R_MAX; k <= R_MAX; k++) {
      if (k === 0) continue;
      const x = cx + k * unit;
      const y = cy - k * unit;
      line(x, cy - 4, x, cy + 4);
      line(cx - 4, y, cx + 4, y);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let k = -R_MAX; k <= R_MAX; k++) {
      if (k === 0) continue;
      ctx.fillText(String(k), cx + k * unit, cy + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let k = -R_MAX; k <= R_MAX; k++) {
      if (k === 0) continue;
      ctx.fillText(String(k), cx - 7, cy - k * unit);
    }

    const { r, deg, rad, x, y } = values();
    const px = cx + x * unit;
    const py = cy - y * unit;

    // 投影
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = p.proj;
    ctx.lineWidth = 1.3;
    line(px, py, px, cy);
    line(px, py, cx, py);
    ctx.restore();
    ctx.fillStyle = p.projDot;
    for (const [dx, dy] of [[px, cy], [cx, py]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 3, 0, TAU);
      ctx.fill();
    }

    // 极径
    ctx.strokeStyle = p.vec;
    ctx.lineWidth = 2.6;
    line(cx, cy, px, py);
    arrowHead(px, py, Math.atan2(py - cy, px - cx), 10, p.vec);

    // 夹角弧线
    if (deg > 2 && deg < 358) {
      const arcR = Math.min(42, Math.max(26, r * unit * 0.32));
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, 0, -rad, true);
      ctx.strokeStyle = p.arc;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      const mid = -rad / 2;
      label(
        "θ",
        cx + Math.cos(mid) * (arcR + 10),
        cy + Math.sin(mid) * (arcR + 10),
        p.arc,
        "center"
      );
    }

    // 点 P
    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, TAU);
    ctx.fillStyle = p.point;
    ctx.fill();

    // 标签
    label("P", px + 12, py - 14, p.point, "left");
    const midR = 0.56;
    label("r", cx + x * unit * midR + 10, cy - y * unit * midR - 10, p.vec, "left");
    if (Math.abs(x) > 0.08) {
      label("x", px, cy + 36, p.projDot, "center");
    }
    if (Math.abs(y) > 0.08) {
      label("y", cx - 30, py, p.projDot, "right");
    }
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function setFromPointer(sx, sy) {
    if (!geom) return;
    const dx = (sx - geom.cx) / geom.unit;
    const dy = (geom.cy - sy) / geom.unit;
    const r = clamp(Math.hypot(dx, dy), R_MIN, R_MAX);
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    deg = Math.round(deg) % 360;
    rEl.value = (Math.round(r * 10) / 10).toFixed(1);
    thetaEl.value = String(deg);
    updateStats();
    draw();
  }

  function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { sx: e.clientX - rect.left, sy: e.clientY - rect.top };
  }

  canvas.addEventListener("pointerdown", (e) => {
    const { sx, sy } = pointerPos(e);
    dragging = true;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
    setFromPointer(sx, sy);
    e.preventDefault();
  });

  canvas.addEventListener("pointermove", (e) => {
    const { sx, sy } = pointerPos(e);
    if (dragging) {
      setFromPointer(sx, sy);
      return;
    }
    canvas.style.cursor = "crosshair";
  });

  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    canvas.style.cursor = "crosshair";
    if (e.pointerId !== undefined && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("pointerleave", () => {
    if (!dragging) canvas.style.cursor = "crosshair";
  });

  // 键盘微调：左右调 θ，上下调 r
  canvas.addEventListener("keydown", (e) => {
    const thetaStep = e.shiftKey ? 15 : 5;
    const rStep = e.shiftKey ? 0.5 : 0.1;
    let r = parseFloat(rEl.value);
    let deg = parseFloat(thetaEl.value);
    let handled = true;
    switch (e.key) {
      case "ArrowLeft":
        deg -= thetaStep;
        break;
      case "ArrowRight":
        deg += thetaStep;
        break;
      case "ArrowUp":
        r += rStep;
        break;
      case "ArrowDown":
        r -= rStep;
        break;
      default:
        handled = false;
    }
    if (!handled) return;
    r = clamp(Math.round(r * 10) / 10, R_MIN, R_MAX);
    deg = ((Math.round(deg) % 360) + 360) % 360;
    rEl.value = r.toFixed(1);
    thetaEl.value = String(deg);
    updateStats();
    draw();
    e.preventDefault();
  });

  rEl.addEventListener("input", () => {
    updateStats();
    draw();
  });
  thetaEl.addEventListener("input", () => {
    updateStats();
    draw();
  });

  function reset() {
    rEl.value = String(DEFAULTS.r);
    thetaEl.value = String(DEFAULTS.theta);
    updateStats();
    draw();
  }

  if (resetBtn) resetBtn.addEventListener("click", reset);

  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._polarDemo = {
    r: () => values().r,
    theta: () => values().deg,
    x: () => values().x,
    y: () => values().y,
    reset,
    set: (r, deg) => {
      rEl.value = clamp(r, R_MIN, R_MAX).toFixed(1);
      thetaEl.value = String(((Math.round(deg) % 360) + 360) % 360);
      updateStats();
      draw();
    },
  };
}
