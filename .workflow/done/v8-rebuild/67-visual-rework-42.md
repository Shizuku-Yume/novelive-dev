# 67: 42 视觉复核返工：模型与供应商布局与获取弹窗、编剧预设排版、页头保存统一、FollowGlobalField 对比度、流程与职务可读性

**Effort:** v8-rebuild
**Blocked by:** 42
**Covers:** W3
**Files:** `packages/ui/src/features/{settings,writer}/**`、`packages/ui/src/kit/**` 中直接相关原语（`ExpandableSearch.module.css`、`SegmentedTabs.module.css`、`FollowGlobalField*`、`KvRow`、`Toast` 去重；同步 `DESIGN.md`）、对应 `packages/ui/src/locales/*/{settings,writer,kit}.json`、`tests/e2e-v8/{settings-general,settings-crew,writer}.spec.ts`（仅 DOM/按钮位变化时同步定位，不放宽断言）
**Read first:** `.workflow/evidence/v8-rebuild/42/independent-review.md`；`DESIGN.md`；`.workflow/research/ux-v8-brief.md`
**Base commit:** e67065fe76444ce24dddbc0c1015ac7bf366c3e1

- [x] blocking R1：放宽 `Models` 容器不再锁死在 760px `ReadingColumn`，将 `供应商 | 角色模型` 切换与 `variant="primary"` 主按钮 `+ 添加供应商` 收进 `CompactHeader`；修「从接口获取」`Modal size="picker"` 内边距、双栏分隔与逐项文本/图片切换；在 `ExpandableSearch.module.css` 屏蔽 `::-webkit-search-cancel-button` 消除双 `×`
- [x] blocking R2：编剧预设左列块标题左对齐；`SegmentedTabs.module.css` 补 `width: fit-content; align-self: flex-start` 消除纵排撑满拉空；预设名与 `落笔 | 备料 | 正则` 标签固定在内容区顶栏不随正文滚出；精简正则卡并左对齐「导入正则」；备料工具补中文用途说明，且保存主按钮统一留在页头不跳底
- [x] major R3：各设置页底部 `<Save />` 统一迁入 `CompactHeader` 右侧作为唯一主操作（有未保存改动时启用，另配轻量还原），消除 1280 底缘裁切与卡间腰斩
- [x] major R4：修 `FollowGlobalField` `.value` 颜色使亮/暗双主题对比度均 `≥ 4.5:1`（WCAG AA），收齐右缘避免括号内容造成锯齿错位；`Creation.tsx` 的「自定义标记」去掉伪造的「跟随全局 (0)」
- [x] major R5：`Workflow.tsx` 修正「自定义」标签对齐、为展开表单加 inset 边界与箭头翻转、补齐顶部门禁总览与 `SortableList` 排序；`Role.tsx` 与备料补工具中文用途说明、标题加 `RoleAvatar`、编剧职务页直接露出编剧预设选择
- [x] major R6：`Models.tsx` 角色模型 5 行对齐不因图片测试换行错位，每槽补对应制作组职务说明；供应商列表补缺密钥/错地址警示标，图片模型补「质量」，未知上下文标明「上下文未知 · 请在编辑中填写」，统一用「文本」不混用「文字」
- [x] minor R7：能顺手做的一起关闭（存储行改 `ListRow`、游玩偏好补单位/滑杆与术语统一、画风参考避纯黑并补「自由创作」、规则补范围筛选并折叠新增表单、`Textarea` 行传 `KvRow align="start"`、`Toast` 去重），未做项说明理由

## Check

1. `NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries && pnpm exec stylelint "packages/ui/src/**/*.css"` → 退出 0
2. `NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/67/shots <headless> pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/settings-general.spec.ts tests/e2e-v8/settings-crew.spec.ts tests/e2e-v8/writer.spec.ts` → 全绿，三档亮暗截图写入
3. 换一个新的 `design-advisor`，用 67 的截图对照 `42/independent-review.md` 逐条复查，所有 blocking 和 major 都关闭（结论写到 `.workflow/evidence/v8-rebuild/67/recheck.md`）

## Progress

- Check after: 784df93e — 严格检查 1795/1795，构建、边界与样式通过；设置与预设 Electron 3/3，120 张截图。合入前 typecheck、四语、构建及 Electron 3/3（67/integrated.log）。
- Review: waived - 按指定关口集中审查，独立视觉复检 Recheck67 二次核验三项均通过（67/recheck.md）; user, 2026-12-15
