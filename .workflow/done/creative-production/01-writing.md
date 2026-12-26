# 01: 编剧的改编与交接

**Effort:** creative-production
**Blocked by:** None
**Covers:** W2
**Read first:** .workflow/specs/creative-production.md
**Check:** `pnpm test tests/unit/v8/k7-writer.test.ts` → 专项通过 (on base: passes，见 .workflow/evidence/creative-production/base.log)
**Base commit:** 640ff0996dbc4bcb659f2bd85f1f6b902f714f7e

- [x] 点击与信息分工、回忆视角及演出意图进入落笔到导演路径，不污染剧本。

## Progress

- Check before: 4c065d51，10 文件 162 项通过，四条原桌面路径可用。对照片段和判据已预先固定于 `.workflow/evidence/creative-production/frozen.json`。
- Check after: `pnpm test tests/unit/v8/k7-writer.test.ts` 通过（.workflow/evidence/creative-production/final-unit.log，33 个文件 433 项）。独立同模型虚构短文两轮为 1胜3负、1胜2负1平，保留原默认。四类改编要点作为按需技巧及审稿提示。另在两份真实发布稿的 7 处命中中，2 处用逐句改法拆为 6 拍，5 处保留，未改其余 49 句；保留人物归属和听说语气。见 evaluation.json、line-proof/proof.json。
- Review: pass (base 640ff0996dbc4bcb659f2bd85f1f6b902f714f7e, reviewer oracle)
