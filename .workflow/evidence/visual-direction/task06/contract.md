# 视觉设定工作台契约（task 06）

**版本：** v1（2026-12-06，s1-state-versions 初稿）。下游任务 08/09（界面）与并行切片 s2-scheduling、s3-settings、s4-snapshot-agent 以本文件为准；之后改动写入文末「修订」一节，不改前文。

类型用 pi-schema（`@earendil-works/pi-schema` 的 `obj/str/int/bool/oneOf/opt/arr/nullable/lit`）描述；`entityId` / `workId` / `assetId` 来自 `@novelive/format/model`。

---

## 1. 工程数据库表（project.db，schema v17）

全部按 work 维度隔离（工作台状态属于一部作品；系列级画风确认仍写 `bible/style.json`，见 §6）。

### `visual_card` — 每张卡的定稿状态

```sql
CREATE TABLE visual_card (
	work_id TEXT NOT NULL REFERENCES work(work_id),
	card_id TEXT NOT NULL,           -- 'style' 或角色 entityId
	kind TEXT NOT NULL CHECK (kind IN ('style','character')),
	status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','final')),
	first_chapter INTEGER NOT NULL DEFAULT 0 CHECK (first_chapter IN (0,1)),
	finalized_at INTEGER,            -- epoch ms；草稿时为 NULL
	updated_at INTEGER NOT NULL,
	PRIMARY KEY (work_id, card_id)
) STRICT
```

- 画风卡固定 `card_id = 'style'`；角色卡 `card_id` 是设定集角色 id。
- `first_chapter = 1` 表示该角色属于「第一章主要角色」（`major && firstSeenChapter` 就是整卷第一章 `work.chapterIds[0]`，准备阶段写入；创作者不可直接改这个标记，它跟随设定集）。后出场的主要角色注册为 `first_chapter = 0` 的卡——「其余角色」分组的载体，派发层逐角色门禁按卡行生效。
- 行在准备阶段（候选批次组装时）upsert；没有行的卡按草稿处理（读取侧用 `COALESCE`，不写幽灵行）。

### `visual_candidate` — 候选版本历史

```sql
CREATE TABLE visual_candidate (
	work_id TEXT NOT NULL,
	card_id TEXT NOT NULL,           -- 'style' 或角色 id
	costume_id TEXT NOT NULL,        -- 画风卡固定 ''；角色卡是造型 id
	version INTEGER NOT NULL,        -- 每组 (card_id, costume_id) 内从 1 递增
	candidate_index INTEGER NOT NULL,-- 同一版本批内的第几张（1 起）
	cache_path TEXT NOT NULL,        -- 工程内路径 candidates/...
	source TEXT NOT NULL CHECK (source IN ('batch','redraw','epub','upload','reference')),
	note TEXT,                       -- 产生这一版的修改意见（redraw 时非空）
	base_version INTEGER,            -- redraw 的基底版本；首批为 NULL
	base_candidate_index INTEGER,
	created_at INTEGER NOT NULL,
	PRIMARY KEY (work_id, card_id, costume_id, version, candidate_index),
	FOREIGN KEY (work_id, card_id) REFERENCES visual_card(work_id, card_id) ON DELETE CASCADE
) STRICT
```

- 一个「版本」是同一批画出的一组候选（1–N 张）；`version` 单调递增，恢复旧版不回写版本号。
- `source` 区分：首批自动生成 `batch`；「在这张基础上改」`redraw`（带 note/base）；EPUB 插图裁入 `epub`；创作者上传 `upload`；向导参考图 `reference`。
- 失败的候选不占行（快照里的 `failed` 计数沿用现有内存池语义，不入库）。

### `visual_note` — 修改意见记录

```sql
CREATE TABLE visual_note (
	work_id TEXT NOT NULL,
	card_id TEXT NOT NULL,
	costume_id TEXT NOT NULL DEFAULT '',
	note_id TEXT NOT NULL,           -- 随机短 id
	note TEXT NOT NULL,
	created_at INTEGER NOT NULL,
	PRIMARY KEY (work_id, note_id),
	FOREIGN KEY (work_id, card_id) REFERENCES visual_card(work_id, card_id) ON DELETE CASCADE
) STRICT
```

每次 redraw 的修改意见同时写进 `visual_candidate.note`（冗余，便于按版本查询）和 `visual_note`（按时间线的完整记录）。

### 迁移

- `projectDatabaseVersion` 16 → **17**；`schema` 加以上三表，`migrations` 加 version 17 条目（CREATE TABLE ×3 + 两个索引：`visual_candidate_card` ON `(work_id, card_id, costume_id, version)`、`visual_note_card` ON `(work_id, card_id)`），沿用 v13–v16 的 drift-guard 检查模式。

---

## 2. 模块 API（`packages/creator/src/project/visual-workbench/`）

s2-scheduling 在 `prepareVisual` 与调度放行处调用；全部为同步 SQLite 读取，参数 `(project: Project, workId: string)`。

```ts
// 状态读取（s2 用）
isCardFinal(project, workId, cardId): boolean
finalizedCards(project, workId): { cardId: string; kind: 'style'|'character'; firstChapter: boolean }[]
styleFinal(project, workId): boolean
firstChapterReady(project, workId): boolean   // 画风定稿 && 全部 first_chapter=1 角色定稿
characterFinal(project, workId, characterId): boolean  // 不存在角色卡行时 false

// 卡注册（准备阶段调用；upsert，不覆盖已有 status）
registerCards(project, workId, cards: { cardId, kind, firstChapter }[]): void

// 状态变更（命令实现内部用；s4 的 Agent 路径不直接调）
finalizeCard(project, workId, cardId): void   -- 幂等；触发回调见 §5
reopenCard(project, workId, cardId): void

// 版本与意见
addCandidateVersion(project, workId, input: {
  cardId, costumeId,
  entries: { cachePath, source, candidateIndex? }[],
  note?, base?: { version, candidateIndex }
}): number                                    -- 返回新 version
listVersions(project, workId, cardId, costumeId): CandidateVersion[]
latestVersion(project, workId, cardId, costumeId): number  -- 无候选时 0
```

事件/钩子：状态变更发生在会话内，由会话的 `emit()` 推快照（沿用现有机制）；不新增 DB 级触发器。**放行信号**：`finalizeCard` 本身不调度——调用方（命令处理器）在定稿后调用 s2 暴露的放行钩子（见 §7 协作面）。

### `CandidateVersion`（模块内 TS 类型，不进 contract）

```ts
type CandidateVersion = {
	version: number
	createdAt: number
	note?: string
	base?: { version: number; candidateIndex: number }
	candidates: { candidateIndex: number; cachePath: string; source: ... }[]
}
```

---

## 3. 新命令（`productionCommands`，contract/production.ts）

错误统一走现有 `fail(code, message)` / `creatorCommandError` 通道；类型化错误码：

| 错误码 | 含义 |
| --- | --- |
| `invalid_config` | 卡不存在 / 没有该版本 / 状态不允许（如重复定稿之外的非法操作）|
| `visual_style_not_final` | 画风未定稿时画/定稿造型候选（门禁）|
| `visual_busy` | 该卡正在重画（沿用 regenerate 的 in-flight 守卫）|

### `production.finalizeCard`

```ts
input: obj({ workId, cardId: entityId, costumeId: opt(entityId) })
output: productionSnapshotSchema
```

- 画风卡：`cardId: 'style'`，`costumeId` 缺省。角色卡：必须当前每套造型都已有候选（至少一组版本）才可定稿；不满足 → `invalid_config`「还有造型没有候选」。
- 重复定稿幂等返回快照（不报错）。
- **画风定稿副作用**：触发主视觉绘制一张（见 §6）；并把此时已有的全部造型候选批次放行（s2）。**触发开工的那次定稿**：若此次定稿使 `firstChapterReady` 由 false 变 true，快照照常返回，由 s2 启动第一章；界面 08 在收到快照后发现 `firstChapterReady` 变 true 时弹确认——确认只是提示不是闸门（规格：「触发开工的那次定稿弹确认」，制作不等确认）。
- `autoFinalize` 开时，准备阶段候选批次完成后自动对每张卡执行同等逻辑（s2 调用，不经过本命令）。

### `production.reopenCard`

```ts
input: obj({ workId, cardId: entityId })
output: productionSnapshotSchema
```

- 卡回到草稿。角色卡随时可重开：已开工的图不撤回，但该角色后续未开工的图重新等待（s2 的放行读取最新状态）。
- **画风卡重开**：若已有角色定稿，允许重开但全部角色卡连锁回到草稿（规格与研究未禁止；这是「整批重画」的受控入口），已画好的章节素材不动。连锁重开在快照里可见（角色 status 变 draft）。
- 第一章已经开始制作后重开任意卡：不停止制作（已放行的不回笼），只影响尚未开工的图。

### `production.redrawCandidates`（在这张基础上改）

```ts
input: obj({
	workId,
	cardId: entityId,
	costumeId: entityId,          -- 角色卡是造型 id；画风卡的兜底样张组固定 'sample'
	baseVersion: int({ minimum: 1 }),
	baseCandidateIndex: int({ minimum: 1 }),
	note: str({ minLength: 1 }),
	count: int({ minimum: 1, maximum: 4 }),
})
output: productionSnapshotSchema
```

- 门禁：画风未定稿 → `visual_style_not_final`。
- 以 `(baseVersion, baseCandidateIndex)` 的图作为 identity 参考重画 `count` 张，写为新 version（`source: 'redraw'`、note、base 指针），历史保留。
- 风格样张（无参考兜底路径）与造型候选共用本命令：画风卡的兜底样张用 `cardId: 'style'` + `costumeId: 'sample'`。画风库/插图/样张的「参考图挑选」不是候选版本机制，本命令只服务造型候选与兜底样张的重画。
- 重画是异步出图：命令在批次落库后返回快照（快照里该组出现新 version，文件可能在绘制中——沿用现有 `regenerateCandidates` 的 runJob 模式，绘制完成后 `emit()` 推新快照）。

### `production.restoreVersion`

```ts
input: obj({
	workId,
	cardId: entityId,
	costumeId: entityId,
	version: int({ minimum: 1 }),
	candidateIndex: int({ minimum: 1 }),
})
output: productionSnapshotSchema
```

- 把该版本的指定候选重新装成立绘基准（走 `install.ts` adopt 的同一条文件安装路径），不删任何历史；恢复不新增版本，安装目标文件被覆盖写，快照的 `current` 指针更新（见 §4）。版本不存在 → `invalid_config`。

### 废除的命令

`production.confirmVisual` 与 `production.regenerateCandidates` 由 s4 移除（确认点 1 废止），不留兼容壳——迁移期界面由 08/09 直接重写工作台，兼容壳只会把旧三选一语义带进工作台。其逻辑载体（`install.ts` 的参考图写入、`candidates.ts` 的批次生成）中仍被复用的部分保留。

---

## 4. `ProductionSnapshot.visual` 新形状（替换固定 3 主视觉契约）

```ts
visual: nullable(obj({
	// 卡列表：画风卡 + 每个有视觉工作台条目的角色
	cards: arr(obj({
		cardId: entityId,               -- 'style' 或角色 id
		kind: oneOf([lit('style'), lit('character')]),
		status: oneOf([lit('draft'), lit('final')]),
		firstChapter: bool(),           -- 第一章主要角色（角色卡才有意义）
		finalizedAt: opt(int({ minimum: 0 })),
	})),
	// 放行门状态（s2 写入/派生，界面直接渲染）
	gates: obj({
		styleFinal: bool(),
		firstChapterReady: bool(),      -- 画风+第一章主要角色全部定稿
	}),
	// 画风卡详情（kind style 的来源与理由；无参考兜底时标出）
	style: obj({
		sourceKind: oneOf(['library','illustration','sample','none']),
		sourceLabel: opt(str()),        -- 画风库名 / 插图来源说明 / null
		reason: str(),                  -- 自动选择的理由（界面展示）
		noReferenceImage: opt(lit(true)),
	}),
	// 每套造型/样张的候选与版本。group key = cardId/costumeId
	groups: arr(obj({
		cardId: entityId,
		costumeId: entityId,            -- 画风兜底样张为 'sample'
		costumeName: opt(str()),
		characterName: opt(str()),      -- 角色组才有
		versions: arr(obj({
			version: int({ minimum: 1 }),
			createdAt: int({ minimum: 0 }),
			note: opt(str()),
			base: opt(obj({ version: int({ minimum: 1 }), candidateIndex: int({ minimum: 1 }) })),
			candidates: arr(obj({
				candidateIndex: int({ minimum: 1 }),
				cachePath: str({ minLength: 1 }),
				source: oneOf(['batch','redraw','epub','upload','reference']),
			}), { minItems: 1 }),
		})),
		// 当前生效的候选（安装进 asset-registry 的那张）；未定稿时为空 = 未选
		current: opt(obj({ version: int({ minimum: 1 }), candidateIndex: int({ minimum: 1 }) })),
		failed: opt(int({ minimum: 0 })),     -- 本批生成失败张数（沿用 PREP-9）
		drawing: opt(lit(true)),              -- 正在重画（界面禁用入口）
	})),
	// 修改意见时间线（全卡合并，供「修改意见」侧栏；单版本意见同时
	// 冗余在 groups[].versions[].note）
	notes: arr(obj({
		noteId: str({ minLength: 1 }),
		cardId: entityId,
		costumeId: entityId,
		note: str(),
		createdAt: int({ minimum: 0 }),
	})),
	// 主视觉（画风定稿后画一张；绘制中为 true 的 pending 标志）
	mainVisual: opt(obj({
		cachePath: str({ minLength: 1 }),
		createdAt: int({ minimum: 0 }),
	})),
	mainVisualPending: opt(lit(true)),
	// 插图裁图参考（角色卡的换一张/删除数据源，03 已落地）——沿用在
	// character references 里，不在 visual 快照重复；快照只引用 id。
	mattingUnavailable: opt(lit(true)),
}))
```

- 被替换掉的旧字段（`mainVisuals` 3 张固定数组、`characters[].candidates` 平铺、`supplemental`、`failedMainVisuals`、`importedIllustrations`）整体删除；`importedIllustrations` 的筛选展示职责由 08 界面的「视觉想法/插图」入口承担，不进 visual 快照（若 s4 发现界面确实需要，在修订节追加）。
- `visual` 为 null 的时机不变（非视觉阶段）。`phase: 'confirm-visual'` 的存废由 s2 决定（工作台取代确认点后 phase 语义变化）；快照 consumers 以 `visual != null` 为准，不依赖 phase。

---

## 5. 事件

- 不新增事件类型。全部状态变化通过既有 `production.snapshot` 事件推送（每次命令完成、异步绘制完成、自动放行后 `emit()`）。
- `production.queue` 事件不变。

## 6. 主视觉语义

画风定稿后自动画**一张**主视觉：用途只剩 (a) 提取作品主色 `accent`、(b) 书库封面。不参与画风参考（画风参考由画风库/插图/样张路径写入 `bible/style.json` 的 `references`）。文件落在 `assets/style/main-visual.webp`（沿用现有路径，下游消费不变）。绘制失败不阻塞定稿——快照 `mainVisualPending` 消失且无 `mainVisual`，界面可手动重试。v1 不定义主视觉重画命令（重画走 s2 暴露的专路径或复用既有 redraw 机制，由 s2/s4 协调）。

## 7. 切片协作面

- **s2-scheduling 调用本切片的**：§2 全部读取 API + `registerCards`。s2 负责：`prepareVisual` 三分支替换、放行逻辑（`firstChapterReady` 启动第一章、角色定稿放行用到它的图）、`autoFinalize` 读取与自动定稿执行、主视觉绘制触发。本切片在命令处理器里调用 s2 提供的钩子（`notifyCardFinalized(project, workId, cardId)`，若 s2 尚未落地，命令先只更新 DB 并 emit——s2 的调度循环按 DB 状态自我修正，因为放行判定每次都重读 `isCardFinal`，无状态遗漏）。
- **s3-settings 提供**：`settings.autoFinalize`（默认 false）、`settings.confirmFirstChapter`（默认 true，s2 的 `scheduler/chapter/publish.ts` 读取）；旧字段 `confirmWithReferences` 迁移（有参考时停不停 → autoFinalize 的反向语义：旧 `confirmWithReferences: false`（不停）迁移为 `autoFinalize: true`）。
- **s4-snapshot-agent 拥有**：contract 文件的类型声明落地（按本文件 §3/§4 精确实现）、`tests/unit/visual-workbench.test.ts`、Agent 改卡走 bible 提议、docs。本切片（s1）直接在 contract 文件里写类型；s4 若需调整先改本文件修订节。
- **Agent 卡片编辑**：走现有 bible 提议模型（bible-ui-craft），不在本契约新增命令。

## 8. 门禁规则汇总

1. 画风未定稿 → 造型候选不能生成（准备阶段不排）、不能 redraw（`visual_style_not_final`）、不能定稿角色卡（finalizeCard 门禁同为 `visual_style_not_final`，保持错误码一致）。
2. 角色定稿要求该角色每套造型都有候选。
3. 定稿是幂等的；重开不是错误。
4. `confirmFirstChapter` 关时第一章发布后连续制作（W7，s2/s4 测试覆盖）。

## 修订

（后续改动追加在此，标明日期与切片。）

## Revision (s2) — 2026-12-06

s2-scheduling 实现时发现契约空缺，补充如下（全部为增量约定，不改 §1–§8）：

1. **第一章开工与章节行的关系**：`visual_card`/`visual_candidate` 行在准备阶段写入时，章节行（chapter/task）通常尚未存在——章节行在 `firstChapterReady` 首次成立的那一刻由调度钩子（`queue.start` + 立即 `confirmVisual` 恢复）一次性提交。`registerCards` 的 upsert 语义使重启重跑准备工作台状态不丢。
2. **角色级图片放行**：调度器按图片素材的 `depicts.characters`（asset-registry 登记字段，CG 与角色立绘都带）逐角色放行：`depicts` 为空或无登记条目的素材不受定稿门禁（地点、变体等照常）；`depicts` 里任一角色存在工作台卡行且未定稿时，该图片保持 queued 不开工；没有卡行的角色视为不门禁（工作台只覆盖准备阶段注册的卡）。派发循环每次重读数据库，定稿/重开即时生效，不需要额外事件。
3. **主视觉绘制**：画风定稿后由会话后台任务画一张（paint → `assets/style/main-visual.webp`），不进 bible/style.json 的 references（§6 已定「不参与画风参考」），失败只留 console.error 与快照无 mainVisual——不阻塞定稿；重画由 §3 的 restore/redraw 之外的既有机制不覆盖，v1 仍不定义主视觉重画命令。
4. **autoFinalize 语义**：`autoFinalize` 开时，准备阶段候选批次完成后会话自动对每张卡执行与 `production.finalizeCard` 相同的逻辑（定稿 + 安装 + 放行副作用）；画风卡的自动定稿同时触发第 3 条的主视觉绘制。关闭时一切等创作者在工作台定稿。
5. **继承画风的作品**（非系列首部）：`admitVisual` 返回已确认画风时，该作品的画风卡直接定稿并写 approved references；不跑候选批次（与 §8.1 一致：画风已定稿，候选照常生成）。

## Revision (s3) — 2026-12-06

s3-settings 落地的作品设置与迁移（全部为已实现的既成事实，不改 §1–§8）：

1. **设置字段与读取口**（`@novelive/format/model` 的 `workSettingsSchema` / `WorkSettings` / `defaultWorkSettings()`）：
   - `settings.autoFinalize: boolean`（默认 `false`）——「自动定稿」开关，取代已删除的 `confirmWithReferences`（「已有参考图时停在确认点 1」）。s2 在准备阶段候选批次完成后读取：开时自动执行与 `production.finalizeCard` 相同的定稿逻辑。读取路径即现有作品设置读取（`project.read(projectFiles.work(volumeId, workId)).settings.autoFinalize`）。
   - `settings.confirmFirstChapter: boolean`（默认 `true`）——确认点 2「第一章做完后停下」的开关。`scheduler/chapter/publish.ts` 在发布第一章时判定：开时作品进入 `awaiting_confirm/confirm_first`（原行为不变）；关时发布后作品保持 active，后续章节继续制作，永不进入待确认（W7）。调度器经 `SchedulerOptions.confirmFirstChapter?: (workId: string) => boolean` 读取，由会话在构造 `ChapterScheduler` 时接入（同步读 work.json，原子 rename 保证读到完整文件；读失败按默认开）。缺省 accessor（测试宿主）按默认开。
   - `tests/unit/visual-workbench-settings.test.ts` 覆盖：默认值、迁移映射、读取边界迁移、publish 开/关/缺省/末章四种行为。
2. **旧工程迁移**（`migrateWorkSettings`，`@novelive/format/model` 导出；映射规则在其注释与测试中）：schema 是 open object，旧 work.json 里的 `confirmWithReferences` 字节仍在。迁移在 `Project` 的 `decode` 读取边界、schema 校验**之前**应用（新字段必填，旧文档缺它们）：`confirmWithReferences: false`（旧「不停」）→ `autoFinalize: true`；`true`（默认）→ `autoFinalize: false`；`confirmFirstChapter` 一律补 `true`（旧行为恒为停下）；旧字段从内存值中删除，不写回磁盘（下次保存自然干净）。半迁移状态（新旧字段同现）以新字段为准。迁移幂等。作品包导入路径不单独处理：包内 work.json 落盘后同样经 `Project.read` 读取，迁移自然生效。
3. **导入向导布局**：`ImportLayout.confirmWithReferences` 同步替换为 `autoFinalize` + `confirmFirstChapter`（contract `importLayoutSchema`、向导 `suggestedLayout` 从作品设置带出、`reviseProject` 写回作品设置）。界面（任务 08/09）按这两个字段渲染开关。

## Revision (s4) — 2026-12-06

s4-snapshot-agent 落地 contract 与 Agent 提议路径时的增量约定（不改 §1–§8 与前列修订）：

1. **契约实现即 §3/§4 字面形状**：`packages/creator/src/contract/production.ts` 的 `visual` 快照（cards/gates/style/groups/notes/mainVisual/mattingUnavailable）与四个命令（`production.finalizeCard` / `reopenCard` / `redrawCandidates` / `restoreVersion`）按 §3/§4 逐一实现；`production.confirmVisual` 与 `production.regenerateCandidates` 已从契约删除，不留兼容壳（§3「由 s4 决定」——决定为删除：迁移期界面由 08/09 直接重写，兼容壳只会把旧三选一语义带进工作台）。枚举沿用仓库惯例 `oneOf` 纯字符串写法（不用 `lit()` 包装）。
2. **Agent 面板语境**：`chat.send` 的 `position` 增加 `{ kind: 'visual', cardId }`（`cardId` 为 `'style'` 或角色 id），供 08 卡头「带进 Agent」入口使用。position 只标记语境——模型在 `<work-state>` 里看到它，没有任何额外行为分支。
3. **Agent 改卡片不加新机制**（§7 末条已定）：`propose_bible_change` 的整条目更新覆盖工作台全部可改字段——角色 `figure`、外貌卡（`appearance.*`）、`references`、造型/表情描述都在 `characterSchema` 内；画风描述/旁白在 `styles` 条目内。提议经 `prepare`（校验 + 盖 `expectedRevision`）→ 待处置 → 创作者确认后 `applyBibleProposal` 生效，未确认前设定集原样。对话路径（`ChatStore.recordProposal`）的提议不带来源快照，actionability 按 `expectedRevision` 比对。tests/unit/visual-workbench.test.ts 已锁定这条链路（人物标签 + 外貌、画风描述两个用例）。
4. **直接编辑（非 Agent）的字段面不变**：`bible.patch` 的 `patchableFields` 不含 `figure`/`appearance.anchorFeatures`/`keyColors`/`references`——工作台界面（08/09）若要创作者直接改这些字段，走「Agent 提议」或直接编辑 JSON 的既有入口；本任务不扩展 `patchableFields`（规格只要求 Agent 路径走提议）。
5. **W7 测试落点**：`tests/unit/visual-workbench.test.ts` 用 `ChapterScheduler` + `SchedulerOptions.confirmFirstChapter` 读取口直接覆盖——关时第一章发布后第二章照常写完、phase 不是 `confirm-first`；开时与缺省读取口（默认开）两个对照都停在 `confirm-first`。s3 另有 visual-workbench-settings.test.ts 覆盖迁移与 publish 分支，两边不重复。

## Revision (s1) — 2026-12-06（实现收尾时的既成事实补充）

s1-state-versions 落地状态层与命令接线时的增量事实（不改 §1–§8 与前列修订）：

1. **状态模块路径与导出**：`packages/creator/src/project/visual-workbench/index.ts`（不是 contract.md §2 暗示的 production/visual-workbench）。导出：`WorkbenchCard`/`CandidateSource`/`CandidateEntry`/`CandidateVersion`/`WorkbenchNote`/`CandidateGroup`/`WorkbenchState` 类型；`workbenchFail`（function 声明——TS 只对函数声明做 never 调用后收窄，const 箭头收窄不生效）；读取 `isCardFinal`/`styleFinal`/`finalizedCards`/`firstChapterReady`/`readWorkbenchState`；写入 `registerCards`（upsert 不覆盖定稿、firstChapter 每次刷新）/`finalizeCard`（幂等；角色卡校验画风定稿 + 至少一套造型有候选）/`reopenCard`（幂等；画风卡连锁重开全部角色卡并返回级联 id 列表）/`addCandidateVersion`（版本号 = 组内最大 +1；note 同步写 visual_note 时间线）/`latestVersion`/`listVersions`/`prepareRedraw`（纯校验，不写行）/`resolveVersionCandidate`/`markCurrentVersion`。
2. **错误码**：`visual_style_not_final`（画风未定稿时定稿角色卡/重画候选）与 `visual_busy`（重画去重——实现里 s2 用了 invalid_config + 「候选正在重画」消息，语义等价）随 `{code, message}` 跨 IPC，与 production/fail 同一形状；UI 按 code 本地化。
3. **v18 迁移漂移守卫**：`s2` 的 asset.depicts 迁移（version 18）与 v13–v16 同样补了存在性守卫——v18 新建的库只回退 user_version 时重开不再因重复加列崩溃。测试 `visual-workbench-state.test.ts` 的回退迁移用例锁定这条链。
4. **命令接线落点**：四个命令的会话方法在 `session.ts`（s2 实现：finalize/reopen 同步执行；redrawCandidates 异步出图、命令先返快照且组上带 `drawing` 标记、完成后 emit 再推——与 §3「批次落库后即返回快照，绘制完成后快照再推」一致；restoreVersion 走 installCostumeCandidate 先 adopt 后动指针）。runtime.ts 注册四个命令；`production.confirmVisual`/`production.regenerateCandidates` 的注册与 `ProductionSession` 类型成员已全部移除。
5. **candidates.ts/install.ts 未改**：旧确认点 1 的 candidates.ts 整批流程由 s2 的 prepareVisual 重写取代（不再被调用方引用后自然消亡或留待清理）；安装与版本历史的链接在会话层 `installCostumeCandidate`（adopt → markCurrentVersion 次序固定）完成——install.ts 的 `adopt` 原样复用，恢复旧版即同一 adopt 路径，满足「恢复旧版重装正确」。

## Revision (f1-tests-migration) — 2026-12-06（测试迁移中核实的实现事实）

测试迁移（f1）在逐条对齐测试与实现时核实的增量事实（不改 §1–§8 与前列修订）：

1. **`mattingUnavailable` 是死契约字段**：§4 在 visual 快照里声明了 `mattingUnavailable: opt(lit(true))`，但实现里没有任何一处写入它——工作台出图后端（`pipeline/art/visual-workbench.ts`）在抠图不可用时不再单独标记，而是把抠不出有效透明底的候选计入该批的 `failed` 张数（沿用 PREP-9 语义）。界面（08/09）不要读 `mattingUnavailable`；「抠图不可用」目前对创作者不可见，如需暴露要另外在快照装配处写入。
2. **立绘基准安装走 `installBase`（不是 `adopt`）**：session 的 `installCostumeCandidate` 调 `pipeline/art/install.ts` 的 `installBase(ctx, id, source)`。与 `adopt` 的区别：`adopt` 要求登记条目已存在（章节换装/编辑器路径，登记由章节暂存完成），而定稿一张角色卡时该角色的 `<characterId>/<costumeId>/neutral` 往往尚未登记（没有任何东西在定稿前登记它）——`installBase` 沿用旧 `confirmVisual` 的语义：条目缺失时按 `assets/characters/<id>.webp` 自建（`type:'character', status:'drawn', aliases:[]`），已有时覆盖写并转回 drawn、清除 `mattingUnavailableIssue`。这修复了「全新作品定稿角色卡必抛 `Unregistered asset`」的实现缺陷。Revision (s1) §5 说的「restoreVersion 即同一 adopt 路径」应读作 installBase 路径。
3. **单张主视觉的重试语义**：`drawMainVisual` 只画一张（§6），没有旧三选一的多候选冗余/审核重画回退；它走共享的 paint 重试循环——首轮技术校验失败（噪点/不可解码/画风审核拒绝）后重画，成功才落盘到确定性路径，重跑靠文件存在性检查零成本复用。
4. **候选批次无整批中止**：工作台出图批次没有像旧 candidates.ts 那样的「一张主视觉失败即放弃整批」；每条出图通道跑完自己的重试后才向上传播失败，全部无效时才整批拒绝且不落盘。
5. **已删除的旧出图后端**：`pipeline/art/candidates.ts` 整文件、`install.ts` 的 `confirmVisual`、`ArtProduction.candidates()/confirmVisual()`、`production.ts` 的 `VisualCandidates` 与 `Candidate` 类型、`index.ts` 的 `VisualCandidates` 再导出已全部删除（干净切换，无兼容壳）——确认点 1 的出图与确认载体不复存在。

## 修订（2026-12-06，e2e 修复轮）

6. **快照 `cachePath` 是内容寻址的缓存副本路径，DB 行仍是工程内路径**：`visual.groups[].versions[].candidates[].cachePath` 与 `visual.mainVisual.cachePath` 在快照投影（session.ts `workbenchVisual`）里被重写成 `production/<sha256>.webp`——与关注候选（attentionCopyMemo）和 `asset()` 经 `cache(host, project, path)` 完全一致的复制语义。原因：`novelive://cache` 协议只服务 userData 缓存目录，工程内路径（`candidates/characters/...`、`assets/style/main-visual.webp`）直接当资源 URL 全部 404（e2e m1b-gate 实机发现）。持久真相不变：`visual_candidate.cache_path` 与 `assets/style/main-visual.webp` 的工程内路径是唯一记录，重画/恢复/安装都经 `resolveVersionCandidate`/`mainVisualPath` 从 DB 解析它，从不读快照 cachePath。消费方（ConfirmVisualPage）只把快照 cachePath 当 `resourceUrl()` 的输入——重写对它透明。契约 §4 的 `cachePath: str({minLength:1})` 类型不变，语义收窄为「可服务的缓存副本路径」。

## Revision (fx-ui) — 2026-12-06（界面修复轮的契约更正与交接）

界面修复（fx-ui）在实机对齐 UI 与契约时确认的既成事实与一处明确的 08/09 交接：

1. **`mattingUnavailable` 字段从 §4 快照契约删除**（不再是「死字段保留」）：Revision (f1) §1 已核实实现里没有任何一处写入它；本轮把字段从 `packages/creator/src/contract/production.ts` 的 `visualWorkbench` schema、界面（ConfirmVisualPage 横幅与 4 条 locale 文案）、`tests/fixtures/creation-ui/projection.ts`、`docs/visuals.md` 全部移除。语义如 f1 所述：抠图不可用时抠不出有效透明底的候选按技术失败计入该批 `failed` 张数（沿用 PREP-9），「抠图不可用」目前对创作者不可见；若 08/09 认为需要暴露，必须在快照装配处新增写入并回本文件补修订——不要复活这个字段名。
2. **「等待定稿」的作品在书库/队列里无信号——显式交接给 08/09**（契约空缺，不是代码 TODO）：现状是准备完成（preparation `done`）但 `firstChapterReady` 未成立时，作品不进 `awaiting_confirm`（`confirm_visual` reason 随确认点 1 的废止已死——章节行在放行门成立时提交并当场恢复，相位永不停在 confirm-visual），队列行没有任何视觉待定标记。后果：`LibraryPage` 的「视觉设定等你定稿」chip 与「视觉设定」徽章（keyed on `reason === 'confirm_visual'`）永不出现，书库卡片只显示「准备中/制作中」，`ProductionQueuePanel` 行同样无区分。**创作者从书库/队列没有进工作台的入口**——目前唯一入口是作品概览页（WorkPage PhaseCard）与制作页头部，两者按 `visual != null && !gates.firstChapterReady` 快照事实推导（与相位无关）。**08/09 需要的信号（sketch）**：队列行（`production.getQueue` 的 inactive/active 条目）或书库行增加一个布尔/枚举——例如 `visualPending: true` 当 `visual != null && !gates.firstChapterReady`——由投影在装配队列快照时从工作台状态派生（读取成本与现每行 `production.get` 相同或更低；也可在 `library.list` 行上带）。界面侧 08/09 再把 LibraryPage 已有的 confirm-visual chip/徽章改读这个新信号（不要再依赖 `awaiting_confirm` 的 `confirm_visual` reason）。
3. **「触发开工的那次定稿弹确认」的界面语义**：确认是去留选择（留下继续调整其余卡 / 去制作页），不是强制跳转；确认只是提示不是闸门（制作不等确认，§3 已定）。界面在收到定稿命令的返回快照后比对 `firstChapterReady` 由 false 变 true 弹出；「工作台消失（visual null）或放行条件已成立」都视为这次定稿触发开工的证据。

## Revision (fx-backend 修复轮) — 2026-12-06

独立评审修复轮的增量事实（不改 §1–§8 与前列修订）：

1. **画风样张末档落地（spec「画风怎么定」第三档）**：纯文字兜底作品的准备阶段异步起一批 (style, sample) 样张候选（每个第一卷主要角色轮换一张，上界 4），版本历史与造型候选同库同行。出图通道是 `pipeline/art/visual-workbench.ts` 的 `drawStyleSampleBatch`：路径 `candidates/style/sample/v<version>/<12hex>.webp`（随机 id 是一次性候选对象，版本号已在路径分层），`assets/style/samples/` 目录与清理语义只属于 style-samples 的探索通道。**redrawCandidates 的 style 分支**：`cardId 'style'` 走样张出图通道（无 bible 角色可查——角色轮换取自 bible.characters 的第一卷主要角色），修改意见进内容段、基底样张作 identity 参考。**选中即定稿**：创作者先把样张 restoreVersion 成 current（样张组的恢复只动 visual_current 指针——样张不是人物立绘，不安装进 asset-registry；它的生效路径是定稿时的 chooseStyleSample），finalizeCard('style') 时若本作仍无参考图则经 `chooseStyleSample`（新增 `baseStyle` 参数：visual lane 的兜底条目经常没落盘，bible 文件里查不到不是拒绝的理由；路径校验同时接受工作台 `candidates/style/sample/` 与探索 `assets/style/samples/` 两种样张）把选中样张写进 bible/style.json（references 追加 origin 'sample' 条目、source 记 'sample'、noReferenceImage 移除），随后走统一的 confirmSeriesStyleReferences。定稿后样张组被清空时补画一批（创作者总要在一批真实样张里挑）。
2. **重画失败透出**：`visual.groups[].error: opt(obj({code: str(), message: str()}))`（§4 增量）——重画/样张批次在后台爆炸时错误记进批次句柄并透出到该组快照，批次清空后由会话内 lastRedrawError 继续透出，直到同组下一次重画启动。中止（停止/关机）不算失败、不透出。
3. **finalizeCard 的造型全集门禁**：`finalizeCard(project, workId, cardId, costumeIds?)` 第四参数由调用方（session finalizeCardWithEffects）从设定集传入——缺任何一套 invalid_config「还有造型没有候选，不能定稿」（§3 既定义务的实现）；不传时退化为「至少一套有候选」（纯持久层调用）。`installCostumeCandidate` 在空版本时抛错（不再是静默 return——定稿门禁让它不可达，抛错是防回归的诚实失败）。
4. **重启廉价探针**：`production.continue`/`start` 在决定重跑准备之前先查——准备 done、firstChapterReady 成立、章节行缺失时直接 `queue.start` + `confirmVisual` 恢复（开工只在那一刻提交，分钟级准备不白烧）。
5. **`workbenchCopyMemo` 记忆键带 mtime+size**：首批候选是确定性路径（costume-1.webp），重画补齐/覆盖写后旧哈希副本不会把过时图片喂给界面。
6. **`addCandidateVersion` 事务化**：候选行 + visual_note 行要么一起落地要么都不落；note_id 改完整 uuid（32 hex，碰撞不再能以主键崩溃炸掉命令）。

## Revision (08-ui, s4-finalize-cleanup) — 2026-12-06

1. **「改回草稿会让多少图过期」的计数没有来源——界面按无计数实现**：研究（visual-direction-ui §一）要求重开确认说明「已用它画好的 N 张图会标为过期」，但 §4 快照没有任何逐卡过期计数字段，`reopenCard` 的实现也只翻状态不回溯图片（过期标记由 `bible/staleness` 在设定条目变更时按前缀传播，与卡的重开不联动——重开角色卡不会把已安装的 neutral 立绘标过期，它本来就是「生效基准」而不是过期候选）。界面侧 `CardHeader` 保留可选 `staleCount` prop（传入时文案带 N 张），页面层不传：确认走「改回草稿后可以重新调整这张卡；尚未开工的图会重新等待」——与后端真实行为（重开只影响尚未开工的图的放行）一致，不为界面发明计数。若日后要按研究补 N 张，需要在快照装配处从 asset 表按 `depicts` 反查并回本文件补修订。
2. **ConfirmDialog 增加 testId/confirmTestId 透传**（`packages/ui/src/components/Extended.tsx`）：e2e 锚点与 Dropdown 的 testId 同一约定，08 的 `start-confirm-dialog` / `start-confirm-ok` / `reopen-warning` / `reopen-confirm` / `finalize-all-confirm` 经它落到对话框正文与确认按钮上。

## Revision (gate rework) — 2026-12-07

门禁修复轮的语义更正与增量约定：

1. **`firstChapter` 语义收紧为「首次出场章就是整卷第一章」**：§1 的 `major && firstSeenChapter ∈ 第一章` 字面意思是 `firstSeenChapter === work.chapterIds[0]`，实现此前误用 `work.chapterIds.includes(firstSeenChapter)`（「在本书里出场」）——它对任何主要角色都成立，全部角色卡都标成 first_chapter=1：后出场的主要角色堵住第一章开工闸门、「其余角色」分组恒空、派发层逐角色门禁无卡可拦。修复后：**每个主要角色都注册工作台卡**——首章主要角色 `firstChapter: true`，其余主要角色 `firstChapter: false`（「其余角色继续在工作台里调，某个角色定稿后用到它的图才开工」由此真实生效）；非主要角色不注册（规格只把主要角色放进工作台，无卡行的角色本就不门禁）。`firstChapterReady` 只等 first_chapter=1 的卡，不再被后出场角色堵住。
2. **`visual.cards[]` 增加 `characterName: opt(str())`**（§4 增量）：设定集角色名在快照装配时投影上卡。此前卡名只能经候选组的 `characterName` 反查，而组在还没有任何候选时不存在——卡名会随组消失。组上的 `characterName` 保留（界面组标题仍用它），两边同源（同一份 bible 角色表）。
3. **插图筛选进度如实上报**：准备阶段 screening 单元的总数 = 入选插图 + 视觉想法拖入参考图（与裁切展开输入同一口径），每张裁切落定（含失败）推进一次——修复准备面板「插图筛选 0 项」（裁切跑完总数仍是 0）。

## Revision (task06-d，崩溃恢复 + 单候选失败隔离) — 2026-12-07

task06-d 落地时的增量事实（不改 §1–§8 与前列修订）：

1. **首批造型候选批次可恢复**：批次的唯一触发此前是定稿 IPC 副作用（内存任务），崩溃/关机死在批次中途即永远失联——准备已 done 不会重跑，工作台只剩空组。恢复语义采用 **state 派生**（不进 run journal）：会话开启（`production/session.ts` open 路径）同步探针——`styleFinal` 且任一注册角色卡没有任何候选版本（`visual.groups` 无该 cardId 的组）时重启 `launchFirstCostumeBatch`。幂等性三层叠加：在飞守卫（会话内已有批次直接复用句柄）、整批短路（候选齐全时批次自己 return，零成本）、逐组跳过（`runCostumeBatches` 对已有版本的组不画不登记）。批次重跑只补缺失单元：版本行按组存在性判定，文件经出图通道确定性路径的存在性检查零成本复用——崩溃时「文件已落盘、版本行未写」的幸存文件字节不动。
2. **单候选失败不再炸掉整批**：`runCostumeJobs`（`pipeline/art/visual-workbench.ts`）把 `provider-unsupported` 从「抛出炸批」改为「计入该批 `failed` 张数」（沿用 PREP-9 语义——能力缺失与审核/技术穷尽同一计数通道）；单候选的其他意外拒绝（抠图崩溃等 paint 之外的爆炸）留在 `Promise.allSettled` 的拒绝里，只进 console、同样不炸批。中止信号仍是唯一整批中止。批次结果语义不变：`candidates` 只含画成/复用的，`failed` 是失败张数——整批全败时 `{candidates: [], failed: N}` 正常返回，不抛。
3. **整批失败组的快照透出**：数据库不写失败候选的行（§1 已定），导致全败组没有任何版本行、快照从不出组——界面连重试入口都渲染不出来。session 的 `runCostumeBatches` 把全败且无版本行的组记进会话内 `emptyCostumeGroups`，快照投影按样张在飞组同一形状补出空组（`versions: []` + `failed` 计数 + 名称）；补齐（恢复批次/重画成功）后数据库行自然取代它，重启后集合清空由恢复批次重跑重新填充。契约 §4 的 `failed` 字段语义不变（沿用 PREP-9），本条只是保证携带它的组不被快照省略。

## Revision (gate rework fix1) — 2026-12-07

评审修复轮的增量事实（不改 §1–§8 与前列修订）：

1. **恢复探针与批次共用逐造型缺口判定**：`missingCostumeUnits`（session.ts）是缺口判定的唯一真源——已注册工作台角色卡 × 设定集造型全集，逐组 `latestVersion` 为 0 即缺口。探针（会话开启）与批次范围（`launchFirstCostumeBatch`）都经它派生，两边不可能发散：一套造型落了另一套没落的崩溃半截面（逐组缺口）也能恢复——task06-d 的整卡「有没有任何组」判定对这种半截面失明。整批失败的组（0 候选、无版本行）缺口判定恒真：探针每次重开重启批次是诚实行为（提供方恢复后重启自然补画），不是循环——探针只跑在会话开启路径一次，同一次会话内没有任何东西再次触发它。
2. **意外单候选拒绝计入 failed**：task06-d §2 把 paint 之外的单候选爆炸留在 allSettled 拒绝里只进 console——爆炸的候选既不落盘也不进失败计数，界面没有重试入口，批次黑洞。`runCostumeJobs` 收集候选时把没有产出可用候选的拒绝计进 failed（与 provider-unsupported 同一透出通道）；幸存者文件互斥——爆炸却经存在性检查复用进候选集的不占 failed 名额，failed 语义始终是这次批次没画成的张数（PREP-9）。
3. **快照空组投影的数组拼接修正**：`visual.groups` 的投影此前把在飞样张组/落空组的数组元素展开写进了对象字面量（`,…spread` 逗号接续在 `state.groups.map()` 之后——元素落成了数组的数字键属性而不是拼接进数组），空组从未出现在快照里。投影改为显式数组字面量 `[...map, ...spread]`，task06-d §3 的落空组透出语义自此真实生效。
4. **「第一章出场」判定的单一入口**：`firstChapterCharacter`（major 且首次出场章就是整卷第一章）是卡注册（`workbenchCharacterCards`）与首批补画排序共用的同一判定；`launchFirstCostumeBatch` 的 `ordered` 梯队与样张批次的计数不再各自用 `chapterIds.includes` 的「在本书里出场」。
