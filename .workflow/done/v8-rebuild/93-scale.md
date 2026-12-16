# 93: 统一界面密度、阅读列与空态位置

**Effort:** v8-rebuild
**Blocked by:** 92
**Task type:** bugfix
**Covers:** W3
**Files:** `packages/ui/src/`, `packages/format/src/model/`, `packages/creator/src/infra/import/parsers/txt/structure.ts`, `tests/unit/ui-format.test.ts`, `tests/e2e-v8/`, `DESIGN.md`, `.workflow/evidence/v8-rebuild/93/`
**Read first:** `DESIGN.md` 版面与排版、`92/shots/` 工作流与预设、`91/shots/` 书库与工作台
**Check:** `pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/{library,settings-general,settings-crew,writer}.spec.ts` → 核对空书库、设置切换和工作流，比较普通与大窗排版 (on base: RC8/RC9 操作通过，RC9 所有者大屏实测通用与制作流程排版不一，空页主体错位)
**Base commit:** af6b13886efd85fb1d7288629585f965fa85bfeb

- [x] 统一全局常规与宽屏字号和控件层级，不按路由缩放，不改变已保存的游玩正文字号。
- [x] 通用、职务、制作流程、编剧、供应商、角色模型、作品设置共用外边界、分组、行高与内边距；窄窗仍可操作。
- [x] 标准页、工作台按模板对齐标题和内容；检查制作、编辑、审阅、设定、用量、队列、导入与分享、会话和二级页。
- [x] 整页空态以可用区域统一定位，保留书库七人形象；区内无结果不占整屏。
- [x] 真实 Electron 横向对比多尺寸，包含 2040×1140 的大窗，打包复验。

## Progress

- Check before: `91/checks.log`、`92/checks.log` 和所有者 RC9 同窗截图。通用行最小高 57，流程 44，表单主列固定 760，空书库按剩余空间排版，公共空态却用视口顶距，供应商再叠加外层居中。
- Check after: `pnpm build` 通过，按文件隔离 Xvfb 跑 `playwright.v8.config.ts` 的 library、settings-general、settings-crew、writer 全部通过；含其他页面共 47 个 Electron 场景通过。`scale.spec.ts` 在 1280×800 与 2040×1140 同一窗口比较设置标题、正文、行距与四个空态中心。另验宽高分界点、1440×900、1920×1080；重拍原有 157 个状态的三档亮暗图。见 `93/checks.log`、`93/compare-1.jpg` 至 `93/compare-4.jpg`、`93/shots/`。
- 横向检查：设置表单列距、编辑行、工具开关、保存反馈、提示块尾列；制作台及原文重复章号、作品导航、审阅次操作、插图说明宽度、重画页头和展开网格；设定集分段、参考资料与截止范围；存档槽位、游玩字号和整页/局部空态。制作流程与通用单行最小高同为 56px，宽屏 64px。保留原文窄阅读列、媒体比例及独立滚动。
- `pnpm typecheck`、`pnpm lint`、`pnpm check:boundaries`、变更样式 Stylelint、设置/会话/编剧四语检查通过；控件、设计、格式和 TXT 导入单测 243 项通过。RC10 解包运行从导入到发布，离线模型试玩推进 3 次并回读进度，见 `93/offline-smoke/txt-0nTUW8/report.json`。
- 复核补充：目录只省略和实际顺位重复的章号，保留调序前的原题；导入与 UI 共用已有的数字解析。应用完重画候选后按整列定位空页；供应商连接保存回执与行内按钮相邻。
- Review: pass (base af6b13886efd85fb1d7288629585f965fa85bfeb, reviewer oracle)
