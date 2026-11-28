// 交互演示：单位圆旋转向量生成正弦波
// 滑块控制频率与振幅；播放/暂停；Canvas 实时绘制。

const PALETTES = {
  dark: {
    grid: "rgba(139, 160, 192, 0.10)",
    axis: "rgba(139, 160, 192, 0.40)",
    text: "rgba(232, 244, 255, 0.82)",
    muted: "rgba(139, 160, 192, 0.9)",
    vec: "#4cc9f0",
    wave: "#e8f4ff",
    connect: "rgba(232, 244, 255, 0.28)",
    arc: "rgba(232, 244, 255, 0.45)",
    markerBg: "#0b1020",
  },
  light: {
    grid: "rgba(31, 41, 55, 0.09)",
    axis: "rgba(31, 41, 55, 0.35)",
    text: "rgba(31, 41, 55, 0.82)",
    muted: "rgba(107, 114, 128, 0.95)",
    vec: "#0e7490",
    wave: "#1f2937",
    connect: "rgba(31, 41, 55, 0.28)",
    arc: "rgba(31, 41, 55, 0.4)",
    markerBg: "#fffdf8",
  },
};

export function initRotationDemo(root) {
  const canvas = root.querySelector("canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const fEl = root.querySelector("[data-ctrl='f']");
  const aEl = root.querySelector("[data-ctrl='a']");
  const fOut = root.querySelector("[data-out='f']");
  const aOut = root.querySelector("[data-out='a']");
  const playBtn = root.querySelector(".demo-play");
  const stF = root.querySelector("[data-stat='f']");
  const stW = root.querySelector("[data-stat='w']");
  const stT = root.querySelector("[data-stat='t']");
  const stPhase = root.querySelector("[data-stat='phase']");

  const WINDOW = 4; // 波形显示的最近秒数
  const TAU = Math.PI * 2;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let playing = !reduced;
  let rafId = 0;
  let lastTs = 0;
  let theta = 0; // 旋转角（持续累加）
  let now = 0; // 动画时间
  let samples = []; // { t, v } 最近 WINDOW 秒
  let geom = null;

  const freq = () => parseFloat(fEl.value);
  const amp = () => parseFloat(aEl.value);

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function resetTrace() {
    const F = freq();
    const A = amp();
    samples = [];
    for (let s = 0; s <= WINDOW + 1e-9; s += WINDOW / 240) {
      samples.push({ t: s, v: A * Math.sin(TAU * F * s) });
    }
    now = WINDOW;
    theta = TAU * F * WINDOW;
  }

  function syncLabels() {
    fOut.textContent = `${freq().toFixed(2)} Hz`;
    aOut.textContent = amp().toFixed(2);
  }

  function updateStats() {
    const F = freq();
    if (stF) stF.textContent = `${F.toFixed(2)} Hz`;
    if (stW) stW.textContent = `${(TAU * F).toFixed(2)} rad/s`;
    if (stT) stT.textContent = `${(1 / F).toFixed(2)} s`;
    if (stPhase) {
      const deg = ((theta * 180) / Math.PI + 360) % 360;
      stPhase.textContent = `${deg.toFixed(0)}°`;
    }
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const ampScale = Math.min((h / 2 - 48) / 1.5, (w * 0.19) / 1.5);
    const cx = ampScale * 1.5 + 30;
    const cy = h / 2;
    geom = {
      w, h, ampScale, cx, cy,
      waveStart: w * 0.42,
      waveEnd: w - 18,
    };
    draw();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h, ampScale, cx, cy, waveStart, waveEnd } = geom;
    const A = amp();
    const r = A * ampScale;
    const waveW = waveEnd - waveStart;
    const waveTop = cy - ampScale * 1.5;
    const waveBot = cy + ampScale * 1.5;

    ctx.clearRect(0, 0, w, h);

    // ── 左侧：单位圆 ──
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.grid;
    line(cx - r - 16, cy, cx + r + 16, cy);
    line(cx, cy - r - 16, cx, cy + r + 16);

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = p.axis;
    ctx.stroke();

    // 旋转角弧
    const ang = ((theta % TAU) + TAU) % TAU;
    if (r > 14) {
      const arcR = Math.min(30, r * 0.45);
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
    ctx.fillText("θ", cx + 8, cy - 10);

    const px = cx + r * Math.cos(theta);
    const py = cy - r * Math.sin(theta);

    // sin 投影（竖直虚线）
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = p.connect;
    line(px, py, px, cy);

    // 到波形当前的连接线
    line(px, py, waveEnd, py);
    ctx.setLineDash([]);

    // 旋转向量
    ctx.save();
    ctx.strokeStyle = p.vec;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";
    ctx.shadowColor = p.vec;
    ctx.shadowBlur = 9;
    line(cx, cy, px, py);
    ctx.restore();

    // 端点
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = p.vec;
    ctx.fill();

    // 圆心
    ctx.beginPath();
    ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = p.muted;
    ctx.fill();

    // ── 右侧：时域波形 ──
    // 网格
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.grid;
    for (let k = 0; k <= WINDOW; k++) {
      const gx = waveEnd - k * (waveW / WINDOW);
      line(gx, waveTop, gx, waveBot);
    }
    for (const v of [-A, 0, A]) {
      const gy = cy - v * ampScale;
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

    // 波形
    ctx.beginPath();
    let started = false;
    for (const s of samples) {
      const gx = waveEnd - (now - s.t) * (waveW / WINDOW);
      if (gx < waveStart - 1) continue;
      const gy = cy - s.v * ampScale;
      if (!started) { ctx.moveTo(gx, gy); started = true; }
      else ctx.lineTo(gx, gy);
    }
    ctx.strokeStyle = p.wave;
    ctx.lineWidth = 1.8;
    ctx.lineJoin = "round";
    ctx.stroke();

    // 当前点
    const headY = cy - A * Math.sin(theta) * ampScale;
    ctx.beginPath();
    ctx.arc(waveEnd, headY, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = p.markerBg;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p.vec;
    ctx.stroke();

    // 标题
    ctx.font = "600 12.5px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillStyle = p.text;
    ctx.textAlign = "left";
    ctx.fillText("单位圆 · 旋转向量", 12, 20);
    ctx.fillText("时域波形 x(t) = A·sin(θ)", waveStart, 20);
  }

  function tick(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    theta += TAU * freq() * dt;
    now += dt;
    samples.push({ t: now, v: amp() * Math.sin(theta) });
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

  fEl.addEventListener("input", () => {
    resetTrace();
    syncLabels();
    draw();
    updateStats();
  });
  aEl.addEventListener("input", () => {
    resetTrace();
    syncLabels();
    draw();
    updateStats();
  });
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
