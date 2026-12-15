// 交互演示：单个矩形脉冲的 sinc 频谱
// 调节脉宽 τ，观察时域脉冲宽度与频域主瓣宽度、峰值的倒数关系。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.5)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "rgba(232, 244, 255, 0.9)",
    pulseFill: "rgba(76, 201, 240, 0.18)",
    pulse: "#4cc9f0",
    spectrum: "#ffb703",
    lobeFill: "rgba(255, 183, 3, 0.10)",
    guide: "rgba(255, 183, 3, 0.55)",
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
    spectrum: "#b45309",
    lobeFill: "rgba(180, 83, 9, 0.10)",
    guide: "rgba(180, 83, 9, 0.55)",
    labelBg: "rgba(255, 253, 248, 0.92)",
    labelBorder: "rgba(31, 41, 55, 0.22)",
  },
};

export function initSincDemo(root) {
  const canvas = root.querySelector("#sinc-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const tauEl = root.querySelector("[data-ctrl='tau']");
  const tauOut = root.querySelector("[data-out='tau']");
  const resetBtn = root.querySelector(".sinc-reset");
  const stTau = root.querySelector("[data-stat='tau']");
  const stPeak = root.querySelector("[data-stat='peak']");
  const stZero = root.querySelector("[data-stat='zero']");
  const stLobe = root.querySelector("[data-stat='lobe']");

  const TAU = Math.PI * 2;
  const W_MAX = 20;
  const T_VIEW = 3.2;
  const Y_MAX = 3.2;
  const DEFAULTS = { tau: 1 };
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function tauValue() {
    return parseFloat(tauEl.value);
  }

  function spectrum(w, tau) {
    if (Math.abs(w) < 1e-9) return tau;
    return (2 * Math.sin((w * tau) / 2)) / w;
  }

  function fmt(v) {
    return v.toFixed(3);
  }

  function updateStats() {
    const tau = tauValue();
    if (tauOut) tauOut.textContent = tau.toFixed(1);
    if (stTau) stTau.textContent = tau.toFixed(1);
    if (stPeak) stPeak.textContent = fmt(tau);
    if (stZero) stZero.textContent = fmt(TAU / tau);
    if (stLobe) stLobe.textContent = fmt((2 * TAU) / tau);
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
    const timeH = innerH * 0.26;
    const gap = 42;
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
    const p = palette();
    ctx.fillStyle = p.labelBg;
    ctx.fillRect(bx, by, boxW, 18);
    ctx.strokeStyle = p.labelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, boxW, 18);
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, bx + padX, by + 10);
    ctx.restore();
  }

  function drawTime(p, tau) {
    const { x0, x1, time } = geom;
    const baseY = time.top + time.height - 20;
    const pulseH = (baseY - (time.top + 20)) * 0.72;
    const tx = (t) => x0 + ((t + T_VIEW) / (2 * T_VIEW)) * (x1 - x0);

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("时域：矩形脉冲 pτ(t)", x0, time.top - 2);

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const t of [-3, -2, -1, 1, 2, 3]) {
      line(tx(t), time.top + 18, tx(t), baseY);
    }
    ctx.restore();

    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(x0, baseY, x1, baseY);
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const t of [-3, -2, -1, 0, 1, 2, 3]) {
      const x = tx(t);
      line(x, baseY - 4, x, baseY + 4);
      ctx.fillText(String(t), x, baseY + 7);
    }
    ctx.fillStyle = p.muted;
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("t", x1 - 2, baseY - 14);

    const left = tx(-tau / 2);
    const right = tx(tau / 2);
    ctx.fillStyle = p.pulseFill;
    ctx.fillRect(left, baseY - pulseH, right - left, pulseH);
    ctx.strokeStyle = p.pulse;
    ctx.lineWidth = 2;
    ctx.strokeRect(left, baseY - pulseH, right - left, pulseH);

    label("τ", (left + right) / 2, baseY - pulseH - 12, p.pulse, "center");
  }

  function drawSpectrum(p, tau) {
    const { x0, x1, freq } = geom;
    const y0 = freq.top + freq.height * 0.54;
    const half = Math.min(y0 - freq.top - 22, freq.bottom - y0 - 18);
    const yScale = half / Y_MAX;
    const wx = (w) => x0 + ((w + W_MAX) / (2 * W_MAX)) * (x1 - x0);
    const wy = (v) => y0 - v * yScale;

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("频域：Pτ(ω) = τ sinc(ωτ/2)", x0, freq.top - 2);

    // 网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const w of [-20, -10, 10, 20]) {
      line(wx(w), freq.top + 18, wx(w), freq.bottom - 8);
    }
    for (const v of [-2, -1, 1, 2]) {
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
    for (const w of [-20, -10, 0, 10, 20]) {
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

    const wz = TAU / tau;

    // 主瓣区域填充
    ctx.save();
    ctx.beginPath();
    const N = 700;
    for (let i = 0; i <= N; i++) {
      const w = -wz + (i / N) * 2 * wz;
      const x = wx(w);
      const y = wy(spectrum(w, tau));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(wx(wz), y0);
    ctx.lineTo(wx(-wz), y0);
    ctx.closePath();
    ctx.fillStyle = p.lobeFill;
    ctx.fill();
    ctx.restore();

    // 零点参考线
    ctx.save();
    ctx.strokeStyle = p.guide;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    line(wx(-wz), freq.top + 18, wx(-wz), y0);
    line(wx(wz), freq.top + 18, wx(wz), y0);
    ctx.restore();

    // 频谱曲线
    ctx.strokeStyle = p.spectrum;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const w = -W_MAX + (i / N) * 2 * W_MAX;
      const x = wx(w);
      const y = wy(spectrum(w, tau));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 零点与峰值
    ctx.fillStyle = p.spectrum;
    for (const w of [-wz, wz]) {
      ctx.beginPath();
      ctx.arc(wx(w), y0, 3, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(wx(0), wy(tau), 3.4, 0, TAU);
    ctx.fill();

    label("Pτ(0)=τ", wx(0), wy(tau) - 10, p.spectrum, "center");
    label("2π/τ", wx(wz) + 5, y0 - 14, p.spectrum, "left");
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const tau = tauValue();
    ctx.clearRect(0, 0, geom.w, geom.h);
    drawTime(p, tau);
    drawSpectrum(p, tau);
  }

  tauEl.addEventListener("input", () => {
    updateStats();
    draw();
  });

  function reset() {
    tauEl.value = String(DEFAULTS.tau);
    updateStats();
    draw();
  }

  if (resetBtn) resetBtn.addEventListener("click", reset);

  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._sincDemo = {
    tau: () => tauValue(),
    reset,
    set: (tau) => {
      tauEl.value = String(tau);
      updateStats();
      draw();
    },
  };
}
