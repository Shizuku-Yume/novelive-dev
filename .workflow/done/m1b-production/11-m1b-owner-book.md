# 11: 验收所有者选书的完整制作

**Effort:** m1b-production
**Executor:** spine (paid calls)
**Blocked by:** 09, 10
**Covers:** W4
**Task type:** spike
**Files:** .workflow/archive/evidence/m1b/owner/
**Read first:** `.workflow/specs/m1b-production.md`、`.workflow/archive/research/handoff-defaults.md` 对应阶段、`docs/product.md`。
**Check:** 仅由指定的 M1b/11 会话执行 `NL_REPLAY=record pnpm dev` → 使用授权真书导入、确认、试玩、继续制作并记录作品验收和用量。W4 会话不领取本任务，严格回放不能替代本 Check。

**付费调用：** 只由协调者在交接中明确指定的 M1b/11 会话按[用量计划](../../archive/delivery-plan.md#测试模型与额度)调用付费模型，且每次调用须记入私有 `usage.csv`；其余会话只用 `NL_REPLAY=strict` 回放已提交的 cassette，缺档就在任务 `Progress` 记明所需用例并向主线会话请求录制。此规则不放宽本任务的离线限制，私有录制不提交。

- [x] 一个所有者选书完整真跑；将录制目录设在仓库外，不提交原文/请求/私有模型结果。没有资料或余额则记录阻塞，不以合成用例替代。

## Progress

M1a 恢复与综合代码已在 `f9dd863` 合入 main（[#86](https://github.com/Yume2333/Novelive-dev/pull/86)），满足本任务的代码前提。[M1a/07 W4](../m1a-project/07-m1a-owner-book.md) 未通过 0.90 门槛，但不是本任务的前置；两项独立验收、分别记账。

最新真跑：[924433e 续跑记录](../../archive/evidence/m1b/owner/live-run-924433e.md)。第一章已无占位发布并在 Electron 试玩；第二章演出已完成，因一张立绘画幅耗尽未发布；第三章暂停在审查，第四章未开始。阻塞已由 [#118](https://github.com/Yume2333/Novelive-dev/pull/118) 修复并合入 main（`047f8221`），离线验证第二章在重绘后可无占位发布；未恢复付费或完成实际真书 Check。下一窗口获准后，用修复版 Electron 打开同一私有项目副本并对第二章点「继续」触发重绘，发布并试玩后再推进第三、四章。见[交接](../../archive/research/stopped-work-2026-11-24.md#m1b11--真书制作)。

获授权的串行窗口已完成 [《浮生六記》制作前探针](../../archive/evidence/m1b/owner/probes.md)，实测 8,818 tokens、1 张图，全部核销。主模型单字段限额 128、供应方报告输出 509；后续保留该主模型并采用 5 倍输出预留、80% 软停止线、每张 7,000 tokens 的生图／编辑估算，不将观察值冒充供应方上界。窗口已释放，等待下一次串行授权执行原 Check；未启动完整真书验收。

合入 #94 后，已在 `b424d2e` 执行[新项目真书 Check](../../archive/evidence/m1b/owner/live-run-b424d2e.md)。离线路由、真实 Electron 导入和一卷四章核对通过；综合阶段因主模型用量未核销且发生自动重试而停止，未到达首卷角色与主视觉确认。91,353 tokens 已核销，559,880 tokens 待对账，未消耗图片额度；窗口未用余量已释放。本任务仍待真书验收，未改变 M1a W4 状态。

合入 #95 后，已在 `f143003` 执行[新项目真书 Check](../../archive/evidence/m1b/owner/live-run-f143003.md)。离线路由、导入、一卷四章核对及综合通过。首张主视觉已生成，但本地预算按 base64 字节计入视觉审查预留，拒绝了审查请求；未进入首个确认点，未制作章节。161,247 tokens／1 张图已核销，无新增未核销；未用余量已释放。本任务仍待真书验收，M1a W4 状态不变。

合入 #96 后，已在 `2fbd4d7` 执行[新项目真书 Check](../../archive/evidence/m1b/owner/live-run-2fbd4d7.md)。通过首卷视觉确认，选定第 2 份主视觉；第一章写作和审查完成，演出回复 JSON 语法错误，未发布、试玩或到达第二确认点。745,431 tokens／3 张图已核销，无新增未核销，已释放未用余量。M1a W4 状态不变。

合入 #97 后，已在 `bc2266f` 用真实 Electron [恢复同一真书项目](../../archive/evidence/m1b/owner/live-run-bc2266f.md)，沿用首个视觉确认及第一章写作和审查。三笔演出请求核销 48,224 tokens／0 张图，无新增未核销；项目累计 793,655 tokens／3 张图，已释放未用余量。演出因素材 ID 校验失败停止，未发布、试玩或到达第二确认点。M1a W4 状态不变。

合入 #98 后，在 `03fcb97` [再次恢复同一项目](../../archive/evidence/m1b/owner/live-run-03fcb97.md)。第一章演出完成，9 个场景落盘；绘制提示改写的并行预留触发窗口停止线。新增 289,959 tokens／0 张图已核销，724,974 tokens 未核销；已释放未用余量。未发布、试玩或到达第二确认点。

[离线预算核对](../../archive/evidence/m1b/owner/drawing-budget-03fcb97.md)：按上屏依赖排队、缩减绘制改写上限并在入账前检查拟新增暴露。现有第一章仍需 112 张，三笔未知结果仍待对账，未证明四章能在原额度内完成。

[章节图量与新窗口离线核对](../../archive/evidence/m1b/owner/chapter-budget-03fcb97.md)：恢复 03fcb97 项目副本后仅重做演出，桩将首章 112 个依赖换为 11 个可解析依赖，未重发写作或审查，三笔未知结果保留在历史账本。四章图量情景低于原上限，token 余量仍未证实；不能代替本 Check。

合入 #100 后，在 `0d324bd` [用新窗口恢复同一项目](../../archive/evidence/m1b/owner/live-run-0d324bd.md)。未重发第一章写作或审查。演出首批回复需 17 张新图，有界修复后仍需 12 张，高于 11 张预算；未绘制、发布或到达第二确认点。两笔共核销 46,406 tokens／0 张图，无新增未核销；未用余量已释放，历史预留不变。本任务仍阻塞。

合入 #101 后，在 `9349000` [用新窗口再次恢复](../../archive/evidence/m1b/owner/live-run-9349000.md)。复用第一章写作和审查；演出未能在 11 张预算内完成，最终报错的候选需 51 张新图。未绘制、发布、试玩或到达第二确认点。十笔共核销 269,545 tokens／0 张图，无新增未核销；未用余量已释放，历史预留不变。未触发软停止线或监看停止线，本任务仍阻塞。

合入 #102 后，在 `af551d2` [用新窗口恢复同一项目](../../archive/evidence/m1b/owner/live-run-af551d2.md)。沿用第一章写作和审查。演出十笔请求核销 253,102 tokens／0 张图；第 11 笔收到 HTTP 503，结果未知，停止且未重发，保留 394,352 tokens 待对账。未触发预算停止线，未完成演出或到达绘制、发布、试玩与第二确认点。窗口未用余量已释放，本任务仍阻塞。

## 历史阻塞

[#97](https://github.com/Yume2333/Novelive-dev/pull/97) 的离线恢复验证：在真实 Electron 中打开 `2fbd4d7` 项目副本，复用已完成的第一章写作和审查，草稿字节未变，未重新发送这两类请求。首个派发是演出；回环桩返回无效 JSON 后只派发了一次修复，第一章已发布并到达第二确认点。10 次回环请求全部核销，外部供应方请求为零。此结果仅验证离线恢复，不代替完整真书 Check。

原计划假设真书能在既定预算内通过两次确认和章节制作。前两次 Check 分别停在综合和视觉审查；合入 #96 后通过首个确认点，但第一章演出停止，仍未到达第二确认点。已识别的阻塞与修复如下：

| 观察到的阻塞 | 修复与状态 |
| --- | --- |
| 综合输出将章节 ID 当作风格图片路径，视觉准备无法读取。 | [#94](https://github.com/Yume2333/Novelive-dev/pull/94) 已合入：校验图片引用。 |
| 综合请求未得到可核销用量，应用自动重发。 | [#95](https://github.com/Yume2333/Novelive-dev/pull/95) 已合入：不自动重发结果未知的请求，保留可得用量和断点；下一次真跑综合已完成。 |
| 首张主视觉的审查请求因按 base64 字节预留而被本地准入拒绝。 | [#96](https://github.com/Yume2333/Novelive-dev/pull/96) 已合入：按像素分块报价并限制审查图尺寸；真书通过首个确认点。 |
| 已核销的第一章演出回复含非法 JSON，语法错误未进入已有 schema 修复路径。 | [#97](https://github.com/Yume2333/Novelive-dev/pull/97) 已合入；有界修复已离线验证，恢复真跑未再遇到 JSON 语法错误。 |
| 恢复真跑的演出回复虽可解析，但素材 ID 未通过 schema 或按类型校验；用尽有界修复后停止。 | [#98](https://github.com/Yume2333/Novelive-dev/pull/98) 已合入；同一真书项目恢复后通过第一章演出。 |
| 演出完成后，绘制提示改写的未核销预留令项目达到 1,808,588 tokens，触发窗口停止线，尚无可试玩章节。 | 保留三笔未知结果预留，不手动重发；恢复前先对账并离线核对绘制计划和剩余预算。 |

重排决定：下一次 M1b/11 窗口须由所有者授权，并按[用量计划](../../archive/delivery-plan.md#测试模型与额度)执行 5,000,000 tokens／50 张图的窗口上限与停止规则。只有真跑经过两次确认、首章试玩和后续章节制作与验收，才关闭本任务。回环与严格回放不替代验收。

合入后由授权窗口在 `2026-11-24→25` 完成《浮生六記》真跑（[live-run-2026-11-24](../../archive/evidence/m1b/owner/live-run-2026-11-24.md)）：导入→综合→首次确认→四章全部发布并在真实 Electron 试玩通过（canvas 渲染、对话推进、0 报错）。期间修复两处真实产品缺陷（图片下载 SSRF 误杀 + replay 层 dispatcher 丢失），含离线回归测试。**本任务的全部「制作完成」级目标已达成**：四章发布、真书在真实 Electron 可玩。**唯一未达标项是零占位验收**——89 素材中 29 仍为占位、ch1-3 `placeholder=1`，且 ch1-4 的完整逐章试玩在超时内只走到第 3 章；**唯一且明确的阻塞是生图端点供应商余额耗尽**（直接探测 `POST /v1/images/generations` 返回 HTTP 503 `insufficient balance`，文本端点同时段正常），属外部不可控因素，代码与重试无法解决。

## Findings

- 完整真书《浮生六記》（公有领域，Wikisource 卷一）确可在真实 Electron 端到端制作：导入 1 卷 4 章 111 段、综合、首/次确认、四章全部 `published`，canvas 可渲染可玩。
- 发现并修复两处真实产品缺陷并有离线回归测试：① `imageDownloadUpstream` 的 SSRF `publicAddress` 守卫误杀同网段非公网 CDN（`images/edit` 忽略 `b64_json`，url 下载为必经路径）；② replay 层 `new Request(input,init)` 丢弃 undici `init.dispatcher`，自定义下载 Agent 未上线路。修复见 `live-run-2026-11-24.md` 与 `download.ts`/`replay/index.ts`/`m0-image.test.ts` 的合入提交。
- 运行期另有两处调度/记账观察（未改代码，记录在证据中供后续）：`dispatchImages` 在 `work='done'` 后不再派发遗留 `queued` 图片任务；`chapterImageBudget` 将永不核销的已放弃预留计入上限。
- **验收阻塞是外部计费**：生图端点供应商账户 `insufficient balance`（HTTP 503），非产品缺陷。**所有者跟进项**：为 relay 充值后，用同一私有项目与 shepherd driver 恢复补绘剩余 29 个占位素材并逐章试玩 ch1-4，再做零占位验收。原始账本、录制与生图均在仓库外，未提交。
