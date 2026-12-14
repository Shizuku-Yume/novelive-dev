# 26: 编剧两轮与预设（K7 编剧）

**Effort:** v8-rebuild
**Blocked by:** 15, 23, 25
**Covers:** W2
**Files:** `packages/creator/src/crew/writer/**`, `packages/creator/src/crew/workflow/steps/write/**`, `packages/creator/src/agent-runtime/hooks*`（落笔校验、去掉固定修正次数）, `packages/creator/src/infra/models/text/sampling*`, `packages/creator/src/contract/writer.ts`, `packages/creator/src/app/handlers/writer.ts`, `tests/e2e/support/agent-crew-w4-mock-server.ts`（识别无工具落笔）, `tests/unit/v8/k7-writer.test.ts`
**Read first:** `/home/shizuku/Project/Novelive/.workflow/research/ux-direction-v7.md` §10.3、K7「编剧两轮」「编剧预设文件和试写」；`.workflow/specs/v8-rebuild.md`「9」「11」；`/home/shizuku/Project/Novelive/.workflow/research/v8-plan-review.md` 阻断 4（离线模型服务）
**Check:** `NL_REPLAY=strict pnpm check && NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-writer.test.ts` → 全绿；`tests/unit/v8/k7-writer.test.ts` 通过 creator 命令注册表驱动真实 creator 运行时（录制回放模型），覆盖下列各项 (on base: fails：vitest 找不到 `tests/unit/v8/k7-writer.test.ts`；`NL_REPLAY=strict pnpm check` 本身 passes（见 `/home/shizuku/Project/Novelive/.workflow/evidence/v8-rebuild/base/pnpm-check-strict.log`）)

- [ ] 同一章会话、同一写作步骤分备料与落笔两次调用同一运行时：备料给只读工具交集、产出笔记；落笔传空工具集（请求不带工具定义）才挂剧本校验；仅备料完成不算整步完成
- [ ] 测试：录下实际请求，断言落笔请求不含工具、系统首段是创作者预设、提示块按位置与深度注入、采样参数按供应商字段映射（以 openai-completions 为例）
- [ ] 正则：同一条启用规则链，每份原始落笔输出只跑一次，作用范围默认正文；校验通过才写正式稿并发复用凭据；返修与场次改写走同一无工具落笔路径
- [ ] `writer.presets.list/save/import/export/test`；往返保留启用、顺序、作用域与注入参数；保留独立正则导入；试写走真实装配与请求，返回前后对照与校验问题，计入用量，不写正式稿
- [ ] 离线模型服务支持无工具落笔与备料笔记，供 48、49 使用
- [ ] 落实 `/home/shizuku/Project/Novelive/.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 49）：0.2.0 恢复 R:607；C 项 C33、C34、C35、C36、C37；验收场景（实现） S21、S22、S23
