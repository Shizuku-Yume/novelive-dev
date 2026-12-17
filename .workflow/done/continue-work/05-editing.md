# 05: 导入、工程、编辑和重连的局部恢复

**Effort:** continue-work
**Blocked by:** None
**Covers:** W5
**Files:** packages/creator/src/{import/**,project/**,app/host/{editor,import}.ts,app/handlers/work-settings.ts,domain/project/recovery.ts,editor/**,contract/errors.ts}，packages/ui/src/{features/{create,library,script,bible,series}/**,shell/**,locales/*/{create,library,script,bible,series,shell}.json}，tests/unit/{agent-crew-editor-sync,v8/k7-import,v8/project-recovery,v8/continue-edit*}.test.ts、tests/e2e-v8/{g4-library,script}.spec.ts
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k7-import.test.ts tests/unit/v8/project-recovery.test.ts tests/unit/agent-crew-editor-sync.test.ts` → 既有相关用例与本项恢复行为通过（on base: passes，14 文件合跑 199 项；新增故障由 W5 在集成时另验）
**Base commit:** ae489cfbed5176a666772436a4531adf90c28e7d

- [x] 按 W5 保留导入具体错误，目录冲突/工程移动/损坏准确说明，提供重定位、替换或恢复可用入口。进程重连后核对正在导入的成果或半工程，保留设置再继续，不误删同名目录，不重复建工程。
- [x] 编辑与设定冲突保留用户输入并刷新目标，不覆盖；明确已保存但同步失败，重连后只补同步。书库启动播放按实际故障显示，不泛称未发布。只改真实调用链，避免额外事务框架。四语。

## Progress

- 导入应答或同步中断不能作为重新建档或再次应用剧本修改的理由。重连时核对已落盘结果，保留未提交的输入。
- Check after: 27 项通过；实机与定向检查见 `.workflow/evidence/continue-work/checks.txt`（unit、edit）。
- Review: pass (base ae489cfbed5176a666772436a4531adf90c28e7d, reviewer oracle)
