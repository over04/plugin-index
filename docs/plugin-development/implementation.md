# 实现与接入

[返回开发规范](../plugin-development.md)

## TypeScript 与类型边界

- 插件源码只用 TypeScript 文件，启用 `strict: true`，由 `npm run typecheck` 验证。分发用的 JavaScript 由构建生成，不作手写源码维护。
- 优先复用 DSH 公开类型。当宿主事件、设置、DOM 或第三方插件返回的数据没有可靠类型时，从 `unknown` 开始校验并收窄。功能模块消费具名类型，不直接依赖未经校验的负载。
- 以类型和校验表达数据形状。禁止用 `@ts-nocheck`、隐式或泛化的 `any`、无根据的断言替代类型设计。
- 入口只负责注册、装配及生命周期管理。插件适配层负责理解宿主契约，功能模块各自负责其行为。公用类型和工具应有明确用途，跨模块共享时再提取。

## 目录分层

按项目规模取用目录，不创建空目录或只转发一层的无意义模块。一个功能独立维护；文件扩展出的新子功能优先归到其职责目录。

```text
src/
├── host/          # 宿主入口与服务注册
├── web/           # Web 入口与宿主 API / DOM 适配
├── features/      # 按功能分目录
└── shared/        # 跨入口或跨功能的通用契约
tests/            # 单元、集成和实浏览器回归
scripts/          # 构建、校验与发布工具
docs/dev/         # 开发说明和兼容性报告
lib/              # 构建产物；目录名以现有分发契约为准
```

模板仓库用的是扁平入口，`src/index.ts` 对应宿主入口，`src/client/index.ts` 对应 Web 入口。插件长大后按上表分层，入口文件留在原路径，其余代码移入对应目录。

| 模板路径 | 分层位置 | 说明 |
| --- | --- | --- |
| `src/index.ts` | 宿主入口 | 只做注册、装配和生命周期管理 |
| `src/client/index.ts` | Web 入口 | 浏览器侧注册，界面逻辑移入 `src/web/` 与 `src/features/` |

迁移现有插件时先固定入口路径、配置、产品行为和测试基线，分功能迁移并验证。构建结果仍要符合 DSH 加载方式；Web 插件需验证加载器可读取入口和附属资源。

## 宿主接入约定

| 范围 | 约定 |
| --- | --- |
| 宿主接入 | 使用 DSH bundle 和 Cordis 公开的服务、事件与生命周期接口。插件修改均在自身仓库交付，DSH 源码与已安装文件保持原样。 |
| 生命周期 | 启用时注册所需资源；卸载时清理监听器、计时器、样式和界面节点。 |
| Web 扩展 | 有界面时在清单中声明 `dsh.client.platform: "web"` 并导出 `./client`。这个字段只有 `web` 一个取值，Desktop、Web 与移动端共用同一个浏览器入口，不另设 desktop 取值。优先复用原生行为和样式；扩展点不可用时保留原界面。 |
| Git 安装 | 先完成类型检查与构建，分发提交包含可直接加载的入口文件，再从实际分发哈希安装验证。 |
| 文档 | 面向用户的内容按 [README 维护规则](../readme-maintenance.md) 编写。开发文档放在 `docs/dev/`，兼容性报告单独维护。 |
| 图标 | SVG 存在插件仓库的 `docs/icon.svg`，索引引用其 HTTPS 原始链接。检查浅色和深色背景下的显示效果。 |

接口资料：[插件与生命周期](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/framework/index.zh.md) · [事件](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/framework/events.zh.md) · [Web 插件清单实例](https://github.com/over04/dsh-general-enhancements/blob/dev/package.json)。

准备验证时，查看 [兼容性测试](compatibility.md)。