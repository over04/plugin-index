# DSH 插件开发规范

从一个可安装的插件开始，在独立配置中验证功能，再通过 Git 提交哈希发布到 DSH 插件索引。

[最小插件](#1-创建最小插件) · [开发约定](#2-遵循开发约定) · [兼容性](#3-验证兼容性) · [发布与索引](#4-发布与接入索引)

## 1. 创建最小插件

在 `dsh-example/` 下创建三个文件。示例直接使用 JavaScript，安装时无需编译。

```text
dsh-example/
├── package.json
├── cordis.patch.yml
└── lib/
    └── index.js
```

**`package.json`：声明包名、入口、bundle 和支持的 DSH 版本。**

```json
{
  "name": "dsh-example",
  "version": "0.1.0",
  "type": "module",
  "main": "./lib/index.js",
  "exports": { ".": "./lib/index.js" },
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } },
  "engines": { "dsh": "0.2.2-rc.5 || 0.2.3-alpha.3" }
}
```

`engines.dsh` 是示例范围。正式提交时按实测结果填写，单独核对目标 RC 和 Alpha 是否满足 SemVer 范围。

**`cordis.patch.yml`：由 DSH 加载的插件 bundle 配置，属于插件仓库。**

```yaml
- insert:
    - id: dsh-example
      name: dsh-example
```

**`lib/index.js`：Cordis 插件入口。**

```js
export const name = 'dsh-example'

export function apply() {
  console.log('[dsh-example] loaded')
}
```

在 `dsh-example/` 的父目录运行下列命令。使用独立的 `plugin-dev` profile，确认配置输出中出现该 bundle，启动日志中出现 `[dsh-example] loaded`。

```sh
dsh plugin --profile plugin-dev add ./dsh-example
dsh --profile plugin-dev --dump-config
dsh --profile plugin-dev
```

参阅 [DSH 官方：打包和安装插件](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md)。

## 2. 遵循开发约定

| 范围 | 约定 |
| --- | --- |
| 宿主接入 | 使用 DSH bundle 和 Cordis 公开的服务、事件与生命周期接口。插件修改均在自身仓库交付，DSH 源码与已安装文件保持原样。 |
| 生命周期 | 启用时注册所需资源；卸载时清理监听器、计时器、样式和界面节点。 |
| Web 扩展 | 有 Web 入口时，在清单中声明 `dsh.client.platform: "web"` 并导出 `./client`。优先复用原生行为和样式；扩展点不可用时保留原界面。 |
| Git 安装 | 分发提交包含可直接加载的入口文件。使用 TypeScript 时，在 CI 中构建，再从实际分发哈希安装验证。 |
| 文档 | README 写功能介绍和 Git 安装步骤。开发文档放在 `docs/dev/`，兼容性报告单独放在 `docs/dev/compatibility.md`。 |
| 图标 | SVG 存在插件仓库的 `docs/icon.svg`，索引引用其 HTTPS 原始链接。检查浅色和深色背景下的显示效果。 |

接口资料：[插件与生命周期](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/framework/index.zh.md) · [事件](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/framework/events.zh.md) · [Web 插件清单实例](https://github.com/over04/dsh-general-enhancements/blob/dev/package.json)。

## 3. 验证兼容性

从 DSH 0.2 起逐一登记各发布版本，包括 RC 和 Alpha。覆盖按哈希安装、加载、核心功能、原生行为回归和卸载。报告写明插件版本与哈希、测试日期、系统和客户端。Web 与 Desktop 分开，浏览器模拟与真机分开。

| DSH 版本 | 客户端 / 环境 | 安装与加载 | 功能回归 | 状态 / 证据 |
| --- | --- | --- | --- | --- |
| 具体版本 | Web / 桌面浏览器及版本 | 待测 | 待测 | 未测试 |
| 具体版本 | Web / iPhone WebKit 模拟 | 待测 | 待测 | 未测试 |
| 具体版本 | Web / iPhone Safari 真机 | 待测 | 待测 | 未测试 |

在同一份报告中另建插件兼容性表，记录同时启用时的交互和回归结果。

| 同时启用的插件 | 插件版本 | DSH 版本 / 环境 | 验证场景 | 状态 / 证据 |
| --- | --- | --- | --- | --- |
| 插件名称 | 具体版本 | 具体版本与环境 | 操作及预期结果 | 未测试 |

状态统一为「通过」「失败」「受阻」「未测试」。宿主在加载前启动失败时记为受阻，记录阻塞点；通过项附测试命令、运行记录或其他可核对的证据。

## 4. 发布与接入索引

### 配置插件仓库

1. 使用 `over04` 下独立的公开仓库。参照现有的[发布脚本](https://github.com/over04/dsh-general-enhancements/blob/dev/scripts/publish-dsh.mjs)和[发布工作流](https://github.com/over04/dsh-general-enhancements/blob/dev/.github/workflows/publish-dsh.yml)，设置 `START_DEV`（位于 `dev` 的首父历史上）、初始版本及参与发版判断的运行文件。采用该发布脚本时，需提交与 `package.json` 一致的 `package-lock.json`。首个待发布的功能提交位于发布起点之后。
2. 推送运行文件改动到 `dev` 自动发布预览版。仅改文档或测试时不递增版本。版本由工作流写入分发提交，源码分支的版本基线保持不变。
3. 合并 `main` 只更新源码。获得所有者明确批准后，在 `main` 手动运行 **Publish DSH distribution**，开启 `publish_stable`。例如：`0.1.1-dev.1` → `0.1.1-dev.2` → `0.1.1` 稳定版 → 下一轮 `0.1.2-dev.1`。
4. 在 `dist` 分支的 `dsh-distributions.json` 核对版本和完整哈希。分发提交中的 `package.json` 必须与清单版本一致。DSH 按提交哈希安装，无须创建 Git 标签或 GitHub Release。

### 登记并验证即时同步

1. 在索引的 [sources.json](../sources.json) 数组中新增一项。包名与插件的 `package.json` 保持一致，图标指向项目文件：

   ```json
   {
     "name": "dsh-example",
     "repository": "over04/dsh-example",
     "title": { "en": "Example Plugin", "zh": "示例插件" },
     "description": { "en": "One-line feature summary.", "zh": "用一句话说明插件功能。" },
     "icon": "https://raw.githubusercontent.com/over04/dsh-example/main/docs/icon.svg"
   }
   ```
2. 在**插件仓库**的 Actions 仓库密钥中设置 `DSH_INDEX_SYNC_TOKEN`。使用细粒度令牌，仓库范围只选 **`over04/plugin-index`**，仓库权限设为 **Actions: Read and write**。文档、提交和日志只引用密钥名称。
3. 发布后由插件工作流立即触发索引仓库的 [Sync DSH plugin index](../.github/workflows/sync.yml)。约 10 分钟一次的定时任务用于补偿即时触发失败。检查生成的 [dsh-index.json](../dsh-index.json)，在 DSH「发现」刷新并核对版本。索引保留全部稳定版和最近三个预览版。

### 发布检查

- [ ] 已用实际分发哈希验证 Git 安装和核心功能。
- [ ] README、兼容性报告及插件兼容性表均已更新。
- [ ] 图标来自插件仓库，索引链接可公开访问。
- [ ] 首次发布进入预览通道；稳定发布已有明确批准。
- [ ] 分发清单、即时同步及 DSH「发现」中的版本均已核对。

## 参考

- DSH：[插件开发入门](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/index.zh.md) · [插件市场与索引](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.md)
- 文档结构：[Vite 入门指南](https://vite.dev/guide/) · [VS Code 扩展入门](https://code.visualstudio.com/api/get-started/your-first-extension)
