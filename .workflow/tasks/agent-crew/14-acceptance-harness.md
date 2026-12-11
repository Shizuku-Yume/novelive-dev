# 14: 验收基建：真实模型实跑脚本与 0.2.0 并排截图脚本

**Effort:** agent-crew
**Task type:** spike
**Blocked by:** None
**Covers:** W3, W6
**Delivers:** `playwright.real.config.ts` + `tests/e2e-real/agent-crew-real-path.spec.ts`（真实模型实跑，按 `NL_REAL_UNTIL` 停在指定阶段并输出到达阶段报告与截图）；`playwright.parity.config.ts` + `tests/e2e-parity/surfaces.spec.ts`（按界面名拍亮/暗 1400×900 截图，与 `baseline-0.2.0` 同名对照）；`tests/fixtures/real-short-book/`（原创三章短篇 TXT 与带一张插图的 EPUB）
**Files:** `playwright.real.config.ts`, `playwright.parity.config.ts`, `tests/e2e-real/**`, `tests/e2e-parity/**`, `tests/fixtures/real-short-book/**`, `package.json`（只加脚本别名）, `vitest.config.ts`/`playwright.config.ts`（只排除新目录）
**Read first:** `.workflow/specs/agent-crew.md`（W3、W4、W6、W7）；`/home/shizuku/Project/Novelive/.workflow/decisions.md`（2026-12-11 返工条目、2026-11-21 花费规则）；审计报告 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-RealPathSmoke.md`、`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-VisualCapture.md`；现有 `tests/e2e/agent-crew-w4-journey.spec.ts` 与 `tests/e2e/support/**` 的启动与隔离 profile 写法
**Check:** `set -a && . /home/shizuku/Project/Novelive/.env.local && set +a && pnpm build && NL_REAL=1 NL_REAL_UNTIL=outline NL_REAL_EVIDENCE=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/real xvfb-run -a pnpm exec playwright test -c playwright.real.config.ts` → 运行结束并写出 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/real/report.md`（逐步：动作、到达阶段、截图路径、控制台与 creator 日志摘要），对当前代码如实报告停在资料员阶段、未出现目录确认卡；以及 `pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/shots xvfb-run -a pnpm exec playwright test -c playwright.parity.config.ts --grep "crew|bible|library"` → 写出亮/暗截图与 `index.md`，文件名与 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0` 对应页一致 (on base: fails — 两个配置与 spec 尚不存在)

- [ ] 原创三章短篇（约 1500–3000 字，中文，自写，不用任何已有作品）放 `tests/fixtures/real-short-book/`；用脚本生成同内容 EPUB，第 2 章内嵌一张自绘 PNG 插图；两者都进仓库
- [ ] 实跑 spec：从干净的临时 HOME 与 `--user-data-dir` 启动（`NL_REAL_APP` 指向 AppImage 解包目录时用打包应用，否则用 `apps/desktop/out`）；**不接管 IPC、不用 mock 模型**；按 2026-12-11 决定通过设置页 UI 配好供应商（`$NL_IMAGE_BASE_URL/v1` + `$NL_IMAGE_API_KEY`）与模型分配（主/视觉 `devin-swe-2-1`、写作 `devin-swe-2`、快速 `deepseek-v4.1-flash`、图片 `gpt-image-2.6-sunburst`），Key 与地址不写进截图（遮挡输入框）、日志与报告
- [ ] 阶段：`import`（建工程进制作页）→ `outline`（目录确认卡出现）→ `visual`（首章视觉定稿画布有真实候选图）→ `chapter1`（第一章发布并进入游玩能推进 3 句）；`NL_REAL_UNTIL` 决定停在哪；每阶段截图；超时（每阶段默认 15 分钟，可配）视为失败并在报告里写清停在哪、最后一条会话内容是什么
- [ ] 报告同时检查泄漏：扫描所有可见文本，出现 JSON 片段、英文句子段落（模型推理）、内部工具名（从 `crew/tools` 注册表读出全部工具名比对）、UUID 或 `ch0004` 一类内部 ID 时逐条列出并让 spec 失败
- [ ] 可选 `NL_REAL_STOP_PROBE=1`：资料员运行中点「停止」，记录停止后 30 秒内会话时间线与 `project.db` 是否还有新增写入，作为停止验收的探针
- [ ] 截图 spec：用真实 creator + 预置工程（沿用 `agent-crew-editor-player.spec.ts` 的播种方式，不接管 IPC），按 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0` 的文件名约定拍：library、import、crew-producer、crew-writer、crew-painter、session-rail-chain、canvas-outline、canvas-illustrations、canvas-visual-finalize、member-drawer、work-settings-drawer、bible-characters、bible-styles、bible-sources、editor、editor-side-producer、player、player-side-producer、settings；每张 `-light`/`-dark`；`index.md` 列出新图与 0.2.0 对应图的并排路径（0.2.0 没有对应页的写明「无基准，按 DESIGN.md」）
- [ ] 两个新配置不进入 `pnpm test`、`pnpm test:e2e` 默认集合；`package.json` 增加 `test:real`、`test:parity` 别名
