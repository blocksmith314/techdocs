// 交互演示：时域采样与混叠
// 连续余弦 cos(2π f0 t) 以采样率 fs 采样，观察混叠后的低频率余弦
// 与原信号穿过同一组采样点。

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

export function initAliasingDemo(root) {
  const canvas = root.querySelector("#alias-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const f0El = root.querySelector("[data-ctrl='f0']");
  const fsEl = root.querySelector("[data-ctrl='fs']");
  const f0Out = root.querySelector("[data-out='f0']");
  const fsOut = root.querySelector("[data-out='fs']");
  const stF0 = root.querySelector("[data-stat='f0']");
  const stFs = root.querySelector("[data-stat='fs']");
  const stAlias = root.querySelector("[data-stat='alias']");
  const stState = root.querySelector("[data-stat='state']");
  const resetBtn = root.querySelector(".alias-reset");

  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function values() {
    const f0 = f0El ? parseFloat(f0El.value) : DEFAULTS.f0;
    const fs = fsEl ? parseFloat(fsEl.value) : DEFAULTS.fs;
    const m = Math.round(f0 / fs);
    const aliasFreq = Math.abs(f0 - m * fs);
    const critical = Math.abs(f0 - fs / 2) < 1e-9;
    const aliased = f0 > fs / 2 + 1e-9;
    return { f0, fs, aliasFreq, critical, aliased };
  }

  function updateStats() {
    const { f0, fs, aliasFreq, critical, aliased } = values();
    if (f0Out) f0Out.textContent = `${f0.toFixed(1)} Hz`;
    if (fsOut) fsOut.textContent = `${fs.toFixed(0)} Hz`;
    if (stF0) stF0.textContent = `${f0.toFixed(1)} Hz`;
    if (stFs) stFs.textContent = `${fs.toFixed(0)} Hz`;
    if (stAlias) stAlias.textContent = `${aliasFreq.toFixed(2)} Hz`;
    if (stState) stState.textContent = critical ? "临界" : aliased ? "发生混叠" : "未混叠";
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
    geom = {
      w,
      h,
      left: 44,
      right: w - 20,
      top: 34,
      bottom: h - 34,
    };
    draw();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { f0, fs, aliasFreq, aliased } = values();
    const { w, h, left, right, top, bottom } = geom;
    const midY = (top + bottom) / 2;
    const halfH = (bottom - top) / 2;
    const Y_MAX = 1.35;
    const tx = (t) => left + t * (right - left);
    const ty = (v) => midY - (v / Y_MAX) * halfH;

    ctx.clearRect(0, 0, w, h);

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("时域采样：原信号与混叠后的波形穿过同一组采样点", left, top - 20);

    // 网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const t of [0.25, 0.5, 0.75]) {
      ctx.beginPath();
      ctx.moveTo(tx(t), top);
      ctx.lineTo(tx(t), bottom);
      ctx.stroke();
    }
    for (const v of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(left, ty(v));
      ctx.lineTo(right, ty(v));
      ctx.stroke();
    }
    ctx.restore();

    // 坐标轴
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(left, ty(0));
    ctx.lineTo(right, ty(0));
    ctx.moveTo(left, top);
    ctx.lineTo(left, bottom);
    ctx.stroke();
    ctx.restore();

    const N = 360;

    // 原连续信号
    ctx.save();
    ctx.strokeStyle = p.original;
    ctx.lineWidth = 2.1;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const y = Math.cos(2 * Math.PI * f0 * t);
      if (i === 0) ctx.moveTo(tx(t), ty(y));
      else ctx.lineTo(tx(t), ty(y));
    }
    ctx.stroke();
    ctx.restore();

    // 混叠波形（仅当确实发生混叠时单独画出）
    if (aliased && aliasFreq > 1e-9) {
      ctx.save();
      ctx.strokeStyle = p.alias;
      ctx.lineWidth = 2.3;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const y = Math.cos(2 * Math.PI * aliasFreq * t);
        if (i === 0) ctx.moveTo(tx(t), ty(y));
        else ctx.lineTo(tx(t), ty(y));
      }
      ctx.stroke();
      ctx.restore();
    }

    // 采样点杆状图
    const count = Math.round(fs);
    ctx.save();
    ctx.strokeStyle = p.sample;
    ctx.fillStyle = p.sample;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.8;
    for (let n = 0; n <= count; n++) {
      const t = n / fs;
      if (t > 1 + 1e-9) break;
      const y = Math.cos(2 * Math.PI * f0 * t);
      const px = tx(t);
      const py = ty(y);
      ctx.beginPath();
      ctx.moveTo(px, ty(0));
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 刻度
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      ctx.fillText(String(t), tx(t), bottom + 7);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [1, 0, -1]) {
      ctx.fillText(String(v).replace("-", "−"), left - 7, ty(v));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("t（秒）", right - 2, bottom - 12);
  }

  if (f0El) {
    f0El.addEventListener("input", () => {
      updateStats();
      draw();
    });
  }
  if (fsEl) {
    fsEl.addEventListener("input", () => {
      updateStats();
      draw();
    });
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (f0El) f0El.value = String(DEFAULTS.f0);
      if (fsEl) fsEl.value = String(DEFAULTS.fs);
      updateStats();
      draw();
    });
  }
  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._aliasingDemo = {
    values: () => values(),
    set: (f0, fs) => {
      if (f0El) f0El.value = String(f0);
      if (fsEl) fsEl.value = String(fs);
      updateStats();
      draw();
    },
  };
}
