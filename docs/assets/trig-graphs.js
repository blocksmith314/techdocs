// 静态函数图像：六种基本三角函数与三种反三角函数
// 只负责绘制与主题/尺寸自适应，不包含交互控件。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.92)",
    curve: "#4cc9f0",
    curveSoft: "rgba(139, 160, 192, 0.55)",
    asym: "rgba(255, 183, 3, 0.55)",
    diag: "rgba(139, 160, 192, 0.35)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    curve: "#0e7490",
    curveSoft: "rgba(31, 41, 55, 0.5)",
    asym: "rgba(180, 83, 9, 0.55)",
    diag: "rgba(31, 41, 55, 0.28)",
  },
};

const PI = Math.PI;
const TAU = 2 * PI;
const X_MAX = TAU;

const BASIC = {
  sin: {
    fn: Math.sin,
    yMax: 1.5,
    yTicks: [-1, 0, 1],
    gridY: [-1, 1],
    intervals: [[-TAU, TAU]],
    poles: [],
    samples: 360,
  },
  cos: {
    fn: Math.cos,
    yMax: 1.5,
    yTicks: [-1, 0, 1],
    gridY: [-1, 1],
    intervals: [[-TAU, TAU]],
    poles: [],
    samples: 360,
  },
  tan: {
    fn: Math.tan,
    yMax: 3.2,
    yTicks: [-2, 0, 2],
    gridY: [-2, 2],
    intervals: [
      [-TAU, -1.5 * PI],
      [-1.5 * PI, -0.5 * PI],
      [-0.5 * PI, 0.5 * PI],
      [0.5 * PI, 1.5 * PI],
      [1.5 * PI, TAU],
    ],
    poles: [-1.5 * PI, -0.5 * PI, 0.5 * PI, 1.5 * PI],
    samples: 110,
  },
  cot: {
    fn: (t) => 1 / Math.tan(t),
    yMax: 3.2,
    yTicks: [-2, 0, 2],
    gridY: [-2, 2],
    intervals: [
      [-TAU, -PI],
      [-PI, 0],
      [0, PI],
      [PI, TAU],
    ],
    poles: [-PI, 0, PI],
    samples: 110,
  },
  sec: {
    fn: (t) => 1 / Math.cos(t),
    yMax: 3.2,
    yTicks: [-2, 0, 2],
    gridY: [-2, 2],
    intervals: [
      [-TAU, -1.5 * PI],
      [-1.5 * PI, -0.5 * PI],
      [-0.5 * PI, 0.5 * PI],
      [0.5 * PI, 1.5 * PI],
      [1.5 * PI, TAU],
    ],
    poles: [-1.5 * PI, -0.5 * PI, 0.5 * PI, 1.5 * PI],
    samples: 110,
  },
  csc: {
    fn: (t) => 1 / Math.sin(t),
    yMax: 3.2,
    yTicks: [-2, 0, 2],
    gridY: [-2, 2],
    intervals: [
      [-TAU, -PI],
      [-PI, 0],
      [0, PI],
      [PI, TAU],
    ],
    poles: [-PI, 0, PI],
    samples: 110,
  },
};

const INVERSE = {
  arcsin: {
    xMin: -1.85,
    xMax: 1.85,
    fn: Math.asin,
    invRange: [-1, 1],
    orig: Math.sin,
    origRange: [-0.5 * PI, 0.5 * PI],
    xTicks: [-1, 0, 1],
    xTickLabels: ["−1", "", "1"],
    yTicks: [-0.5 * PI, 0, 0.5 * PI],
    yTickLabels: ["−π/2", "", "π/2"],
    dots: [
      [-1, -0.5 * PI],
      [1, 0.5 * PI],
    ],
    asymX: [],
    asymY: [],
  },
  arccos: {
    xMin: -1.4,
    xMax: 3.5,
    fn: Math.acos,
    invRange: [-1, 1],
    orig: Math.cos,
    origRange: [0, PI],
    xTicks: [-1, 1, PI],
    xTickLabels: ["−1", "1", "π"],
    yTicks: [0, PI],
    yTickLabels: ["0", "π"],
    dots: [
      [-1, PI],
      [1, 0],
    ],
    asymX: [],
    asymY: [],
  },
  arctan: {
    xMin: -3.6,
    xMax: 3.6,
    fn: Math.atan,
    invRange: [-3.6, 3.6],
    orig: Math.tan,
    origRange: [-0.5 * PI, 0.5 * PI],
    xTicks: [-3, 0, 3],
    xTickLabels: ["−3", "", "3"],
    yTicks: [-0.5 * PI, 0, 0.5 * PI],
    yTickLabels: ["−π/2", "", "π/2"],
    dots: [],
    asymX: [-0.5 * PI, 0.5 * PI],
    asymY: [-0.5 * PI, 0.5 * PI],
  },
};

function palette() {
  return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawBasic(canvas, ctx, name) {
  const cfg = BASIC[name];
  if (!cfg) return;
  const p = palette();
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  const padL = 40;
  const padR = 12;
  const padT = 16;
  const padB = 28;
  const left = padL;
  const right = w - padR;
  const top = padT;
  const bottom = h - padB;
  const midY = (top + bottom) / 2;
  const halfH = (bottom - top) / 2;
  const tx = (x) => left + ((x + X_MAX) / (2 * X_MAX)) * (right - left);
  const ty = (y) => midY - (y / cfg.yMax) * halfH;

  ctx.clearRect(0, 0, w, h);

  // 网格：π/2 间隔竖线 + 指定横线
  ctx.save();
  ctx.strokeStyle = p.grid;
  ctx.lineWidth = 1;
  for (let k = -3; k <= 3; k++) {
    const x = (k * PI) / 2;
    line(ctx, tx(x), top, tx(x), bottom);
  }
  for (const y of cfg.gridY) line(ctx, left, ty(y), right, ty(y));
  ctx.restore();

  // 渐近线
  if (cfg.poles.length) {
    ctx.save();
    ctx.strokeStyle = p.asym;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 4]);
    for (const x of cfg.poles) line(ctx, tx(x), top, tx(x), bottom);
    ctx.restore();
  }

  // 坐标轴
  ctx.save();
  ctx.strokeStyle = p.axis;
  ctx.lineWidth = 1.2;
  line(ctx, left, ty(0), right, ty(0));
  line(ctx, tx(0), top, tx(0), bottom);
  ctx.restore();

  // 曲线（裁剪在绘图区内）
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, right - left, bottom - top);
  ctx.clip();
  ctx.strokeStyle = p.curve;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const limit = cfg.yMax * 1.15;
  for (const [a, b] of cfg.intervals) {
    const eps = 1e-5;
    const N = cfg.samples;
    let started = false;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const t = a + eps + ((b - a - 2 * eps) * i) / N;
      const v = cfg.fn(t);
      if (!Number.isFinite(v) || Math.abs(v) > limit) continue;
      const px = tx(t);
      const py = ty(v);
      if (!started) {
        ctx.moveTo(px, py);
        started = true;
      } else {
        ctx.lineTo(px, py);
      }
    }
    if (started) ctx.stroke();
  }
  ctx.restore();

  // 刻度文字
  ctx.font = "600 10px ui-monospace, Menlo, monospace";
  ctx.fillStyle = p.tick;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (const [v, label] of [
    [-TAU, "−2π"],
    [-PI, "−π"],
    [0, "0"],
    [PI, "π"],
    [TAU, "2π"],
  ]) {
    ctx.fillText(label, tx(v), bottom + 7);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (const v of cfg.yTicks) {
    ctx.fillText(String(v).replace("-", "−"), left - 6, ty(v));
  }
}

function drawInverse(canvas, ctx, name) {
  const cfg = INVERSE[name];
  if (!cfg) return;
  const p = palette();
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  const size = Math.min(w - 44, h - 38);
  if (size <= 20) return;
  const left = (w - size) / 2;
  const top = (h - size) / 2;
  const right = left + size;
  const bottom = top + size;
  const span = cfg.xMax - cfg.xMin;
  const tx = (x) => left + ((x - cfg.xMin) / span) * size;
  const ty = (y) => bottom - ((y - cfg.xMin) / span) * size;

  ctx.clearRect(0, 0, w, h);

  // 网格
  ctx.save();
  ctx.strokeStyle = p.grid;
  ctx.lineWidth = 1;
  for (const x of cfg.xTicks) line(ctx, tx(x), top, tx(x), bottom);
  for (const y of cfg.yTicks) line(ctx, left, ty(y), right, ty(y));
  ctx.restore();

  // 坐标轴
  ctx.save();
  ctx.strokeStyle = p.axis;
  ctx.lineWidth = 1.2;
  line(ctx, left, ty(0), right, ty(0));
  line(ctx, tx(0), top, tx(0), bottom);
  ctx.restore();

  // 渐近线与对称轴 y = x
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, size, size);
  ctx.clip();
  ctx.strokeStyle = p.asym;
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 4]);
  for (const x of cfg.asymX) line(ctx, tx(x), top, tx(x), bottom);
  for (const y of cfg.asymY) line(ctx, left, ty(y), right, ty(y));

  ctx.strokeStyle = p.diag;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  line(ctx, tx(cfg.xMin), ty(cfg.xMin), tx(cfg.xMax), ty(cfg.xMax));
  ctx.restore();

  // 原三角函数在主值区间上的分支（浅色虚线）
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, size, size);
  ctx.clip();
  ctx.strokeStyle = p.curveSoft;
  ctx.lineWidth = 1.7;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  let started = false;
  const origLimit = cfg.xMax + 1;
  for (let i = 0; i <= 180; i++) {
    const t = cfg.origRange[0] + ((cfg.origRange[1] - cfg.origRange[0]) * i) / 180;
    const v = cfg.orig(t);
    if (!Number.isFinite(v) || Math.abs(v) > origLimit) continue;
    const px = tx(t);
    const py = ty(v);
    if (!started) {
      ctx.moveTo(px, py);
      started = true;
    } else {
      ctx.lineTo(px, py);
    }
  }
  if (started) ctx.stroke();
  ctx.restore();

  // 反函数曲线
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, size, size);
  ctx.clip();
  ctx.strokeStyle = p.curve;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  const N = 220;
  for (let i = 0; i <= N; i++) {
    const x = cfg.invRange[0] + ((cfg.invRange[1] - cfg.invRange[0]) * i) / N;
    const px = tx(x);
    const py = ty(cfg.fn(x));
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  // 端点
  if (cfg.dots.length) {
    ctx.save();
    ctx.fillStyle = p.curve;
    for (const [x, y] of cfg.dots) {
      ctx.beginPath();
      ctx.arc(tx(x), ty(y), 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 刻度文字
  ctx.font = "600 10px ui-monospace, Menlo, monospace";
  ctx.fillStyle = p.tick;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  cfg.xTicks.forEach((v, i) => {
    const label = cfg.xTickLabels[i];
    if (label) ctx.fillText(label, tx(v), bottom + 7);
  });
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  cfg.yTicks.forEach((v, i) => {
    const label = cfg.yTickLabels[i];
    if (label) ctx.fillText(label, left - 5, ty(v));
  });
}

export function initTrigGraphs(root) {
  const canvases = [...root.querySelectorAll("canvas[data-graph]")];
  const instances = [];
  for (const canvas of canvases) {
    const name = canvas.dataset.graph;
    const kind = canvas.dataset.kind || "basic";
    const ctx = canvas.getContext("2d");

    const draw = () => {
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
      if (kind === "inverse") drawInverse(canvas, ctx, name);
      else drawBasic(canvas, ctx, name);
    };

    new ResizeObserver(draw).observe(canvas);
    draw();
    instances.push({ canvas, name, kind, draw });
  }

  window.addEventListener("theme-change", () => {
    for (const inst of instances) inst.draw();
  });

  root._trigGraphs = instances;
}
