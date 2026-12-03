# DSH 插件索引

在 **DSH → 插件 → 发现 → 管理索引源** 里填写地址。两个索引可以同时添加，各自独立。

| 索引 | 地址 | 内容 |
| :--- | :--- | :--- |
| 主索引 | `https://raw.githubusercontent.com/over04/plugin-index/main/dsh-index.json` | alpha、rc、正式版本 |
| 开发版 | `https://raw.githubusercontent.com/over04/plugin-index/main/dsh-index-dev.json` | 仅 dev 构建，最近 10 个 |

只添加主索引时看不到开发中的构建，只添加开发版时看不到发布版本。

## 插件

| 插件 | 功能 |
| --- | --- |
| [DSH 通用增强](https://github.com/over04/dsh-general-enhancements) | 对话编辑、工具卡片和会话操作 |
| [DSH 移动端增强](https://github.com/over04/dsh-mobile-enhancements) | 触屏文件菜单、终端输入与复制 |
| [DSH 沙箱权限请求兼容](https://github.com/over04/dsh-sandbox-escalation-fix) | 适配当前会话可用的权限申请方式 |
| [DSH 访问网关](https://github.com/over04/dsh-access-gateway) | 网页共享、设备配对与重启 |

## 开发与发布

从 **[插件开发规范](docs/plugin-development.md)** 开始，按任务查阅项目结构、兼容性测试、发布和索引接入。

更新插件文档时，查阅 [README 维护规则](docs/readme-maintenance.md)。

```mermaid
flowchart LR
    D["推送 dev"] --> P["X.Y.Z-dev.N"]
    M["手动 release<br/>选通道"] --> A["alpha、rc、正式版本"]
    M --> S["main 同步到该提交"]
    B["手动 bump<br/>选版本位"] --> V["新的基线版本"]
    P --> DH["dsh-index-dev.json"]
    A --> MH["dsh-index.json"]
    DH --> I["DSH 发现"]
    MH --> I
```

| 文件 | 内容 | 保留 |
| :--- | :--- | :--- |
| [`dsh-index-dev.json`](dsh-index-dev.json) | 只有 dev 构建 | 最近 10 个 |
| [`dsh-index.json`](dsh-index.json) | alpha、rc、正式版本 | 全部正式版本 + 最近 3 个 rc + 最近 3 个 alpha |

| 组件 | 位置 |
| :--- | :--- |
| 发布实现 | [`publish/publish-dsh.ts`](publish/publish-dsh.ts) |
| 可复用工作流 | [`.github/workflows/publish.yml`](.github/workflows/publish.yml) |
| 索引生成 | [`scripts/sync.ts`](scripts/sync.ts) |
