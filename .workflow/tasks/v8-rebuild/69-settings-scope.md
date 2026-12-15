# 69: 补齐全局与作品设置的生效范围

**Effort:** v8-rebuild
**Blocked by:** 67
**Covers:** W4
**Files:** `packages/creator/src/{contract,app,crew,infra}/**` 设置与编剧配置，`packages/ui/src/features/{settings,writer}/**`，对应四语与测试
**Read first:** `.workflow/specs/v8-rebuild.md` §9、七，`.workflow/evidence/v8-rebuild/runbook/followups.md` 42
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-settings.test.ts tests/unit/v8/k7-writer.test.ts && pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/settings-crew.spec.ts tests/e2e-v8/writer.spec.ts` → 重读与实际调用一致 (on base: 42 已有检查通过，但缺以下行为)
**Base commit:** 1d89c587ed40e496ab3acabea3569d67b8378771
**Status:** active

- [ ] 空书库全局职务能读取工具目录与内置提示，不创建假作品。
- [ ] 快速模型支持作品覆写、恢复跟随、全局单项恢复常规模型，实际请求使用生效配置。
- [ ] 备料只读工具随预设保存并受职务权限约束；落笔无工具。显式选中与全局默认同名同值仍是作品覆写，清除后才跟随。
- [ ] G3 第 5 项：设置命令在工具轮之间换模型，下一请求生效；全局改编要求在跟随作品的试写、正式落笔与复用键一致。
