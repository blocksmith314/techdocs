// 交互演示：两个平面向量 —— 点积、夹角、投影、叉积面积
// 纯 Canvas + Pointer Events，无依赖。

const PALETTES = {
  dark: {
    grid: "rgba(139, 160, 192, 0.09)",
    axis: "rgba(139, 160, 192, 0.42)",
    axisHead: "rgba(139, 160, 192, 0.55)",
    parFill: "rgba(139, 160, 192, 0.06)",
    parStroke: "rgba(139, 160, 192, 0.25)",
    proj: "rgba(232, 244, 255, 0.55)",
    perp: "rgba(53, 208, 127, 0.6)",
    projDot: "rgba(232, 244, 255, 0.9)",
    a: "#4cc9f0",
    b: "#ffb703",
    handleBg: "#0b1020",
    angleArc: "rgba(232, 244, 255, 0.4)",
    angleText: "rgba(232, 244, 255, 0.75)",
  },
  light: {
    grid: "rgba(31, 41, 55, 0.08)",
    axis: "rgba(31, 41, 55, 0.35)",
    axisHead: "rgba(31, 41, 55, 0.5)",
    parFill: "rgba(31, 41, 55, 0.05)",
    parStroke: "rgba(31, 41, 55, 0.22)",
    proj: "rgba(31, 41, 55, 0.55)",
    perp: "rgba(21, 128, 61, 0.65)",
    projDot: "rgba(31, 41, 55, 0.8)",
    a: "#0e7490",
    b: "#b45309",
    handleBg: "#fffdf8",
    angleArc: "rgba(31, 41, 55, 0.3)",
    angleText: "rgba(31, 41, 55, 0.75)",
  },
};

function currentPalette() {
  return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
}

export function initVectorDemo(root) {
  const canvas = root.querySelector("canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const $ = (name) => root.querySelector(`[data-stat="${name}"]`);
  const els = {
    dot: $("dot"),
    na: $("na"),
    nb: $("nb"),
    angle: $("angle"),
    proj: $("proj"),
    area: $("area"),
    note: $("note"),
  };

  // 原点放在视口左下侧，给向量之和留出更多右上空间
  const WORLD = { minX: -3.5, maxX: 6.5, minY: -1.92, maxY: 4.48 };
  const ORIGIN_FRAC = { x: 0.35, y: 0.70 };
  const HANDLE_HIT = 22; // 屏幕像素
  const SNAP = 0.1;

  const INITIAL = {
    a: { x: 3.0, y: 1.5 },
    b: { x: -1.6, y: 2.1 },
  };

  const state = {
    a: { ...INITIAL.a },
    b: { ...INITIAL.b },
    drag: null,
    hover: null,
  };

  let geom = null; // { w, h, scale, ox, oy }

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const snap = (v) => Math.round(v / SNAP) * SNAP;

  // 保证向量本身和 a+b 都不越出可视世界
  function constrainVector(v, other) {
    const m = 0.2;
    return {
      x: clamp(v.x, Math.max(WORLD.minX + m, WORLD.minX + m - other.x),
        Math.min(WORLD.maxX - m, WORLD.maxX - m - other.x)),
      y: clamp(v.y, Math.max(WORLD.minY + m, WORLD.minY + m - other.y),
        Math.min(WORLD.maxY - m, WORLD.maxY - m - other.y)),
    };
  }

  function fmt(v) {
    if (!Number.isFinite(v)) return "—";
    if (Math.abs(v) >= 100) return v.toFixed(0);
    const t = v.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
    return t === "-0" ? "0" : t;
  }

  /* ── 坐标映射 ── */
  function X(x) { return geom.ox + x * geom.scale; }
  function Y(y) { return geom.oy - y * geom.scale; }
  function toWorld(sx, sy) {
    return { x: (sx - geom.ox) / geom.scale, y: (geom.oy - sy) / geom.scale };
  }
  function screenOf(v) { return { x: X(v.x), y: Y(v.y) }; }

  /* ── 尺寸 ── */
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
    const scale = Math.min(
      w / (WORLD.maxX - WORLD.minX),
      h / (WORLD.maxY - WORLD.minY)
    );
    geom = {
      w, h, scale,
      ox: w * ORIGIN_FRAC.x,
      oy: h * ORIGIN_FRAC.y,
    };
    draw();
  }

  /* ── 绘图小工具 ── */
  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function arrowHead(x, y, angle, size, color) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(
      x - size * Math.cos(angle - 0.42),
      y - size * Math.sin(angle - 0.42)
    );
    ctx.lineTo(
      x - size * Math.cos(angle + 0.42),
      y - size * Math.sin(angle + 0.42)
    );
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  /* ── 主绘制 ── */
  function draw() {
    if (!geom) return;
    const { w, h } = geom;
    const pal = currentPalette();

    ctx.clearRect(0, 0, w, h);

    // 网格
    ctx.lineWidth = 1;
    ctx.strokeStyle = pal.grid;
    for (let gx = Math.ceil(WORLD.minX); gx <= WORLD.maxX; gx++) {
      line(X(gx), 0, X(gx), h);
    }
    for (let gy = Math.ceil(WORLD.minY); gy <= WORLD.maxY; gy++) {
      line(0, Y(gy), w, Y(gy));
    }

    // 坐标轴
    ctx.strokeStyle = pal.axis;
    ctx.lineWidth = 1.2;
    line(0, Y(0), w, Y(0));
    line(X(0), 0, X(0), h);
    arrowHead(w - 6, Y(0), 0, 8, pal.axisHead);
    arrowHead(X(0), 6, -Math.PI / 2, 8, pal.axisHead);

    const { a, b } = state;
    const ox = X(0), oy = Y(0);

    // 平行四边形（张成区域）
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(X(a.x), Y(a.y));
    ctx.lineTo(X(a.x + b.x), Y(a.y + b.y));
    ctx.lineTo(X(b.x), Y(b.y));
    ctx.closePath();
    ctx.fillStyle = pal.parFill;
    ctx.fill();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = pal.parStroke;
    ctx.stroke();
    ctx.setLineDash([]);

    // 投影：b 在 a 上
    const dot = a.x * b.x + a.y * b.y;
    const aa = a.x * a.x + a.y * a.y;
    let px = 0, py = 0;
    if (aa > 1e-9) {
      px = (a.x * dot) / aa;
      py = (a.y * dot) / aa;
    }
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = pal.proj;
    ctx.lineWidth = 1.6;
    line(ox, oy, X(px), Y(py));
    ctx.strokeStyle = pal.perp;
    line(X(b.x), Y(b.y), X(px), Y(py));
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(X(px), Y(py), 3.5, 0, Math.PI * 2);
    ctx.fillStyle = pal.projDot;
    ctx.fill();

    // 向量
    const drawVector = (v, color, label, active) => {
      const sx = X(v.x), sy = Y(v.y);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = "round";
      ctx.shadowColor = color;
      ctx.shadowBlur = 9;
      line(ox, oy, sx, sy);
      ctx.restore();
      arrowHead(sx, sy, Math.atan2(sy - oy, sx - ox), 11, color);

      ctx.beginPath();
      ctx.arc(sx, sy, active ? 9 : 7, 0, Math.PI * 2);
      ctx.fillStyle = pal.handleBg;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      ctx.stroke();

      const text = `${label} (${fmt(v.x)}, ${fmt(v.y)})`;
      ctx.font = "600 13px ui-monospace, Menlo, monospace";
      const tw = ctx.measureText(text).width;
      let tx = sx + 12;
      let align = "left";
      if (tx + tw > geom.w - 6) {
        if (sx - 12 - tw >= 6) {
          tx = sx - 12;
          align = "right";
        } else {
          tx = Math.min(geom.w - tw - 6, Math.max(6, sx - tw / 2));
        }
      }
      let ty = sy - 12;
      if (align === "right") ty = sy - 26;
      if (ty < 16) ty = Math.min(geom.h - 6, sy + 24);
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.fillText(text, tx, ty);
    };

    drawVector(b, pal.b, "b", state.drag === "b" || state.hover === "b");
    drawVector(a, pal.a, "a", state.drag === "a" || state.hover === "a");

    // 夹角弧线
    let a0 = Math.atan2(-a.y, a.x);
    let a1 = Math.atan2(-b.y, b.x);
    let delta = a1 - a0;
    while (delta > Math.PI) delta -= 2 * Math.PI;
    while (delta < -Math.PI) delta += 2 * Math.PI;
    ctx.beginPath();
    ctx.arc(ox, oy, 30, a0, a0 + delta, delta < 0);
    ctx.strokeStyle = pal.angleArc;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const mid = a0 + delta / 2;
    const na = Math.hypot(a.x, a.y);
    const nb = Math.hypot(b.x, b.y);
    let angleLabel = "θ";
    if (na > 1e-9 && nb > 1e-9) {
      const ang = (Math.acos(clamp(dot / (na * nb), -1, 1)) * 180) / Math.PI;
      angleLabel = `θ = ${Math.round(ang)}°`;
    }
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = pal.angleText;
    ctx.textAlign = "center";
    ctx.fillText(angleLabel, ox + Math.cos(mid) * 52, oy + Math.sin(mid) * 52 + 4);
  }

  /* ── 统计面板 ── */
  function updateStats() {
    const { a, b } = state;
    const dot = a.x * b.x + a.y * b.y;
    const cross = a.x * b.y - a.y * b.x;
    const na = Math.hypot(a.x, a.y);
    const nb = Math.hypot(b.x, b.y);
    const cos = na > 1e-9 && nb > 1e-9 ? dot / (na * nb) : 0;
    const angle = (Math.acos(clamp(cos, -1, 1)) * 180) / Math.PI;
    const proj = na > 1e-9 ? dot / na : 0;

    if (els.dot) els.dot.textContent = fmt(dot);
    if (els.na) els.na.textContent = fmt(na);
    if (els.nb) els.nb.textContent = fmt(nb);
    if (els.angle) els.angle.textContent = `${angle.toFixed(1)}°`;
    if (els.proj) els.proj.textContent = fmt(proj);
    if (els.area) els.area.textContent = fmt(Math.abs(cross));

    if (!els.note) return;
    if (na < 1e-6 || nb < 1e-6) {
      els.note.textContent = "有一个向量是零向量，夹角与投影没有定义。";
    } else if (Math.abs(cross) < 0.03 * na * nb) {
      els.note.textContent = "a 与 b 近似共线（线性相关）：叉积 ≈ 0，面积趋于 0。";
    } else if (Math.abs(cos) < 0.03) {
      els.note.textContent = "a 与 b 近似垂直（正交）：点积 ≈ 0，投影长度为 0。";
    } else {
      els.note.textContent = "拖动两个向量的端点，观察点积、夹角、投影与面积如何联动。";
    }
  }

  /* ── 交互 ── */
  function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { sx: e.clientX - rect.left, sy: e.clientY - rect.top };
  }

  function hitTest(sx, sy) {
    if (!geom) return null;
    const pa = screenOf(state.a);
    const pb = screenOf(state.b);
    const da = Math.hypot(sx - pa.x, sy - pa.y);
    const db = Math.hypot(sx - pb.x, sy - pb.y);
    if (Math.min(da, db) > HANDLE_HIT) return null;
    return da <= db ? "a" : "b";
  }

  canvas.addEventListener("pointerdown", (e) => {
    const { sx, sy } = pointerPos(e);
    const hit = hitTest(sx, sy);
    if (!hit) return;
    state.drag = hit;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
    e.preventDefault();
    draw();
  });

  canvas.addEventListener("pointermove", (e) => {
    const { sx, sy } = pointerPos(e);
    if (state.drag) {
      const p = toWorld(sx, sy);
      const which = state.drag;
      const other = which === "a" ? state.b : state.a;
      state[which] = constrainVector({ x: snap(p.x), y: snap(p.y) }, other);
      draw();
      updateStats();
      return;
    }
    const hover = hitTest(sx, sy);
    if (hover !== state.hover) {
      state.hover = hover;
      canvas.style.cursor = hover ? "grab" : "default";
      draw();
    }
  });

  const endDrag = (e) => {
    if (!state.drag) return;
    state.drag = null;
    canvas.style.cursor = "default";
    if (e.pointerId !== undefined && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    draw();
    updateStats();
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  canvas.addEventListener("pointerleave", () => {
    if (state.drag || state.hover === null) return;
    state.hover = null;
    canvas.style.cursor = "default";
    draw();
  });

  // 键盘微调：方向键调 a，Shift + 方向键调 b
  canvas.addEventListener("keydown", (e) => {
    const dir = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    }[e.key];
    if (!dir) return;
    e.preventDefault();
    const which = e.shiftKey ? "b" : "a";
    const v = state[which];
    const other = which === "a" ? state.b : state.a;
    state[which] = constrainVector({
      x: snap(v.x + dir[0] * 0.1),
      y: snap(v.y + dir[1] * 0.1),
    }, other);
    draw();
    updateStats();
  });

  const resetBtn = root.querySelector(".vec-reset");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      state.a = { ...INITIAL.a };
      state.b = { ...INITIAL.b };
      state.drag = null;
      state.hover = null;
      draw();
      updateStats();
    });
  }

  // 主题切换时按新配色重绘
  window.addEventListener("theme-change", () => draw());

  new ResizeObserver(resize).observe(canvas);
  resize();

  // 供自动化测试读取的只读钩子
  root._vectorDemo = {
    a: () => ({ ...state.a }),
    b: () => ({ ...state.b }),
    geom: () => (geom ? { ...geom } : null),
  };
  updateStats();
}
