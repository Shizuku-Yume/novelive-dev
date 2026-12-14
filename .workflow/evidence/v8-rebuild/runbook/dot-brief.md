# v8-rebuild：Dot 接单须知

你接的是 effort `v8-rebuild` 的一张任务卡。仓库是 `Shizuku-Yume/novelive-dev`，基线以派单里的 sha 为准。所有者已批准计划，要求一次做完：不留桩、不留 TODO、不缩小范围、不做「MVP」延后。面向用户的文案、文档和任务记录用中文，遵守仓库约定。

## 先读（只读）

- 规格 `.workflow/specs/v8-rebuild.md`，尤其「How it is built」一到九节。
- 你的任务卡 `.workflow/tasks/v8-rebuild/NN-*.md`，以及卡上 `Read first` 列出的文件。
- `.workflow/standards.md`；`.workflow/decisions.md` 中 2026-12-10 之后的条目；`.workflow/CONVENTIONS.md` §2.1；`.workflow/STYLE.md`。
- 审查与追溯：
  - `.workflow/research/v8-architecture-audit.md`
  - `.workflow/research/v8-ui-kit-audit.md`
  - `.workflow/research/v8-plan-review.md`
  - `.workflow/research/v8-restore-map.md`
- 界面依据：
  - `.workflow/research/ux-v8-brief.md`（优先）
  - `.workflow/research/ux-direction-v7.md`
  - 原型 `.workflow/research/prototype-v8/`
  - 原型截图 `.workflow/evidence/agent-crew/direction-2026-12-12/shots-v8/`
  - 0.2.0 基线截图 `.workflow/evidence/agent-crew/baseline-0.2.0/`
  - 仓库根的 `DESIGN.md`

仓库约 1.1 GB，大部分是 `.workflow/evidence/` 下的截图，克隆时可以用 `--filter=blob:none`。

## 不可违反的约束

- **pi SDK 优先**：直接复用 `@earendil-works/pi-ai`、`pi-agent-core`、`pi-schema`，不重造它的循环。
- **高内聚低耦合**：
  - 导入方向按规格「一、总体分层」。
  - `player` 不依赖 creator；`ui` 只引用 `@novelive/creator/contract`。
  - 跨能力只走 `index.ts`，不新增依赖环。
  - `pnpm check:boundaries` 的违规计数只能下降。
- **界面**：
  - 只用 `packages/ui/src/kit/` 组合，只用 Token。
  - 全项目禁止系统默认滚动条。
  - 禁止：细长 `radius-full` 文字胶囊、圆点状态指示、卡片底线滑条、输入框实线聚焦描边、`font-weight: 600`。
  - 改界面文案时，四种语言同时更新。
- **不暴露内部数据**：界面和契约 DTO 里不出现原始 JSON、内部字段名、工具名、内部 ID、模型推理原文和未翻译的英文错误码。
- **不设硬上限**：不加轮次、工具次数、预算停线、存档数量等固定上限，只保留 `stall-guard` 的卡死检测。
- **不加防御性代码**：不为不可能出现的状态加保护，不加兜底重试，不加人为确认层（四戒）。
- **不做的东西**：不做旧工程兼容或迁移；不做版本历史、恢复旧版、动作撤销、对话分支。
- **只做验收项要求的东西**：门禁脚本、测试夹具和开发工具只做到验收项要求为止，不为假想的输入加固。计划外发现的问题写在交付说明里，不扩大范围。
- **问题要真正修好**：不关闭 lint 规则，不用 `as any`，不加忽略注释，不删除或弱化断言，不用 `skip`。
- **不调用真实模型供应商**：测试一律走录制回放（`NL_REPLAY=strict`），或用 `tests/e2e/support/agent-crew-w4-mock-server.ts` 起离线模型服务。只有派单写明要跑真实模型时才解密 `.workflow/secrets/`，解密办法见 `#shizuku-dots` 里的「novelive-dev 解密」帖。凭据不得出现在补丁、日志或截图里。
- **不给验收结论**：交付说明和提交信息里不写「通过 / GO / PASS / 验收通过」，只写运行了什么、看到了什么、还剩什么。由所有者签收。
- Electron 和浏览器一律在 headless 下运行（`xvfb-run -a`）。

## 交付（在派单线程里回传）

1. **补丁**：基于基线 sha 的 `git diff --binary <基线> > NN.patch`。
   - 只包含任务卡 `Files` 列出的路径，以及为通过检查必须同步修改的测试。
   - 不改 `.workflow/` 下的任何文件，任务卡和证据由主会话维护。
   - 截图和日志不放进补丁。
2. **检查输出**：
   - 任务卡 `Check` 的完整命令和末尾输出，含退出码。
   - 完整套件 `NL_REPLAY=strict pnpm check && pnpm build`，加上 `xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts` 的末尾输出和退出码。
   - 沙盒里跑不了的（例如缺图形库），写明原因和原始报错，不要假装通过。
3. **验收对账表**：任务卡里的每个行为验收项（含追溯表条目里的每个编号），都写出实现它的 `文件:行` 和断言它的测试 `文件:行`；找不到就写「缺」。合并说明和所有者签收两类不对账。
4. **计划外发现**：与本任务无关、但影响后续任务的问题，各写一行。

主会话收到补丁后，会在本机干净工作树上重跑 `Check` 和完整套件，生成证据，再做验收与视觉复核。不合格时，主会话会在原线程 @ 你，写明是哪条检查没过、实际输出是什么，请你返工。
