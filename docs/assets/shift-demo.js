// 交互演示：时移性质
// 拖动 t₀，时域高斯脉冲平移；幅度谱保持不变，相位谱出现斜率 −t₀ 的线性相位。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.5)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "rgba(232, 244, 255, 0.9)",
    orig: "rgba(139, 160, 192, 0.95)",
    shifted: "#4cc9f0",
    phase: "#ffb703",
    guide: "rgba(139, 160, 192, 0.35)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    text: "rgba(31, 41, 55, 0.9)",
    orig: "rgba(107, 114, 128, 0.95)",
    shifted: "#0e7490",
    phase: "#b45309",
    guide: "rgba(107, 114, 128, 0.35)",
  },
};

export function initShiftDemo(root) {
  const canvas = root.querySelector("#shift-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const t0El = root.querySelector("[data-ctrl='t0']");
  const t0Out = root.querySelector("[data-out='t0']");
  const resetBtn = root.querySelector(".shift-reset");
  const stT0 = root.querySelector("[data-stat='t0']");
  const stPeakPos = root.querySelector("[data-stat='peakpos']");
  const stMagMax = root.querySelector("[data-stat='magmax']");
  const stSlope = root.querySelector("[data-stat='slope']");

  const TAU = Math.PI * 2;
  const T_VIEW = 4.5;
  const W_MAX = 6;
  const F_PEAK = Math.sqrt(TAU);
  const PHASE_MAX = 12;
  const DEFAULTS = { t0: 1 };
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function t0Value() {
    return parseFloat(t0El.value);
  }

  function gaussian(t) {
    return Math.exp((-t * t) / 2);
  }

  function magF(w) {
    return F_PEAK * Math.exp((-w * w) / 2);
  }

  function updateStats() {
    const t0 = t0Value();
    if (t0Out) t0Out.textContent = t0.toFixed(1);
    if (stT0) stT0.textContent = t0.toFixed(1);
    if (stPeakPos) stPeakPos.textContent = `t = ${t0.toFixed(1)}`;
    if (stMagMax) stMagMax.textContent = F_PEAK.toFixed(3);
    if (stSlope) stSlope.textContent = (-t0).toFixed(1);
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
    const padL = 44;
    const padR = 24;
    const padT = 26;
    const padB = 24;
    const innerH = h - padT - padB;
    const gap = 34;
    const usable = innerH - gap * 2;
    const timeH = usable * 0.32;
    const magH = usable * 0.29;
    const phaseH = usable - timeH - magH;
    const x0 = padL;
    const x1 = w - padR;
    const timeTop = padT;
    const magTop = timeTop + timeH + gap;
    const phaseTop = magTop + magH + gap;
    geom = {
      w,
      h,
      x0,
      x1,
      time: { top: timeTop, height: timeH },
      mag: { top: magTop, height: magH },
      phase: { top: phaseTop, height: phaseH },
    };
    draw();
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function panelTitle(text, y, p) {
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(text, geom.x0, y - 2);
  }

  function drawTime(p, t0) {
    const { x0, x1, time } = geom;
    const plotTop = time.top + 20;
    const baseY = time.top + time.height - 20;
    const yScale = (baseY - plotTop) / 1.05;
    const tx = (t) => x0 + ((t + T_VIEW) / (2 * T_VIEW)) * (x1 - x0);
    const ty = (v) => baseY - v * yScale;

    panelTitle("时域：f(t) 与 f(t − t₀)", time.top + 2, p);

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const t of [-4, -2, 0, 2, 4]) {
      line(tx(t), plotTop, tx(t), baseY);
    }
    ctx.restore();

    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(x0, baseY, x1, baseY);
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const t of [-4, -2, 0, 2, 4]) {
      const x = tx(t);
      line(x, baseY - 4, x, baseY + 4);
      ctx.fillText(String(t), x, baseY + 7);
    }
    ctx.fillStyle = p.muted;
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("t", x1 - 2, baseY - 14);

    const N = 360;
    ctx.save();
    ctx.strokeStyle = p.orig;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = -T_VIEW + (i / N) * 2 * T_VIEW;
      const x = tx(t);
      const y = ty(gaussian(t));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = p.shifted;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = -T_VIEW + (i / N) * 2 * T_VIEW;
      const x = tx(t);
      const y = ty(gaussian(t - t0));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    if (t0 >= -T_VIEW && t0 <= T_VIEW) {
      const px = tx(t0);
      const py = ty(1);
      ctx.save();
      ctx.strokeStyle = p.guide;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      line(px, py, px, baseY);
      ctx.restore();
      ctx.fillStyle = p.shifted;
      ctx.beginPath();
      ctx.arc(px, py, 3.4, 0, TAU);
      ctx.fill();
    }
  }

  function drawMag(p) {
    const { x0, x1, mag } = geom;
    const plotTop = mag.top + 20;
    const baseY = mag.top + mag.height - 20;
    const yScale = (baseY - plotTop) / (F_PEAK * 1.05);
    const wx = (w) => x0 + ((w + W_MAX) / (2 * W_MAX)) * (x1 - x0);
    const wy = (v) => baseY - v * yScale;

    panelTitle("幅度谱 |F(ω)|：移位后完全重合", mag.top + 2, p);

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const w of [-6, -3, 0, 3, 6]) {
      line(wx(w), plotTop, wx(w), baseY);
    }
    for (const v of [1, 2]) {
      line(x0, wy(v), x1, wy(v));
    }
    ctx.restore();

    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(x0, baseY, x1, baseY);
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const w of [-6, -3, 0, 3, 6]) {
      const x = wx(w);
      line(x, baseY - 4, x, baseY + 4);
      ctx.fillText(String(w), x, baseY + 7);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("2", x0 - 6, wy(2));
    ctx.fillText("0", x0 - 6, wy(0));
    ctx.fillStyle = p.muted;
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("ω", x1 - 2, baseY - 12);

    const N = 360;
    ctx.strokeStyle = p.shifted;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const w = -W_MAX + (i / N) * 2 * W_MAX;
      const x = wx(w);
      const y = wy(magF(w));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.save();
    ctx.strokeStyle = p.orig;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const w = -W_MAX + (i / N) * 2 * W_MAX;
      const x = wx(w);
      const y = wy(magF(w));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawPhase(p, t0) {
    const { x0, x1, phase } = geom;
    const plotTop = phase.top + 20;
    const plotBottom = phase.top + phase.height - 20;
    const mid = (plotTop + plotBottom) / 2;
    const half = (plotBottom - plotTop) / 2;
    const yScale = half / PHASE_MAX;
    const wx = (w) => x0 + ((w + W_MAX) / (2 * W_MAX)) * (x1 - x0);
    const py = (v) => mid - v * yScale;

    panelTitle("相位谱 ∠F(ω) = −ωt₀（展开显示，单位 rad）", phase.top + 2, p);

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const w of [-6, -3, 0, 3, 6]) {
      line(wx(w), plotTop, wx(w), plotBottom);
    }
    for (const v of [-12, -6, 0, 6, 12]) {
      if (v === 0) continue;
      line(x0, py(v), x1, py(v));
    }
    ctx.restore();

    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(x0, mid, x1, mid);
    ctx.strokeStyle = p.axis;
    line(x0, plotTop, x0, plotBottom);
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const w of [-6, -3, 0, 3, 6]) {
      const x = wx(w);
      line(x, plotBottom - 4, x, plotBottom + 4);
      ctx.fillText(String(w), x, plotBottom + 7);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("12", x0 - 6, py(12));
    ctx.fillText("0", x0 - 6, mid);
    ctx.fillText("−12", x0 - 6, py(-12));
    ctx.fillStyle = p.muted;
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("ω", x1 - 2, plotBottom + 2);

    ctx.strokeStyle = p.phase;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(wx(-W_MAX), py(W_MAX * t0));
    ctx.lineTo(wx(W_MAX), py(-W_MAX * t0));
    ctx.stroke();

    ctx.fillStyle = p.phase;
    ctx.beginPath();
    ctx.arc(wx(0), py(0), 3.4, 0, TAU);
    ctx.fill();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const t0 = t0Value();
    ctx.clearRect(0, 0, geom.w, geom.h);
    drawTime(p, t0);
    drawMag(p);
    drawPhase(p, t0);
  }

  t0El.addEventListener("input", () => {
    updateStats();
    draw();
  });

  function reset() {
    t0El.value = String(DEFAULTS.t0);
    updateStats();
    draw();
  }

  if (resetBtn) resetBtn.addEventListener("click", reset);

  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._shiftDemo = {
    t0: () => t0Value(),
    reset,
    set: (t0) => {
      t0El.value = String(t0);
      updateStats();
      draw();
    },
  };
}
