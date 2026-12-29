# 发布

15 个公开包（`@hotshoe/*`）在 Changesets 的同一个 `fixed` 组里统一版本，发布到 npmjs.com 的 `@hotshoe` 组织，许可证为 MIT。GitHub Actions 通过 npm 的可信发布（trusted publishing，基于 OIDC）认证，仓库里不长期保存 npm token。

```bash
pnpm add @hotshoe/vue @hotshoe/element-plus   # 或 @hotshoe/naive、@hotshoe/vant
pnpm create @hotshoe my-admin --ui element-plus
```

## 日常发布

1. 每个影响公开包的改动都附带 changeset（`pnpm changeset`）。
2. 推送到 `main` 后，`release-pr.yml` 维护一个 `chore: version packages` PR。合并它，就确定了版本号并更新各包的 CHANGELOG。
3. 在 Actions 中手动运行 **Publish Release**（`release.yml`），channel 选 `next`。工作流依次执行：
   - 运行 `pnpm verify`；
   - 把 registry 上还没有的版本发布到 `next` dist-tag；
   - 推送 `@hotshoe/<包>@<版本>` 形式的标签。
4. 在真实项目中用 `@next` 验证通过后，再运行一次，channel 选 `latest`。这一次只给同一批版本加上 `latest` 标签，不会重新构建。动标签之前会先确认 15 个版本都在 registry 上，缺任何一个就一个都不动，避免新版本的包依赖着仍停在旧版本的包。

发布中途失败可以直接重跑，已经在 registry 上的版本会被跳过。查询 registry 出错（网络、限流、5xx）时会中止并报错，而不是当作“尚未发布”去重复发布。

## 为什么用 npm 发布 tarball

`scripts/publish-release.mjs` 先用 `pnpm pack` 打包（把 `workspace:*` 换成实际版本），再用 npm 11.21 发布打好的 tarball。不直接用 `pnpm publish` 或 `changeset publish`，原因是仓库锁定的 pnpm 11.18 有两个问题：

- 只要配置了任何 token，它就跳过 OIDC；
- provenance 检查失败时，它会丢掉通过 OIDC 换到的 token，而私有仓库的 provenance 检查必然失败。

npm 会先尝试 OIDC，失败时才使用 token，两个阶段都能用同一条命令。通过 OIDC 修改 dist-tag 需要 npm 11.21 或更高版本，工作流会安装这个版本。

## 首次发布（一次性）

npm 只能给已经存在的包配置可信发布者，所以第一次发布需要一个临时 token。

1. 在 npmjs.com 的 **Access Tokens** 页面生成一个 Granular Access Token：
   - **Packages and scopes** 选择 Read and write，范围选 `@hotshoe` scope；
   - 勾选 **Bypass two-factor authentication**，因为 CI 中无法输入一次性密码；
   - 有效期尽量短，例如 7 天。
2. 在 GitHub 仓库的 **Settings → Secrets and variables → Actions** 中新建 repository secret `NPM_TOKEN`，值为这个 token。工作流没有使用 environment：私有仓库在 GitHub Free 上不能配置 environment 和 environment secret，Required reviewers 也只有 Enterprise 才能用于私有仓库。工作流因此只检查是否从 `main` 运行，这一检查的局限见[注意事项](#注意事项)。
3. 在 **Settings → Actions → General → Workflow permissions** 中勾选 **Allow GitHub Actions to create and approve pull requests**，否则 Release PR 工作流无法创建 PR。
4. 合并 Release PR，按[日常发布](#日常发布)的第 3、4 步发布 `next` 并升级为 `latest`。

## 切换到可信发布

下一次发布前，为每个包配置可信发布者：在 npmjs.com 打开包页面，进入 **Settings → Trusted Publisher**，选择 GitHub Actions 并填写：

| 字段                 | 值                                                                    |
| -------------------- | --------------------------------------------------------------------- |
| Organization or user | `socalledPF`                                                          |
| Repository           | `frontend-bizkit`                                                     |
| Workflow filename    | `release.yml`（只写文件名）                                           |
| Environment name     | 留空（工作流不使用 environment）                                      |
| 允许的操作           | `npm publish` 与 `npm dist-tag`（后者默认关闭，升级 `latest` 时需要） |

需要配置的包：`adapter-ruoyi`、`charts`、`charts-core`、`codegen`、`core`、`create`、`element-plus`、`naive`、`request`、`screen`、`shared`、`theme`、`utils`、`vant`、`vue`（都在 `@hotshoe/` 下）。

新的可信发布者配置必须在 2 天内完成一次成功发布，否则会失效。所以应该在下一次发布即将进行时再配置。配置后：

1. 删除 GitHub 上的 `NPM_TOKEN` secret，并在 npmjs.com 撤销这个 token；
2. 运行 Publish Release，确认发布成功；
3. 在每个包的 **Settings → Publishing access** 中选择 **Require two-factor authentication and disallow tokens**。可信发布不受影响，以后泄露的 token 也无法再发布这些包。

## 注意事项

- **provenance**：npm 只在“公开仓库发布公开包”时生成 provenance。仓库目前是私有的，所以包页面上没有 provenance 标记；仓库公开后，可信发布会自动带上。
- **repository 字段**：每个包的 `repository.url` 都是 `git+https://github.com/socalledPF/frontend-bizkit.git`，必须与实际仓库一致。仓库改名或转移时，要同时更新 15 个 `package.json` 和 npm 上的可信发布者配置。
- **工作流名称**：workflow 文件名是可信发布者配置的一部分，改名后要同步修改 npm 上的配置。
- **只从 `main` 发布**：npm 只核对工作流文件名、不核对分支。`release.yml` 里的 `if: github.ref == 'refs/heads/main'` 只能防止误从其他分支运行；有写权限的人可以在自己的分支上删掉这一行再运行，照样能发布，因为这一行就写在被运行的那份工作流里。真正的限制要靠 environment：建一个只允许 `main` 部署的 environment（如 `npm`），让发布 job 使用它，再在可信发布者里填上同名的 Environment。私有仓库在 GitHub Free 上没有 environment，要等仓库公开，或换用支持私有仓库 environment 的套餐。目前只有一个人有写权限，增加协作者之前要先解决。
- **runner**：可信发布只支持 GitHub 托管的 runner。
- **版本不可覆盖**：npm 上已发布的版本号不能重新发布。发现问题时发布一个新的 patch 版本，而不是 unpublish。
