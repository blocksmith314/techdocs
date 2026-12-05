// 交互演示：三维叉积与右手定则
// 鼠标/触屏拖动旋转视角，方向键微调，重置按钮恢复初始视角。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    text: "rgba(232, 244, 255, 0.9)",
    muted: "rgba(139, 160, 192, 0.9)",
    a: "#4cc9f0",
    b: "#ffb703",
    c: "#35d07f",
    planeFill: "rgba(76, 201, 240, 0.10)",
    planeStroke: "rgba(76, 201, 240, 0.45)",
    rule: "rgba(232, 244, 255, 0.45)",
    labelBg: "rgba(11, 16, 32, 0.84)",
    labelBorder: "rgba(139, 160, 192, 0.35)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.40)",
    text: "rgba(31, 41, 55, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    a: "#0e7490",
    b: "#b45309",
    c: "#15803d",
    planeFill: "rgba(14, 116, 144, 0.08)",
    planeStroke: "rgba(14, 116, 144, 0.4)",
    rule: "rgba(31, 41, 55, 0.45)",
    labelBg: "rgba(255, 253, 248, 0.9)",
    labelBorder: "rgba(31, 41, 55, 0.2)",
  },
};

export function initCross3dDemo(root) {
  const canvas = root.querySelector("#cross3d-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const resetBtn = root.querySelector(".cross3d-reset");
  const aLenEl = root.querySelector("[data-ctrl='aLen']");
  const bLenEl = root.querySelector("[data-ctrl='bLen']");
  const thetaEl = root.querySelector("[data-ctrl='theta']");
  const aLenOut = root.querySelector("[data-out='aLen']");
  const bLenOut = root.querySelector("[data-out='bLen']");
  const thetaOut = root.querySelector("[data-out='theta']");
  const stCross = root.querySelector("[data-stat='cross']");
  const stMag = root.querySelector("[data-stat='mag']");

  const TAU = Math.PI * 2;
  const V = {
    a: { x: 0, y: 0, z: 0 },
    b: { x: 0, y: 0, z: 0 },
    sum: { x: 0, y: 0, z: 0 },
    c: { x: 0, y: 0, z: 0 },
  };

  const AXIS = 3.2;
  const YAW = -0.62;
  const PITCH = 0.52;
  const A_BASE = (15 * Math.PI) / 180;
  const DEFAULTS = { aLen: 1.8, bLen: 1.7, theta: 60 };
  let geom = null;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function applySliders() {
    const aLen = parseFloat(aLenEl.value);
    const bLen = parseFloat(bLenEl.value);
    const theta = (parseFloat(thetaEl.value) * Math.PI) / 180;
    const bAng = A_BASE + theta;
    V.a = { x: aLen * Math.cos(A_BASE), y: aLen * Math.sin(A_BASE), z: 0 };
    V.b = { x: bLen * Math.cos(bAng), y: bLen * Math.sin(bAng), z: 0 };
    V.sum = { x: V.a.x + V.b.x, y: V.a.y + V.b.y, z: 0 };
    V.c = {
      x: V.a.y * V.b.z - V.a.z * V.b.y,
      y: V.a.z * V.b.x - V.a.x * V.b.z,
      z: V.a.x * V.b.y - V.a.y * V.b.x,
    };
    if (Math.abs(V.c.z) < 1e-9) V.c.z = 0;
    if (aLenOut) aLenOut.textContent = aLen.toFixed(2);
    if (bLenOut) bLenOut.textContent = bLen.toFixed(2);
    if (thetaOut) thetaOut.textContent = `${Math.round(parseFloat(thetaEl.value))}°`;
    if (stCross) stCross.textContent = `(0, 0, ${V.c.z.toFixed(2)})`;
    if (stMag) stMag.textContent = Math.abs(V.c.z).toFixed(2);
  }

  function rawProject(p) {
    const cy = Math.cos(YAW);
    const sy = Math.sin(YAW);
    const x1 = p.x * cy - p.y * sy;
    const y1 = p.x * sy + p.y * cy;
    const cp = Math.cos(PITCH);
    const sp = Math.sin(PITCH);
    return { x: x1, y: -y1 * sp - p.z * cp };
  }

  function project(p) {
    const r = rawProject(p);
    return {
      x: geom.cx + r.x * geom.scale,
      y: geom.cy + r.y * geom.scale,
    };
  }

  // 用允许范围内的最坏情况预计算固定视野，保证调整参数时原点不动
  function computeViewBounds() {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const add = (p) => {
      const r = rawProject(p);
      minX = Math.min(minX, r.x);
      maxX = Math.max(maxX, r.x);
      minY = Math.min(minY, r.y);
      maxY = Math.max(maxY, r.y);
    };
    add({ x: 0, y: 0, z: 0 });
    add({ x: AXIS, y: 0, z: 0 });
    add({ x: 0, y: AXIS, z: 0 });
    add({ x: 0, y: 0, z: AXIS });
    const aLen = 1.8;
    const bLen = 1.8;
    for (let deg = 0; deg <= 360; deg += 5) {
      const bAng = A_BASE + (deg * Math.PI) / 180;
      const ax = aLen * Math.cos(A_BASE);
      const ay = aLen * Math.sin(A_BASE);
      const bx = bLen * Math.cos(bAng);
      const by = bLen * Math.sin(bAng);
      add({ x: ax, y: ay, z: 0 });
      add({ x: bx, y: by, z: 0 });
      add({ x: ax + bx, y: ay + by, z: 0 });
      add({ x: 0, y: 0, z: ax * by - ay * bx });
    }
    return { minX, maxX, minY, maxY };
  }

  const VIEW_BOUNDS = computeViewBounds();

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
    const pad = 32;
    const b = VIEW_BOUNDS;
    const scale = Math.min(
      (w - pad * 2) / Math.max(0.001, b.maxX - b.minX),
      (h - pad * 2) / Math.max(0.001, b.maxY - b.minY)
    );
    geom = {
      w,
      h,
      scale,
      cx: w / 2 - ((b.minX + b.maxX) / 2) * scale,
      cy: h / 2 - ((b.minY + b.maxY) / 2) * scale,
    };
    draw();
  }

  function line(a, b, color, width, dash) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash || []);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  function arrowHead(from, to, color, size) {
    const ang = Math.atan2(to.y - from.y, to.x - from.x);
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - size * Math.cos(ang - 0.4), to.y - size * Math.sin(ang - 0.4));
    ctx.lineTo(to.x - size * Math.cos(ang + 0.4), to.y - size * Math.sin(ang + 0.4));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function arrow(from, to, color, width, head) {
    line(from, to, color, width);
    arrowHead(from, to, color, head);
  }

  function label(text, p, color, dx, dy) {
    ctx.save();
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    const tw = ctx.measureText(text).width;
    const padX = 5;
    const boxW = tw + padX * 2;
    let align = "left";
    let x = p.x + dx;
    if (x + boxW > geom.w - 6) {
      x = p.x - dx;
      align = "right";
    }
    if (align === "right" && x - boxW < 6) x = 6 + boxW;
    let y = clamp(p.y + dy, 16, geom.h - 8);
    ctx.fillStyle = palette().labelBg;
    ctx.fillRect(align === "left" ? x - padX : x - boxW + padX, y - 13, boxW, 18);
    ctx.strokeStyle = palette().labelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(align === "left" ? x - padX : x - boxW + padX, y - 13, boxW, 18);
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.fillText(text, x, y - 3);
    ctx.restore();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    ctx.clearRect(0, 0, geom.w, geom.h);

    const O = project({ x: 0, y: 0, z: 0 });

    // 坐标轴
    const axisX = project({ x: AXIS, y: 0, z: 0 });
    const axisY = project({ x: 0, y: AXIS, z: 0 });
    const axisZ = project({ x: 0, y: 0, z: AXIS });
    arrow(O, axisX, p.axis, 1.2, 6);
    arrow(O, axisY, p.axis, 1.2, 6);
    arrow(O, axisZ, p.axis, 1.2, 6);

    // a、b 张成的平行四边形
    const pa = project(V.a);
    const pb = project(V.b);
    const ps = project(V.sum);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(O.x, O.y);
    ctx.lineTo(pa.x, pa.y);
    ctx.lineTo(ps.x, ps.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.closePath();
    ctx.fillStyle = p.planeFill;
    ctx.fill();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = p.planeStroke;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    // 右手定则的旋转方向弧线
    let aAng = Math.atan2(V.a.y, V.a.x);
    let bAng = Math.atan2(V.b.y, V.b.x);
    let sweep = bAng - aAng;
    while (sweep > Math.PI) sweep -= TAU;
    while (sweep < -Math.PI) sweep += TAU;
    if (Math.abs(sweep) > 0.2 && Math.abs(V.c.z) > 1e-6) {
      const r = 0.7;
      const steps = 24;
      const start = aAng + Math.sign(sweep) * 0.1;
      const end = bAng - Math.sign(sweep) * 0.1;
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const t = start + ((end - start) * i) / steps;
        pts.push(project({ x: r * Math.cos(t), y: r * Math.sin(t), z: 0 }));
      }
      ctx.save();
      ctx.strokeStyle = p.rule;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      pts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.restore();
      arrowHead(pts[pts.length - 2], pts[pts.length - 1], p.rule, 5);
    }

    // 向量 a、b、a×b
    const pc = project(V.c);
    const cLen = Math.hypot(V.c.x, V.c.y, V.c.z);
    arrow(O, pa, p.a, 2.6, 9);
    arrow(O, pb, p.b, 2.6, 9);
    if (cLen > 1e-6) arrow(O, pc, p.c, 2.8, 10);

    // 原点
    ctx.beginPath();
    ctx.arc(O.x, O.y, 2.6, 0, TAU);
    ctx.fillStyle = p.muted;
    ctx.fill();

    // 标签
    label("x", axisX, p.muted, 10, -8);
    label("y", axisY, p.muted, 10, -8);
    label("z", axisZ, p.muted, 10, -8);
    label("a", pa, p.a, 10, -10);
    label("b", pb, p.b, 10, -10);
    if (cLen > 1e-6) label("a × b", pc, p.c, 10, -10);
  }

  for (const el of [aLenEl, bLenEl, thetaEl].filter(Boolean)) {
    el.addEventListener("input", () => {
      applySliders();
      draw();
    });
  }
  applySliders();

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      aLenEl.value = String(DEFAULTS.aLen);
      bLenEl.value = String(DEFAULTS.bLen);
      thetaEl.value = String(DEFAULTS.theta);
      applySliders();
      draw();
    });
  }

  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  // 供自动化测试读取的只读钩子
  root._cross3dDemo = {
    a: () => ({ ...V.a }),
    b: () => ({ ...V.b }),
    c: () => ({ ...V.c }),
    view: () => (geom ? { cx: geom.cx, cy: geom.cy, scale: geom.scale } : null),
    reset: () => {
      aLenEl.value = String(DEFAULTS.aLen);
      bLenEl.value = String(DEFAULTS.bLen);
      thetaEl.value = String(DEFAULTS.theta);
      applySliders();
      draw();
    },
  };
}
