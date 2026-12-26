// 交互演示：时域采样与混叠
// 提供两个模式：
// 1) 示例对比（默认）：固定 fs=10 Hz，比较 f0=2/8/12 Hz 穿过同一组采样点，
//    下方给出共同的离散序列 x[n]；
// 2) 自由探索：滑块调节 f0、fs，观察原信号、采样点与混叠波形。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    original: "#4cc9f0",
    alias: "#35d07f",
    sample: "#ffb703",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    original: "#0e7490",
    alias: "#15803d",
    sample: "#b45309",
  },
};

const DEFAULTS = { f0: 12, fs: 10 };
const EXAMPLE_FS = 10;
const EXAMPLE_FREQS = [2, 8, 12];
const Y_MAX = 1.35;

export function initAliasingDemo(root) {
  const canvas = root.querySelector("#alias-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const f0El = root.querySelector("[data-ctrl='f0']");
  const fsEl = root.querySelector("[data-ctrl='fs']");
  const f0Out = root.querySelector("[data-out='f0']");
  const fsOut = root.querySelector("[data-out='fs']");
  const controls = root.querySelector(".demo-controls");
  const modeBtns = [...root.querySelectorAll(".alias-mode button[data-mode]")];
  const legendAlias = root.querySelector(".alias-legend-alias");
  const stF0 = root.querySelector("[data-stat='f0']");
  const stFs = root.querySelector("[data-stat='fs']");
  const stAlias = root.querySelector("[data-stat='alias']");
  const stState = root.querySelector("[data-stat='state']");
  const resetBtn = root.querySelector(".alias-reset");

  let mode = "compare";
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function freeValues() {
    const f0Raw = f0El ? parseFloat(f0El.value) : DEFAULTS.f0;
    const fsRaw = fsEl ? parseFloat(fsEl.value) : DEFAULTS.fs;
    const f0 = Number.isFinite(f0Raw) ? f0Raw : DEFAULTS.f0;
    const fs = Number.isFinite(fsRaw) && fsRaw > 0 ? fsRaw : DEFAULTS.fs;
    const m = Math.round(f0 / fs);
    const aliasFreq = Math.abs(f0 - m * fs);
    const critical = Math.abs(f0 - fs / 2) < 1e-9;
    const aliased = f0 > fs / 2 + 1e-9;
    return { f0, fs, aliasFreq, critical, aliased };
  }

  function updateStats() {
    if (mode === "compare") {
      if (f0Out) f0Out.textContent = "2 / 8 / 12 Hz";
      if (fsOut) fsOut.textContent = "10 Hz";
      if (stF0) stF0.textContent = "2 / 8 / 12 Hz";
      if (stFs) stFs.textContent = "10 Hz";
      if (stAlias) stAlias.textContent = "2.00 Hz";
      if (stState) stState.textContent = "样本完全相同";
      return;
    }
    const { f0, fs, aliasFreq, critical, aliased } = freeValues();
    if (f0Out) f0Out.textContent = `${f0.toFixed(1)} Hz`;
    if (fsOut) fsOut.textContent = `${fs.toFixed(0)} Hz`;
    if (stF0) stF0.textContent = `${f0.toFixed(1)} Hz`;
    if (stFs) stFs.textContent = `${fs.toFixed(0)} Hz`;
    if (stAlias) stAlias.textContent = `${aliasFreq.toFixed(2)} Hz`;
    if (stState) stState.textContent = critical ? "临界" : aliased ? "发生混叠" : "未混叠";
  }

  function setMode(next) {
    mode = next === "free" ? "free" : "compare";
    if (controls) controls.style.display = mode === "compare" ? "none" : "";
    if (legendAlias) legendAlias.hidden = mode === "compare";
    for (const btn of modeBtns) {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }
    updateStats();
    draw();
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    geom = { w, h, left: 46, right: w - 20 };
    draw();
  }

  function drawAxesAndGrid(plot, tx, ty, opts) {
    const p = palette();
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const t of opts.gridT || []) {
      ctx.beginPath();
      ctx.moveTo(tx(t), plot.top);
      ctx.lineTo(tx(t), plot.bottom);
      ctx.stroke();
    }
    for (const v of opts.gridV || []) {
      ctx.beginPath();
      ctx.moveTo(plot.left, ty(v));
      ctx.lineTo(plot.right, ty(v));
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(plot.left, ty(0));
    ctx.lineTo(plot.right, ty(0));
    ctx.moveTo(tx(opts.vMin), plot.top);
    ctx.lineTo(tx(opts.vMin), plot.bottom);
    ctx.stroke();
    ctx.restore();
  }

  function drawSampleStems(samples, tx, ty, p) {
    ctx.save();
    ctx.strokeStyle = p.sample;
    ctx.fillStyle = p.sample;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.9;
    for (const s of samples) {
      const px = tx(s.t);
      const py = ty(s.v);
      ctx.beginPath();
      ctx.moveTo(px, ty(0));
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWaveform(fn, tMax, tx, ty, color, width, alpha) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.beginPath();
    const N = 360;
    for (let i = 0; i <= N; i++) {
      const t = (tMax * i) / N;
      const px = tx(t);
      const py = ty(fn(t));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawDiscretePanel(plot, p, samples, title) {
    const { left, right, top, bottom } = plot;
    const midY = (top + bottom) / 2;
    const halfH = (bottom - top) / 2;
    const n = samples.length;
    const tx = (idx) => (n <= 1 ? left : left + (idx / (n - 1)) * (right - left));
    const ty = (v) => midY - (v / Y_MAX) * halfH;

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(title, left, top - 17);

    drawAxesAndGrid(
      { left, right, top: top + 12, bottom },
      tx,
      ty,
      { gridT: [], gridV: [-1, 1], vMin: 0 }
    );

    const shifted = samples.map((s, idx) => ({ n: idx, v: s.v }));
    ctx.save();
    ctx.strokeStyle = p.sample;
    ctx.fillStyle = p.sample;
    ctx.lineWidth = 1.6;
    for (const s of shifted) {
      const px = tx(s.n);
      const py = ty(s.v);
      ctx.beginPath();
      ctx.moveTo(px, ty(0));
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let i = 0; i < n; i++) {
      if (n > 14 && i % 2 === 1 && i !== n - 1) continue;
      ctx.fillText(String(i), tx(i), bottom + 5);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [1, 0, -1]) {
      ctx.fillText(String(v).replace("-", "−"), left - 6, ty(v));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("n", right - 2, bottom - 12);
  }

  function drawCompare(p, w, h) {
    const { left, right } = geom;
    const seqH = Math.max(86, h * 0.22);
    const seqBottom = h - 26;
    const seqTop = seqBottom - seqH;
    const rowsTop = 22;
    const rowsBottom = seqTop - 40;
    const gap = 26;
    const rowH = (rowsBottom - rowsTop - 2 * gap) / 3;

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    for (let i = 0; i < EXAMPLE_FREQS.length; i++) {
      const f0 = EXAMPLE_FREQS[i];
      const top = rowsTop + i * (rowH + gap);
      const bottom = top + rowH;
      const midY = (top + bottom) / 2;
      const halfH = (bottom - top) / 2;
      const tx = (t) => left + t * (right - left);
      const ty = (v) => midY - (v / Y_MAX) * halfH;

      let label;
      if (f0 === 2) label = "f0 = 2 Hz（未混叠）";
      else label = `f0 = ${f0} Hz（混叠 → 2 Hz）`;
      ctx.font = "600 11px ui-monospace, Menlo, monospace";
      ctx.fillStyle = p.muted;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(label, left, top - 16);

      drawAxesAndGrid(
        { left, right, top, bottom },
        tx,
        ty,
        { gridT: [0.25, 0.5, 0.75], gridV: [-1, 1], vMin: 0 }
      );
      drawWaveform(
        (t) => Math.cos(2 * Math.PI * f0 * t),
        1,
        tx,
        ty,
        p.original,
        2.0,
        0.95
      );

      const samples = [];
      for (let n = 0; n < EXAMPLE_FS; n++) {
        const t = n / EXAMPLE_FS;
        samples.push({ n, t, v: Math.cos(2 * Math.PI * f0 * t) });
      }
      drawSampleStems(samples, tx, ty, p);

      ctx.font = "600 10px ui-monospace, Menlo, monospace";
      ctx.fillStyle = p.tick;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (const v of [1, 0, -1]) {
        ctx.fillText(String(v).replace("-", "−"), left - 6, ty(v));
      }
      if (i === EXAMPLE_FREQS.length - 1) {
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        for (const t of [0, 0.25, 0.5, 0.75, 1]) {
          ctx.fillText(String(t), tx(t), bottom + 4);
        }
        ctx.fillStyle = p.muted;
        ctx.textAlign = "right";
        ctx.font = "600 11px ui-monospace, Menlo, monospace";
        ctx.fillText("t（秒）", right - 2, bottom - 14);
      }
    }

    const seqPlot = { left, right, top: seqTop, bottom: seqBottom };
    const samples = [];
    for (let n = 0; n < EXAMPLE_FS; n++) {
      samples.push({ n, v: Math.cos(2 * Math.PI * 2 * (n / EXAMPLE_FS)) });
    }
    drawDiscretePanel(seqPlot, p, samples, "共同的离散序列 x[n] = cos(0.4π n)");
  }

  function drawFree(p, w, h) {
    const { left, right } = geom;
    const { f0, fs, aliasFreq, aliased } = freeValues();
    const seqH = Math.max(86, h * 0.22);
    const seqBottom = h - 26;
    const seqTop = seqBottom - seqH;
    const top = 28;
    const bottom = seqTop - 34;
    const midY = (top + bottom) / 2;
    const halfH = (bottom - top) / 2;
    const tx = (t) => left + t * (right - left);
    const ty = (v) => midY - (v / Y_MAX) * halfH;

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("时域采样：原信号与混叠后的波形穿过同一组采样点", left, top - 18);

    drawAxesAndGrid(
      { left, right, top, bottom },
      tx,
      ty,
      { gridT: [0.25, 0.5, 0.75], gridV: [-1, 1], vMin: 0 }
    );

    drawWaveform(
      (t) => Math.cos(2 * Math.PI * f0 * t),
      1,
      tx,
      ty,
      p.original,
      2.1,
      0.95
    );
    if (aliased && aliasFreq > 1e-9) {
      drawWaveform(
        (t) => Math.cos(2 * Math.PI * aliasFreq * t),
        1,
        tx,
        ty,
        p.alias,
        2.3,
        0.95
      );
    }

    const samples = [];
    const count = Math.max(1, Math.round(fs));
    for (let n = 0; n < count; n++) {
      const t = n / fs;
      samples.push({ n, t, v: Math.cos(2 * Math.PI * f0 * t) });
    }
    drawSampleStems(samples, tx, ty, p);

    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      ctx.fillText(String(t), tx(t), bottom + 5);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [1, 0, -1]) {
      ctx.fillText(String(v).replace("-", "−"), left - 6, ty(v));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillText("t（秒）", right - 2, bottom - 14);

    const seqPlot = { left, right, top: seqTop, bottom: seqBottom };
    drawDiscretePanel(seqPlot, p, samples, "离散序列 x[n] = x(nTs)");
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h } = geom;
    ctx.clearRect(0, 0, w, h);
    if (mode === "compare") drawCompare(p, w, h);
    else drawFree(p, w, h);
  }

  for (const btn of modeBtns) {
    btn.addEventListener("click", () => setMode(btn.dataset.mode));
  }
  if (f0El) f0El.addEventListener("input", () => { updateStats(); draw(); });
  if (fsEl) fsEl.addEventListener("input", () => { updateStats(); draw(); });
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (f0El) f0El.value = String(DEFAULTS.f0);
      if (fsEl) fsEl.value = String(DEFAULTS.fs);
      updateStats();
      draw();
    });
  }
  setMode("compare");
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._aliasingDemo = {
    mode: () => mode,
    setMode,
    freeValues,
    values: () => (mode === "compare" ? { fs: EXAMPLE_FS, freqs: EXAMPLE_FREQS, aliasFreq: 2 } : freeValues()),
    set: (f0, fs) => {
      if (f0El) f0El.value = String(f0);
      if (fsEl) fsEl.value = String(fs);
      setMode("free");
    },
  };
}
