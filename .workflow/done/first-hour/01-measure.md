# 01: 空白环境观察到首屏可读

**Effort:** first-hour
**Blocked by:** None
**Task type:** spike
**Covers:** W1
**Files:** packages/ui/src/features/create/
**Read first:** .workflow/specs/first-hour.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/sample.test.ts` → 专项通过 (on base: passes)
**Base commit:** 2a3b3aaa20f19cd54e60c3404b1bcf166ddf8ddf

- [x] 独立走首小时，定位前三处等待与前三段难懂说明，附屏幕位置、操作、可用反馈与测量方法。
- [x] 只读观察，记录每个实际起止点和介入原因。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
- Check after: `pnpm test tests/unit/v8/sample.test.ts` 通过。
- Review: pass (base 2a3b3aaa20f19cd54e60c3404b1bcf166ddf8ddf, reviewer oracle)

## Findings

本机 Linux 封装副本安装，不是正式安装器。首句呈现见 next/N/，19 击＋填 4 栏，逐屏说明 490 字，全程去重 375 字。发出文字请求 2 次，图片 0；请求 10.933、5.052 秒，逐字约 2.427 秒。扣除取证和空档的实走时间 20.442 秒，不是新手实测用时。确认模型不可列出却可用、自动分配与回程文案三处阻力。
