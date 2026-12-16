// 交互演示：周期脉冲串的离散谱线如何逼近连续频谱
// 调节周期 T 与脉宽 τ，观察 T c_n 的谱线逐渐贴合单脉冲频谱 Pτ(ω) 的包络。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.5)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "rgba(232, 244, 255, 0.9)",
    pulseFill: "rgba(76, 201, 240, 0.18)",
    pulse: "#4cc9f0",
    stem: "#ffb703",
    envelope: "#35d07f",
    labelBg: "rgba(11, 16, 32, 0.86)",
    labelBorder: "rgba(139, 160, 192, 0.35)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    text: "rgba(31, 41, 55, 0.9)",
    pulseFill: "rgba(14, 116, 144, 0.14)",
    pulse: "#0e7490",
    stem: "#b45309",
    envelope: "#15803d",
    labelBg: "rgba(255, 253, 248, 0.92)",
    labelBorder: "rgba(31, 41, 55, 0.22)",
  },
};

export function initCtftDemo(root) {
  const canvas = root.querySelector("#ctft-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const periodEl = root.querySelector("[data-ctrl='period']");
  const tauEl = root.querySelector("[data-ctrl='tau']");
  const periodOut = root.querySelector("[data-out='period']");
  const tauOut = root.querySelector("[data-out='tau']");
  const resetBtn = root.querySelector(".ctft-reset");
  const envToggle = root.querySelector(".ctft-envelope-toggle");
  const envLegend = root.querySelector("[data-legend='envelope']");
  const stPeriod = root.querySelector("[data-stat='period']");
  const stTau = root.querySelector("[data-stat='tau']");
  const stW0 = root.querySelector("[data-stat='w0']");
  const stZero = root.querySelector("[data-stat='zero']");

  const TAU = Math.PI * 2;
  const W_MAX = 30;
  const Y_MAX = 3.3;
  const DEFAULTS = { period: 8, tau: 1 };
  let geom = null;
  let showEnvelope = true;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function values() {
    const period = parseFloat(periodEl.value);
    const tau = parseFloat(tauEl.value);
    return { period, tau, w0: TAU / period };
  }

  function envelope(w, tau) {
    if (Math.abs(w) < 1e-9) return tau;
    return (2 * Math.sin((w * tau) / 2)) / w;
  }

  function fmt(v) {
    return Math.abs(v) < 0.0005 ? "0.000" : v.toFixed(3);
  }

  function syncEnvelopeToggle() {
    if (envToggle) {
      envToggle.textContent = showEnvelope ? "隐藏包络" : "显示包络";
      envToggle.setAttribute("aria-pressed", String(showEnvelope));
    }
    if (envLegend) envLegend.hidden = !showEnvelope;
  }

  function updateStats() {
    const { period, tau, w0 } = values();
    if (periodOut) periodOut.textContent = period.toFixed(1);
    if (tauOut) tauOut.textContent = tau.toFixed(1);
    if (stPeriod) stPeriod.textContent = period.toFixed(1);
    if (stTau) stTau.textContent = tau.toFixed(1);
    if (stW0) stW0.textContent = fmt(w0);
    if (stZero) stZero.textContent = fmt(TAU / tau);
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

    const padL = 42;
    const padR = 22;
    const padT = 26;
    const padB = 28;
    const innerH = h - padT - padB;
    const timeH = innerH * 0.36;
    const gap = 38;
    const freqH = innerH - timeH - gap;
    const x0 = padL;
    const x1 = w - padR;
    const timeTop = padT;
    const freqTop = padT + timeH + gap;

    geom = {
      w,
      h,
      x0,
      x1,
      time: { top: timeTop, bottom: timeTop + timeH, height: timeH },
      freq: { top: freqTop, bottom: freqTop + freqH, height: freqH },
    };
    draw();
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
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

  function drawTimePanel(p, period, tau) {
    const { x0, x1, time } = geom;
    const baseY = time.top + time.height * 0.72;
    const pulseH = time.height * 0.55;
    const tMin = -1.5 * period;
    const tMax = 1.5 * period;
    const tx = (t) => x0 + ((t - tMin) / (tMax - tMin)) * (x1 - x0);

    // 面板标题
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("时域：周期脉冲串", x0, time.top - 2);

    // 网格与刻度
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const t of [-period, 0, period]) {
      line(tx(t), time.top + 18, tx(t), baseY + 6);
    }
    ctx.restore();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(x0, baseY, x1, baseY);
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const t of [-period, 0, period]) {
      const x = tx(t);
      line(x, baseY - 4, x, baseY + 4);
      ctx.fillText(String(Math.round(t)), x, baseY + 7);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = p.muted;
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("t", x1 - 2, baseY - 12);

    // 脉冲
    ctx.fillStyle = p.pulseFill;
    ctx.strokeStyle = p.pulse;
    ctx.lineWidth = 2;
    for (let k = -2; k <= 2; k++) {
      const c = k * period;
      let left = tx(c - tau / 2);
      let right = tx(c + tau / 2);
      if (right < x0 || left > x1) continue;
      left = Math.max(x0, left);
      right = Math.min(x1, right);
      if (right - left < 1) right = left + 1;
      ctx.fillRect(left, baseY - pulseH, right - left, pulseH);
      line(left, baseY - pulseH, right, baseY - pulseH);
    }

    // 脉宽标注
    const cx = tx(0);
    label("τ", cx, baseY - pulseH - 12, p.pulse, "center");
  }

  function drawFreqPanel(p, period, tau, w0) {
    const { x0, x1, freq } = geom;
    const y0 = freq.top + freq.height * 0.55;
    const half = Math.min(y0 - freq.top - 14, freq.bottom - y0 - 14);
    const yScale = half / Y_MAX;
    const wx = (w) => x0 + ((w + W_MAX) / (2 * W_MAX)) * (x1 - x0);
    const wy = (v) => y0 - v * yScale;

    // 面板标题
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(showEnvelope ? "频域：T c_n 与包络 Pτ(ω)" : "频域：T c_n", x0, freq.top - 2);

    // 网格与刻度
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let w = -30; w <= 30; w += 15) {
      line(wx(w), freq.top + 18, wx(w), freq.bottom - 8);
    }
    for (const v of [-2, 2]) {
      line(x0, wy(v), x1, wy(v));
    }
    ctx.restore();

    // 坐标轴
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(x0, y0, x1, y0);
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let w = -30; w <= 30; w += 15) {
      const x = wx(w);
      line(x, y0 - 4, x, y0 + 4);
      ctx.fillText(String(w), x, y0 + 7);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [-2, 2]) {
      ctx.fillText(String(v), x0 - 6, wy(v));
    }
    ctx.fillStyle = p.muted;
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("ω", x1 - 2, y0 - 12);

    // 离散谱线 T c_n
    const nMin = Math.ceil(-W_MAX / w0);
    const nMax = Math.floor(W_MAX / w0);
    ctx.strokeStyle = p.stem;
    ctx.fillStyle = p.stem;
    ctx.lineWidth = 1.2;
    for (let n = nMin; n <= nMax; n++) {
      const w = n * w0;
      const x = wx(w);
      const y = wy(envelope(w, tau));
      line(x, y0, x, y);
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, TAU);
      ctx.fill();
    }

    // 包络 Pτ(ω)：画在谱线之上，避免被密集的竖线和圆点遮挡
    if (showEnvelope) {
      ctx.save();
      ctx.strokeStyle = p.envelope;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.beginPath();
      const N = 700;
      for (let i = 0; i <= N; i++) {
        const w = -W_MAX + (i / N) * 2 * W_MAX;
        const x = wx(w);
        const y = wy(envelope(w, tau));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 图例标注：固定在右上角，避免谱线密集时重叠
    if (showEnvelope) label("Pτ(ω)", x1 - 84, freq.top + 22, p.envelope, "left");
    label("T c_n", x1 - 84, freq.top + (showEnvelope ? 44 : 22), p.stem, "left");
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { period, tau, w0 } = values();
    ctx.clearRect(0, 0, geom.w, geom.h);
    drawTimePanel(p, period, tau);
    drawFreqPanel(p, period, tau, w0);
  }

  periodEl.addEventListener("input", () => {
    updateStats();
    draw();
  });
  tauEl.addEventListener("input", () => {
    updateStats();
    draw();
  });

  function reset() {
    periodEl.value = String(DEFAULTS.period);
    tauEl.value = String(DEFAULTS.tau);
    showEnvelope = true;
    syncEnvelopeToggle();
    updateStats();
    draw();
  }

  if (resetBtn) resetBtn.addEventListener("click", reset);
  if (envToggle) {
    envToggle.addEventListener("click", () => {
      showEnvelope = !showEnvelope;
      syncEnvelopeToggle();
      draw();
    });
  }

  syncEnvelopeToggle();
  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._ctftDemo = {
    period: () => values().period,
    tau: () => values().tau,
    w0: () => values().w0,
    zero: () => TAU / values().tau,
    showEnvelope: () => showEnvelope,
    setEnvelope: (visible) => {
      showEnvelope = !!visible;
      syncEnvelopeToggle();
      draw();
    },
    reset,
    set: (period, tau) => {
      periodEl.value = String(period);
      tauEl.value = String(tau);
      updateStats();
      draw();
    },
  };
}
