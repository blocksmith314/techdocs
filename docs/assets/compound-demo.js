// 交互演示：复利次数增加时，年末本息逼近自然底数 e
// 横轴为复利次数 n 的对数刻度，纵轴为 100% 名义年利率下的年末本息。

const PALETTES = {
  dark: {
    axis: "rgba(139, 160, 192, 0.45)",
    grid: "rgba(139, 160, 192, 0.12)",
    text: "rgba(232, 244, 255, 0.9)",
    muted: "rgba(139, 160, 192, 0.9)",
    curve: "#4cc9f0",
    limit: "#ffb703",
    point: "#35d07f",
    dashed: "rgba(232, 244, 255, 0.30)",
    labelBg: "rgba(11, 16, 32, 0.86)",
    labelBorder: "rgba(139, 160, 192, 0.35)",
  },
  light: {
    axis: "rgba(31, 41, 55, 0.38)",
    grid: "rgba(31, 41, 55, 0.10)",
    text: "rgba(31, 41, 55, 0.9)",
    muted: "rgba(107, 114, 128, 0.95)",
    curve: "#0e7490",
    limit: "#b45309",
    point: "#15803d",
    dashed: "rgba(31, 41, 55, 0.28)",
    labelBg: "rgba(255, 253, 248, 0.92)",
    labelBorder: "rgba(31, 41, 55, 0.22)",
  },
};

export function initCompoundDemo(root) {
  const canvas = root.querySelector("#compound-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const nEl = root.querySelector("[data-ctrl='n']");
  const nOut = root.querySelector("[data-out='n']");
  const resetBtn = root.querySelector(".compound-reset");
  const stRate = root.querySelector("[data-stat='rate']");
  const stAmount = root.querySelector("[data-stat='amount']");
  const stGap = root.querySelector("[data-stat='gap']");
  const stN = root.querySelector("[data-stat='n']");

  const E = Math.E;
  const N_MAX = 365;
  const LOG_MAX = Math.log10(N_MAX);
  const Y_MIN = 1.95;
  const Y_MAX = 2.75;
  const DEFAULTS = { n: 12 };
  let geom = null;

  function palette() {
    return PALETTES[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
  }

  const value = (n) => Math.pow(1 + 1 / n, n);

  function updateStats() {
    const n = parseInt(nEl.value, 10);
    const amount = value(n);
    if (nOut) nOut.textContent = String(n);
    if (stRate) stRate.textContent = `${(100 / n).toFixed(2)}%`;
    if (stAmount) stAmount.textContent = amount.toFixed(4);
    if (stGap) stGap.textContent = (E - amount).toFixed(4);
    if (stN) stN.textContent = String(n);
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
    const left = 46;
    const right = w - 16;
    const top = 20;
    const bottom = h - 36;
    geom = { w, h, left, right, top, bottom, plotW: right - left, plotH: bottom - top };
    draw();
  }

  function xFor(n) {
    return geom.left + (Math.log10(n) / LOG_MAX) * geom.plotW;
  }
  function yFor(v) {
    return geom.top + ((Y_MAX - v) / (Y_MAX - Y_MIN)) * geom.plotH;
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function draw() {
    if (!geom) return;
    const p = palette();
    const { w, h, left, right, top, bottom } = geom;
    ctx.clearRect(0, 0, w, h);

    // 网格与纵轴刻度
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const val of [2.0, 2.2, 2.4, 2.6]) {
      const y = yFor(val);
      ctx.strokeStyle = p.grid;
      ctx.lineWidth = 1;
      line(left, y, right, y);
      ctx.fillStyle = p.muted;
      ctx.fillText(val.toFixed(1), left - 7, y);
    }

    // e 渐近线
    const yE = yFor(E);
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = p.limit;
    ctx.lineWidth = 1.6;
    line(left, yE, right, yE);
    ctx.restore();
    ctx.fillStyle = p.limit;
    ctx.textAlign = "right";
    ctx.fillText("e ≈ 2.71828", right, yE - 10);

    // 坐标轴
    ctx.strokeStyle = p.axis;
    ctx.lineWidth = 1.2;
    line(left, bottom, right, bottom);
    line(left, top, left, bottom);

    // 曲线
    ctx.strokeStyle = p.curve;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let n = 1; n <= N_MAX; n++) {
      const x = xFor(n);
      const y = yFor(value(n));
      if (n === 1) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 当前点
    const n = parseInt(nEl.value, 10);
    const px = xFor(n);
    const py = yFor(value(n));
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = p.dashed;
    ctx.lineWidth = 1;
    line(px, py, px, bottom);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fillStyle = p.point;
    ctx.fill();

    // 横轴刻度
    ctx.fillStyle = p.muted;
    ctx.font = "600 9px ui-monospace, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const tick of [1, 2, 4, 12, 52, 365]) {
      ctx.fillText(String(tick), xFor(tick), bottom + 7);
    }
    ctx.fillStyle = p.text;
    ctx.font = "600 10px ui-monospace, Menlo, monospace";
    ctx.textAlign = "right";
    ctx.fillText("复利次数 n（对数刻度）", right, bottom + 22);
    ctx.textAlign = "left";
    ctx.fillStyle = p.muted;
    ctx.fillText("年末本息", left, 12);
  }

  nEl.addEventListener("input", () => {
    updateStats();
    draw();
  });
  updateStats();

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      nEl.value = String(DEFAULTS.n);
      updateStats();
      draw();
    });
  }

  window.addEventListener("theme-change", draw);
  new ResizeObserver(resize).observe(canvas);
  resize();

  root._compoundDemo = {
    n: () => parseInt(nEl.value, 10),
    value: () => value(parseInt(nEl.value, 10)),
    reset: () => {
      nEl.value = String(DEFAULTS.n);
      updateStats();
      draw();
    },
  };
}
