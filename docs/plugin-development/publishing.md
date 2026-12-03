# 发布与索引

[返回开发规范](../plugin-development.md)

发布前确认目标仓库遵守预览与稳定通道约定。已有仓库先核对自己的工作流触发条件，再决定推送或合并。

### 配置插件仓库

1. 使用 `over04` 下独立的公开仓库。参照现有的[发布脚本](https://github.com/over04/dsh-general-enhancements/blob/dev/scripts/publish-dsh.mjs)和[发布工作流](https://github.com/over04/dsh-general-enhancements/blob/dev/.github/workflows/publish-dsh.yml)，设置 `START_DEV`（位于 `dev` 的首父历史上）、初始版本及参与发版判断的运行文件。采用该发布脚本时，需提交与 `package.json` 一致的 `package-lock.json`。首个待发布的功能提交位于发布起点之后。
2. 推送运行文件改动到 `dev` 自动发布预览版。仅改文档或测试时不递增版本。版本由工作流写入分发提交，源码分支的版本基线保持不变。
3. 合并 `main` 只更新源码。获得所有者明确批准后，在 `main` 手动运行 **Publish DSH distribution**，开启 `publish_stable`。例如：`0.1.1-dev.1` → `0.1.1-dev.2` → `0.1.1` 稳定版 → 下一轮 `0.1.2-dev.1`。
4. 在 `dist` 分支的 `dsh-distributions.json` 核对版本和完整哈希。分发提交中的 `package.json` 必须与清单版本一致。DSH 按提交哈希安装，无须创建 Git 标签或 GitHub Release。

### 登记并验证即时同步

1. 在索引的 [sources.json](../../sources.json) 数组中新增一项。包名与插件的 `package.json` 保持一致，图标指向项目文件：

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
3. 发布后由插件工作流立即触发索引仓库的 [Sync DSH plugin index](../../.github/workflows/sync.yml)。约 10 分钟一次的定时任务用于补偿即时触发失败。检查生成的 [dsh-index.json](../../dsh-index.json)，在 DSH「发现」刷新并核对版本。索引保留全部稳定版和最近三个预览版。

### 发布检查

- [ ] 严格类型检查、构建和回归已通过；分发哈希中含可直接加载的构建产物。
- [ ] 已用实际分发哈希验证 Git 安装和核心功能。
- [ ] [README 维护规则](../readme-maintenance.md)和[兼容性测试规范](compatibility.md)中的相关检查均已完成。
- [ ] 图标来自插件仓库，索引链接可公开访问。
- [ ] 首次发布进入预览通道；稳定发布已有明确批准。
- [ ] 分发清单、即时同步及 DSH「发现」中的版本均已核对。
