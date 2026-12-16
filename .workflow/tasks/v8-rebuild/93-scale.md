# 93: 统一界面密度、阅读列与空态位置

**Effort:** v8-rebuild
**Blocked by:** 92
**Task type:** bugfix
**Covers:** W3
**Files:** `packages/ui/src/`, `tests/e2e-v8/`, `DESIGN.md`, `.workflow/evidence/v8-rebuild/93/`
**Read first:** `DESIGN.md` 版面与排版、`92/shots/` 工作流与预设、`91/shots/` 书库与工作台
**Check:** `pnpm build && xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/{library,settings-general,settings-crew,writer}.spec.ts` → 核对空书库、设置切换和工作流，比较普通与大窗排版 (on base: RC8/RC9 操作通过，RC9 所有者大屏实测通用与制作流程排版不一，空页主体错位)

- [ ] 统一全局常规与宽屏字号和控件层级，不按路由缩放，不改变游玩正文设置。
- [ ] 通用、职务、制作流程、编剧、供应商、角色模型、作品设置共用外边界、分组、行高与内边距；窄窗仍可操作。
- [ ] 标准页、工作台按模板对齐标题和内容；检查制作、编辑、审阅、设定、用量、队列、导入与分享、会话和二级页。
- [ ] 整页空态以可用区域统一定位，保留书库七人形象；区内无结果不占整屏。
- [ ] 真实 Electron 横向对比多尺寸，包含约 2040×1140 的大窗，打包复验。

## Progress

- Check before: `91/checks.log`、`92/checks.log` 和所有者 RC9 同窗截图。通用行最小高 57，流程 44，表单主列固定 760，空书库按剩余空间排版，公共空态却用视口顶距，供应商再叠加外层居中。
