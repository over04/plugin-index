# 自建 DSH 插件索引

全局安装 [dsh-plugin-tools](https://github.com/over04/dsh-plugin-tools#安装)。在一个索引仓库的检出目录运行：

```sh
dsh-plugin-tools init index --from . --out ../local-catalog --repository MY_ORG/catalog \
  --title-en "My Plugin Index" --title-zh "我的插件索引"
dsh-plugin-tools init plugin --out ../local-tools --name dsh-example-tools \
  --repository MY_ORG/tools-source --index MY_ORG/catalog \
  --dsh ">=0.2.2-rc.5 <0.3.0-0"
```

`--out` 是尚不存在的本地目录，`--repository` 是远程仓库，`--name` 是插件包名，`--index` 是插件调用的索引仓库。`--from` 指向索引源码目录；创建插件只用工具自带的模板。

1. 将生成的索引推到 `--repository` 的 `main`，启用 Actions、定时同步和索引写权限。收录外部所有者时更新 `index.config.json` 的 `allowedOwners`。
2. 在新插件目录运行 `npm ci && npm run check`，提交 `lib/` 并推送 `main`、`dev`；Actions 需能写 `dist`、同步 `main`。
3. 在索引的 `sources.json` 登记插件包名 `name`、远程地址 `repository`、双语 `title` 和 `description`。运行 `npm run sync -- --check-sources`。
4. 将生成的索引地址加到 DSH「插件 → 发现 → 管理索引源」。

索引同步、凭据和通道见[发布与索引](plugin-development/publishing.md)。
