# Picket Website

Picket 官网首版，使用 Astro、TypeScript 和 GSAP。当前首屏原型采用左右布局：左侧为标题、下载入口和核心能力说明，右侧为 Picket 独立打包后的 Web Demo。

## 本地开发

```bash
pnpm install --frozen-lockfile
pnpm dev
```

官网不直接依赖 Picket 源码、React 或桌面应用包。试玩来自 `public/picket-demo/` 中的静态构建产物，通过同源 iframe 嵌入。

## 首屏原型

- 左侧文字与右侧 Workbench 的响应式布局。
- GSAP 先构建包含头部和工作区的完整 Card 骨架，再补充窗口栏、分支栏、文件行、输入区和底部操作区，最后切换成真实 Web Demo。
- 支持跳过动效与 `prefers-reduced-motion`，静态 HTML 默认保留完整内容。
- 真实 Picket Web Demo 支持文件勾选、模拟 C-Push、Git／运行切换、服务启停和日志。
- 官网工具栏通过 `postMessage` 重置 iframe 内的演示状态。
- 所有 Git、提交、服务和日志均为浏览器示例，不访问本机环境。
- 窄屏下工作台使用内部横向滚动，不扩大官网页面宽度。

主要代码：

- `src/pages/index.astro`：首屏、工具栏与 iframe。
- `src/scripts/assembly.ts`：GSAP 组装时间轴与清理。
- `src/scripts/picketBlueprint.ts`：Picket 结构化组装蓝图。
- `src/scripts/demoEmbed.ts`：Web Demo 就绪与重置消息。
- `src/styles/home.css`：官网视觉与响应式布局。
- `public/picket-demo/`：从 Picket 仓库同步的生成产物，不参与官网源码类型检查。

## 更新 Web Demo

默认读取相邻的 `../Picket` 仓库，也可以通过 `PICKET_REPO` 指定路径：

```bash
pnpm demo:sync
# 或
PICKET_REPO=/path/to/Picket pnpm demo:sync
```

该命令在 Picket 仓库执行 `pnpm web-demo:build`，然后将 `dist-web-demo/` 同步到 `public/picket-demo/`。`build-info.json` 记录来源提交以及构建时工作区是否包含未提交修改。

## 检查与构建

```bash
pnpm check
pnpm build
pnpm preview
```

构建产物输出到 `dist/`。

## 原型限制

Picket Web Demo 当前约 1 MB（minified，gzip 约 308 KB），Picket 构建会保留大 chunk 警告。它作为独立 iframe 加载，不进入官网主 JS；后续仍应在 Picket 侧优化专用 Web Demo 的依赖和分包。

当前只验证首屏需求。后续滚动区块、完整响应式 Workbench，以及桌面专属按钮的网页行为尚未纳入本原型。
