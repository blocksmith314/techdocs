// 交互演示：分部积分的几何意义（一般积分区间）
// 固定曲线 v(u) = 0.4u² + 0.5（u ≥ 0），调节 A=(u1,v1) 到 B=(u2,v2)。
// 外框矩形 [0,u2]×[0,v2] 减去内框 [0,u1]×[0,v1] 后，
// 剩余 L 形区域被曲线分成：
//   区域 A（蓝色，竖直切条）面积 = ∫_{u1}^{u2} v du
//   区域 B（橙色，水平切条）面积 = ∫_{v1}^{v2} u dv
// 两者之和 = u2 v2 - u1 v1。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "rgba(232, 244, 255, 0.9)",
    a1Fill: "rgba(76, 201, 240, 0.16)",
    a1Line: "rgba(76, 201, 240, 0.42)",
    a2Fill: "rgba(255, 183, 3, 0.16)",
    a2Line: "rgba(255, 183, 3, 0.42)",
    innerFill: "rgba(139, 160, 192, 0.08)",
    innerStroke: "rgba(139, 160, 192, 0.45)",
    outer: "rgba(139, 160, 192, 0.55)",
    curve: "#e8f4ff",
    point: "#4cc9f0",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    text: "rgba(31, 41, 55, 0.9)",
    a1Fill: "rgba(14, 116, 144, 0.13)",
    a1Line: "rgba(14, 116, 144, 0.42)",
    a2Fill: "rgba(180, 83, 9, 0.13)",
    a2Line: "rgba(180, 83, 9, 0.42)",
    innerFill: "rgba(31, 41, 55, 0.05)",
    innerStroke: "rgba(31, 41, 55, 0.35)",
    outer: "rgba(31, 41, 55, 0.45)",
    curve: "#1f2937",
    point: "#0e7490",
  },
};

export function initIbpDemo(root) {
  const canvas = root.querySelector("#ibp-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const u1El = root.querySelector("[data-ctrl='u1']");
  const u2El = root.querySelector("[data-ctrl='u2']");
  const u1Out = root.querySelector("[data-out='u1']");
  const u2Out = root.querySelector("[data-out='u2']");
  const resetBtn = root.querySelector(".ibp-reset");
  const modeBtns = [...root.querySelectorAll(".seg button[data-mode]")];
  const stU1 = root.querySelector("[data-stat='u1']");
  const stU2 = root.querySelector("[data-stat='u2']");
  const stV1 = root.querySelector("[data-stat='v1']");
  const stV2 = root.querySelector("[data-stat='v2']");
  const stArea1 = root.querySelector("[data-stat='area1']");
  const stArea2 = root.querySelector("[data-stat='area2']");
  const stCheck = root.querySelector("[data-stat='check']");

  const U_MAX = 3.0;
  const V_MAX = 4.5;
  const DEFAULTS = { u1: 1.0, u2: 2.5, mode: "both" };
  let mode = DEFAULTS.mode;
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function vOf(u) {
    return 0.4 * u * u + 0.5;
  }

  function uOf(v) {
    return Math.sqrt(Math.max(0, (v - 0.5) / 0.4));
  }

  function values() {
    let u1 = parseFloat(u1El.value);
    let u2 = parseFloat(u2El.value);
    if (u1 >= u2) u1 = Math.max(0, u2 - 0.1);
    const v1 = vOf(u1);
    const v2 = vOf(u2);
    const d3 = u2 * u2 * u2 - u1 * u1 * u1;
    const du = u2 - u1;
    const area1 = (0.4 / 3) * d3 + 0.5 * du; // ∫_{u1}^{u2} v(u) du
    const area2 = (0.8 / 3) * d3;            // ∫_{v1}^{v2} u(v) dv
    const check = u2 * v2 - u1 * v1;
    return { u1, u2, v1, v2, area1, area2, check };
  }

  function fmt(v) {
    return v.toFixed(3);
  }

  function updateStats() {
    const { u1, u2, v1, v2, area1, area2, check } = values();
    if (u1Out) u1Out.textContent = u1.toFixed(1);
    if (u2Out) u2Out.textContent = u2.toFixed(1);
    if (stU1) stU1.textContent = u1.toFixed(1);
    if (stU2) stU2.textContent = u2.toFixed(1);
    if (stV1) stV1.textContent = fmt(v1);
    if (stV2) stV2.textContent = fmt(v2);
    if (stArea1) stArea1.textContent = fmt(area1);
    if (stArea2) stArea2.textContent = fmt(area2);
    if (stCheck) stCheck.textContent = fmt(check);
  }

  function syncModeButtons() {
    for (const btn of modeBtns) {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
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
    const padL = 48;
    const padR = 20;
    const padT = 34;
    const padB = 34;
    geom = {
      w,
      h,
      x0: padL,
      x1: w - padR,
      top: padT,
      bottom: h - padB,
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
    const { u1, u2, v1, v2 } = values();
    const { w, h, x0, x1, top, bottom } = geom;
    const vx = (u) => x0 + (u / U_MAX) * (x1 - x0);
    const vy = (v) => bottom - (v / V_MAX) * (bottom - top);
    const N = 240;

    ctx.clearRect(0, 0, w, h);

    // 标题
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("u–v 平面：固定曲线 v(u) = 0.4u² + 0.5", x0, top - 18);

    // 网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let u = 1; u <= 3; u++) line(vx(u), top, vx(u), bottom);
    for (let v = 1; v <= 4; v++) line(x0, vy(v), x1, vy(v));
    ctx.restore();

    // 内框 [0,u1]×[0,v1]
    ctx.fillStyle = p.innerFill;
    ctx.fillRect(x0, vy(v1), vx(u1) - x0, vy(0) - vy(v1));

    // 区域 A：曲线下方，∫_{u1}^{u2} v du
    if (mode !== "udv") {
      ctx.beginPath();
      ctx.moveTo(vx(u1), vy(0));
      for (let i = 0; i <= N; i++) {
        const u = u1 + (i / N) * (u2 - u1);
        ctx.lineTo(vx(u), vy(vOf(u)));
      }
      ctx.lineTo(vx(u2), vy(0));
      ctx.closePath();
      ctx.fillStyle = p.a1Fill;
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = p.a1Line;
      ctx.lineWidth = 1;
      for (let i = 1; i < 10; i++) {
        const u = u1 + (i / 10) * (u2 - u1);
        line(vx(u), vy(0), vx(u), vy(vOf(u)));
      }
      ctx.restore();
    }

    // 区域 B：曲线左侧，∫_{v1}^{v2} u dv
    if (mode !== "vdu") {
      ctx.beginPath();
      ctx.moveTo(vx(0), vy(v1));
      ctx.lineTo(vx(u1), vy(v1));
      for (let i = 1; i <= N; i++) {
        const u = u1 + (i / N) * (u2 - u1);
        ctx.lineTo(vx(u), vy(vOf(u)));
      }
      ctx.lineTo(vx(0), vy(v2));
      ctx.closePath();
      ctx.fillStyle = p.a2Fill;
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = p.a2Line;
      ctx.lineWidth = 1;
      for (let i = 1; i < 10; i++) {
        const v = v1 + (i / 10) * (v2 - v1);
        line(vx(0), vy(v), vx(uOf(v)), vy(v));
      }
      ctx.restore();
    }

    // 曲线 v(u) = 0.4u² + 0.5
    ctx.strokeStyle = p.curve;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * U_MAX;
      const x = vx(u);
      const y = vy(vOf(u));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 外框与内框虚线
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = p.outer;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(vx(0), vy(v2), vx(u2) - vx(0), vy(0) - vy(v2));
    ctx.strokeStyle = p.innerStroke;
    ctx.lineWidth = 1;
    ctx.strokeRect(vx(0), vy(v1), vx(u1) - vx(0), vy(0) - vy(v1));
    ctx.restore();

    // 坐标轴
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(x0, bottom, x1, bottom);
    line(x0, top, x0, bottom);

    // 刻度
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let u = 0; u <= 3; u++) ctx.fillText(String(u), vx(u), bottom + 7);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let v = 0; v <= 4; v++) ctx.fillText(String(v), x0 - 7, vy(v));
    ctx.fillStyle = p.muted;
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.textAlign = "left";
    ctx.fillText("u", x1 - 2, bottom - 12);
    ctx.textAlign = "right";
    ctx.fillText("v", x0 - 7, top - 8);

    // 端点 A、B
    const ax = vx(u1);
    const ay = vy(v1);
    const bx = vx(u2);
    const by = vy(v2);
    ctx.fillStyle = p.point;
    for (const [x, y] of [[ax, ay], [bx, by]]) {
      ctx.beginPath();
      ctx.arc(x, y, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = p.text;
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.textBaseline = "middle";
    if (ax < x0 + 76) {
      ctx.textAlign = "left";
      ctx.fillText("A(u₁,v₁)", ax + 6, ay - 12);
    } else {
      ctx.textAlign = "right";
      ctx.fillText("A(u₁,v₁)", ax - 8, ay + 10);
    }
    if (bx > x1 - 76) {
      ctx.textAlign = "right";
      ctx.fillText("B(u₂,v₂)", bx - 8, by - 12);
    } else {
      ctx.textAlign = "left";
      ctx.fillText("B(u₂,v₂)", bx + 8, by - 10);
    }
  }

  function handleU1() {
    let u1 = parseFloat(u1El.value);
    let u2 = parseFloat(u2El.value);
    if (u1 >= u2 - 0.05) {
      u2 = Math.min(3, u1 + 0.1);
      if (u2 <= u1) {
        u1 = Math.max(0, u2 - 0.1);
        u1El.value = u1.toFixed(1);
      }
      u2El.value = u2.toFixed(1);
    }
    updateStats();
    draw();
  }

  function handleU2() {
    let u2 = parseFloat(u2El.value);
    let u1 = parseFloat(u1El.value);
    if (u2 <= u1 + 0.05) {
      u1 = Math.max(0, u2 - 0.1);
      u1El.value = u1.toFixed(1);
    }
    updateStats();
    draw();
  }

  u1El.addEventListener("input", handleU1);
  u2El.addEventListener("input", handleU2);

  for (const btn of modeBtns) {
    btn.addEventListener("click", () => {
      mode = btn.dataset.mode;
      syncModeButtons();
      draw();
    });
  }

  function reset() {
    u1El.value = String(DEFAULTS.u1);
    u2El.value = String(DEFAULTS.u2);
    mode = DEFAULTS.mode;
    syncModeButtons();
    updateStats();
    draw();
  }

  if (resetBtn) resetBtn.addEventListener("click", reset);

  syncModeButtons();
  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._ibpDemo = {
    u1: () => values().u1,
    u2: () => values().u2,
    v1: () => values().v1,
    v2: () => values().v2,
    area1: () => values().area1,
    area2: () => values().area2,
    check: () => values().check,
    mode: () => mode,
    reset,
    set: (u1, u2) => {
      u1El.value = String(u1);
      u2El.value = String(u2);
      updateStats();
      draw();
    },
    setMode: (m) => {
      mode = m;
      syncModeButtons();
      draw();
    },
  };
}
