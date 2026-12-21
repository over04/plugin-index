# 发布与索引

[开发规范](https://github.com/over04/dsh-plugin-tools/blob/main/docs/plugin-development.md) · [发布工作流](../../.github/workflows/publish.yml) · [发布器](https://github.com/over04/dsh-plugin-tools/blob/main/scripts/publish/publish-dsh.ts) · [版本调整](https://github.com/over04/dsh-plugin-tools/blob/main/scripts/publish/bump.ts)

| 操作 | 触发 | 结果 |
| --- | --- | --- |
| `dev-build.yml` | 推送 `dev` | `X.Y.Z-dev.N`，进入开发索引 |
| `release.yml` | 在 `main` 手动选 `alpha`、`rc` 或 `stable` | 生成对应通道的分发，`main` 同步至经过校验的源码提交 |
| `bump.yml` | 在 `main` 手动选版本位 | 更新 `dev` 的基线并构建一次 |

新插件从 `0.0.1-dev.1` 起。dev、alpha、rc 各自递增序号；发布复用当前 dev 的修订位，正式版发布后下一个 dev 推进修订位。重复发布同一提交沿用已有版本；`runtime` 文件不变时跳过 dev 构建。

`bump` 只能选择高于上次前进的版本位：修订位之后可选次版本或大版本，次版本之后只可选大版本，大版本之后先发正式版。

## 工作流输入

调用方由[工具内置模板](https://github.com/over04/dsh-plugin-tools/tree/main/templates/plugin/.github/workflows)生成。

- `runtime`：逗号分隔的实际安装文件，涵盖入口、附属资源和清单。
- `dev` 只构建、核对产物并发预览，不跑测试。`alpha`、`rc`、`stable` 发布前执行 `test`，默认 `npm test --if-present`。
- 项目在 `dshTest.targets` 声明平台，在 `dshTest.webVersions` 和 `dshTest.desktopVersions` 声明版本端点。发布时按平台与版本去重展开；没有 Web 专项时只跑 Linux 的 CLI 安装检查。见[兼容性测试](https://github.com/over04/dsh-plugin-tools/blob/main/docs/plugin-development/compatibility.md#发布校验)。
- 先在 [sources.json](../../sources.json) 登记插件包名和 GitHub 仓库。分发后工作流会核对两者；缺少登记时会报错，补齐后可重跑。
- `DSH_INDEX_SYNC_TOKEN`：触发索引同步，不负责登记插件。未配置时由索引定时同步。

## 索引保留

- [开发索引](../../dsh-index-dev.json)：每个插件最近 10 个 dev 构建。
- [发布索引](../../dsh-index.json)：每个插件全部正式版、最近 3 个 rc 和 3 个 alpha。首次发布前显示最新 dev 构建。

核对 `dist` 分发目录里的版本和安装 SHA，再刷新对应索引。登记新仓库见[自建索引](../self-host.md)。
