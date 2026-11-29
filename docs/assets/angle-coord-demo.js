// 交互演示：单位圆上的角度、坐标，以及到坐标轴的垂线
// 拖动圆上的点或使用角度滑块；显示 θ、cosθ、sinθ 与两条投影虚线。

const PALETTES = {
  dark: {
    grid: "rgba(139, 160, 192, 0.10)",
    axis: "rgba(139, 160, 192, 0.45)",
    text: "rgba(232, 244, 255, 0.85)",
    muted: "rgba(139, 160, 192, 0.92)",
    vec: "#4cc9f0",
    perp: "#35d07f",
    triFill: "rgba(76, 201, 240, 0.08)",
    labelBg: "rgba(11, 16, 32, 0.88)",
    labelBorder: "rgba(139, 160, 192, 0.45)",
    pointBg: "#0b1020",
  },
  light: {
    grid: "rgba(31, 41, 55, 0.09)",
    axis: "rgba(31, 41, 55, 0.38)",
    text: "rgba(31, 41, 55, 0.85)",
    muted: "rgba(107, 114, 128, 0.95)",
    vec: "#0e7490",
    perp: "#15803d",
    triFill: "rgba(14, 116, 144, 0.07)",
    labelBg: "rgba(255, 253, 248, 0.93)",
    labelBorder: "rgba(31, 41, 55, 0.25)",
    pointBg: "#fffdf8",
  },
};

export function initAngleDemo(root) {
  const canvas = root.querySelector("#angle-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const slider = root.querySelector("[data-ctrl='theta']");
  const out = root.querySelector("[data-out='theta']");
  const resetBtn = root.querySelector(".angle-reset");
  const stDeg = root.querySelector("[data-stat='deg']");
  const stRad = root.querySelector("[data-stat='rad']");
  const stX = root.querySelector("[data-stat='x']");
  const stY = root.querySelector("[data-stat='y']");

  const TAU = Math.PI * 2;
  const DEFAULT_DEG = 40;
  let theta = (DEFAULT_DEG * Math.PI) / 180;
  let geom = null;
  let dragging = false;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function roundRectPath(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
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

  function drawPointLabel(px, py, text, p) {
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    const tw = ctx.measureText(text).width;
    const padX = 6;
    const boxW = tw + padX * 2;
    const boxH = 20;

    let align = px >= geom.ox ? "left" : "right";
    let tx = align === "left" ? px + 13 : px - 13;
    let ty = py - 16;
    let bx = align === "left" ? tx - padX : tx - tw - padX;

    if (bx < 4) {
      bx = 4;
      tx = bx + padX;
      align = "left";
    } else if (bx + boxW > geom.w - 4) {
      bx = geom.w - 4 - boxW;
      tx = bx + boxW - padX;
      align = "right";
    }
    if (ty - boxH + 2 < 0) ty = boxH + 4;

    ctx.save();
    ctx.fillStyle = p.labelBg;
    roundRectPath(bx, ty - boxH + 2, boxW, boxH, 5);
    ctx.fill();
    ctx.strokeStyle = p.labelBorder;
    ctx.lineWidth = 1;
    roundRectPath(bx, ty - boxH + 2, boxW, boxH, 5);
    ctx.stroke();

    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = p.text;
    ctx.fillText(text, tx, ty - boxH / 2 + 3);
    ctx.restore();
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const scale = Math.min(w * 0.27, (h / 2 - 44) / 1.38);
    geom = { w, h, scale, ox: w / 2, oy: h / 2 };
    draw();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h, scale, ox, oy } = geom;
    const X = (x) => ox + x * scale;
    const Y = (y) => oy - y * scale;

    ctx.clearRect(0, 0, w, h);

    // 网格
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.grid;
    for (let v = -1.5; v <= 1.5 + 1e-9; v += 0.5) {
      if (Math.abs(v) < 1e-9) continue;
      line(X(v), Y(-1.38), X(v), Y(1.38));
      line(X(-1.38), Y(v), X(1.38), Y(v));
    }

    // 坐标轴
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(X(-1.42), Y(0), X(1.42), Y(0));
    line(X(0), Y(-1.42), X(0), Y(1.42));
    arrowHead(X(1.42), Y(0), 0, 8, p.axis);
    arrowHead(X(0), Y(1.42), -Math.PI / 2, 8, p.axis);

    ctx.font = "10.5px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.fillText("x", X(1.42) + 6, Y(0) + 4);
    ctx.textAlign = "center";
    ctx.fillText("y", X(0), Y(1.42) - 8);
    for (const v of [-1, 1]) {
      ctx.fillText(String(v), X(v), Y(0) + 14);
      ctx.textAlign = "right";
      ctx.fillText(String(v), X(0) - 6, Y(v) + 3.5);
      ctx.textAlign = "center";
    }

    // 单位圆
    ctx.beginPath();
    ctx.arc(ox, oy, scale, 0, TAU);
    ctx.strokeStyle = p.axis;
    ctx.stroke();

    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const px = X(c);
    const py = Y(s);

    // 直角三角形填充
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(px, oy);
    ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fillStyle = p.triFill;
    ctx.fill();

    // 角度弧与度数
    const ang = theta;
    const arcR = 32;
    ctx.beginPath();
    ctx.arc(ox, oy, arcR, 0, -ang, true);
    ctx.strokeStyle = p.vec;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const mid = -ang / 2;
    ctx.font = "600 11.5px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    ctx.fillText("θ", ox + Math.cos(mid) * (arcR + 14), oy + Math.sin(mid) * (arcR + 14));

    // 到两轴的垂线
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = p.perp;
    ctx.lineWidth = 1.4;
    line(px, py, px, oy);
    line(px, py, ox, py);
    ctx.setLineDash([]);

    // 垂足
    for (const pt of [[px, oy], [ox, py]]) {
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 3, 0, TAU);
      ctx.fillStyle = p.perp;
      ctx.fill();
    }

    // 投影数值
    ctx.font = "10.5px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    ctx.fillText(c.toFixed(2), px, oy + 28);
    ctx.textAlign = "right";
    ctx.fillText(s.toFixed(2), ox - 8, py - 6);

    // 半径
    ctx.save();
    ctx.strokeStyle = p.vec;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = p.vec;
    ctx.shadowBlur = 9;
    line(ox, oy, px, py);
    ctx.restore();

    // 点
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, TAU);
    ctx.fillStyle = p.pointBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.vec;
    ctx.stroke();

    // 坐标标签
    drawPointLabel(px, py, `(${c.toFixed(2)}, ${s.toFixed(2)})`, p);

    // 标题
    ctx.font = "600 12.5px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillStyle = p.text;
    ctx.textAlign = "left";
    ctx.fillText("单位圆：角度 θ 与投影", 12, 20);
  }

  function updateStats() {
    const deg = (theta * 180) / Math.PI;
    if (stDeg) stDeg.textContent = `${deg.toFixed(0)}°`;
    if (stRad) stRad.textContent = `${theta.toFixed(2)} rad`;
    if (stX) stX.textContent = Math.cos(theta).toFixed(2);
    if (stY) stY.textContent = Math.sin(theta).toFixed(2);
    if (out) out.textContent = `${Math.round(deg)}°`;
    if (slider) slider.value = String(Math.min(360, Math.round(deg)));
  }

  function setTheta(rad) {
    theta = ((rad % TAU) + TAU) % TAU;
    draw();
    updateStats();
  }

  slider.addEventListener("input", () => {
    theta = (parseFloat(slider.value) * Math.PI) / 180;
    if (theta > TAU) theta = TAU;
    draw();
    updateStats();
  });

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      theta = (DEFAULT_DEG * Math.PI) / 180;
      draw();
      updateStats();
    });
  }

  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function pointPos() {
    if (!geom) return null;
    return {
      x: geom.ox + Math.cos(theta) * geom.scale,
      y: geom.oy - Math.sin(theta) * geom.scale,
    };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!geom) return;
    const pt = canvasPoint(e);
    const q = pointPos();
    if (!q || Math.hypot(pt.x - q.x, pt.y - q.y) > 24) return;
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
    e.preventDefault();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!geom) return;
    const pt = canvasPoint(e);

    if (dragging) {
      const raw = Math.atan2(geom.oy - pt.y, pt.x - geom.ox);
      setTheta(raw);
      return;
    }

    const q = pointPos();
    canvas.style.cursor = q && Math.hypot(pt.x - q.x, pt.y - q.y) <= 24 ? "grab" : "default";
  });

  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    canvas.style.cursor = "grab";
    if (e.pointerId !== undefined && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("pointerleave", () => {
    if (!dragging) canvas.style.cursor = "default";
  });

  root._angleDemo = {
    theta: () => theta,
    point: () => pointPos(),
    pointAt: (deg) => {
      if (!geom) return null;
      const a = (deg * Math.PI) / 180;
      return {
        x: geom.ox + Math.cos(a) * geom.scale,
        y: geom.oy - Math.sin(a) * geom.scale,
      };
    },
  };

  window.addEventListener("theme-change", () => draw());
  new ResizeObserver(resize).observe(canvas);

  updateStats();
  resize();
}

