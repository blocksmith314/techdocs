// 交互演示：理想低通滤波器的频域特性与时域特性
// 上图：矩形频率响应 H(ω) = G (|ω| ≤ ωc)，其余为 0
// 下图：冲激响应 h(t) = (G ωc / π) sinc(ωc t)

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    freq: "#4cc9f0",
    freqFill: "rgba(76, 201, 240, 0.22)",
    impulse: "#ffb703",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    freq: "#0e7490",
    freqFill: "rgba(14, 116, 144, 0.16)",
    impulse: "#b45309",
  },
};

const DEFAULTS = { wc: 2.0, G: 1.0 };
const WC_MIN = 0.5;
const WC_MAX = 3.0;
const G_MIN = 0.5;
const G_MAX = 2.5;

export function initIdealLpfDemo(root) {
  const canvas = root.querySelector("#ideal-lpf-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const wcEl = root.querySelector("[data-ctrl='wc']");
  const gEl = root.querySelector("[data-ctrl='G']");
  const wcOut = root.querySelector("[data-out='wc']");
  const gOut = root.querySelector("[data-out='G']");
  const stWc = root.querySelector("[data-stat='wc']");
  const stG = root.querySelector("[data-stat='G']");
  const stH0 = root.querySelector("[data-stat='h0']");
  const stZero = root.querySelector("[data-stat='zero']");
  const resetBtn = root.querySelector(".lpf-reset");

  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function values() {
    const wcRaw = wcEl ? parseFloat(wcEl.value) : DEFAULTS.wc;
    const gRaw = gEl ? parseFloat(gEl.value) : DEFAULTS.G;
    const wc = Math.max(WC_MIN, Math.min(WC_MAX, wcRaw));
    const G = Math.max(G_MIN, Math.min(G_MAX, gRaw));
    const h0 = (G * wc) / Math.PI;
    const zero = Math.PI / wc;
    return { wc, G, h0, zero };
  }

  function updateStats() {
    const { wc, G, h0, zero } = values();
    if (wcOut) wcOut.textContent = `${wc.toFixed(1)} rad/s`;
    if (gOut) gOut.textContent = G.toFixed(1);
    if (stWc) stWc.textContent = `${wc.toFixed(1)} rad/s`;
    if (stG) stG.textContent = G.toFixed(1);
    if (stH0) stH0.textContent = h0.toFixed(3);
    if (stZero) stZero.textContent = `${zero.toFixed(3)} s`;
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
      left: 46,
      right: w - 20,
      top1: 32,
      bottom1: Math.round(h * 0.43),
      top2: Math.round(h * 0.43) + 62,
      bottom2: h - 36,
    };
    draw();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { wc, G } = values();
    const { w, h, left, right, top1, bottom1, top2, bottom2 } = geom;

    ctx.clearRect(0, 0, w, h);

    // ── 上图：频域 H(ω) ──
    const W_MAX = 4.0;
    const H_MAX = 2.7;
    const tx1 = (v) => left + ((v + W_MAX) / (2 * W_MAX)) * (right - left);
    const ty1 = (v) => bottom1 - (v / H_MAX) * (bottom1 - top1);

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("频域：理想低通 H(ω)（通带 / 阻带 / 过渡带宽度 0）", left, top1 - 20);

    // 网格
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(tx1(k), top1);
      ctx.lineTo(tx1(k), bottom1);
      ctx.stroke();
    }
    for (const v of [1, 2]) {
      ctx.beginPath();
      ctx.moveTo(left, ty1(v));
      ctx.lineTo(right, ty1(v));
      ctx.stroke();
    }
    ctx.restore();

    // 坐标轴
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(left, ty1(0));
    ctx.lineTo(right, ty1(0));
    ctx.moveTo(tx1(0), top1);
    ctx.lineTo(tx1(0), bottom1);
    ctx.stroke();
    ctx.restore();

    // 矩形 H(ω)
    const rx = tx1(-wc);
    const rw = tx1(wc) - rx;
    const ry = ty1(G);
    const rh = ty1(0) - ry;
    ctx.save();
    ctx.fillStyle = p.freqFill;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = p.freq;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.restore();

    // 截止频率处的跳变（过渡带宽度为 0）
    ctx.save();
    ctx.strokeStyle = p.freq;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const v of [-wc, wc]) {
      ctx.beginPath();
      ctx.moveTo(tx1(v), top1);
      ctx.lineTo(tx1(v), bottom1);
      ctx.stroke();
    }
    ctx.restore();

    // 通带 / 阻带标注
    const labelY = ty1(G / 2);
    ctx.save();
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("通带", tx1(0), labelY);
    const sideX = (W_MAX + wc) / 2;
    ctx.fillText("阻带", tx1(-sideX), labelY);
    ctx.fillText("阻带", tx1(sideX), labelY);
    ctx.restore();

    // 上图刻度
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const v of [-3, -2, -1, 0, 1, 2, 3]) {
      ctx.fillText(String(v).replace("-", "−"), tx1(v), bottom1 + 7);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [0, 1, 2]) {
      ctx.fillText(String(v), left - 7, ty1(v));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("ω", right - 2, bottom1 - 12);

    // ── 下图：时域 h(t) ──
    const T_MAX = 8;
    const Y_MAX = 2.6;
    const midY = (top2 + bottom2) / 2;
    const halfH = (bottom2 - top2) / 2;
    const tx2 = (t) => left + ((t + T_MAX) / (2 * T_MAX)) * (right - left);
    const ty2 = (v) => midY - (v / Y_MAX) * halfH;

    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("时域：冲激响应 h(t)（主瓣 / 旁瓣 / 双边无限延伸）", left, top2 - 20);

    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (const t of [-6, -4, -2, 2, 4, 6]) {
      ctx.beginPath();
      ctx.moveTo(tx2(t), top2);
      ctx.lineTo(tx2(t), bottom2);
      ctx.stroke();
    }
    for (const v of [-2, -1, 1, 2]) {
      ctx.beginPath();
      ctx.moveTo(left, ty2(v));
      ctx.lineTo(right, ty2(v));
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(left, ty2(0));
    ctx.lineTo(right, ty2(0));
    ctx.moveTo(tx2(0), top2);
    ctx.lineTo(tx2(0), bottom2);
    ctx.stroke();
    ctx.restore();

    // 主瓣两侧的第一零点
    const tZero = Math.PI / wc;
    ctx.save();
    ctx.strokeStyle = p.impulse;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const t of [-tZero, tZero]) {
      if (Math.abs(t) > T_MAX) continue;
      ctx.beginPath();
      ctx.moveTo(tx2(t), top2);
      ctx.lineTo(tx2(t), bottom2);
      ctx.stroke();
    }
    ctx.restore();

    // sinc 曲线
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top2, right - left, bottom2 - top2);
    ctx.clip();
    ctx.strokeStyle = p.impulse;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    const N = 560;
    for (let i = 0; i <= N; i++) {
      const t = -T_MAX + (2 * T_MAX * i) / N;
      const x = wc * t;
      const sinc = Math.abs(x) < 1e-8 ? 1 : Math.sin(x) / x;
      const v = ((G * wc) / Math.PI) * sinc;
      const px = tx2(t);
      const py = ty2(v);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // 峰值点
    ctx.save();
    ctx.fillStyle = p.impulse;
    ctx.beginPath();
    ctx.arc(tx2(0), ty2((G * wc) / Math.PI), 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.tick;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const t of [-8, -4, 0, 4, 8]) {
      ctx.fillText(String(t).replace("-", "−"), tx2(t), bottom2 + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [2, 0, -2]) {
      ctx.fillText(String(v).replace("-", "−"), left - 7, ty2(v));
    }
    ctx.fillStyle = p.muted;
    ctx.textAlign = "right";
    ctx.font = "600 12px ui-monospace, Menlo, monospace";
    ctx.fillText("t", right - 2, bottom2 - 12);
  }

  if (wcEl) wcEl.addEventListener("input", () => { updateStats(); draw(); });
  if (gEl) gEl.addEventListener("input", () => { updateStats(); draw(); });
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (wcEl) wcEl.value = String(DEFAULTS.wc);
      if (gEl) gEl.value = String(DEFAULTS.G);
      updateStats();
      draw();
    });
  }
  updateStats();
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._idealLpfDemo = {
    values,
    set: (wc, G) => {
      if (wcEl) wcEl.value = String(wc);
      if (gEl) gEl.value = String(G);
      updateStats();
      draw();
    },
  };
}
