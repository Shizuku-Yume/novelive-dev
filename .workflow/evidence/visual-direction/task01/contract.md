# Task 01 契约（schema 层）

本文件固定任务 01 的 schema 契约，供 selection / prompt 等并行工作对照实现。

## 画风参考（bible.ts）

`styleSchema.references` 的每一项改用新的 `styleReference` schema（定义于 `packages/format/src/model/bible.ts`）。它在原有 `{ path, description }` 基础上扩展（仍是 open 对象），新增字段全部可选：

- `assetType?: 'sprite' | 'scene' | 'cg'`
- `tags?: { gender?: 'male' | 'female', age?: 'child' | 'teen' | 'adult' | 'elder' }`（open 对象）
- `origin?: 'original' | 'sample'`

原来的 `maxItems: 3` 上限被移除，参考数量不再受限。

## 角色人物标签

角色条目（`characterFields`）新增可选字段：

- `figure?: { gender?: 'male' | 'female', age?: 'child' | 'teen' | 'adult' | 'elder' }`（open 对象）

`characterUpdateSchema` 因展开 `characterFields` 自动继承该字段。

## 类型消费方式

类型以 `Style['references']` 和 `Character['figure']` 的形式从 `@novelive/format/model` 取得（pi-schema 的 Static 推导类型）；不新增任何导出的类型名。

## 参考挑选（归 selection worker 所有，不由本契约实现）

素材类型对应关系：sprite = character/expression（立绘与表情差分），scene = location/variant，cg = cg。没有标注 `assetType` 的参考对每种类型都可用。立绘参考再按角色 `figure` 与参考 `tags` 的匹配度排序。每次出图最多带 4 张画风参考。

## 提示词（归 prompt worker 所有）

立绘（造型基准与表情差分）的光线由代码固定为一句均匀中性光；画师的 `lighting` 槽位对 character/expression 不再进入内容段。
