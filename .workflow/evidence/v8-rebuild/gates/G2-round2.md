# G2 第 2 轮

## 1. 结论

**不放行 20、22、27。** 第 1 轮的原始复现用例均已通过，但 B1、B3、B4 仍有验收缺口，且画风变更与单图重试组合后出现新的接续阻断。其余十项已修。

本机合并后的 B1 用例仍覆盖原始场景。额外核对得到 `created:true`、`origin:'user'`，模型请求的 `session_id` 与手动打开的会话完全一致，实际制作归属为 `production`；重启继续后仍只有一次 `unknown` 请求。

## 2. 逐条对照表

下文源码路径相对 `packages/creator/src/`，测试路径相对 `tests/unit/v8/`。规格指 `.workflow/specs/v8-rebuild.md`，行为指 `.workflow/research/ux-direction-v7.md`。

实际执行的命令：

- **D**：`git diff 4957a55b..e4544570 -- packages tests`
- **T**：`NL_REPLAY=strict pnpm exec vitest run --no-cache tests/unit/v8/{k1-outline,k2-sessions,k5-queue,k6-attempts,k6-publication}.test.ts -t 'G2|R:620' --reporter=verbose`，定向用例全部通过。
- **P**：`NL_REPLAY=strict pnpm exec vitest run --no-cache --config /tmp/oracle-g2r2/vitest.config.mjs <文件> --reporter=verbose`，分别执行 `cases.test.ts`、`unknown.test.ts`、`restart.test.ts`、`frozen.test.ts queued.test.ts`，另对 `unknown.test.ts` 执行 `-t 'unknown retry'`。这些临时观察脚本只组合仓库已有的 `replayScenario`、`artTransport`、`beforeModel` 和命令注册表，已删除。

| 项目 | 结论 | 验收与证据 | 命令 |
|---|---|---|---|
| B1 请求归属 | **部分** | 59 卡第 13 行。`domain/execution/requests.ts:13-27,84-89` 已按执行记录归属；`k5-queue.test.ts:857-891`、`k6-attempts.test.ts:751-811` 两条原始路径通过。但不同任务仍能重发同图未知请求，见 N1。 | D、T、P |
| B2 首章门禁 | 已修 | 59 卡第 14 行。`crew/workflow/queue/selection.ts:14-24` 先限制可选章节，再应用优先级；`k6-publication.test.ts:705-744` 覆盖次章优先及首章缺图。 | D、T |
| B3 补图后接续 | **部分** | 59 卡第 15 行。`crew/workflow/scheduler.ts:470-478,497-518`、`k6-publication.test.ts:746-819` 证明占位、上传、单图重试及手停后的确认接续成立。但重试成功至确认前会误报全作完成，见 N2。 | D、T、P |
| B4 单图接续 | **部分** | 59 卡第 16 行。`crew/workflow/steps/paint.ts:306-350`、`k6-attempts.test.ts:814-905` 证明原尝试实际重新派发并采用；冻结画风输入仍被重读覆盖，见 N3。 | D、T、P |
| B5 新方案取代旧方案 | 已修 | 59 卡第 17 行。`app/handlers/assets.ts:389-412`、`crew/workflow/asset-pool/adoption.ts:55-66` 同事务替换旧方案；`k6-attempts.test.ts:906-949` 核对提案身份及实际写入内容。 | D、T |
| B6 通用入口认领 | 已修 | 59 卡第 18 行。`app/handlers/bible-assets.ts:107-173`、`domain/assets/store.ts:501-515` 检查绑定及既有认领；`k6-attempts.test.ts:950-1019,1106-1139` 证明绑定上传回显胜方、未绑定上传不能覆盖。采用入口另见 `k6-attempts.test.ts:684-731`。 | D、T |
| B7 画风身份 | 已修 | 59 卡第 19 行。`crew/tools/art/paint.ts:218-221,405-438,618-620` 分离正式身份与输入快照；`domain/assets/store.ts:467-500` 采用时核对依据。`k6-publication.test.ts:820-970` 覆盖真实绘制、旧图过期、旧候选保留但拒绝采用。组合接续问题另见 N3。 | D、T、P |
| B8 连续合章 | 已修 | 60 卡第 13 行。`import/bootstrap/layout.ts:289-304`、`domain/outline/write.ts:30-69` 归并历史后继；`k1-outline.test.ts:200-286` 核对两次合章、事务回滚、原会话及原名。 | D、T |
| M1 插话派发 | 已修 | 60 卡第 14 行。`app/handlers/sessions.ts:683-759` 将运行中派发移至提交后；`k2-sessions.test.ts:947-988,1025-1035` 证明提交失败零派发，三种实际插话均在事务外执行。 | D、T |
| M2 导入锚点 | 已修 | 60 卡第 15 行。`domain/source/layout.ts:167-174`、`project/series/crew-seed.ts:129-144`、`crew/workflow/steps/check.ts:90-97` 统一使用真实导入身份；`k1-outline.test.ts:288-313` 证明建档、打开、整理共用原会话。 | D、T、P |
| M3 重复口头批准 | 已修 | 60 卡第 16 行。`domain/decisions/oral.ts:109-122` 优先读取持久选择；`k1-outline.test.ts:316-351` 证明草稿清空后仍回显原消息、原回执，且只有一次决定。 | D、T |
| M4 修订零拒绘 | 已修 | 59 卡第 20 行。`domain/assets/targets.ts:20-69`、`domain/assets/attempts/index.ts:387-443,543-555` 保存并消费空目标身份；`k6-attempts.test.ts:1021-1104` 分别覆盖批准、原图重试及占位。 | D、T |
| M5 迟到批准 | 已修 | 59 卡第 21 行。`domain/decisions/asset-receipt.ts:10-137`、`app/handlers/decisions.ts:120-137,279-293` 按原失败回显胜方；`k6-attempts.test.ts:94-130,220-238` 核对重读、实际选择及零重复决定。 | D、T |

## 3. 新 blocking

### N1. 未知图片请求的阻断和明确重试没有贯通到实际绘制目标

**依据：** 规格 371–372；行为 451、515、517–519；13 卡第 25 行、59 卡第 13 行。

**位置：** `domain/execution/production.ts:152-177,193-205`、`crew/workflow/recovery/requests.ts:145-157,212-237`、`crew/workflow/steps/helpers.ts:271-279`、`crew/workflow/steps/paint.ts:306-335`。

复现了两个相反的结果：

- **未经授权重发。** 沿用 `k6-attempts.test.ts:265-297` 的 `cg-garden` 拒绘和改画面批准，在停止期间批准，再 `crew.start`。按同文件 `751-781` 暂扣改画面图片请求并停止，此时单图执行为 `interrupted`，常规制作为 `held`。重启后只调用 `crew.resume`，图片请求从 **2 次变为 3 次**；第二条仍为 `unknown`、没有重试授权，第三条已 `delivered`，正式图变为 `drawn`。新资格判断挡住了单图任务，却允许常规制作重新收集同一张 `pending` 图片。
- **明确授权后仍不能重试。** 手动打开画师会话，用 `k6-attempts.test.ts:373-410` 的已受理未核实响应，让首次拒绘后的原图重试变为 `unknown`。重启后按真实请求键及执行 ID 调用 `crew.request.retry`，授权已持久化，但图片请求仍停在 2 次；再次继续亦不派发。队列实际被这张图自身的 `asset_failure` 事项挡住，尝试仍为 `unknown`。

**修正方向：** 所有制作入口按实际目标统一检查未核实请求，包括常规制作收集的图片；明确重试只解除对应请求及其尝试的阻断，使原任务获准接续，不影响其他图片。**M**

### N2. 单图成功后把未通过试玩或仍缺件的作品标为全部完成

**依据：** 规格 74–75、84、125；行为 133、164、297–303；59 卡第 15 行。

**位置：** `crew/workflow/scheduler.ts:317-323,497-518`、`crew/workflow/steps/paint.ts:367-395`、`crew/workflow/queue.ts:390-414`、`app/services/scheduler-events.ts:226-235`。

**复现：** 沿用 `k6-publication.test.ts:746-779` 的人工首章试玩及原图重试，在确认试玩之前读取队列。实测首章可玩、次章未发布、试玩事项仍为 `open`，但队列已经是 `done`、`productionRequested=false`，并发出「全部章节制作完成」通知。相同工程改用占位时，队列为 `waiting_confirm`。再用 `k6-attempts.test.ts:24-32` 的两张失败图，只重试成功一张，两章均不可玩、另一张失败事项仍开放，也会发出完成通知并进入 `done`。

**修正方向：** 单图交付只结清该图，消费发布后的门禁求值结果；根据剩余必需成果、门禁及制作需求决定作品状态和通知。不能将单图成功直接投影为全作完成。**M**

### N3. 接续没有使用冻结画风；正式画风变更后，失效尝试又被当作可恢复中断

**依据：** 规格 86–87、256–261；行为 166、255–257、275、518、528；59 卡第 16、19 行。

**位置：** `crew/tools/art/paint.ts:216-226,394-438`、`domain/assets/attempts/index.ts:194-241`、`crew/workflow/steps/paint.ts:306-335`、`crew/workflow/queue.ts:379-388`。

- **冻结输入被覆盖。** 沿用 `k6-attempts.test.ts:814-905`，在原图重试尚未请求时停止。使用 `assets-formal.test.ts:239-243,291-296` 已有的画风设定变更，将「水彩庭院」换为「更换后的水墨风」，再重启继续。同一尝试最终被采用，但实际第二次图片请求使用新描述；后继执行的 `styleSnapshotRef` 仍是原摘要 `37ed913d…`，尝试记录已改成 `0b441c9e…`。执行记录与实际输入不一致。
- **失效尝试无法退出。** 沿用 `k6-attempts.test.ts:950-978`，停止后认领原图重试，再按 `k6-publication.test.ts:845-854` 更换正式 `main_visual`，随后继续。尝试变为 `superseded`，执行却为 `interrupted`、`resumeRequired=true`。再次继续只增加一条新的中断执行；原失败选择占位也只回显 `same/superseded`，没有可处理的单图失败事项。

**修正方向：** 原任务接续使用持久冻结的实际绘制输入，不从当前设定重建并覆盖历史快照。正式依据变更导致尝试失效时，同步结束对应执行，保留旧认领回执，并将仍缺件的目标交回可处理事项，不再为失效执行提供恢复入口。**M**

## 4. minor

本轮未发现需要新增登记的 minor。第 1 轮 m1、m2 已归任务 48，未纳入本轮复审。未重跑完整套件，未重算已有证据回执。