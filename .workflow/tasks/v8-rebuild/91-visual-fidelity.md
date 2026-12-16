# 91: 按冻结的 v8 原型还原实际界面与常用操作

**Effort:** v8-rebuild
**Task type:** bugfix
**Blocked by:** 90
**Covers:** W3, W4
**Files:** `packages/ui/src/`, `DESIGN.md`, `tests/e2e-v8/`, `.workflow/evidence/v8-rebuild/91/`
**Read first:** `.workflow/specs/v8-rebuild.md` 界面还原、W3/W4；`.workflow/research/prototype-v8/` 的 kit.css、kit.js、screens；`.workflow/evidence/agent-crew/direction-2026-12-12/shots-v8/` 原图；`.workflow/evidence/v8-rebuild/50/mapping.tsv` 同名实拍；`DESIGN.md`
**Check:** `pnpm build && NL_SHOTS_DIR=$PWD/.workflow/evidence/v8-rebuild/91/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/{shell,library,create,settings-general,settings-crew,writer,studio,sessions,review,assets,bible,source,script,player,styles,usage-share-alerts,install}.spec.ts` → 实际用户操作不退化，按 W3 比较新旧画面（on base: RC7 `51/rc7/v8.log` 操作可跑，画面不符）

- [ ] 共享外壳、版面、表单、按钮和卡片按原型几何和材质；恢复图标主题切换、成员行与固定底部位置。
- [ ] 欢迎、空态、书库、系列、创建和安装，首次模型配置可完成并回到原操作；设置、流程、编剧预设有明确作用范围与主操作。
- [ ] 制作台优先展示需要处理的事和章节，队列、通知、会话保留具体对象；目录、插图、画风、角色、异常、重画、回看对照原型排布。
- [ ] 设定集、原文、剧本、播放器按对象组织，切换与返回保留位置；画风库、用量、导出预览使用真实素材与清单。
- [ ] 合并后一次集中取证，按同名原图核对并记录必要差异；只补缺失场景，不重跑整套回归或付费模型。

## Progress

- Check before: `426de114` 历次实拍对照：外壳全向 12px 导致工作台贴边，成员区撑开，字段灰底替代原型抬起面，角色资料与造型表情混排，制作台次要入口先于待处理。原验收只自动核对截图清单、尺寸与有效性，不能据此判断还原。
