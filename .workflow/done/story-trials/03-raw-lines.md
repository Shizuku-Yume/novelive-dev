# 03: 人名只管名牌，不改台词

**Effort:** story-trials
**Blocked by:** None
**Covers:** W3
**Files:** packages/creator/src/domain/story/, packages/ui/src/features/story/, tests/unit/v8/
**Read first:** .workflow/specs/story-trials.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/story-continuity.test.ts` → 专项通过 (on base: passes)
**Base commit:** cf5bf4483634c6ab35fa69f9abef624203f1946f

- [x] 台词、旁白、目标、建议、关系和回顾不改写，玩家原话跨轮逐字保留。
- [x] 不含可疑姓名的正常行无额外请求。对可能泄露身份的新增字段，最多发送一次单句核查，可保留提名或仅重写该句。验证公开否认、私下自报与目击。

## Progress

- Check before: 8e422404f，`.workflow/evidence/next/M12-units.log`。
- Check after: `pnpm test tests/unit/v8/story-continuity.test.ts` 通过。删去正文、玩家原话和历史人名替换。固定出现过的询问、否认、目标、建议及未确认结局；仅模型新增可疑字段请求核实或单句重写，核对真名、别名、未在场听众与九十句前的有效约定。第二轮复核另发现入场后的私名传闻与结局断言，已补按实际知情人核查和相应反例。95 项专项与 Q4 三个桌面故事通过；人工线路是前一版留证，未改旧存档或重发完整故事。
- 跨环节复验：退场后才记录的事件按当事人最后同场时的听众核对，推导结局沿用有效见证人。回退及后续对话分别验证原听众和后来者收到的内容，5 文件 98 项通过。
- Review: pass (base cf5bf4483634c6ab35fa69f9abef624203f1946f, reviewer oracle)
