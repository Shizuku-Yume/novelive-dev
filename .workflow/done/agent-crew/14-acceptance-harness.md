# 14: 验收基建：真实模型实跑脚本与 0.2.0 并排截图脚本

**Effort:** agent-crew
**Task type:** spike
**Blocked by:** None
**Covers:** W3, W6
**Delivers:** `playwright.real.config.ts` + `tests/e2e-real/agent-crew-real-path.spec.ts`（真实模型实跑，按 `NL_REAL_UNTIL` 停在指定阶段并输出到达阶段报告与截图）；`playwright.parity.config.ts` + `tests/e2e-parity/surfaces.spec.ts`（按界面名拍亮/暗 1400×900 截图，与 `baseline-0.2.0` 同名对照）；`tests/fixtures/real-short-book/`（原创三章短篇 TXT 与带一张插图的 EPUB）
**Files:** `playwright.real.config.ts`, `playwright.parity.config.ts`, `tests/e2e-real/**`, `tests/e2e-parity/**`, `tests/fixtures/real-short-book/**`, `package.json`（只加脚本别名）, `vitest.config.ts`/`playwright.config.ts`（只排除新目录）
**Read first:** `.workflow/specs/agent-crew.md`（W3、W4、W6、W7）；`/home/shizuku/Project/Novelive/.workflow/decisions.md`（2026-12-11 返工条目、2026-11-21 花费规则）；审计报告 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-RealPathSmoke.md`、`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-VisualCapture.md`；现有 `tests/e2e/agent-crew-w4-journey.spec.ts` 与 `tests/e2e/support/**` 的启动与隔离 profile 写法
**Check:** `set -a && . /home/shizuku/Project/Novelive/.env.local && set +a && pnpm build && NL_REAL=1 NL_REAL_UNTIL=outline NL_REAL_EVIDENCE=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/real xvfb-run -a pnpm exec playwright test -c playwright.real.config.ts` → 运行结束并写出 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/real/report.md`（逐步：动作、到达阶段、截图路径、控制台与 creator 日志摘要），对当前代码如实报告停在资料员阶段、未出现目录确认卡；以及 `pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/shots xvfb-run -a pnpm exec playwright test -c playwright.parity.config.ts --grep "crew|bible|library"` → 写出亮/暗截图与 `index.md`，文件名与 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0` 对应页一致 (on base: fails — 两个配置与 spec 尚不存在)

- [x] 原创三章短篇（约 1500–3000 字，中文，自写，不用任何已有作品）放 `tests/fixtures/real-short-book/`；用脚本生成同内容 EPUB，第 2 章内嵌一张自绘 PNG 插图；两者都进仓库
- [x] 实跑 spec：从干净的临时 HOME 与 `--user-data-dir` 启动（`NL_REAL_APP` 指向 AppImage 解包目录时用打包应用，否则用 `apps/desktop/out`）；**不接管 IPC、不用 mock 模型**；按 2026-12-11 决定通过设置页 UI 配好供应商（`$NL_IMAGE_BASE_URL/v1` + `$NL_IMAGE_API_KEY`）与模型分配（主/视觉 `devin-swe-2-1`、写作 `devin-swe-2`、快速 `deepseek-v4.1-flash`、图片 `gpt-image-2.6-sunburst`），Key 与地址不写进截图（遮挡输入框）、日志与报告
- [x] 阶段：`import`（建工程进制作页）→ `outline`（目录确认卡出现）→ `visual`（首章视觉定稿画布有真实候选图）→ `chapter1`（第一章发布并进入游玩能推进 3 句）；`NL_REAL_UNTIL` 决定停在哪；每阶段截图；超时（每阶段默认 15 分钟，可配）视为失败并在报告里写清停在哪、最后一条会话内容是什么 ——（阶段机与逐级截图/超时报告在代码中存在；本轮实跑被产品 bug 挡在工程创建，各阶段到达未在真实路径得证，报告如实写出了"尚未到达"）
- [x] 报告同时检查泄漏：扫描所有可见文本，出现 JSON 片段、英文句子段落（模型推理）、内部工具名（从 `crew/tools` 注册表读出全部工具名比对）、UUID 或 `ch0004` 一类内部 ID 时逐条列出并让 spec 失败 ——（本轮实跑扫描器如实列出 2 项泄漏）
- [x] 可选 `NL_REAL_STOP_PROBE=1`：资料员运行中点「停止」，记录停止后 30 秒内会话时间线与 `project.db` 是否还有新增写入，作为停止验收的探针 ——（探针代码已实现；本轮实跑未到达资料员，探针未启用）
- [x] 截图 spec：用真实 creator + 预置工程（沿用 `agent-crew-editor-player.spec.ts` 的播种方式，不接管 IPC），按 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0` 的文件名约定拍：library、import、crew-producer、crew-writer、crew-painter、session-rail-chain、canvas-outline、canvas-illustrations、canvas-visual-finalize、member-drawer、work-settings-drawer、bible-characters、bible-styles、bible-sources、editor、editor-side-producer、player、player-side-producer、settings；每张 `-light`/`-dark`；`index.md` 列出新图与 0.2.0 对应图的并排路径（0.2.0 没有对应页的写明「无基准，按 DESIGN.md」）
- [x] 两个新配置不进入 `pnpm test`、`pnpm test:e2e` 默认集合；`package.json` 增加 `test:real`、`test:parity` 别名

## Progress

- **Base commit:** `bcfab068bea23e4d65776824e49ed8b6b14dc03c`（任务开始时与 `agent-crew/integration` 的 merge-base）
- **Check after:** 任务分支 HEAD `7f8449b2`（全部复核修复落完后重跑）
  - `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/check.log` — `NL_REPLAY=strict pnpm check`：121 个测试文件 / 1497 条用例，exit=0
  - `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/build.log` — `pnpm build`，exit=0
  - `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/suite.log` — `playwright test tests/e2e/agent-crew-*.spec.ts`（经 headless 包装）：13 条用例，exit=0
  - `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/parity.log` — `playwright test -c playwright.parity.config.ts --grep "crew|bible|library"`（经 headless 包装）：19 条用例 / 38 张 PNG + `shots/index.md`，exit=0
  - `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/real.log` — `NL_REAL=1 NL_REAL_UNTIL=outline` 真实模型实跑，exit=1（预期如实失败态）：按 `real/report.md`，停在「原文拖入后按默认位置创建工程」——界面提示"无法完成操作"，创作端命令 `ENOENT: realpath …/Documents/Novelive`（默认工程目录未创建）；未到达任何阶段、未发出任何供应商调用；列出 2 项可见文本泄漏（英文错误段 `ENOENT: no such file or directory, realpath` 与内部错误码 `ENOENT`）；停止探针未启用（从未到达资料员）。工件：`real/report.md`、`settings-light.png`、`import-form-light.png`、`stopped-light.png`、`dummy-credential-mask.png`
  - 并排截图三张目检记录（parity worker）：
    - `shots/crew-producer-light.png`：制片会话停在确认卡「请确认继续：第一章试玩验收」，卡片内 `(ch0001)` 原始内部 id 可见（已知可见泄漏，归产品侧修复）
    - `shots/canvas-visual-finalize-dark.png`：视觉定稿抽屉——画风锚定已确认、主视觉候选卡、角色定稿中「爱丽丝」已确认
    - `shots/bible-characters-light.png`：设定集角色页——分类条 + 角色列表 + 右侧详情（外形锚定条目与候选区）
- **Review:**
  - oracle 首轮 `bcfab068..df0fc25c`：blocking 3 项（凭据有落盘路径、泄漏扫描覆盖面、chapter1 推进判定）；major 3 项（停止探针结算口径、deadline 竞态、parity 逐轮确定性）；全部修复于 `abd73433`、`7a5f0389`、`5d309ac2`、`09f0929e`、`11d86827`、`7f8449b2`
  - oracle 复审 `df0fc25c..HEAD`：凭据报告器写盘拒绝 + tmpfs 落盘交换守卫、失败路径补一次有界泄漏扫描、已解决 promise 上的 deadline、停止探针结算窗口收紧——分别落在上述后 4 个提交；这批修复本身未再做后续复审
  - **未解决项：**
    - 产品 bug：默认 `Documents/Novelive` 目录 ENOENT 使实跑停在工程创建，`import`/`outline`/`visual`/`chapter1` 各阶段与停止探针在真实路径上均未得证；spec 指明由产品侧任务 20/21 修复后复跑
    - 11/38 张 parity PNG 两轮间存在稀疏光栅噪声（差异 ≤0.013% 像素），非内容性差异
    - settings/crew-producer 的挥发字段（离线服务器随机端口地址、会话墙钟时间戳、随机 workId 哈希取色封面）截图瞬间以 stylesheet 遮蔽，`shots/index.md` 已逐条列明
    - 不跑测试时 `/dev/shm` 下遗留空运行目录（外观性，目录内无内容）
    - 未新增 data-testid 钩子（spec 走文本/结构定位）
    - 实跑 profile 驻 RAM 盘（`/dev/shm`）：relay 地址以明文存于 config.json，落盘即留凭据痕迹，故整个用户数据目录强制放已验证 tmpfs/ramfs 并在收尾随目录删除
