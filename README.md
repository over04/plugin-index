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

DSH 移动端插件的 `dev` 每次推送插件代码自动发预览版；`main` 合入插件代码自动发稳定版，稳定版本补丁位每次加一。预览编号和稳定编号写入独立分发提交，不修改源码分支的版本字段，也不创建 GitHub Release。

此仓库的 Action 每 10 分钟同步各插件仓库的 `dsh-dist/v<版本>` 标签，也可手动运行。索引固定到完整提交。稳定版全部保留，最新稳定版走 `latest`；预览版仅列最近 3 个，领先于稳定版的最新预览走 `next`。更早的预览仍保留原仓库的 Git 标签；同一个 DSH profile 只安装其中一个版本，更新由使用者确认。

其他平台的插件列在上面的目录，由各平台的安装方式管理。
