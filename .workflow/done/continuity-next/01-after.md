# 01: 退出事件画面后保留在场与持物

**Effort:** continuity-next
**Blocked by:** None
**Task type:** bugfix
**Covers:** W1
**Files:** packages/creator/src/crew/roles/prompts/director.md
**Read first:** .workflow/specs/continuity-next.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/direct-visible.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** a7cdd6bfb99bf6317f4b58d3fde9e099d9859183

- [x] 从既有演出结果接续，核对《敞开的窗户》44–45、65–73、74–78，《大铁椎传》49–52，《猴爪》放下后的桌面，以及讲咒与枕边两段安静戏；不新增记忆层。
- [x] 保留真实入口收据，区分实测与未验证的部分。

## Progress

- Check before: `070ab969f`，七份专项 110 项通过；`.workflow/evidence/continuity-next/log/baseline.log`。
- Review: pass (base a7cdd6bfb9, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/direct-visible.test.ts` 等 14 文件共 308 项通过。旧版遮挡两句后会错误放行失效图，也无法从未离场的本人交接手中道具；同句进场与听者反应还会被强制拆开。修正后三项回归通过，明示回场、遮脸、旧许可失效仍成立。真实已交付 32 个事件去向复放无新增告警，《敞开的窗户》#74 反事实核对能从 #67 接住本人，真正声明失效的空景仍拦截。两轮文本模型提案对照两位盲读均未发现安静戏硬加动作，但有转身仍站立、姜子牙遗留敌营等退步，未采用候选提示、工具文案和提速改法，只保留确定性接续。未重画原图。证据 `.workflow/evidence/v040/continuity-replay.log` 和 `.workflow/evidence/continuity-next/{after,log/keep-only.log,read-a,read-b}`。
