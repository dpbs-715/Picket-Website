# Picket 官网

Astro 静态首页。只展示 Picket 工作台和 macOS 下载入口。工作台图片来自最新的浏览器构建；GSAP 在首屏把三层界面合到一起，不拦截滚动。右上角可选跟随系统、浅色或深色，并独立开关网页端液态玻璃。开启减少动态效果时使用完整的静态画面；减少透明度或增强对比度时使用实色。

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

## 更新工作台图片和演示

使用已安装依赖的 Picket 检出（当前是 `0.4.0`、`9d2fc09`）：

```bash
PICKET_REPO=/path/to/Picket pnpm demo:sync
```

默认查找相邻的 `../Picket`。该命令用 Picket 的真实 React 工作台加独立的浏览器演示入口构建，并截取对应浅／深、实色／玻璃的预览。它不更改 Picket 检出。`public/picket-demo/build-info.json` 记录来源版本、提交及图片清单。更新时同步整个生成目录，不单独修改产物。

`/picket-demo/index.html` 保留独立演示，首页不嵌入、不主动加载。演示中的 Git 提交和服务日志只使用示例数据，不操作本机、不连接模型。样式使用 Taste Skill 的布局与动效基础，许可见 `public/assets/LICENSE.md`。
