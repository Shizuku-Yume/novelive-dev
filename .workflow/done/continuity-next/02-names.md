# 02: 全书名牌检查与一键统一

**Effort:** continuity-next
**Blocked by:** None
**Covers:** W2
**Files:** packages/creator/src/domain/publication/
**Read first:** .workflow/specs/continuity-next.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/wide-speech.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** a7cdd6bfb99bf6317f4b58d3fde9e099d9859183

- [x] 同一人物以有效术语译名优先，按实际名牌查混用，发布前可核对并一键统一。保留声源、不改变对白、叙述及未揭晓身份；只影响本作品。
- [x] 保留真实入口收据，区分实测与未验证的部分。

## Progress

- Check before: `070ab969f`，七份专项 110 项通过；`.workflow/evidence/continuity-next/log/baseline.log`。
- Review: pass (base a7cdd6bfb9, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/wide-speech.test.ts`、名牌、编辑与发布等 15 文件 215 项通过。导出与分享实机在旧稿和已发布快照各识别 19 处，统一后重查 0 处，重新导出的 24 句全部显示薇拉，90 句的正文、编号、画面均未变。安装回放、二次修改译名、遮名和声源均核对，桌面两项通过。补充的旧版简写识别与换图验证见 release-040/10。收据 `.workflow/evidence/continuity-next/{names/pack-check.json,log/refs-e2e.log,log/refs-units.log}`。
