// 静态图示：8 次单位根 W8^k（k=0,…,7）在单位圆上的位置
// k 增大时沿顺时针方向旋转；同色两点相差 4，互为相反数；关于实轴上下对称的两点互为共轭。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.14)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "#e6edf7",
    pairs: ["#4cc9f0", "#ffb703", "#35d07f", "#c084fc"],
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.1)",
    muted: "rgba(107, 114, 128, 0.95)",
    text: "#1f2937",
    pairs: ["#0e7490", "#b45309", "#15803d", "#7c3aed"],
  },
};

const LABELS = [
  { suffix: " = 1", align: "left", dx: 10, dy: 0 },
  { suffix: "", align: "left", dx: 8, dy: 0 },
  { suffix: " = −j", align: "center", dx: 0, dy: 17 },
  { suffix: "", align: "right", dx: -8, dy: 0 },
  { suffix: " = −1", align: "right", dx: -10, dy: 0 },
  { suffix: "", align: "right", dx: -8, dy: 0 },
  { suffix: " = j", align: "center", dx: 0, dy: -17 },
  { suffix: "", align: "left", dx: 8, dy: 0 },
];

export function initFftRootsFigure(root) {
  const canvas = root.querySelector("#fft-roots-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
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
    geom = { w, h };
    draw();
  }

  function drawRootLabel(x, y, k, suffix, align, size, color) {
    const mainFont = `600 ${size}px ui-monospace, Menlo, monospace`;
    const smallSize = Math.max(7, size * 0.72);
    const smallFont = `600 ${smallSize}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    ctx.font = mainFont;
    const wW = ctx.measureText("W").width;
    const suffixW = suffix ? ctx.measureText(suffix).width : 0;
    ctx.font = smallFont;
    const wSub = ctx.measureText("8").width;
    const wSup = ctx.measureText(String(k)).width;
    const stackedW = Math.max(wSub, wSup);
    const gap = size * 0.06;
    const total = wW + gap + stackedW + suffixW;

    let start = x;
    if (align === "right") start = x - total;
    else if (align === "center") start = x - total / 2;

    ctx.fillStyle = color;
    ctx.font = mainFont;
    ctx.fillText("W", start, y);

    ctx.font = smallFont;
    ctx.fillText("8", start + wW + gap, y + size * 0.3);
    ctx.fillText(String(k), start + wW + gap, y - size * 0.34);

    if (suffix) {
      ctx.font = mainFont;
      ctx.fillText(suffix, start + wW + gap + stackedW, y);
    }
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h } = geom;
    const left = 12;
    const radius = Math.min((h - 104) / 2, w * 0.3, 150);
    const cx = w / 2;
    const cy = 68 + radius;

    ctx.clearRect(0, 0, w, h);

    // 顶部说明
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.fillText("8 次单位根在单位圆上：k 增大时顺时针", left, 14);
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.fillText("同色两点相差 4，互为相反数；上下镜像点互为共轭", left, 31);

    // 坐标轴
    ctx.save();
    ctx.strokeStyle = p.grid;
    ctx.lineWidth = 1;
    for (let k = 0; k < 8; k++) {
      const ang = (-2 * Math.PI * k) / 8;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + radius * Math.cos(ang), cy - radius * Math.sin(ang));
      ctx.stroke();
    }
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx - radius - 18, cy);
    ctx.lineTo(cx + radius + 18, cy);
    ctx.moveTo(cx, cy - radius - 18);
    ctx.lineTo(cx, cy + radius + 18);
    ctx.stroke();
    ctx.restore();

    // 单位圆
    ctx.save();
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 8 个单位根与标签
    const pointFont = w < 520 ? 10 : 11;
    for (let k = 0; k < 8; k++) {
      const ang = (-2 * Math.PI * k) / 8;
      const px = cx + radius * Math.cos(ang);
      const py = cy - radius * Math.sin(ang);
      const color = p.pairs[k % p.pairs.length];
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.axis;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, 6.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const lab = LABELS[k];
      drawRootLabel(px + lab.dx, py + lab.dy, k, lab.suffix, lab.align, pointFont, p.text);
    }
  }

  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._fftRootsFigure = {
    count: () => 8,
    radius: () => (geom ? Math.min((geom.h - 104) / 2, geom.w * 0.3, 150) : 0),
  };
}
