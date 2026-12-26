# 03: 可复用的段落试制

**Effort:** creative-production
**Blocked by:** None
**Covers:** W3
**Read first:** .workflow/specs/creative-production.md
**Check:** `pnpm test tests/unit/v8/k4-drafts.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/creative-production/base.log)
**Base commit:** 640ff0996dbc4bcb659f2bd85f1f6b902f714f7e

- [x] 准许先在一段试玩，按对应原文的身份和实际内容核验后接回制作。

## Progress

- Check before: 4c065d51，10 文件 162 项通过，四条原桌面路径可用。对照片段和判据已预先固定于 `.workflow/evidence/creative-production/frozen.json`。
- Check after: `pnpm test tests/unit/v8/k4-drafts.test.ts` 通过（.workflow/evidence/creative-production/final-unit.log，33 个文件 433 项）。真实文字模型从选段试写到采用，2 次请求，0 张图，8 个文字节拍，只有明确采用后交接。整章用离线录制回放验证；撤销、过期、换章、删标记和正式稿隔离均覆盖。见 live-sample/metrics.json、chapter-selection.log。
- Review: pass (base 640ff0996dbc4bcb659f2bd85f1f6b902f714f7e, reviewer oracle)
