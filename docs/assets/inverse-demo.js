// 交互演示：截断逆积分合成矩形脉冲
// 调节截断频率 Ω，观察 fΩ(t) 逼近矩形脉冲，以及在跳变附近的 Gibbs 过冲。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.5)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "rgba(232, 244, 255, 0.9)",
    spectrum: "#ffb703",
    bandFill: "rgba(76, 201, 240, 0.10)",
    bandStroke: "rgba(76, 201, 240, 0.45)",
    signal: "#4cc9f0",
    target: "rgba(139, 160, 192, 0.95)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    text: "rgba(31, 41, 55, 0.9)",
    spectrum: "#b45309",
    bandFill: "rgba(14, 116, 144, 0.08)",
    bandStroke: "rgba(14, 116, 144, 0.4)",
    signal: "#0e7490",
    target: "rgba(107, 114, 128, 0.95)",
  },
};

export function initInverseDemo(root) {
  const canvas = root.querySelector("#inverse-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const omegaEl = root.querySelector("[data-ctrl='omega']");
  const omegaOut = root.querySelector("[data-out='omega']");
  const resetBtn = root.querySelector(".inverse-reset");
  const stOmega = root.querySelector("[data-stat='omega']");
  const stCenter = root.querySelector("[data-stat='center']");
  const stEdge = root.querySelector("[data-stat='edge']");
  const stMax = root.querySelector("[data-stat='max']");

  const TAU = Math.PI * 2;
  const W_MAX = 25;
  const T_VIEW = 2.5;
  const TAU_PULSE = 1;
  const DEFAULTS = { omega: 10 };
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function omegaValue() {
    return parseFloat(omegaEl.value);
  }

  function spectrum(w) {
    if (Math.abs(w) < 1e-7) return TAU_PULSE;
    return (2 * Math.sin((w * TAU_PULSE) / 2)) / w;
  }

  function makeQuadrature(omega) {
    const M = 320;
    const h = omega / M;
    const w = new Float64Array(M + 1);
    const wt = new Float64Array(M + 1);
    for (let i = 0; i <= M; i++) {
      w[i] = i * h;
      const c = i === 0 || i === M ? 1 : i % 2 === 1 ? 4 : 2;
      wt[i] = (c * h) / 3;
    }
    return { w, wt, M };
  }

  function partialInverse(t, quad) {
    const { w, wt, M } = quad;
    let sum = 0;
    for (let i = 0; i <= M; i++) {
      sum += wt[i] * spectrum(w[i]) * Math.cos(w[i] * t);
    }
    return sum / Math.PI;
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
    const padR = 22;
    const padT = 28;
    const padB = 32;
    const innerH = h - padT - padB;
    const gap = 44;
    const freqH = innerH * 0.40;
    const timeH = innerH - freqH - gap;
    const x0 = padL;
    const x1 = w - padR;
    geom = {
      w,
      h,
      x0,
      x1,
      freq: { top: padT, height: freqH, bottom: padT + freqH },
      time: { top: padT + freqH + gap, height: timeH, bottom: padT + freqH + gap + timeH },
    };
    draw();
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function updateStats(center, edge, maxVal) {
    const omega = omegaValue();
    if (omegaOut) omegaOut.textContent = omega.toFixed(1);
    if (stOmega) stOmega.textContent = omega.toFixed(1);
    if (stCenter) stCenter.textContent = center.toFixed(3);
    if (stEdge) stEdge.textContent = edge.toFixed(3);
    if (stMax) stMax.textContent = maxVal.toFixed(3);
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const omega = omegaValue();
    const { x0, x1, freq, time } = geom;

    ctx.clearRect(0, 0, geom.w, geom.h);

    // ── 频域面板：Pτ(ω) 与截断区间 ──
    {
      const yMin = -0.35;
      const yMax = 1.15;
      const wx = (w) => x0 + ((w + W_MAX) / (2 * W_MAX)) * (x1 - x0);
      const wy = (v) => freq.bottom - ((v - yMin) / (yMax - yMin)) * (freq.height - 6);

      ctx.font = "600 11px ui-monospace, Menlo, monospace";
      ctx.fillStyle = p.muted;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("频域：Pτ(ω)（阴影为积分频带 [−Ω, Ω]）", x0, freq.top - 20);

      ctx.save();
      ctx.strokeStyle = p.grid;
      ctx.lineWidth = 1;
      for (let w = -20; w <= 20; w += 10) {
        line(wx(w), freq.top, wx(w), freq.bottom - 6);
      }
      for (const v of [0.5, 1]) {
        line(x0, wy(v), x1, wy(v));
      }
      ctx.restore();

      // 积分频带
      ctx.fillStyle = p.bandFill;
      ctx.fillRect(wx(-omega), freq.top, wx(omega) - wx(-omega), freq.bottom - 6 - freq.top);
      ctx.save();
      ctx.strokeStyle = p.bandStroke;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      line(wx(-omega), freq.top, wx(-omega), freq.bottom - 6);
      line(wx(omega), freq.top, wx(omega), freq.bottom - 6);
      ctx.restore();

      const yZero = wy(0);
      ctx.strokeStyle = p.axis;
      ctx.lineWidth = 1.2;
      line(x0, yZero, x1, yZero);

      // 刻度
      ctx.font = "600 10px ui-monospace, Menlo, monospace";
      ctx.fillStyle = p.tick;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let w = -20; w <= 20; w += 10) {
        const x = wx(w);
        line(x, yZero - 4, x, yZero + 4);
        ctx.fillText(String(w), x, yZero + 7);
      }
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (const v of [1]) {
        ctx.fillText(v.toFixed(0), x0 - 7, wy(v));
      }
      ctx.fillText("0", x0 - 7, yZero);
      ctx.fillStyle = p.muted;
      ctx.font = "600 12px ui-monospace, Menlo, monospace";
      ctx.fillText("ω", x1 - 2, yZero - 12);

      // 频谱曲线
      ctx.strokeStyle = p.spectrum;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const N = 760;
      for (let i = 0; i <= N; i++) {
        const w = -W_MAX + (i / N) * 2 * W_MAX;
        const x = wx(w);
        const y = wy(spectrum(w));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // ── 时域面板：截断逆积分 ──
    {
      const yMin = -0.25;
      const yMax = 1.35;
      const tx = (t) => x0 + ((t + T_VIEW) / (2 * T_VIEW)) * (x1 - x0);
      const ty = (v) => time.bottom - ((v - yMin) / (yMax - yMin)) * (time.height - 6);

      ctx.font = "600 11px ui-monospace, Menlo, monospace";
      ctx.fillStyle = p.muted;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("时域：截断逆积分 fΩ(t) 与目标矩形脉冲", x0, time.top - 20);

      ctx.save();
      ctx.strokeStyle = p.grid;
      ctx.lineWidth = 1;
      for (let t = -2; t <= 2; t++) {
        line(tx(t), time.top, tx(t), time.bottom - 6);
      }
      for (const v of [0.5, 1]) {
        line(x0, ty(v), x1, ty(v));
      }
      ctx.restore();

      const yZero = ty(0);
      ctx.strokeStyle = p.axis;
      ctx.lineWidth = 1.2;
      line(x0, yZero, x1, yZero);
      line(x0, time.top, x0, time.bottom - 6);

      ctx.font = "600 10px ui-monospace, Menlo, monospace";
      ctx.fillStyle = p.tick;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let t = -2; t <= 2; t++) {
        const x = tx(t);
        line(x, yZero - 4, x, yZero + 4);
        ctx.fillText(String(t), x, yZero + 7);
      }
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (const v of [0.5, 1]) {
        ctx.fillText(v.toFixed(1), x0 - 7, ty(v));
      }
      ctx.fillText("0", x0 - 7, yZero);
      ctx.fillStyle = p.muted;
      ctx.font = "600 12px ui-monospace, Menlo, monospace";
      ctx.fillText("t", x1 - 2, yZero - 12);

      // 目标矩形脉冲 pτ(t)（τ=1）
      ctx.save();
      ctx.strokeStyle = p.target;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(tx(-T_VIEW), ty(0));
      ctx.lineTo(tx(-TAU_PULSE / 2), ty(0));
      ctx.lineTo(tx(-TAU_PULSE / 2), ty(1));
      ctx.lineTo(tx(TAU_PULSE / 2), ty(1));
      ctx.lineTo(tx(TAU_PULSE / 2), ty(0));
      ctx.lineTo(tx(T_VIEW), ty(0));
      ctx.stroke();
      ctx.restore();

      // 数值计算截断逆积分
      const quad = makeQuadrature(omega);
      const N = 680;
      const vals = new Float64Array(N + 1);
      let maxVal = -Infinity;
      for (let i = 0; i <= N; i++) {
        const t = -T_VIEW + (i / N) * 2 * T_VIEW;
        const v = partialInverse(t, quad);
        vals[i] = v;
        if (v > maxVal) maxVal = v;
      }
      const center = partialInverse(0, quad);
      const edge = partialInverse(TAU_PULSE / 2, quad);

      ctx.strokeStyle = p.signal;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const t = -T_VIEW + (i / N) * 2 * T_VIEW;
        const x = tx(t);
        const y = ty(vals[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 标出中心点
      ctx.fillStyle = p.signal;
      ctx.beginPath();
      ctx.arc(tx(0), ty(center), 3.4, 0, TAU);
      ctx.fill();

      updateStats(center, edge, maxVal);
    }
  }

  omegaEl.addEventListener("input", draw);

  function reset() {
    omegaEl.value = String(DEFAULTS.omega);
    draw();
  }

  if (resetBtn) resetBtn.addEventListener("click", reset);

  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._inverseDemo = {
    omega: () => omegaValue(),
    reset,
    set: (omega) => {
      omegaEl.value = String(omega);
      draw();
    },
  };
}
