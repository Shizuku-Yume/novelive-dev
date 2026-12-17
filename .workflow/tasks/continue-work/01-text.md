# 01: 模型断流自动接续与真实用量

**Effort:** continue-work
**Blocked by:** None
**Covers:** W1
**Files:** packages/creator/src/{agent-runtime/**（除 children.ts、session-store.ts）,models/text/**,domain/execution/requests.ts,domain/usage/**,app/services/event-projector.ts,contract/{refs,sessions}.ts}，tests/unit/{agent-crew-runtime,agent-crew-w2-e2e}.test.ts 及 tests/unit/v8/continue-text*.test.ts
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/agent-crew-runtime.test.ts` → 既有相关用例与本项恢复行为通过（on base: passes，14 文件合跑 199 项；新增故障由 W1 在集成时另验）
**Base commit:** ae489cfbed5176a666772436a4531adf90c28e7d
**Status:** blocked

- [ ] 由集成端接通 apps/desktop/src/preload/index.ts → packages/creator/src/contract/transport.ts → packages/creator/src/entry.ts → agent-runtime 的 setNetworkOnline，按代传递断网与重连，tools/dev-bridge/src/server.ts 不采信外部网页的全局网络声明。
- [ ] 真实 RoleSessionRuntime 首响、思考、正文、工具参数断流与空/临时错误按规格重试；放在单请求流层，pi 只收一次 start 和最终终态，保留实时流；隔离上次尝试的 delta、超时器、用量、响应编号和失败凭据；停止不重发。多个工具轮中仅失败那次重试，不能重跑 agent.prompt。
- [ ] 落实 W1 + 流事件/错误详情接口；网络恢复和同供应商限流退避不占全局执行机会；认证/配额/审核/能力/永久参数错误一次即明确失败。不要把连接失败的账记成已交付或拒收；已被取代和耗尽后可手动继续的文本用专用结算语义排除 unknown（可复用 retry_approved_at 标记有权重试，绝不放开图片或主动停止）。
- [ ] 模型上下文溢出精简后续，输出长度区分正文/工具，按完整单元续写或分批补交，纯思考调整可用输出预算，结构/工具参数错误反馈模型修正，复读先换策略；不破坏既有循环检测、编剧校验和停止。拒绝类分清身份/权限/配额/审核，细节净化。新增少量可复现请求数的测试。

- [ ] 按实际进入本次模型输入的消息标识保存消费边界；以完整工具调用与回执为单位重排，未消费的插话留到其后。按分组与总计区分未报告和真实的零。

## Progress

- 请求层此前把整次角色工作当成恢复单位。按发送记录独立用量，断流、空结果和临时故障只补当前请求；停止以后的重开不自动重发。
- Check after: 57 项通过；实机与定向检查见 `.workflow/evidence/continue-work/checks.txt`（unit、workflow）。
- Review: blocked (base ae489cfbed5176a666772436a4531adf90c28e7d) — 连续中断的尾句、插话和未报告用量。
- Review: blocked (base ae489cfbed5176a666772436a4531adf90c28e7d) — 在一次回复期间连续插两条话，第一条被模型消费、第二条尚未消费时断开，最大序号不能证明两条都已消费；工具调用和工具回执之间也不能插入用户输入。仅含未报告请求的分组仍显示 0。
- 工作分支：`wip/continue-work-recovery`。第二轮复核未通过，未合入开发主线。

## Blocked

在一次回复期间连续插两条话，第一条被模型消费、第二条尚未消费时断开，最大序号不能证明两条都已消费；工具调用和工具回执之间也不能插入用户输入。仅含未报告请求的分组仍显示 0。

重新规划：按实际进入本次模型输入的消息标识保存消费边界；以完整工具调用与回执为单位重排，未消费的插话留到其后。按分组与总计区分未报告和真实的零。
