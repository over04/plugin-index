# 创建最小插件

[返回开发规范](../plugin-development.md)

在 `dsh-example/` 下创建三个文件。示例直接使用 JavaScript，安装时无需编译。

```text
dsh-example/
├── package.json
├── cordis.patch.yml
└── lib/
    └── index.js
```

**`package.json`：声明包名、入口、bundle 和支持的 DSH 版本。**

```json
{
  "name": "dsh-example",
  "version": "0.1.0",
  "type": "module",
  "main": "./lib/index.js",
  "exports": { ".": "./lib/index.js" },
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } },
  "engines": { "dsh": "0.2.2-rc.5 || 0.2.3-alpha.3" }
}
```

`engines.dsh` 是示例范围。正式提交时按实测结果填写，单独核对目标 RC 和 Alpha 是否满足 SemVer 范围。

**`cordis.patch.yml`：由 DSH 加载的插件 bundle 配置，属于插件仓库。**

```yaml
- insert:
    - id: dsh-example
      name: dsh-example
```

**`lib/index.js`：Cordis 插件入口。**

```js
export const name = 'dsh-example'

export function apply() {
  console.log('[dsh-example] loaded')
}
```

在 `dsh-example/` 的父目录运行下列命令。使用独立的 `plugin-dev` profile，确认配置输出中出现该 bundle，启动日志中出现 `[dsh-example] loaded`。

```sh
dsh plugin --profile plugin-dev add ./dsh-example
dsh --profile plugin-dev --dump-config
dsh --profile plugin-dev
```

参阅 [DSH 官方：打包和安装插件](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md)。

完成安装验证后，按需查看 [实现与接入](implementation.md) 和 [兼容性测试](compatibility.md)。
