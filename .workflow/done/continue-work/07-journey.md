# 07: 独立桌面异常旅程与请求计数

**Effort:** continue-work
**Blocked by:** None
**Covers:** W7
**Files:** tests/e2e-v8/continue-work.spec.ts，必要时 tests/e2e-v8/support/continue-work.ts
**Read first:** .workflow/specs/continue-work.md、.workflow/standards.md、DESIGN.md
**Check:** `xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/g4-decisions.spec.ts -g F23` → 既有相关用例与本项恢复行为通过（on base: passes，F23 Electron 1 项；新增故障由 W7 在集成时另验）
**Base commit:** ae489cfbed5176a666772436a4531adf90c28e7d

- [x] 按 W1/W2/W4 构造独立 Electron 入口验收，复用既有真实工程 fixture 和本地可控 HTTP 模型响应。资料员完成子助手核读后断开并自动恢复，核读/写入不重复、卡点可见；连续三次失败从会话继续，恢复后旧操作与待办消失。不要硬绑措辞、短 sleep 或依赖真实供应商。
- [x] 只交测试，不改产品；用现有 harness，输出关键步骤截图。未合入产品时对新语义应红，说明断言处。主会话在最终合并的同一代码上做 W7，不向实现方外包最终判断。

## Progress

- 通过本机 HTTP 端点在真实桌面会话中注入断流与 503，核对请求、子助手、落盘结果、历史与待办。
- Check after: 1 项通过；实机与定向检查见 `.workflow/evidence/continue-work/checks.txt`（queue、workflow、snapshot、gates、lint、build）。
- Review: pass (base ae489cfbed5176a666772436a4531adf90c28e7d, reviewer oracle)
