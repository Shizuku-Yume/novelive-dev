# 91: 按冻结的 v8 原型还原实际界面与常用操作

**Effort:** v8-rebuild
**Task type:** bugfix
**Blocked by:** 90
**Covers:** W3, W4
**Files:** `packages/ui/src/`, `apps/desktop/src/main/index.ts`, `DESIGN.md`, `docs/ux.md`, `tests/e2e-v8/`, `tests/e2e/m4-window-state.spec.ts`, `tests/e2e-real/agent-crew-real-path.spec.ts`, `tests/e2e-real/real-audit.ts`, `.workflow/evidence/v8-rebuild/91/`
**Read first:** `.workflow/specs/v8-rebuild.md` 界面还原、W3/W4；`.workflow/research/prototype-v8/` 的 kit.css、kit.js、screens；`.workflow/evidence/agent-crew/direction-2026-12-12/shots-v8/` 原图；`.workflow/evidence/v8-rebuild/50/mapping.tsv` 同名实拍；`DESIGN.md`
**Check:** `pnpm build && NL_SHOTS_DIR=$PWD/.workflow/evidence/v8-rebuild/91/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/{shell,library,create,settings-general,settings-crew,writer,studio,sessions,review,assets,bible,source,script,player,styles,usage-share-alerts,install}.spec.ts` → 实际用户操作不退化，按 W3 比较新旧画面（on base: RC7 `51/rc7/v8.log` 操作可跑，画面不符）
**Base commit:** 6a69df5d9701928b76ce201913289609fca05ff1

- [x] 共享外壳、版面、表单、按钮和卡片按原型几何和材质；恢复图标主题切换、成员行与固定底部位置。
- [x] 欢迎、空态、书库、系列、创建和安装，首次模型配置可完成并回到原操作；设置、流程、编剧预设有明确作用范围与主操作。
- [x] 制作台优先展示需要处理的事和章节，队列、通知、会话保留具体对象；目录、插图、画风、角色、异常、重画、回看对照原型排布。
- [x] 设定集、原文、剧本、播放器按对象组织，切换与返回保留位置；画风库、用量、导出预览使用真实素材与清单。
- [x] 合并后一次集中取证，按同名原图核对并记录必要差异；只补缺失场景，不重跑整套回归或付费模型。

## Progress

- Check before: `426de114` 历次实拍对照：外壳全向 12px 导致工作台贴边，成员区撑开，字段灰底替代原型抬起面，角色资料与造型表情混排，制作台次要入口先于待处理。原验收只自动核对截图清单、尺寸与有效性，不能据此判断还原。
- 追加实用性核验：默认窗口原为 1080×720，小于最小截图档；首次按工作区开到不超过 1440×900，保留已存尺寸。档案文本与变化、例句分栏。补测 `pnpm exec playwright test tests/e2e/m4-window-state.spec.ts` 及 1080×720 角色资料。
- Check after: `pnpm build`、类型、lint、模块边界通过。按同一清单分组用独立 Xvfb 跑 Electron，修正后仅补受影响场景；连同控件、文案、原文对照与跨章回归，去重 55 项通过，窗口另 2 项通过。证据 `91/checks.log`、`91/window.log`、`91/comparison.html`（88 屏 × 3 尺寸 × 亮暗）。
- RC8 解包实跑：离线供应商、原创 TXT、发布、逐一打开 11 个会话含折叠历史、试玩 3 句并保存，见 `91/offline-smoke/txt-o7icXP/report.json`。无付费请求。单张候选详情不再跨图提交，画法随分析结果更新；等待下一章时选中的立绘不会带入新章。
- Review: pass (base 6a69df5d9701928b76ce201913289609fca05ff1, reviewer oracle)
- 设计复核按同名图分入口与配置、制作与审阅、设定与游玩三组。实装与原型的状态及操作差异见 `51/owner-review.md`。所有者签收仍由 51 记录。
