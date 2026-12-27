# 01: 从真实标题入口读到全书完

**Effort:** edition-readiness
**Blocked by:** None
**Task type:** spike
**Covers:** W1
**Files:** packages/ui/src/features/player/, tests/e2e-v8/
**Read first:** .workflow/specs/edition-readiness.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/player-reload.test.ts` → 专项通过 (on base: passes)
**Base commit:** dc3546b85b525a824e7abd60f18a0e8d8a9e3993

- [x] 评价标题、菜单、存档页、对话框和末页之间的连续体验。按对阅读与第一印象的影响，列出最像半成品的五处。每处附原始截图、具体障碍、理想体验及是否关联别处。不按类别分摊名额，不实施。
- [x] 使用本地 acting/third/works/凡卡.novelive，SHA-256 前缀 71b5274559802b9a。独立评审安排在 14:33 后，保留 1280/1440/1920 实际控件及正常剧情画面。

## Progress

- Check before: 5cfa00bc0，`.workflow/evidence/next/continuation-base.log`。
- Check after: `pnpm test tests/unit/player-reload.test.ts` 通过。
- Review: pass (base dc3546b85b525a824e7abd60f18a0e8d8a9e3993, reviewer oracle)

## Findings

固定包 71b5274559802b9a，离线安装、手动存读档及 7 场 105 句通读；12 节点三档双主题，85 张图。Q/ranked.txt 对照五处：22/23 末页压暗原画，03/04 书库像安装管理器，07/09 菜单闪白，10/12 存档网格跳动，15/16 书信起读点和箭头。按评审结论分别立项。
