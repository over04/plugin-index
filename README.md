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

索引收录了移动端优化的 `0.1.0` 基线。GitHub Action 每小时读取 `sources.json` 指定的分支，也可手动运行。DSH 插件在 `main` 提升正式版本号后同步到稳定通道；在重建的 `dev-rebuild` 提升预发布版本号（例如 `0.1.1-dev.1`）后同步到预览通道。初始稳定版使用 `dev-rebuild` 的固定提交；以后新的稳定版从 `main` 读取。

索引固定在首次写入该版本号的 Git 提交。同版本后续提交不移动版本指向。其他平台的插件留在目录中，由各平台的安装方式管理。
