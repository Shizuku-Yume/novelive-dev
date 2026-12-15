# 30: 欢迎、书库、新建作品与系列、导入作品包

**Effort:** v8-rebuild
**Blocked by:** 22, 27
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{welcome,library}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/library.spec.ts`, `packages/ui/src/features/{create,series}/**`, `tests/e2e-v8/create.spec.ts`, `packages/ui/src/features/{install}/**`, `tests/e2e-v8/install.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「2」；`.workflow/research/ux-v8-brief.md` 三.1–2、第三轮 1–2；`.workflow/research/ux-direction-v7.md` §2.1、§2.4；`.workflow/research/v8-restore-map.md`；`.workflow/research/ux-v8-brief.md` 三.3、三.15 系列；`.workflow/research/ux-direction-v7.md` §2.2–2.3；`.workflow/specs/v8-rebuild.md`「2」导入作品包；`.workflow/research/ux-direction-v7.md` §12.2、K8「安装与另存」
**Base commit:** 96b67aefcbadec21ebdd2c6799e0280e39a6ff79

- [x] 本任务由原 30、31、32 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、08
- [x] 欢迎两步：语言 4 张卡用各自语言名称，选中即时切换外壳与欢迎文案；创作 / 只游玩都进书库
- [x] 空书库三种状态（未配模型、只游玩、已配模型）的文案与按钮主次
- [x] 书库：最近打开一行；「我的工程 / 导入的作品」分页；按系列分组、按卷排序；导入的作品只标版本号；制作中卡写实际动作；作品超过 20 部才有页头搜索
- [x] 作品卡展开简介、最近阅读章，可指定可玩章进入，可发起分享；失联工程重新定位；多选批量管理、移入回收站、卸载保留存档与已读、在文件夹中显示
- [x] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [x] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [x] 新建 T1 两列：拖放与多文件列表（可移除、排序）、识别卡（格式、编码与候选、PDF 不可复制提示、真实处理阶段、取消与续办）、工程位置
- [x] 三张归属卡；系列选择对话框（左列表、右按卷的作品与共用角色；系列多时出现搜索）
- [x] 作品设置：改编方向分段（忠实 / 均衡 / 精简）、目标语言、流程预设、画风格子 120×90（自由创作为默认）
- [x] 无可用模型时转「设置 → 模型与供应商」并带返回目标与原选择（返回后的往返断言在 47）
- [x] 系列总览：按卷列出作品与共用角色、统计与顺位
- [x] 多包查验，逐包逐作列新作 / 可更新 / 当前版 / 旧版，每作显示封面与按类素材统计
- [x] 逐作勾选更新，只安装新作与选中的新版并迁移其存档；当前不重装、旧版不覆盖
- [x] 进度、取消（清半成品）、失败重试；另存为独立工程；系统双击包只提示查看
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C02、C03、C44、C04、C05、C06、C41、C42、C43；0.2.0 恢复 R:595、R:596、R:597、R:598、R:623；验收场景（实现） S06、S07、S08、S09、S11、S12、S48

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 30）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/30/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/library.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `welcome-*`、`library-*`、`library-empty-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
2. （原 31）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/30/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/create.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `import-*`、`series-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
3. （原 32）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/30/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/install.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `install-*`、`install-project-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

## Progress

- 实现：Slack `#shizuku-dots` 上的 dot4（Astra Ultra 子任务），补丁基于 `ac403cf9`，44 个文件，rebase 到 `697f94c9` 时无冲突。壳层路由、locales 登记、e2e support 夹具和 dev-bridge 测试接线都按授权扩展。
- 本机 Electron 回归（Chromium 回退路径测不出来）：在 utility 进程里，pdf.js 把运行环境判成浏览器，中文 PDF 提取不出文字，属于产品缺陷；另有截图夹具在 X11 钳制窗口尺寸时的竞态。两处都由本机 senior 修复，并新增 m4-pdf 的 utility 进程用例。
- Check after: 本机无头 Xvfb 上运行 `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && stylelint`，退出 0（vitest 1774）；完整 v8 Playwright 29/29（含 library、create、install 三份 spec）；截图 194 张，写入 `shots/`。
- 视觉复核按规格「九」在合入后单独做，和 33 一起。
- 证据：`.workflow/evidence/v8-rebuild/30/{check,suite}.log`、`acceptance-map.md`、`shots/`
- Review: waived - 逐任务代码审查改为验收对账；视觉复核合入后独立执行; user, 2026-12-14
