# 08: `@novelive/creator/contract` v2 接入、桌面通知重映射与设置页 7 角色对齐

**Effort:** agent-crew
**Blocked by:** 03, 07
**Delivers:** `@novelive/creator/contract` v2 契约与 `packages/creator/src/app/runtime.ts` 命令路由；重映射后的桌面通知深链与 7 角色全局设置页
**Files:** `packages/creator/src/contract/**`, `packages/creator/src/app/**`, `packages/creator/src/runtime.ts`, `apps/desktop/src/main/notifications/**`, `packages/ui/src/pages/settings/**`, `tests/unit/agent-crew-contract.test.ts`
**Read first:** `.workflow/specs/agent-crew.md`（What it does 2/3、How it is built 一/四）
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/agent-crew-contract.test.ts` → 新契约、零原始 JSON 校验、通知深链与设置页单测全绿 (on base: fails — `tests/unit/agent-crew-contract.test.ts` not yet created)

- [x] wire `packages/creator/src/crew/workflow/` 数据化步骤表、诚实来源调度器、单制作槽队列与 8 并发素材执行池；W2 离线录制回放全闭环测试 from 07
- [x] wire `@novelive/format` 共享播放节拍与存档快照契约导出 from 01
- [x] wire 迁至无库内核的 `style-library` from 05
- [x] wire 收敛后的 7 角色全局 `config` 模型绑定与全局编剧默认配置 from 02
- [x] 冻结并实现 `@novelive/creator/contract` v2（`crew.*`、`session.*`、`workflow.*`、`canvas.*`、`workSettings.*`、`bibleAssets.*` 与订阅式流事件，零 `rawJson` / 原始调试字段）并在 `app/runtime.ts` 完成依赖注入与命令路由，接入 `<project>/attachments/` 自定义资源协议读取
- [x] 重映射 `apps/desktop/src/main/notifications/**` 深链：待确认项直达制片主线对应卡片、需处理章节/素材直达对应角色锚定 Session、新章就绪/制作完成直达「游玩」
- [x] 更新全局设置页（`packages/ui/src/pages/settings/`），将旧 10 内部槽位替换为同名 7 制作组角色（含画师差分快速子项）与全局编剧默认配置，并用 `tests/unit/agent-crew-contract.test.ts` 验证全部契约与错误码封装

## Progress

- Base commit: `5424dfce24832356a308b6a7381159300649b421`（`agent-crew/integration` 同为 `5424dfce24832356a308b6a7381159300649b421`）
- Check after:
  - `pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm vitest run tests/unit/agent-crew-contract.test.ts tests/unit/m5-locales.test.ts` → exit 0（71/71 用例通过；证据：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task08/check.log`）
  - 13 文件受影响模块回归（`agent-crew-contract`、`agent-crew-domain`、`agent-crew-runtime`、`agent-crew-roles`、`agent-crew-w2-e2e`、`m0-config`、`m4-preflight`、`m5-locales`、`notifications-preparation`、`ui-settings-preflight`、`creator-contract`、`m0-cache-containment`、`style-library`）→ exit 0（248/248 用例通过；证据：`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task08/regression.log`）
- Review: pass (base `5424dfce24832356a308b6a7381159300649b421`, reviewer reviewer-08-r3)；前两轮独立只读 review（reviewer-08、reviewer-08-r2）分别捕获多作品调度器工程解析/evictWork 队列清理与 per-work 模型槽覆盖及视觉能力校验缺陷，修复补测后由 reviewer-08-r3 复审 PASS。
