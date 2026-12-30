// 交互演示：DFT 矩阵的实部图像
// 展示 N×N 矩阵 Re(F_kn) = cos(2πkn/N) 的热图，N 取 32 / 64 / 128。

const SIZES = [32, 64, 128];
const DEFAULT_N = 64;

// 与 matplotlib 的 viridis 一致的色带（0 → 255 采样点），深浅主题共用
const VIRIDIS = [
  [0, [68, 1, 84]],
  [16, [72, 24, 106]],
  [32, [71, 45, 123]],
  [48, [66, 64, 134]],
  [64, [59, 82, 139]],
  [80, [51, 99, 141]],
  [96, [44, 114, 142]],
  [112, [38, 130, 142]],
  [128, [33, 145, 140]],
  [144, [31, 160, 136]],
  [160, [40, 174, 128]],
  [176, [63, 188, 115]],
  [192, [94, 201, 98]],
  [208, [132, 212, 75]],
  [224, [173, 220, 48]],
  [240, [216, 226, 25]],
  [255, [253, 231, 37]],
];

const PALETTES = {
  dark: {
    ramp: VIRIDIS,
    border: "rgba(139, 160, 192, 0.45)",
    text: "rgba(139, 160, 192, 0.9)",
    title: "rgba(230, 237, 247, 0.92)",
  },
  light: {
    ramp: VIRIDIS,
    border: "rgba(31, 41, 55, 0.35)",
    text: "rgba(107, 114, 128, 0.95)",
    title: "rgba(31, 41, 55, 0.9)",
  },
};

function rampColor(stops, value) {
  const x = ((Math.max(-1, Math.min(1, value)) + 1) / 2) * 255;
  let i = 0;
  while (i < stops.length - 2 && x > stops[i + 1][0]) i++;
  const [p0, c0] = stops[i];
  const [p1, c1] = stops[i + 1];
  const t = (x - p0) / (p1 - p0);
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * t),
    Math.round(c0[1] + (c1[1] - c0[1]) * t),
    Math.round(c0[2] + (c1[2] - c0[2]) * t),
  ];
}

function buildImage(N, p) {
  const off = document.createElement("canvas");
  off.width = N;
  off.height = N;
  const octx = off.getContext("2d");
  const img = octx.createImageData(N, N);
  const data = img.data;
  for (let k = 0; k < N; k++) {
    for (let n = 0; n < N; n++) {
      const v = Math.cos((2 * Math.PI * k * n) / N);
      const c = rampColor(p.ramp, v);
      const i = (k * N + n) * 4;
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
      data[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return off;
}

export function initDftMatrixDemo(root) {
  const canvas = root.querySelector("#dft-matrix-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const nBtns = [...root.querySelectorAll(".dft-matrix-n button[data-n]")];
  const resetBtn = root.querySelector(".dft-matrix-reset");
  const stSize = root.querySelector("[data-stat='size']");
  const stCount = root.querySelector("[data-stat='count']");
  const stRange = root.querySelector("[data-stat='range']");

  let N = DEFAULT_N;
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function updateStats() {
    if (stSize) stSize.textContent = `${N} × ${N}`;
    if (stCount) stCount.textContent = (N * N).toLocaleString("en-US");
    if (stRange) stRange.textContent = "[−1, +1]";
  }

  function updateAria() {
    canvas.setAttribute(
      "aria-label",
      `${N} 乘 ${N} 的 DFT 矩阵实部热图：第 k 行第 n 列的颜色表示 cos(2πkn/N)，取值从 −1 到 +1；第 0 行与第 0 列全为 +1，图形关于主对角线对称，第 k 行与第 N−k 行相同、第 n 列与第 N−n 列相同`,
    );
  }

  function setN(value) {
    const next = Number(value);
    if (!SIZES.includes(next)) return;
    N = next;
    for (const btn of nBtns) {
      const on = Number(btn.dataset.n) === N;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
    updateStats();
    updateAria();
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
    const compact = w < 500;
    const leftPad = compact ? 46 : 62;
    const rightPad = compact ? 18 : 22;
    const topPad = compact ? 46 : 50;
    const bottomPad = compact ? 34 : 38;
    const side = Math.max(80, Math.min(w - leftPad - rightPad, h - topPad - bottomPad));
    const sx = leftPad + (w - leftPad - rightPad - side) / 2;
    const sy = topPad + (h - topPad - bottomPad - side) / 2;
    geom = { w, h, compact, side, sx, sy };
    draw();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h, compact, side, sx, sy } = geom;
    ctx.clearRect(0, 0, w, h);

    // 标题
    ctx.fillStyle = p.title;
    ctx.font = `600 ${compact ? 10.5 : 12.5}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Re(F) = cos(2πkn/N)", sx + side / 2, compact ? 14 : 17);

    // 矩阵实部热图：按矩阵元素逐像素生成，关闭插值保持像素边界清晰
    const off = buildImage(N, p);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, sx, sy, side, side);
    ctx.imageSmoothingEnabled = true;

    // 边框
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(sx + 0.5, sy + 0.5, side - 1, side - 1);

    // 坐标轴刻度：行 k（向下增大）、列 n（向右增大）
    ctx.fillStyle = p.text;
    const tickSize = compact ? 8.5 : 10;
    ctx.font = `${tickSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("k=0", sx - 7, sy + 1);
    ctx.fillText(`k=${N - 1}`, sx - 7, sy + side - 1);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("n=0", sx, sy + side + 6);
    ctx.textAlign = "right";
    ctx.fillText(`n=${N - 1}`, sx + side + 1, sy + side + 6);

    // 行列方向提示
    ctx.font = `${compact ? 8.5 : 10}px -apple-system, "PingFang SC", sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText("k ↓", sx, sy - (compact ? 11 : 13));
    ctx.textAlign = "right";
    ctx.fillText("n →", sx + side, sy - (compact ? 11 : 13));
  }

  for (const btn of nBtns) {
    btn.addEventListener("click", () => setN(btn.dataset.n));
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => setN(DEFAULT_N));
  }

  updateStats();
  updateAria();
  window.addEventListener("theme-change", draw);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => draw());
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._dftMatrixDemo = {
    N: () => N,
    sizes: SIZES.slice(),
    set: setN,
    realAt: (k, n) => Math.cos((2 * Math.PI * k * n) / N),
  };
}
