# Task 65 独立设计复检报告

复检基准：`.workflow/evidence/v8-rebuild/35/independent-review.md`、`DESIGN.md`、v8 原型与 0.2.0 基线。  
复检对象：`.workflow/evidence/v8-rebuild/65/shots/` 全量 132 张真 Electron 实测截图（22 屏 × `1280` / `1440` / `1920` × `light` / `dark`），并核对 `/home/shizuku/Project/Novelive-worktrees/v8-65` 对应源码。

## 一、R1–R8 逐项复检结论

| 编号 | 原严重度 | 复检状态 | 核查证据（已逐张检视 1280 / 1440 / 1920 × light / dark） | 核查说明 |
| --- | --- | --- | --- | --- |
| **R1** | blocking | **已关闭** | `redraw-failed-{1280,1440,1920}-{light,dark}.png`、`redraw-expanded-{1280,1440,1920}-{light,dark}.png` | ① `redraw-failed` 中失败卡「剧情插画 · 2」的「保留当前图」与邻卡「剧情插画 · 5」两张图在三档宽度与亮暗主题下均严格同宽同高，无整行撑高与底部死白（`CandidateCompare.module.css:166-178`）。② `redraw-expanded` 改为单张通栏 `<Card>`（`Compare.tsx:307` `layout="single"`），无半屏/三分之二屏留白；删除底部溢出 `<ZoomImage>`，三档宽度均完整落在一屏内；页头右侧已补「返回全部候选」，详情卡头已去除「使用位置 >」。 |
| **R2** | blocking | **已关闭** | `review-illustrations-{1280,1440,1920}-{light,dark}.png`、`revisit-import-{1280,1440,1920}-{light,dark}.png`、`redraw-{1280,1440,1920}-{light,dark}.png`、`redraw-options-{1280,1440,1920}-{light,dark}.png`、`redraw-candidate-source-{1280,1440,1920}-{light,dark}.png` | ① `Illustrations.tsx:53-114` 按自然宽高比分组，横向原书插图（插图 1–4）用 `scene`（240×135）、竖向人物插图（插图 5–6）用 `portrait`（180×240），人物头部与全身完整保留。② `Tile.module.css:38-45` 已为 `redraw`、`thumb`、`cover` 与 `strip[data-strip-aspect="cast"]` 补齐 `object-position: top`，`Rework.tsx:495-500` 为角色/表情「基于候选修改」传入 `stripAspect="cast"`，立绘与表情在三屏均无削头。 |
| **R3** | major | **已关闭** | `review-characters-{1280,1440,1920}-{light,dark}.png`、`revisit-characters-{1280,1440,1920}-{light,dark}.png`、`revisit-look-impact-{1280,1440,1920}-{light,dark}.png`、`revisit-outline-{1280,1440,1920}-{light,dark}.png`、`revisit-exclusion-{1280,1440,1920}-{light,dark}.png` | ① `Visual.tsx:600-633` 已改用 `cell="portrait"` / `variant="portrait"`（180×240），脸部与服装细节清晰；实测 `候选 1/2/3` 四周的深灰边来自 E2E 模拟生图夹具 `tests/e2e-v8/support/pictures.ts:30-46` 对透明画布执行 `.extend({ top: 128, bottom: 128, left: 158, right: 158, background: '#00000000' })`（模拟真实透明立绘边距），非 UI 渲染缺陷。② 左列已拆为加粗角色名 + 截断副行，主列以 `<KvRow>` 排布「身份 / 外貌 / 造型说明 / 美术监修」，消除三处重复。③ `revisit-look-impact` 展开 `<Impact>` 后页头隐藏「查看影响」，整页唯一主按钮为「只采用新依据，保留现有画面」；`revisit-outline` 与 `revisit-exclusion` 页头统一为唯一主按钮「应用修改」。 |
| **R4** | major | **已关闭** | `review-visual-*`、`revisit-visual-*`、`revisit-library-*`、`review-characters-*`、`revisit-characters-*`、`redraw-*`、`redraw-options-*`、`redraw-candidate-source-*`、`review-illustrations-*`（均含 1280 / 1440 / 1920 × light / dark） | ① 「不要的写法」与「重画原因」均已改用 kit `<Chip>`（含移除 `×` 与选中高亮态 `active`）。② 底部永久通栏输入框已收敛为 `+ 添加排除词` 芯片触发与 `带意见重出候选` 紧凑按钮；暗色下像素核查确认 `revisit-visual-1440-dark.png`「画风描述」底色为纯 `#18181c`（透明无矩形底块）。③ 原书插图「分类与说明」已迁入 `<TileActions>` 悬停/聚焦浮现，去除 6 遍重复幽灵按钮。④ 右上角状态标已统一替换为 kit `<StatusTag>`（`待确认` 用 `warning`、`已采用` 用 `success`），并移除 `.mark`。 |
| **R5** | major | **已关闭** | `asset-error-{1280,1440,1920}-{light,dark}.png`、`asset-choice-{1280,1440,1920}-{light,dark}.png`、`asset-plan-{1280,1440,1920}-{light,dark}.png`、`asset-retry-{1280,1440,1920}-{light,dark}.png` | ① 左列出错图片已由圆形 `avatar` 改为 16:9 方角 `<Tile variant="thumb">`（64×36）。② 页头已补 `context`（作品名；有章节时拼接章节），「挑选候选 · 1」提至页头右上角，右列 5 项操作在 1280×800 下留白余裕。③ `asset-choice` 与 `asset-plan` 的「返回处理选项」已改用 `ChevronLeft`（`‹`），与页头箭头一致。④ `asset-retry` 右列补齐 `<h2>处理中</h2>`、说明、`使用位置` 摘要及 `variant="primary"` 主钮（有下一张时为「查看下一张」，末项为「返回制作台」）；`asset-plan` 中列「原画面 / 新方案」已套 `<Card>` + `<KvRow>` 分隔呈现。 |
| **R6** | major | **已关闭** | `redraw-{1280,1440,1920}-{light,dark}.png`、`redraw-options-{1280,1440,1920}-{light,dark}.png`、`redraw-candidate-source-{1280,1440,1920}-{light,dark}.png` | ① 右列底部重复「已选图片」清单已移除并改为紧凑 `<KvRow>` 汇总（涉及章节 / 相关角色），主列改为紧凑缩略图卡（1440/1920 双列、1280 单列），1280×800 无底边裁切。② 原因 `<Textarea>` 已补 `placeholder="告诉画师哪里需要调整…"`，原因区右上显示 `请填写或点选`，置灰主钮附 `<Tooltip>` 提示原因。③ 章节展开钮已改为左计数 + 右 `ChevronDown`/`ChevronUp` 两端对齐。④ `每张候选数` 已收紧为单行 `<KvRow>`。 |
| **R7** | major | **已关闭** | `revisit-import-{1280,1440,1920}-{light,dark}.png`、`outline-bulk-{1280,1440,1920}-{light,dark}.png`、`review-outline-{1280,1440,1920}-{light,dark}.png`、`revisit-outline-{1280,1440,1920}-{light,dark}.png`、`revisit-exclusion-{1280,1440,1920}-{light,dark}.png` | ① `revisit-import` 已补齐 `<Card>` 源文件摘要与 `<KvRow>` 归属表（系列 / 所属卷 / 作品 / 当前目录）。② `outline-bulk` 批量操作栏已包入 `<Card>`，右上配「取消」，「不参与改编」改为 `variant="secondary"`，不再与页头「确认目录」争抢主操作；复选框保持 3px 方角。③ `Outline.tsx:375-377` 已取消下标叠号，`review-outline` 完整显示「第一章…第六章」，`revisit-exclusion` 首项不再出现「01 第二章」。④ 「卷设置」收起图标已改为 `ChevronDown`（`v`），`.paragraph` 已调为 `14px` / `line-height: 1.75`。 |
| **R8** | minor | **已关闭** | `review-visual-*`、`revisit-visual-*`、`revisit-library-*`、`redraw-candidates-*`、`redraw-failed-*`、`revisit-import-*`（均含 1280 / 1440 / 1920 × light / dark） | ① 左列「自由创作」已补 `Sparkles` 图标与选中勾标；画风库项已补 `<Tile variant="thumb">` 缩略图与 `1 张参考`。② 重画候选页已消除 `0 场` 噪声，页头补齐 ghost 按钮「全部保留当前图」。③ `revisit-import` 全部 6 张截图底部均无残留 Toast。 |

---

## 本轮新引入的问题

- **[minor] 同卷混合「带章号前缀」与「无前缀」章节时，`ChapterNav` 左缘轻微错位**
  - **现象与证据**：`revisit-outline-{1280,1440,1920}-{light,dark}.png`、`revisit-exclusion-{1280,1440,1920}-{light,dark}.png`、`revisit-import-{1280,1440,1920}-{light,dark}.png` 左列目录中，`第二章 雨中的提灯`、`第三章 潮声` 等含前缀章节贴左对齐，而改名去掉前缀的 `02 雾中的旧校舍` 因渲染了 22px 序号列而向右缩进，使同一卷章名左缘参差不齐。
  - **代码位置**：`packages/ui/src/features/review/Outline.tsx:373-378`（`CHAPTER_PREFIX.test(c.title.trim()) ? '' : String(c.seq).padStart(2, '0')`）与 `packages/ui/src/kit/data/ChapterNav.tsx:509-511`。
  - **最小修复**：在 `Outline.tsx:371-385` 按整卷统一策略——若卷内任意章名已含 `CHAPTER_PREFIX`（或目录审阅/回看直接展示原权威章名），整卷统一传 `numberLabel: ''`，保证同卷章名左缘一致对齐。

无新增 `blocking` 或 `major` 问题。

---

## 最终门禁结论

**`PASS`**

R1–R2（blocking）、R3–R7（major）与 R8（minor）共 8 项均已基于 132 张全尺寸双主题真 Electron 截图核实关闭，本轮未引入新的 blocking 或 major 缺陷（仅余 1 项低优先级 minor 对齐打磨可按需顺手收口）。
