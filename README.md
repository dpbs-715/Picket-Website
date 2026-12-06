# Picket 官网

Astro 静态首页。`/` 默认英文，`/zh/` 为简体中文。右上角依次是外观、语言和 Picket GitHub 仓库。语言图标切换整个页面，工作台、模拟提交结果和日志对话框跟随页面语言。

首屏保留绿色刻线背景，只有 Picket 工作台像卡片一样掀起、落稳，随后可直接勾选文件、切换 Git / 运行视图。动效只播一次，不拦截滚动；开启「减少动态效果」时直接显示工作台。演示内的 DeepSeek 是示例模型，不连接模型服务、不执行真实 Git 命令，也不启动本机服务。

## 本地预览

```bash
pnpm install --frozen-lockfile
pnpm dev
```

```bash
pnpm check
pnpm ui:verify
pnpm preview
```

`ui:verify` 先构建 `dist/`，再用本机 Chrome 检查首屏、各屏宽、外观、动效以及独立演示。截图保存在 `.taste-skill/verification/`。Chrome 不在默认位置时可指定 `CHROME_PATH`。

## 更新首屏预览和独立演示

使用已安装依赖的 Picket 检出（当前是 `0.4.0`、`9d2fc09`）：

```bash
PICKET_REPO=/path/to/Picket pnpm demo:sync
```

默认查找相邻的 `../Picket`。该命令用 Picket 的真实 React 工作台加独立的浏览器演示入口构建，并截取两种语言对应的浅／深、实色／玻璃预览。它不更改 Picket 检出。`public/picket-demo/build-info.json` 记录来源版本、提交及图片清单。更新时同步整个生成目录，不单独修改产物。

首页从这份清单读取 `entry`，在卡片内加载同源的浏览器演示。演示未就绪、载入失败或禁用 JavaScript 时显示同语言的工作台截图，下载入口保持可用。独立入口仍可用 `/picket-demo/index.html`（英文）或 `?locale=zh`（中文）直接访问。

右上角可选择跟随系统、浅色或深色；切换主题不打断当前演示。切换液态玻璃会按新材质重新载入演示，减少透明度或增强对比度时使用实色。样式使用 Taste Skill 的布局与动效基础，许可见 `public/assets/LICENSE.md`。
