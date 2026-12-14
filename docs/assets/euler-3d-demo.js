// 交互演示：三维复指数螺旋线
// 角度 θ 作为竖直轴，e^{jθ} 在三维空间中形成螺旋线；
// 它在 Re-θ、Im-θ 平面上的投影分别是余弦和正弦。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    text: "rgba(232, 244, 255, 0.95)",
    muted: "rgba(139, 160, 192, 0.9)",
    helix: "#4cc9f0",
    cos: "#ffb703",
    sin: "#35d07f",
    vector: "rgba(76, 201, 240, 0.55)",
    planeCos: "rgba(255, 183, 3, 0.025)",
    planeSin: "rgba(53, 208, 127, 0.025)",
    planeBorder: "rgba(139, 160, 192, 0.18)",
    planeBottom: "rgba(139, 160, 192, 0.035)",
    guide: "rgba(139, 160, 192, 0.22)",
    labelBg: "rgba(11, 16, 32, 0.86)",
    labelBorder: "rgba(139, 160, 192, 0.35)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    text: "rgba(31, 41, 55, 0.92)",
    muted: "rgba(107, 114, 128, 0.95)",
    helix: "#0e7490",
    cos: "#b45309",
    sin: "#15803d",
    vector: "rgba(14, 116, 144, 0.5)",
    planeCos: "rgba(180, 83, 9, 0.022)",
    planeSin: "rgba(21, 128, 61, 0.022)",
    planeBorder: "rgba(31, 41, 55, 0.16)",
    planeBottom: "rgba(31, 41, 55, 0.03)",
    guide: "rgba(31, 41, 55, 0.18)",
    labelBg: "rgba(255, 253, 248, 0.92)",
    labelBorder: "rgba(31, 41, 55, 0.22)",
  },
};

export function initEuler3dDemo(root) {
  const canvas = root.querySelector("#euler3d-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const thetaEl = root.querySelector("[data-ctrl='theta']");
  const speedEl = root.querySelector("[data-ctrl='speed']");
  const thetaOut = root.querySelector("[data-out='theta']");
  const speedOut = root.querySelector("[data-out='speed']");
  const playBtn = root.querySelector(".euler3d-play");
  const resetViewBtn = root.querySelector(".euler3d-reset-view");
  const resetBtn = root.querySelector(".euler3d-reset");
  const stTheta = root.querySelector("[data-stat='theta']");
  const stCos = root.querySelector("[data-stat='cos']");
  const stSin = root.querySelector("[data-stat='sin']");
  const stMag = root.querySelector("[data-stat='mag']");

  const TAU = Math.PI * 2;
  const THETA_MAX = 720;
  const R_LIM = 1.55;
  const Y_MIN = 0;
  const Y_MAX = 2 * TAU;
  const DEFAULT_VIEW = { yaw: 0.58, pitch: -0.34 };
  const ROLL = 0;
  const AMP = 1.85;
  const DEFAULTS = { theta: 60, speed: 60 };

  let theta = DEFAULTS.theta;
  let speed = DEFAULTS.speed;
  let yaw = DEFAULT_VIEW.yaw;
  let pitch = DEFAULT_VIEW.pitch;
  let playing = false;
  let raf = 0;
  let lastTs = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function wrapAngle(a) {
    return (((a + Math.PI) % TAU) + TAU) % TAU - Math.PI;
  }

  function fmt(v) {
    return Math.abs(v) < 0.0005 ? "0.000" : v.toFixed(3);
  }

  function thetaRad() {
    return (theta * Math.PI) / 180;
  }

  function updateUI() {
    const rad = thetaRad();
    if (thetaEl) thetaEl.value = String(Math.round(theta));
    if (thetaOut) thetaOut.textContent = `${Math.round(theta)}°`;
    if (speedOut) speedOut.textContent = `${Math.round(speed)}°/s`;
    if (stTheta) stTheta.textContent = `${Math.round(theta)}°`;
    if (stCos) stCos.textContent = fmt(Math.cos(rad));
    if (stSin) stSin.textContent = fmt(Math.sin(rad));
    if (stMag) stMag.textContent = "1.000";
    if (playBtn) {
      playBtn.textContent = playing ? "暂停" : theta >= 719.999 ? "重播" : "播放";
    }
  }

  function rawProject(p) {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const x1 = p.x * AMP * cy + p.z * AMP * sy;
    const z1 = -p.x * AMP * sy + p.z * AMP * cy;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const y1 = p.y * cp - z1 * sp;
    const vx = x1;
    const vy = -y1;
    const cr = Math.cos(ROLL);
    const sr = Math.sin(ROLL);
    return { x: vx * cr - vy * sr, y: vx * sr + vy * cr };
  }

  function viewMetrics(w, h) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const x of [-R_LIM, R_LIM]) {
      for (const y of [Y_MIN, Y_MAX]) {
        for (const z of [-R_LIM, R_LIM]) {
          const r = rawProject({ x, y, z });
          minX = Math.min(minX, r.x);
          maxX = Math.max(maxX, r.x);
          minY = Math.min(minY, r.y);
          maxY = Math.max(maxY, r.y);
        }
      }
    }
    const spanX = Math.max(0.001, maxX - minX);
    const spanY = Math.max(0.001, maxY - minY);
    const scale = Math.min((w - 30) / spanX, (h - 30) / spanY);
    return {
      w,
      h,
      scale,
      cx: w / 2 - ((minX + maxX) / 2) * scale,
      cy: h / 2 - ((minY + maxY) / 2) * scale,
    };
  }

  function project(p, view) {
    const r = rawProject(p);
    return { x: view.cx + r.x * view.scale, y: view.cy + r.y * view.scale };
  }

  function line(a, b, color, width, dash) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 1;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  function arrowHead(p, angle, size, color) {
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - size * Math.cos(angle - 0.42), p.y - size * Math.sin(angle - 0.42));
    ctx.lineTo(p.x - size * Math.cos(angle + 0.42), p.y - size * Math.sin(angle + 0.42));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function axisLabel(text, end, origin, color) {
    const dx = end.x - origin.x;
    const dy = end.y - origin.y;
    const len = Math.hypot(dx, dy) || 1;
    const x = end.x + (dx / len) * 10;
    const y = end.y + (dy / len) * 10;
    ctx.save();
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = color;
    ctx.textAlign = dx > 8 ? "left" : dx < -8 ? "right" : "center";
    ctx.textBaseline = "middle";
    const tw = ctx.measureText(text).width;
    let tx = x;
    if (ctx.textAlign === "left") tx = Math.min(tx, canvas.clientWidth - tw - 4);
    if (ctx.textAlign === "right") tx = Math.max(tx, tw + 4);
    if (ctx.textAlign === "center") {
      tx = Math.min(Math.max(tx, tw / 2 + 4), canvas.clientWidth - tw / 2 - 4);
    }
    const ty = Math.min(Math.max(y, 12), canvas.clientHeight - 12);
    ctx.fillText(text, tx, ty);
    ctx.restore();
  }

  function label(text, x, y, color, align) {
    ctx.save();
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    const tw = ctx.measureText(text).width;
    const padX = 5;
    const boxW = tw + padX * 2;
    let bx = align === "center" ? x - boxW / 2 : align === "right" ? x - boxW : x;
    bx = Math.max(4, Math.min(ctx.canvas.clientWidth - boxW - 4, bx));
    const by = Math.max(4, Math.min(ctx.canvas.clientHeight - 22, y - 13));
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

  function polygon(points, fill, stroke) {
    ctx.save();
    ctx.beginPath();
    points.forEach((p, i) => {
      const q = project(p, view);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  let view = null;

  function drawWalls(p) {
    // 右侧投影面：余弦投影
    polygon(
      [
        { x: -R_LIM, y: Y_MIN, z: R_LIM },
        { x: R_LIM, y: Y_MIN, z: R_LIM },
        { x: R_LIM, y: Y_MAX, z: R_LIM },
        { x: -R_LIM, y: Y_MAX, z: R_LIM },
      ],
      p.planeCos,
      p.planeBorder
    );
    // 左侧投影面：正弦投影
    polygon(
      [
        { x: -R_LIM, y: Y_MIN, z: -R_LIM },
        { x: -R_LIM, y: Y_MIN, z: R_LIM },
        { x: -R_LIM, y: Y_MAX, z: R_LIM },
        { x: -R_LIM, y: Y_MAX, z: -R_LIM },
      ],
      p.planeSin,
      p.planeBorder
    );
    // 底面：复平面
    polygon(
      [
        { x: -R_LIM, y: 0, z: -R_LIM },
        { x: R_LIM, y: 0, z: -R_LIM },
        { x: R_LIM, y: 0, z: R_LIM },
        { x: -R_LIM, y: 0, z: R_LIM },
      ],
      p.planeBottom,
      p.planeBorder
    );
  }

  function drawGrids(p) {
    const values = [-1, -0.5, 0.5, 1];
    // 底面复平面网格：Re 与 Im 每 0.5 一条
    for (const v of values) {
      line(project({ x: v, y: 0, z: -R_LIM }, view), project({ x: v, y: 0, z: R_LIM }, view), p.grid, 1);
      line(project({ x: -R_LIM, y: 0, z: v }, view), project({ x: R_LIM, y: 0, z: v }, view), p.grid, 1);
    }
    // 右侧余弦投影面：Re-θ 网格
    for (const v of values) {
      line(project({ x: v, y: Y_MIN, z: R_LIM }, view), project({ x: v, y: Y_MAX, z: R_LIM }, view), p.grid, 1);
    }
    for (const t of [Math.PI, TAU, 3 * Math.PI]) {
      line(project({ x: -R_LIM, y: t, z: R_LIM }, view), project({ x: R_LIM, y: t, z: R_LIM }, view), p.grid, 1);
    }
    // 左侧正弦投影面：Im-θ 网格
    for (const v of values) {
      line(project({ x: -R_LIM, y: Y_MIN, z: v }, view), project({ x: -R_LIM, y: Y_MAX, z: v }, view), p.grid, 1);
    }
    for (const t of [Math.PI, TAU, 3 * Math.PI]) {
      line(project({ x: -R_LIM, y: t, z: -R_LIM }, view), project({ x: -R_LIM, y: t, z: R_LIM }, view), p.grid, 1);
    }
  }

  function drawAxes(p) {
    const o = { x: 0, y: 0, z: 0 };
    const xEnd = { x: R_LIM, y: 0, z: 0 };
    const yEnd = { x: 0, y: Y_MAX, z: 0 };
    const zEnd = { x: 0, y: 0, z: R_LIM };
    const po = project(o, view);
    const px = project(xEnd, view);
    const py = project(yEnd, view);
    const pz = project(zEnd, view);

    line(project({ x: -R_LIM, y: 0, z: 0 }, view), px, p.muted, 1.4);
    line(project({ x: 0, y: 0, z: 0 }, view), py, p.muted, 1.4);
    line(project({ x: 0, y: 0, z: -R_LIM }, view), pz, p.muted, 1.4);
    arrowHead(px, Math.atan2(px.y - po.y, px.x - po.x), 8, p.muted);
    arrowHead(py, Math.atan2(py.y - po.y, py.x - po.x), 8, p.muted);
    arrowHead(pz, Math.atan2(pz.y - po.y, pz.x - po.x), 8, p.muted);

    axisLabel("θ", py, po, p.muted);
    axisLabel("Re", px, po, p.muted);
    axisLabel("Im", pz, po, p.muted);

    // θ 轴刻度：0, 2π, 4π
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const [y, text] of [
      [0, "0"],
      [TAU, "2π"],
      [2 * TAU, "4π"],
    ]) {
      const a = project({ x: 0, y, z: 0 }, view);
      const b = project({ x: -0.12, y, z: 0 }, view);
      line(a, b, p.axis, 1);
      ctx.fillStyle = p.muted;
      ctx.fillText(text, b.x - 4, b.y);
    }
  }

  function drawUnitCircle(p) {
    ctx.save();
    ctx.strokeStyle = p.helix;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * TAU;
      const q = project({ x: Math.cos(a), y: 0, z: Math.sin(a) }, view);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawGuides(p) {
    ctx.save();
    ctx.strokeStyle = p.guide;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    for (const y of [Math.PI / 2, Math.PI, (3 * Math.PI) / 2, (5 * Math.PI) / 2, 3 * Math.PI, (7 * Math.PI) / 2]) {
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const a = (i / 120) * TAU;
        const q = project({ x: Math.cos(a), y, z: Math.sin(a) }, view);
        if (i === 0) ctx.moveTo(q.x, q.y);
        else ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCurve(fn, color, width) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = 0.62;
    ctx.beginPath();
    const N = 520;
    for (let i = 0; i <= N; i++) {
      const q = project(fn((i / N) * 2 * TAU), view);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawHelix(p) {
    ctx.save();
    ctx.strokeStyle = p.helix;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    const N = 900;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * 2 * TAU;
      const q = project({ x: Math.cos(a), y: a, z: Math.sin(a) }, view);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawCurrent(p) {
    const a = thetaRad();
    const y = a;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const axisPoint = { x: 0, y, z: 0 };
    const point = { x: c, y, z: s };
    const cosPoint = { x: c, y, z: R_LIM };
    const sinPoint = { x: -R_LIM, y, z: s };
    const pa = project(axisPoint, view);
    const pp = project(point, view);
    const pc = project(cosPoint, view);
    const ps = project(sinPoint, view);

    line(pa, pp, p.vector, 1.4);
    line(pp, pc, p.cos, 1.1, [4, 4]);
    line(pp, ps, p.sin, 1.1, [4, 4]);

    ctx.fillStyle = p.cos;
    ctx.beginPath();
    ctx.arc(pc.x, pc.y, 3.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = p.sin;
    ctx.beginPath();
    ctx.arc(ps.x, ps.y, 3.2, 0, TAU);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(pp.x, pp.y, 6, 0, TAU);
    ctx.fillStyle = p.helix;
    ctx.fill();
    ctx.strokeStyle = p.text;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function draw() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const p = palette();
    view = viewMetrics(w, h);
    ctx.clearRect(0, 0, w, h);
    drawWalls(p);
    drawGrids(p);
    drawUnitCircle(p);
    drawAxes(p);
    drawGuides(p);
    drawCurve((a) => ({ x: Math.cos(a), y: a, z: R_LIM }), p.cos, 1.5);
    drawCurve((a) => ({ x: -R_LIM, y: a, z: Math.sin(a) }), p.sin, 1.5);
    drawHelix(p);
    drawCurrent(p);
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
    draw();
  }

  function tick(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    theta = Math.min(THETA_MAX, theta + speed * dt);
    updateUI();
    draw();
    if (theta >= THETA_MAX) {
      playing = false;
      lastTs = 0;
      updateUI();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastTs = 0;
    updateUI();
  }

  function togglePlay() {
    if (playing) {
      stop();
      return;
    }
    if (theta >= THETA_MAX - 0.001) theta = 0;
    playing = true;
    lastTs = 0;
    updateUI();
    raf = requestAnimationFrame(tick);
  }

  thetaEl.addEventListener("input", () => {
    const value = parseFloat(thetaEl.value);
    stop();
    theta = clamp(value, 0, THETA_MAX);
    updateUI();
    draw();
  });

  speedEl.addEventListener("input", () => {
    speed = parseFloat(speedEl.value);
    updateUI();
  });

  if (playBtn) playBtn.addEventListener("click", togglePlay);

  function resetView() {
    yaw = DEFAULT_VIEW.yaw;
    pitch = DEFAULT_VIEW.pitch;
    draw();
  }

  function reset() {
    stop();
    theta = DEFAULTS.theta;
    speed = DEFAULTS.speed;
    resetView();
    thetaEl.value = String(DEFAULTS.theta);
    speedEl.value = String(DEFAULTS.speed);
    updateUI();
    draw();
  }

  if (resetViewBtn) resetViewBtn.addEventListener("click", resetView);
  if (resetBtn) resetBtn.addEventListener("click", reset);

  canvas.addEventListener("pointerdown", (e) => {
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
    pitch = clamp(pitch + (e.clientY - lastY) * 0.006, -1.35, 1.35);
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
        yaw -= step;
        break;
      case "ArrowRight":
        yaw += step;
        break;
      case "ArrowUp":
        pitch += step;
        break;
      case "ArrowDown":
        pitch -= step;
        break;
      default:
        handled = false;
    }
    if (!handled) return;
    yaw = wrapAngle(yaw);
    pitch = clamp(pitch, -1.35, 1.35);
    draw();
    e.preventDefault();
  });

  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();
  updateUI();

  root._euler3dDemo = {
    theta: () => theta,
    speed: () => speed,
    playing: () => playing,
    reset,
    resetView,
    setTheta: (deg) => {
      stop();
      theta = clamp(deg, 0, THETA_MAX);
      thetaEl.value = String(theta);
      updateUI();
      draw();
    },
    play: togglePlay,
  };
}
