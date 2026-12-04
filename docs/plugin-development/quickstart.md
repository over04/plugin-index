# 创建最小插件

[返回开发规范](../plugin-development.md)

## 从模板仓库开始

[DSH 插件模板](https://github.com/over04/dsh-plugin-template) 是一个能直接构建、测试和发布的最小插件，包含宿主入口、浏览器入口、构建脚本、发布工作流与合并校验。

| 步骤 | 操作 |
| :--- | :--- |
| 1 | 把模板的仓库替换成新插件自己的仓库，工作树和文件保留，提交历史、分支和 dev 版本从头开始，仓库建好后同时具备 `dev` 与 `main` |
| 2 | 把 `package.json` 的 `version` 改为 `0.0.1`，把 `name` 改为新插件名 |
| 3 | 修改 `cordis.patch.yml` 的 `id` 与 `name` |
| 4 | 修改两个入口里的 `id` |
| 5 | 把 `docs/dev/compatibility.md` 整表重填，元信息表按新插件的 `package.json` 与当前提交取值，未实测的平台按插件是否只用 DSH 内部接口记默认通过或不兼容 |
| 6 | 替换 `LICENSE` 与 `README.md` |
| 7 | 在索引仓库的 `sources.json` 登记 |

下面的步骤说明每一部分的来由，从空白仓库开始时可以照做。

## 目录结构

本例使用严格 TypeScript。源码写在 `src/`，构建生成供 DSH 加载的 `lib/`。DSH 安装分发提交时直接加载构建产物。

```text
dsh-example/
├── package.json
├── tsconfig.json
├── cordis.patch.yml
├── src/
│   └── index.ts
├── lib/
│   └── index.js  # 构建生成
├── tests/
└── docs/dev/
    └── compatibility.md
```

## 声明入口和工具链

**`package.json`**

```json
{
  "name": "dsh-example",
  "version": "0.0.1",
  "type": "module",
  "main": "./lib/index.js",
  "exports": { ".": "./lib/index.js" },
  "scripts": {
    "typecheck": "tsc --noEmit",
    "build": "tsc"
  },
  "devDependencies": { "typescript": "5.9.3" },
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } },
  "engines": { "dsh": "0.2.2-rc.5 || 0.2.3-alpha.3" }
}
```

按实际验证结果填写 `engines.dsh`，分别核对目标 RC 和 Alpha 的 SemVer 匹配结果，并让这个范围与 `docs/dev/compatibility.md` 中状态为通过的 DSH 版本一致。

**`tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "rootDir": "src",
    "outDir": "lib",
    "strict": true,
    "noEmitOnError": true
  },
  "include": ["src/**/*.ts"]
}
```

**`cordis.patch.yml`**

```yaml
- insert:
    - id: dsh-example
      name: dsh-example
```

**`src/index.ts`**

```ts
export const name = 'dsh-example'

export function apply(): void {
  console.log('[dsh-example] loaded')
}
```

## 构建并验证安装

在示例父目录执行下面的命令。

```sh
cd dsh-example
npm install
npm run typecheck
npm run build
cd ..

dsh plugin --profile plugin-dev add ./dsh-example
dsh --profile plugin-dev --dump-config
dsh --profile plugin-dev
```

检查配置中是否有插件条目，启动日志中是否有 `[dsh-example] loaded`。提交依赖锁文件；CI 用 `npm ci` 安装。Git 分发提交必须包含可加载的构建产物。

后续按任务查阅 [实现与接入](implementation.md)、[兼容性测试](compatibility.md)或 [DSH 官方打包与安装说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md)。