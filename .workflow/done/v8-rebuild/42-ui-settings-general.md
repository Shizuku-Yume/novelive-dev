# 42: 设置：通用、模型与供应商、制作组与流程、创作默认、编剧预设

**Effort:** v8-rebuild
**Blocked by:** 25, 27
**Covers:** W3, W4
**Files:** `packages/ui/src/features/{settings}/**`, 对应 `packages/ui/src/locales/*/` 命名空间, `packages/ui/src/kit/**`（只增补缺失原语并同步 `DESIGN.md`）, `tests/e2e-v8/settings-general.spec.ts`, `tests/e2e-v8/settings-crew.spec.ts`, `packages/ui/src/features/{writer}/**`, `tests/e2e-v8/writer.spec.ts`
**Read first:** `.workflow/specs/v8-rebuild.md`「9」；`.workflow/research/ux-v8-brief.md` 三.13、第三轮 3；`.workflow/research/ux-direction-v7.md` §10.1、§10.4；0.2.0 `packages/ui/src/pages/settings/models/*`（main）；`.workflow/research/v8-restore-map.md`；`.workflow/research/ux-direction-v7.md` §10.1–10.2；`.workflow/specs/v8-rebuild.md`「9」编剧预设；`.workflow/research/ux-v8-brief.md` 三.14；`.workflow/research/ux-direction-v7.md` §10.3、K7 C33–C37
**Base commit:** b8801f61ccefeda9c215aa9bf5c66c705518789e

- [x] 本任务由原 42、43、44 合并而成（2026-12-14 计划修订），以下各项与 `## Check` 全部完成才算完成
- [x] wire kit 原语、外壳路由登记与 `tests/e2e-v8/support/` 工程夹具 from 05、06、08
- [x] T2：左列分组导航（通用、模型与供应商、制作组、制作、其他），右列表单最宽 760，0.2.0 标签 / 控件行；页头搜索图标与 Ctrl+K
- [x] 模型与供应商：多供应商、接入点格式三选一（不显示兼容模式）、接口地址、掩码 Key 可替换、测试连接走真实请求、保存 / 还原；从接口获取（搜索多选）、手动添加、补全信息；能力标识；五个槽位跨供应商选择，能力不符写明原因，逐槽测试；从新建作品转来时显示返回横幅
- [x] 通用：界面语言、主题、关闭窗口行为（每次询问 / 最小化到托盘 / 退出）、配置损坏时的恢复入口；游玩偏好；桌面通知四开关与提示音；关于（检查更新、开源许可、第三方许可、源代码）
- [x] 真实入口 E2E：真实 Electron + 真实 creator + 离线模型，不接管 IPC，断言重新读取后的数据
- [x] 只用 kit 组合；缺原语时补进 kit 并更新 DESIGN.md；四种语言文案齐全；零原始 JSON、内部字段与英文错误码
- [x] 七个职务页：模型与快速模型（画师另有差分快速模型）、逐工具许可、只读内置提示与追加要求、流程职责；显示来源与生效轮
- [x] 制作流程：预设（默认 / 全自动 / 精修 / 自存，改过未另存显示自定义）、逐步启用 / 门禁 / 停顿 / 职务 / 模型 / 返修 / 失败处理（只列允许项）、自定义检查；高级参数（文本并发、同时出图数、生图失败重试数、后处理、放大档位）
- [x] 创作默认：改编方向、目标语言、演出密度、改编要求、输出分辨率、流程预设、忠实度检查、文风审稿
- [x] 作品设置：有全局来源的字段用 `FollowGlobalField`；作品名称、主色（清空回派生）、自定义标记（CSS 与逐字选项）、分范围规则（全组 / 职务 / 章节）、画风参考用各自控件
- [x] T2 三列：预设列表（新建、复制、删除、设为默认、导入、导出）、提示块管理器（拖动、启用、名称、角色、位置与深度，选中就地编辑）、采样与试写
- [x] 列顶分段「落笔 / 备料 / 正则」：备料勾选只读工具；正则逐行编辑名称、匹配、标志、替换、作用范围、启用并可排序；独立正则 JSON 导入
- [x] 文风说明与输出约束；试写走真实请求，正则页显示替换前后对照，校验问题给出可读位置；导入错误指出位置，不显示原始文件内容
- [x] 落实 `.workflow/research/v8-restore-map.md` 中归本任务的条目，每条都有对应断言（跨屏场景（需要本任务尚未依赖的 feature）只实现本屏部分，端到端断言在 47）：C 项 C26、C27、C31、C06、C07、C13、C28、C29、C30、C32、C33、C34、C35、C36、C37；行为规则 B03、B04；0.2.0 恢复 R:602、R:603、R:604、R:605、R:606、R:607；验收场景（实现） S09、S10、S16、S17、S18、S19、S23

## Check

下面各条按顺序全部执行，逐条保留退出码，任何一条失败即不通过。完整套件（`NL_REPLAY=strict pnpm check && pnpm build`）落地前只跑一次，各条里重复的这一前缀可以省略；其余部分（打包与解包、真实 Electron、默认与 v8 两套 Playwright、`rg` 检查、证据汇总）一条都不能省。多组截图写进同一目录时屏名不得重复。

1. （原 42）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/42/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/settings-general.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `settings-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
2. （原 43）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/42/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/settings-crew.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `settings-role-*`、`settings-workflow-*`、`work-settings-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)
3. （原 44）`NL_REPLAY=strict pnpm check && pnpm build && NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/42/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/writer.spec.ts` → 行为断言全绿，截图按 1280×800 / 1440×900 / 1920×1080 × 亮暗写入；视觉复核不在窗口内做，由主会话合入后独立执行，对照 v8 原型的 `writer-preset-*` 同名截图与 0.2.0 基线（规格「九」） (on base: fails：`playwright.v8.config.ts` 与 spec 尚不存在)

## Progress

- 实现：新 dot3（Slack `#shizuku-dots`，Astra Ultra 独立子任务），`42.patch`（基线 `471dee4d`），42 个文件，零 creator 改动。5 处 creator 契约限制均诚实标明并记入 `runbook/followups.md`。
- 本机真实 Electron 验收由 `Fix42Electron` 修复三处问题：（1）`V8Shell.module.css` 为 `.sidebar`/`.navigation`/`.currentWork` 补 `overflow: hidden` 并在 `max-height: 600px` 收紧行高，消除矮窗下 `<a href="#/settings">` 遮挡队列槽；（2）`writer/api.ts` 延迟 `revokeObjectURL`、Electron 主进程加 `.json` `will-download` 过滤、`onStudio` 提供 Electron/Web 统一 `download` 适配；（3）`shell.spec.ts` 主导航断言更新为 `书库 + 设置`。
- Check after: 729d3264d66d6f5961491d24cba45f14621b9849 — `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && stylelint` 退 0（vitest 1795/1795）；完整真实 Electron v8 E2E **46/46 全绿**，644 张三档亮暗截图写入 `.workflow/evidence/v8-rebuild/42/shots/`。
- Review: waived — 现任务代码审查改为验收对账；独立视觉复核随后由新 `design-advisor` 执行。
