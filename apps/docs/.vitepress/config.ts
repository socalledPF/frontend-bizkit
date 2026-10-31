import { defineConfig } from 'vitepress'

export default defineConfig({
  lang: 'zh-CN',
  title: 'hotshoe',
  description: '企业级 Vue 3 业务组件库：一份 schema，Element Plus / Naive UI / Vant 三端渲染。',
  cleanUrls: true,
  themeConfig: {
    nav: [
      { text: '指南', link: '/guide/quick-start' },
      { text: '架构', link: '/guide/architecture' },
      { text: '路线图', link: '/guide/roadmap' }
    ],
    sidebar: {
      '/guide/': [
        {
          text: '开始',
          items: [
            { text: '快速开始', link: '/guide/quick-start' },
            { text: 'Schema 与增删改查', link: '/guide/schema-crud' },
            { text: '一键页面', link: '/guide/crud-page' },
            { text: '图表', link: '/guide/charts' },
            { text: '可视化大屏', link: '/guide/screen' },
            { text: '脚手架与代码生成', link: '/guide/tooling' },
            { text: '宿主能力', link: '/guide/host-capabilities' },
            { text: '对接 RuoYi', link: '/guide/ruoyi' },
            { text: '架构总览', link: '/guide/architecture' },
            { text: '从 frontend-kit 迁移', link: '/guide/migration' },
            { text: '模拟项目验证', link: '/guide/validation' }
          ]
        },
        {
          text: '扩展',
          items: [
            { text: '适配器契约', link: '/guide/adapter-contract' },
            { text: '契约（当前 v4）', link: '/guide/contract' },
            { text: 'ADR-0001 分层与适配器', link: '/guide/adr-0001-adapter-architecture' },
            { text: 'ADR-0002 移动端列表', link: '/guide/adr-0002-mobile-list' },
            { text: 'ADR-0003 上传字段', link: '/guide/adr-0003-upload-field' },
            { text: 'ADR-0004 按钮与页面级组件', link: '/guide/adr-0004-button-and-pages' },
            { text: 'ADR-0005 图表与大屏', link: '/guide/adr-0005-charts-and-screen' },
            { text: 'ADR-0006 字段与表格能力', link: '/guide/adr-0006-fields-and-table' },
            {
              text: 'ADR-0007 抽屉、独立页与状态开关',
              link: '/guide/adr-0007-drawer-page-and-status'
            },
            { text: 'ADR-0008 嵌套值与子表格', link: '/guide/adr-0008-sub-table' }
          ]
        },
        {
          text: '项目',
          items: [
            { text: '路线图', link: '/guide/roadmap' },
            { text: '发布', link: '/guide/publishing' }
          ]
        }
      ]
    },
    outline: { level: [2, 3], label: '本页目录' },
    socialLinks: []
  }
})
