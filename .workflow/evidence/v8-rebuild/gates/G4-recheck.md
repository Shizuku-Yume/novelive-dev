**G4 第二轮：blocking，原 11 项中仍有 3 项缺口。** 以下依据现有代码、夹具和 Electron 回执核对，未重跑测试。

- **#3 引用未追加到当前草稿。** 沿 `tests/e2e-v8/g4-citations.spec.ts:193-235`，选中台词先点「问制作组」，在制片会话输入文字，再选同场另一段点「引用到对话」。后一次引用写入编剧会话，而非当前制片草稿。`packages/ui/src/features/script/Script.tsx:582-601,620-652` 固定按按钮选择收件人，未使用已取得的当前会话。应优先追加到本作当前会话，与设定集、播放器一致。**S**

- **#8 同一作品跨页编辑后，先写的草稿无法保存。** 在完整作品设置填写改编要求，不保存，切到「外观与画风」修改主色并保存，再返回保存改编要求，必报修订冲突。`packages/ui/src/features/settings/Creation.tsx:271-295,327,413` 分页冻结修订，而 `packages/creator/src/domain/settings/preferences.ts:26-65` 共用作品修订，`app/handlers/work-settings.ts:104-105,203-205` 每次保存均校验并递增。应协调同一作品自身成功保存后的其他页草稿基线，保留真正的外部冲突检查。**M**

- **#9 跳过原第一章后，实际首章没有学习记录。** 按 `tests/unit/v8/k1-outline.test.ts:990-1045` 排除原第一章，第二章成为首章试玩对象；对该章正式应用文字修改，作品规则中不会出现学习结果。`packages/creator/src/domain/script/prepare.ts:171-185` 仍以未过滤的 `listChapters()[0]` 判断首章，查询见 `domain/project/stores/works.ts:250-256`；实际试玩使用 `adaptationChapters()[0]`，见 `crew/workflow/steps/publish.ts:25-30`。学习来源应采用同一首章判定。**S**

其余 **#1、#2、#4、#5、#6、#7、#10、#11** 的原复现路径及对应现有断言通过核对。
