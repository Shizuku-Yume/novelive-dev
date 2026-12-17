# 01: 模型断流自动接续与真实用量

**Effort:** continue-work
**Blocked by:** None
**Covers:** W1
**Files:** packages/creator/src/{agent-runtime/**,usage/**,domain/project/stores/usage.ts,contract/usage.ts}、packages/ui/src/{features/usage/**,locales/*/usage.json}、tests/unit/{agent-crew-runtime,v8/k8-usage}.test.ts、tests/e2e-v8/usage-share-alerts.spec.ts
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md、DESIGN.md
**Check:** `NL_REPLAY=strict pnpm exec vitest run tests/unit/agent-crew-runtime.test.ts` → 既有相关用例与本项恢复行为通过（on base: passes，14 文件合跑 199 项；新增故障由 W1 在集成时另验）
**Base commit:** 59b21f4cecc210789385f4307c86b1a87158acb2

- [x] 由集成端接通 apps/desktop/src/preload/index.ts → packages/creator/src/contract/transport.ts → packages/creator/src/entry.ts → agent-runtime 的 setNetworkOnline，按代传递断网与重连，tools/dev-bridge/src/server.ts 不采信外部网页的全局网络声明。
- [x] 真实 RoleSessionRuntime 首响、思考、正文、工具参数断流与空/临时错误按规格重试；放在单请求流层，pi 只收一次 start 和最终终态，保留实时流；隔离上次尝试的 delta、超时器、用量、响应编号和失败凭据；停止不重发。多个工具轮中仅失败那次重试，不能重跑 agent.prompt。
- [x] 落实 W1 + 流事件/错误详情接口；网络恢复和同供应商限流退避不占全局执行机会；认证/配额/审核/能力/永久参数错误一次即明确失败。不要把连接失败的账记成已交付或拒收；已被取代和耗尽后可手动继续的文本用专用结算语义排除 unknown（可复用 retry_approved_at 标记有权重试，绝不放开图片或主动停止）。
- [x] 模型上下文溢出精简后续，输出长度区分正文/工具，按完整单元续写或分批补交，纯思考调整可用输出预算，结构/工具参数错误反馈模型修正，复读先换策略；不破坏既有循环检测、编剧校验和停止。拒绝类分清身份/权限/配额/审核，细节净化。新增少量可复现请求数的测试。

- [x] 按实际进入本次模型输入的消息标识保存消费边界；以完整工具调用与回执为单位重排，未消费的插话留到其后。按分组与总计区分未报告和真实的零。

## Progress

- 请求层此前把整次角色工作当成恢复单位。按发送记录独立用量，断流、空结果和临时故障只补当前请求；停止以后的重开不自动重发。
- Check after: 57 项通过；实机与定向检查见 `.workflow/evidence/continue-work/checks.txt`（unit、workflow）。
- Review: blocked (base ae489cfbed5176a666772436a4531adf90c28e7d) — 连续中断的尾句、插话和未报告用量。
- Review: blocked (base ae489cfbed5176a666772436a4531adf90c28e7d) — 在一次回复期间连续插两条话，第一条被模型消费、第二条尚未消费时断开，最大序号不能证明两条都已消费；工具调用和工具回执之间也不能插入用户输入。仅含未报告请求的分组仍显示 0。
- 按用户指示重开。与 02 同一人处理插话消费和工具顺序，独立核对未上报、真实零值及混合分组的用量页。原检查外补跑 k8-usage 和 Electron。
- Check after: agent-crew-runtime 58 项通过；k8-usage 3 项通过。Electron 实测一次工具、两条插话、第二条连续 503 后原地继续；上报 0、全未报、混合小计及合并图表读数分开。见 `.workflow/evidence/continue-work/recheck.txt`。
- Review: blocked (base 59b21f4cecc210789385f4307c86b1a87158acb2) — 失败终帧遗漏用量，压缩时存储顺序可能截断工具回执。
- Check after: runtime 62 项、用量 3 项通过；包括失败终帧的缺失、明确零值和带缓存的非零值，以及三次工具调用间插话压缩后继续。见 `.workflow/evidence/continue-work/release-checks.txt`。
- Review: pass (base 59b21f4cecc210789385f4307c86b1a87158acb2, reviewer oracle)
