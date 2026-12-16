# 89: 审稿停机后保留已应用的修改，直接复审

**Effort:** v8-rebuild
**Task type:** bugfix
**Blocked by:** 87
**Covers:** W2, W4, W5
**Files:** `packages/creator/src/crew/workflow/`, `packages/creator/src/app/`, `packages/ui/src/features/{sessions,studio,alerts}/`, `packages/ui/src/locales/`, `tests/e2e-v8/`, `tests/unit/v8/`
**Read first:** 88-3 真实停机恢复探针；88 负责校正上下文与退回单归并，本任务仅管停机后入口与继续。
**Check:** 真实 Electron 复现手改、编剧修改和对照三条路径；`pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review-resume.spec.ts` (on base: fails at 手改与编剧修改已落盘，继续后被重写且没有新审稿；见 88/base-native.log)
**Base commit:** 2efbb844f79dafc5acb577b8bf213253857a93c0

- [x] 通知和制作台能看到停机原因，进入正确审稿会话，能看到具体退回要求与出处并进入本章剧本。
- [x] 已应用稿继续时直接复审，保留人工确认，未应用草稿不当成现稿；原稿等价不重复扣费，不影响普通重做与其他类型中断。

## Progress

- Check before: 本机 Electron、真实 Creator 三条合成路径复现，编辑前后 v4→v5，继续后手改和对话修改均被覆盖，无新审稿。
- Check after: 63d36c9c — 类型、边界、样式、严格 lint、107 项单测及 22 项 Electron 交互，含手改、编剧对话、仅暂存、单章修复、明确重做、并发编辑、两种复审前人工确认，见 89/final.log。
- Review: pass — Oracle 定向发现的任务归属、版本复用、章锁与前置确认问题均已补回归，design-advisor 复核 12 张原生截图无重大问题。
