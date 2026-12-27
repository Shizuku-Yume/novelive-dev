# 06: 信纸与旁白的起读点一致

**Effort:** edition-readiness
**Blocked by:** 01
**Covers:** W6
**Files:** packages/ui/src/
**Read first:** .workflow/specs/edition-readiness.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/player-stage.test.ts` → 专项通过 (on base: passes)
**Base commit:** cf5bf4483634c6ab35fa69f9abef624203f1946f

- [x] 旁白切入书信后起读点稳定，继续标记在信纸上清晰，长信分页、签名、纸笺偏好和制作组侧栏不互相遮挡。
- [x] 对照连续信文、落款和普通旁白的起点与继续标记。

## Progress

- Check before: cf5bf4483，`.workflow/evidence/next/Q12-base.log`。
- Check after: `pnpm test tests/unit/player-stage.test.ts` 通过。Q2 实包 7 场 105 句，三档双主题旁白与书信起读位置一致，1280 同为 x=218，原来相差 112px。长信、落款、正文与纸笺大字分页通过，暗色箭头可见。
- Review: pass (base cf5bf4483634c6ab35fa69f9abef624203f1946f, reviewer oracle)
