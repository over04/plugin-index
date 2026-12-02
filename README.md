# over04 插件索引

| 插件 | 平台 |
| --- | --- |
| [DSH 移动端优化](https://github.com/over04/dsh-mobile-enhancements) | DSH |
| [Mermaid Layout](https://github.com/over04/obsidian-mermaid-layout) | Obsidian |
| [Cloze](https://github.com/over04/obsidian-cloze-plugin) | Obsidian |
| [局部完形填空](https://github.com/over04/siyuan-cloze) | 思源笔记 |
| [Desmos Graphing](https://github.com/over04/siyuan-desmos-graphing) | 思源笔记 |
| [MathJax2Image](https://github.com/over04/astrbot_plugin_mathjax2image) | AstrBot |

## DSH 索引

在「插件 → 发现 → 管理索引源」添加：

```text
https://raw.githubusercontent.com/over04/plugin-index/main/dsh-index.json
```

## DSH 发布流程

```mermaid
flowchart TD
    A["推送到 dev"] --> B{"插件内容变化？"}
    B -->|"否：仅文档、测试等"| C["不发版"]
    B -->|"是"| D["预览版递增：0.1.1-dev.4 → 0.1.1-dev.5"]
    E["合入 main 的插件变更"] --> F["稳定版：0.1.1"]
    F -.-> G["下轮预览：0.1.2-dev.1"]
    D --> H["dist 记录版本与完整提交哈希"]
    F --> H
    G --> H
    H --> I["DSH 发现：全部稳定版 + 最近 3 个预览版"]
```

索引约每 10 分钟同步，DSH 按提交哈希安装。源码版本号保持不变。

其他平台的插件列在上面的目录，由各平台的安装方式管理。
