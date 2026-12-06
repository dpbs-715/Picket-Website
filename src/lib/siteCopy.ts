export const siteCopy = {
  en: {
    lang: 'en', heading: 'A Git workbench for Mac',
    lead: 'Select your files. C-Push splits, commits, and pushes your changes. Start local services and read their logs in the same window.',
    hardware: 'Apple silicon', download: 'Download for macOS', skip: 'Skip to content', home: 'Picket home',
    tools: 'Site controls', github: 'Picket on GitHub (opens in a new tab)',
    appearance: 'Appearance', theme: 'Theme', system: 'System', light: 'Light', dark: 'Dark', glass: 'Liquid Glass',
    preferSolid: 'Your accessibility settings require a solid background.', noGlass: 'This browser does not support glass. Using a solid background instead.',
    preview: 'Interactive demo · Sample data only', frame: 'Interactive Picket workbench with sample data',
    poster: 'Picket showing a Git branch, changed files, Local Keep, and the C-Push action',
  },
  zh: {
    lang: 'zh-CN', heading: 'Mac 上的 Git 工作台',
    lead: '勾选文件，交给 C-Push 拆分、提交并推送。开发服务的启停和日志，也在同一个窗口。',
    hardware: 'Apple 芯片', download: '下载 macOS 版', skip: '跳到正文', home: 'Picket 首页',
    tools: '网站工具', github: '在新标签页打开 Picket 的 GitHub 仓库',
    appearance: '外观', theme: '主题', system: '跟随系统', light: '浅色', dark: '深色', glass: '液态玻璃',
    preferSolid: '系统偏好要求实色，暂不使用玻璃。', noGlass: '此浏览器不支持玻璃，继续使用实色。',
    preview: '工作台试用 · 仅使用示例数据', frame: 'Picket 工作台交互预览（仅使用示例数据）',
    poster: 'Picket 工作台中的分支、文件变更、本地保留和 C-Push 操作',
  },
} as const;

export type SiteLocale = keyof typeof siteCopy;
