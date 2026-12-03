// 交互演示：单位圆旋转向量生成正弦波
// 支持可选的第二成分（叠加 f₂、A₂），显示两个分量与合成波形、双谱线。
// 暂停时可拖动圆上的点手动绘制波形；主题切换时自动重绘。

const PALETTES = {
  dark: {
    grid: "rgba(139, 160, 192, 0.10)",
    axis: "rgba(139, 160, 192, 0.40)",
    text: "rgba(232, 244, 255, 0.82)",
    muted: "rgba(139, 160, 192, 0.9)",
    vec: "#4cc9f0",
    vec2: "#ffb703",
    wave: "#e8f4ff",
    connect: "rgba(232, 244, 255, 0.28)",
    arc: "rgba(232, 244, 255, 0.45)",
    markerBg: "#0b1020",
    labelBg: "rgba(11, 16, 32, 0.88)",
    labelBorder: "rgba(139, 160, 192, 0.45)",
    peak: "#ffb703",
  },
  light: {
    grid: "rgba(31, 41, 55, 0.09)",
    axis: "rgba(31, 41, 55, 0.35)",
    text: "rgba(31, 41, 55, 0.82)",
    muted: "rgba(107, 114, 128, 0.95)",
    vec: "#0e7490",
    vec2: "#b45309",
    wave: "#1f2937",
    connect: "rgba(31, 41, 55, 0.28)",
    arc: "rgba(31, 41, 55, 0.4)",
    markerBg: "#fffdf8",
    labelBg: "rgba(255, 253, 248, 0.92)",
    labelBorder: "rgba(31, 41, 55, 0.25)",
    peak: "#b45309",
  },
};

export function initRotationDemo(root) {
  const canvas = root.querySelector("#rotation-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const specCanvas = root.querySelector("#spectrum-canvas");
  const specCtx = specCanvas ? specCanvas.getContext("2d") : null;

  const fEl = root.querySelector("[data-ctrl='f']");
  const aEl = root.querySelector("[data-ctrl='a']");
  const phiEl = root.querySelector("[data-ctrl='phi']");
  const f2El = root.querySelector("[data-ctrl='f2']");
  const a2El = root.querySelector("[data-ctrl='a2']");
  const phi2El = root.querySelector("[data-ctrl='phi2']");
  const dualEl = root.querySelector("[data-ctrl='dual']");
  const chainEl = root.querySelector("[data-ctrl='chain']");
  const fOut = root.querySelector("[data-out='f']");
  const aOut = root.querySelector("[data-out='a']");
  const phiOut = root.querySelector("[data-out='phi']");
  const f2Out = root.querySelector("[data-out='f2']");
  const a2Out = root.querySelector("[data-out='a2']");
  const phi2Out = root.querySelector("[data-out='phi2']");
  const playBtn = root.querySelector(".demo-play");
  const stF = root.querySelector("[data-stat='f']");
  const stW = root.querySelector("[data-stat='w']");
  const stT = root.querySelector("[data-stat='t']");
  const stPhase = root.querySelector("[data-stat='phase']");
  const stPhase2 = root.querySelector("[data-stat='phase2']");
  const stF2 = root.querySelector("[data-stat='f2']");
  const stW2 = root.querySelector("[data-stat='w2']");
  const stT2 = root.querySelector("[data-stat='t2']");

  const WINDOW = 4; // 波形显示的最近秒数
  const TAU = Math.PI * 2;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let playing = !reduced;
  let rafId = 0;
  let lastTs = 0;
  let theta = 0; // 成分 1 的相位（持续累加）
  let theta2 = 0; // 成分 2 的相位
  let now = 0; // 动画时间
  let samples = []; // { t, v1, v2 } 最近 WINDOW 秒
  let geom = null;
  let dual = false;
  let chain = false;
  let dragging = false;
  let dragIdx = 0;
  let dragCenter = { x: 0, y: 0 };

  const freq = () => parseFloat(fEl.value);
  const amp = () => parseFloat(aEl.value);
  const phi = () => (parseFloat(phiEl.value) * Math.PI) / 180;
  const freq2 = () => parseFloat(f2El.value);
  const amp2 = () => parseFloat(a2El.value);
  const phi2 = () => (parseFloat(phi2El.value) * Math.PI) / 180;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  /* ── 通用绘图工具 ── */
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

  function drawCoordLabel(px, py, xv, yv, p) {
    const text = `(${xv.toFixed(2)}, ${yv.toFixed(2)})`;
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    const tw = ctx.measureText(text).width;
    const padX = 6;
    const boxW = tw + padX * 2;
    const boxH = 20;

    let align = px >= geom.cx ? "left" : "right";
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

  /* ── 波形历史 ── */
  function resetTrace() {
    const F1 = freq();
    const A1 = amp();
    const P1 = phi();
    const F2 = freq2();
    const A2 = amp2();
    const P2 = phi2();
    samples = [];
    for (let s = 0; s <= WINDOW + 1e-9; s += WINDOW / 240) {
      samples.push({
        t: s,
        v1: A1 * Math.sin(TAU * F1 * s + P1),
        v2: A2 * Math.sin(TAU * F2 * s + P2),
      });
    }
    now = WINDOW;
    theta = TAU * F1 * WINDOW + P1;
    theta2 = TAU * F2 * WINDOW + P2;
  }

  function syncLabels() {
    fOut.textContent = `${freq().toFixed(2)} Hz`;
    aOut.textContent = amp().toFixed(2);
    if (phiOut) phiOut.textContent = `${Math.round(parseFloat(phiEl.value))}°`;
    if (f2Out) f2Out.textContent = `${freq2().toFixed(2)} Hz`;
    if (a2Out) a2Out.textContent = amp2().toFixed(2);
    if (phi2Out) phi2Out.textContent = `${Math.round(parseFloat(phi2El.value))}°`;
  }

  function updateStats() {
    const F1 = freq();
    const F2 = freq2();
    if (stF) stF.textContent = `${F1.toFixed(2)} Hz`;
    if (stW) stW.textContent = `${(TAU * F1).toFixed(2)} rad/s`;
    if (stT) stT.textContent = `${(1 / F1).toFixed(2)} s`;
    if (stPhase) {
      const deg = ((theta * 180) / Math.PI + 360) % 360;
      stPhase.textContent = `${deg.toFixed(0)}°`;
    }
    if (stPhase2) {
      const deg2 = ((theta2 * 180) / Math.PI + 360) % 360;
      stPhase2.textContent = `${deg2.toFixed(0)}°`;
    }
    if (stF2) stF2.textContent = `${F2.toFixed(2)} Hz`;
    if (stW2) stW2.textContent = `${(TAU * F2).toFixed(2)} rad/s`;
    if (stT2) stT2.textContent = `${(1 / F2).toFixed(2)} s`;
  }

  function setDualUI(on) {
    root.querySelectorAll(".dual-controls").forEach((el) => {
      el.hidden = !on;
    });
    root.querySelectorAll(".dual-only").forEach((el) => {
      el.hidden = !on;
    });
  }

  /* ── 布局 ── */
  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padL = 28;
    const padR = 24;
    const innerW = Math.max(160, w - padL - padR);
    const circleW = innerW * 0.52;
    const ampScale = Math.max(
      24,
      Math.min((h / 2 - 54) / 1.55, (circleW / 2 - 26) / 1.55)
    );
    const cx = padL + circleW / 2;
    const cy = h / 2;
    geom = {
      w, h, ampScale, cx, cy,
      waveStart: padL + circleW + 26,
      waveEnd: w - padR,
    };
    draw();
  }

  // 双成分时缩放，保证合成波不超出画布
  function visualScale() {
    if (!geom) return 1;
    const totalA = amp() + (dual ? amp2() : 0);
    return (geom.ampScale * 1.5) / Math.max(1.5, totalA);
  }

  function componentCenter(which) {
    if (which === 2 && dual && chain) {
      const sc = visualScale();
      return {
        x: geom.cx + amp() * sc * Math.cos(theta),
        y: geom.cy - amp() * sc * Math.sin(theta),
      };
    }
    return { x: geom.cx, y: geom.cy };
  }

  function handles() {
    if (!geom) return [];
    const sc = visualScale();
    const c2 = componentCenter(2);
    const list = [{
      idx: 1,
      x: geom.cx + amp() * sc * Math.cos(theta),
      y: geom.cy - amp() * sc * Math.sin(theta),
      r: amp() * sc,
      cx: geom.cx,
      cy: geom.cy,
    }];
    if (dual) {
      list.push({
        idx: 2,
        x: c2.x + amp2() * sc * Math.cos(theta2),
        y: c2.y - amp2() * sc * Math.sin(theta2),
        r: amp2() * sc,
        cx: c2.x,
        cy: c2.y,
      });
    }
    return list;
  }

  function handlePos() {
    if (!geom) return null;
    const h = handles()[0];
    return h ? { ...h, cx: geom.cx, cy: geom.cy } : null;
  }

  /* ── 主绘制 ── */
  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h, ampScale, cx, cy, waveStart, waveEnd } = geom;
    const A1 = amp();
    const A2 = amp2();
    const totalA = A1 + (dual ? A2 : 0);
    const sc = visualScale();
    const r1 = A1 * sc;
    const r2 = A2 * sc;
    const rMax = Math.max(A1, dual ? A2 : 0) * sc;
    const waveW = waveEnd - waveStart;
    const waveTop = cy - ampScale * 1.5;
    const waveBot = cy + ampScale * 1.5;

    ctx.clearRect(0, 0, w, h);

    // ── 左侧：单位圆 ──
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.grid;
    line(cx - rMax - 16, cy, cx + rMax + 16, cy);
    line(cx, cy - rMax - 16, cx, cy + rMax + 16);

    ctx.beginPath();
    ctx.arc(cx, cy, rMax, 0, Math.PI * 2);
    ctx.strokeStyle = p.axis;
    ctx.stroke();

    // 成分 1 的旋转角弧
    const ang = ((theta % TAU) + TAU) % TAU;
    if (r1 > 14) {
      const arcR = Math.min(30, r1 * 0.45);
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, 0, -ang, true);
      ctx.strokeStyle = p.arc;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // 角度标签
    ctx.font = "600 11.5px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.fillText(dual ? "θ₁" : "θ", cx + 8, cy - 10);

    function drawVector(angle, radius, color, start = { x: cx, y: cy }, projections = true) {
      const vx = start.x + radius * Math.cos(angle);
      const vy = start.y - radius * Math.sin(angle);

      if (projections) {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = p.connect;
        line(vx, vy, vx, cy);
        line(vx, vy, waveEnd, vy);
        ctx.setLineDash([]);
      }

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.shadowColor = color;
      ctx.shadowBlur = 9;
      line(start.x, start.y, vx, vy);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(vx, vy, 5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      return { x: vx, y: vy };
    }

    function drawSumVector(tip) {
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = p.wave;
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 2.2;
      line(cx, cy, tip.x, tip.y);
      ctx.restore();

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = p.connect;
      line(tip.x, tip.y, waveEnd, tip.y);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 7, 0, Math.PI * 2);
      ctx.strokeStyle = p.wave;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    const p1 = drawVector(theta, r1, p.vec);
    let p2 = null;
    if (dual) {
      if (chain) {
        p2 = drawVector(theta2, r2, p.vec2, p1, false);
        drawSumVector(p2);
      } else {
        p2 = drawVector(theta2, r2, p.vec2);
      }
    }

    // 圆心
    ctx.beginPath();
    ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = p.muted;
    ctx.fill();

    // 双成分时标注向量编号
    if (dual) {
      ctx.font = "600 11px ui-monospace, Menlo, monospace";
      ctx.fillStyle = p.vec;
      ctx.fillText("1", p1.x + 8, p1.y - 8);
      if (p2) {
        if (chain) {
          ctx.fillStyle = p.wave;
          ctx.fillText("1+2", p2.x + 10, p2.y - 10);
        } else {
          ctx.fillStyle = p.vec2;
          ctx.fillText("2", p2.x + 8, p2.y - 8);
        }
      }
    }

    // 暂停时显示第一个点的坐标（单成分模式）
    if (!playing && !dual) {
      drawCoordLabel(p1.x, p1.y, A1 * Math.cos(theta), A1 * Math.sin(theta), p);
    }

    // ── 右侧：时域波形 ──
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.grid;
    for (let k = 0; k <= WINDOW; k++) {
      const gx = waveEnd - k * (waveW / WINDOW);
      line(gx, waveTop, gx, waveBot);
    }
    const waveRange = dual ? Math.max(0.1, totalA) : A1;
    for (const v of [-waveRange, 0, waveRange]) {
      const gy = cy - v * sc;
      line(waveStart, gy, waveEnd, gy);
    }

    // 时间刻度
    ctx.font = "10.5px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    for (let k = 0; k <= WINDOW; k++) {
      const gx = waveEnd - k * (waveW / WINDOW);
      ctx.fillText(k === 0 ? "现在" : `-${k}s`, gx, h - 8);
    }

    function curve(valueOf, color, width, alpha) {
      ctx.beginPath();
      let started = false;
      for (const s of samples) {
        const gx = waveEnd - (now - s.t) * (waveW / WINDOW);
        if (gx < waveStart - 1) continue;
        const gy = cy - valueOf(s) * sc;
        if (!started) { ctx.moveTo(gx, gy); started = true; }
        else ctx.lineTo(gx, gy);
      }
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (dual) {
      curve((s) => s.v1, p.vec, 1.2, 0.35);
      curve((s) => s.v2, p.vec2, 1.2, 0.35);
    }
    curve((s) => s.v1 + (dual ? s.v2 : 0), p.wave, 1.8, 1);

    // 合成波当前点
    const sumNow = A1 * Math.sin(theta) + (dual ? A2 * Math.sin(theta2) : 0);
    const headY = cy - sumNow * sc;
    ctx.beginPath();
    ctx.arc(waveEnd, headY, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = p.markerBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.vec;
    ctx.stroke();

    // 分量在当前时刻的小点
    if (dual) {
      const y1 = cy - A1 * Math.sin(theta) * sc;
      const y2 = cy - A2 * Math.sin(theta2) * sc;
      ctx.beginPath();
      ctx.arc(waveEnd, y1, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = p.vec;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(waveEnd, y2, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = p.vec2;
      ctx.fill();
    }

    // 标题
    ctx.font = "600 12.5px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillStyle = p.text;
    ctx.textAlign = "center";
    ctx.fillText("旋转向量 · 半径按 A 缩放", cx, 20);
    ctx.fillText(
      dual ? "时域波形：两个分量 + 合成" : "时域波形 x(t) = A·sin(θ)",
      (waveStart + waveEnd) / 2,
      20
    );

    drawSpectrum(p);
  }

  function drawSpectrum(p) {
    if (!specCanvas || !specCtx) return;
    const w = specCanvas.clientWidth;
    const h = specCanvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (specCanvas.width !== Math.round(w * dpr) || specCanvas.height !== Math.round(h * dpr)) {
      specCanvas.width = Math.round(w * dpr);
      specCanvas.height = Math.round(h * dpr);
    }
    specCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    specCtx.clearRect(0, 0, w, h);

    const comps = [{ f: freq(), a: amp(), color: p.vec }];
    if (dual) comps.push({ f: freq2(), a: amp2(), color: p.vec2 });

    const F_MAX = 3;
    const pad = { l: 54, r: 18, t: 30, b: 26 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    // 纵轴固定为振幅滑块的最大值，便于直接比较不同 A 下的谱线高度
    const yMax = parseFloat(aEl.max) || 1.5;
    const X = (f) => pad.l + (f / F_MAX) * pw;
    const Y = (v) => pad.t + ph - (v / yMax) * ph;
    const y0 = Y(0);

    specCtx.lineWidth = 1;
    specCtx.strokeStyle = p.grid;
    for (let f = 0; f <= F_MAX + 1e-9; f += 0.5) {
      const gx = X(f);
      specCtx.beginPath();
      specCtx.moveTo(gx, pad.t);
      specCtx.lineTo(gx, pad.t + ph);
      specCtx.stroke();
    }

    specCtx.strokeStyle = p.axis;
    specCtx.beginPath();
    specCtx.moveTo(pad.l, y0);
    specCtx.lineTo(pad.l + pw, y0);
    specCtx.stroke();

    specCtx.font = "10.5px ui-monospace, Menlo, monospace";
    specCtx.fillStyle = p.muted;
    specCtx.textAlign = "center";
    for (let f = 0; f <= F_MAX + 1e-9; f += 0.5) {
      specCtx.fillText(f.toFixed(1).replace(/\.0$/, ""), X(f), pad.t + ph + 16);
    }
    specCtx.textAlign = "right";
    specCtx.fillText(yMax.toFixed(1), pad.l - 8, pad.t + 8);

    comps.forEach((c, i) => {
      const gx = X(c.f);
      const gy = Y(c.a);
      specCtx.strokeStyle = c.color;
      specCtx.lineWidth = 2.5;
      specCtx.beginPath();
      specCtx.moveTo(gx, y0);
      specCtx.lineTo(gx, gy);
      specCtx.stroke();

      specCtx.beginPath();
      specCtx.arc(gx, gy, 3.5, 0, Math.PI * 2);
      specCtx.fillStyle = c.color;
      specCtx.fill();

      const lx = Math.min(Math.max(gx, pad.l + 44), pad.l + pw - 44);
      let ly = Math.max(pad.t + 10, gy - 10);
      if (i === 1 && Math.abs(comps[1].f - comps[0].f) < 0.4) {
        ly = Math.max(pad.t + 10, ly - 16);
      }
      specCtx.font = "600 11px ui-monospace, Menlo, monospace";
      specCtx.fillStyle = c.color;
      specCtx.textAlign = "center";
      specCtx.fillText(`${c.f.toFixed(2)} Hz · A = ${c.a.toFixed(2)}`, lx, ly);
    });

    specCtx.font = "600 12.5px -apple-system, 'PingFang SC', sans-serif";
    specCtx.fillStyle = p.text;
    specCtx.textAlign = "left";
    specCtx.fillText(
      dual ? "频域 · 幅度谱（两个频率成分）" : "频域 · 幅度谱（单一频率成分）",
      pad.l,
      18
    );
  }

  /* ── 动画 ── */
  function tick(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    theta += TAU * freq() * dt;
    theta2 += TAU * freq2() * dt;
    now += dt;
    samples.push({
      t: now,
      v1: amp() * Math.sin(theta),
      v2: amp2() * Math.sin(theta2),
    });
    while (samples.length && now - samples[0].t > WINDOW) samples.shift();

    draw();
    updateStats();
    if (playing) rafId = requestAnimationFrame(tick);
  }

  function updatePlayBtn() {
    playBtn.textContent = playing ? "暂停" : "播放";
  }

  function start() {
    if (playing) return;
    playing = true;
    dragging = false;
    dragIdx = 0;
    canvas.style.cursor = "default";
    lastTs = 0;
    rafId = requestAnimationFrame(tick);
    updatePlayBtn();
  }

  function stop() {
    playing = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    updatePlayBtn();
    draw();
    updateStats();
  }

  /* ── 暂停时：拖动圆上的点，手动绘制波形 ── */
  function wrapDelta(a) {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  }

  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function nearestHandle(px, py) {
    const list = handles();
    let best = null;
    let bestD = 24;
    for (const h of list) {
      const d = Math.hypot(px - h.x, py - h.y);
      if (d <= bestD) {
        best = h;
        bestD = d;
      }
    }
    return best;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (playing || !geom) return;
    const pt = canvasPoint(e);
    const hit = nearestHandle(pt.x, pt.y);
    if (!hit) return;

    dragging = true;
    dragIdx = hit.idx;
    dragCenter = { x: hit.cx, y: hit.cy };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
    e.preventDefault();

    const raw = Math.atan2(dragCenter.y - pt.y, pt.x - dragCenter.x);
    if (hit.idx === 1) theta += wrapDelta(raw - theta);
    else theta2 += wrapDelta(raw - theta2);
    samples.push({
      t: now,
      v1: amp() * Math.sin(theta),
      v2: amp2() * Math.sin(theta2),
    });
    draw();
    updateStats();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!geom) return;
    const pt = canvasPoint(e);

    if (dragging) {
      const which = dragIdx;
      const raw = Math.atan2(dragCenter.y - pt.y, pt.x - dragCenter.x);
      const startTheta = which === 1 ? theta : theta2;
      const delta = wrapDelta(raw - startTheta);
      const Fdrag = which === 1 ? freq() : freq2();
      // 首尾相接时冻结另一分量，保证被拖动向量绕固定的端点旋转
      const Fother = chain ? 0 : (which === 1 ? freq2() : freq());
      const otherStart = which === 1 ? theta2 : theta;
      const steps = Math.max(1, Math.min(24, Math.ceil(Math.abs(delta) / 0.12)));
      const dtTotal = Fdrag > 0 ? Math.abs(delta) / (TAU * Fdrag) : 0;

      for (let s = 1; s <= steps; s++) {
        const th = startTheta + delta * (s / steps);
        const otherTh = otherStart + TAU * Fother * (dtTotal * (s / steps));
        now += dtTotal / steps;
        if (which === 1) {
          theta = th;
          theta2 = otherTh;
        } else {
          theta2 = th;
          theta = otherTh;
        }
        samples.push({
          t: now,
          v1: amp() * Math.sin(theta),
          v2: amp2() * Math.sin(theta2),
        });
      }
      while (samples.length && now - samples[0].t > WINDOW) samples.shift();

      draw();
      updateStats();
      return;
    }

    if (!playing) {
      const hit = nearestHandle(pt.x, pt.y);
      canvas.style.cursor = hit ? "grab" : "default";
    }
  });

  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    dragIdx = 0;
    canvas.style.cursor = playing ? "default" : "grab";
    if (e.pointerId !== undefined && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    draw();
    updateStats();
  }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  /* ── 频域拖拽：左右改频率、上下改振幅 ── */
  let specDragIdx = 0;

  function spectrumLayout() {
    const w = specCanvas ? specCanvas.clientWidth : 0;
    const h = specCanvas ? specCanvas.clientHeight : 0;
    const pad = { l: 54, r: 18, t: 30, b: 26 };
    const pw = Math.max(1, w - pad.l - pad.r);
    const ph = Math.max(1, h - pad.t - pad.b);
    return { w, h, pad, pw, ph, F_MAX: 3, yMax: parseFloat(aEl.max) || 1.5 };
  }

  function spectrumTips() {
    if (!specCanvas) return [];
    const L = spectrumLayout();
    const X = (f) => L.pad.l + (f / L.F_MAX) * L.pw;
    const Y = (a) => L.pad.t + L.ph - (a / L.yMax) * L.ph;
    const tips = [{ idx: 1, x: X(freq()), y: Y(amp()) }];
    if (dual) tips.push({ idx: 2, x: X(freq2()), y: Y(amp2()) });
    return tips;
  }

  function spectrumPoint(e) {
    const rect = specCanvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  if (specCanvas) {
    specCanvas.addEventListener("pointerdown", (e) => {
      const pt = spectrumPoint(e);
      let hit = null;
      let best = 22;
      for (const t of spectrumTips()) {
        const d = Math.hypot(pt.x - t.x, pt.y - t.y);
        if (d <= best) {
          hit = t;
          best = d;
        }
      }
      if (!hit) return;
      specDragIdx = hit.idx;
      specCanvas.setPointerCapture(e.pointerId);
      specCanvas.style.cursor = "grabbing";
      e.preventDefault();
    });

    specCanvas.addEventListener("pointermove", (e) => {
      const pt = spectrumPoint(e);

      if (specDragIdx) {
        const L = spectrumLayout();
        const fTarget = specDragIdx === 1 ? fEl : f2El;
        const aTarget = specDragIdx === 1 ? aEl : a2El;

        let f = ((pt.x - L.pad.l) / L.pw) * L.F_MAX;
        const fMin = parseFloat(fTarget.min);
        const fMax = parseFloat(fTarget.max);
        const fStep = parseFloat(fTarget.step) || 0.25;
        f = Math.min(fMax, Math.max(fMin, Math.round(f / fStep) * fStep));
        f = Number(f.toFixed(2));

        let a = ((L.pad.t + L.ph - pt.y) / L.ph) * L.yMax;
        const aMin = parseFloat(aTarget.min);
        const aMax = parseFloat(aTarget.max);
        const aStep = parseFloat(aTarget.step) || 0.1;
        a = Math.min(aMax, Math.max(aMin, Math.round(a / aStep) * aStep));
        a = Number(a.toFixed(2));

        const changed =
          parseFloat(fTarget.value) !== f || parseFloat(aTarget.value) !== a;
        if (changed) {
          fTarget.value = String(f);
          aTarget.value = String(a);
          onSliderInput();
        }
        return;
      }

      let hover = false;
      for (const t of spectrumTips()) {
        if (Math.hypot(pt.x - t.x, pt.y - t.y) <= 22) hover = true;
      }
      specCanvas.style.cursor = hover ? "grab" : "default";
    });

    function endSpecDrag(e) {
      if (!specDragIdx) return;
      specDragIdx = 0;
      specCanvas.style.cursor = "default";
      if (e.pointerId !== undefined && specCanvas.hasPointerCapture(e.pointerId)) {
        specCanvas.releasePointerCapture(e.pointerId);
      }
    }
    specCanvas.addEventListener("pointerup", endSpecDrag);
    specCanvas.addEventListener("pointercancel", endSpecDrag);
    specCanvas.addEventListener("pointerleave", () => {
      if (!specDragIdx) specCanvas.style.cursor = "default";
    });
  }

  // 供自动化测试读取的只读钩子
  root._rotationDemo = {
    point: () => handlePos(),
    handles: () => handles(),
    chain: () => chain,
    theta: () => theta,
    theta2: () => theta2,
    offsets: () => ({ phi: parseFloat(phiEl.value), phi2: parseFloat(phi2El.value) }),
    coord: () => ({ x: amp() * Math.cos(theta), y: amp() * Math.sin(theta) }),
    spectrum: () => ({
      freq: freq(),
      amp: amp(),
      dual,
      freq2: dual ? freq2() : null,
      amp2: dual ? amp2() : null,
    }),
    tips: () => spectrumTips(),
    sampleCount: () => samples.length,
  };

  /* ── 控件事件 ── */
  function onSliderInput() {
    resetTrace();
    syncLabels();
    draw();
    updateStats();
  }
  fEl.addEventListener("input", onSliderInput);
  aEl.addEventListener("input", onSliderInput);
  phiEl.addEventListener("input", onSliderInput);
  f2El.addEventListener("input", onSliderInput);
  a2El.addEventListener("input", onSliderInput);
  phi2El.addEventListener("input", onSliderInput);

  if (dualEl) {
    dual = dualEl.checked;
    if (chainEl) {
      chainEl.disabled = !dual;
      chainEl.checked = false;
    }
    setDualUI(dual);
    dualEl.addEventListener("change", () => {
      dual = dualEl.checked;
      if (!dual && chainEl) {
        chain = false;
        chainEl.checked = false;
        chainEl.disabled = true;
      } else if (chainEl) {
        chainEl.disabled = false;
      }
      setDualUI(dual);
      resetTrace();
      draw();
      updateStats();
    });
  }

  if (chainEl) {
    chainEl.addEventListener("change", () => {
      chain = dual && chainEl.checked;
      if (!dual) {
        chain = false;
        chainEl.checked = false;
      }
      draw();
    });
  }

  playBtn.addEventListener("click", () => (playing ? stop() : start()));
  window.addEventListener("theme-change", () => draw());
  new ResizeObserver(resize).observe(canvas);

  resetTrace();
  syncLabels();
  updatePlayBtn();
  resize();
  updateStats();
  if (playing) rafId = requestAnimationFrame(tick);
}
