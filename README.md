# DSH 插件索引

- [DSH 移动端优化](https://github.com/over04/dsh-mobile-enhancements)
- [DSH 沙箱权限请求兼容](https://github.com/over04/dsh-sandbox-escalation-fix)
- [DSH 通用增强](https://github.com/over04/dsh-general-enhancements)
- 索引地址（DSH「插件 → 发现 → 管理索引源」）：

```text
https://raw.githubusercontent.com/over04/plugin-index/main/dsh-index.json
```

## 发布流程

```mermaid
flowchart TD
    A["提交到 dev"] --> B{"插件内容有改动？"}
    B -->|"只改文档或测试"| C["不发版"]
    B -->|"有"| D["预览版：x.y.z-dev.1 → x.y.z-dev.2"]
    E["合入 main"] --> J{"已明确批准发布稳定版？"}
    J -->|"是"| F["稳定版"]
    J -->|"否"| C
    F -.->|"下一轮"| G["下一补丁版本的 dev.1"]
    D --> H["按提交哈希发布"]
    F --> H
    G --> H
    H -->|"自动触发索引同步"| I["DSH 发现：全部稳定版 + 最近 3 个预览版"]
```

## 接入新插件

1. **首次发布**：新插件只发 `dev` 预览。稳定版须经所有者明确批准；合入 `main` 不视为批准。新插件须使用 `over04` 名下的公开仓库。参考现有的[发布脚本](https://github.com/over04/dsh-general-enhancements/blob/dev/scripts/publish-dsh.mjs)和 [Actions 工作流](https://github.com/over04/dsh-general-enhancements/blob/dev/.github/workflows/publish-dsh.yml)，将 `START_DEV` 设置为新仓库 `dev` 分支上的发布起点，并按需调整版本基线。`publish_stable` 保持默认关闭。确认首个待发布的代码提交在起点之后。发布后检查 `dist/dsh-distributions.json` 已记录版本和完整提交哈希；该提交里的 `package.json` 要有匹配的包名和版本，以及 `dsh.bundle`、`engines.dsh`。
2. **索引配置**：在 [`sources.json`](sources.json) 数组里新增一项，提交到这个仓库的 `main`。`icon` 为可选字段。索引工作流会生成 `dsh-index.json`。同步成功后，在 DSH「发现」中刷新索引。

```json
{
  "name": "dsh-example",
  "repository": "over04/dsh-example",
  "title": { "en": "Example", "zh": "示例插件" },
  "description": { "en": "A short introduction.", "zh": "一句话介绍功能。" }
}
```

3. **实时同步（必配）**：在每个新插件仓库的 Actions Repository secrets 中添加 `DSH_INDEX_SYNC_TOKEN`，令牌只授权 `over04/plugin-index` 的 **Actions: Read and write**。发布成功后立即触发索引同步；定时同步只用于补偿失败。手动运行 **Publish DSH distribution**，可验证索引仓库的 **Sync DSH plugin index** 是否被触发。
