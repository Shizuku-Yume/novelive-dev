# 92: 设置里的模型能力、角色提示、制作步骤和编剧编排

**Effort:** v8-rebuild
**Blocked by:** 91
**Covers:** W3, W4
**Files:** `packages/ui/src/`, `packages/creator/src/`, `tests/unit/`, `tests/e2e-v8/`, `docs/`, `.workflow/evidence/v8-rebuild/92/`
**Read first:** `.workflow/specs/v8-rebuild.md` §9、七个职务与工具；`DESIGN.md`；SillyTavern Prompt Manager、OpenAI Images、BytePlus Seedream、Google Gemini 官方图像生成文档。
**Check:** `pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/{settings-general,settings-crew,writer}.spec.ts` → 供应商与槽位、角色和流程、预设和试写真正保存与生效 (on base: RC8 `91/checks.log` 原操作通过，用户实测供应商留白、上下文缺失、提示只读、无思考量、流程拥挤、预设脱离设置)

- [ ] 手动和自动发现模型，供应商布局紧凑，按型号配置原生尺寸或分辨率，测试与生产请求一致。
- [ ] 容量和思考档位补全、手填及未知默认，所有文本模型绑定和调用均使用生效值。
- [ ] 全局、作品、会话使用完整角色提示词编辑、恢复和修改状态，运行中按权限执行。
- [ ] 制作流程折叠概览与可调整检查，保存后按真实顺序执行。
- [ ] 编剧预设并入设置，文本与资料分离，支持查看组装后的内容，采样试写不常驻。
