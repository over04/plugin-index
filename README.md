# DSH 插件索引

使用 **DSH → 插件 → 发现 → 管理索引源** 添加索引：

```text
https://raw.githubusercontent.com/over04/plugin-index/main/dsh-index.json
```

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
    D["dev · 运行时文件变更"] --> P["X.Y.Z-dev.N"]
    M["main · 手动选通道"] --> A["alpha"]
    M --> R["rc"]
    M --> S["X.Y.Z 正式版"]
    P --> DH["dsh-index-dev.json"]
    A --> MH["dsh-index.json"]
    R --> MH
    S --> MH
    DH --> I["DSH 发现"]
    MH --> I
```

| 文件 | 内容 | 保留 |
| :--- | :--- | :--- |
| [`dsh-index-dev.json`](dsh-index-dev.json) | 只有 dev 构建 | 最近 10 个 |
| [`dsh-index.json`](dsh-index.json) | alpha、rc、正式版 | 全部正式版 + 最近 3 个 rc + 最近 3 个 alpha |

| 组件 | 位置 |
| :--- | :--- |
| 发布实现（唯一一份） | [`publish/publish-dsh.ts`](publish/publish-dsh.ts) |
| 可复用工作流 | [`.github/workflows/publish.yml`](.github/workflows/publish.yml) |
| 索引生成 | [`scripts/sync.ts`](scripts/sync.ts) |
