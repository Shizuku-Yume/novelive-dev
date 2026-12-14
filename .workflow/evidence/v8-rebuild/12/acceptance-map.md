# 12 · K3 原文锚点与出处对账

基线：`7a73cdf1e314911e59a01b284286de1eb102f9cd`。以下实现路径相对 `packages/creator/src/`，测试列的 `K3` 指 `tests/unit/v8/k3-source.test.ts`。行号按本补丁应用后计。

## 入口与观察

- `NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k3-source.test.ts`：退出 0，1 个文件、3 个用例。命令和整套检查的实际输出另附。
- K3:41–54、85–164、169–183 使用 `createCreatorRuntime` 的导入、编辑器入口，以及 `createCrewAppRuntime` 注册到 `createRegistry` 的命令。真实会话走 `session.open → session.send → session.get`。首轮仅用离线 SSE 响应录制，第二轮新建工程、从临时录带严格重放，断言命中 12 次，严格轮若走网络直接抛错。没有接真实供应商。
- 测试的 EPUB 由 K3:56–83 构造，真解包、真提取图片。章节标题也是解析器保留的原段，因此正文「微风吹过庭院。」最初是第一章第 3 段。没有按文字相似度查找或用显示标签反推 ID。

## 行为与追溯

| 行为 | 实现文件:行 | 断言文件:行与观察 |
| --- | --- | --- |
| 导入时固定来源作品、导入批次、原章、原段；当前位置和阅读顺序分表 | `contract/source.ts:3–19`；`domain/project/schema/source.ts:5–39`；`domain/source/layout.ts:100–166`；`import/bootstrap/create-project.ts:195`、`import/txt/index.ts:103`、`domain/project/source-import.ts:308` | K3:174–198、467–498、520–543：相同文本来自不同原段；六个作品归属分别核对，合卷后保持原身份。表集合：`tests/unit/v8/project-recovery.test.ts:867–880`、`tests/unit/agent-crew-domain.test.ts:182`。 |
| 原图次序及段前／段后位置随原段移动；加入已有系列也能取图 | `infra/import/parsers/epub/index.ts:556–567`、`infra/import/parsers/docx.ts:385–390`、`infra/import/parsers/illustrations.ts:121–133`；`domain/source/layout.ts:105–140`；`project/series/join.ts:130–151,219,261–269`；`app/handlers/source.ts:31–44` | K3:196–198、393–411、549–586：段前图序号 0，选段后图序号 1；拆合重排后核对图片引用，并读取返回缓存文件核验 PNG；追加卷检查独立卷目录及前后图。 |
| **C16（12 负责的原段边界）**：跨章选区有序、首尾偏移和无效边界 | `contract/source.ts:13–19`、`contract/source-commands.ts:24–30,71–96`；`domain/source/citations.ts:86–137,186–231` | K3:199–231、346–362：首段 UTF-16 起始 2，末段结束 3，保留跨章 4 个原段的选取顺序；逆序报 validation，重排后仍复原同一串节选。动作／表情的 NVS 控制与演员图层不在 12 的原段边界内。 |
| 调用方事务内重建映射与 FTS；导入核对、章节拆合及调序共用 | `domain/source/layout.ts:57–97,167–182,201–271`；`import/bootstrap/layout.ts:213–268`；`import/bootstrap/revise-project.ts:140–163`；`crew/tools/source/edit-volumes.ts:153,318,506,694,794` | K3:386–392、415–443、520–543：改变目录后用全文检索再核对段；事务外调用拒绝，事务内故意抛错后复查旧映射与检索结果。 |
| 锚点读上下文与图片；返回当前路由、章段标签、高亮、定位游标及原返回路由；缺锚点不退到章首或空页 | `domain/source/citations.ts:57–84,167–294`；`contract/source-commands.ts:32–96`；`app/handlers/source.ts:19–44`；`contract/crew.ts:203`、`app/handlers/index.ts:55` | K3:232–243、333–362、393–411、503–519、578–586：伪造导入批次时两个新入口均报 not_found；解析游标能重新找到原图与相邻正文。常规搜索、分页见 `tests/unit/agent-crew-bible-source-page.test.ts:149,184,205,244`。 |
| 设定证据、术语、译名都用 SourceCitation，写入时固定原段，显式引用按结构校验 | `domain/source/bible.ts:16–125`；`domain/bible/write.ts:199`；`contract/assets.ts:173`、`app/handlers/bible-assets.ts:163` | K3:275–296、315–325、363–385：真实 bible_write 落盘，重读列表仍有 evidence、term、translation；术语和译名都定位到原文「庭院」，不解析译名 Garden。 |
| 场次、原文段、审阅卡复用类型，阅读与搜索工具带出结构化引用 | `contract/editor.ts:115–123`、`editor/revisions/editor.ts:364–377,404–423`；`contract/refs.ts:141`、`agent-runtime/presentation.ts:37`、`crew/tools/review.ts:247–261,302`；`crew/tools/source/read.ts:296`、`crew/tools/source/search.ts:158` | K3:244–270、297–314、363–378：真实 NVS 编译后取第二场出处，真实 reviewer 会话提交审阅；读审阅卡字段取同一原段。工具详情的独立字段断言：缺；K3 的全文搜索断言走注册表 sourcePage。 |
| **S14**：四类来源打开同一原段并携带返回路由 | `domain/source/citations.ts:186–231`；上述持有者及 `crew/tools/source/edit-volumes.ts:506,694,794` | K3:314–325、327–443：设定证据、术语与译名、场次、审阅卡共 5 个结构化引用。原段从第一章 p0003，移到新章 p0001（章序 2 → 3），再到合并章「河畔」p0004（章序 2）。每一步核验高亮原文、路由、返回路由、相邻正文、图片及检索。 |
| **S15**：六卷检索及跨卷复用 | `domain/source/citations.ts:186–231,245–262,296–333`；`domain/source/store.ts:349–390`；`import/bootstrap/layout.ts:213–268` | K3:454–543：六份 Markdown 生成六个不同 workId 和 v0001–v0006；本卷同文 1 条、系列 6 条。从第一卷打开第六卷，核对第六卷独有的下一段；将六卷合为一卷，再用原来的第六卷出处打开并核对检索顺序。 |
| 交付边界：domain/source、remap、source.resolveCitation、共享结构 | `domain/source/index.ts:1–35`、`contract/index.ts:72–73`、`app/handlers/source.ts:19–44`；原 source-index 移走并删除旧回填 | K3:127–164、209–243、436–443；不新增旧目录转发、旧工程迁移或会话侧并行类型。 |
| 成员回复、会话引用与章节后继链接 | 本补丁提供 `contract/source.ts:14–19` 的 SourceCitation 和 `source.resolveCitation`；成员回复／会话持有者接线：**缺（按所有者在原线程的职责划分留给合入方）** | 此独立补丁无成员回复、会话引用或 anchor_redirect 的联合断言。K3 查阅的是 reviewer 的结构化审阅卡，不把它算作成员回复或会话引用接线。 |

## 文件范围

按原线程对必要接线的授权，除卡内 `domain/source/**`、原 `source-index/**`、`import/bootstrap/layout.ts`、`crew/tools/source/**`、`contract/source.ts`、`app/handlers/source.ts`、K3 专测外，同步改动如下。逐文件清单见附录。

- 注册表与契约：`contract/{index,crew,assets,editor,import,refs,source-commands}.ts`，`app/handlers/{index,bible-assets}.ts`。SourceCitation 是无路由依赖的叶子契约，命令聚合另放 source-commands，避免和 refs、routes 形成环。
- 原段表、导入与原图：`domain/project/{schema/source,source-import}.ts`，`import/bootstrap/{create-project,index,revise-project}.ts`，`import/txt/index.ts`，`import/wizard/{illustrations,index,join,omitted-source}.ts`（删除旧转发），`infra/import/parsers/{docx,epub/index,illustrations,types}.ts`，`project/{index,series/join}.ts`。
- 引用持有者及原索引导入路径：`domain/bible/write.ts`，`editor/revisions/editor.ts`，`crew/tools/review.ts`，`agent-runtime/presentation.ts`（仅审阅卡字段类型），`app/host/{crew-bridge,editor}.ts`，`bible/editing/index.ts`。
- 同步测试：`tests/unit/agent-crew-{bible-source-page,contract,domain,editor-sync,roles,stop-tools}.test.ts`、`tests/unit/{bible-source-paragraphs,m1b-import-wizard,m4-import-wizard,v8/project-recovery}.test.ts`。仅更新真实导入种子、表集合及导入路径；未放宽旧断言。

## 合入与未验证边界

1. 12 与 15 可分别应用到同一基线。合入方按原线程约定把成员回复、会话引用接到 `SourceCitation = { anchors: {sourceWorkId, importId, originalChapterId, originalParagraphId}[], startOffset, endOffset }`，并将 15 的章节后继记录写入接到合并事务。12 未改会话存储、会话运行时、成员回复或会话引用逻辑。
2. 12 验证路由、偏移、高亮与返回数据，不声称已点验跨屏 UI、恢复滚动现场、重编拆合后的正式 NVS 或演员图层。场次断言保留的是拆合前由真实编辑器读出的出处；不把它算作后续制作内容的自动重写。
3. 旧 `bible.sourceParagraphs` 弹窗仍按现有独立契约跳过失效的普通章段号；新锚点读取和引用解析不走该入口。未迁移旧工程或从旧标签猜测原段。

## 附录：逐文件清单

```text
packages/creator/src/agent-runtime/presentation.ts
packages/creator/src/app/handlers/bible-assets.ts
packages/creator/src/app/handlers/index.ts
packages/creator/src/app/handlers/source.ts
packages/creator/src/app/host/crew-bridge.ts
packages/creator/src/app/host/editor.ts
packages/creator/src/bible/editing/index.ts
packages/creator/src/contract/assets.ts
packages/creator/src/contract/crew.ts
packages/creator/src/contract/editor.ts
packages/creator/src/contract/import.ts
packages/creator/src/contract/index.ts
packages/creator/src/contract/refs.ts
packages/creator/src/contract/source-commands.ts
packages/creator/src/contract/source.ts
packages/creator/src/crew/tools/review.ts
packages/creator/src/crew/tools/source/edit-volumes.ts
packages/creator/src/crew/tools/source/read.ts
packages/creator/src/crew/tools/source/search.ts
packages/creator/src/crew/tools/source/types.ts
packages/creator/src/domain/bible/write.ts
packages/creator/src/domain/project/schema/source.ts
packages/creator/src/domain/project/source-import.ts
packages/creator/src/domain/source/bible.ts
packages/creator/src/domain/source/citations.ts
packages/creator/src/domain/source/index.ts
packages/creator/src/domain/source/layout.ts
packages/creator/src/domain/source/omitted.ts
packages/creator/src/domain/source/store.ts
packages/creator/src/domain/source/types.ts
packages/creator/src/editor/revisions/editor.ts
packages/creator/src/import/bootstrap/create-project.ts
packages/creator/src/import/bootstrap/index.ts
packages/creator/src/import/bootstrap/layout.ts
packages/creator/src/import/bootstrap/revise-project.ts
packages/creator/src/import/txt/index.ts
packages/creator/src/import/wizard/illustrations.ts
packages/creator/src/import/wizard/index.ts
packages/creator/src/import/wizard/join.ts
packages/creator/src/import/wizard/omitted-source.ts
packages/creator/src/infra/import/parsers/docx.ts
packages/creator/src/infra/import/parsers/epub/index.ts
packages/creator/src/infra/import/parsers/illustrations.ts
packages/creator/src/infra/import/parsers/types.ts
packages/creator/src/project/index.ts
packages/creator/src/project/series/join.ts
packages/creator/src/source-index/backfill.ts
tests/unit/agent-crew-bible-source-page.test.ts
tests/unit/agent-crew-contract.test.ts
tests/unit/agent-crew-domain.test.ts
tests/unit/agent-crew-editor-sync.test.ts
tests/unit/agent-crew-roles.test.ts
tests/unit/agent-crew-stop-tools.test.ts
tests/unit/bible-source-paragraphs.test.ts
tests/unit/m1b-import-wizard.test.ts
tests/unit/m4-import-wizard.test.ts
tests/unit/v8/k3-source.test.ts
tests/unit/v8/project-recovery.test.ts
```
