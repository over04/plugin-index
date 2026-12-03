# DSH 插件开发规范

本页是开发入口。先读通用要求，再按当前任务打开对应专题。只修改文档时，直接查阅 README 维护规则，无需加载实现和发布细节。

## 通用要求

| 约束 | 要求 |
| :--- | :--- |
| 源码 | 严格 TypeScript，按 DSH 接入、宿主适配、功能模块分层；分发用构建产物 |
| 接口 | 只用 DSH 官方插件接口；改动在插件自身仓库交付，DSH 源码和已安装文件保持原样 |
| 验证 | 变更前明确涉及的插件、分支与验证场景；涉及界面时在桌面端与移动端分别验证，报告区分真实客户端与模拟环境 |
| 版本 | 运行代码改动进入 `dev` 预览；正式发布须获得明确批准；仅修改文档或测试时版本不变 |
| 文档 | README 面向使用者，开发文档在各插件 `docs/dev/`，兼容性报告单独维护 |

## 按任务查阅

| 当前任务 | 阅读范围 |
| :--- | :--- |
| 创建插件或首次本地安装 | [插件模板](https://github.com/over04/dsh-plugin-template) → [创建最小插件](plugin-development/quickstart.md) → [实现与接入](plugin-development/implementation.md) |
| 新增功能、修复交互或调整插件入口 | [实现与接入](plugin-development/implementation.md) → [兼容性测试](plugin-development/compatibility.md) |
| 补测 DSH 版本或第三方插件组合 | [兼容性测试](plugin-development/compatibility.md) |
| 更新功能介绍、Git 安装、徽章或截图 | [README 维护规则](readme-maintenance.md) |
| 发布预览、发布稳定版本或接入索引 | [发布与索引](plugin-development/publishing.md)，按发布检查表补查所需专题 |

单项任务只读对应页面；同时涉及多个环节时，按任务顺序加载专题。专题中的链接按需打开，不要求从头通读。

## 官方资料

[DSH 插件开发入门](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/index.zh.md) · [插件市场与索引](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.md)
