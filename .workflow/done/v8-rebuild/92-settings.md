# 92: 设置里的模型能力、角色提示、制作步骤和编剧编排

**Effort:** v8-rebuild
**Blocked by:** 91
**Covers:** W3, W4
**Files:** `packages/ui/src/`, `packages/creator/src/`, `tests/unit/`, `tests/fixtures/`, `tests/e2e-v8/`, `tests/e2e-real/agent-crew-real-path.spec.ts`, `docs/`, `.workflow/evidence/v8-rebuild/92/`
**Read first:** `.workflow/specs/v8-rebuild.md` §9、七个职务与工具；`DESIGN.md`；SillyTavern Prompt Manager、OpenAI Images、BytePlus Seedream、Google Gemini 官方图像生成文档。
**Check:** `pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/{settings-general,settings-crew,writer}.spec.ts` → 供应商与槽位、角色和流程、预设和试写真正保存与生效 (on base: RC8 `91/checks.log` 原操作通过，用户实测供应商留白、上下文缺失、提示只读、无思考量、流程拥挤、预设脱离设置)
**Base commit:** 7e4d1538f7646af39447dab80c561d9270861b9e

- [x] 手动和自动发现模型，供应商布局紧凑，按型号配置原生尺寸或分辨率，测试与生产请求一致。
- [x] 容量和思考档位补全、手填及未知默认，所有文本模型绑定和调用均使用生效值。
- [x] 全局、作品、会话使用完整角色提示词编辑、恢复和修改状态，运行中按权限执行。
- [x] 制作流程折叠概览与可调整检查，保存后按真实顺序执行。
- [x] 编剧预设并入设置，文本与资料分离，支持查看组装后的内容，采样试写不常驻。

## Progress

- Check after: `pnpm build`、`pnpm typecheck`、`pnpm lint`、`pnpm check:boundaries`、变更样式表 Stylelint 通过。按文件隔离显示跑 Electron，三份设置测试及会话、草稿和多语入口共 13 项通过。含 Messages 目录最高档保存回读、私有模型档位限制、跨轮提示与授权更新、单章覆盖和草稿预览。见 `92/checks.log`、`92/shots/`。
- 严格回放及本地请求相关 20 文件 468 项通过。独立的无请求目录查询移至 Electron，出线用例见 `92/wire.log`。设置、会话、编剧四语通过。全仓 `m5-locales` 有 5 项无关失败，同样可在未改动基线重现，见 `92/locale-base.log`。
- RC9 打包后离线供应商实跑导入、发布、检查会话、试玩推进 3 句并保存；真实接口未重跑。`92/offline-smoke/txt-jmST6y/report.json`。
- 视觉核对：首次打开流程从上方开始，编辑时独立滚动；高级设置提供恢复自动识别；未发现截断。
- Review: pass (base 7e4d1538f7646af39447dab80c561d9270861b9e, reviewer oracle)
