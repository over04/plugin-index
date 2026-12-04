# 发布与索引

[返回开发规范](../plugin-development.md)

发布实现只有一份，位于索引仓库的 [`publish/publish-dsh.ts`](../../publish/publish-dsh.ts) 与 [`publish/bump.ts`](../../publish/bump.ts)。插件仓库不复制脚本，仅声明通道与运行时文件。

```mermaid
flowchart TD
    A["推送 dev"] --> B["dev 构建<br/>X.Y.Z-dev.N"]
    B --> C["dsh-index-dev.json"]
    D["手动运行 release<br/>选 alpha、rc 或 stable"] --> E["五道校验"]
    E --> F["发布版本<br/>X.Y.Z-alpha.N 或 X.Y.Z"]
    F --> G["main 同步到该提交"]
    F --> H["dsh-index.json"]
    I["手动运行 bump<br/>选 major、minor 或 patch"] --> J["修改基线版本"]
    J --> K["推送到 dev"]
    K --> B
```

## 三个入口

| 入口 | 工作流文件 | 触发方式 | 结果 |
| :--- | :--- | :--- | :--- |
| dev 构建 | `dev-build.yml` | 推送 `dev` | `X.Y.Z-dev.N` |
| 发布版本 | `release.yml` | 在 `main` 手动运行 | `X.Y.Z-alpha.N`、`X.Y.Z-rc.N`、`X.Y.Z` |
| 调整版本位 | `bump.yml` | 在 `main` 手动运行 | 新的基线版本，随后自动构建 |

三个文件各自独立，手动运行的两份只提供本操作需要的输入。

## 版本号

| 位置 | 来源 | 规则 |
| :--- | :--- | :--- |
| `X.Y.Z` | 基线 | 存放在插件 `package.json`，由 bump 操作改写 |
| 修订号 | 发布版本 | 每次发布正式版本自动加一 |
| `N` | 发布器写入 | 同一版本内每次构建或预览重发加一 |
| 新插件起点 | 插件自身 | 从 `0.0.1` 起，首次构建为 `0.0.1-dev.1`，不继承模板或其他插件的 dev 编号与提交历史 |
| 仅文档或测试改动 | 不推进基线 | dev 构建号照常加一，`X.Y.Z` 不变，也不进入正式版本 |

```mermaid
stateDiagram-v2
    direction LR
    a: 0.0.2-dev.1
    b: 0.0.2-alpha.1
    c: 0.0.2
    d: 0.0.3-dev.1
    e: 0.1.0-dev.1
    a --> b: 选 alpha
    b --> c: 选 stable
    c --> d: 修订号加一
    d --> e: 选 minor
```

## 版本位调整

手动调整只能往上走，避免出现空号。

| 上一次前进的是 | 可选 | 说明 |
| :--- | :--- | :--- |
| 修订号 | 次版本、大版本 | 刚发过版本时，只能开新系列 |
| 次版本 | 大版本 | 同一系列只能往上走一次 |
| 大版本 | 无 | 必须先发布一个正式版本 |

```mermaid
flowchart LR
    A["发布正式版本推进修订号<br/>0.0.1 变 0.0.2"] --> B["可选次版本、大版本"]
    B --> C["选次版本<br/>0.0.2 变 0.1.0"]
    C --> D["可选大版本"]
    D --> E["选大版本<br/>0.1.0 变 1.0.0"]
    E --> F["锁定，先发布正式版本"]
    F --> A
```

## 两个索引

| 文件 | 内容 | 保留策略 | 用途 |
| :--- | :--- | :--- | :--- |
| [`dsh-index-dev.json`](../../dsh-index-dev.json) | 仅 dev 构建 | 最近 10 个 | 本机开发使用 |
| [`dsh-index.json`](../../dsh-index.json) | alpha、rc、正式版本 | 全部正式版本，加最近 3 个 rc 和 3 个 alpha | 对外分发 |

尚未发布过任何版本的插件，主索引保留其最新的 dev 构建，直至首次发布。

## 校验

| 校验项 | dev 构建 | 发布版本 |
| :--- | :--- | :--- |
| `npm ci` | 执行 | 执行 |
| `npm run typecheck` | 执行 | 执行 |
| `npm run build` | 执行 | 执行 |
| `git diff --exit-code -- lib/` | 执行 | 执行 |
| `test` | 不执行 | 执行 |

dev 构建只做类型检查、构建与产物一致性检查，从推送到发布完成约 20 秒。测试在发布时执行，不通过就不写入 `dist`，`main` 也不会移动。

## 插件仓库声明内容

新建插件从 [DSH 插件模板](https://github.com/over04/dsh-plugin-template) 开始，三个工作流文件可直接使用。

`dev-build.yml`

```yaml
on:
  push: { branches: [dev] }
jobs:
  build:
    uses: over04/plugin-index/.github/workflows/publish.yml@main
    with: { channel: dev, runtime: '<安装后实际加载的文件>', test: '<测试命令>' }
    secrets: inherit
```

`release.yml`

```yaml
on:
  workflow_dispatch:
    inputs:
      channel: { type: choice, options: [alpha, rc, stable], default: alpha }
jobs:
  release:
    if: github.ref == 'refs/heads/main'
    uses: over04/plugin-index/.github/workflows/publish.yml@main
    with: { channel: ${{ inputs.channel }}, runtime: '<安装后实际加载的文件>', test: '<测试命令>' }
    secrets: inherit
```

`bump.yml`

```yaml
on:
  workflow_dispatch:
    inputs:
      part: { type: choice, options: [patch, minor, major], default: patch }
jobs:
  bump:
    if: github.ref == 'refs/heads/main'
    uses: over04/plugin-index/.github/workflows/publish.yml@main
    with: { part: ${{ inputs.part }}, runtime: '<安装后实际加载的文件>', test: '<测试命令>' }
    secrets: inherit
```

| 参数 | 必填 | 说明 |
| :--- | :--- | :--- |
| `channel` | 发布时必填 | `dev` 生成构建，其余取值生成发布版本 |
| `part` | 否 | 设置时只调整版本位 |
| `runtime` | 是 | 安装后实际加载的文件，以逗号分隔 |
| `test` | 否 | 默认 `npm test --if-present`；含浏览器测试的仓库应改为仅运行单元测试的命令 |
| `DSH_INDEX_SYNC_TOKEN` | 否 | 触发索引同步；未配置时由每 10 分钟运行的定时任务补足 |

## 常见操作

| 场景 | 操作 |
| :--- | :--- |
| 开发新功能 | 提交并推送 `dev` |
| 发布预览版本 | 运行工作流，选 release，通道选 alpha 或 rc |
| 发布正式版本 | 运行工作流，选 release，通道选 stable |
| 换次版本系列 | 运行工作流，选 bump，版本位选 minor |
| 换大版本系列 | 运行工作流，选 bump，版本位选 major |

调整版本位之后会自动生成一次构建，不必再推一次 `dev`。

## 发布检查

| 阶段 | 通过标准 |
| :--- | :--- |
| dev | 推送后 `dsh-index-dev.json` 出现新版本 |
| 发布 | 工作流的五个校验项全部通过 |
| 同步 | `main` 与 `dist` 指向同一次提交 |
| 索引 | DSH「发现」中两个索引均可刷新至新版本 |