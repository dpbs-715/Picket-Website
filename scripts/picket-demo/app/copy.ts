export const demoCopy = {
  en: {
    title: 'Picket web demo', banner: 'Picket · Web demo (sample data only)', reset: 'Reset demo',
    logs: 'Simulated logs', close: 'Close', startFirst: 'Start the sample service first.',
    desktopOnly: 'This action requires the Picket desktop app.', plan: 'Simulated commit plan', groups: 'Commit groups',
    summary: (files: number, groups: number) => `Selected files: ${files}. Commit groups: ${groups}. No Git commit or push was performed.`,
  },
  zh: {
    title: 'Picket 网页演示', banner: 'Picket · 网页演示（仅使用示例数据）', reset: '重置演示',
    logs: '模拟日志', close: '关闭', startFirst: '先启动示例服务。',
    desktopOnly: '此操作需要 Picket 桌面版。', plan: '模拟提交计划', groups: '提交分组',
    summary: (files: number, groups: number) => `${files} 个文件分成 ${groups} 组，未执行 Git 提交或推送。`,
  },
};

export type DemoLocale = keyof typeof demoCopy;
