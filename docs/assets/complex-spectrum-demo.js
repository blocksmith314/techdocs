// 交互演示：标准方波的双边复频谱
// 上方是幅度 |c_n|，下方是相位 ∠c_n；正负频率用两种颜色区分。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.45)",
    grid: "rgba(139, 160, 192, 0.12)",
    text: "rgba(232, 244, 255, 0.9)",
    muted: "rgba(139, 160, 192, 0.9)",
    zero: "rgba(232, 244, 255, 0.35)",
    pos: "#4cc9f0",
    neg: "#ffb703",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.38)",
    grid: "rgba(31, 41, 55, 0.10)",
    text: "rgba(31, 41, 55, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    zero: "rgba(31, 41, 55, 0.30)",
    pos: "#0e7490",
    neg: "#b45309",
  },
};

export function initComplexSpectrumDemo(root) {
  const canvas = root.querySelector("#complex-spectrum-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const nEl = root.querySelector("[data-ctrl='N']");
  const nOut = root.querySelector("[data-out='N']");
  const resetBtn = root.querySelector(".spectrum-reset");
  const stMag1 = root.querySelector("[data-stat='mag1']");
  const stPhase1 = root.querySelector("[data-stat='phase1']");
  const stMagn1 = root.querySelector("[data-stat='magn1']");
  const stPhaseNeg1 = root.querySelector("[data-stat='phaseNeg1']");
  const stPowerTime = root.querySelector("[data-stat='powerTime']");
  const stPowerFreq = root.querySelector("[data-stat='powerFreq']");

  const DEFAULTS = { N: 7 };
  const MAX_MAG = 2 / Math.PI;
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function partialEnergy(N) {
    let sum = 0;
    for (let n = 1; n <= N; n += 2) {
      sum += 2 * Math.pow(2 / (n * Math.PI), 2);
    }
    return sum;
  }

  function updateStats() {
    const N = parseInt(nEl.value, 10);
    if (nOut) nOut.textContent = String(N);
    if (stMag1) stMag1.textContent = MAX_MAG.toFixed(3);
    if (stPhase1) stPhase1.textContent = "-90°";
    if (stMagn1) stMagn1.textContent = MAX_MAG.toFixed(3);
    if (stPhaseNeg1) stPhaseNeg1.textContent = "+90°";
    if (stPowerTime) stPowerTime.textContent = "1.000";
    if (stPowerFreq) stPowerFreq.textContent = partialEnergy(N).toFixed(3);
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
    const left = 42;
    const right = w - 14;
    const top = 18;
    const bottom = h - 26;
    const gap = 24;
    const total = bottom - top - gap;
    const magH = total * 0.56;
    const phaseH = total - magH;
    const magTop = top;
    const magBase = magTop + magH * 0.90;
    const phaseTop = magTop + magH + gap;
    const phaseBase = phaseTop + phaseH * 0.50;
    geom = {
      w, h, left, right, top, bottom,
      magTop, magBase, phaseTop, phaseBase, phaseH,
      plotW: right - left,
    };
    draw();
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function bar(x, y, width, height, color) {
    if (height < 0.5) return;
    ctx.fillStyle = color;
    ctx.fillRect(x - width / 2, y, width, height);
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, left, right, bottom, magTop, magBase, phaseTop, phaseBase, phaseH, plotW } = geom;
    const N = parseInt(nEl.value, 10);
    ctx.clearRect(0, 0, w, geom.h);

    const xFor = (n) => left + ((n + N) / (2 * N)) * plotW;
    const step = plotW / (2 * N + 1);
    const barW = Math.max(3, Math.min(10, step * 0.55));
    const magScale = (magBase - magTop - 22) / MAX_MAG;
    const phaseScale = (phaseH * 0.30) / 90;

    // 零频参考线
    ctx.strokeStyle = p.zero;
    ctx.lineWidth = 1;
    line(xFor(0), magTop, xFor(0), bottom);

    // 幅度面板网格
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const val of [0.2, 0.4, 0.6]) {
      const y = magBase - val * magScale;
      line(left, y, right, y);
    }
    ctx.font = "600 9px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const val of [0, 0.2, 0.4, 0.6]) {
      const y = magBase - val * magScale;
      ctx.fillText(val.toFixed(1), left - 7, y);
    }
    ctx.fillStyle = p.text;
    ctx.textAlign = "left";
    ctx.fillText("幅度 |c_n|", left, magTop + 4);

    // 相位面板网格
    for (const val of [-90, 0, 90]) {
      const y = phaseBase - val * phaseScale;
      ctx.strokeStyle = val === 0 ? p.axis : p.grid;
      line(left, y, right, y);
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    for (const val of [-90, 0, 90]) {
      const y = phaseBase - val * phaseScale;
      ctx.fillText(`${val}°`, left - 7, y);
    }
    ctx.fillStyle = p.text;
    ctx.textAlign = "left";
    ctx.fillText("相位 ∠c_n", left, phaseTop + 4);

    // 基线
    ctx.strokeStyle = p.axis;
    line(left, magBase, right, magBase);
    line(left, phaseBase, right, phaseBase);

    // 系数柱
    for (let n = -N; n <= N; n++) {
      if (n === 0 || Math.abs(n) % 2 === 0) continue;
      const mag = 2 / (Math.abs(n) * Math.PI);
      const phase = n > 0 ? -90 : 90;
      const x = xFor(n);
      const color = n > 0 ? p.pos : p.neg;
      const magH = mag * magScale;
      bar(x, magBase - magH, barW, magH, color);

      const phaseY = phaseBase - phase * phaseScale;
      const topY = Math.min(phaseY, phaseBase);
      const h = Math.abs(phaseY - phaseBase);
      bar(x, topY, barW, h, color);

      if (Math.abs(n) === 1) {
        ctx.fillStyle = p.text;
        ctx.font = "600 9px ui-monospace, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(mag.toFixed(2), x, magBase - magH - 3);
      }
    }

    // 频率刻度
    ctx.fillStyle = p.muted;
    ctx.font = "600 9px ui-monospace, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let n = -N; n <= N; n++) {
      if (n === 0 || Math.abs(n) % 2 === 0) continue;
      ctx.fillText(String(n), xFor(n), bottom + 5);
    }
  }

  nEl.addEventListener("input", () => {
    updateStats();
    draw();
  });
  updateStats();

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      nEl.value = String(DEFAULTS.N);
      updateStats();
      draw();
    });
  }

  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._complexSpectrumDemo = {
    N: () => parseInt(nEl.value, 10),
    partialEnergy: () => partialEnergy(parseInt(nEl.value, 10)),
    geom: () => (geom ? { ...geom } : null),
    coeff: (n) => ({
      re: 0,
      im: n === 0 || Math.abs(n) % 2 === 0 ? 0 : -2 / (n * Math.PI),
    }),
    reset: () => {
      nEl.value = String(DEFAULTS.N);
      updateStats();
      draw();
    },
  };
}
