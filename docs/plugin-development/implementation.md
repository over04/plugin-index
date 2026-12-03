# 实现与接入

[返回开发规范](../plugin-development.md)

| 范围 | 约定 |
| --- | --- |
| 宿主接入 | 使用 DSH bundle 和 Cordis 公开的服务、事件与生命周期接口。插件修改均在自身仓库交付，DSH 源码与已安装文件保持原样。 |
| 生命周期 | 启用时注册所需资源；卸载时清理监听器、计时器、样式和界面节点。 |
| Web 扩展 | 有 Web 入口时，在清单中声明 `dsh.client.platform: "web"` 并导出 `./client`。优先复用原生行为和样式；扩展点不可用时保留原界面。 |
| Git 安装 | 分发提交包含可直接加载的入口文件。使用 TypeScript 时，在 CI 中构建，再从实际分发哈希安装验证。 |
| 文档 | 面向用户的内容按 [README 维护规则](../readme-maintenance.md) 编写。开发文档放在 `docs/dev/`，兼容性报告单独维护。 |
| 图标 | SVG 存在插件仓库的 `docs/icon.svg`，索引引用其 HTTPS 原始链接。检查浅色和深色背景下的显示效果。 |

接口资料：[插件与生命周期](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/framework/index.zh.md) · [事件](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/framework/events.zh.md) · [Web 插件清单实例](https://github.com/over04/dsh-general-enhancements/blob/dev/package.json)。

准备验证时，查看 [兼容性测试](compatibility.md)。
