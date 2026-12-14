# 所有者回来要看的事

付费账本对账和已关闭事项的残余风险记在这里。所有者看过一条就删一条。

## 付费账本对账

见 [`.workflow/evidence/usage-ledger/README.md`](evidence/usage-ledger/README.md)：并入 M1a/07 W4（`w4-run-usage.csv`）与 M1b/11 `live-run-2026-11-24`（w1/w2/w3）后，共享台账累计 **15,700,249 已核销 tokens / 350 张图**，另有 **12,931,481 未核销 tokens / 232 张图预留位**（含历史未归因差额与 M1b `live-run-2026-11-24` 未返回的 210 个已放弃预留位；共 **1,018 次有逐窗记录的调用，不含未分窗计数的 `m1b-2026-11-24` w1–w3**），合并名义敞口 **28,631,730 tokens / 582 图位**。按全项目 **20 亿（2B）tokens、500 张图**硬上限：仅计已核销余量为 **1,984,299,751 tokens、150 张图**；若把未核销已放弃预留并入敞口则为 **1,971,368,270 tokens、−82 图位**（不代表当前授权继续付费）。

## 已关闭但留有残余的事项

- **M1b/11 零占位补绘（`done` 带残余风险）**：`m1b-production` 已在所有者指示下于 2026-11-24 验收关闭（[spec](specs/m1b-production.md)、[closeout](done/m1b-production/closeout.md)）：《浮生六記》1 卷 4 章已全部制作发布并在真实 Electron 试玩；89 个素材中仍有 29 个占位（第 1–3 章 `placeholder=1`），唯一阻塞为上游生图端点返回 HTTP 503 `insufficient balance`（外部计费原因）。所有者为 relay 充值后可用同一私有项目继续补绘并完成 ch1–4 零占位复验。
