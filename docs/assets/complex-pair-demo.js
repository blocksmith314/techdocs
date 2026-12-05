// 交互演示：正频率与负频率复指数合成实余弦
// 上方复平面显示两个反向旋转的向量与合成向量，下方显示合成信号的实部波形。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.45)",
    grid: "rgba(139, 160, 192, 0.10)",
    circle: "rgba(139, 160, 192, 0.35)",
    text: "rgba(232, 244, 255, 0.9)",
    muted: "rgba(139, 160, 192, 0.9)",
    pos: "#4cc9f0",
    neg: "#ffb703",
    sum: "#35d07f",
    wave: "#e8f4ff",
    dashed: "rgba(232, 244, 255, 0.30)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.38)",
    grid: "rgba(31, 41, 55, 0.08)",
    circle: "rgba(31, 41, 55, 0.30)",
    text: "rgba(31, 41, 55, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    pos: "#0e7490",
    neg: "#b45309",
    sum: "#15803d",
    wave: "#1f2937",
    dashed: "rgba(31, 41, 55, 0.28)",
  },
};

export function initComplexPairDemo(root) {
  const canvas = root.querySelector("#pair-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const fEl = root.querySelector("[data-ctrl='f']");
  const aEl = root.querySelector("[data-ctrl='A']");
  const fOut = root.querySelector("[data-out='f']");
  const aOut = root.querySelector("[data-out='A']");
  const playBtn = root.querySelector(".pair-play");
  const resetBtn = root.querySelector(".pair-reset");
  const stReal = root.querySelector("[data-stat='real']");
  const stImag = root.querySelector("[data-stat='imag']");
  const stMag = root.querySelector("[data-stat='mag']");
  const stHalf = root.querySelector("[data-stat='half']");

  const TAU = Math.PI * 2;
  const DEFAULTS = { f: 0.5, A: 1 };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let geom = null;
  let t = 0;
  let playing = !reduced;
  let rafId = 0;
  let lastTs = 0;

  const freq = () => parseFloat(fEl.value);
  const amp = () => parseFloat(aEl.value);

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function updateStats() {
    const A = amp();
    const w = TAU * freq();
    const real = A * Math.cos(w * t);
    const fmt = (v) => (Math.abs(v) < 0.0005 ? "0.000" : v.toFixed(3));
    if (fOut) fOut.textContent = `${freq().toFixed(2)} Hz`;
    if (aOut) aOut.textContent = A.toFixed(2);
    if (stReal) stReal.textContent = fmt(real);
    if (stImag) stImag.textContent = "0.000";
    if (stMag) stMag.textContent = fmt(Math.abs(real));
    if (stHalf) stHalf.textContent = fmt(A / 2);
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
    const planeH = h * 0.58;
    const scale = Math.min((w * 0.38) / 1.5, (planeH * 0.44) / 1.5);
    geom = {
      w, h,
      planeH,
      cx: w / 2,
      cy: planeH * 0.50,
      scale,
      wave: { left: 38, right: w - 16, top: planeH + 22, bottom: h - 12 },
    };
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

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h, planeH, cx, cy, scale, wave } = geom;
    ctx.clearRect(0, 0, w, h);

    const A = amp();
    const wAng = TAU * freq();
    const theta = wAng * t;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);

    // 复平面坐标轴
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(0, cy, w, cy);
    line(cx, 0, cx, planeH);
    arrowHead(w - 4, cy, 0, 8, p.axis);
    arrowHead(cx, 4, -Math.PI / 2, 8, p.axis);
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Re", w - 28, cy - 14);
    ctx.fillText("Im", cx + 12, 14);

    // 旋转圆：每个复指数向量长度为 A/2
    ctx.beginPath();
    ctx.arc(cx, cy, (A / 2) * scale, 0, TAU);
    ctx.strokeStyle = p.circle;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    const posX = cx + (A / 2) * cos * scale;
    const posY = cy - (A / 2) * sin * scale;
    const negX = posX;
    const negY = cy + (A / 2) * sin * scale;
    const sumX = cx + A * cos * scale;
    const sumY = cy;

    // 虚部投影虚线
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = p.dashed;
    ctx.lineWidth = 1.1;
    line(posX, posY, posX, cy);
    line(negX, negY, negX, cy);
    ctx.restore();

    ctx.fillStyle = p.muted;
    ctx.beginPath();
    ctx.arc(posX, cy, 2.6, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(negX, cy, 2.6, 0, TAU);
    ctx.fill();

    // 正频率、负频率向量
    ctx.strokeStyle = p.pos;
    ctx.lineWidth = 2.4;
    line(cx, cy, posX, posY);
    arrowHead(posX, posY, Math.atan2(posY - cy, posX - cx), 9, p.pos);

    ctx.strokeStyle = p.neg;
    ctx.lineWidth = 2.4;
    line(cx, cy, negX, negY);
    arrowHead(negX, negY, Math.atan2(negY - cy, negX - cx), 9, p.neg);

    // 合成向量
    ctx.strokeStyle = p.sum;
    ctx.lineWidth = 3.2;
    line(cx, cy, sumX, sumY);
    if (Math.abs(sumX - cx) > 2) {
      arrowHead(sumX, sumY, Math.atan2(0, sumX - cx), 10, p.sum);
    }

    ctx.beginPath();
    ctx.arc(cx, cy, 2.8, 0, TAU);
    ctx.fillStyle = p.muted;
    ctx.fill();

    // 实部波形
    const { left, right, top, bottom } = wave;
    const waveCy = top + (bottom - top) * 0.45;
    const waveScale = ((bottom - top) * 0.35) / 1.5;
    const windowSec = 2 / freq();
    const xOf = (u) => left + (u / windowSec) * (right - left);

    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const x = left + ((right - left) * i) / 4;
      line(x, top, x, bottom);
    }
    ctx.strokeStyle = p.axis;
    line(left, waveCy, right, waveCy);

    ctx.strokeStyle = p.wave;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 240; i++) {
      const u = (i / 240) * windowSec;
      const y = waveCy - A * Math.cos(TAU * freq() * u) * waveScale;
      const x = xOf(u);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const uNow = t % windowSec;
    const dotX = xOf(uNow);
    const dotY = waveCy - A * Math.cos(TAU * freq() * uNow) * waveScale;
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = p.dashed;
    line(dotX, waveCy, dotX, dotY);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(dotX, dotY, 4.5, 0, TAU);
    ctx.fillStyle = p.sum;
    ctx.fill();

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.fillText("A cos(ωt)", left, top - 8);
    ctx.fillText("0", left - 6, waveCy - 6);
    ctx.fillText("T", xOf(1 / freq()), waveCy + 16);
    ctx.fillText("2T", xOf(2 / freq()), waveCy + 16);
  }

  function tick(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    t += dt;
    updateStats();
    draw();
    rafId = requestAnimationFrame(tick);
  }

  function setPlaying(next) {
    if (next === playing) return;
    playing = next;
    if (playBtn) playBtn.textContent = playing ? "暂停" : "播放";
    if (playing) {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(rafId);
      draw();
    }
  }

  fEl.addEventListener("input", () => {
    updateStats();
    draw();
  });
  aEl.addEventListener("input", () => {
    updateStats();
    draw();
  });

  if (playBtn) {
    playBtn.addEventListener("click", () => setPlaying(!playing));
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      fEl.value = String(DEFAULTS.f);
      aEl.value = String(DEFAULTS.A);
      t = 0;
      updateStats();
      setPlaying(!reduced);
      if (!playing) draw();
    });
  }

  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();
  updateStats();
  if (playBtn) playBtn.textContent = playing ? "暂停" : "播放";
  if (playing) rafId = requestAnimationFrame(tick);

  root._complexPairDemo = {
    t: () => t,
    f: freq,
    A: amp,
    real: () => amp() * Math.cos(TAU * freq() * t),
    imag: () => 0,
    playing: () => playing,
    setPlaying,
    reset: () => {
      fEl.value = String(DEFAULTS.f);
      aEl.value = String(DEFAULTS.A);
      t = 0;
      updateStats();
      setPlaying(!reduced);
      draw();
    },
  };
}
