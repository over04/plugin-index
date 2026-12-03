# 创建最小插件

[返回开发规范](../plugin-development.md)

本例使用严格 TypeScript。源码写在 `src/`，构建生成供 DSH 加载的 `lib/`。DSH 安装分发提交时直接加载构建产物。

```text
dsh-example/
├── package.json
├── tsconfig.json
├── cordis.patch.yml
├── src/
│   └── index.ts
└── lib/
    └── index.js  # 构建生成
```

## 声明入口和工具链

**`package.json`**

```json
{
  "name": "dsh-example",
  "version": "0.1.0",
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

按实际验证结果填写 `engines.dsh`，分别核对目标 RC 和 Alpha 的 SemVer 匹配结果。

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
