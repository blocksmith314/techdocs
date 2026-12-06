# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 最高优先级：git 提交必须经用户 review 并确认

- 任何 `git commit` 之前，必须先向用户展示：`git status --short`、`git diff --stat`（必要时附关键 diff）、拟定的提交信息，然后**等待用户明确确认**。
- 未经确认不得 commit；不得使用 `--amend`、`--no-verify` 等方式绕过确认；不得在用户 review 之后继续改动文件再提交——若文件有变化，重新走一遍确认。
- 不得擅自 `git push`。推送到公开仓库属于对外发布，需要用户明确同意（若用户确认时一并包含 push，则按确认执行）。
- 用户确认后，提交信息末尾保留：`Co-Authored-By: Claude Code <noreply@anthropic.com>`。

## 项目定位与架构

TechDocs 是纯静态、零构建的交互式技术教程站：

- 部署：GitHub Pages，源为 `main` 分支的 `/docs` 目录（Deploy from a branch，无 Actions、无构建）。
- 线上：https://blocksmith314.github.io/techdocs/
- 站点层级：`docs/index.html`（教程总入口）→ `docs/fourier/index.html`（章节列表）→ `docs/fourier/chNN-*.html`（章节正文）。
- 共享资产在 `docs/assets/`：`site.css`（全部样式与主题变量）、`theme.js`（主题切换）、`pyrunner.js`（Pyodide 运行器）、`vector-demo.js` / `rotation-demo.js` / `orthogonality-demo.js`（演示模块）。
- 所有页面与资源使用**相对路径**（如 `../assets/site.css`），站点运行在 `/techdocs/` 子路径下，禁止以 `/` 开头的绝对路径。
- `demo/` 是早期原型，不进入站点，已被 `.gitignore` 排除；`docs/.nojekyll` 必须保留。

## 页面骨架约定

每章页面由这些部分组成：head 内的主题初始化内联脚本（防闪烁）、KaTeX CDN（0.16.11）与自动渲染配置、站点 header（品牌/导航/主题按钮）、面包屑、左侧 TOC、正文、页脚、末尾"下一章"卡片。

新增章节时必须同步四处：
1. `docs/fourier/index.html` 的章节卡片（改为可点击）
2. 上一章末尾的"下一章"卡片链接
3. `docs/index.html` 的教程描述
4. `README.md` 的状态与目录树

新增教程：在 `docs/` 下建独立目录（如 `docs/image-processing/`），复用 `../assets/`，并在首页加卡片。

## 技术栈与组件约定

- 只用原生 HTML/CSS/JS；不引入框架、构建工具或 npm 依赖。
- KaTeX 0.16.11、Pyodide 0.29.5 均通过 CDN 固定版本；升级版本前必须验证公式渲染与 Python 运行。
- Python 运行器：**只在用户点击"运行"后**加载 Pyodide + numpy，显示下载进度；示例代码控制在 30 行内、优先只用 numpy；错误要显示完整 traceback 与耗时。
- 演示模块约定：导出 `initX(root)`；通过 `root` 内 `data-ctrl` / `data-out` / `data-stat` 绑定控件与读数；复用 `.demo-card`、`.demo-head`、`.demo-controls`、`.demo-stats`、`.seg`、`.ctrl-row` 样式。
- Canvas：必须做 DPR 缩放、`ResizeObserver` 自适应、Pointer Events 触屏支持；尊重 `prefers-reduced-motion`。
- 主题：默认浅色；由 `<html data-theme>` 驱动的 CSS 变量实现。修改默认主题需同步三处：各页 head 内联脚本、`theme.js` 的 `getTheme()`、`vector-demo.js` 的 `currentPalette()`。
- Canvas 颜色必须来自模块内 dark/light 两套 PALETTES，禁止硬编码单一配色；监听 `theme-change` 事件重绘。

## 内容质量规则（长期维护）

- 每章结构：导读 + 3 条本章要点、公式推导、至少一个可操作演示、可运行 Python 实验、3 道折叠练习（带答案）、下一章导航。
- 公式与数值结论必须可验证：积分、系数等能数值验证的，要在 Python 实验中覆盖并显示结果。
- 演示必须有明确教学目标，并配"试一试"引导（如"把 n 拖到与 m 相同"）；不做纯装饰动画。
- 无障碍：Canvas 加 `role="img"` 与 `aria-label`；拖拽类演示提供键盘替代（方向键微调）；保证对比度可读。
- 中文为主；术语首次出现给出英文/符号定义。改编源笔记本时修正其数学错误（例如 `sinθ` 的欧拉展开漏 `i`），不照搬。
- 居中的块级公式（`$$...$$`）末尾不加英文句点；句号只放在公式外的正文里。
- 正文数值与代码输出必须一致，示例代码要能直接运行。

## 验证流程（每次改动后、提交前）

1. ESM 语法检查：
   ```bash
   node --experimental-vm-modules -e "const fs=require('fs'),vm=require('vm');for(const f of ['docs/assets/x.js'])new vm.SourceTextModule(fs.readFileSync(f,'utf8'),{identifier:f});console.log('OK')"
   ```
2. 本地预览：`python3 -m http.server 8765`，打开 `http://127.0.0.1:8765/docs/`。
3. 无头 Chrome 验证（本地工具在 `/tmp/claude-fft-doc/`，不提交）：检查 console 零报错、KaTeX 渲染数、Canvas 非透明像素、关键交互（滑块/键盘/拖拽/主题切换）、Python 输出是否正确。
4. 桌面 1440px 与移动 390px 两种宽度截图核对布局。
5. 向用户如实汇报验证结果；失败的项目不得省略或美化。

## 常用命令

| 用途 | 命令 |
|---|---|
| 本地预览 | `python3 -m http.server 8765` |
| ESM 语法检查 | 见上方 `node --experimental-vm-modules` |
| 页面验证/截图 | `node /tmp/claude-fft-doc/verify.mjs <port> <url> <png> [--interact] [--python]` |
| 主题验证 | `node /tmp/claude-fft-doc/theme-verify.mjs <port> <url> <dark.png> <light.png>` |
| Pages 状态 | `gh api repos/blocksmith314/techdocs/pages` 与 `.../pages/builds/latest` |
| 发布 | `git push`（仅在用户确认后） |

## 仓库卫生

- 不提交：`.claude/`、`demo/`、`node_modules/`、临时脚本与截图；保持 `.gitignore` 更新。
- 仓库名 `techdocs` 与 Pages URL 绑定，重命名或更换发布目录需要用户确认。
- 提交信息使用中文摘要；正文要点可选；结尾带 Co-Authored-By 行。
