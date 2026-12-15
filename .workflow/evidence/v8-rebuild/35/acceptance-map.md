# 35 · 前段审阅、回看、素材出错、重画与候选

基线：Shizuku-Yume/novelive-dev@5896274a3bc08f1781f170d9361d0e182948d18b。两条规格都从真实制作台进入，使用本机 Chromium、仓库 Vite dev-bridge、真实 creator 与隔离的导入工程。只以回环地址上的离线 W4 文字/配图服务代替模型；没有接管 IPC、改 creator、访问真实模型或推仓。真实 Electron 和最终视觉签收按派单留给本机，未计作通过。

## 交付和变更边界

- 35.patch：49 files changed, 6158 insertions(+), 23 deletions(-)。从精确基线用 git diff --binary 导出，未附证据目录、依赖和调试文件。git diff --check、临时干净基线索引上的 git apply --cached --check、实际应用及重新导出逐字节对比均为 0。
- 35-shots.zip：22 屏 × 1280×800 / 1440×900 / 1920×1080 × 亮暗，共 132 张原始 PNG。表中每个前缀对应 -1280-light.png 至 -1920-dark.png 六张，截图时校验尺寸，打包后复核 PNG 尺寸、成组及 ZIP CRC。
- 补丁 SHA-256：59e994308e1edeeab7900c76514e9d1c386ac99063e3d44829a69672015ac0c1；截图 SHA-256：c8bd3d8d6595efbc4a523409e6d03f5f73d3821a1993c7d3b5a3b9382eafd20b。
- 两个可分开复验的入口：制作台 → 前段阶段（目录、插图、画风、主要角色及已完成阶段回看）；制作台 → 素材出错 / 重画（逐张处理、重画预览、批次和逐对象择图）。退回制作台、原文退回目录、详情退回候选的方向分别绑定到父级。
- 除卡内三个 feature、四语命名空间和两条规格外，必要接线：routes/registry.ts 注册七条路径；features/studio/Studio.tsx 挂阶段、重画、素材入口并更新开始/继续主按钮；library/BookCard.tsx 加继续核对；studio/index.ts、sessions/index.ts 仅复用公共导出；locales/index.ts 注册三个命名空间，library/studio 四语各加一个入口词。tests/e2e-v8/support/ 延用 05/06/08 真实工程链，project.ts 支持带图源，studio.ts 支持逐分辨率断言，illustrated.ts 生成含图 EPUB，pictures.ts 用已有原型插画、立绘、本地 W4 回复和真实监修工具构造场景。未改 kit、聊天原语、制作组侧栏和 DESIGN.md。
- 画风描述及排除词存在审阅草稿并传入带意见重出，不直接覆盖正式资料；选择库参考不冒充已采用。单张问题按 workId、itemId、失败尝试、组和版本核对。重画预览走实际 scope/preview；采用前只生成候选，批次入口记在当前窗口的作品会话里。

- 1280×800 复看时发现画风修改意见曾落在首屏以下，已缩紧本页间距，加入三种分辨率、亮暗下“带意见重出候选”按钮完整可见断言；重试中左列与当前选中项采用单独高亮。
- 62 接线说明：本卡没有左选右预览弹窗，唯一弹窗为放弃核对的 ConfirmDialog；未引入 picker、未复制 Checkbox/Stepper。补丁另在 83e3f0d1b64f4374c56c0c098dbb878bf586bdc3 的临时干净索引检查并实际套用，二者退出 0；初次试套时四语 library.json 末尾与 62 追加词条冲突，现将 35 新键插在“等待核对原文”旁边，不改语义，另复跑四文件 Biome 及 locales 7 项。保留 62 BookCard 的 ProgressMeter、StatusWord、ScrollArea 与 ListRow。仅验证机械合并，未在 62 联合树上跑构建或 UI。

## 卡片 14 项

| 检查点 / 结论 | 实现（补丁后） | 行为断言 | 截图前缀 |
|---|---|---|---|
| 01 合并卡共用同一基线；浏览器验证两组，缺真实 Electron 和独立视觉签收。 | `packages/ui/src/routes/registry.ts:14`、`packages/ui/src/routes/registry.ts:23` | `tests/e2e-v8/review.spec.ts:57`、`tests/e2e-v8/assets.spec.ts:77` | review-outline、asset-error |
| 02 kit、工作台路由与真实工程夹具。 | `packages/ui/src/routes/registry.ts:14`、`packages/ui/src/features/studio/Studio.tsx:348`、`packages/ui/src/features/studio/Studio.tsx:379`、`packages/ui/src/features/studio/Studio.tsx:463`、`tests/e2e-v8/support/illustrated.ts:1`、`tests/e2e-v8/support/pictures.ts:16` | `tests/e2e-v8/support/studio.ts:56`、`tests/e2e-v8/review.spec.ts:41`、`tests/e2e-v8/assets.spec.ts:73` | review-outline、redraw |
| 03 ChapterNav 拆合、改名、调序、卷调整与恢复、批量取舍、仅目录查看原文、影响后应用、继续和放弃。缺卷合并与移界实际提交断言。 | `packages/ui/src/features/review/Outline.tsx:40`、`packages/ui/src/features/review/Outline.tsx:168`、`packages/ui/src/features/review/Outline.tsx:335`、`packages/ui/src/features/review/Outline.tsx:450`、`packages/ui/src/features/review/Outline.tsx:501`、`packages/ui/src/features/review/Outline.tsx:729`、`packages/ui/src/features/library/BookCard.tsx:209`、`packages/ui/src/features/review/api.ts:220` | `tests/e2e-v8/review.spec.ts:60`、`tests/e2e-v8/review.spec.ts:70`、`tests/e2e-v8/review.spec.ts:89`、`tests/e2e-v8/review.spec.ts:92`、`tests/e2e-v8/review.spec.ts:118`、`tests/e2e-v8/review.spec.ts:120`、`tests/e2e-v8/review.spec.ts:144`、`tests/e2e-v8/review.spec.ts:326`、`tests/e2e-v8/review.spec.ts:385` | review-outline、outline-bulk、revisit-outline、revisit-exclusion、revisit-import |
| 04 原书有图时筛选、全选/取消、分类说明、参考上传不写正式通道。 | `packages/ui/src/features/studio/Studio.tsx:379`、`packages/ui/src/features/review/Illustrations.tsx:31`、`packages/ui/src/features/review/Illustrations.tsx:165`、`packages/ui/src/features/review/References.tsx:48` | `tests/e2e-v8/review.spec.ts:148`、`tests/e2e-v8/review.spec.ts:150`、`tests/e2e-v8/review.spec.ts:178`、`tests/e2e-v8/review.spec.ts:179`、`tests/e2e-v8/review.spec.ts:199`、`tests/e2e-v8/review.spec.ts:204` | review-illustrations、revisit-import |
| 05 自由创作/库参考、4 样张、就地编辑、不要的写法、讨论、确认与存入画风库。 | `packages/ui/src/features/review/Visual.tsx:127`、`packages/ui/src/features/review/Visual.tsx:309`、`packages/ui/src/features/review/Visual.tsx:363`、`packages/ui/src/features/review/Visual.tsx:406`、`packages/ui/src/features/review/Visual.tsx:473`、`packages/ui/src/features/review/Visual.tsx:547` | `tests/e2e-v8/review.spec.ts:208`、`tests/e2e-v8/review.spec.ts:219`、`tests/e2e-v8/review.spec.ts:223`、`tests/e2e-v8/review.spec.ts:229`、`tests/e2e-v8/review.spec.ts:284`、`tests/e2e-v8/review.spec.ts:301`、`tests/e2e-v8/review.spec.ts:305` | review-visual、revisit-visual、revisit-library |
| 06 按造型采用、带意见定位重画、回看影响与两种选项。已实测保留画面应用；缺从此入口提交范围重画的独立断言。 | `packages/ui/src/features/review/Visual.tsx:61`、`packages/ui/src/features/review/Visual.tsx:311`、`packages/ui/src/features/review/Visual.tsx:340`、`packages/ui/src/features/review/Impact.tsx:22`、`packages/ui/src/features/review/Impact.tsx:98` | `tests/e2e-v8/review.spec.ts:262`、`tests/e2e-v8/review.spec.ts:269`、`tests/e2e-v8/review.spec.ts:272`、`tests/e2e-v8/review.spec.ts:340`、`tests/e2e-v8/review.spec.ts:354` | review-characters、revisit-characters、revisit-look-impact |
| 07 目录会话口头批准后同页变回看。目录、插图、画风暂离保留与明确丢弃走真实草稿；缺其他对象逐一口头批准断言。 | `packages/ui/src/features/review/api.ts:172`、`packages/ui/src/features/review/api.ts:191`、`packages/ui/src/features/review/api.ts:210`、`packages/ui/src/features/review/api.ts:254`、`packages/ui/src/features/review/Review.tsx:55` | `tests/e2e-v8/review.spec.ts:77`、`tests/e2e-v8/review.spec.ts:133`、`tests/e2e-v8/review.spec.ts:144`、`tests/e2e-v8/review.spec.ts:145`、`tests/e2e-v8/review.spec.ts:186`、`tests/e2e-v8/review.spec.ts:223` | review-outline、review-illustrations、review-visual、revisit-outline |
| 08 缺真实 Electron；本次实跑 Chromium + dev-bridge + 真实 creator 回读。 | `tests/e2e-v8/support/studio.ts:35`、`tests/e2e-v8/support/pictures.ts:17` | `tests/e2e-v8/review.spec.ts:199`、`tests/e2e-v8/review.spec.ts:262`、`tests/e2e-v8/assets.spec.ts:109`、`tests/e2e-v8/assets.spec.ts:363` | review-illustrations、asset-choice、redraw-candidates |
| 09 kit 组合、四语目录、隐藏原始数据；缺其余三语全屏人工排版复核。 | `packages/ui/src/locales/index.ts:77`、`packages/ui/src/locales/index.ts:86`、`packages/ui/src/locales/index.ts:95`、`packages/ui/src/features/review/api.ts:25`、`packages/ui/src/features/assets/api.ts:68` | `tests/e2e-v8/support/studio.ts:66`、`tests/e2e-v8/support/studio.ts:89` | review-visual、asset-error |
| 10 1440 一屏中栏和 260 处理栏无溢出；错误图、解释、动作和处理中保留。 | `packages/ui/src/features/assets/Assets.tsx:153`、`packages/ui/src/features/assets/Assets.tsx:251`、`packages/ui/src/features/assets/Assets.tsx:333`、`packages/ui/src/features/assets/Assets.tsx:438` | `tests/e2e-v8/assets.spec.ts:77`、`tests/e2e-v8/assets.spec.ts:82`、`tests/e2e-v8/assets.spec.ts:90`、`tests/e2e-v8/assets.spec.ts:197`、`tests/e2e-v8/assets.spec.ts:199`、`tests/e2e-v8/assets.spec.ts:240` | asset-error、asset-retry |
| 11 原样、换说法、比较后改画面、占位、跳过、挑候选均回读。 | `packages/ui/src/features/assets/Assets.tsx:191`、`packages/ui/src/features/assets/Assets.tsx:204`、`packages/ui/src/features/assets/Assets.tsx:226`、`packages/ui/src/features/assets/Assets.tsx:235`、`packages/ui/src/features/assets/Assets.tsx:237`、`packages/ui/src/features/assets/Assets.tsx:240` | `tests/e2e-v8/assets.spec.ts:109`、`tests/e2e-v8/assets.spec.ts:137`、`tests/e2e-v8/assets.spec.ts:141`、`tests/e2e-v8/assets.spec.ts:154`、`tests/e2e-v8/assets.spec.ts:167`、`tests/e2e-v8/assets.spec.ts:175`、`tests/e2e-v8/assets.spec.ts:197`、`tests/e2e-v8/assets.spec.ts:230`、`tests/e2e-v8/assets.spec.ts:237` | asset-choice、asset-plan、asset-error、asset-retry |
| 12 重画按章/角色/地点/单图及过期、出错筛选、跨筛选保留；160×120 图格、300 侧栏，候选来源、数量、原因、实际范围、停止。 | `packages/ui/src/features/assets/api.ts:14`、`packages/ui/src/features/rework/Rework.tsx:97`、`packages/ui/src/features/rework/Rework.tsx:149`、`packages/ui/src/features/rework/Rework.tsx:299`、`packages/ui/src/features/rework/Rework.tsx:350`、`packages/ui/src/features/rework/Compare.tsx:211` | `tests/e2e-v8/assets.spec.ts:243`、`tests/e2e-v8/assets.spec.ts:254`、`tests/e2e-v8/assets.spec.ts:259`、`tests/e2e-v8/assets.spec.ts:280`、`tests/e2e-v8/assets.spec.ts:333`、`tests/e2e-v8/assets.spec.ts:374` | redraw、redraw-candidate-source、redraw-options、redraw-expanded |
| 13 逐对象保留或采用，部分失败仅重试失败项，1920 至少三张并排。 | `packages/ui/src/features/rework/Compare.tsx:52`、`packages/ui/src/features/rework/Compare.tsx:95`、`packages/ui/src/features/rework/Compare.tsx:177`、`packages/ui/src/features/rework/Compare.tsx:183`、`packages/ui/src/features/rework/Compare.tsx:253` | `tests/e2e-v8/assets.spec.ts:321`、`tests/e2e-v8/assets.spec.ts:332`、`tests/e2e-v8/assets.spec.ts:337`、`tests/e2e-v8/assets.spec.ts:352`、`tests/e2e-v8/assets.spec.ts:360`、`tests/e2e-v8/assets.spec.ts:363`、`tests/e2e-v8/assets.spec.ts:366` | redraw-failed、redraw-candidates、redraw-expanded |
| 14 恢复表逐项见下；跨屏整链路及未验证分支不计通过。 | `packages/ui/src/features/review/api.ts:220`、`packages/ui/src/features/assets/api.ts:14`、`packages/ui/src/features/rework/Compare.tsx:104` | `tests/e2e-v8/review.spec.ts:145`、`tests/e2e-v8/assets.spec.ts:230`、`tests/e2e-v8/assets.spec.ts:333` | revisit-exclusion、asset-retry、redraw-candidates |

## 恢复对账细分

| 检查点 / 结论 | 实现（补丁后） | 行为断言 | 截图前缀 |
|---|---|---|---|
| C09 回看从 workflow.stage.preview 出影响，重画走 crew.rework.scope/preview；不接管 37 的 editor。 | `packages/ui/src/features/review/api.ts:220`、`packages/ui/src/features/rework/Rework.tsx:149`、`packages/ui/src/features/review/Impact.tsx:44` | `tests/e2e-v8/review.spec.ts:315`、`tests/e2e-v8/assets.spec.ts:280`、`tests/e2e-v8/assets.spec.ts:333` | revisit-exclusion、redraw-candidate-source |
| C10 / C19 按来源图、类别、说明及非空引用场次显示，回看选择走 K4；缺外部被引用场次的 UI 联动。 | `packages/ui/src/features/review/Illustrations.tsx:79`、`packages/ui/src/features/review/Illustrations.tsx:112`、`packages/ui/src/features/review/Illustrations.tsx:165`、`packages/ui/src/features/review/Illustrations.tsx:190`、`packages/ui/src/features/review/Illustrations.tsx:227` | `tests/e2e-v8/review.spec.ts:150`、`tests/e2e-v8/review.spec.ts:186`、`tests/e2e-v8/review.spec.ts:199`、`tests/e2e-v8/review.spec.ts:204`、`tests/unit/v8/k1-outline.test.ts:810` | review-illustrations、revisit-import |
| C14 采用后另存独立库条目并选作参考。 | `packages/ui/src/features/review/Visual.tsx:363`、`packages/ui/src/features/review/Visual.tsx:406` | `tests/e2e-v8/review.spec.ts:284`、`tests/e2e-v8/review.spec.ts:305` | revisit-visual、revisit-library |
| C15 同一造型候选按真实 requiredParts 和造型身份显示；缺多造型同时待审场景。 | `packages/ui/src/features/review/Visual.tsx:61`、`packages/ui/src/features/review/Visual.tsx:110`、`packages/ui/src/features/review/Visual.tsx:473` | `tests/e2e-v8/review.spec.ts:241`、`tests/e2e-v8/review.spec.ts:262`、`tests/e2e-v8/review.spec.ts:265` | review-characters |
| C21 / S38 同作六项同类失败按 itemId、failedAttemptId、groupId 匹配且不误消项。 | `packages/ui/src/features/assets/Assets.tsx:112`、`packages/ui/src/features/assets/Assets.tsx:191`、`packages/ui/src/features/rework/Compare.tsx:52` | `tests/e2e-v8/assets.spec.ts:73`、`tests/e2e-v8/assets.spec.ts:72`、`tests/e2e-v8/assets.spec.ts:71`、`tests/e2e-v8/assets.spec.ts:99`、`tests/e2e-v8/assets.spec.ts:116` | asset-error、asset-choice |
| C22 / S42 选择跨组保留，scope 共用范围、失败重试与成功项身份不变。 | `packages/ui/src/features/assets/api.ts:14`、`packages/ui/src/features/rework/Rework.tsx:101`、`packages/ui/src/features/rework/Rework.tsx:133`、`packages/ui/src/features/rework/Compare.tsx:95` | `tests/e2e-v8/assets.spec.ts:243`、`tests/e2e-v8/assets.spec.ts:259`、`tests/e2e-v8/assets.spec.ts:321`、`tests/e2e-v8/assets.spec.ts:332`、`tests/e2e-v8/assets.spec.ts:333` | redraw、redraw-failed、redraw-options |
| C23 逐对象保留当前或采用，未处理对象保留候选。 | `packages/ui/src/features/rework/Compare.tsx:52`、`packages/ui/src/features/rework/Compare.tsx:177`、`packages/ui/src/features/rework/Compare.tsx:183` | `tests/e2e-v8/assets.spec.ts:337`、`tests/e2e-v8/assets.spec.ts:360`、`tests/e2e-v8/assets.spec.ts:363`、`tests/e2e-v8/assets.spec.ts:366` | redraw-candidates |
| C24 / S40 跳过非必需图不破坏已有发布，占位保留补图事项。必需插图缺件由原有全套单测回读；缺此分支浏览器直验。 | `packages/ui/src/features/assets/Assets.tsx:257`、`packages/ui/src/features/assets/Assets.tsx:235`、`packages/ui/src/features/assets/Assets.tsx:237` | `tests/e2e-v8/assets.spec.ts:137`、`tests/e2e-v8/assets.spec.ts:141`、`tests/e2e-v8/assets.spec.ts:144`、`tests/unit/v8/k6-publication.test.ts:109`、`tests/unit/v8/k6-publication.test.ts:117`、`tests/unit/v8/k6-publication.test.ts:122` | asset-error |
| B05 默认带图停在筛图；全自动资料员写回仅由原有单测覆盖，缺带图全自动 UI 直验。 | `packages/ui/src/features/review/api.ts:127`、`packages/ui/src/features/review/Illustrations.tsx:128` | `tests/e2e-v8/review.spec.ts:148`、`tests/e2e-v8/review.spec.ts:199`、`tests/unit/v8/k1-outline.test.ts:870`、`tests/unit/v8/k1-outline.test.ts:917` | review-illustrations |
| R:599 卷改名、拆卷、恢复、章节拆合删除及整卷取舍写真实草稿。跨卷移界、合卷、删卷和批量删除缺独立 UI 断言。 | `packages/ui/src/features/review/Outline.tsx:168`、`packages/ui/src/features/review/Outline.tsx:230`、`packages/ui/src/features/review/Outline.tsx:450`、`packages/ui/src/features/review/Outline.tsx:464`、`packages/ui/src/features/review/Outline.tsx:501` | `tests/e2e-v8/review.spec.ts:89`、`tests/e2e-v8/review.spec.ts:92`、`tests/e2e-v8/review.spec.ts:95`、`tests/e2e-v8/review.spec.ts:103`、`tests/e2e-v8/review.spec.ts:110`、`tests/e2e-v8/review.spec.ts:118`、`tests/e2e-v8/review.spec.ts:120` | review-outline、outline-bulk |
| R:600 全选/取消全选、额外图上传不写正式版本。 | `packages/ui/src/features/review/Illustrations.tsx:250`、`packages/ui/src/features/review/References.tsx:48` | `tests/e2e-v8/review.spec.ts:150`、`tests/e2e-v8/review.spec.ts:178`、`tests/e2e-v8/review.spec.ts:179`、`tests/e2e-v8/review.spec.ts:189` | review-illustrations |
| R:601 / S13 暂离后读回、口头批准后顺序保持；另卷继续、放弃核对后保留原工程。缺书库上未核对状态的直接点击回归。 | `packages/ui/src/features/library/BookCard.tsx:209`、`packages/ui/src/features/review/Outline.tsx:322`、`packages/ui/src/features/review/Outline.tsx:729`、`packages/ui/src/features/review/api.ts:191` | `tests/e2e-v8/review.spec.ts:133`、`tests/e2e-v8/review.spec.ts:144`、`tests/e2e-v8/review.spec.ts:385`、`tests/e2e-v8/review.spec.ts:386` | review-outline、revisit-outline |
| R:610 同组失败候选可预览采用，按实际场次归纳共用位置。缺过期素材非空筛选与续派生链条断言。 | `packages/ui/src/features/assets/Assets.tsx:240`、`packages/ui/src/features/assets/api.ts:93`、`packages/ui/src/features/rework/Rework.tsx:97` | `tests/e2e-v8/assets.spec.ts:109`、`tests/e2e-v8/assets.spec.ts:243`、`tests/e2e-v8/assets.spec.ts:259` | asset-choice、redraw |
| R:613 候选指定、意见、数量、停止、只重试失败项；资料库完整上传链路归 40。 | `packages/ui/src/features/rework/Rework.tsx:84`、`packages/ui/src/features/rework/Rework.tsx:149`、`packages/ui/src/features/rework/Rework.tsx:350`、`packages/ui/src/features/rework/Compare.tsx:95`、`packages/ui/src/features/rework/Compare.tsx:211` | `tests/e2e-v8/review.spec.ts:272`、`tests/e2e-v8/assets.spec.ts:280`、`tests/e2e-v8/assets.spec.ts:332`、`tests/e2e-v8/assets.spec.ts:374` | redraw-candidate-source、redraw-failed |
| S39 相同失败上原图重试先认领，迟到方案不得被批准或重复出图。 | `packages/ui/src/features/assets/Assets.tsx:191`、`packages/ui/src/features/assets/Assets.tsx:204`、`packages/ui/src/features/assets/Assets.tsx:226` | `tests/e2e-v8/assets.spec.ts:197`、`tests/e2e-v8/assets.spec.ts:226`、`tests/e2e-v8/assets.spec.ts:230`、`tests/e2e-v8/assets.spec.ts:231` | asset-plan、asset-retry |

## 实跑边界与复验

- 严格回放用于完整检查；浏览器用仓库 studio-web.ts 对接真实服务，每条规格单独新建隔离档案，启动 bridge 时清空 NL_REPLAY，让实际模型请求只走测试内的 localhost 服务，和默认 Electron 夹具 replay: off 对齐；这不是把 dev-bridge 冒充严格磁带回放。仅调用 @novelive/creator/contract 暴露的生产行为，不写库、不替换 renderer IPC。测试素材为仓库既有 WebP，离线候选经 sharp 生成 PNG，正式缓存由 creator 建立。
- 真实 Electron 缺：按本次派单不在云端执行，留本机。Chromium 的同源 /cache 代理和系统字体不能证明 Electron 自有协议或 file 资源权限、隔离 preload / IPC、打包资源路径和 worker 生命周期可用。尤其需复核带图 EPUB 解码，WebP / PNG 转码与透明立绘、大图灯箱、参考图文件选择、GPU 合成、窗口可用高度和 1920 排布、切换作品时旧 worker 与事件清理。未验证进程重启后会话存储的重画批次入口，不以页面暂离代替。
- 构建为 pnpm build，不是安装包验证。未进行打包/解包、全仓默认 Playwright 或其他卡联动套件；本卡按派单实跑指定的两条 v8 spec。其他卡涉及的 47 / 48 跨屏验收仍缺。最终独立视觉复核由本机负责。
- 开发中补测发现回看时旧的已批准提案不应再次退回，现仅对初审 ready 子项绑定决定；等待同图重试曾提前从左列消失，现保留「处理中」。一次高负载调试轮浏览器超时；扩充竞合断言后首轮 check 还报 TS2322（版本可为字符串），改成数字类型守卫后重新完整执行。警告/提示按实际日志保留，不等同于无警告。

## 命令与原始尾部

Linux，Node 24.22.3，pnpm 12.21.0。每条独立记录退出码。保留相对路径，去除终端颜色。

```text

$ pnpm check:boundaries
  creator-cycle-all-edges                   21      21  OK
  creator-cycle-all-edge-files              12      12  OK
  ui-layer-dag                               0       0  OK
  ui-feature-isolation                       0       0  OK
  ui-page-private-import                     0       0  OK
  ui-cross-page-private-import               0       0  OK
  ui-shell-private-import                    0       0  OK
  ui-components-private-import               0       0  OK
  ui-kit-private-import                      0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
exit 0

$ pnpm exec stylelint 'packages/ui/src/**/*.css'

exit 0

$ NL_REPLAY=strict pnpm check
The number of diagnostics exceeds the limit allowed. Use --max-diagnostics to increase it.
Diagnostics not shown: 241.
Checked 1189 files in 1253ms. No fixes applied.
Found 146 warnings.
Found 115 infos.
$ vitest run

 RUN  v5.1.1 <repo>


 Test Files  131 passed (131)
      Tests  1774 passed (1774)
   Start at  10:33:22
   Duration  139.89s (tests 76%, import 22%, transform 2%)

exit 0

$ pnpm exec vitest run tests/unit/m5-locales.test.ts


 Test Files  1 passed (1)
      Tests  7 passed (7)
   Start at  10:34:13
   Duration  2.10s (import 71%, transform 22%, tests 6%)

exit 0

$ pnpm build
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-500-normal-DQLMyWIX.woff2             1,146.23 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-700-normal-BUBp6yR1.woff2             1,158.22 kB
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-500-normal-z_irmif2.woff2   1,159.13 kB
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-700-normal-DoUziBww.woff2   1,172.24 kB
../../apps/desktop/out/renderer/assets/noto-sans-tc-chinese-traditional-400-normal-B_Fp4KPb.woff   1,363.92 kB
../../apps/desktop/out/renderer/assets/noto-sans-tc-chinese-traditional-500-normal-BC-pO_32.woff   1,373.14 kB
../../apps/desktop/out/renderer/assets/noto-sans-tc-chinese-traditional-700-normal-tmC8TKCZ.woff   1,381.43 kB
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-400-normal-CN8EQoOj.woff    1,564.08 kB
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-500-normal-CtDGG6sn.woff    1,575.14 kB
../../apps/desktop/out/renderer/assets/noto-sans-sc-chinese-simplified-700-normal-CDPtaw17.woff    1,586.93 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-400-normal-Cz5vNlQ5.woff              1,588.12 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-500-normal-CaN3BSiH.woff              1,596.72 kB
../../apps/desktop/out/renderer/assets/noto-sans-jp-japanese-700-normal-D4PLyfcv.woff              1,605.44 kB
../../apps/desktop/out/renderer/assets/index-CrOJUN6c.css                                            233.37 kB
../../apps/desktop/out/renderer/assets/index-ByY6fsNA.js                                           2,111.62 kB
✓ built in 3.66s
exit 0

# 单独终端，每条规格前启动全新隔离服务，结束后关闭
$ NL_REPLAY= node --import tsx tests/e2e-v8/support/studio-web.ts
➜  Local:   http://127.0.0.1:5333/

$ NL_STUDIO_WEB=http://127.0.0.1:5333 NL_CHROMIUM="$CHROMIUM_BIN" NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/35/shots pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review.spec.ts

Running 1 test using 1 worker

(node:3311) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  1 tests/e2e-v8/review.spec.ts:7:1 › 审阅与回看：目录、插图、画风、造型 (46.2s)

  1 passed (47.0s)
exit 0

# 单独终端，每条规格前启动全新隔离服务，结束后关闭
$ NL_REPLAY= node --import tsx tests/e2e-v8/support/studio-web.ts
➜  Local:   http://127.0.0.1:5333/

$ NL_STUDIO_WEB=http://127.0.0.1:5333 NL_CHROMIUM="$CHROMIUM_BIN" NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/35/shots pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/assets.spec.ts

Running 1 test using 1 worker

(node:3527) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `node --trace-warnings ...` to show where the warning was created)
  ✓  1 tests/e2e-v8/assets.spec.ts:6:1 › C21–C24、R610/613、S38–40、S42：同类失败、六种处理、真实重画批次 (48.8s)

  1 passed (50.7s)
exit 0
```

本机复验：完成 build 后去掉 NL_STUDIO_WEB、NL_CHROMIUM，使用卡上同名两条 xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/{review,assets}.spec.ts（分开执行），截图目录同上；未将下述命令记为已跑。

```sh
NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/35/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/review.spec.ts
NL_SHOTS_DIR=.workflow/evidence/v8-rebuild/35/shots xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts tests/e2e-v8/assets.spec.ts
```

## 截图完整前缀

asset-choice、asset-error、asset-plan、asset-retry、outline-bulk、redraw、redraw-candidate-source、redraw-candidates、redraw-expanded、redraw-failed、redraw-options、review-characters、review-illustrations、review-outline、review-visual、revisit-characters、revisit-exclusion、revisit-import、revisit-library、revisit-look-impact、revisit-outline、revisit-visual。
