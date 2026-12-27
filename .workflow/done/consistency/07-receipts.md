# 07: 核对写入类工具的真实结果

**Effort:** consistency
**Blocked by:** None
**Task type:** spike
**Covers:** W7
**Files:** packages/creator/src/crew/tools/
**Read first:** .workflow/specs/consistency.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/f15-delegate.test.ts` → 定向测试通过 (on base: passes)
**Base commit:** 170251f2bb36c5fd558dfbc3132425fbf0d5846b

- [x] 逐类对照落盘、未改动、部分成功、待执行和失败回执；共性误报以实际工具执行验证。
- [x] 核对真实入口与失效边界，保留可复现的对照。

## Progress

- Check before: `1221a2205`，七份专项 87 项通过；`.workflow/evidence/consistency/log/premerge.log`。
- Check after: `pnpm test tests/unit/v8/f15-delegate.test.ts` 专项 15 项通过。22 个混合或写入工具均另以独立工程实际执行、读回，发现的未修复缺陷见 Findings；不是凭 F15 推断其他工具可用。
- Review: pass (base 170251f2b, reviewer oracle)

## Findings

35 个工具中 13 个仅查询。其余 22 个逐项在隔离工程执行，按路径对照模型回执、持久化卡片、会话活动投影与数据库和文件读回，另用 F15 验证委派重开。下列是已复现的问题，不是本次修复清单的完成声明。复现参数、前后状态与入口见本地 `.workflow/evidence/consistency/tool-audit.txt`。

1. **范围扩大或改错层级。** 给角色重画传不存在的章节，授权卡仍写第一章却冻结两章；移动到不存在的卷、同卷排序和传重复章节号都可能让目录与实际归属分离。设定的系列级局部修改和「保留原有」裁决会带上作品层私有覆盖。文字替换不改设定时仍改术语，`from` 给句号但遗漏场号时退到章首，第二章范围错时第一章已变但卡片说没有命中。
2. **实际写入和回执不同。** 多场替换在第一场提交就记下全部请求，最终版本不符；不存在的替换目标会新增场次。手动导演可在不存在的场次登记孤立素材。无封版实现仍记执行成功，已批准但暂停的任务显示已开工；直聊审稿无收件人仍称退回编剧，承诺写入的改法也没有自动消费者。采用、弃用、退回候选和更新游玩发布混用成功状态。
3. **次要误报。** 未入队作品改优先级、预设与局部步骤混交、设置同值重复加版、原名重命名、同图重复决策、不可批准的下游提案、取消后已落盘项未进回执、`edit_scene.replace_lines` 原样报错、`text_replace` 同词替换反记有改动，均需分别核对真实结果。
4. **正向对照。** 只读及选段限制仍拦截越界调用；规则提议不自动生效；候选不是正式素材，已用素材不等于已发布。保留执行时授权、未知结果占用和中断时部分提交的证据。不能把这些阶段合成一个「成功」标志。

优先阻止范围扩大与目录损坏，再让文字、卡和会话活动共用返回的真实状态。现场分卷摘要的单独修复为 `1221a2205`，没有消除以上独立问题。

