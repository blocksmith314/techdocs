// 交互演示：调制（频移）性质
// 时域高斯脉冲乘以 cos(ω₀t)；频域出现以 ±ω₀ 为中心的两个半高副本。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.5)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "rgba(232, 244, 255, 0.9)",
    signal: "#4cc9f0",
    envelope: "#ffb703",
    orig: "rgba(139, 160, 192, 0.95)",
    guide: "rgba(255, 183, 3, 0.5)",
    labelBg: "rgba(11, 16, 32, 0.86)",
    labelBorder: "rgba(139, 160, 192, 0.35)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    text: "rgba(31, 41, 55, 0.9)",
    signal: "#0e7490",
    envelope: "#b45309",
    orig: "rgba(107, 114, 128, 0.95)",
    guide: "rgba(180, 83, 9, 0.5)",
    labelBg: "rgba(255, 253, 248, 0.92)",
    labelBorder: "rgba(31, 41, 55, 0.22)",
  },
};

export function initModulationDemo(root) {
  const canvas = root.querySelector("#modulation-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w0El = root.querySelector("[data-ctrl='w0']");
  const w0Out = root.querySelector("[data-out='w0']");
  const resetBtn = root.querySelector(".mod-reset");
  const stW0 = root.querySelector("[data-stat='w0']");
  const stPeakPos = root.querySelector("[data-stat='peakpos']");
  const stPeak = root.querySelector("[data-stat='peak']");
  const stBasePeak = root.querySelector("[data-stat='basepeak']");

  const TAU = Math.PI * 2;
  const T_VIEW = 5;
  const W_MAX = 10;
  const F_PEAK = Math.sqrt(TAU);
  const Y_MAX = 2.7;
  const DEFAULTS = { w0: 3 };
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function w0Value() {
    return parseFloat(w0El.value);
  }

  function gaussian(t) {
    return Math.exp((-t * t) / 2);
  }

  function baseSpectrum(w) {
    return F_PEAK * Math.exp((-w * w) / 2);
  }

  function modulatedSpectrum(w, w0) {
    return 0.5 * (baseSpectrum(w - w0) + baseSpectrum(w + w0));
  }

  function updateStats() {
    const w0 = w0Value();
    const peakAt = Math.abs(w0) < 0.05 ? "0（重合）" : `±${w0.toFixed(1)}`;
    const peakVal = 0.5 * F_PEAK * (1 + Math.exp(-2 * w0 * w0));
    if (w0Out) w0Out.textContent = w0.toFixed(1);
    if (stW0) stW0.textContent = w0.toFixed(1);
    if (stPeakPos) stPeakPos.textContent = peakAt;
    if (stPeak) stPeak.textContent = peakVal.toFixed(3);
    if (stBasePeak) stBasePeak.textContent = F_PEAK.toFixed(3);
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
    const padB = 26;
    const innerH = h - padT - padB;
    const gap = 38;
    const usable = innerH - gap;
    const timeH = usable * 0.38;
    const freqH = usable - timeH;
    const x0 = padL;
    const x1 = w - padR;
    const timeTop = padT;
    const freqTop = timeTop + timeH + gap;
    geom = {
      w,
      h,
      x0,
      x1,
      time: { top: timeTop, height: timeH },
      freq: { top: freqTop, height: freqH },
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
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    const tw = ctx.measureText(text).width;
    const padX = 5;
    const boxW = tw + padX * 2;
    let bx = align === "center" ? x - boxW / 2 : align === "right" ? x - boxW : x;
    bx = Math.max(4, Math.min(geom.w - boxW - 4, bx));
    const by = Math.max(4, Math.min(geom.h - 20, y - 12));
    const p = palette();
    ctx.fillStyle = p.labelBg;
    ctx.fillRect(bx, by, boxW, 17);
    ctx.strokeStyle = p.labelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, boxW, 17);
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, bx + padX, by + 9.5);
    ctx.restore();
  }

  function drawTime(p, w0) {
    const { x0, x1, time } = geom;
    const plotTop = time.top + 20;
    const baseY = time.top + time.height - 20;
    const mid = (plotTop + baseY) / 2;
    const half = (baseY - plotTop) / 2;
    const yScale = half / 1.08;
    const tx = (t) => x0 + ((t + T_VIEW) / (2 * T_VIEW)) * (x1 - x0);
    const ty = (v) => mid - v * yScale;

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("时域：f(t) cos(ω₀t)", x0, time.top - 2);

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const t of [-4, -2, 0, 2, 4]) {
      line(tx(t), plotTop, tx(t), baseY);
    }
    ctx.restore();

    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(x0, mid, x1, mid);
    line(x0, plotTop, x0, baseY);
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const t of [-4, -2, 0, 2, 4]) {
      const x = tx(t);
      line(x, baseY - 4, x, baseY + 4);
      ctx.fillText(String(t), x, baseY + 7);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("1", x0 - 6, ty(1));
    ctx.fillText("0", x0 - 6, ty(0));
    ctx.fillText("-1", x0 - 6, ty(-1));
    ctx.fillStyle = p.muted;
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("t", x1 - 2, baseY - 12);

    const N = 1400;
    ctx.save();
    ctx.strokeStyle = p.envelope;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    for (const sign of [1, -1]) {
      ctx.beginPath();
      for (let i = 0; i <= 400; i++) {
        const t = -T_VIEW + (i / 400) * 2 * T_VIEW;
        const x = tx(t);
        const y = ty(sign * gaussian(t));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = p.signal;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = -T_VIEW + (i / N) * 2 * T_VIEW;
      const x = tx(t);
      const y = ty(gaussian(t) * Math.cos(w0 * t));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function drawFreq(p, w0) {
    const { x0, x1, freq } = geom;
    const plotTop = freq.top + 22;
    const baseY = freq.top + freq.height - 20;
    const yScale = (baseY - plotTop) / Y_MAX;
    const wx = (w) => x0 + ((w + W_MAX) / (2 * W_MAX)) * (x1 - x0);
    const wy = (v) => baseY - v * yScale;

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("频域：½[F(ω−ω₀) + F(ω+ω₀)]", x0, freq.top - 2);

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const w of [-10, -5, 0, 5, 10]) {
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
    for (const w of [-10, -5, 0, 5, 10]) {
      const x = wx(w);
      line(x, baseY - 4, x, baseY + 4);
      ctx.fillText(String(w), x, baseY + 7);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("2", x0 - 6, wy(2));
    ctx.fillText("1", x0 - 6, wy(1));
    ctx.fillText("0", x0 - 6, wy(0));
    ctx.fillStyle = p.muted;
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("ω", x1 - 2, baseY - 12);

    const N = 760;

    // 原基带频谱参考曲线
    ctx.save();
    ctx.strokeStyle = p.orig;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const w = -W_MAX + (i / N) * 2 * W_MAX;
      const x = wx(w);
      const y = wy(baseSpectrum(w));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // 调制后的频谱
    ctx.strokeStyle = p.signal;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const w = -W_MAX + (i / N) * 2 * W_MAX;
      const x = wx(w);
      const y = wy(modulatedSpectrum(w, w0));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const peakY = modulatedSpectrum(w0, w0);
    if (w0 > 0.05) {
      ctx.save();
      ctx.strokeStyle = p.guide;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      line(wx(-w0), wy(peakY), wx(-w0), baseY);
      line(wx(w0), wy(peakY), wx(w0), baseY);
      ctx.restore();

      ctx.fillStyle = p.signal;
      for (const w of [-w0, w0]) {
        ctx.beginPath();
        ctx.arc(wx(w), wy(modulatedSpectrum(w, w0)), 3.2, 0, TAU);
        ctx.fill();
      }

      if (wx(w0) - wx(-w0) > 80) {
        label("−ω₀", wx(-w0), wy(peakY) - 10, p.signal, "center");
        label("+ω₀", wx(w0), wy(peakY) - 10, p.signal, "center");
      }
    } else {
      ctx.fillStyle = p.signal;
      ctx.beginPath();
      ctx.arc(wx(0), wy(F_PEAK), 3.2, 0, TAU);
      ctx.fill();
    }
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const w0 = w0Value();
    ctx.clearRect(0, 0, geom.w, geom.h);
    drawTime(p, w0);
    drawFreq(p, w0);
  }

  w0El.addEventListener("input", () => {
    updateStats();
    draw();
  });

  function reset() {
    w0El.value = String(DEFAULTS.w0);
    updateStats();
    draw();
  }

  if (resetBtn) resetBtn.addEventListener("click", reset);

  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._modulationDemo = {
    w0: () => w0Value(),
    reset,
    set: (w0) => {
      w0El.value = String(w0);
      updateStats();
      draw();
    },
  };
}
