# 20: 前段画布与定位的数据闭环（目录、插图、定稿、深链、焦点、进度）

**Effort:** agent-crew
**Task type:** bugfix
**Blocked by:** 16, 17, 21
**Covers:** W4
**Files:** `packages/creator/src/app/runtime.ts`（canvas/notification 相关 handler）, `packages/creator/src/import/bootstrap/**`, `packages/creator/src/project/series/crew-seed.ts`, `packages/creator/src/crew/tools/{source,workflow}.ts`, `packages/creator/src/contract/crew.ts`, `packages/ui/src/features/crew/{CrewPage,crew-helpers,SessionRail}.*`, `packages/ui/src/features/crew/canvases/**`, `packages/ui/src/pages/editor/useEditorPage.ts`, `tests/e2e/agent-crew-front-real.spec.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-ui-completion.md`（实际运行表、10:13a–d、09:15、S:49,180、S:39–41）；`.workflow/specs/agent-crew.md`（What it does 1 实时介入、2 前段对话化与权限三级、W4）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm build && xvfb-run -a pnpm exec playwright test tests/e2e/agent-crew-front-real.spec.ts` → 真实 Electron + 真实 creator（不接管 IPC，模型用现有 W4 离线模型服务）全绿；再跑 `set -a && . /home/shizuku/Project/Novelive/.env.local && set +a && pnpm build && NL_REAL=1 NL_REAL_UNTIL=visual NL_REAL_EVIDENCE=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task20/real xvfb-run -a pnpm exec playwright test -c playwright.real.config.ts` 用真实模型到首章视觉定稿画布出现真实候选 (on base: 新 spec 不存在；手动复现见 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/ui-completion/03-real-outline-confirmed.png`、`06-real-empty-illustrations.png`)

- [ ] 目录画布：改标题、改分卷、改编备注确认后真正写进 `chapter` 与作品改编要求；确认可一键撤销；e2e 断言改后重新读取仍是新标题
- [ ] 插图：导入器抽出的原图在建工程时登记为同一份资产，画布、资料员工具、设定集读写同一处；EPUB 带图时画布能看到并选中，选择结果资料员工具读得到；确认可撤销
- [ ] 口头定稿与点击等效：制片/画师用同一条命令写定稿（同一条版本记录、同一个撤销入口）；确认前校验第一章必需素材都已定稿；e2e 用离线模型脚本走「说『第 1 张对了』」路径并断言版本写入
- [ ] 通知深链带 `card` 时滚动并高亮对应卡片；e2e 点击通知后断言目标卡在视口内且高亮
- [ ] 切换角色/会话时清掉上一个会话的定位芯片；画布与链路条里点图片跳转时带上该图的 Focus；编辑器跳转的章/场/句用结构化字段，不拼进 `id`
- [ ] 会话列表进度条用真实完成度（合约 `SessionSummaryDto` 增加进度字段，删除写死的 0.45）；`workflow.chapter.retry` 在章节失败卡上提供「重试本章」硬按钮
- [ ] 证据（e2e 日志、实跑报告与截图）放 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task20/`
