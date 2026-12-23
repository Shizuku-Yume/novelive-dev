# Standards

本文件优先于 `CONVENTIONS.md` 和 `STYLE.md`，保持一屏以内。

## Project

Novelive：Electron 桌面应用（Windows/macOS/Linux）。创作者导入小说（TXT、EPUB、Markdown、DOCX、PDF 五种格式），由 Novelive Agent 改编成视觉小说并导出 `.novelive` 作品包；玩家导入作品包游玩。产品与边界见 `docs/`。

## Commands

环境前提：Node 24（24.22.3）、pnpm 12（12.21.0）、Electron 45.4.1（完整锁定表见 `docs/architecture.md`「版本锁定」）。

Linux 需安装 `patchelf`（支持 `--rename-dynamic-symbols`）和 `binutils`。Playwright 用例会自开虚拟屏幕（`tests/headless-display.ts`），不要在桌面上开有头窗口。

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm typecheck
pnpm check
pnpm test:e2e --grep 'M0 desktop shell'
```

Real path: 启动 Electron 应用，把流程实际走一遍。
Evidence: `.workflow/evidence/`（随开发仓库提交；每个 effort 一个子目录。已关闭 effort 的旧证据在 `.workflow/archive/evidence/`；录制文件放 `tests/fixtures/`）。Key 与测试用书只以密文进仓库，见 `.workflow/secrets/README.md`。
Gates: `pnpm typecheck`、`pnpm lint`。
Design: `DESIGN.md`（Tokens、排版、控件规格）与「Code conventions」里的界面规则。

## Layout

- `docs/`：产品与架构文档；`DESIGN.md`：界面设计指南
- `.workflow/`：决策、术语、规格、任务、调研与证据（`Docs: tracked`，随开发仓库提交）；`archive/` 是已关闭 effort 的调研与证据，只作溯源（见 `archive/README.md`）；`secrets/` 是加密的测试 Key 与测试用书
- `.agents/`：flow-* skill 与 `oracle`、`design-advisor`（随仓库提交）
- 代码目录见 `docs/architecture.md`「代码组织」

## Development environment

- 真实接口：地址和 Key 读环境变量 `NL_IMAGE_BASE_URL`、`NL_IMAGE_API_KEY`，文本和图片共用；放在仓库根的 `.env.local`（不提交），由 `.workflow/secrets/` 解密得到。开发默认模型见 `decisions.md` 
- 测试用书：`~/novelive-testbooks/`，由 `.workflow/secrets/` 解密得到；依赖真书的任务在解不开时标 `Status: blocked`（等书），其余照常推进。

## Code conventions

- 界面必须遵守 `DESIGN.md`：颜色、间距、圆角、阴影与动效只用 Tokens；**全项目禁止系统默认滚动条**（统一 `<ScrollArea>` / `<OverlayScrollbar>`）；禁止细长 `radius-full` 文字胶囊、圆点状态指示、卡片底线滑条与输入框实线聚焦描边；播放器默认菜单与覆盖层沿用主界面 Tokens（作品配色由自定义 CSS 覆盖）。
- 播放器包不依赖创作端；界面只通过 `@novelive/creator/contract` 引用创作端的命令和事件类型。
- 「不做防御性设计」只管产品代码，不放宽上面的开发期规则。

## Repositories and landing

- 开发仓库：`Shizuku-Yume/novelive-dev`（公开），代码与全部开发文档都在这里，主线 `main`。本机远端名 `dev`，本机分支 `dev-main` 跟踪 `dev/main`。
- 发布仓库：`Shizuku-Yume/Novelive`（远端名 `origin`），只在发版时推送代码；推送前去掉 `.workflow/` 中共享集以外的文档与 `secrets/`。
- 更新日志按「新增 / 改进 / 修复」分节，先英文后中文。一条只写一件事，用完整、平实的产品说明句：不用口语俏皮话和省略主语的半截话，不写内部过程（重试次数、段号、门禁）。修复写成「修复……的问题」。
- 协作：主会话只负责拆活、派单和验收；实现由 Slack `#shizuku-dots` 里的 Dot 用 GPT-6.3 Astra 完成（`slack-dots` skill）。每张派单写明档位：Persistent 用于长时间、跨模块的大活，Ultra 是一般实现和修复的默认档，Max 用于只读调研、审查和小改动。每个 Dot 每档最多同时开 2 个会话，dot1–dot4 合计最多 24 个会话；派单前先跑 `slack-dots status` 数清各 Dot 手上的单，把活分摊到 4 个 Dot。同一波次的派单基于同一个已推到 `dev/main` 的 sha，文件白名单互不重叠；任务卡里的路径一律写仓库相对路径。Dot 交回 `.patch` 后，主会话在本机验收：逐项过 skill 里的「防御性检查」表，并复跑检查；验收通过后提交，推送到 `dev/main`，再在原线程发一条以 `结案` 开头的消息，写明 commit sha 和跑过的检查。Dot 在线程里提的问题当轮回复：等回复时不加 `--files`，任何回复都要读。

Landing: direct（验收通过的补丁直接提交到 `dev-main` 并推送 `dev/main`）
See CONVENTIONS §7.

Worktrees: `../Novelive-worktrees/`
Docs: tracked
