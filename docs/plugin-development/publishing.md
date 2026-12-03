# 发布与索引

[返回开发规范](../plugin-development.md)

发布实现只有一份，位于索引仓库的 [`publish/publish-dsh.ts`](../../publish/publish-dsh.ts)。插件仓库不复制脚本，仅声明发布通道与运行时文件。

```mermaid
flowchart LR
    A["推送 dev<br/>运行时文件发生变化"] --> B["dev 构建<br/>X.Y.Z-dev.N"]
    B --> C["dsh-index-dev.json<br/>仅含 dev 构建，保留最近 10 个"]
    D["在 main 手动运行<br/>选择 alpha、rc 或 stable"] --> E["预览版本与正式版本<br/>X.Y.Z-tag.N 与 X.Y.Z"]
    E --> F["dsh-index.json<br/>全部正式版本，加最近 3 个 alpha 和 3 个 rc"]
    C --> G["DSH 发现"]
    F --> G
```

## 版本号

| 位置 | 来源 | 规则 |
| :--- | :--- | :--- |
| `X.Y` | 人工维护 | 修改插件 `package.json` 的版本号即开启新版本线 |
| `Z` | 发布器写入 | 每条版本线自 0 开始，每完成一次发布递增 1 |
| `N` | 发布器写入 | 同一 Z 内，每次 dev 更新或预览版本重发递增 1 |

```mermaid
stateDiagram-v2
    direction LR
    a: 0.1.7-dev.1
    b: 0.1.7-dev.2
    c: 0.1.7-alpha.1
    d: 0.1.7-rc.1
    e: 0.1.7
    f: 0.1.8-dev.1
    a --> b: 再次推送 dev
    b --> c: 发布 alpha
    c --> d: 发布 rc
    d --> e: 发布正式版本
    e --> f: Z 递增 1
```

| 约束 | 行为 |
| :--- | :--- |
| 每个 Z 仅发布一次正式版本 | 发布 `0.1.7` 后不可再次发布 `0.1.7` |
| 同一 Z 可重发预览版本 | `0.1.7-alpha.1` 之后为 `-alpha.2`，再为 `-rc.1` |
| 允许跨级发布 | dev 构建可直接发布为正式版本 |
| 运行时文件未变化 | 不产生新版本，不占用版本号 |
| 缺少对应的 dev 构建 | 拒绝发布 |
| 修改 `X.Y` | Z 归 0，从 `X.Y.0-dev.1` 重新计数 |

## 两个索引

| 文件 | 内容 | 保留策略 | 用途 |
| :--- | :--- | :--- | :--- |
| [`dsh-index-dev.json`](../../dsh-index-dev.json) | 仅 dev 构建 | 最近 10 个 | 本机开发使用 |
| [`dsh-index.json`](../../dsh-index.json) | alpha、rc、正式版本 | 全部正式版本，加最近 3 个 rc 和 3 个 alpha | 对外分发 |

尚未发布过任何版本的插件，主索引保留其最新的 dev 构建，直至首次发布。

## 执行链路

```mermaid
sequenceDiagram
    participant R as 插件仓库
    participant W as publish.yml
    participant D as dist 分支
    participant I as plugin-index
    R->>W: 携带通道与运行时文件调用
    W->>R: npm ci、类型检查、构建、产物一致性检查、测试
    W->>D: 写入安装提交与目录提交
    W->>I: 触发 sync.yml
    I->>I: 读取各仓库目录并生成两个索引
```

| 校验项 | 要求 |
| :--- | :--- |
| `npm ci` | 依赖可由锁文件完整安装 |
| `npm run typecheck` | 仓库提供该脚本时执行 |
| `npm run build` | 构建通过 |
| `git diff --exit-code -- lib/` | 构建产物与仓库提交一致 |
| `test` | 插件声明的命令，12 分钟内完成且不启动浏览器 |

## 插件仓库声明内容

```yaml
on:
  push: { branches: [dev] }
  workflow_dispatch:
    inputs:
      channel: { type: choice, options: [alpha, rc, stable], default: alpha }
jobs:
  dev:
    if: github.event_name == 'push'
    uses: over04/plugin-index/.github/workflows/publish.yml@main
    with: { channel: dev, runtime: '<安装后实际加载的文件>' }
    secrets: inherit
  release:
    if: github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'
    uses: over04/plugin-index/.github/workflows/publish.yml@main
    with: { channel: ${{ inputs.channel }}, runtime: '<安装后实际加载的文件>' }
    secrets: inherit
```

| 参数 | 必填 | 说明 |
| :--- | :--- | :--- |
| `channel` | 是 | `dev` 生成构建，其余取值生成发布版本 |
| `runtime` | 是 | 安装后实际加载的文件，以逗号分隔 |
| `test` | 否 | 默认 `npm test --if-present`；含浏览器测试的仓库应改为仅运行单元测试的命令 |
| `DSH_INDEX_SYNC_TOKEN` | 否 | 触发索引同步；未配置时由每 10 分钟运行的定时任务补足 |

## 发布正式版本的顺序

```mermaid
flowchart TD
    A["dev 验证通过"] --> B["dev 合并至 main"]
    B --> C["在 main 手动运行 Publish DSH distribution"]
    C --> D1["alpha"]
    C --> D2["rc"]
    C --> D3["stable"]
    D1 --> E["工作流校验后写入 dist 与目录"]
    D2 --> E
    D3 --> E
    E --> F["索引同步，DSH 发现可更新"]
```

## 登记插件

```mermaid
flowchart LR
    S["在 sources.json 新增一项"] --> C1["name 与 package.json 的 name 一致"]
    S --> C2["repository 使用 over04/仓库名"]
    S --> C3["title 与 description 各提供中文和英文一句"]
    S --> C4["icon 使用仓库内 SVG 的原始链接"]
```

| 字段 | 要求 |
| :--- | :--- |
| `name` | 与插件 `package.json` 的 `name` 完全一致 |
| `repository` | `over04/<仓库名>`，仅接受该前缀 |
| `title`、`description` | 中文与英文各一份，各占一行 |
| `icon` | `docs/icon.svg` 的 HTTPS 原始链接；浅色与深色背景下均可辨识 |

## 发布检查

| 阶段 | 通过标准 |
| :--- | :--- |
| dev | 推送后 `dsh-index-dev.json` 出现新版本 |
| 发布前 | `main` 已包含待发布的提交，Z 按规则递增且未重复 |
| 发布 | 工作流的五个校验项全部通过 |
| 发布后 | 以实际提交哈希完成 Git 安装，核心功能可用 |
| 索引 | DSH「发现」中两个索引均可刷新至新版本 |
