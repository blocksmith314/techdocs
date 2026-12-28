// 交互演示：基 2 FFT 的完整蝶形信号流图（N = 4 或 8）
// 输入固定为 x[n] = n，按经典蝶形流图从左到右展示位反转输入、每一级蝶形与最终 X[k]。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.55)",
    grid: "rgba(139, 160, 192, 0.14)",
    tick: "rgba(139, 160, 192, 0.75)",
    muted: "rgba(139, 160, 192, 0.9)",
    text: "#e6edf7",
    node: "#35d07f",
    boxFill: "#123245",
    boxStroke: "#4cc9f0",
    boxText: "#bfefff",
    scrambleFill: "#e6b422",
    scrambleStroke: "#ffe08a",
    scrambleText: "#231a00",
    pairs: ["#4cc9f0", "#ffb703", "#35d07f", "#c084fc"],
  },
  light: {
    axis: "rgba(31, 41, 55, 0.4)",
    grid: "rgba(31, 41, 55, 0.09)",
    tick: "rgba(107, 114, 128, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    text: "#1f2937",
    node: "#15803d",
    boxFill: "#e6f2f5",
    boxStroke: "#0e7490",
    boxText: "#0e7490",
    scrambleFill: "#f4c542",
    scrambleStroke: "#b45309",
    scrambleText: "#3b2a00",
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

  function drawSegment(x0, y0, x1, y1, color, alpha, width) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();
  }

  // 带箭头的有向线段；箭头终点距离 (x1, y1) 为 trim 像素，避免盖住节点
  function drawArrowSegment(x0, y0, x1, y1, color, alpha, width, trim, mobile) {
    drawSegment(x0, y0, x1, y1, color, alpha, width);
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const usable = len - trim;
    if (usable < 3) return;
    const ux = dx / len;
    const uy = dy / len;
    const tipX = x1 - ux * trim;
    const tipY = y1 - uy * trim;
    const headLen = Math.min(mobile ? 4.4 : 5.2, usable * 0.55);
    const headW = headLen * 0.52;
    const baseX = tipX - ux * headLen;
    const baseY = tipY - uy * headLen;
    const px = -uy;
    const py = ux;
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = Math.min(1, alpha + 0.2);
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(baseX + px * headW, baseY + py * headW);
    ctx.lineTo(baseX - px * headW, baseY - py * headW);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 旋转因子方块：在方块内部紧凑地绘制 W 与下标、上标
  function drawTwiddleBox(cx, cy, len, k, p, boxW, boxH, size) {
    const x = cx - boxW / 2;
    const y = cy - boxH / 2;
    ctx.save();
    ctx.fillStyle = p.boxFill;
    ctx.fillRect(x, y, boxW, boxH);
    ctx.strokeStyle = p.boxStroke;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(x + 0.5, y + 0.5, boxW - 1, boxH - 1);
    ctx.restore();

    const mainFont = `600 ${size}px ui-monospace, Menlo, monospace`;
    const smallSize = Math.max(6.5, size * 0.72);
    const smallFont = `600 ${smallSize}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = mainFont;
    const wW = ctx.measureText("W").width;
    ctx.font = smallFont;
    const stackW = Math.max(
      ctx.measureText(String(len)).width,
      ctx.measureText(String(k)).width
    );
    const gap = size * 0.06;
    const start = cx - (wW + gap + stackW) / 2;

    ctx.fillStyle = p.boxText;
    ctx.font = mainFont;
    ctx.fillText("W", start, cy);
    ctx.font = smallFont;
    ctx.fillText(String(len), start + wW + gap, cy + size * 0.3);
    ctx.fillText(String(k), start + wW + gap, cy - size * 0.34);
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h } = geom;
    const N = model.N;
    const bits = model.bits;
    const cols = bits + 1;
    const mobile = w < 520;

    ctx.clearRect(0, 0, w, h);

    const origX = mobile ? 13 : 28;
    const scrambleLeft = mobile ? 30 : 52;
    const scrambleW = mobile ? 24 : 36;
    const scrambleRight = scrambleLeft + scrambleW;
    const leftPad = scrambleRight + (mobile ? 12 : 16);
    const rightPad = mobile ? 34 : 44;
    const span = Math.min(w - leftPad - rightPad, 660);
    const xStart = leftPad;
    const colX = (c) => (cols <= 1 ? w / 2 : xStart + (c / (cols - 1)) * span);
    const rowsTop = 74;
    const bottom = h - 24;
    const rowH = (bottom - rowsTop) / N;
    const rowY = (r) => rowsTop + (r + 0.5) * rowH;

    // 标题
    ctx.font = "600 11px ui-monospace, Menlo, monospace";
    ctx.fillStyle = p.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(`N = ${N} 基 2 FFT 全过程（x[n] = n）`, 12, 14);

    // 列标题
    const headFont = mobile ? 8.5 : 10.5;
    const subFont = mobile ? 8 : 9.5;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = `600 ${headFont}px ui-monospace, Menlo, monospace`;
    ctx.fillStyle = p.muted;
    ctx.fillText("原序列", origX, 36);
    ctx.font = `600 ${subFont}px ui-monospace, Menlo, monospace`;
    ctx.fillStyle = p.tick;
    ctx.fillText("x[n]", origX, 51);
    for (let c = 0; c < cols; c++) {
      const cx = colX(c);
      let head;
      let sub = "";
      if (c === 0) {
        head = "位反转输入";
      } else if (c === bits) {
        head = `第 ${c} 级（X[k]）`;
        sub = `ℓ = ${1 << c}`;
      } else {
        head = `第 ${c} 级`;
        sub = `ℓ = ${1 << c}`;
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.font = `600 ${headFont}px ui-monospace, Menlo, monospace`;
      ctx.fillStyle = p.muted;
      ctx.fillText(head, cx, 36);
      if (sub) {
        ctx.font = `600 ${subFont}px ui-monospace, Menlo, monospace`;
        ctx.fillStyle = p.tick;
        ctx.fillText(sub, cx, 51);
      }
    }

    // 每一级的蝶形配对
    const stageInfo = [null];
    for (let s = 1; s <= bits; s++) {
      const len = 1 << s;
      const half = len / 2;
      const list = [];
      let idx = 0;
      for (let start = 0; start < N; start += len) {
        for (let k = 0; k < half; k++) {
          const i = start + k;
          const j = i + half;
          list.push({
            i,
            j,
            len,
            k,
            colorIndex: idx % p.pairs.length,
          });
          idx++;
        }
      }
      stageInfo.push({ list });
    }

    const lineWidth = mobile ? 1.05 : 1.25;
    const nodeR = mobile ? 3 : 3.4;
    const boxW = mobile ? 29 : 37;
    const boxH = mobile ? 18 : 21;
    const twiddleSize = mobile ? 9.5 : 11;
    const labelFont = mobile ? 8 : 9.5;
    const valueFont = mobile ? 9.2 : 11.5;
    const gapNode = mobile ? 5 : 6;
    const boxCenterOffset = nodeR + gapNode + boxW / 2;
    const splitGap = mobile ? 4 : 6;

    // 最左侧：原序列标签 → 位反转方块 → 位反转输入列
    const blockTop = rowY(0) - rowH * 0.34;
    const blockBottom = rowY(N - 1) + rowH * 0.34;
    for (let r = 0; r < N; r++) {
      const y = rowY(r);
      const label = `x[${r}]`;
      ctx.font = `600 ${labelFont}px ui-monospace, Menlo, monospace`;
      ctx.fillStyle = p.text;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, origX, y);
      const labelRight = origX + ctx.measureText(label).width / 2 + 2;
      drawArrowSegment(labelRight, y, scrambleLeft, y, p.muted, 0.65, lineWidth, 0.8, mobile);
      drawArrowSegment(scrambleRight, y, colX(0), y, p.muted, 0.65, lineWidth, nodeR + 1.5, mobile);
    }
    ctx.save();
    ctx.fillStyle = p.scrambleFill;
    ctx.fillRect(scrambleLeft, blockTop, scrambleW, blockBottom - blockTop);
    ctx.strokeStyle = p.scrambleStroke;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(scrambleLeft + 0.5, blockTop + 0.5, scrambleW - 1, blockBottom - blockTop - 1);
    ctx.fillStyle = p.scrambleText;
    ctx.font = `600 ${mobile ? 10 : 12}px ui-monospace, Menlo, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const blockMidY = (blockTop + blockBottom) / 2;
    const charStep = mobile ? 12 : 14;
    const chars = ["位", "反", "转"];
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], scrambleLeft + scrambleW / 2, blockMidY + (i - 1) * charStep);
    }
    ctx.restore();

    // 每一级的几何位置：W 方块靠近左侧输入，方块右侧设分叉点 xS
    const stageGeom = [null];
    for (let c = 1; c < cols; c++) {
      const xL = colX(c - 1);
      const xR = colX(c);
      const bx = xL + boxCenterOffset;
      const boxLeft = bx - boxW / 2;
      const boxRight = bx + boxW / 2;
      const xS = boxRight + splitGap;
      stageGeom.push({ xL, xR, bx, boxLeft, boxRight, xS });
    }

    // 绘制蝶形连线：左半区先进入 W 方块/分叉点，右半区从分叉点分成两路
    const trimAtNode = nodeR + 2.8;
    const trimAtSplit = nodeR + 2.8;
    for (let c = 1; c < cols; c++) {
      const info = stageInfo[c];
      const { xL, xR, boxLeft, boxRight, xS } = stageGeom[c];
      for (const bt of info.list) {
        const y0 = rowY(bt.i);
        const y1 = rowY(bt.j);
        const color = p.pairs[bt.colorIndex];
        // 左半区：上路输入到分叉点；下路输入经一条线进入 W 方块再到分叉点
        drawArrowSegment(xL, y0, xS, y0, color, 0.6, lineWidth, trimAtSplit, mobile);
        drawSegment(xL, y1, boxLeft, y1, color, 0.68, lineWidth);
        drawArrowSegment(boxRight, y1, xS, y1, color, 0.68, lineWidth, trimAtSplit, mobile);
        // 右半区：从分叉点分两路到上下输出
        drawArrowSegment(xS, y0, xR, y0, color, 0.6, lineWidth, trimAtNode, mobile);
        drawArrowSegment(xS, y0, xR, y1, color, 0.68, lineWidth, trimAtNode, mobile);
        drawArrowSegment(xS, y1, xR, y0, color, 0.68, lineWidth, trimAtNode, mobile);
        drawArrowSegment(xS, y1, xR, y1, color, 0.68, lineWidth, trimAtNode, mobile);
      }
    }

    // 旋转因子方块（不透明，线不穿过方块）与 −1 标记
    const minusFont = mobile ? 7.5 : 9;
    for (let c = 1; c < cols; c++) {
      const info = stageInfo[c];
      const { bx, xR } = stageGeom[c];
      for (const bt of info.list) {
        const y1 = rowY(bt.j);
        drawTwiddleBox(bx, y1, bt.len, bt.k, p, boxW, boxH, twiddleSize);

        // −1 标在下路输出节点的左下方，表明该输出支路取相减
        ctx.font = `600 ${minusFont}px ui-monospace, Menlo, monospace`;
        ctx.fillStyle = p.pairs[bt.colorIndex];
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText("−1", xR - (mobile ? 5 : 6), y1 + 6);
      }
    }

    // 节点：各级分叉点与各列节点，统一大小
    ctx.save();
    ctx.fillStyle = p.node;
    for (let c = 1; c < cols; c++) {
      const xS = stageGeom[c].xS;
      for (let r = 0; r < N; r++) {
        ctx.beginPath();
        ctx.arc(xS, rowY(r), nodeR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let c = 0; c < cols; c++) {
      const x = colX(c);
      for (let r = 0; r < N; r++) {
        ctx.beginPath();
        ctx.arc(x, rowY(r), nodeR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // 节点数值与首尾下标
    for (let c = 0; c < cols; c++) {
      const x = colX(c);
      const arr = model.levels[c];
      for (let r = 0; r < N; r++) {
        const y = rowY(r);
        if (c === 0) {
          ctx.font = `600 ${labelFont}px ui-monospace, Menlo, monospace`;
          ctx.fillStyle = p.muted;
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillText(`x[${model.bitrevOrder[r]}]`, x, y - 8);
        } else if (c === bits) {
          ctx.font = `600 ${labelFont}px ui-monospace, Menlo, monospace`;
          ctx.fillStyle = p.muted;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(`k=${r}`, x + nodeR + 4, y);
        }
        ctx.font = `600 ${valueFont}px ui-monospace, Menlo, monospace`;
        ctx.fillStyle = p.text;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(fmtComplex(arr[r]), x, y + 12);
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
