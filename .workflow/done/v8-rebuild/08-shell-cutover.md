# 08: 外壳切换：新外壳与路由上线，旧界面与旧 E2E 下线

**Effort:** v8-rebuild
**Blocked by:** 02, 03, 04, 06, 54
**Covers:** W3, W4
**Delivers:** 新外壳与路由登记、会话面板与浮层宿主、`tests/e2e-v8/support/` 工程夹具
**Files:** `packages/ui/src/shell/**`, `packages/ui/src/routes/**`, `packages/ui/src/main.tsx`, `packages/ui/src/{pages,features}/**`（删除）, `packages/ui/src/locales/**`（删除旧命名空间，新增 `shell`）, `tests/e2e/**`（删除依赖旧界面的 spec）, `tests/e2e-parity/**`, `playwright.parity.config.ts`（删除）, `tests/e2e-v8/support/**`（真实工程夹具）, `tests/e2e-v8/shell.spec.ts`, `scripts/boundaries-baseline.json`, `scripts/design-guard-allowlist.json`（只删指向已删除文件的失效条目）, `tests/unit/**`（删除或迁移直接导入旧 ui 目录的单测）, `package.json`（删除 `test:parity`）
**Read first:** `.workflow/specs/v8-rebuild.md`「1. 外壳与版面」「六」「九、交付波次与过渡」；`.workflow/research/ux-direction-v7.md` §1；`.workflow/research/ux-v8-brief.md`「一」「二」；`.workflow/research/v8-plan-review.md` 阻断 1
**Check:** `NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/08/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/shell.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `welcome-*`、`library-empty-*`、`player-chat-*`、`notifications-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
**Base commit:** 7584e4bfd2dc6ba6f63d1b6e08aaf607eafa8656

- [x] wire `shoot.ts`、版面与复合原语 from 05、06
- [x] 直接导入旧 `pages/`、`features/`、`components/` 的单测（如 `tests/unit/m2-editor-shortcuts.test.ts`）随之删除或迁到 kit；`tsconfig.json` 覆盖的测试全部能编译
- [x] 删除 `packages/ui/src/pages/`、`features/`（旧 crew、shared-dossier）及其 locale 命名空间；删除只覆盖旧界面的 E2E 与 parity 配置；保留不依赖旧页面的 E2E（列出保留清单与理由）
- [x] 外壳：字标与铃铛、书库 / 画风库 / 用量 / 设置、当前作品卡、制作台下成员行（空闲合并）、设定集 / 剧本 / 试玩、底部制作槽状态卡与主题切换；「只游玩」与创作同一外壳
- [x] 路由由 feature 登记，导航只显示已登记的 feature，不发布空页面；返回轨迹与 Esc 回父页并恢复滚动位置；删除 `setup-model`
- [x] 右侧会话面板宿主与铃铛浮层宿主（内容由 33、45 填充）；只有内容分区滚动，页头、侧栏、标题栏固定，滚轮不串区
- [x] feature 目录约定：业务 IPC 只在 `features/<x>/api.ts` 与 hooks；shell 不承载业务状态
- [x] 真实入口薄切片：启动应用 → 两步欢迎骨架 → 书库空态，断言不接管 IPC
- [x] Delivers：`tests/e2e-v8/support/` 工程夹具（真实 creator + `tests/e2e/support/agent-crew-w4-mock-server.ts` 离线模型，生成含系列、多卷、首章已发布、素材出错与候选的工程），供 30–45 使用
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：行为规则 B08；验收场景（实现） S05

## Progress

- 实现：Slack `#shizuku-dots` 的 dot2，交回基于 `58bab0bd` 的补丁。第 1 版的问题有三处：页面与数据放在 `routes/` 和 shell 层；翻译集中在一个 `routes` 命名空间；作品页是占位页。已退回返工，`08-r1.patch` 整版替换。返工后欢迎、书库、成员行、制作槽、外观与配置分别归入 `features/{welcome,library,studio,queue,settings}`，各有四语 locale；`/work/:id` 占位删除。
- Check after: 在本机无头 Xvfb 上运行本任务 Check（`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.../shots headless playwright test -c playwright.v8.config.ts tests/e2e-v8/shell.spec.ts`）与完整 v8 套件：
  - `.workflow/evidence/v8-rebuild/08/check.log`：`exit=0`（vitest 113 个文件 1603 项通过，构建通过，`shell.spec.ts` 3 项通过）
  - `.workflow/evidence/v8-rebuild/08/suite.log`：`exit=0`（`playwright.v8.config.ts` 19 项通过）；`pnpm check:boundaries` 全部规则 0 违规
  - `.workflow/evidence/v8-rebuild/08/shots/`：5 组 × 三档 × 亮暗，共 30 张 PNG
  - `.workflow/evidence/v8-rebuild/08/acceptance-map.md`（第 1 版对账）与 `dot-verify.md`（返工对账）：各项都有实现和断言，没有标「缺」的项
- Review: waived - 逐任务代码审查改为验收对账（acceptance-map.md）; user, 2026-12-14
- 剩余事项：合入后由主会话做独立视觉复核与 G1 关口（`runbook/gates.md`）。保留的旧 E2E 与理由列在 `dot-verify.md`。
