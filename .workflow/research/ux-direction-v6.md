# Novelive 整体 UI/UX 方向 v6（2026-12-12）

本稿是更新制作组规格的行为依据。第 1–12 节定义创作者看到的对象和能做的操作；K1–K8 定义谁写入、谁订阅、重启后从哪里恢复。契约名只供开发使用，不是界面文案。

## 已定取舍

- 作品是舞台。沿用 0.2.0 悬浮带字侧栏，制作组在侧栏，审阅在主区，会话在右侧。成员只称制片、资料员、编剧、审稿、导演、画师、美术监修；J 组哑光小生物仅作占位。
- 从整理资料到连续制作共用一个制作槽，等人决定时让槽。等待中的主区当前步独占「去审阅」，制片在会话里只说问题，不再放按钮。
- 默认三个门禁。仅含原书插图的 EPUB 在目录确认后停下筛图，全自动交资料员；画风和主要角色是同一个视觉门禁的先后子项。
- 模型故障放在制作台顶部「需要你」，保留下方看板。长列表连续滚动，按需加载，不做人为分页和总量上限。
- 默认打开单部作品，系列只聚合。剧本按章手动批次保存。制作预览严格 16:9，正式全屏按安全区铺满。
- 高花费给范围和用量参考，不报价、不按预算停机。作品包按同一清单预览、写入，不带未发布正文、在制场景和未采用素材。

## 1. 外壳与入口

全局保留书库、跨作品制作队列、画风库、用量、设置。工程作品导航依次为**制作台、设定集、剧本、试玩**。制作台下展开真实成员工作行，空闲合为一行。作品标题菜单与制作台页头通往同一作品设置、分享与导出；可回书库。纯玩家只保留游玩、章节、存档等玩家功能。底部状态卡只显示全局槽和占用作品，固定右箭头，整卡进入队列；主题切换与它分开。铃铛只在页头，作品停止或继续也只在页头一处，不在卡片重复。

- 36px 透明可拖动标题栏与窗口按钮；248px 悬浮下沉侧栏，距边 12px、圆角 20px、细边与玻璃投影。主画布最亮，≥1280px 时右侧为 392px 悬浮会话面板，更窄时为非模态右抽屉。最多主区和会话两列，不叠第三列；停靠时工艺页内容最大 660px。1100px 重排，不横滚、不裁控件。关闭面板还原原页和制片停靠输入。
- 一行页头，不重写书名页名；标准标题 32px，紧凑工作台页头高 64px、标题 20px。每屏至多一个主操作；审阅决定只在页头。用现有 Tabs、SlidingIndicator、Form 选择器和开关、Dropdown、ScrollArea。普通信息用排版；可点对象和决定才用卡，整组列表一张卡、圆角 16px、行高至少 52px，最多两层表面。选中用下沉指示器，暗色能分清没开始、复用、跳过。
- 头像只用 20/24/28/32/64px，空闲保留原色；真运行才有静态墨色环、细线转圈或微扫光，不脉冲。无角色色界面，「需要你」用既有待确认暗红。图片大中小圆角 16/12/6px，说明在图下，选择勾带对比外圈，不贴字。创作者右对齐墨色气泡，成员交付、系统动作和差异不包气泡；只读动作合并、思考只示时长。四语本地化，中文提示不斜体，绝不显示内部 ID、文件路径、工具参数、原始 JSON、错误栈或模型推理。
- 视觉以 `ux-craft-v6.md` 的 16 项、`DESIGN.md`、0.2.0 基线及项目 tokens/base/shell 为准。根节点 `data-theme=light|dark`，亮色冷白，Manrope/Hanken/Noto Sans SC 打包字，lucide 线宽 1.8；标题中英同重，避免单字孤行，下沉面小字高对比。保留键盘焦点和减弱动效。

## 2. 书库、导入与对象归属

首次引导可选界面语言、跳过模型设置或直接导包。无模型不隐藏已有书库。横向书卡只写一次标题，列卷、真实章数、进度、作品状态，区分工程和安装包；支持最近活动、搜索、重新定位、移除、分享，工程可直达制作台和设定集。已发布可玩章存在则默认续玩，否则工程进制作台。导包不需要模型。

**新建**先预检必要模型，缺配置直达对应绑定，返回重查；选本地 TXT、EPUB、Markdown、DOCX 或 PDF、工程位置、名称、新系列或加入已有系列。TXT 编码有歧义时给预览选择，PDF 只有提取不到文字才提示换可复制文本的版本。保留读取、解析、构建、复制、取消、失败原因和重选。成功后直达所属作品准备页；本地导入不占制作槽，不冒充模型调用。首次可先保存目标语言和改编要求；点唯一的「开始制作」按有效计划复检再入队。尚未开始、已入队、真正开始请求分别显示，不从进度猜是否产生费用。

**归属唯一**：`seriesId → volumeId → workId → chapterId → sceneId → sentenceId`。系列按卷记录顺序，每卷允许多部作品，每部仅属一卷。两条导入路径都按向导模型建档：通常每卷一作，加入系列按实际归属追加；卷的作品列表、作品的章列表、章文件和数据库索引同一次提交。不得把所有章挂首卷、为系列另造副本，或用序号、同名标题匹配。作品独有计划、队列意图、配置、制作组、主线、草稿和用量；跨卷只继承有来源的设定与素材。

系列总览从入口作品取得所属系列，按卷→作品汇总章数、已发布、异常章数、待办数、执行对象；卷／系列合计用真实成员去重，节选标明「所示 / 总数」。选中具体章才切入其所属作品。全局统一格式化书、卷、章、场、素材和原文节选；例如「第 5 章 · 灯塔守夜人 › 第 3 场 · 风暴逼近 › 背景」，不拿场名当章名。无正文显示「本场当前句」「该章背景」之类语义定位。

章身份用于查找，不是章号。所有入口从当前目录取章序和标题；调序不改变原文段落、原图与原章的引用。系列只将实际执行中的对象标为制作中，不拿最近停留章代替。

**跨页切换顺序**：先记下来源作品、章、编辑器、批次、返回位置和目标路由；只读解析目标，不先改当前作品。处理来源编辑批次（§7），保存失败、冲突或取消均留在原处。保存播放位置、各类草稿和列表锚点后才切换作品、订阅、面板、章和播放资源。异步结果归给发出请求的对象。作品菜单、系列、章节选择器、队列、系统通知、包唤起和返回共用此顺序；从结果返回恢复原列表位置，不代写另一作品。

来源批次处理成功后才创建目标提案或派发工作，取消离开不产生副作用。按作品、列表、查询与排序保存首个可见对象及偏移，返回时据此定位。选文件时即捕获作品、资产或会话、草稿和基版；异步读取结束仍提交给原对象，版本冲突回到原稿，不借用完成时的页面。

## 3. 一份「需要你」与真实进度

**事项**按 `workId + itemId` 唯一，来自一项门禁实例、独立提案、失败任务、会话中断、资料冲突、待选候选组或未处理编辑成果。来源对象持有事实，事项是它的持久索引，不由页面维护。相同来源在不同入口只算一次；同类两张失败图、不同章返工、两批提案各算各的。门禁子项和附属决定卡沿用父事项；同一失败的重试更新尝试，不另造异常。每项有原因、影响、阻断范围（整作／章／批次／单图／会话／无）、对象及版本、责任会话、可执行动作、证据和结果落点。开工前还没有会话的配置问题直接指向绑定，不造会话。

| 状态 | 谁改变它 | 页面语义 |
| --- | --- | --- |
| 待处理／处理失败 | 有实际成果待选、异常发生、新尝试失败 | 有当前动作才进「需要你」。打开、读通知、切走都不算处理。 |
| 等待新稿／已受理／排队／执行中 | 退回已送达，或决定已认领、修复任务已提交 | 仍是同一项，保留原问题、版本与进度，移到原对象和主线的处理中记录；无待人动作不计徽数，不再接受旧选择。 |
| 再次待处理 | 新稿到达、下一子项可审、执行部分失败 | 刷新当前版本和动作；只列未解决部分，不重开已通过的旧稿。 |
| 已解决／已取消／已取代 | 正式写入、明确放弃、计划或新版替代 | 退出活动列表，保留历史结果、替代项和去向。撤销或重做后按实际未决条件重算；不把旧回执改成另一结果。 |

制作台、准备页（包括停下时）、侧栏徽数、主线卡、章详情、通知、模型与素材错误视图都从同一集合按身份过滤。总数是当前作品仍要人处理的不同事项数，通知已读独立；审阅导航只列其中有成果可审的项，位置、总数随集合变化，子步骤用名称而非固定序号。阻断制作 → 影响在途批次 → 等待选择 → 可稍后处理；层内按产生时间、身份稳定排序。模型问题在顶部区给出具体卡，不替换作品页。资料问题去条目和证据；订正真正写入后各处同时消项。首次抽取未核对仅安静标注，不等于冲突。

**看板**在准备时列真实阶段及未来里程碑，只有卷级进度就写卷级；生产时按实际归属连续列章，吸顶标题和搜索不截断全书。章行示可玩性、例外事项、当前动作、最多两张缩略图。编剧、审稿、演出、出图、监修是独立领域；每个有效步骤显示未开始、运行、已完成、计划跳过、复用、等待、失败或中断。由实际执行及引用更新，不按当前章号、后续步骤或发布数倒推。出图与监修分别按所需资产及目标版本去重，分别给完成、在途、总量；点章再读场次与链路。比如停止正在起草的章，只把起草标中断，不补审稿完成或导演中断。

## 4. 门禁、审阅与决定回执

### 4.1 计划产生实例

按预设 → 作品 → 卷 → 章逐层覆盖步骤，保存来源与修订。步骤定义顺序、启用、手动或自动、停顿、节奏和领域重试策略，不做自由节点图。一次执行固定输入修订，下一步重求有效计划。跳过记明原因，不产待办；自动照常生成、检查、选择、落盘，只是不等人。已形成的决定按原实例处理；显式改掉当前等待步骤时用新计划重算，已被取代的决定只读，保留有效成果。执行由调度器推进，与页面是否打开无关。

实例由作品、作用域、步骤和本次执行标识确定，关联有效计划修订、实际输入、必需子项及各自成果版本。状态为准备中 → 有可审成果才等决定 → 子项已提交 → 继续准备或整门通过。一个实例至多一个活跃审阅事项；每份可决定的子项成果有自己的提案与版本。多项同时就绪时可按对象切换，仍然只计一个门禁。不以字符串「已清除」跨修订放行。

视觉门禁以「角色＋造型」划分必需子项，不按当前人物页签分配。即便同批交付，每项也有独立提案、候选序列、成果修订、草稿和回执。采用就结束该项，切回只看已选结果；退回只重做指定项。新稿或上游画风变更时，仅为确需重新选择的项签发新提案，旧提案不能再次提交。

| 默认顺序 | 成果与提交 | 后继 |
| --- | --- | --- |
| 目录 | 展示全卷连续目录与原文对照，按卷、作品、章身份改名调序。确认一次写入真实标题、顺序、所属索引和修订，内容、段落与会话仍跟原章。 | 仅含原图 EPUB 进入下行；其他来源直接完成目录门禁。 |
| 目录确认后的插图筛选 | 同一目录实例的后续子项。按导入报告给原图、所属卷章、推荐及用途，可保留或排除；默认停下，自动由资料员写筛选结论。筛图决定制作参考，不决定是否分享原文。 | 筛选已写入才准备视觉；不新增第四门。 |
| 首章视觉 · 画风 | 样张、补充参考和画风说明组成一个选择。提交锁定画风版本，生成主视觉封面另算。 | 只有版本已提交才按此版准备必需角色和造型集合。 |
| 首章视觉 · 主要角色 | 同一视觉实例内逐人逐造型查看、切换、采用，保留其他选择。生成候选、监修通过或计划跳过、采用、整门定稿分开记录。 | 每个必需项均已有匹配画风的合格采用版才通过，最后一项提交即结门；换画风按 §8 重算，不用旧版凑数。 |
| 首章试玩 | 有真实可玩的首章发布修订才开播放器，包括已落可用占位的章；缺必需成果去具体修复。 | 「开始连续制作」就是批准这一版试玩并按 §5 回队，不再弹启动确认；停止中改称「确认试玩」，只保存。 |
| 自定义检查点 | 步骤完成后按有效计划生成该次检查点；章末停顿绑定实际章及该次完成修订，章末发布事务产生，读取时不能重复产生。 | 通过才推进相应后续；逐章停顿来自步骤表，非独立预设。 |

### 4.2 草稿与决定

主区当前等待步放唯一「去审阅」，会话保留制片的问题文本和上下文，不复制按钮。审阅页显示真实对象、版本和返回路径。目录、插图、画风、角色编辑按作品、实例、子项、成果修订存独立草稿；查看、排序、切人物、暂离、取消编辑均不写正式成果。暂离保留，明确放弃只清该稿。已提交的子项立即可见，不因退出撤回。提交失败留稿和具体原因，基版改变时对照新版重新应用，不覆盖。

画布、决定卡与口头定稿调用同一决定操作。绑定**开始撰写时**的作品、事项、提案、子项、对象、成果修订和决定类型，切人物不重绑已有意见。通知只定位。先按原决定类型解释意图，再匹配它允许的动作和选项：

- 仅在选图决定中，「第三张」才指该版候选序列的第三张；「就这张」还要有明确选中的图。没有对应候选、序号无效或指代不清时不执行，必要时由制片问清对象。
- 付费批次要明确同意执行这批工作，改画面要同意所述新方案。展示了示例图也不等于允许用图号批准；「第三张」不能启动整批重画。禁止将未识别的选择降为通用批准。明确合法的决定直接执行，不追加确认。
- 不按当前页、最后打开卡或最新付费提案猜；版本已变展示实际差异或原回执，不转批新版。退回只有带原目标、版本、意见发送成功才生效；原稿失去批准资格，交付后同项新提案。新稿沿用该次返修的发起来源，另列执行职务。普通聊天、清除定位或离开退回编辑不携带隐形退回意图。取消高花费提案保留原成果和其他工作；若原问题仍在，回到该问题。

**回执**返回实际写入、已处理子项、剩余事项、执行状态、结果链接和真实队列位置。批准不等于执行完；同一决定重复点击、另一入口提交相同选择或重启重放均取原回执及后续进度，不重复生效。相反选择显示已生效结果。认领、写入、排队之间的恢复见 K1。

## 5. 停止意图、制作槽与恢复

作品的**制作需求、手动停止意图、等待条件、队列资格、在途任务和会话状态**各有来源。只有存在可执行工作、未手动停止、该任务的依赖满足且无适用阻断才可入队；获槽才执行。等待门禁阻止越过它的生产，不阻止明确请求的本项修复、退回改稿；这些生产任务仍需排队。局部故障不杀无关工作。全局槽只分空闲／制作中，作品可空闲、制作中、已停止、待确认、排队中、需要处理、已完成。显示优先看手动停止，其次实际占槽或排队，否则看门禁或阻断异常、全部完成、尚未开始；事项并列显示。章的等待／制作中／已发布与异常、占位正交；完成作品可仍有非阻断事项。会话独立显示运行、待确认、出错、中断、空闲或已完成。

| 操作／事件 | 改变 | 保持不变 |
| --- | --- | --- |
| 立即停止 | 制作、排队、等决定或出错仍有工作时可用。不经模型，先持久化本作停止意图，撤出可运行队列，阻止新派发，向本作所有模型回合、工具、素材池任务传播取消；迟到不可取消结果丢弃。按实际中断记录标任务及会话，释放槽后选下一部。 | 已提交成果、门禁、提案、其他作品和未中断会话。等待中也能先停后批准。 |
| 停止中批准、重试、返工 | 本地决定和可逆写入照常；待执行生产工作持久保存，标「继续制作后执行」。 | 不清停止意图，不排队、不付费启动。所有入口，包括采纳、降敏、批量和下游冲突，遵守同一规则。 |
| 继续制作／恢复本章制作 | 解除本作停止，后者定位到有真实恢复点的章；重检门禁与依赖，按未完成任务重新执行，返回仍等待、排队或制作中。 | 不批门禁，不把所有中断会话改空闲；工作回合真正接续才更新对应中断记录。专项无章级恢复按钮。 |
| 继续这次对话 | 仅恢复指定会话失败或中断的尾轮，按保存的输入和定位继续；平台承接后更新这一项，失败仍挂在原处。用户明确发起的对话可独立进行，产生的生产动作仍遵守停止意图。 | 不恢复工作流、不清其他会话、不越过决定、不自动派生生产。 |
| 等人／完成／无可运行工作 | 让槽，立即调度下一部。实际解除当前门禁阻断且有后续工作的作品回队首，不抢占；若下一子项仍等人就不入队。 | 解除普通事项不提优先，已有队位不变。手动停止优先；停止中通过门禁不自动回队。 |

**中断属于具体执行，不是作品或职务的永久标签。** 从未获槽的任务撤队后仍是「未开始 · 等待继续」，不建中断事项。只给确已开始、未交付且被中止的执行记原因、责任会话、尾轮和恢复点。再次排队不代表已恢复；真正接续时记录新旧执行的对应关系，同次更新步骤、会话和原事项。交付或发现已有交付凭据时结清该执行的中断，历史仍可查，不再提示继续。再次中断记在新执行上。恢复某条对话不重复运行已经交付的工具或生产任务，也不清无关专项。

队列与书库最近活动独立，列占槽者、排队顺序、等待、异常和已停止作品，可直达。**排到下一位**只提高作品优先级；**立即切换**就地说明中止在途、保留成果、原作回队，不另弹确认。确实中断原作的在途任务并记录恢复点再交槽，不写手动停止。**章级优先**只改变本作下一个可选章，能设置、取消，不抢当前任务、不绕前置门禁；多章同级按设置次序。前章未写用前章预览摘要衔接，不连带提前前章，前章写完不自动回改。调序按修订可撤销，不逆转已执行调用。

逐章和整卷先写再画都从当前阶段可选章中按同一优先规则选择。撤销调序只还原尚未消费的队位，不写回已发生的抢占、占槽者、任务或会话快照。

**重启**：首次取队列前从书库绑定恢复各工程的队位、停止意图、未完决定与执行记录，先协调写入和回执，再给快照。仅原来实际运行而未收尾的会话转中断，缺配对工具结果补明确的中断结果。原排队者恢复顺序；崩溃中断的在途步骤显示真实恢复点，等用户继续，不把停止当作门禁或自动重播付费请求。仅完整完成、输入散列相同且未人工插话的步骤可复用，不用散列续聊。显示最后提交的成果；无逐场提交证据时只说「本章演出尚未完成，将重新执行演出步骤，已保存的剧本保留」。

## 6. 成员、会话与定位

成员行指向实际的 `sessionId`、当前工作和可选焦点。多项打开该成员工作列表；空闲打开真实历史或成员卡，不猜当前章、不捏造工作。成员卡锚定行旁，显示职务、当前动作、近期真实成果、当前范围规则、有效模型及来源。切换器列待处理／出错、运行、中断、历史、专项，按最近活动显示成果或时间；编剧、审稿、导演按卷章折叠，资料员有导入、卷、设定集会话，画师和监修按资产域分组，跨卷资产不挂在初次出场章。搜索覆盖所有状态。只显示发生过的会话，已完成可在原线续聊。

`workId + 职务 + Anchor` 解析自然会话，已有会话用其真实身份。定位属于消息，不拆会话。按身份改名仍是原对象；删除、拆分、合并保留旧会话、原名和有效后继链接，不转给同名对象。章节链先给该章的编剧、审稿、导演及关联资产清单，再按具体图选「找画师改」或「请美术监修看」，双方按同一对象关联。

| 入口 | 会话锚点 | 消息定位（Focus） |
| --- | --- | --- |
| 全局决定、停靠输入、跨职务连锁 | 制片 `work + workId`，一作一条主线 | 决定引用、章、句、图或目标集合 |
| 目录、筛图、卷综合、档案 | 资料员 `import + importId`、`volume + volumeId`、`bible + workId` | 段、章、插图、条目及具体字段 |
| 台词、审稿、演出 | 编剧／审稿／导演 `chapter + chapterId` | 场、稳定句、稿件修订，不用说话人替代句身份 |
| 画风及补充参考、角色及表情、地点及变体 | 画师／美术监修 `style + workId`、`character + characterId`、`location + locationId` | 资产、版本、来源及必要的场次 |
| 章节 CG | 画师／美术监修 `chapter + chapterId` | CG 资产及版本、场次 |
| 跨对象或规则专项 | 支持该范围的职务 `rule_topic + topicId` | 明示范围、规则或对象集合；不开放无范围空聊 |

发起者与执行者分列。常规来源写「制作计划」，专业交付和修改署真实职务；创作者要求的批量返工仍署创作者发起，制片主动调整才标制片发起。制片是唯一主动向创作者发问的职务，不假称派发代码步骤。创作者直聊后专业成员直接回应，只改职责内成果和自身规则，结果摘要同步主线；连锁重做回制片征询，反复意见可提议沉淀为角色规则。

制片停靠输入和主线共用按作品、会话保存的文字、附件、定位和明确的回复对象。聚焦只转移光标；从另一对象打开不覆盖已有草稿（只有附件也算），可用 `@` 明确查看、更改或清除定位。成功发送才清已发稿。普通发送、工具循环插话、后续追问、恢复都让模型收到可读的定位上下文和附件，时间线只显示原文、附件和语义定位。空闲直接发；运行中默认下一轮生效。若正在出图，选定具体任务后可仅打断该图重画或指定同域下一张生效；没有下一张则说明未安排，不中止整会话。完成后按返工权限处理；停止、等待和出错时只显示当下能执行的动作。

可以只发附件，不填占位文字。附件本身不是批准指令。打断单图只取消所选尝试，批内其他图保留原执行和进度。

## 7. 剧本批次、历史与下游

剧本按作品选章、场，缺稿回该章制作进度。保留原文对照、台词和演出指令、注音、停顿、标记、表情、增删移动、重写候选及逐句差异。**一章一个显式批次**，跨行跨场不丢稿；正文上方始终写「未保存几处」或「已保存 · 第几版」，1100px 也保留。场次选择器优先，版本入口可进更多菜单。保存按钮和快捷键相同，一次原子写入整批，得到一个章修订。并发时仅自动合并稳定行未变的独立文字／表情，碰同字段或结构变化时对照原稿、现稿和草稿，由用户处理。

有未保存批次离开时在来源章提供「保存并离开」「保留草稿」「留在这里」；留稿直接离开，不二次确认。草稿、撤销栈、历史、冲突与播放位置均按实际作品和章保存。仅当本章确有导演／素材任务读取旧修订时，保存结果才带 `conflictProposalId`。主线和编辑器显示同一批次的两个选择：**中止旧出图按新版重来**仅取消列明的旧任务，按新稿重新调度；**先让当前批次跑完**不扩入新版任务，交付标明旧稿修订，不覆盖新版。再次保存若仍有冲突，按实际在途重新冻结，旧决定指向替代项。切章不携带别章选择。

**冻结的是整批输入。** 决定引用确实已开始且在读旧稿的任务，不以「本章有未完成工作」代替。选择跑完后，后继演出、出图、监修、重试与恢复均沿用该批的章修订和内容引用；已产出的新依赖也由本批成果引用衔接。即使编辑器又保存两次，按第 4 版启动的导演交给画师的仍是第 4 版，显示值取回执而非当前修订减一。只有新批次重取输入。工作稿、旧批交付与当前发布版分别保存，旧批完成不切换新版发布指针。

同一保存批次内对同一行同一字段的多次修改，撤销比较批前值与最终值；批内中间值不算后续独立修改。

| 动作 | 写入与结果 |
| --- | --- |
| 撤销本次修改 | 操作卡固定引用当时的对象、前后修订、文字差异或两张图版本。无后续冲突则反向应用这一次变化并写新修订；保留后续独立修改，同字段或依赖冲突先显示合并差异。重做也针对该差异。 |
| 恢复此版 | 对完整历史内容建立新的当前修订。图片复用旧 `versionId` 和字节，记录恢复动作，不新增相同图片版本行；不改历史卡，不处置其他候选。 |
| 采用候选 | 仅明确采用所选 `versionId` 或明确放弃该候选组才结束对应待选项。已在用不重复记采用；离任正式版归历史，不回到待选。候选只供比较，不改变舞台。 |

规则、目录、步骤表、配置、设定条目、剧本、素材、队列各查实际目标修订，不用作品总修订代替。展示已使用的下游范围；撤销、恢复不退费用，不暗中重做下游。

## 8. 设定集、资产依赖与画风库

设定集和审阅共用详情。角色含档案、外形锚点与变化时间线、全部造型及表情；地点含描述和昼夜天气变体；生成 CG 与原书插图分来源、用途；画风含主视觉、补充参考和说明。另有世界关系、时间线、伏笔、剧情骨架、术语、原文与章附注。术语并列原文、译名、注音和使用说明；原文按段对照，`.notes.txt` 章附注单列，不进正文或剧本。全域可筛过期、占位、待确认、冲突，条目可新增、改字段、对证据、直达资料员；图片可上传替换、挑候选、查历史、恢复、直达画师或监修，不只主角支持。

读系列 → 卷 → 本作覆盖，展示来源和使用场次。普通维护一律落本作覆盖层，不写回继承来源。手动、工具、审阅、错误处理的正式图片变更共用一次领域提交：标准 WebP、版本账本、正式文件、登记表、当前版本和修订一致，更新使用处、占位与过期依赖，同步专业会话和主线。候选产生和监修结论分别记录，不抢正式指针。

从审阅、设定集或库中换画风都记录确切画风版本，按依赖标旧造型过期；换基准图同样标相关表情／变体。旧图可查看、可保留供已发布内容使用；当前视觉门禁未结时不得冒充新版本通过，已结门不自动重开或返工。可以保留旧差分或明确发起重绘；仅提交重绘不清过期，依赖匹配的新版真正采用才清。

作品的画风采用修订、采用的画风内容版本、库条目及其版本分开记录。恢复旧画风只递增本作采用修订，显示和使用所恢复的原内容版本，不取库中最新版。每张图在派发前固定其基准图与画风版本，交付按原输入登记，再和当前依赖比较。途中换基准或画风，旧结果只作旧版候选，不清过期、不自动采用。单图与批量每一张的采用都走同一正式写入；使用处和舞台只读该资产的正式指针。

**应用级画风库**无工程也可独立新建、重命名、删除、上传与移除参考、改分类标签和彩色属性、编辑说明、启动／停止分析、逐张确认或弃样、确认入库并递增版本。保留样本／原图参考模式、人工试画（人物参考、创意建议或润色、手动生成与删除）、版本浏览。没有作品时不打开作品会话。作品内明确选择库中画风和版本，引用并保存本作所需快照；库后续更新不暗换作品，不自动重画。

## 9. 失败图、返工与占位发布

章详情从事件还原制作链。每张失败图给章、场、用途、失败尝试和版本、原因、责任会话、已保留成果。露出「重试这张图」「选用已有候选」「用占位图继续」，更多里有本地替换、只改措辞、改画面方案、找画师。设定集同一张图调用相同操作。

**一个失败只有一个执行归属。** 原失败、附属改画面方案、当前修复尝试共用同一事项。提方案不启动，也不多算一项；批准方案、原样或改措辞重试、采用候选、本地替换、使用占位都竞争同一次失败的处理权。先被接受的选择确定去向，其他入口同步显示实际队位、进度或结果；未选旧方案失效，不能另起一次付费请求。拒绝方案只撤方案；新尝试再失败时，原事项改指新失败，不能重用旧失败的批准。占位交付后另行补图以该占位修订为目标。

- **单图**绑定该次失败和资产修订。原样重试或不改画面只改表述，无需确认，只安排该图。提交后显示排队、运行、检查，保留原失败、旧图或占位；交付合格并按计划采用或明确替换才清相应异常，失败回原项。单章重试同样直接走代码，不等于重做整章。
- **修改画面**（含改变内容的降敏）先存制片提案：原方案、新方案、缘由、影响的具体图和版本。能关闭后重开；同意才按新方案重画，拒绝仍可处理原失败。没有新方案不提供虚假的批准。
- **覆盖或高花费**的重做整章、重综合整卷、重排演出、重新审校、批量重画等冻结实际对象、输入版本、去重素材、共享使用处、旧成果保留方式和将触发的工作。主线展示 §12 用量参考，批准后逐目标执行，显示待调度／执行中／成功／部分失败及每项结果，重试只补失败项；输入变化显出受影响目标，不扩大或缩成第一张。冻结前三章 12 张就只派这 12 张，不把引用它们的第四章误列为执行中。

**发布判定只有一套**：可编译的已提交剧本和演出、全部必需资源可解析且当前发布条件满足，才写发布快照。已明确选用或按计划重试耗尽后正式落盘的可用占位算可解析，真正缺件不算；占位不是监修通过或首章造型定稿。发布快照固定剧本、场景和资源版本，返工草稿不污染上一可玩版。

| 结果 | 首章、调度与完成 | 玩家与分享 |
| --- | --- | --- |
| 缺必需成果，尚无可玩版 | 不发布、不进首章试玩，定向修复，不能算完成 | 明说该章不可玩，包内只留目录位置 |
| 已发布且使用占位 | 进入真实首章试玩；保留非阻断补图事项，日常调度跳过已发布章，不靠反复重跑消异常；所有必需步骤、门禁完成可标全作已完成 | 工程、安装包可玩，预览列占位章，允许导出 |
| 正式替换完成 | 更新引用该图的发布快照和事项，不重做整章；仍有其他占位则保留相应提醒 | 广播正式资源变化，下一次导出用新快照 |

## 10. 作品设置、模型与故障恢复

设置抽屉以已保存修订创建本作草稿；切页不提交，返回可接着改，放弃只清草稿。保存一次提交变更，成功才更新修订。制片工具与手工入口共用相同写入与冲突处理。已启动步骤显示读取的设置修订，下次派发取新值；模型切换从同一会话下一轮生效，保留上下文。

| 作品字段 | 合法选择 |
| --- | --- |
| 作品名称 | 独立改名操作，保存后同步作品文档、书库与系列中的作品标题；不改卷名、系列名、目录位置或身份。 |
| 改编、演出、要求、目标语言 | 忠实／均衡／精简（`faithful / balanced / condensed`），疏／标准／密（`loose / standard / aggressive`），`requirements`、`language`。目标语言直接写作品，不改界面语言。 |
| 输出与外观 | `2K / 4K`、主视觉派生或手选主色（清空回派生）、自定义标记。 |
| 计划 | `default / full_auto` 可应用；`custom` 是自定义后的读取结果。逐章／整卷先写再画，忠实度与风格审查对应实际计划步骤；逐章确认用章末检查点，不另造开关。 |
| 成员 | 全组、职务及当前章规则按实际范围显示，编剧另有全局默认与本作采样、输出替换。 |

首次引导与全局设置共用同一界面语言。成员卡的本章规则读写都带当前章身份，切章重新取值。模型可用性由有效绑定与能力检测决定，不按模型显示名判断。

**统一绑定**：全局设置和作品成员卡都按七职务展示，本作覆盖优先，可清除回全局，列实际模型、来源与回退。制片、审稿、导演、画师规划对话默认主模型；资料员快速、编剧写作、画师下可选差分快速子项，快速／写作未配回主模型。美术监修优先视觉，否则回退能识图的主模型。画师实际生图单独要求图片生成接口，不能用识图替代。

模型问题在「需要你」显示预检还是运行故障、职务、能力、原因、受影响对象、真实重试记录、已产生用量及仍在运行的工作；与成员行同源。只显示匹配动作：

| 问题 | 恢复操作 |
| --- | --- |
| 缺模型、密钥、接口地址或上下文配置 | 去实际全局绑定／本作覆盖，补齐后重新预检；不冒充已启动。 |
| 不识图／图片生成接口能力不符 | 监修配视觉或在本作步骤表跳过监修并重算有效计划；生图去图片接口选支持所需能力的模型。 |
| 认证或权限失败／余额不足 | 去连接设置更新凭据或权限；补足余额或换可用连接后重试原任务。 |
| 网络不可达、限流／服务请求失败 | 列已发生的传输重试；检查网络、服务或更换连接，重试具体失败请求。 |
| 上下文超限／内容被拒 | 压缩上下文、缩小引用或换更长上下文模型再试；图片拒绝按 §9 区分改措辞和改画面。 |
| 工具循环 | 连续等价调用无进展或同错先提醒换思路一次，再卡死才中止；可输入具体意见后重试该尾轮或换模型。 |
| 输出卡死 | 分开说明流式无新输出超时与机械复读；中止本次请求，提供重试、换模型，复读可改意见，无输出可查网络。 |

不设模型轮次、工具次数、费用停线或额外确认。修配置不等于任务成功；预检按复查结果，运行异常按原会话／步骤／单图的实际重试结果更新。「重试这次对话」不启动制作；仍有在途工作可立即停止。

## 11. 首章试玩、工程与纯玩家

首章审阅和工程试玩共用播放器，控件在预览舞台外。未指定章先续本作有效进度，否则首个已发布可玩章。指定章不可玩时保留该章标题、原因、处理入口和其他可玩章，不静默换章；全作无可玩章回制作进度，纯玩家显示目录及未就绪。缺内容绝不用另一章剧本。

工程默认唤出制片定位当前句，可直达编剧、导演；舞台按实际显示对象选背景、任一人物立绘、表情或 CG，再选画师／监修。发起时固定句或资产版本，继续播放不移动意见焦点。展开面板不离开当前审阅、舞台或播放位置。正式改句后按稳定句重编译并原位恢复；句已删优先同场后继、再前句、再临近可玩场并说明落点。正式资源变化按新修订热换所有相关舞台图；候选、单纯过期提示不换图。

舞台选图从选中图层取它自己的资产及版本，不借用背景、说话人、剧本或画风修订。工程续玩也保存作品、章、场和稳定句身份，不保存可变行序。

安装包离线读安装资源，无模型、制作侧栏或编辑。保留目录、历史、自动、已读跳过、存读档、重看、全屏和章末等待。进度、快照、已读与存档按安装作品及版本隔离，跳章、读档和播放推进都写续玩位置，重开可续；更新按稳定位置迁移，无法匹配的旧存档保留归档。

安装版始终展示包中完整目录，按章读取对应发布快照和占位信息。仅目录章可见但不可播放；章末不把它当成已发布下一章。可玩数为零仍可安装、查目录和另存工程，不访问不存在的首个可玩场景。

## 12. 用量、分享与通知

**用量**：制作台「今日」取本地日期起止和本作，明细按真实请求归属到作品、职务、模型、章或跨章任务，不从模板补出跳过的调用。全局按选定日期范围汇总，作品状态另读实时投影。显示请求、输入输出、缓存、图片和已计价美元；无价格不是零，混合时标未计价部分。高花费卡给同类历史用量、会增加的调用和本作用量入口，不做人民币估价。

**分享**：每次从书库菜单或作品设置新建独立操作，默认该作、不含原文。范围可选单作、整卷、整个系列，分别列真实成员、目录、可玩章、占位章、仅目录章及内容清单。切作品或修改范围、原文选项就重算，不继承别作选择。预览和实际打包共用冻结清单：

- 只写范围内必要目录、发布版场景、正式采用的作品资源和实际引用的继承资源（含可用占位）；未发布章仅留必要目录位置，剔除在制稿、候选、历史版本目录、未采用素材及其登记引用。工程附件和用户上传参考原图永不入包。
- 「包含原文」才纳入范围内可分享原文及原作 EPUB 插图。跨范围或混有未发布内容的整书源文件不能原样复制；只写对应已发布章的提取正文和可归属原图，过滤导入报告、预览和引用。预览列明实际包含项，不能靠玩家禁选隐藏正文。
- 保留真实进度、取消和失败重试。系统双击包只提示查看，保留编辑和播放现场；实际前往走 §2。可选多个包，逐包逐作列新作、可更新、当前版、旧版；仅安装新作和选中的新版，迁移存档，当前不重装、旧版不覆盖。按操作显示结果、取消清半成品、失败可重试，也可另存独立工程，不修改原工程。
- 预览、包内容、安装检查、纯玩家与另存工程沿用同一份有序卷／作品／章目录。总章数取目录长度，可玩数只数实际可玩的发布记录，不能从数量反推前几章已发布。另存复制包内全部目录及已有发布内容，保留章序、标题、占位和来源发布身份；未发布部分不合成正文或场景。另存使用独立工程身份和引用映射，不覆盖安装版及其进度。
- 同一包内的可更新作品逐部勾选。例如 A、B 都有新版，另有新作 C，只勾 A 就安装 A 的新版和 C，只迁移 A 的存档，B 的版本和进度不动。

**通知**：站内和系统使用同一目标。先按所属作品及事项查当前结果，再走 §2。待决定去制片主线的对应卡和审阅目标；错误去具体章／图、责任会话及焦点，资料去证据，模型问题去该故障卡；新章就绪去指定章，完成去本作续玩。已处理、取消、替代或过期链接只显示该次结果及有效去向，不生成新任务、不重新提交，也不跳另一作品的同类卡。

## 需要的契约与后端变更

以下是目标契约，**复用**标记当前实现，**改／新增**是要落地的差异。行号相对 `ac-integration`；未带包前缀的路径相对 `packages/creator/src/`，`UI/`、`Format/`、`Player/`、`Desktop/` 分别指 `packages/ui/src/`、`packages/format/src/`、`packages/player/src/`、`apps/desktop/src/`。

按作品调用的命令和事件均带 `workId`，对象引用含 `kind, id, revision` 和适用的 `volumeId, chapterId, sceneId, assetId, versionId`。`Route` 含 `workId, view` 和适用的 `itemId, proposalId, cardId, sessionId, role, anchorKind, anchorId, focus, chapterId, resultRef`。

UI 只读 `creator/contract`；下文存储列不是对界面的透传字段。所有工程表纳入单版 `project.db`，不引入旧工程迁移或第二套过程日志。

### K1. 门禁、事项与决定（B1、B2、M2）

**复用** `crew/workflow/plan.ts:256-326,544-578,594-628` 的分层、停顿与首章判断，`crew/tools/source.ts:469-495,1211-1282,1871-1938,2156-2174` 的导入报告、目录操作和筛图，`domain/project/store.ts:1527-1592` 的条件认领，`domain/project/database.ts:221-240` 的待选成果和文件写入意图。替换 `crew/workflow/scheduler.ts:277-309,1089-1127,1255-1269,2863-2938` 的字符串放行、整批视觉和固定修订；消除 `app/runtime.ts:3717-3745,4106-4191` 的两条批准路径。

- **改读取**：`workflow.get/update/applyPreset` 返回 `planRevision, sourceRevisions, steps[].{stepId,enabled,gate,pauseAfter,pauseNote,sourceScope}`，保留节奏与领域重试字段。`canvas.get({itemId,partId,cursor?})` 返回 `gateId,planRevision,requiredParts[],activePart,draft` 及对应成果。每项独立返回 `partId,proposalId,target,resultRevision,resultRef,candidates[],adoptedVersionId,inspection,styleVersionId,status`；造型项带 `characterId,outfitId`。目录返回 `nextCursor,total,baseRevisions`，草稿不依赖已加载区间。
- **新增事项接口**：`crew.items({status?,chapterId?,sessionId?,cursor?}) → {items,actionableCount,nextCursor,seq}`、`crew.item({itemId}) → Item`。`Item = {itemId,sourceKind,sourceId,status,priority,createdAt,blockingScope,blockedIds,target,reason,impact,ownerRoute,actions,proposalId?,gateId?,partId?,resultRoute?,supersededBy?}`。
  - 业务写入同步更新索引，提交后发 `crew.itemsChanged{seq,changedIds,removedIds,actionableCount}`。既有 `pending_action` 的 `pendingId` 也是来源，非第二个徽数。
- **改决定**：保留并扩展 `session.proposal.resolve` 为唯一提交入口，删除独立 `canvas.confirm`；`finalize_canvas` 不再标全作完成。输入 `decisionId, itemId, proposalId, gateId?, partId?, target, expectedRevision, decision, selection?, reason?, sourceEntryId?`。
  - `decision` 为 `approve/reject/return`。`DecisionRef{workId,itemId,gateId?,partId?,proposalId,decisionKind,target,resultRevision,allowedActions,orderedCandidateVersionIds?,selectedVersionId?}` 随消息保存。只接受该提案当前合法的动作与对应类型的 `selection`；选图序号仅对 `choose_style/choose_outfit/choose_asset` 有效，解析为序列中的版本身份。`execute_batch/change_visual` 必须有对应执行意图；不匹配不认领、不写入。
  - 目录只传稀疏 `selection{baseRevisions:[{workId,outlineRevision}],renames:[{kind,id,workId,title}],moves:[{kind,id,workId,afterId}]}`；`kind` 为卷、作品或章，`afterId=null` 表示同级首位，移动按请求顺序应用于同一父目录。共享卷名或同级排序变更带齐受影响作品基版。`work.outline_revision` 独立递增；服务端先校验所有基版，再在完整目录上合并改名与移动，交给既有全序写入，一次提交所有索引、实际顺序及修订。冲突整批不写，保留稀疏草稿。作品改名复用 K7 领域操作。
  - 其余选择分别为筛选 `illustrations[{illustrationId,keep,use}]`、视觉 `assetId,versionId,styleVersionId`、试玩 `publicationId`、批次 `batchId,choice`、改画面 `assetId,failedAttemptId,planRevision`。改画面与硬重试共享 K6 的认领事务。
  - 新增 `crew.decision({decisionId})`，提交与查询均回 `DecisionReceipt{decisionId,proposalId,acceptedSelection,writes[],status,remainingItemIds,executionIds,queue,resultRoute}`，进度发 `crew.decisionChanged{decisionId,status,resultRoute}`。
- **存储**：新增 `workflow_gate(gate_id,work_id,scope_kind,scope_id,step_id,execution_id,plan_revision,input_ref,status)`，同一步执行唯一；`gate_part(gate_id,part_id,kind,target_id,required,result_revision,result_ref,style_version_id,adopted_version_id,inspection,status,proposal_id)`；
  - `crew_item(work_id,item_id,source_kind,source_id,status,priority,blocking_scope,blocked_ids,target_ref,owner_route,result_route,superseded_by,created_at)` 唯一来源键为作品＋来源种类＋来源身份，文案从来源读。
  - `gate_part` 在同一门禁内按角色和造型唯一，`proposal` 增 `item_id,gate_id,part_id,result_revision,result_ref,decision_kind,allowed_actions,candidate_version_ids,origin`，每个子项的每版成果只有一份提案，唯一键为 `gate_id,part_id,result_revision`。`decision(decision_id,proposal_id UNIQUE,choice,selection,reason,source_entry_id,state,writes,execution_ids,queue_effect,receipt)`。退回写原版意见并结束该提案，新稿另建提案、复用事项。草稿见 K4。
- **恢复顺序**：先查已认领提案的决定；否则在同一事务校验目标修订、认领 `pending` 并保存选择。认领后断电，从已存选择执行；按 `decisionId + target` 幂等落业务修订、文件意图、子项进度、执行目标与待回队标记，失败保留可恢复状态。写入后断电只补未完成文件意图和调度，不重做写入。按执行身份合并队列需求，回填队位／停止／等待及回执；排队后断电由现存执行记录归并。`approved` 只表示认领，全部目标交付才 `executed`；部分失败见 K4。外部付费请求的请求键、受理与交付凭据存于 `model_request(request_key,execution_id,target_id,provider_ref,state,result_ref)`；已交付只复用结果，状态未知先按供应方凭据核对，无法核实标结果不明供明确重试，不自动重发。
- **消费**：creator 的计划、调度、工具和编辑器同写；UI 准备、制作台、审阅、会话、错误视图及 Desktop 通知共用事项和回执。

### K2. 会话、来源与插话（B3、M3、M4、N2）

**复用** `contract/crew.ts:104-130,191-201,893-998`、`domain/project/database.ts:68-98` 的会话、线性条目、定位和来源；`app/runtime.ts:3425-3476` 按锚点打开，`crew/roles/registry.ts:94` 已支持资料员设定集。以 `crew/workflow/scheduler.ts:913-948` 的模型正文／显示摘要分离改 `agent-runtime/runtime.ts:229-255,1032-1047` 及 `agent-runtime/session-store.ts:400-407` 的水合。

- **改** `session.open` 按 §6 解析，统一 `crew/workflow/asset-pool.ts:284-315`、`domain/assets/store.ts:140-173`、`app/runtime.ts:4042-4073`，不截字符串猜资产。`workflow.chapter.chain`、`crew.summary.roles[].activities[]`、`session.list` 均返回 `sessionId,role,anchorKind,anchorId,linkedSessionId,focus,currentAction,taskId,origin,executorRole,lastResult,updatedAt,status`。
  - `session.open` 专项加 `scopeRefs[]`。`focus` 保留 `id,kind,chapterId,sceneId,sentenceId,assetId,versionId,field`，加 `objectRevision,decisionRef?`，显示摘要另算。
- **改** `session.send`（`contract/crew.ts:931-945`）：`text?` 非空正文和 `attachmentPaths?` 非空附件列表至少提供其一，仅附件时模型消息直接用附件内容，不合成正文。保留 `auto/steer/follow_up`，加 `replyToEntryId?, decisionRef?, assetAttemptId?, imageTiming?: interrupt_one | next_image`；回 `entry,sessionId,mode,effectiveAt,affectedAttemptId?`。单图取消用单任务信号，不用 `session.abort`。
  - `session.retry` 加 `tailEntryId,instruction?,interruptedExecutionId?`，返回 `executionId,resumesExecutionId?,session,status,itemId?`。`session.delta` 补 `entryId,origin,executorRole,focus,taskId,executionId,effectiveAt`，卡片与主线同步保留相同发起者。
- **存储和消费**：`session` 增 `scope_refs,last_entry_id,last_preview`；`session_entry` 增 `origin,executor_role,reply_to_entry_id,decision_ref,task_id`，沿用 `focus_json`，附件只存引用。对象变更记 `anchor_redirect(work_id,kind,old_id,old_label,successor_ids)`。creator 角色运行时、素材池、恢复共用装配；UI 侧栏、切换器、播放器、剧本、设定集和主线直接消费 Route，不按职务猜会话。

### K3. 看板与长列表（B4、M9、N1）

**复用** `domain/project/database.ts:42-66,100-118` 的章和资产索引，`contract/crew.ts:617-679,1069-1089` 的概览、摘要、会话增量和章链，`agent-runtime/stream-bus.ts:142-157` 的摘要／当前会话订阅，`contract/usage.ts:52-62` 的引用统计。调整 `app/runtime.ts:682-700,1608-1614,4342-4397` 全读历史和图片版本的行为。

- **持久来源**：每次步骤状态变化同步写 `workflow_step_state(work_id,scope_id,step_id,execution_id,plan_revision,settings_revision,input_revision,status,session_id,action,output_ref,resume_ref,updated_at)`，每个范围每步保留当前投影，历史过程仍在 `session_entry`。演出提交更新 `chapter_asset_ref(work_id,chapter_id,chapter_revision,scene_id,asset_id,required_version,usage)`，联查 K6 的尝试与发布结果。`work.projection_seq` 随提交递增。重启按计划、这些记录、门禁、事项和会话重建，不从章序合成。
- **改** `crew.overview` 返回轻量 `seq,seriesId,volumeId,title,status,controls,roles,preparation,totals,actionableCount,queue`；新增 `crew.chapters({volumeId?,query?,status?,cursor?}) → {rows,total,nextCursor,seq}`。行含 `workId,volumeId,chapterId,title,seq`（章序）、`revision,steps[{stepId,status,role,sessionId,action,lastResult}],paint/inspect{done,running,total},published,playable,placeholderCount,itemIds,thumbnails`。
  - `workflow.chapter.chain` 另取场次、关联图及恢复点。新增 `crew.boardChanged{seq,chapterIds,changedScopes,totals}`，与首次快照同源，订阅切回或序列不连续时重读受影响范围。
- **改** `session.list` 增 `statuses,volumeId,query,cursor`，回摘要、`groupCounts,nextCursor`；`session.get` 增 `beforeSeq,aroundEntryId,cardId,proposalId`，默认最近一段，回 `entries,nextBeforeSeq,relatedProposals`。
  - `bibleAssets.list` 增 `domain,query,cursor`，只给当前缩略、版本数、来源、异常和下一游标；`bibleAssets.get` 按对象取详情，新增 `bibleAssets.versions({assetId,status?,cursor?})` 按需取候选／历史。目录同样按卷和游标读取，调序草稿跨加载段。UI 连续虚拟滚动、搜索全域；只订阅当前会话细流，切走退订。creator 存储层按索引查摘要和游标，不先全读再切片。

### K4. 编辑、版本、批次与依赖（B5、M5、M10）

**复用** `contract/editor.ts:192-245,277-289,320-327`、`editor/history/index.ts:309-340` 的原子保存和稳定行合并；`runtime.ts:617-639,971-981` 现有章同步，`app/runtime.ts:4936-4995` 已生成下游提案并返回身份。继承用 `app/runtime.ts:4353-4365`，正式图采用复用 `domain/assets/store.ts:568-592`。改 `domain/project/store.ts:1105-1127` 旧图回候选的行为；`app/runtime.ts:4514-4537` 已发变更事件，但正式采用只改数据库指针，须补齐正式文件、登记表及依赖更新后再广播。

- **新增** `crew.draft.get/put/discard({kind,ownerId,baseRevision,partId?,content?})`，类型为 `script/review/session/settings`，对应章、门禁子项、会话、作品。
  - `editor.editLines({workId,chapterId,editorId,batchId,expectedRevision,edits})`、`editor.undo/applyRewrite` 返回 `chapter,chapterRevision,changeId,conflictProposalId?,affectedTasks[]`，保留撤销结果字段；外层命令等同步完成再回传，不丢冲突身份。`downstream_chapter_rework` 经 K1 提交 `restart_new/finish_old`，只动冻结的 `taskId,sessionId,inputChapterRevision`。
  - `affectedTasks[]` 和回执带 `taskId,executionId,batchId,sessionId,inputRef`。每个任务创建时固定 `InputRef{chapterId?,inputChapterRevision?,chapterSnapshotRef?,assetId?,assetRevision?,baseAssetId?,baseVersionId?,styleVersionId?,styleSnapshotRef?,upstreamResultRefs[]}`，相关字段按任务种类必填。`finish_old` 使后续任务继承本批章快照，并引用同批基准和画风；`restart_new` 终止指定旧执行并以新快照另建批。运行、重启和交付都读原 `inputRef`，不从当前文档倒推。
- **改** `session.proposal.undo` 加 `expectedRevision`，新增 `crew.change.get({changeId})`、`crew.change.redo({changeId,expectedRevision})`、`crew.change.restore({changeId,expectedRevision})`。共用 `Change{changeId,target,beforeRef,afterRef,diff,impact,canUndo,conflicts[]}`；按实际对象取修订，不回传回滚快照。
  - `workflow.update/applyPreset`、`crew.rules.update/remove`、`bibleAssets.updateEntry` 加 `expectedRevision`。新增 `bibleAssets.createEntry({collection,entry})`；普通编辑去掉跨层写入选择，返回 `entryRevision,provenance,staleAssetIds`。
  - `bibleAssets.replaceUpload/adoptCandidate/restoreVersion` 统一加 `expectedRevision`，回 `changeId,asset,version,staleDependentAssetIds,affectedChapterIds`；`editor.selectImage` 和工具采用也走此通道。放弃用 `editor.discardPending` 定位对应候选组。
- **新增** `crew.rework.propose({actionKind,targets,reason,proposedVisual?,itemId?,failedAttemptId?})`；批次返回 `proposalId,batchId,frozenTargets,impact,usageRef`，单图改画面返回 `proposalId,itemId,failedAttemptId,planRevision`，不建批次。`crew.rework.get({batchId})`、`crew.rework.retryFailed({batchId,targetIds})` 按批次查结果和重试，进度 `crew.reworkChanged{batchId,targets,status}`。
  - `app/runtime.ts:1730-1807,1852-1886` 与 `crew/tools/crew-sync.ts:60-63,525-541` 的动作逐类执行：`redo_chapter` 从该章编剧重跑；`resynthesize_volume` 只重综合目标卷资料；`restage_chapter` 重跑导演；`re_review_chapter` 重跑审稿；`batch_redraw/redraw_chapter_assets/redraw_character_sprites` 按冻结图集派发；`art.desensitize` 只用已批新方案。共享图一份目标，多处引用；未批准的下游连锁另列影响，不隐式启动。
- **存储和消费**：新增 `crew_draft(work_id,kind,owner_id,part_id,base_revision,content,updated_at)`；`role_rule,workflow_plan` 加 `revision`，`bible_entry_revision(work_id,collection,entry_id,revision)` 单独计数。
  - 扩展 `history` 的 `change_id,proposal_id,target_kind,target_id,before_ref,after_ref,batch_id`，复用原 `previous,next`；`asset_version` 加 `base_version_id,style_version_id,inspection_status` 和历史态 `superseded`。
  - 批次用 `proposal` 存冻结选择，新增 `rework_target(batch_id,target_id,work_id,kind,input_ref,task_id,status,output_ref,error_ref)`，批次内目标唯一。creator 统一提交后发 `chapter.changed`、`bible.changed`、K6 图事件，UI 编辑器、审阅、主线、设定集、播放器共同刷新。

### K5. 单槽调度与恢复（B6、M7）

**复用** `contract/crew.ts:445-458,783-828` 的队列快照与 `crew.start/stop/resume/queue/prioritize`，`crew/workflow/queue.ts:185-253,586-593` 的优先和抢占，`crew/workflow/scheduler.ts:853-865` 的恢复。改 `crew/workflow/queue.ts:118-151,571-619` 的排队与让槽分支及 `app/runtime.ts:3166-3175` 未初始化即回空队列的做法。

- **改** `crew.prioritize({workId,preemptActive})` 显式传 `false` 排下一位、`true` 立即切换；不新增作品插队命令。`crew.resume` 可带 `chapterId` 定位恢复点。新增 `workflow.chapter.setPriority({workId,chapterId,priority:boolean,expectedRevision})`，设为或取消优先；调序均写 K4 可撤销变更。
  - `crew.queue` 和 `crew.queueChanged` 共用 `slotState,activeWorkId,entries[{workId,state,priority,order,manualStop,eligible,blockingItemIds,resumeRefs,activeTaskIds,revision}]`。`session.retry` 只改对应尾轮。
- **存储**：`work` 加 `production_requested,manual_stop,queue_priority,queue_order,queue_revision,resume_required`；`chapter` 加 `priority_order`（空即普通）。全局调度器从书库各工程绑定读取，按优先值降序、持久化入队次序升序还原；全局序号从已存最大值续排。原子认领后的重新排队用 K1 的 `queue_effect` 身份去重，只有门禁真正解除阻断才自动提到队首。冷启动先执行恢复、处理缺配对工具结果和已受理未完成工作，再发布队列。
- **任务与接续**：以 `taskId` 关联 K3 步骤、K4 批次、K6 单图和 K2 回合。新增 `task_execution(execution_id,task_id,work_id,batch_id,session_id,tail_entry_id,input_ref,status,started_at,interrupted_at,interrupt_reason,resume_ref,resumes_execution_id,finished_at,result_ref)`，只存执行归属和恢复事实，过程留在会话。`resumeRefs[]` 返回 `taskId,executionId,sessionId,tailEntryId,reason,lastResult,resumeRef`。
  - `queued → held` 且 `started_at` 为空不记中断；只有 `running → interrupted` 生成该执行的中断项。恢复请求只改变资格；实际开始时新执行以 `resumes_execution_id` 唯一关联原执行，原中断转已接续，更新对应会话、步骤与事项，发布 K1–K3 增量。已交付、被替代或已接续的执行不再返回恢复入口。重新中断另记新执行，不能用旧记录覆盖当前状态。崩溃只置 `resume_required`，不写 `manual_stop`。
- **消费**：creator 的开始、批准、硬重试 `workflow.chapter.retry`、素材池、返工与下游路径统一调用 §5 资格计算；不以 `autoStart:false` 模拟停止。UI 书库、状态卡、全局队列、章优先、恢复入口读同一快照。

### K6. 单图、发布与舞台事件（B7、M13）

**复用** `crew/workflow/asset-pool.ts:599-663` 的提案和 `app/runtime.ts:1774-1807` 的新画面读取，`project/player.ts:221-251` 的明确选章，`contract/events.ts:41-77`、`contract/crew.ts:681-705` 的变更事件。联改 `crew/workflow/scheduler.ts:487-520,1387-1399,1425-1457,1998-2045` 的素材收集、完成、跳过、发布和首章门禁，不再把「需要处理」等同未发布。

- **新增** `workflow.asset.retry({itemId,assetId,failedAttemptId,expectedRevision,mode: same | rephrase,instruction?}) → {taskId,attemptId,status,queue}`、`workflow.asset.usePlaceholder({itemId,assetId,failedAttemptId,expectedRevision}) → {changeId,affectedChapterIds,publication}`。
  - 改画面走 K4，提案存 `previousVisual,proposedVisual,reason,assetId,versionId,failedAttemptId,planRevision`。单图不生成批次。`workflow.assetChanged{taskId,attemptId,status,assetId,affectedChapterIds,itemId}` 更新该项进度。
- **执行归属**：`asset_attempt(attempt_id,task_id,execution_id,work_id,asset_id,input_ref,chapter_id,scene_id,usage,session_id,batch_id,request_key,provider_ref,status,error_ref,output_version_id)` 关联 K4 冻结输入和 K5 执行。`asset` 加 `placeholder_ref`。新增 `asset_resolution(work_id,item_id,failed_attempt_id UNIQUE,proposal_id,claim_id,choice,current_attempt_id,result_ref)`，以失败尝试为认领单位。
  - 原图重试、改画面批准、候选采用、上传替换和占位共用 `itemId,failedAttemptId,expectedRevision`。事务内仅首次选择能认领该失败，原子记录操作、关联新尝试或本地写入、结束未选方案；改画面同时认领 K1 提案。后到请求只返回已选结果。取消方案不认领失败；重试再失败以新 `failedAttemptId` 延续原 `itemId`，旧记录只查回执。交付按 `inputRef` 写入实际基准与画风版本，依赖已变则保留候选并标过期。
  - `chapter` 加 `publication_id`，`chapter_publication(publication_id,work_id,chapter_id,chapter_revision,scene_refs,asset_refs,placeholder_ids)` 引用不可变内容。`Publication{publicationId,chapterRevision,published,playable,placeholderIds,missingRefs}` 由 creator 编译、资源解析和正式提交产生，统一供 §9 各处读取，`chapter.published` 是同事务索引。已发布未变更的章只检查未过门禁，不重跑素材池。
- **改事件两端**：`crew/tools/art.ts:2168-2179` 的未采用版本只发 `asset.candidateCreated{assetId,versionId,sessionId,itemId?}`，替换 `app/runtime.ts:2907-2930` 的误广播。正式 `asset.changed{assetId,activeVersionId,revision,reason,cachePath,chapterIds}` 才能热换；`chapter.changed{chapterId,revision,chapterRevision,publicationId,reason}` 覆盖手改、直聊、撤销、重做和重新发布。
  - `UI/pages/player/PlayerPage.tsx:861-889,976-995` 只消费本作正式变更，以修订刷新资源和稳定句恢复，无摘要时也不显示内部句子 ID。`production.playerChapter` 与 `host.installed.chapter` 同返发布状态；UI 工程与安装版复用 Player 舞台和 Format 快照，Player 不依赖 creator。

### K7. 导入、设置、模型与画风（M1、M8、M11、M12）

**复用** `contract/import.ts:138-215,225-245`、`runtime.ts:1433-1477` 的真实 `import.file`、五种格式、进度与书库注册，按 `import/txt/index.ts:148-167` 统一 `import/bootstrap/crew-bootstrap.ts:432-473` 的首卷归属。

模型与配置用 `contract/config-schema.ts:71-124,183-188`、`contract/index.ts:330-337`、`contract/crew.ts:504-537,606-614,829-892,1034-1044,1106-1123` 和 `crew/roles/model-resolver.ts:126-147`；故障沿用 `contract/config-preflight.ts:25-74`、`contract/crew.ts:204-234`、`agent-runtime/stall-guard.ts:105,402,476`。

- **导入**：`import.file` 的成功结果统一带 `seriesId,projectDir,workId,workIds,volumes[{volumeId,title,works[{workId,title,chapterIds}]}]`；既有 `import.progress`、调用取消、`library.changed` 保留。
  - 新增 `crew.series({workId}) → {seriesId,title,volumes[{volumeId,title,works[{workId,title,chapterCount,publishedCount,attentionCount,itemCount,activeTargets}]}]}`；章用 K3 取。沿用系列、卷、作品文档及 `work.volume_id,chapter.volume_id,chapter.seq`，不建平行系列作品表。
- **设置**：沿用 `workSettings.get({workId})` 和 `workSettings.save({workId,revision,patch})` 与 §10 枚举；保存涉及计划的字段同事务更新实际 `workflow_plan`，回 `revision,settings,planRevision`。补 `crew/tools/workflow.ts:474-480,889-921` 的 `requirements` 写入，与 `app/runtime.ts:4253-4287` 共用。
  - **改名**：新增 `work.rename({workId,title,expectedOutlineRevision}) → {workId,title,outlineRevision,changeId}`。与 K1 共用目录写入，按修订更新作品文档、`work.title`、书库绑定和系列聚合，发 `library.changed` 与 `crew.boardChanged`；不把名称塞进 `workSettings.save.patch`。`accent` 保存实际十六进制颜色值，传 `null` 回派生，不保存 CSS 变量。引导与设置共用 `contract/config-schema.ts:66` 的界面语言字段；`crew.rules.list/add/update` 按 `chapterId` 查询、`scopeChapterId` 写本章规则。
  - `config.get/update` 使用 `roleModels` 和 `writer`；`crew.memberModel.list/set` 保留 `binding,effectiveBinding,overridden`，加 `source,resolvedModel,fallbackFrom,capabilities,effectiveFromTurn,revision`。新增 `crew.rules.saveWriterConfig({revision,writerConfig})`。
  - 保留 `config.changed`，增 `crew.settingsChanged{revision,planRevision,roles,changedFields}`。作品成员覆盖、编剧配置用 `work.metadata_json` 分别存 `roleModels,writerConfig,bindingRevision`，全局仍用 config，作品设置仍落作品文档。
- **故障**：改 `config.preflight({workId?,planRevision?})` 按七职务、`painterVariant` 和独立图片能力解析，返回有效来源及 `problems[{role,capability,code,settingRoute,actions}]`。运行错误沿用结构化错误，加 `phase,capability,itemId,taskId,sessionId,tailEntryId,attemptId,attemptHistory,activeTaskIds` 和 §10 的分类动作 `retry_with_instruction,skip_inspection,compact_context,open_connection`；服务失败、限流和结果不明分码。
  - 已有条目、K3 步骤及 K6 尝试保存错误引用。不建独立「修复全部」状态。跳过监修用 `workflow.update` 写本作 `chapter_inspect.enabled=false`，重求当前覆盖范围，不能只改 UI。
- **画风库**：沿用 `contract/style-library.ts:28-44,185-286,294-323` 的 `styleLibrary.*` 全套管理、试画、确认、版本号、`styleLibrary.changed/progress`。确认时在应用库按 `styleId,version` 保存版本快照；新增 `styleLibrary.versions({styleId,cursor?})` 和 `bibleAssets.applyStyle({workId,styleId,version,expectedRevision})`，后者将 `styleId,version,snapshotRef` 落本作画风记录并走 K4 依赖通道。creator 无库内核服务全局库，UI 书库、设置、成员、制作台和设定集按各自范围订阅。

### K8. 用量、清单、安装与通知（M6、M14）

**复用** `contract/usage.ts:19-70` 的美元与时间下界，`contract/share.ts:26-49,64-142` 的范围、安装判定、进度取消和另存，`contract/index.ts:541-585` 的安装版接口。

`UI/pages/library/share/ImportPackage.tsx:99-112,185-241,369-382` 复用混合关系展示、安装、取消与另存，`UI/shell/useShellNavigation.ts:37-60` 保留包唤起提示。`share/installed.ts:284-357`、`Desktop/save-data/index.ts:192-234`、`Player/progress/migrations/index.ts:39-83` 沿用迁移与归档，`contract/player-progress.ts:130-186` 沿用进度快照、已读和存档。

- **用量**：`usage.list/workSpend` 接受 `workId?,since,until`（半开区间，单作花费必传作品），返回 `requestCount,pricedCount,unpricedCount,costUsd` 和原有量；明细补 `sessionId,role,model,chapterId?,taskId?,createdAt`。`domain/project/database.ts:178-195` 的 `usage` 加 `chapter_id,task_id,request_key`，沿用 `cost_priced`。creator 记真实调用，UI 制作台、用量页和提案只读同口径聚合。
  - `pricedCount=0` 时合计 `costUsd=null`，显示金额未知；仅已计价记录合计确为零才显示零美元。
- **清单**：改 `host.share.call` 的 `previewExport`，返回 `manifestId,scope,includeSource,seriesId,volumes[{volumeId,title,order,works[]}],warnings`。每作含 `workId,title,version,order,chapterCount,playableCount,chapters[],adoptedAssets,sourceEntries`；每章含 `chapterId,title,order,content,publicationId,chapterRevision,sceneRefs,assetRefs,placeholderIds`。`directory_only` 章发布身份与发布修订为空，场景和资源引用为空；`playable` 章绑定 K6 实际发布身份、修订与引用。总数与可玩数分别派生。creator 按 §12 生成一次不可变清单，内部附包内路径、内容引用、版本和摘要；按操作持有，不建项目表。
  - `export` 传 `manifestId,destination,operationId`，只写该清单；不可再取得对应快照时返回 `stale_export` 及刷新预览入口，不改用当前磁盘内容。
  - `Format/package/codec/export.ts:107-109,157-187` 由目录遍历改读清单，`Format/package/contract.ts:92-100,131-154,170-180,199-219` 保留附件、用户原图及原文开关规则，增加排除 `assets/versions/`。Format 的写入、读取和导入工程解析器一致接受仅目录章。
  - UI 用清单预览，Desktop 传操作标识，保留 `share.progress` 和 `cancel`；多包按各 `packagePath` 分别 `inspectImport/import/importAsProject`，不合并版本选择。
- **安装与另存**：`inspectImport` 返回 `packageId`（本次查验的包内容标识）、各作关系、已装／传入版本及完整目录。`import({packagePath,packageId,operationId,approvedUpdates:[{workId,installedVersion,incomingVersion}]})` 的批准列表允许是同包更新的子集。改 `UI/pages/library/share/ImportPackage.tsx:99-112`，只提交逐作勾选的版本对，不自动批准全部。
  - 改 `share/installed.ts:246-277` 的全量等长比较和全选逻辑：安装前重读同一包，逐条核对已批准作品仍是相同版本对的更新；包或所选版本已变返回 `stale_import` 重读，非法选择返回 `invalid_selection`。更新集合不要求全选；仅 `new` 加匹配的已批准 `update` 进入安装索引发布，只有其中的更新进入存档迁移。未选、当前和旧版沿用原安装及存档；空集合不发布。返回实际 `installed[]`、`skipped[{workId,reason}]`，取消或失败不发布半套索引。
  - `host.installed.list` 保留 `chapters,published` 统计并返回 `playableCount`；新增 `host.installed.outline(workId,version)` 读完整有序目录和发布引用，`host.installed.chapter` 仅按对应章发布快照取内容。`importAsProject` 读取所选包完整目录（不是本次安装子集），重映射工程身份及内部引用，保留 `sourceWorkId,sourceChapterId,sourcePublicationId` 和占位信息。零可玩章也按目录建索引，不调用首章编译。
- **通知闭环**：扩展 `contract/crew.ts:710-727` 的 `crew.alert` 为 `alertId,kind,workId,itemId?,sourceRevision?,route:Route,summary,createdAt`；确认与异常必带事项和实际目标，新章／完成带发布目标。`app/runtime.ts:1486-1548,4978-4990` 按 K1 来源生产，不固定指向制片。
  - 新增 `crew.alerts({workId?,cursor?})`、`crew.alert.resolve({workId,alertId}) → {status,route,resultRoute?}`、`crew.alert.read({workId,alertId})`；`crew_alert(alert_id,work_id,item_id,source_revision,kind,route,created_at,read_at)` 只记送达目标和已读，当前待办仍查 K1。
  - `Desktop/main/notifications/deep-links.ts:32-67` 传作品、通知、事项和目标引用；`UI/features/crew/CrewPage.tsx:80-121,164-193` 与壳路由按 §12 消费 `card/proposal`、完整 Focus 和结果，时间线按卡定位。站内与系统同路，不在渲染端生成通知事项。

## 规格同步与验收边界

| `agent-crew.md` 位置 | 必须替换或补入 |
| --- | --- |
| S21–25、S37 | 以 §1–6 取代 v3 细栏、左会话列表、顶部链路条和右画布。主区为制作台／审阅，侧栏成员打开右会话，章链进详情，制片文本不重复主区入口。 |
| S102–104 | `shell` 管作品归属、侧栏、状态卡、深链和来源编辑事务；`features/crew` 管制作台、审阅与共享会话面板；剧本、设定集、试玩共用同一对象路由与详情，不另建聊天页。 |
| S118、S122–145 | 资料员补 `bible`；章节 CG 固定章锚点。补 K1–K8 存储与事件，保留线性会话、诚实来源、单作硬控制、未配对工具修复、完整步骤复用、按修订撤销和幂等执行；槽状态与作品状态分开。 |
| S152–153 | 阶段 2 按 v6 外壳、真实入队、门禁实例和右面板原子切换；阶段 3 联通资产维护、跨作品保存、播放热更、队列恢复、导出安装及通知。 |
| W3 | 删除 v3 导航验收。真实 Electron + creator，不接管 IPC；按 0.2.0、`DESIGN.md`、16 项工艺表复核亮暗 1400×900；1100×800 加验审阅、剧本未保存与下游冲突、抽屉、连续列表和错误卡；检查键盘、对比度及四语无内部字段。保留设计复核和所有者签收。 |

`agent-crew-prototype-v6.html` 的切屏器是独立时间样本，重选会重置演示；`?shot=1#studio` 等地址隐藏切屏器，`prototype-v6-shots.mjs` 取同一清单。原型只验布局和可串联的交互，不能证明实际模型、数据库、跨进程、导出或系统通知。

真实路径还须覆盖：五种原文与无模型导包；含图／无图 EPUB、改序重开、默认／全自动／单章跳步／章末停顿；退回后跨页口头批准与认领、写入、排队各点重启；双作让槽、抢占、停止中批准与单会话恢复；跨作品带稿离开和旧稿下游；同类两图失败、占位首章、批次部分失败、恢复旧图不吞候选；六卷跨卷复用及检索；播放中改句换表情；核对预览与解包实际条目、新旧混合安装保留存档、另存工程和历史通知落点。最终由所有者签收。

专项验收：切换造型后发送原草稿、批量卡输入图片序号、原图重试与方案批准竞合；第 4 版演出中连续保存仍按原批出图，换基准后旧差分交付；排队时停止、执行接续后再次重启；仅目录包与非连续发布章的预览、安装、播放和另存；同包两部更新仅批准一部，核对未选作品的安装版本与存档均未变。

## 问题与章节索引

| 编号 | 行为章节 | 契约 |
| --- | --- | --- |
| B1 | §4 门禁、审阅与决定回执；§5 回队 | K1、K5 |
| B2 | §4 目录、筛图和视觉子项；§8 依赖 | K1、K4 |
| B3 | §6 成员、会话与定位 | K2 |
| B4 | §3 真实进度 | K3 |
| B5 | §7 历史与下游；§9 返工 | K4 |
| B6 | §5 停止意图、制作槽与恢复 | K5 |
| B7 | §9 失败图与占位发布 | K6 |
| M1 | §2 书库与导入；§10 预检 | K7 |
| M2 | §3 一份「需要你」 | K1 |
| M3 | §6 发起者与执行者 | K2 |
| M4 | §6 草稿与插话 | K2、K4 |
| M5 | §7 剧本批次与下游 | K4 |
| M6 | §9 高花费；§12 用量 | K4、K8 |
| M7 | §5 单槽与章级优先 | K5 |
| M8 | §2 对象归属与系列 | K7 |
| M9 | §3 看板；§6 切换器 | K3 |
| M10 | §8 设定集与依赖 | K4 |
| M11 | §10 作品设置；§8 跨语言资料 | K7 |
| M12 | §10 模型与故障恢复 | K7 |
| M13 | §11 首章试玩、工程与纯玩家 | K6、K8 |
| M14 | §2 书库；§12 分享与通知 | K8 |
| N1 | §3 事项计数；§5 状态 | K1、K3 |
| N2 | §6 会话分组 | K2、K3 |
| N3 | §1 入口；§2 返回；§3 进度；§9 错误 | K1、K3、K6 |
| N4 | §2 归属与标题；§8 来源；§11 语义定位 | K2、K6 |
| B-v6-1 | §4 决定目标、草稿与回执 | K1 |
| B-v6-2 | §2 先处理来源；§7 批次；§11 指定章 | K4、K6、K7 |
| B-v6-3 | §5 作品与会话分别恢复 | K5 |
| M-v6-1 | §6 成员行与真实会话 | K2 |
| M-v6-2 | §3 事项索引及计数 | K1、K3 |
| M-v6-3 | §7 撤销、恢复与采用；§8 正式图 | K4 |
| M-v6-4 | §9 单图、批量与改画面 | K4、K6 |
| M-v6-5 | §10 模型分工与恢复动作 | K7 |
| M-v6-6 | §10 设置草稿；§8 应用级画风库 | K7 |
| M-v6-7 | §11 原位试玩与安装进度 | K6、K8 |
| M-v6-8 | §12 分享清单与安装 | K8 |
| M-v6-9 | §12 通知；§2 切换顺序 | K8 |
| M-v6-10 | §5 调序、抢占与章级优先 | K5 |
| N-v6-1 | §7 窄屏保存状态；规格同步与验收边界 | K4 |
| N-v6-2 | §2 章场标题；§6 成员成果 | K2、K3 |
| N-v6-3 | §12 用量归属 | K8 |
| 终查 §六 · 图号与付费批次、造型分项 | §4 决定类型、合法选择与独立回执 | K1、K2 |
| 终查 §六 · 同一失败两次重画 | §9 单图执行归属 | K1、K4、K6 |
| 终查 §六 · 旧批次混入新稿 | §7 整批冻结输入 | K4、K5 |
| 终查 §六 · 停止排队任务、接续后仍中断 | §5 执行接续 | K2、K3、K5 |
| 终查 §六 · 重绘误配新基准 | §8 画风与基准版本 | K4、K6 |
| 终查 §六 · 仅目录包另存 | §11 安装版；§12 完整目录 | K6、K8 |
| 终查 §六 · 调序与章号 | §2 对象归属；§4 目录 | K1、K7 |
| 终查 §六 · 取消离开仍建提案 | §2 切换顺序；§7 编辑批次 | K4 |
| 终查 §六 · 上传跨作品 | §2 异步归属；§8 正式采用 | K2、K4 |
| 终查 §六 · 返回列表现场 | §2 返回锚点 | K3 |
| 终查 §六 · 引导语言 | §10 语言与绑定 | K7 |
| 终查 §六 · 返修来源 | §4 新稿；§6 署名 | K1、K2 |
| 终查 §七 · 稀疏目录、仅附件发送、改名、同包部分更新 | §4 目录；§6 附件；§10 名称；§12 逐作选择 | K1、K2、K7、K8 |
