// 页面内 Python 运行器：Pyodide 按需加载（首次点击「运行」时才下载）。
// 用法：initPyRunner(root, defaultCode)

const PYODIDE_BASE = "https://cdn.jsdelivr.net/pyodide/v0.29.5/full";

export function initPyRunner(root, initialCode) {
  const codeEl = root.querySelector(".py-code");
  const runBtn = root.querySelector(".py-run");
  const statusEl = root.querySelector(".py-status");
  const outEl = root.querySelector(".py-out");
  if (!codeEl || !runBtn || !statusEl || !outEl) return;

  codeEl.value = initialCode || "";

  let pyodide = null;
  let loading = null;
  let stdout = "";
  let busy = false;

  function setStatus(text, kind) {
    statusEl.textContent = text;
    statusEl.dataset.kind = kind || "";
  }

  async function ensurePyodide() {
    if (pyodide) return pyodide;
    if (!loading) {
      loading = (async () => {
        setStatus("下载 Pyodide …（首次约 10 MB）");
        const mod = await import(`${PYODIDE_BASE}/pyodide.mjs`);
        const py = await mod.loadPyodide({ indexURL: `${PYODIDE_BASE}/` });
        py.setStdout({ batched: (s) => { stdout += s + "\n"; } });
        py.setStderr({ batched: (s) => { stdout += s + "\n"; } });

        setStatus("下载 numpy …（约 3 MB）");
        await py.loadPackage("numpy", {
          messageCallback: (msg) => setStatus(msg),
        });

        pyodide = py;
        setStatus("就绪", "ok");
        return py;
      })().catch((err) => {
        loading = null;
        setStatus("加载失败", "err");
        throw err;
      });
    }
    return loading;
  }

  async function run() {
    if (busy) return;
    busy = true;
    runBtn.disabled = true;
    stdout = "";
    outEl.textContent = "";

    try {
      const py = await ensurePyodide();
      setStatus("运行中…");
      const t0 = performance.now();
      await py.runPythonAsync(codeEl.value);
      const ms = Math.round(performance.now() - t0);
      outEl.textContent =
        (stdout.trim() || "（运行成功，无输出。试试 print(...)）") +
        `\n\n// 计算用时 ${ms} ms`;
      setStatus("就绪", "ok");
    } catch (err) {
      outEl.textContent =
        (stdout.trim() ? stdout + "\n" : "") + String(err);
      setStatus("运行出错", "err");
    } finally {
      busy = false;
      runBtn.disabled = false;
    }
  }

  runBtn.addEventListener("click", run);

  codeEl.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      run();
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const s = codeEl.selectionStart;
      codeEl.setRangeText("    ", s, codeEl.selectionEnd, "end");
    }
  });

  setStatus("点击运行后按需加载");
}
