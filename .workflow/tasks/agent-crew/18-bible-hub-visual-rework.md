# 18: 设定集回归 0.2.0（单行页头、无框档案、悬停行操作）

**Effort:** agent-crew
**Blocked by:** 15
**Covers:** W3
**Files:** `packages/ui/src/pages/bible/**`, `packages/ui/src/features/shared-dossier/{DossierDetail,CharacterDossierDetail,LocationDossierDetail,StyleDossierDetail,DossierAssetSection,CgIllustrationGallery,dossier-utils}.*`, `packages/ui/src/locales/**`（本任务用到的文案）
**Read first:** `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md`（一.5、三.优先级 2）；`/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/audit-design-system.md`（共享档案、Bible 各行）；基准 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0/bible-characters-{light,dark}.png`；0.2.0 `packages/ui/src/pages/bible/BiblePage.module.css` 约 1783 行「档案栏内部的条目卡不再重复描边」的约定
**Check:** `pnpm check:boundaries && pnpm typecheck && pnpm lint` 全绿且白名单不再含本任务文件；`pnpm build && NL_SHOTS_DIR=/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/shots xvfb-run -a pnpm exec playwright test -c playwright.parity.config.ts --grep "bible-"` → 截图写入（含 1400px 宽右缘无裁切）；`design-advisor` 以 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/baseline-0.2.0` 为准复核，结论写 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/design-review.md` 且无未结 blocking/major (on base: 复核为「从最精致退化为最嘈杂」，见 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/audit-2026-12-11/design-review.md` 一.5)

- [ ] wire `Drawer` 与门禁白名单 from 15
- [ ] 页头回到 64px 单行（标题、分类页签、范围、一个主操作「新增条目」、唤出制片、更多）；状态筛选移到左侧索引栏顶部，冲突/未核对计数并入索引栏；去掉跨页签常驻的冲突横条，只在有冲突的条目详情里出现
- [ ] 档案详情无外框（透明、无圆角、无阴影，由父容器留白）；字段回到 0.2.0 的 `<dl>` 编辑版式（左标签、右正文、细分隔线），去掉每个字段的灰底小框；主标题 24/700，头像 56px
- [ ] 常驻按钮收拢：档案头只留「编辑」+「交给制作组 ▾」下拉（收编找资料员/找制片/找画师/找美术监修）；素材块操作收进更多菜单；原文参考行内操作用 `.hover-row` / `.row-actions` 悬停显示
- [ ] 素材上传/版本卡与插图卡的选中环、标签改公共原语，删裸 px 间距
- [ ] 截图证据与复核结论放 `/home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task18/`
