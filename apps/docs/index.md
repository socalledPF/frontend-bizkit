---
layout: home

hero:
  name: hotshoe
  text: 一份 schema，三端渲染
  tagline: 面向企业后台与移动端的 Vue 3 业务组件库，业务逻辑只写一次，Element Plus、Naive UI、Vant 4 按需切换。
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/quick-start
    - theme: alt
      text: 架构总览
      link: /guide/architecture

features:
  - title: 逻辑写一次
    details: 协议、状态与流程放在与 UI 无关的 core / vue 层，三端完全共享。
  - title: 视图按 UI 库薄实现
    details: 叶子控件走注册表，外壳组件各 UI 库自己实现，不退化成几个库能力的最小公分母。
  - title: 一致性有测试兜底
    details: 同一套契约测试在每个适配器上执行，三端行为差异在 CI 中暴露。
---
