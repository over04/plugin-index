# 发布与索引

[返回开发规范](../plugin-development.md)

发布实现只有一份，在索引仓库的 [`publish/publish-dsh.ts`](../../publish/publish-dsh.ts)。插件仓库不复制脚本，只声明自己。

### 两个索引

| 文件 | 只含 | 给谁 |
| --- | --- | --- |
| [`dsh-index-dev.json`](../../dsh-index-dev.json) | `X.Y.Z-dev.N`，最近 10 个 | 开发自用 |
| [`dsh-index.json`](../../dsh-index.json) | `X.Y.Z-alpha.N`、`X.Y.Z-rc.N`、`X.Y.Z` | 对外 |

尚未发布过任何版本的插件，主索引保留它最新的 dev 构建，直到第一次发布。

### 版本号

`X.Y` 由人维护（插件 `package.json` 的版本），`Z` 和 `N` 由发布器写入：

```text
0.1.7-dev.1 → 0.1.7-dev.2 → 0.1.7-dev.3     推 dev，N 递增，Z 不动
        ↓ 发布（alpha / rc / stable 三选一）
0.1.7-alpha.1  /  0.1.7-rc.1  /  0.1.7       用同一个 Z，同一个产物
        ↓ 继续开发
0.1.8-dev.1 → 0.1.8-dev.2                    Z 自动加一
```

- 运行文件没变的推送不发布，也不递增版本。
- 一个 Z 只能出一次正式版；同一 Z 可以重切 `alpha.2`、`rc.2`。
- 改 `X.Y` 表示开新版本线，`Z` 从 0 重新计。

### 配置插件仓库

1. 工作流只保留调用：

   ```yaml
   jobs:
     dev:
       if: github.event_name == 'push'
       uses: over04/plugin-index/.github/workflows/publish.yml@main
       with: { channel: dev, runtime: 'lib/index.js,lib/client.js,cordis.patch.yml,package.json,package-lock.json' }
       secrets: inherit
     release:
       if: github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'
       uses: over04/plugin-index/.github/workflows/publish.yml@main
       with: { channel: ${{ inputs.channel }}, runtime: '…' }
       secrets: inherit
   ```

   `runtime` 是唯一需要每个仓库自己声明的参数：安装后真正加载的文件。

2. 在插件仓库的 Actions 密钥里设置 `DSH_INDEX_SYNC_TOKEN`，细粒度令牌只授权 `over04/plugin-index` 的 **Actions: Read and write**。
3. 工作流在发布前统一执行 `npm ci`、`npm run typecheck`、`npm run build`、`git diff --exit-code -- lib/`、`npm test`。

### 发布

1. 推 `dev`：自动出 `X.Y.Z-dev.N`，进 dev 索引。
2. 开发完成：`dev` 合并到 `main`。
3. 在 `main` 手动运行 **Publish DSH distribution**，选 `alpha` / `rc` / `stable`。工作流从 `main` 头构建，用当前 Z。
4. 发布后由插件工作流立即触发索引仓库的 [Sync DSH plugin index](../../.github/workflows/sync.yml)，约 10 分钟一次的定时任务补偿。

### 登记插件

在 [`sources.json`](../../sources.json) 数组里新增一项，包名与插件的 `package.json` 一致：

```json
{
  "name": "dsh-example",
  "repository": "over04/dsh-example",
  "title": { "en": "Example Plugin", "zh": "示例插件" },
  "description": { "en": "One-line feature summary.", "zh": "用一句话说明插件功能。" },
  "icon": "https://raw.githubusercontent.com/over04/dsh-example/main/docs/icon.svg"
}
```

### 发布检查

- [ ] `dev` 推送已产出 dev 版本，`dsh-index-dev.json` 可见。
- [ ] 发版前 `main` 已包含要发布的提交，版本号按当前 Z 递增。
- [ ] 类型检查、构建、`lib/` 无差异、测试全部通过（工作流自动执行）。
- [ ] 用实际提交哈希验证 Git 安装和核心功能。
- [ ] 主索引与 dev 索引在 DSH「发现」中都能刷新。
