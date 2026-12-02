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
