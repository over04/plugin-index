# DSH 插件索引

- [DSH 移动端优化](https://github.com/over04/dsh-mobile-enhancements)
- 索引地址（DSH「插件 → 发现 → 管理索引源」）：

```text
https://raw.githubusercontent.com/over04/plugin-index/main/dsh-index.json
```

## 发布流程

```mermaid
flowchart TD
    A["提交到 dev"] --> B{"插件内容有改动？"}
    B -->|"只改文档或测试"| C["不发版"]
    B -->|"有"| D["预览版：0.1.1-dev.1 → 0.1.1-dev.2"]
    E["插件变更合入 main"] --> F["稳定版：0.1.1"]
    F -.->|"下一轮"| G["预览版：0.1.2-dev.1"]
    D --> H["按提交哈希发布"]
    F --> H
    G --> H
    H -->|"自动触发索引同步"| I["DSH 发现：全部稳定版 + 最近 3 个预览版"]
```

## 接入新插件

1. **先发布一版。** 新插件用 `over04` 名下的公开仓库。参考现有的[发布脚本](https://github.com/over04/dsh-mobile-enhancements/blob/dev/scripts/publish-dsh.mjs)和 [Actions 工作流](https://github.com/over04/dsh-mobile-enhancements/blob/dev/.github/workflows/publish-dsh.yml)，把脚本里的 `START_DEV` 换成新仓库 `dev` 上的发布起点，并按需调整版本基线。确认首个待发布的代码提交在起点之后。发布后检查 `dist/dsh-distributions.json` 已记录版本和完整提交哈希；该提交里的 `package.json` 要有匹配的包名和版本，以及 `dsh.bundle`、`engines.dsh`。
2. **登记到索引。** 在 [`sources.json`](sources.json) 数组里新增一项，提交到这个仓库的 `main`。可选填 `icon`。索引 Action 会自动生成 `dsh-index.json`，成功后在 DSH「发现」刷新即可。

```json
{
  "name": "dsh-example",
  "repository": "over04/dsh-example",
  "title": { "en": "Example", "zh": "示例插件" },
  "description": { "en": "A short introduction.", "zh": "一句话介绍功能。" }
}
```

3. **接上自动更新。** 在**新插件仓库**的 Actions Repository secrets 中添加 `DSH_INDEX_SYNC_TOKEN`，令牌只授权 `over04/plugin-index` 的 **Actions: Read and write**。之后发版会立即触发同步，定时同步照常兜底。可手动运行一次 **Publish DSH distribution**，确认索引仓库的 **Sync DSH plugin index** 随即启动。
