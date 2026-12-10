# 04: 全新干净 `project.db` 单版 Schema 与 `domain/` 存储层

**Effort:** agent-crew
**Blocked by:** 02
**Delivers:** `packages/creator/src/domain/` 全新单版 `project.db` 数据库、系列继承解析、`asset_version` 版本账本与版本感知撤销通道
**Files:** `packages/creator/src/domain/**`, `tests/unit/agent-crew-domain.test.ts`
**Read first:** `.workflow/specs/agent-crew.md`（How it is built 三、四）, `.workflow/decisions.md`（2026-12-10 干净新工程库、Anchor+Focus 与设定集资产中心）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm vitest run tests/unit/agent-crew-domain.test.ts` → 新单版 schema、版本账本、系列继承与并发锁单测全绿 (on base: fails — `tests/unit/agent-crew-domain.test.ts` not yet created)

- [x] wire `packages/creator/src/infra/import/parsers/` 纯解析出口 from 02
- [x] 在 `packages/creator/src/domain/project/` 实现全新干净单版 `project.db`（不做任何 0.2.0 兼容或迁移），仅建最小正交表：`work`、`chapter`、`asset`（均带单调递增 `revision`）、`asset_version`、`session`（含 `anchor_kind`/`anchor_id`/`linked_session_id`/`origin`/`input_hash`/`steered`）、`session_entry`（线性 `seq` 时间线含可选 `focus_json`，无分支树）、`proposal`（含 `tier: 'undoable' | 'confirm'` 与 `target_revision`）、`workflow_plan`（含 `gate: 'manual' | 'auto'`）、`role_rule`、`usage`
- [x] 实现 `domain/assets/` 与 `domain/bible/` 统一写通道：支持同系列续卷继承读取与本作品覆盖写、设定集手工改字与本地上传替换图片（自动转标准 WebP、写入 `asset_version` `origin: 'user'`、可一键恢复旧版、替换造型基准图自动将关联差分标「过期」并递增 `revision`）、`<project>/attachments/` 聊天附件隔离目录
- [x] 实现 `domain/script/` 与并发控制：章节/素材级串行写锁、剧本变更递增 `chapter.revision` 与下游变更检测，以及 `proposal` 单条原子条件批准（`WHERE status = 'pending'`）与基于 `target_revision` 的冲突感知撤销；在 `tests/unit/agent-crew-domain.test.ts` 完整覆盖

## Progress

- Base commit: `42e7db51c05ce8a5124bc818dea44129180eb401`（已合并 `agent-crew/integration` `42e7db51c05ce8a5124bc818dea44129180eb401`）
- Check after: `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/agent-crew-domain.test.ts` 全部通过（17/17 用例通过，证据：`.workflow/evidence/agent-crew/task04/check-task04.txt`）
- Review: pass (base `42e7db51c05ce8a5124bc818dea44129180eb401`, reviewer reviewer-04-r1)
