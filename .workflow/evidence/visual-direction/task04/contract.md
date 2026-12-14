# Task 04 契约：画风库命令、事件、存储与模块接口

本文件固定任务 04 的契约，供并行 worker（vd04-describe-b 的 classify/describe、vd04-samples-b 的 samples/trial/runner、任务 05 的作品读取、任务 07/09 的界面）对照实现。类型用 pi-schema 推导，与仓库其余契约一致；本文件出现的中文是界面与文档语言。

## 1. 目录布局

`<userData>/styles/<styleId>/`（`userData` 即 creator runtime 的 `dataDir`，Electron 下是 `app.getPath('userData')`；持久目录，不进 `cache/`，缓存清理不碰它）：

```
styles/<styleId>/
  style.json        # 唯一事实来源，原子写（tmp + rename，同 config/store.ts）
  originals/<refId>.<ext>   # 用户上传的参考图原图
  samples/<refId>.webp      # 生成样本（确认前后都放这里；确认状态记在 style.json）
  trials/<file>.webp        # 试画产物（按版本号命名，保留历史）
```

- `styleId`：创建时生成的随机短 ID（`crypto.randomUUID` 去掉连字符的前 12 位，目录安全）。
- `refId`：每张参考图一个随机短 ID（同上）； originals 与 samples 共用同一套 refId 空间——样本是独立条目（`origin: 'sample'`），不是原图的派生替换。
- `<ext>` 保留上传原扩展名（png/jpg/jpeg/webp，统一小写）；样本与试画统一无损 webp（仓库决定：图片统一存无损 WebP）。
- 删除参考图时同时删文件；删除画风整个目录：`trash: true` 时进回收站（走 runtime 的 `trashItems`，无回收站/回收站失败时拒绝并报告，目录原样保留）；`trash` 缺省或 false 时直接彻底删除——画风目录是 userData 里的应用自有数据（不是创作者工程文件夹），忘掉不删就成孤儿垃圾，故默认硬删除。

## 2. `style.json` schema

pi-schema 定义在 `packages/creator/src/style-library/types.ts`，字段名与取值和任务 01 的 `styleReference` schema（`packages/format/src/model/bible.ts`）**同名同值**：

```jsonc
{
  "id": "string",
  "name": "string",
  "userDescription": "string",        // 用户写的画风描述，可空串
  "generatedDescription": "string",   // 第 2 步生成的画风描述，可空串（可改，见 confirmTrial）
  "status": "analyzing | review | ready | needs_attention",
  "referenceMode": "samples | originals",   // 默认 samples
  "version": 1,                       // 每次确认入库 +1，从 0 开始
  "steps": {
    "classify": { "state": "pending | running | done | failed", "error": "string?", "details": "stepFailureDetail[]?" },
    "describe": { "state": "...", "error": "string?", "details": "stepFailureDetail[]?" },
    "samples":  { "state": "...", "error": "string?", "details": "stepFailureDetail[]?" },
    "trial":    { "state": "...", "error": "string?", "details": "stepFailureDetail[]?" }
  },
  // stepFailureDetail = { "index": int≥1, "referenceId": "string?", "unit": "string?", "message": "string" }
  //   步骤失败的结构化细节（2026-12-07 rework D-06 补入，可选）：一张参考图/一个出图单元一条。
  //   参考图用 1-based 上传序号（index）与条目 id（referenceId）指代；出图单元（样本/试画）
  //   用中文单元名（unit，如「样本·立绘·女性·深发色（沈梧）」/「试画·女性测试角色（林夏）」）
  //   指代——绝不带内部存储路径（originals/<sha>.png 之类）。message 保留底层原文供诊断，
  //   只出现在这个字段里（界面在 Details 折叠里展示，任务 07 消费），不进 step.error 的简短摘要。
  //   对非参考图单元（样本/试画）：index 是 1-based 的生成顺序位次，unit 是标识该单元的中文标签。
  "references": [
    {
      "id": "refId",
      "file": "originals/<refId>.png",   // style 目录内相对路径
      "assetType": "sprite | scene | cg",       // 同 task01
      "tags": { "gender": "male | female?", "age": "child | teen | adult | elder?" },  // 同 task01，均可缺
      "color": "color | mono",                 // mono 不作画风参考
      "origin": "original | sample",           // 同 task01
      "classificationEdited": true | false,    // 用户改过分类/标签后为 true，重跑分析不再覆盖
      "classified": true,                       // 可选；classify 判完这张后置 true，中断/失败重跑只补没有的图（vd04-describe-c 补入）
      "slot": "sprite-female-dark",             // 可选；仅 origin=sample：生成它的样本槽位键（samples.ts slot plan），断点续跑按它跳过已生成槽位（vd04-samples-e 补入）
      "sampleStatus": "pending | confirmed | discarded"   // 仅 origin=sample 的条目有；原图条目没有此字段
    }
  ],
  "trials": [
    { "version": 1, "male": "trials/v1-male.webp", "female": "trials/v1-female.webp", "at": "epoch ms" }
  ]
}
```

- `status` 迁移规则：`analyzing`（分析在跑或中断未完成）；四步全部 `done` 且没有任何 `failed` 步 → `review`（待确认，等创作者确认样本/试画后入库）——**样本确认只是 `confirmTrial` 的前置门槛，不再是状态门槛**（2026-12-07 rework D-01：四步跑完分析就已经结束，停在 `analyzing` 是界面对创作者撒谎）；`confirmTrial` 后 → `ready`；任一步 `failed` → `needs_attention`。`confirmTrial` 的前置：四步全部 `done`，且 samples 模式下至少一张 `sampleStatus === 'confirmed'` 的样本（originals 模式无样本前置），不满足时抛 `invalid_state` 中文错误。
- 步骤状态机：`pending → running → done | failed`；`running` 只在内存运行期存在，落盘时崩溃恢复视为 `pending`（启动扫描：`running` 一律回落为 `pending`）。停止（stop）把正在跑的步骤中断，中断的步骤记为 `pending`（不是 failed）——「立即停止，重跑被中断的任务」（decisions 2026-11-20）。
- 黑白图（`color: 'mono'`）不进画风参考（不导出给作品、不参与样本生成参考组），但仍可作人物参考来源保留在库里。

## 3. IPC 命令（`packages/creator/src/contract/style-library.ts`）

命名统一 `styleLibrary.<verb>`。所有命令的 input/output 都是 pi-schema obj。枚举值：

```
styleStatus        = 'analyzing' | 'review' | 'ready' | 'needs_attention'
styleReferenceMode = 'samples' | 'originals'
styleStepName      = 'classify' | 'describe' | 'samples' | 'trial'
styleStepState     = 'pending' | 'running' | 'done' | 'failed'
assetType          = 'sprite' | 'scene' | 'cg'      // 同 task01
gender             = 'male' | 'female'               // 同 task01
age                = 'child' | 'teen' | 'adult' | 'elder'  // 同 task01
colorMode          = 'color' | 'mono'
referenceOrigin    = 'original' | 'sample'           // 同 task01
```

`styleReferenceDto`（命令/事件里的参考图形状）：

```
{ id, file, assetType, tags?: { gender?, age? }, color, origin,
  classificationEdited: bool, sampleStatus?: 'pending' | 'confirmed' | 'discarded' }
```

`styleDto`（单个画风的完整快照，list/detail/各变更命令的返回单位）：

```
{ id, name, userDescription, generatedDescription, status, referenceMode,
  version: int,
  steps: { classify|describe|samples|trial: { state, error?: str, details?: stepFailureDetail[] } },
  references: styleReferenceDto[],
  trials: { version: int, male: str, female: str, at: num }[] }
```

`file` 与 `trials[].male/female` 都是画风目录内相对路径；界面经 `styleLibrary.readFile` 读字节（参考图在 userData 持久目录，不在 cache，走不了 `novelive://cache/`）。

### 命令表

| 命令 | input | output | 说明 |
| --- | --- | --- | --- |
| `styleLibrary.list` | `{}` | `{ styles: styleDto[] }` | 全部画风（含分析中/失败） |
| `styleLibrary.create` | `{ name: str(minLength 1), userDescription?: str }` | `styleDto` | 建目录、写 style.json（status=analyzing、全步 pending、version 0）；不自动开始分析 |
| `styleLibrary.uploadReference` | `{ styleId, fileName: str, bytesBase64: str }` | `styleDto` | 存入 originals/，新增条目（assetType 默认 sprite、color 默认 color、origin original、classificationEdited false）；上传后开始/继续分析由 `startAnalysis` 显式触发 |
| `styleLibrary.deleteReference` | `{ styleId, referenceId }` | `styleDto` | 删条目和文件；分析中也可删（运行中的步骤读到最新列表） |
| `styleLibrary.updateReference` | `{ styleId, referenceId, assetType?, tags?, color? }` | `styleDto` | 改分类/标签/彩色标记；置 `classificationEdited: true`（重跑 classify 不覆盖） |
| `styleLibrary.updateDescription` | `{ styleId, userDescription: str }` | `styleDto` | 改用户描述；用户描述优先于生成描述（合并规则在 describe 步） |
| `styleLibrary.startAnalysis` | `{ styleId }` | `styleDto` | 开始或继续：只跑非 done 的步骤（失败/中断重跑该步）；已在跑则幂等返回现状 |
| `styleLibrary.stopAnalysis` | `{ styleId }` | `styleDto` | 立即停止（abort）；在跑的步骤落回 pending |
| `styleLibrary.confirmSamples` | `{ styleId, keep: str[], discard: str[] }` | `styleDto` | 逐张确认/弃用样本（refId 列表）；弃用样本文件删除 |
| `styleLibrary.redrawTrial` | `{ styleId, generatedDescription?: str }` | `styleDto` | 用当前（或新写入的）生成描述重画试画一男一女；trial 步回到 running→done |
| `styleLibrary.confirmTrial` | `{ styleId, generatedDescription?: str }` | `styleDto` | 确认入库：version +1、status=ready；可顺带改生成描述。前置：四步全 done 且 samples 模式有已确认样本（originals 模式免），不满足抛 `invalid_state`（中文，如「还没有确认任何样本，先在样本区挑出要保留的样本再确认入库」） |
| `styleLibrary.setReferenceMode` | `{ styleId, mode: styleReferenceMode }` | `styleDto` | 切换用样本/用原图 |
| `styleLibrary.deleteStyle` | `{ styleId, trash?: bool }` | `{ removed: lit(true), trashed: bool, trashError?: str }` | `trash: true` 进回收站（无回收站/失败则抛错拒绝，目录保留）；缺省/false 硬删除应用自有目录（见 §1） |
| `styleLibrary.readFile` | `{ styleId, file: str }` | `{ bytesBase64: str, mimeType: str }` | 读 style 目录内文件（originals/samples/trials），界面显示用；file 必须落在该 style 目录内，越界拒绝 |

`styleId`/`referenceId` 都是 `str({ minLength: 1 })`；找不到抛 `{ code: 'not_found', message: '画风库中找不到这个画风' }`（中文，与 runtime 现有 not_found 风格一致）。

## 4. 事件（`contract/style-library.ts` 注册进 `eventSchemas`）

scope 都是 `'app'`、`scopeId: 'app'`（画风库是应用级，不属于任何作品；与 `usage.recorded` 同一合同——事件只发「重读一次」信号加必要增量，界面用它驱动 Stepper 实时进度）。

| type | payload | 时机 |
| --- | --- | --- |
| `styleLibrary.changed` | `{ styleId: str }` | 任何 style.json 变更（创建、上传/删除参考、改分类/描述、确认样本、切换模式、删除、状态变化）——列表/详情重读 `styleLibrary.list` |
| `styleLibrary.progress` | `{ styleId, step: styleStepName, state: styleStepState, detail?: str, imagesDone?: int, imagesTotal?: int }` | 步骤开始/完成/失败，以及步骤内的颗粒进度（samples/trial 的每张图）。失败时 `detail` 与落盘的 `step.error` 是同一条简短中文摘要（不含内部路径与底层原文）；逐张/逐单元的底层细节在 `step.details`（style.json 与 styleDto.steps，任务 07 的 Details 折叠消费） |

两个 schema 都 export 编译器（`styleLibraryChangedEvent`、`styleLibraryProgressEvent`），并加入 `eventSchemas` 与 `validators`（在 `contract/events.ts` 各加一行；这是契约注册的本分，不属于被禁编辑的语义改动——注：common.md 禁止编辑 `contract/events.ts`，因此实际落地方式是 `contract/index.ts` 的注册行负责把这两个 schema 并入，见 §7）。

## 5. 存储 API（`packages/creator/src/style-library/store.ts`）

```ts
// types.ts 导出（pi-schema Static 推导）：
export type StyleStatus / StyleReferenceMode / StyleStepName / StyleStepState
export type StyleStepRecord = { state: StyleStepState; error?: string }
export type StyleReference = { id, file, assetType, tags?, color, origin, classificationEdited, sampleStatus? }
export type StyleTrial = { version: number; male: string; female: string; at: number }
export type StyleRecord = { …style.json 全量… }
export type StyleLibraryStore = …（下）

// store.ts 导出：
export function createStyleLibraryStore(stylesDir: string): StyleLibraryStore

export interface StyleLibraryStore {
  list(): Promise<StyleRecord[]>                        // 扫描 stylesDir，running 步骤回落 pending
  get(styleId: string): Promise<StyleRecord>            // 不存在抛 not_found
  create(input: { name: string; userDescription?: string }): Promise<StyleRecord>
  update(styleId: string, mutate: (style: StyleRecord) => void): Promise<StyleRecord>
  // update 是唯一写路径：原子写 style.json。调用方改字段，store 负责落盘。
  addReference(styleId, input: { fileName: string; bytes: Uint8Array }): Promise<StyleRecord>
  removeReference(styleId: string, referenceId: string): Promise<StyleRecord>  // 连文件删
  referenceFilePath(styleId: string, file: string): string   // 解析绝对路径；越界抛 not_found
  styleDir(styleId: string): string
  remove(styleId: string): Promise<string>              // 返回目录绝对路径，删除动作（回收站）由调用方做
}
```

`update` 内部串行化（per-style promise 链），同一个画风并发命令不会写出撕裂的 style.json。

### 导出给作品的读取接口（任务 05 用）

```ts
// store.ts 导出：
export type StyleExport = {
  description: string        // 生效描述：userDescription 非空时以用户为准的合并结果（合并规则见 §6 describe 步）；confirmTrial 后是落库的 generatedDescription
  referenceMode: StyleReferenceMode
  version: number
  references: {
    referenceId: string
    absolutePath: string     // 作品侧复制源；samples 模式只含 confirmed 样本，originals 模式只含原图
    assetType: 'sprite' | 'scene' | 'cg'
    tags?: { gender?: 'male' | 'female'; age?: 'child' | 'teen' | 'adult' | 'elder' }
    color: 'color' | 'mono'
    origin: 'original' | 'sample'
  }[]
}
export function exportStyleForWork(style: StyleRecord, stylesDir: string): StyleExport
```

规则：`referenceMode === 'samples'` 取 `origin === 'sample' && sampleStatus === 'confirmed'`；`'originals'` 取 `origin === 'original'`。`color === 'mono'` 的一律排除（黑白不作画风参考）。`references` 为空时照样返回（调用方按「没有参考图」分支处理）。

## 6. 分析步骤接口（`style-library/types.ts` + `analysis/*`）

```ts
// types.ts 导出 StepContext；model 句柄类型取自 pipeline/art/models.ts 与 models/text：
import type { RenderImage } from '../pipeline/art/production'   // imageRenderer 的返回类型
// （实际定义在 art/models.ts 的 imageRenderer() 返回类型，production.ts re-export 为 RenderImage）

export type StepProgress = (update: {
  detail?: string
  imagesDone?: number
  imagesTotal?: number
}) => void

export interface StepContext {
  styleId: string
  store: StyleLibraryStore
  signal: AbortSignal                    // stop/立即停止语义：abort 即中断，抛错按中断处理
  /** 视觉文本模型（reviewer-visual 角色槽位）：classify/describe 用。 */
  vision: TextConnection | undefined     // models/text/model.ts 的 TextConnection
  /** 图片模型渲染句柄：samples/trial 出图用。 */
  render: RenderImage | undefined        // pipeline/art/models.ts imageRenderer() 返回类型
  progress: StepProgress                 // 步骤内颗粒进度 → styleLibrary.progress 事件
  recordUsage: UsageRecorder             // 见下
}

export type UsageRecorder = {
  text(model: string, usage: Usage, source?: object): void    // 应用级 jsonl 追加（见下文用量上下文；不包装 recordTextUsage——它要工程上下文）
  image(model: string, imageCount: number, costUsd?: number | null, source?: object): void
}

export type StepRunner = (ctx: StepContext) => Promise<void>
// 步骤函数抛错 = 该步 failed：error.message 落 step.error 与进度事件 detail（都是给创作者看的简短中文摘要）；抛 StyleStepError 时其 details 落 step.details（结构化逐条细节，界面 Details 折叠消费，见 §2）。AbortError/signal.aborted = 中断，记 pending 不算失败。
// 渲染结果 { error: { code: 'cancelled' } } 是中断不是失败：步骤实现立刻 throwIfAborted 重抛为
// AbortError（落 pending）；渲染在 abort 前已完成时，样本/试画先把字节写盘 + 条目落库再响应
// 中断——已付费的生成不丢弃，重跑只补真正缺的。
```

用量上下文：画风库不属于任何作品，用量行**不进任何工程的 project.db**——挂到某个作品的 usage 表会污染按作品花费统计，还要开一个 runtime 可能并发写的 SQLite 句柄。**落地决定（最终实现，05/07/09 以此为据）**：应用级追加文件 `<dataDir>/usage-style-library.jsonl`，一行一条 JSON，字段 `timestamp`（epoch ms）、`styleId`（行属画风——recorder 由 runner/重画按在跑画风绑定，见 commands.ts `bindUsage`）、`kind`（`'text' | 'image'`）、`model`、`providerName`/`connection`（经 usageConnections 弱表取）、文本行 `tokens: { input, output, cacheRead, cacheWrite }`、图片行 `imageCount`、`cost`（美元或 null——渲染句柄返回不含端点定价输入，诚实记 null）。文件在 `<dataDir>` 根、不在任何画风目录内，删画风不删用量。单行几百字节直接 appendFile 追加（O_APPEND 单次写不撕裂）；写失败 catch 后 `console.error` 记日志（仓库惯例，同 desktop 主进程 captureWindowState）——用量是统计参考，丢一行不阻塞分析，而 creator 跑在没有 unhandledRejection 处理器的 utilityProcess 里，放任 reject 会杀掉整个后端进程，绝不能放任。图片用量只在真正出图（渲染结果带字节）时记一行——失败与取消的生成不记。接口形状固定为上面的 UsageRecorder，实现细节归 commands.ts。任务 05/07/09 的用量面板如需展示画风库花费，读这个 jsonl（应用级区块），不回读工程库；**读取时跳过解析不了的尾行**（崩溃时最后一行可能只写了一半），一行坏行不能让整个读取失败。

### 步骤模块（签名固定，实现归各自 worker）

```ts
// analysis/classify.ts（vd04-describe-b）
export function runClassify(ctx: StepContext): Promise<void>
// 读 originals/ 全部 origin=original 参考，视觉模型逐张分类 assetType/tags/color；
// classificationEdited=true 的条目跳过不覆盖；黑白标记 color='mono'。
// 全部成功才把 classify 步记 done（store.update 内做）；单张失败 = 步 failed。

// analysis/describe.ts（vd04-describe-b）
export function runDescribe(ctx: StepContext): Promise<void>
// 按固定几项写画风描述（线条、上色、阴影、眼睛、头发、衣服、整体、不要什么）；
// 用户描述优先、冲突以用户为准；禁用「低对比、粉彩、半透明、白皙」类提亮词；
// 颜色按看到的写（饱和度、暗部深度）；写入 generatedDescription。

// analysis/samples.ts（vd04-samples-b）
export function runSamples(ctx: StepContext): Promise<void>
// 只从原图生成样本，不拿样本再生成样本；每个性别多个不同角色、发色覆盖深/浅/鲜艳；
// 场景、CG 各几张；样本 origin='sample'、sampleStatus='pending' 写进 references。

// analysis/trial.ts（vd04-samples-b）
export function runTrial(ctx: StepContext): Promise<void>
// 固定一男一女测试角色各画一张 → trials/v<next>-{male,female}.webp，追加 trials 记录。
export function redrawTrial(ctx: StepContext): Promise<void>
// 与 runTrial 同体（重画入口），区别只在命令层可附带改 generatedDescription。

// analysis/runner.ts（vd04-samples-b）
export function startAnalysis(deps: RunnerDeps, styleId: string): Promise<void>
export function stopAnalysis(styleId: string): void          // abort 在跑 controller
export function resumeAnalysis(deps: RunnerDeps, styleId: string): Promise<void>
// resumeAnalysis 与 startAnalysis 同一实现：按 style.json 里非 done 的步骤依次补跑。
// RunnerDeps = { store: StyleLibraryStore; vision: () => Promise<TextConnection | undefined>;
//   render: (signal: AbortSignal) => Promise<RenderImage | undefined>; publish: (envelope) => void; recordUsage: UsageRecorder }
// render 是按 signal 构造句柄的工厂：RenderImage 调用签名 (prompt, refs, size, transparent) 不带
// signal，而 signal 是进 SDK 请求的唯一中断通道——runner 每步开工用本次 run 的 signal 现造句柄
// （imageRenderer(image, { replay, signal })），「立即停止」才能把在飞的付费生成断在传输层；
// imageError 把 abort 归成 { code: 'cancelled' }，步骤实现把 cancelled 重抛为中断（pending 而非
// failed）。已在 abort 前完成的付费生成先落盘（写文件 + 条目/记录）再响应中断——中断丢弃已付费
// 字节会在重跑时重复烧钱；循环顶部检查仍保证下一张图开工前中断浮出。
// runner 内部维护 styleId → AbortController 映射；同时在跑同一画风只会有一个 run（幂等）。
// 每步开始前/后 publish styleLibrary.progress + styleLibrary.changed。
```

步骤顺序固定 `classify → describe → samples → trial`；某步 failed 时后续步骤不跑，重跑从失败步继续。步内断点（samples 已生成的几张不重复生成）由步骤实现自己用 style.json 里的 references/trials 状态判断——契约只保证「失败只补没完成的部分」。

## 7. 注册点（各一行）

- `packages/creator/src/contract/index.ts`：`export * from './style-library'` 一行 + `commands` 展开加 `...styleLibraryCommands` 一行 + `events.ts` 的 `eventSchemas`/`validators` 需并入两个事件 schema——common.md 禁止编辑 `contract/events.ts`，所以在 `contract/style-library.ts` 内导出 `styleLibraryEventSchemas` / `styleLibraryEventValidators` 两个聚合对象，由 `contract/index.ts` 的注册行 re-export；`runtime.ts` 的 `validatedEvent` 调用点不改，`events.ts` 的注册由 `vd04` 的 owner（本 worker）与编排确认后决定是否需要一行豁免——**落地决定：contract 入口注册行包括 `export * from './style-library'`，事件的 transport 校验并入方式以实现时在不碰禁改文件前提下的最简方式为准（ candidates：runtime.ts 注册行处做补充校验，或编排豁免 events.ts 两行）**。
- `packages/creator/src/runtime.ts`：一行 `registerStyleLibraryCommands(registry, { …deps })`（在其余 register 块附近），deps 在 runtime 内组装（store、publish、config 派生的 vision/render 句柄工厂、trashItems、dataDir）。
- 命令实现：`packages/creator/src/style-library/commands.ts` 导出 `registerStyleLibraryCommands(registry, deps)`，内部逐个 `registry.register('styleLibrary.x', …)`；不含分析逻辑（分析在 `analysis/*`）。

## 8. 测试锚点（tests/unit/style-library.test.ts，任务文件要求）

- 四步顺序与逐步落盘（合成录制：`tests/fixtures/cassettes/style-library/`）。
- 停止后继续只补没完成的步骤。
- 用户改分类后 `classificationEdited` 固定，重跑 classify 不覆盖。
- 黑白图不进 `exportStyleForWork` 参考列表。
- 导出读取接口：samples 模式只含 confirmed 样本，originals 模式只含原图，描述合并规则正确。
