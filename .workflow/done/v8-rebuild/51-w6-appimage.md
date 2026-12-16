# 51: 真实模型短篇、真书实跑与所有者签收包（W5、W6、W7）

**Effort:** v8-rebuild
**Blocked by:** 48, 50, 85, 86, 87, 88, 89, 90, 91, 92
**Covers:** W1, W2, W3, W4, W5, W6, W7
**Delivers:** 接收 `NL_REAL_BOOK` 的共享真实实跑入口
**Files:** `.workflow/evidence/v8-rebuild/51/**`, `tests/e2e-real/**`（TXT 与 EPUB 各自从真实导入入口进入）, `.workflow/evidence/v8-rebuild/51/**`, `.workflow/evidence/v8-rebuild/51/**`（只写证据与评审包，不改产品代码；发现问题另开返工任务）
**Read first:** `.workflow/specs/v8-rebuild.md` W6；`.workflow/decisions.md` 2026-12-11「agent-crew 返工」(3)；`.workflow/research/v8-restore-map.md`「验收场景」中验收列为 51 的各行；`.workflow/specs/v8-rebuild.md` W5；`.workflow/specs/v8-rebuild.md` W1–W7；`/home/shizuku/Project/Novelive-worktrees/ac-integration/.workflow/tasks/agent-crew/24-owner-signoff-gate.md`（本任务取代它）
**Base commit:** e86f611bd680a21d16c03d24b9a5003d2da7020b

- [x] 本任务由原 51、52、53 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] 把真实实跑入口改为接收 `NL_REAL_BOOK=<文件>`（TXT / EPUB / 样书共用），不再固定导入短篇；本任务用它分别跑 TXT 与 EPUB
- [x] 核对备料与落笔两轮的实际请求：落笔无工具、预设首段、采样参数
- [x] 停止与继续实测生效；全程截图；会话记录可读，无原始 JSON、英文推理或工具名
- [x] wire 共享真实实跑入口 （组内接线：在本任务内接通，并有断言覆盖）
- [x] 样书路径在切换到临时 `HOME` 之前解析为绝对路径；三次实跑的证据分目录存放，互不覆盖
- [x] 首卷首章可玩，会话记录可读；不得在缺书时声称通过
- [x] `owner-review.md`：W1–W6 每项的命令、结果与证据路径；每个界面 v8 原型 / 实装 / 0.2.0 三联对照；已知限制
- [x] 不写「通过 / GO / PASS」；所有者签收后由主会话记录签收，并把代码（不含开发文档与密文）推到发布仓库 `Shizuku-Yume/Novelive` 的 `main`
- [x] C39、C40、C41、C42、C43、C45 由 k8-share、install、g4-library 复核；S21、S22 由 k7-writer 和打包版真实出网核对。

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 51）`pnpm build && pnpm --filter @novelive/desktop package:linux`，解包 AppImage 后对 TXT 与带图 EPUB 各跑一次（`<BOOK>` 分别为仓库自带原创三章短篇的 TXT 与 EPUB 绝对路径，`<KIND>` 分别为 `txt`、`epub`）：`set -a && . .env.local && set +a && NL_REAL_BOOK=<BOOK> NL_REAL_APP=<解包目录> NL_REAL_STOP_PROBE=1 NL_REAL=1 NL_REAL_UNTIL=chapter1 NL_REAL_EVIDENCE=.workflow/evidence/v8-rebuild/51/real/<KIND> xvfb-run -a pnpm exec playwright test -c playwright.real.config.ts` → 干净用户目录下两种原文各自从真实导入入口跑到首章发布并试玩，截图、会话导出与实际请求记录分别写入 `51/real/txt`、`51/real/epub` (on base: fails：新界面与流程尚未落地)
2. （原 52）`ls ~/novelive-testbooks/` 非空时，对其中一本样书用第 1 条的命令再跑一次，`NL_REAL_BOOK=<样书绝对路径>`、`NL_REAL_EVIDENCE=.workflow/evidence/v8-rebuild/51/real/book`，在真实模型接口下跑通首卷首章并试玩；目录不存在或为空时任务标 `Status: blocked`（等书），W6 与签收包其余部分仍先做完、证据先整理好，但不归档、不写 merged (on base: fails：新界面与流程尚未落地)
3. （原 53）依次运行并把日志留存到 `.workflow/evidence/v8-rebuild/51/`：`NL_REPLAY=strict pnpm check`（W1）、48 的 W2 闭环、47 的全部 E2E、50 的对照页与主会话复核结论（`50/independent-review.md`）、`51/real/{txt,epub,book}` 三处实跑证据 → 在 `.workflow/evidence/v8-rebuild/51/owner-review.md` 汇齐每项的命令、结果与证据路径，以及三联截图对照 (on base: fails：前置任务未完成)

## Progress

- 离线打包演练已覆盖停止中确认画风、30 秒静止、恢复、选造型、首章发布、会话检查与试玩进度。真实请求按独立目录留证，不能以离线结果代替。
- 85、86 已合入，重新打包。W1 1860 项，W2 25 项，默认与 v8 Electron 分别 12、85 项；真实短篇 TXT、带图 EPUB 均已发布首章并试玩，详见 `51/owner-review.md`。原定快速模型未列在供应商目录中且返回 400，短篇用 devin-swe-2，样书用 devin-swe-2-1。
- 指定样书实测一卷十章，封面简介保留为参考，序章为首个参与章节，17 张插图均可筛选。book4 在审稿返修后中断，未发布。
- 87 已合入。RC3 严格检查 1865 项，W2 25 项，Electron 默认 12 项、v8 85 项；打包版改场名复审与等价重交停机两种行为均已验证。
- book6 的第 38 笔画风请求未收到响应头，交付与计费未知。2026-12-16 所有者明确授权不等计费核对，使用 RC3 和原图片模型重新实跑，证据独立保留在 `51/real/book/book7/`。
- book7 未收到首张图片响应。按所有者要求将图片生成等待改为五分钟后，RC4 延迟 95 秒的实机演练完成首章试玩，book8 真实画风已交付。

- book9 完成：指定 EPUB 序章 27 段、5 场，119 笔请求与用量一致，6 张图片，15 个会话无命中，试玩推进 3 句并保存。88、89 已落地。

- Check after: RC7 严格检查 1869 项、W2 25 项、Electron 默认 12 项、v8 98 项，含复审恢复 13 项；解包后返修、发布、试玩、进度回读完成。真实短篇为 RC2，指定样书为 RC5，RC7 另验离线模型。证据见 `51/owner-review.md`。
- RC7 未签收。91 已交付 RC8，替换界面对照和体验包。RC8 以离线模型复验打包版首章与会话，未重跑付费模型；待所有者体验签收。
- 92 已交付 RC9（设置、模型和编剧预设）。解包后离线首章制作、试玩、保存已核对，见 `92/`。未签收，未向发布仓库推送。
- 93 已交付 RC10，统一窗口尺度、设置和空态定位，横向对照见 `93/`。打包版离线走通首章制作、试玩和进度回读，待所有者体验，未发布。
- RC11 统一主标签和说明文字、略收宽屏字号与控件，书库与画风库切换保留已加载内容。打包版离线首章实跑通过，见 `94/`；待所有者体验，未发布。
- RC12 精简常驻说明，保留实际异常和操作风险。打包版核对空用量页与重置确认，另有 12 项 Electron 场景通过；既有词典与导出分组断言问题见 `95/checks.log`。待所有者体验，未发布。
- 2026-12-16 所有者明确签收并要求在正式仓库推送和发版。正式版 `v0.3.0` 已设为 Latest，双语说明英文在前。平台实测、标签和主线提交见 [签收记录](../../evidence/v8-rebuild/51/owner-review.md)。
- Check after: 发布版 `pnpm check`、Electron 书库与制作组会话及作品包流程退出 0；解包 Linux 标签产物实跑 4 项，Windows NSIS 与 macOS DMG 各 4 项，覆盖许可、更新、离线游玩、选择性安装与迁移。
- Review: pass (base 8c353118057a9e75314a81aacef6857d57714274, reviewer oracle)
