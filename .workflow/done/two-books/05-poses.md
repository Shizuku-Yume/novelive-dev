# 05: 单人多姿势实片对照

**Effort:** two-books
**Blocked by:** 04
**Task type:** spike
**Covers:** W4
**Files:** .workflow/specs/two-books.md
**Read first:** .workflow/specs/two-books.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/expression-planning.test.ts` → 专项通过 (on base: passes)
**Base commit:** 3b7f43a36f1b1162a453f82d89d3b7f57970b934

- [x] 最多一位主要角色、同造型同机位。原站姿对照两种情境手势，记录身份、一致性、额外请求与采用率；未净胜不扩展，不复制为近似角色。
- [x] 留存可复核的本地计量和界面证据，明确证明范围和未完成部分。

## Progress

- 对照先固定《二十年后》同一名成年角色鲍勃、同一件西行外套。A 为现有立绘和表情，B 只改姿势。第 22–53 句连续 32 句沿用相同背景和人物图；第 39–41 句掏出怀表、看表报时（98f0、c645、8b5d），第 83–85 句刹住脚抽回胳膊、认出对方不是吉米（657f、3dbb、c930）。第 33–38 句旧友往事、47–49 句巡警说话为不动对照；不因对话长度自动切换。
- 只为两处动作各出一张，原中性站姿加两张变体共三种。服装、身高、站位、表情语义、光照和台词时序保持一致，不为每个表情复制整套姿势。先在副本播放入姿、保持、回到原姿；盲评分别问是否读懂动作、是否仍像同一个人、是否比静止更自然。手指、道具、身份错误或明显漂移即不启用。没有净胜只留对照，不推广。
- 两部制作已用 23 张，原账本封存。新一轮单独 40 张硬上限，先给此对照两张，不为误差自动重试；若现有立绘不适合局部改姿，保留原版。

- Check before: 88469bc2c，`.workflow/evidence/two-books/baseline.log`，六个文件 46 项。
- Check after: `pnpm test tests/unit/v8/expression-planning.test.ts` 通过。
- Review: pass (base 3b7f43a36f1b1162a453f82d89d3b7f57970b934, reviewer oracle)

## Findings

本地 acting/pairs/p1–p3 的次序各自打乱。怀表 B 明确胜，抽臂 A 小胜（单独不能交代原先的挽臂），静止对照平；两张新增图均采用，未见身份、服装、手指、表链或轮廓漂移。原动作外不改；将接触的前因交给 07。
