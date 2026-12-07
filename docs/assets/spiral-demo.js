// 交互演示：阿基米德螺旋线与对数螺旋线
// 拖动曲线上的点，或调整参数 b 与角度 θ，观察半径随角度的变化。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.5)",
    grid: "rgba(139, 160, 192, 0.12)",
    text: "rgba(232, 244, 255, 0.9)",
    muted: "rgba(139, 160, 192, 0.9)",
    curve: "#4cc9f0",
    point: "#ffb703",
    proj: "rgba(232, 244, 255, 0.45)",
    arc: "#ffb703",
    labelBg: "rgba(11, 16, 32, 0.86)",
    labelBorder: "rgba(139, 160, 192, 0.35)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    text: "rgba(31, 41, 55, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    curve: "#0e7490",
    point: "#b45309",
    proj: "rgba(31, 41, 55, 0.45)",
    arc: "#b45309",
    labelBg: "rgba(255, 253, 248, 0.92)",
    labelBorder: "rgba(31, 41, 55, 0.22)",
  },
};

const TAU = Math.PI * 2;
const SAMPLES = 1200;

function palette() {
  return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
}

function makeSpiralDemo(root, cfg) {
  const canvas = root.querySelector(cfg.canvas);
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const bEl = root.querySelector("[data-ctrl='b']");
  const thetaEl = root.querySelector("[data-ctrl='theta']");
  const bOut = root.querySelector("[data-out='b']");
  const thetaOut = root.querySelector("[data-out='theta']");
  const resetBtn = root.querySelector(".spiral-reset");
  const stB = root.querySelector("[data-stat='b']");
  const stTheta = root.querySelector("[data-stat='theta']");
  const stR = root.querySelector("[data-stat='r']");
  const stExtra = root.querySelector("[data-stat='extra']");

  const THETA_MAX = cfg.turns * TAU;
  const DEFAULTS = { b: cfg.bDefault, theta: cfg.thetaDefault };
  let geom = null;
  let dragging = false;
  let samples = [];

  function values() {
    const b = parseFloat(bEl.value);
    const deg = parseFloat(thetaEl.value);
    const theta = (deg * Math.PI) / 180;
    return { b, deg, theta, r: cfg.r(theta, b) };
  }

  function maxRadius(b) {
    return Math.max(cfg.r(0, b), cfg.r(THETA_MAX, b), 0.001);
  }

  function niceStep(max) {
    const raw = max / 4;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const norm = raw / pow;
    return (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * pow;
  }

  function updateStats() {
    const { b, deg, r } = values();
    if (bOut) bOut.textContent = b.toFixed(2);
    if (thetaOut) thetaOut.textContent = `${Math.round(deg)}°`;
    if (stB) stB.textContent = b.toFixed(2);
    if (stTheta) stTheta.textContent = `${Math.round(deg)}°`;
    if (stR) stR.textContent = r.toFixed(2);
    if (stExtra) stExtra.textContent = cfg.extraText(b);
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
    geom = { w, h, cx: w / 2, cy: h / 2 };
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

  function screenOf(theta, b, unit, cx, cy) {
    const r = cfg.r(theta, b);
    return {
      x: cx + r * unit * Math.cos(theta),
      y: cy - r * unit * Math.sin(theta),
      r,
      theta,
    };
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h, cx, cy } = geom;
    ctx.clearRect(0, 0, w, h);
    const { b, deg, theta, r } = values();
    const rMax = cfg.scaleMaxR || maxRadius(b);
    const unit = (Math.min(w, h) / 2 - 34) / rMax;

    // 极坐标网格：4 个同心圆与 30° 辐条
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let k = 1; k <= 4; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (rMax * k * unit) / 4, 0, TAU);
      ctx.stroke();
    }
    for (let a = 0; a < 360; a += 30) {
      const rad = (a * Math.PI) / 180;
      line(cx, cy, cx + Math.cos(rad) * rMax * unit, cy - Math.sin(rad) * rMax * unit);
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
    const axisStep = cfg.axisStep || niceStep(rMax);
    const axisFmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1;
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    for (let v = axisStep; v <= rMax + 1e-9; v += axisStep) {
      for (const s of [-1, 1]) {
        const x = cx + s * v * unit;
        const y = cy - s * v * unit;
        line(x, cy - 4, x, cy + 4);
        line(cx - 4, y, cx + 4, y);
      }
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let v = axisStep; v <= rMax + 1e-9; v += axisStep) {
      for (const s of [-1, 1]) {
        ctx.fillText(axisFmt(s * v), cx + s * v * unit, cy + 6);
      }
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let v = axisStep; v <= rMax + 1e-9; v += axisStep) {
      for (const s of [-1, 1]) {
        ctx.fillText(axisFmt(s * v), cx - 7, cy - s * v * unit);
      }
    }

    // 螺旋线
    samples = [];
    ctx.beginPath();
    for (let i = 0; i <= SAMPLES; i++) {
      const t = (THETA_MAX * i) / SAMPLES;
      const s = screenOf(t, b, unit, cx, cy);
      samples.push(s);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    ctx.strokeStyle = p.curve;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();

    // 每一圈与正 x 轴的交点
    const marks = [];
    for (let i = 0; i <= cfg.turns; i++) {
      marks.push(screenOf(i * TAU, b, unit, cx, cy));
    }
    ctx.fillStyle = p.muted;
    for (const s of marks) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.6, 0, TAU);
      ctx.fill();
    }
    const gap = Math.abs(marks[1].x - marks[0].x);
    if (gap > 24) {
      label(cfg.markLabel, (marks[0].x + marks[1].x) / 2, cy + 36, p.muted, "center");
    }

    // 当前点与半径
    const cur = screenOf(theta, b, unit, cx, cy);
    ctx.strokeStyle = p.curve;
    ctx.lineWidth = 2.6;
    line(cx, cy, cur.x, cur.y);
    arrowHead(cur.x, cur.y, Math.atan2(cur.y - cy, cur.x - cx), 10, p.curve);

    // 夹角弧线（极角按 360° 取模）
    const arcRad = theta % TAU;
    if (arcRad > 0.04 && arcRad < TAU - 0.04) {
      const arcR = 30;
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, 0, -arcRad, true);
      ctx.strokeStyle = p.arc;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      const mid = -arcRad / 2;
      label("θ", cx + Math.cos(mid) * (arcR + 10), cy + Math.sin(mid) * (arcR + 10), p.arc, "center");
    }

    // 当前点
    ctx.beginPath();
    ctx.arc(cur.x, cur.y, 5.5, 0, TAU);
    ctx.fillStyle = p.point;
    ctx.fill();

    // 标签
    label("P", cur.x + 12, cur.y - 14, p.point, "left");
    const midR = 0.56;
    label(
      "r",
      cx + Math.cos(theta) * cur.r * unit * midR + 10,
      cy - Math.sin(theta) * cur.r * unit * midR - 10,
      p.curve,
      "left"
    );
    label(cfg.plotNote, 16, h - 22, p.muted, "left");
  }

  function setFromPointer(sx, sy) {
    if (!samples.length) return;
    let best = samples[0];
    let bestD = Infinity;
    for (const s of samples) {
      const d = (s.x - sx) ** 2 + (s.y - sy) ** 2;
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    const deg = Math.round((best.theta * 180) / Math.PI);
    thetaEl.value = String(Math.max(0, Math.min(cfg.turns * 360, deg)));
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

  // 键盘：左右方向键微调角度
  canvas.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const step = e.shiftKey ? 10 : 2;
    let deg = parseFloat(thetaEl.value);
    deg += e.key === "ArrowLeft" ? -step : step;
    deg = Math.max(0, Math.min(cfg.turns * 360, deg));
    thetaEl.value = String(deg);
    updateStats();
    draw();
    e.preventDefault();
  });

  bEl.addEventListener("input", () => {
    updateStats();
    draw();
  });
  thetaEl.addEventListener("input", () => {
    updateStats();
    draw();
  });

  function reset() {
    bEl.value = String(DEFAULTS.b);
    thetaEl.value = String(DEFAULTS.theta);
    updateStats();
    draw();
  }

  if (resetBtn) resetBtn.addEventListener("click", reset);

  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root[cfg.hook] = {
    b: () => values().b,
    theta: () => values().deg,
    r: () => values().r,
    reset,
    set: (b, deg) => {
      bEl.value = Math.max(cfg.bMin, Math.min(cfg.bMax, b)).toFixed(2);
      thetaEl.value = String(Math.max(0, Math.min(cfg.turns * 360, Math.round(deg))));
      updateStats();
      draw();
    },
  };
}

export function initArchimedeanDemo(root) {
  makeSpiralDemo(root, {
    canvas: "#arch-spiral-canvas",
    hook: "_archSpiralDemo",
    turns: 3,
    bMin: 0.1,
    bMax: 0.5,
    bDefault: 0.35,
    thetaDefault: 420,
    scaleMaxR: 0.5 * 3 * TAU,
    axisStep: 2,
    r: (theta, b) => b * theta,
    extraText: (b) => `${(TAU * b).toFixed(2)}`,
    markLabel: "2πb",
    plotNote: "a = 0：r = bθ",
  });
}

export function initLogSpiralDemo(root) {
  makeSpiralDemo(root, {
    canvas: "#log-spiral-canvas",
    hook: "_logSpiralDemo",
    turns: 2,
    bMin: -0.1,
    bMax: 0.1,
    bDefault: 0.07,
    thetaDefault: 420,
    scaleMaxR: Math.exp(0.1 * 2 * TAU),
    r: (theta, b) => Math.exp(b * theta),
    extraText: (b) => `${Math.exp(TAU * b).toFixed(2)}×`,
    markLabel: "×e^(2πb)",
    plotNote: "a = 1：r = e^(bθ)",
  });
}
