# 技术文档 · TechDocs

**在线访问：<https://blocksmith314.github.io/techdocs/>**

可交互、可运行的技术教程合集。纯静态站点，无后端依赖。

## 教程

| 教程 | 状态 | 入口 |
|---|---|---|
| 傅里叶变换 · 交互式讲义 | 第一至七章已上线 | `docs/fourier/` |

## 后续规划

| 章节 | 主题 |
|---|---|
| 第 8 章 | 离散傅里叶变换（DFT） |
| 第 9 章 | 快速傅里叶变换（FFT） |
| 第 10 章 | 短时傅里叶变换（STFT） |
| 第 11 章 | 小波变换（Wavelet Transform） |

## 本地预览

```bash
python3 -m http.server 8765
```

打开 <http://127.0.0.1:8765/docs/>。

## 目录结构

```
docs/
├── index.html          # 教程总入口
├── assets/             # 共享主题与交互组件（site.css / theme.js / pyrunner.js / *-demo.js）
├── fourier/            # 教程 01：傅里叶变换
│   ├── index.html      # 章节目录
│   ├── ch01-vectors.html
│   ├── ch02-trig.html
│   ├── ch03-calculus.html
│   ├── ch04-series.html
│   ├── ch05-euler.html
│   ├── ch06-ctft.html
│   └── ch07-inverse.html
└── .nojekyll           # 让 GitHub Pages 按原样发布（不做 Jekyll 处理）
```

新增教程：在 `docs/` 下建独立目录（如 `docs/image-processing/`），复用 `../assets/`，并在首页加一张卡片。

## 部署到 GitHub Pages

1. GitHub → 仓库 Settings → Pages：
   - Source 选择 **Deploy from a branch**
   - Branch 选 `main`，目录选 **/docs**

2. 部署完成后访问：<https://blocksmith314.github.io/techdocs/>

> 站点内全部使用相对路径，因此仓库名或子路径变化不影响页面。
> 若以后改用 GitHub Actions 发布，再添加 workflow 即可；当前无需构建步骤。

## 主题

默认浅色（纸张风格），可切换深色；选择保存在浏览器 localStorage（键名 `techdocs-theme`）。
