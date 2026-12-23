// 交互演示：偏导数的几何意义（三维视角）
// 曲面取开口向下的椭圆抛物面 z = f(x, y) = 2.1 − 0.35x² − 0.55y²，顶点朝上。
// 竖直平面 y = y₀ 与曲面的交线给出 ∂f/∂x；竖直平面 x = x₀ 与曲面的交线给出 ∂f/∂y。
// 可拖动旋转视角、方向键微调，滑块调节切点 (x₀, y₀)。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.6)",
    grid: "rgba(139, 160, 192, 0.12)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "rgba(232, 244, 255, 0.95)",
    surface: "rgba(139, 160, 192, 0.34)",
    surfaceStrong: "rgba(139, 160, 192, 0.52)",
    planeXFill: "rgba(76, 201, 240, 0.09)",
    planeXStroke: "rgba(76, 201, 240, 0.36)",
    planeYFill: "rgba(255, 183, 3, 0.09)",
    planeYStroke: "rgba(255, 183, 3, 0.36)",
    x: "#4cc9f0",
    y: "#ffb703",
    guide: "rgba(139, 160, 192, 0.4)",
    point: "#f8fafc",
    pointHalo: "rgba(11, 16, 32, 0.88)",
    labelBg: "rgba(11, 16, 32, 0.86)",
    labelBorder: "rgba(139, 160, 192, 0.35)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.45)",
    grid: "rgba(31, 41, 55, 0.10)",
    muted: "rgba(107, 114, 128, 0.95)",
    text: "rgba(31, 41, 55, 0.92)",
    surface: "rgba(31, 41, 55, 0.24)",
    surfaceStrong: "rgba(31, 41, 55, 0.4)",
    planeXFill: "rgba(14, 116, 144, 0.08)",
    planeXStroke: "rgba(14, 116, 144, 0.34)",
    planeYFill: "rgba(180, 83, 9, 0.08)",
    planeYStroke: "rgba(180, 83, 9, 0.34)",
    x: "#0e7490",
    y: "#b45309",
    guide: "rgba(31, 41, 55, 0.3)",
    point: "#111827",
    pointHalo: "rgba(255, 253, 248, 0.9)",
    labelBg: "rgba(255, 253, 248, 0.92)",
    labelBorder: "rgba(31, 41, 55, 0.22)",
  },
};

const R = 1.5;
const Z_TOP = 2.15;
const A = 0.35;
const B = 0.55;
const DEFAULT_VIEW = { yaw: 0.65, pitch: 0.52 };
const DEFAULTS = { x0: 0.8, y0: -0.6 };
const TAN_LEN = 0.8;
const ROT_SPEED = 0.22;
const GRID_VALUES = [-R, -1, -0.5, 0, 0.5, 1, R];

function f(x, y) {
  return 2.1 - A * x * x - B * y * y;
}

function fx(x) {
  return -2 * A * x;
}

function fy(y) {
  return -2 * B * y;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export function initPartialDemo(root) {
  const canvas = root.querySelector("#partial-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const x0El = root.querySelector("[data-ctrl='x0']");
  const y0El = root.querySelector("[data-ctrl='y0']");
  const x0Out = root.querySelector("[data-out='x0']");
  const y0Out = root.querySelector("[data-out='y0']");
  const toggleBtn = root.querySelector(".partial-rotate");
  const resetBtn = root.querySelector(".partial-reset");
  const stX0 = root.querySelector("[data-stat='x0']");
  const stY0 = root.querySelector("[data-stat='y0']");
  const stFx = root.querySelector("[data-stat='fx']");
  const stFy = root.querySelector("[data-stat='fy']");

  let x0 = x0El ? parseFloat(x0El.value) : DEFAULTS.x0;
  let y0 = y0El ? parseFloat(y0El.value) : DEFAULTS.y0;
  if (!Number.isFinite(x0)) x0 = DEFAULTS.x0;
  if (!Number.isFinite(y0)) y0 = DEFAULTS.y0;
  let yaw = DEFAULT_VIEW.yaw;
  let pitch = DEFAULT_VIEW.pitch;
  let playing = false;
  let rafId = 0;
  let lastTs = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let view = null;
  let cam = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function fmt3(v) {
    return Math.abs(v) < 0.0005 ? "0.000" : v.toFixed(3);
  }

  function updateUI() {
    const fx0 = fx(x0);
    const fy0 = fy(y0);
    if (x0El) x0El.value = x0.toFixed(2);
    if (y0El) y0El.value = y0.toFixed(2);
    if (x0Out) x0Out.textContent = x0.toFixed(2);
    if (y0Out) y0Out.textContent = y0.toFixed(2);
    if (stX0) stX0.textContent = x0.toFixed(2);
    if (stY0) stY0.textContent = y0.toFixed(2);
    if (stFx) stFx.textContent = fmt3(fx0);
    if (stFy) stFy.textContent = fmt3(fy0);
    if (toggleBtn) toggleBtn.textContent = playing ? "暂停" : "播放";
  }

  function computeView(w, h) {
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const half = R * Math.SQRT2;
    const spanX = 2 * half;
    const spanY = 2 * half * sp + Z_TOP * cp;
    const padX = 28;
    const padY = 30;
    const scale = Math.min((w - 2 * padX) / spanX, (h - 2 * padY) / Math.max(0.001, spanY));
    return {
      w,
      h,
      scale,
      cx: w / 2,
      cy: h / 2 + ((Z_TOP * cp) / 2) * scale,
    };
  }

  function project(p) {
    const { cy, sy, cp, sp } = cam;
    const xr = p.x * cy - p.y * sy;
    const yr = p.x * sy + p.y * cy;
    return {
      x: view.cx + xr * view.scale,
      y: view.cy - (yr * sp + p.z * cp) * view.scale,
    };
  }

  function line3(a, b, color, width, dash, alpha) {
    const pa = project(a);
    const pb = project(b);
    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 1;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    ctx.restore();
  }

  function curve3(fn, tMin, tMax, color, width, alpha) {
    const N = 80;
    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = tMin + ((tMax - tMin) * i) / N;
      const q = project(fn(t));
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function polygon3(points, fill, stroke) {
    ctx.save();
    ctx.beginPath();
    points.forEach((p, i) => {
      const q = project(p);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
    }
    ctx.restore();
  }

  function arrowHead(pt, angle, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x - size * Math.cos(angle - 0.42), pt.y - size * Math.sin(angle - 0.42));
    ctx.lineTo(pt.x - size * Math.cos(angle + 0.42), pt.y - size * Math.sin(angle + 0.42));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function tag(text, x, y, color, p, align) {
    ctx.save();
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    const tw = ctx.measureText(text).width;
    const padX = 5;
    const bw = tw + padX * 2;
    const bh = 18;
    let bx = align === "center" ? x - bw / 2 : align === "right" ? x - bw : x;
    bx = clamp(bx, 4, canvas.clientWidth - bw - 4);
    const by = clamp(y - bh / 2, 4, canvas.clientHeight - bh - 4);
    ctx.fillStyle = p.labelBg;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = p.labelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, bx + padX, by + bh / 2 + 0.5);
    ctx.restore();
  }

  function drawGround(p) {
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const v of GRID_VALUES) {
      line3({ x: v, y: -R, z: 0 }, { x: v, y: R, z: 0 }, p.grid, 1);
      line3({ x: -R, y: v, z: 0 }, { x: R, y: v, z: 0 }, p.grid, 1);
    }
    ctx.restore();
  }

  function drawPlanes(p) {
    polygon3(
      [
        { x: -R, y: y0, z: 0 },
        { x: R, y: y0, z: 0 },
        { x: R, y: y0, z: Z_TOP },
        { x: -R, y: y0, z: Z_TOP },
      ],
      p.planeXFill,
      p.planeXStroke
    );
    polygon3(
      [
        { x: x0, y: -R, z: 0 },
        { x: x0, y: R, z: 0 },
        { x: x0, y: R, z: Z_TOP },
        { x: x0, y: -R, z: Z_TOP },
      ],
      p.planeYFill,
      p.planeYStroke
    );
  }

  function drawSurface(p) {
    for (const xv of GRID_VALUES) {
      curve3((y) => ({ x: xv, y, z: f(xv, y) }), -R, R, p.surface, 1);
    }
    for (const yv of GRID_VALUES) {
      curve3((x) => ({ x, y: yv, z: f(x, yv) }), -R, R, p.surface, 1);
    }
    // 边界加粗，突出椭圆抛物面的轮廓
    for (const xv of [-R, R]) {
      curve3((y) => ({ x: xv, y, z: f(xv, y) }), -R, R, p.surfaceStrong, 1.4);
    }
    for (const yv of [-R, R]) {
      curve3((x) => ({ x, y: yv, z: f(x, yv) }), -R, R, p.surfaceStrong, 1.4);
    }
  }

  function drawAxes(p) {
    const xStart = { x: -R, y: 0, z: 0 };
    const xEnd = { x: R + 0.14, y: 0, z: 0 };
    const yStart = { x: 0, y: -R, z: 0 };
    const yEnd = { x: 0, y: R + 0.14, z: 0 };
    const zStart = { x: 0, y: 0, z: 0 };
    const zEnd = { x: 0, y: 0, z: Z_TOP + 0.14 };
    line3(xStart, xEnd, p.axis, 1.3);
    line3(yStart, yEnd, p.axis, 1.3);
    line3(zStart, zEnd, p.axis, 1.3);

    const pxs = project({ x: R, y: 0, z: 0 });
    const pxe = project(xEnd);
    arrowHead(pxe, Math.atan2(pxe.y - pxs.y, pxe.x - pxs.x), 8, p.axis);
    const pys = project({ x: 0, y: R, z: 0 });
    const pye = project(yEnd);
    arrowHead(pye, Math.atan2(pye.y - pys.y, pye.x - pys.x), 8, p.axis);
    const pzs = project({ x: 0, y: 0, z: Z_TOP });
    const pze = project(zEnd);
    arrowHead(pze, Math.atan2(pze.y - pzs.y, pze.x - pzs.x), 8, p.axis);
  }

  function drawSlices(p) {
    const z0 = f(x0, y0);
    const fx0 = fx(x0);
    const fy0 = fy(y0);
    const P = { x: x0, y: y0, z: z0 };

    // 两条切片曲线
    curve3((t) => ({ x: t, y: y0, z: f(t, y0) }), -R, R, p.x, 2.3);
    curve3((t) => ({ x: x0, y: t, z: f(x0, t) }), -R, R, p.y, 2.3);

    // 切点到地面的辅助线与地面投影
    line3(P, { x: x0, y: y0, z: 0 }, p.guide, 1.1, [3, 4]);
    line3({ x: x0, y: y0, z: 0 }, { x: x0, y: 0, z: 0 }, p.guide, 1, [2, 4], 0.75);
    line3({ x: x0, y: y0, z: 0 }, { x: 0, y: y0, z: 0 }, p.guide, 1, [2, 4], 0.75);

    // 两条切线
    const txA = { x: x0 - TAN_LEN, y: y0, z: z0 - fx0 * TAN_LEN };
    const txB = { x: x0 + TAN_LEN, y: y0, z: z0 + fx0 * TAN_LEN };
    const tyA = { x: x0, y: y0 - TAN_LEN, z: z0 - fy0 * TAN_LEN };
    const tyB = { x: x0, y: y0 + TAN_LEN, z: z0 + fy0 * TAN_LEN };
    line3(txA, txB, p.x, 8, undefined, 0.2);
    line3(txA, txB, p.x, 3.4);
    line3(tyA, tyB, p.y, 8, undefined, 0.2);
    line3(tyA, tyB, p.y, 3.4);
  }

  function drawOverlay(p) {
    // 坐标轴标签
    const pxe = project({ x: R + 0.14, y: 0, z: 0 });
    const pye = project({ x: 0, y: R + 0.14, z: 0 });
    const pze = project({ x: 0, y: 0, z: Z_TOP + 0.14 });
    ctx.save();
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("x", pxe.x + 8, pxe.y + 3);
    const yLeft = pye.x < canvas.clientWidth / 2;
    const yLabelX = pye.x + (yLeft ? -10 : 8);
    ctx.textAlign = yLeft ? "right" : "left";
    ctx.fillText("y", yLabelX, pye.y);
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("z", pze.x, pze.y - 8);
    ctx.restore();

    // 切点 P
    const pp = project({ x: x0, y: y0, z: f(x0, y0) });
    ctx.save();
    ctx.fillStyle = p.pointHalo;
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, 6.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.point;
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    tag("P", pp.x - 10, pp.y - 11, p.text, p, "right");

    // 两个截平面的标签
    const lx = project({ x: R, y: y0, z: Z_TOP });
    tag("y = y₀", lx.x + 8, lx.y, p.x, p, "left");
    const ly = project({ x: x0, y: R, z: Z_TOP });
    tag("x = x₀", ly.x - 8, ly.y, p.y, p, "right");
  }

  function draw() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const p = palette();
    view = computeView(w, h);
    cam = {
      cy: Math.cos(yaw),
      sy: Math.sin(yaw),
      cp: Math.cos(pitch),
      sp: Math.sin(pitch),
    };
    ctx.clearRect(0, 0, w, h);
    drawGround(p);
    drawPlanes(p);
    drawSurface(p);
    drawAxes(p);
    drawSlices(p);
    drawOverlay(p);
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
    draw();
  }

  function tick(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    yaw = wrapAngle(yaw + ROT_SPEED * dt);
    draw();
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    playing = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTs = 0;
    updateUI();
  }

  function start() {
    if (playing) return;
    playing = true;
    lastTs = 0;
    updateUI();
    rafId = requestAnimationFrame(tick);
  }

  function togglePlay() {
    if (playing) stop();
    else start();
  }

  if (x0El) {
    x0El.addEventListener("input", () => {
      const val = parseFloat(x0El.value);
      stop();
      x0 = clamp(val, -1, 1);
      updateUI();
      draw();
    });
  }
  if (y0El) {
    y0El.addEventListener("input", () => {
      const val = parseFloat(y0El.value);
      stop();
      y0 = clamp(val, -1, 1);
      updateUI();
      draw();
    });
  }
  if (toggleBtn) toggleBtn.addEventListener("click", togglePlay);

  function reset() {
    stop();
    x0 = DEFAULTS.x0;
    y0 = DEFAULTS.y0;
    yaw = DEFAULT_VIEW.yaw;
    pitch = DEFAULT_VIEW.pitch;
    updateUI();
    draw();
  }
  if (resetBtn) resetBtn.addEventListener("click", reset);

  canvas.addEventListener("pointerdown", (e) => {
    stop();
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
    e.preventDefault();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) {
      canvas.style.cursor = "grab";
      return;
    }
    yaw = wrapAngle(yaw + (e.clientX - lastX) * 0.008);
    pitch = clamp(pitch + (e.clientY - lastY) * 0.006, 0.16, 1.15);
    lastX = e.clientX;
    lastY = e.clientY;
    draw();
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
    if (!dragging) canvas.style.cursor = "grab";
  });
  canvas.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 0.15 : 0.06;
    let handled = true;
    switch (e.key) {
      case "ArrowLeft":
        stop();
        yaw = wrapAngle(yaw - step);
        break;
      case "ArrowRight":
        stop();
        yaw = wrapAngle(yaw + step);
        break;
      case "ArrowUp":
        stop();
        pitch = clamp(pitch + step, 0.16, 1.15);
        break;
      case "ArrowDown":
        stop();
        pitch = clamp(pitch - step, 0.16, 1.15);
        break;
      default:
        handled = false;
    }
    if (!handled) return;
    draw();
    e.preventDefault();
  });

  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();
  updateUI();

  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  stop();
  if (!(reduced && reduced.matches)) start();
  if (reduced && reduced.addEventListener) {
    reduced.addEventListener("change", (e) => {
      if (e.matches) stop();
    });
  }

  root._partialDemo = {
    x0: () => x0,
    y0: () => y0,
    fx: () => fx(x0),
    fy: () => fy(y0),
    z: () => f(x0, y0),
    yaw: () => yaw,
    pitch: () => pitch,
    playing: () => playing,
    play: start,
    pause: stop,
    toggle: togglePlay,
    reset,
    set: (xv, yv) => {
      stop();
      x0 = clamp(xv, -1, 1);
      y0 = clamp(yv, -1, 1);
      updateUI();
      draw();
    },
    setView: (yv, pv) => {
      stop();
      yaw = wrapAngle(yv);
      pitch = clamp(pv, 0.16, 1.15);
      draw();
    },
  };
}
