# 发布与索引

[返回开发规范](../plugin-development.md)

发布实现只有一份，在索引仓库的 [`publish/publish-dsh.ts`](../../publish/publish-dsh.ts)。插件仓库不复制脚本，只声明通道和自己的运行时文件。

```mermaid
flowchart LR
    A["push dev<br/>运行时文件有变化"] --> B["dev 构建<br/>X.Y.Z-dev.N"]
    B --> C["dsh-index-dev.json<br/>只含 dev，最近 10 个"]
    D["main 手动运行<br/>选 alpha / rc / stable"] --> E["alpha / rc / 正式版<br/>X.Y.Z-tag.N · X.Y.Z"]
    E --> F["dsh-index.json<br/>全部正式版 + 最近 3 alpha + 3 rc"]
    C --> G["DSH 发现"]
    F --> G
```

## 版本号

| 位置 | 谁写 | 规则 |
| :--- | :--- | :--- |
| `X.Y` | 人 | 改插件 `package.json` 的版本即开新版本线 |
| `Z` | 发布器 | 每条版本线从 0 起，每发布一次 +1 |
| `N` | 发布器 | 同一 Z 内每次 dev 更新或重切预览 +1 |

```mermaid
stateDiagram-v2
    direction LR
    a: 0.1.7-dev.1
    b: 0.1.7-dev.2
    c: 0.1.7-alpha.1
    d: 0.1.7-rc.1
    e: 0.1.7
    f: 0.1.8-dev.1
    a --> b: 再推 dev
    b --> c: 选 alpha
    c --> d: 选 rc
    d --> e: 选正式版
    e --> f: Z 自动 +1
```

| 约束 | 行为 |
| :--- | :--- |
| 一个 Z 只出一次正式版 | 发过 `0.1.7` 后不能再发 `0.1.7` |
| 同一 Z 可重切预览 | `0.1.7-alpha.1` → `-alpha.2` → `-rc.1` |
| 通道可跳 | `dev` 直接出正式版也允许 |
| 运行时文件没变 | 不发布，不占版本号 |
| 没有对应的 dev 构建 | 拒绝发版 |
| 改了 `X.Y` | `Z` 归 0，从 `X.Y.0-dev.1` 重新计时 |

## 两个索引

| 文件 | 内容 | 保留 | 用途 |
| :--- | :--- | :--- | :--- |
| [`dsh-index-dev.json`](../../dsh-index-dev.json) | 只有 dev 构建 | 最近 10 个 | 自己手机上的开发版 |
| [`dsh-index.json`](../../dsh-index.json) | alpha、rc、正式版 | 全部正式版 + 最近 3 个 rc + 最近 3 个 alpha | 对外分发 |

还没发布过任何版本的插件，主索引保留它最新的 dev 构建，直到第一次发版为止。

## 链路

```mermaid
sequenceDiagram
    participant R as 插件仓库
    participant W as publish.yml
    participant D as dist 分支
    participant I as plugin-index
    R->>W: 调用（channel + runtime）
    W->>R: npm ci · typecheck · build · 产物一致 · test
    W->>D: 安装提交 + 目录提交
    W->>I: 触发 sync.yml
    I->>I: 读各仓库目录，生成两个索引
```

| 闸门 | 内容 |
| :--- | :--- |
| `npm ci` | 依赖锁文件可用 |
| `npm run typecheck` | 仓库有该脚本时执行 |
| `npm run build` | 构建通过 |
| `git diff --exit-code -- lib/` | 产物与仓库提交一致 |
| `test` | 插件声明的命令，12 分钟内结束且不拉浏览器 |

## 插件仓库要写的东西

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
    with: { channel: dev, runtime: '<安装后真正加载的文件>' }
    secrets: inherit
  release:
    if: github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'
    uses: over04/plugin-index/.github/workflows/publish.yml@main
    with: { channel: ${{ inputs.channel }}, runtime: '<安装后真正加载的文件>' }
    secrets: inherit
```

| 参数 | 必填 | 说明 |
| :--- | :--- | :--- |
| `channel` | 是 | `dev` 出构建，其余出发布 |
| `runtime` | 是 | 安装后真正加载的文件，逗号分隔 |
| `test` | 否 | 默认 `npm test --if-present`；有浏览器测试的仓库改成纯单元命令 |
| `DSH_INDEX_SYNC_TOKEN` | 否 | 触发索引同步；缺失时由每 10 分钟的定时任务补偿 |

## 发一次版

```mermaid
flowchart TD
    A["dev 上验证通过"] --> B["dev 合并 main"]
    B --> C["main 手动运行 Publish DSH distribution"]
    C --> D1["alpha"]
    C --> D2["rc"]
    C --> D3["stable"]
    D1 --> E["CI 校验，写 dist 与目录"]
    D2 --> E
    D3 --> E
    E --> F["索引同步，DSH 发现可更新"]
```

## 登记插件

```mermaid
flowchart LR
    S["sources.json 新增一项"] --> C1["name = package.json 的 name"]
    S --> C2["repository = over04/仓库名"]
    S --> C3["title / description：中英各一句"]
    S --> C4["icon：仓库里 SVG 的 HTTPS 原始链接（可选）"]
```

| 字段 | 要求 |
| :--- | :--- |
| `name` | 与插件 `package.json` 的 `name` 完全一致 |
| `repository` | `over04/<仓库名>`，只接受该前缀 |
| `title`、`description` | 中英各一份，单行 |
| `icon` | `docs/icon.svg` 的 HTTPS 原始链接；深浅背景都要能看清 |

## 发布检查

| 阶段 | 通过标准 |
| :--- | :--- |
| dev | 推送后 `dsh-index-dev.json` 出现新版本 |
| 发版前 | `main` 含要发布的提交，Z 按规则递增，未重复 |
| 发版 | 工作流的五个闸门全绿 |
| 发版后 | 用实际提交哈希 Git 安装，核心功能可用 |
| 索引 | DSH「发现」里两个索引都能刷新到新版本 |
