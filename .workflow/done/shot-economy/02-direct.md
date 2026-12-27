# 02: 将通过对照的规则接入默认导演流程

**Effort:** shot-economy
**Blocked by:** 01, 03
**Covers:** W2
**Files:** packages/creator/src/crew/, packages/creator/src/domain/gates/, tests/unit/v8/
**Read first:** .workflow/specs/shot-economy.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 专项通过 (on base: passes)
**Base commit:** 7e9bfcff4ec0f7d1a0a8a9926c376f5a6bbe2a57

- [x] 按画面是否提供关键信息决定新画或复用，不以出现一两拍为删除阈值。默认制作不提前画出所有一次性形态，保留揭示、关系、身份和物件变化；一拍的偷伞失手、破腹现身不能省。
- [x] 未通过独立对照不实画。通过后从原工程复用已有图，单列最多 25 张补完，导出、安装、读至最后一拍，复核另一种题材不误删。

## Progress

- Check before: dac08bddd3，`.workflow/evidence/unattended/restart-base.log`。
- Check after: `pnpm test tests/unit/v8/screening.test.ts` 及多套继承、画面复用和关键一拍回归通过。补完版与原版分开计；跨题材对照保留必要人物和事件。见 `.workflow/evidence/visible/{approval.json,log/cast2.log,log/dir7.log}`。
- Review: pass (base 7e9bfcff4, reviewer oracle)
- 对照稿已另由两位读者各读完 373 句，27 处、50 分，每百句 13.40。两人愿读完但都不推荐单买，均误认第 270 句说话人，均最喜欢第 326 句。签收稿需 25 张新图，另 3 次退稿补画，共收到 28 张，不与默认轮混算。见 `.workflow/evidence/unattended/{ZH/completion.json,reading/ZH-score.json}`。这次是单独改稿验证，不代表规则已进入默认流程。
