// 交互演示：基 2 FFT 的完整蝶形过程（N = 4 或 8）
// 输入固定为 x[n] = n，一次性展示位反转输入、每一级蝶形与最终 X[k]。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.12)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "#e6edf7",
    pairs: ["#4cc9f0", "#ffb703", "#35d07f", "#c084fc"],
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    text: "#1f2937",
    pairs: ["#0e7490", "#b45309", "#15803d", "#7c3aed"],
  },
};

const DEFAULT_N = 8;

function bitReverse(i, bits) {
  let r = 0;
  for (let b = 0; b < bits; b++) {
    r = (r << 1) | ((i >> b) & 1);
  }
  return r;
}

// 计算位反转后以及每一级蝶形后的数组快照；复数用 [re, im] 表示。
function computeModel(N) {
  const bits = Math.log2(N);
  const natural = Array.from({ length: N }, (_, n) => [n, 0]);
  const bitrevOrder = Array.from({ length: N }, (_, i) => bitReverse(i, bits));
  const bitrevArray = bitrevOrder.map((n) => [natural[n][0], natural[n][1]]);
  const levels = [bitrevArray];

  for (let s = 1; s <= bits; s++) {
    const len = 1 << s;
    const half = len / 2;
    const prev = levels[s - 1];
    const next = prev.map((z) => [z[0], z[1]]);
    for (let start = 0; start < N; start += len) {
      for (let k = 0; k < half; k++) {
        const i = start + k;
        const j = i + half;
        const ang = (-2 * Math.PI * k) / len;
        const wr = Math.cos(ang);
        const wi = Math.sin(ang);
        const ar = prev[i][0];
        const ai = prev[i][1];
        const br = prev[j][0];
        const bi = prev[j][1];
        const tr = wr * br - wi * bi;
        const ti = wr * bi + wi * br;
        next[i] = [ar + tr, ai + ti];
        next[j] = [ar - tr, ai - ti];
      }
    }
    levels.push(next);
  }
  return { N, bits, natural, bitrevOrder, levels };
}

function fmtNumber(v) {
  const x = Math.abs(v) < 0.005 ? 0 : v;
  const r = Math.round(x * 100) / 100;
  return String(Object.is(r, -0) ? 0 : r);
}

function fmtComplex(z) {
  const re = Math.abs(z[0]) < 0.005 ? 0 : Math.round(z[0] * 100) / 100;
  const im = Math.abs(z[1]) < 0.005 ? 0 : Math.round(z[1] * 100) / 100;
  if (im === 0) return fmtNumber(re);
  const sign = im < 0 ? "−" : "+";
  return `${fmtNumber(re)}${sign}${fmtNumber(Math.abs(im))}j`;
}

export function initFftButterflyDemo(root) {
  const canvas = root.querySelector("#fft-butterfly-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const stN = root.querySelector("[data-stat='N']");
  const stLevels = root.querySelector("[data-stat='levels']");
  const stPer = root.querySelector("[data-stat='perstage']");
  const stTotal = root.querySelector("[data-stat='total']");
  const nBtns = [...root.querySelectorAll(".fft-n-toggle button[data-n]")];
  const resetBtn = root.querySelector(".fft-butterfly-reset");

  let geom = null;
  let currentN = DEFAULT_N;
  let model = computeModel(DEFAULT_N);

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  function updateStats() {
    if (stN) stN.textContent = String(currentN);
    if (stLevels) stLevels.textContent = String(model.bits);
    if (stPer) stPer.textContent = String(currentN / 2);
    if (stTotal) stTotal.textContent = String((currentN / 2) * model.bits);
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

  function drawCurve(x0, y0, x1, y1, cx, cy, color, alpha, width) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h } = geom;
    const N = model.N;
    const bits = model.bits;
    const cols = bits + 1;

    ctx.clearRect(0, 0, w, h);

    const left = 12;
    const right = w - 12;
    const plotW = right - left;
    const rowsTop = 76;
    const bottom = h - 22;
    const rowH = (bottom - rowsTop) / N;
    const gap = w < 520 ? 14 : 28;
    const cellW = (plotW - gap * (cols - 1)) / cols;
    const colX = (c) => left + c * (cellW + gap);
    const rowCenter = (r) => rowsTop + (r + 0.5) * rowH;
    const mobile = w < 520;

    // 每一级（s=1..bits）的蝶形配对和输出行配色
    const stageInfo = [null];
    for (let s = 1; s <= bits; s++) {
      const len = 1 << s;
      const half = len / 2;
      const list = [];
      const pairOfRow = new Array(N).fill(-1);
      let idx = 0;
      for (let start = 0; start < N; start += len) {
        for (let k = 0; k < half; k++) {
          const i = start + k;
          const j = i + half;
          const colorIndex = idx % p.pairs.length;
          list.push({ i, j, len, k, colorIndex });
          pairOfRow[i] = colorIndex;
          pairOfRow[j] = colorIndex;
          idx++;
        }
      }
      stageInfo.push({ list, pairOfRow });
    }

    // 标题
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`N = ${N} 基 2 FFT 全过程（x[n] = n）`, left, 14);

    // 列标题
    const headFont = mobile ? 8.5 : 10.5;
    const subFont = mobile ? 8 : 9.5;
    for (let c = 0; c < cols; c++) {
      const cx = colX(c) + cellW / 2;
      let head;
      let sub;
      if (c === 0) {
        head = "位反转输入";
        sub = "i ← n";
      } else if (c === bits) {
        head = `第 ${c} 级（X[k]）`;
        sub = `ℓ = ${1 << c}`;
      } else {
        head = `第 ${c} 级输出`;
        sub = `ℓ = ${1 << c}`;
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.font = `600 ${headFont}px ui-monospace, Menlo, monospace`;
      ctx.fillStyle = p.muted;
      ctx.fillText(head, cx, 36);
      ctx.font = `600 ${subFont}px ui-monospace, Menlo, monospace`;
      ctx.fillStyle = p.tick;
      ctx.fillText(sub, cx, 52);
    }

    // 数组与单元格
    const labelFont = mobile ? 8 : 9.5;
    const valueFont = mobile ? (cols >= 4 ? 9.5 : 11) : (cols >= 4 ? 12 : 13.5);
    for (let c = 0; c < cols; c++) {
      const x = colX(c);
      const arr = model.levels[c];
      const pairOfRow = c >= 1 ? stageInfo[c].pairOfRow : null;
      for (let r = 0; r < N; r++) {
        const y = rowsTop + r * rowH;
        const yc = rowCenter(r);
        const colorIndex = pairOfRow ? pairOfRow[r] : -1;
        ctx.save();
        if (colorIndex >= 0) {
          ctx.fillStyle = p.pairs[colorIndex];
          ctx.globalAlpha = 0.1;
          ctx.fillRect(x + 1, y + 2, cellW - 2, rowH - 4);
          ctx.globalAlpha = 0.5;
          ctx.strokeStyle = p.pairs[colorIndex];
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 1.5, y + 2.5, cellW - 3, rowH - 5);
        } else {
          ctx.fillStyle = p.grid;
          ctx.fillRect(x + 1, y + 2, cellW - 2, rowH - 4);
        }
        ctx.restore();

        const label = c === 0 ? `i=${r} ← x[${model.bitrevOrder[r]}]`
          : c === bits ? `k=${r}` : `i=${r}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.font = `600 ${labelFont}px ui-monospace, Menlo, monospace`;
        ctx.fillStyle = p.muted;
        ctx.fillText(label, x + 5, yc - 9);
        ctx.font = `600 ${valueFont}px ui-monospace, Menlo, monospace`;
        ctx.fillStyle = p.text;
        ctx.fillText(fmtComplex(arr[r]), x + 5, yc + 7);
      }
    }

    // 相邻两列之间的蝶形连接曲线
    const lineAlpha = mobile ? 0.75 : 0.68;
    const lineWidth = mobile ? 1 : 1.3;
    for (let c = 0; c < cols - 1; c++) {
      const s = c + 1;
      const info = stageInfo[s];
      const xL = colX(c) + cellW - 1;
      const xR = colX(c + 1) + 1;
      const xm = (xL + xR) / 2;
      for (const bt of info.list) {
        const y0 = rowCenter(bt.i);
        const y1 = rowCenter(bt.j);
        const ym = (y0 + y1) / 2;
        const color = p.pairs[bt.colorIndex];
        drawCurve(xL, y0, xm, ym, xL + (xm - xL) * 0.45, y0, color, lineAlpha, lineWidth);
        drawCurve(xL, y1, xm, ym, xL + (xm - xL) * 0.45, y1, color, lineAlpha, lineWidth);
        drawCurve(xm, ym, xR, y0, xm + (xR - xm) * 0.55, y0, color, lineAlpha, lineWidth);
        drawCurve(xm, ym, xR, y1, xm + (xR - xm) * 0.55, y1, color, lineAlpha, lineWidth);
      }
    }
  }

  function updateToggle() {
    for (const btn of nBtns) {
      const active = Number(btn.dataset.n) === currentN;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    }
  }

  function setN(N) {
    currentN = Number(N) === 4 ? 4 : 8;
    model = computeModel(currentN);
    updateToggle();
    updateStats();
    draw();
  }

  for (const btn of nBtns) {
    btn.addEventListener("click", () => setN(Number(btn.dataset.n)));
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", () => setN(DEFAULT_N));
  }
  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  updateToggle();
  updateStats();
  resize();

  root._fftButterflyDemo = {
    N: () => currentN,
    maxStage: () => model.bits,
    finalValues: () => model.levels[model.bits].map((z) => [z[0], z[1]]),
    bitrevOrder: () => model.bitrevOrder.slice(),
    setN: (N) => setN(N),
    set: (N) => setN(N),
  };
}
