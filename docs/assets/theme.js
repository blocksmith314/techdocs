// 主题切换：深色（默认）/ 浅色纸张
// 通过 <html data-theme="..."> 驱动 CSS 变量，并通知 Canvas 演示重绘。

const STORAGE_KEY = "fft-notes-theme";

function getTheme() {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;

  const btn = document.getElementById("theme-toggle");
  if (btn) {
    btn.textContent = theme === "light" ? "☾ 深色" : "☀ 浅色";
    btn.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
    btn.title = theme === "light" ? "切换到深色主题" : "切换到浅色主题";
  }

  window.dispatchEvent(new CustomEvent("theme-change", { detail: { theme } }));
}

function initThemeToggle() {
  const btn = document.getElementById("theme-toggle");
  if (btn && !btn.dataset.bound) {
    btn.dataset.bound = "1";
    btn.addEventListener("click", () => {
      const next = getTheme() === "light" ? "dark" : "light";
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch (_) {}
      applyTheme(next);
    });
  }
  applyTheme(getTheme());
}

initThemeToggle();
