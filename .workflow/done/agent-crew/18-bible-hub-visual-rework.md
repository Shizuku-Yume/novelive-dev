# 18: 设定集回归 0.2.0（单行页头、无框档案、悬停行操作）

**Effort:** agent-crew
**Blocked by:** 15
**Covers:** W3
**Files:** `packages/ui/src/pages/bible/**`, `packages/ui/src/features/shared-dossier/{DossierDetail,CharacterDossierDetail,LocationDossierDetail,StyleDossierDetail,DossierAssetSection,CgIllustrationGallery,dossier-utils}.*`, `packages/ui/src/locales/**`（本任务用到的文案）
**Read first:** `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md`（一.5、三.优先级 2）；`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-design-system.md`（共享档案、Bible 各行）；基准 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/bible-characters-{light,dark}.png`；0.2.0 `packages/ui/src/pages/bible/BiblePage.module.css` 约 1783 行「档案栏内部的条目卡不再重复描边」的约定
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint` 全绿且白名单不再含本任务文件；`pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/shots xvfb-run -a pnpm exec playwright test -c playwright.parity.config.ts --grep "bible-"` → 截图写入（含 1400px 宽右缘无裁切）；`design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0` 为准复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/design-review.md` 且无未结 blocking/major (on base: 复核为「从最精致退化为最嘈杂」，见 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md` 一.5)

- [x] wire `Drawer` 与门禁白名单 from 15
- [x] 页头回到 64px 单行（标题、分类页签、范围、一个主操作「新增条目」、唤出制片、更多）；状态筛选移到左侧索引栏顶部，冲突/未核对计数并入索引栏；去掉跨页签常驻的冲突横条，只在有冲突的条目详情里出现
- [x] 档案详情无外框（透明、无圆角、无阴影，由父容器留白）；字段回到 0.2.0 的 `<dl>` 编辑版式（左标签、右正文、细分隔线），去掉每个字段的灰底小框；主标题 24/700，头像 56px
- [x] 常驻按钮收拢：档案头只留「编辑」+「交给制作组 ▾」下拉（收编找资料员/找制片/找画师/找美术监修）；素材块操作收进更多菜单；原文参考行内操作用 `.hover-row` / `.row-actions` 悬停显示
- [x] 素材上传/版本卡与插图卡的选中环、标签改公共原语，删裸 px 间距
- [x] 截图证据与复核结论放 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/`

## Progress

**Base commit:** `d515bc15c9b1916fee4a9f017a1e31a065337037`（复审对象至 `9f1a47c9`；落库前合并了 `agent-crew/integration` 的 `41aebac7`（任务 17 落地），回执在合并后的 HEAD 上重跑并覆盖）

**Check after:** 以下回执均在本分支实跑，均以 `exit=0` 结束：

- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/check-static.log`：`biome check && node scripts/check-ui-components.mjs`（23 warnings + 2 infos 均为既有项）
- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/allowlist-task18.log`：`scripts/design-guard-allowlist.json` 中 `task === 18` 条目数为 0
- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/parity.log`：`pnpm --filter @novelive/desktop build` + parity 套件 `bible-{characters,styles,sources}`（3 通过），截图写入 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/shots/`（6 张 parity 亮暗对照 + `01-07` 七张 e2e 旅程图 + 7 张在 `9f1a47c9` 上另拍的补充状态图，含 1400px 四语言页签、1100px、冲突详情、两个菜单、原文悬停）
- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/bible-hub.log`：`agent-crew-bible-hub` 相关 e2e（6 通过）
- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/suite.log`：`pnpm check:boundaries && pnpm typecheck && pnpm lint && pnpm test`（1547 单测通过）+ `pnpm --filter @novelive/desktop build` + headless `playwright test tests/e2e/agent-crew-*.spec.ts`（14 通过）
- `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/design-review.md`：视觉复核结论与逐图记录

**Review:**

- 代码复审（oracle，只读），base `d515bc15`，最终覆盖区间至 `9f1a47c9`，报告 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/review.md`。前两轮发现的 1400px 页签裁切、骨架继承隐藏筛选、筛选计数口径、素材块外框、字段标签断字、继承来源标签丢失等问题已在 `c3b38e02`/`9f1a47c9` 修复并由 e2e 覆盖；最终轮无未结 finding。
- 视觉复核（design-advisor，对照 0.2.0 基准），报告 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/design-review.md`，复核 `9f1a47c9` 下 `shots/` 全部 13 张；未结 blocking / major 项为 none。

**未决事项（全部为 design-review.md 所列 minor 与未拍到的状态）：**

1. 「画风参考图」缩略图未按声明的 16:10 渲染，实测约 138×36（`DossierDetail.module.css` 的 `.refThumb` aspect-ratio 疑被内容高度覆盖）。
2. 英文与日文下状态筛选折行；「Confirmed / 確認済み」后的角色标签掉到标题下一行；英文标签列被长词撑宽至约 145px 挤压正文。
3. 英文复数文案错误：「1 conflicts to resolve」（`locales/en/bible.json` 需 `_one`/`_other` 复数键，交 writer）。
4. 索引栏「未核对 / 冲突」计数行右对齐，建议改左对齐与筛选起点对齐。
5. 爱丽丝夹具下索引行头像为字母「爱」，档案头像为立绘，两处取图规则不一致（凛夹具已一致）。
6. `.dossierScroll` 无 `scroll-padding-top`，冲突卡被 `scrollIntoView` 拉入视野时头像顶边被面板边缘切掉。
7. 「找制片 / 问制片 / 找制片统筹」三种叫法并存，统一交 writer。
8. 素材 ⋯ 菜单与触发按钮间约 12px 竖向空隙，大于交接菜单的约 6px。
9. 素材标题按资产类型显示（画风页出现「造型 / 场景」），为数据层面表现，仅记录。
10. 截图未覆盖的状态：暗色冲突卡、原文行键盘 `:focus-within` 聚焦态、「更多 ▾」展开态、角色档案下半部分（摘要行 / 相关角色 / 出现位置）。
11. `CrewCanvasDrawer.module.css` 对档案内部类的覆盖（含 `.nl-btn-primary` 降级）仍在，需任务 20 改为显式 props（variant/showStatus/showScope/actions）并删除覆盖；本任务未改 `features/crew/**`。合并任务 17 后其 `@value` 引用的旧类名（`card`/`assetActions`/`thumbButton`/`versionActions`/`versionStatusLabel`）在本任务的重构中已改名，曾在产物里编译为不命中的 `i__const_*` 选择器；现于本侧两个 module.css 中以 `composes` 保留同名导出作为兼容锚点，使覆盖继续命中同一元素。
