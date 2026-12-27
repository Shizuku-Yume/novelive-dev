# 03: 让导入卡介绍故事

**Effort:** edition-readiness
**Blocked by:** 01
**Covers:** W3
**Files:** packages/ui/src/features/library/, packages/creator/src/
**Read first:** .workflow/specs/edition-readiness.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m2-library.test.ts` → 专项通过 (on base: passes)
**Base commit:** cf5bf4483634c6ab35fa69f9abef624203f1946f

- [x] 已安装作品在书库展示不剧透的真实开篇，不把发布完成度当阅读进度。阅读操作优先，卸载保留。无内容不造简介。
- [x] 已安装卡从首个可读章节取最多 150 字，不使用可能泄底的梗概，不为列表解包所有剧本。

## Progress

- Check before: cf5bf4483，`.workflow/evidence/next/Q12-base.log`。
- Check after: `pnpm test tests/unit/m2-library.test.ts` 通过。首个可玩章开篇摘录，缺内容时留空，不用梗概或后台制作条。Q3 中文、英文和日文 1280×800 展开卡均同排可达，实包摘要在第四句结束。F12 书库、目录包、升级与旧版本存档通过。
- Review: pass (base cf5bf4483634c6ab35fa69f9abef624203f1946f, reviewer oracle)
