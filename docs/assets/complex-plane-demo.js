// 交互演示：复平面、共轭与旋转
// 拖动点 z，或调整实部/虚部；调节 φ 观察 z·u(φ) 旋转，并查看共轭 z̄ 的镜像关系。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.5)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    text: "rgba(232, 244, 255, 0.9)",
    muted: "rgba(139, 160, 192, 0.9)",
    vec: "#4cc9f0",
    conj: "#ffb703",
    rot: "#7ee787",
    circle: "rgba(232, 244, 255, 0.24)",
    labelBg: "rgba(11, 16, 32, 0.86)",
    labelBorder: "rgba(139, 160, 192, 0.35)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    text: "rgba(31, 41, 55, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    vec: "#0e7490",
    conj: "#b45309",
    rot: "#15803d",
    circle: "rgba(31, 41, 55, 0.25)",
    labelBg: "rgba(255, 253, 248, 0.92)",
    labelBorder: "rgba(31, 41, 55, 0.22)",
  },
};

export function initComplexPlaneDemo(root) {
  const canvas = root.querySelector("#complex-plane-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const aEl = root.querySelector("[data-ctrl='a']");
  const bEl = root.querySelector("[data-ctrl='b']");
  const phiEl = root.querySelector("[data-ctrl='phi']");
  const aOut = root.querySelector("[data-out='a']");
  const bOut = root.querySelector("[data-out='b']");
  const phiOut = root.querySelector("[data-out='phi']");
  const resetBtn = root.querySelector(".complex-plane-reset");
  const stA = root.querySelector("[data-stat='a']");
  const stB = root.querySelector("[data-stat='b']");
  const stR = root.querySelector("[data-stat='r']");
  const stArg = root.querySelector("[data-stat='arg']");

  const TAU = Math.PI * 2;
  const LIM = 3;
  const DEFAULTS = { a: 2, b: 1, phi: 60 };
  let geom = null;
  let dragging = false;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function values() {
    const a = parseFloat(aEl.value);
    const b = parseFloat(bEl.value);
    const phi = parseFloat(phiEl.value);
    const r = Math.hypot(a, b);
    const theta = Math.atan2(b, a);
    const phiRad = (phi * Math.PI) / 180;
    return {
      a,
      b,
      phi,
      r,
      theta,
      phiRad,
      rotA: r * Math.cos(theta + phiRad),
      rotB: r * Math.sin(theta + phiRad),
    };
  }

  function fmt(v) {
    return Math.abs(v) < 0.0005 ? "0.000" : v.toFixed(3);
  }

  function updateStats() {
    const { a, b, phi, r, theta } = values();
    if (aOut) aOut.textContent = a.toFixed(1);
    if (bOut) bOut.textContent = b.toFixed(1);
    if (phiOut) phiOut.textContent = `${Math.round(phi)}°`;
    if (stA) stA.textContent = fmt(a);
    if (stB) stB.textContent = fmt(b);
    if (stR) stR.textContent = fmt(r);
    if (stArg) {
      if (r < 0.0005) {
        stArg.textContent = "—";
      } else {
        let deg = (theta * 180) / Math.PI;
        if (deg < 0) deg += 360;
        stArg.textContent = `${deg.toFixed(1)}°`;
      }
    }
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

  function drawAxes(p) {
    const { w, h, cx, cy, unit } = geom;

    // 复平面网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let k = -LIM; k <= LIM; k++) {
      if (k === 0) continue;
      const x = cx + k * unit;
      const y = cy - k * unit;
      line(x, 0, x, h);
      line(0, y, w, y);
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
    ctx.fillText("Re", w - 26, cy - 14);
    ctx.fillText("Im", cx + 12, 14);
    ctx.fillText("O", cx - 16, cy + 15);

    // 刻度与数值
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1;
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    for (let k = -LIM; k <= LIM; k++) {
      if (k === 0) continue;
      const x = cx + k * unit;
      const y = cy - k * unit;
      line(x, cy - 4, x, cy + 4);
      line(cx - 4, y, cx + 4, y);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let k = -LIM; k <= LIM; k++) {
      if (k === 0) continue;
      ctx.fillText(String(k), cx + k * unit, cy + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let k = -LIM; k <= LIM; k++) {
      if (k === 0) continue;
      ctx.fillText(String(k), cx - 7, cy - k * unit);
    }
  }

  function point(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function vector(x, y, color, dashed) {
    const { cx, cy } = geom;
    ctx.save();
    if (dashed) ctx.setLineDash([6, 4]);
    ctx.strokeStyle = color;
    ctx.lineWidth = dashed ? 2 : 2.6;
    line(cx, cy, x, y);
    ctx.restore();
    arrowHead(x, y, Math.atan2(y - cy, x - cx), dashed ? 9 : 10, color);
  }

  function pointLabel(text, x, y, color) {
    const { cx, cy, unit } = geom;
    const align = x > cx + unit * 0.8 ? "right" : "left";
    const lx = align === "right" ? x - 12 : x + 12;
    const ly = y > cy ? y + 26 : y - 14;
    label(text, lx, ly, color, align);
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h, cx, cy, unit } = geom;
    ctx.clearRect(0, 0, w, h);
    drawAxes(p);

    const { a, b, phi, r, theta, phiRad, rotA, rotB } = values();
    const zx = cx + a * unit;
    const zy = cy - b * unit;
    const conjY = cy + b * unit;
    const rx = cx + rotA * unit;
    const ry = cy - rotB * unit;
    const nearZero = phi < 2 || phi > 358;

    if (r < 0.03) {
      point(cx, cy, 5.5, p.vec);
      label("z=0", cx + 12, cy - 14, p.vec, "left");
      return;
    }

    // 模长圆：旋转前后都落在同一个圆上
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = p.circle;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * unit, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // 共轭：关于实轴的镜像
    if (Math.abs(b) > 0.03) {
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = p.conj;
      ctx.globalAlpha = 0.5;
      line(zx, zy, zx, conjY);
      ctx.restore();
      vector(zx, conjY, p.conj, true);
      point(zx, conjY, 4.5, p.conj);
      pointLabel("z̄", zx, conjY, p.conj);
    }

    // z 本身
    vector(zx, zy, p.vec, false);
    point(zx, zy, 5.5, p.vec);
    pointLabel("z", zx, zy, p.vec);

    // z·u(φ)：旋转 φ 后的点
    if (nearZero) {
      ctx.beginPath();
      ctx.arc(zx, zy, 10, 0, TAU);
      ctx.strokeStyle = p.rot;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else {
      vector(rx, ry, p.rot, false);
      point(rx, ry, 5.5, p.rot);
      pointLabel("z·u(φ)", rx, ry, p.rot);

      const arcR = Math.min(64, Math.max(28, r * unit * 0.45));
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, -theta, -(theta + phiRad), true);
      ctx.strokeStyle = p.rot;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      const mid = theta + phiRad / 2;
      label(
        "φ",
        cx + Math.cos(mid) * (arcR + 12),
        cy - Math.sin(mid) * (arcR + 12),
        p.rot,
        "center"
      );
    }
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function setFromPointer(sx, sy) {
    if (!geom) return;
    const a = clamp((sx - geom.cx) / geom.unit, -LIM, LIM);
    const b = clamp((geom.cy - sy) / geom.unit, -LIM, LIM);
    aEl.value = (Math.round(a * 10) / 10).toFixed(1);
    bEl.value = (Math.round(b * 10) / 10).toFixed(1);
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

  // 键盘微调：方向键移动 z
  canvas.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 0.5 : 0.1;
    let a = parseFloat(aEl.value);
    let b = parseFloat(bEl.value);
    let handled = true;
    switch (e.key) {
      case "ArrowLeft":
        a -= step;
        break;
      case "ArrowRight":
        a += step;
        break;
      case "ArrowUp":
        b += step;
        break;
      case "ArrowDown":
        b -= step;
        break;
      default:
        handled = false;
    }
    if (!handled) return;
    a = clamp(Math.round(a * 10) / 10, -LIM, LIM);
    b = clamp(Math.round(b * 10) / 10, -LIM, LIM);
    aEl.value = a.toFixed(1);
    bEl.value = b.toFixed(1);
    updateStats();
    draw();
    e.preventDefault();
  });

  aEl.addEventListener("input", () => {
    updateStats();
    draw();
  });
  bEl.addEventListener("input", () => {
    updateStats();
    draw();
  });
  phiEl.addEventListener("input", () => {
    updateStats();
    draw();
  });

  function reset() {
    aEl.value = String(DEFAULTS.a);
    bEl.value = String(DEFAULTS.b);
    phiEl.value = String(DEFAULTS.phi);
    updateStats();
    draw();
  }

  if (resetBtn) resetBtn.addEventListener("click", reset);

  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._complexPlaneDemo = {
    a: () => values().a,
    b: () => values().b,
    phi: () => values().phi,
    r: () => values().r,
    arg: () => {
      const { r, theta } = values();
      if (r < 0.0005) return null;
      let deg = (theta * 180) / Math.PI;
      if (deg < 0) deg += 360;
      return deg;
    },
    reset,
    set: (a, b, phi) => {
      aEl.value = clamp(a, -LIM, LIM).toFixed(1);
      bEl.value = clamp(b, -LIM, LIM).toFixed(1);
      phiEl.value = String(((Math.round(phi) % 360) + 360) % 360);
      updateStats();
      draw();
    },
  };
}
