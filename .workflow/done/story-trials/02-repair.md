# 02: 按已定位的问题修复并复走

**Effort:** story-trials
**Blocked by:** 01
**Covers:** W2
**Files:** packages/creator/src/domain/story/, packages/ui/src/features/story/
**Read first:** .workflow/specs/story-trials.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/story-continuity.test.ts` → 专项通过 (on base: passes)
**Base commit:** 7a3750812a287e01ed69528828051a74053ebf8d

- [x] 仅修复有可定位依据的共性问题。相同初始条件复测受影响线路和另一路对照，检查读档、回退、知情边界和旧线隔离；未胜不默认。
- [x] 先列证据，再决定改法。没有问题不引入新机制。

## Progress

- 14:33 后优先处理可重现的署名数字、人物栏空白、未确认身份和玩家提及名字被替换。证据在 `next/M/findings.json` 和 `next/M/replay/`，保留隔离复跑存档。以同一版《二十年后》的门洞开场重测。原 B7 没有结局，另档六轮完结并非原 B7 的后续。
- `../Novelive-worktrees/next-StoryAgency` 有独立提交 `d06be47c3a`（口吻、原话、事实和约定），未独立审查、未合入。先看差异与现有测试。人物线尚未写代码，重开干净树处理：核对 `parse.ts` 的合法当轮编号、`Panel.tsx` 实际相遇名单与 `history.ts` 的玩家原话；使用同一套公开自报姓名规则，不从猜测解锁身份。不要在完结时批量销掉所有约定。复跑时只允许 M 的已批准文本模型；新档在 `next/M/replay/save/stories/`，按书目对应版本导入再恢复，其他缓存已清理。

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
- Check after: `pnpm test tests/unit/v8/story-continuity.test.ts` 通过。从同一开局第三句分别接手，三次真实结束后读回。配合 11 轮，守约后互认；欺骗 8 轮，被识破后签字离城，未相认；拒绝 3 轮，未留姓名获放行。新增 23 次文字请求、零图片。22 次选择和回看逐字保留，86 句角色对白无数字署名，人物非空。目标、建议与结尾发现误替换，独立交给 W3 处理；不改已存原记录。
- Review: pass (base 7a3750812a287e01ed69528828051a74053ebf8d, reviewer oracle)
