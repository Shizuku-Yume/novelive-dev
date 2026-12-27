# 03: 按书数筛选共性问题

**Effort:** unattended-books
**Blocked by:** 02
**Task type:** spike
**Covers:** W3
**Files:** packages/creator/src/crew/, tests/unit/v8/
**Read first:** .workflow/specs/unattended-books.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/screening.test.ts` → 专项通过 (on base: passes)
**Base commit:** 102536b8d943eb58fc660e84fc0bc1856be105bf

- [x] 只对至少两本均有独立证据的同一问题提出共性修复。保留单本和读者分歧，不能计作通过或以样例硬编码。
- [x] 每个候选列出书、实际位置和原因，区分共同上游缺陷与仅症状相似。确认后再拆修复任务，不先修同一本。

## Progress

- Check before: 913c269db，`.workflow/evidence/unattended/base.log`。
- Review: pass (base 102536b8d9, reviewer oracle)
- Check after: `pnpm test tests/unit/v8/screening.test.ts` 通过。见 `.workflow/evidence/unattended/screening-ref.log`、`reading/overall-score.json`、`trial.json`。

## Findings

1. 同一个物件的状态与画面不一致，会直接妨碍理解。英文 366–380 门链未卸、门未开；日文 61–70 红日不落、41 瞳中倒影不散。两书都暴露了同一个缺口：审稿知道文字发生了什么，导演与成片检查没有共享这份逐句事实。先补交接和核验，不按书名或词语硬配镜头。
2. 动作缺少画面：英文 52–70 拿走猴爪的人缺席，日文 49–51 下葬时坑和贝壳都消失。和上项一起验证持物易手、人物进出和允许保留文字的情况，不能让每个动词都带来新图。
3. 三书均缺开工估算。日文与英文遇同一批明确额度拒绝时，图片请求逐项重试。分别进入 picture-forecast 和 image-quota。
4. 英文母亲长时间保持笑脸和重复喊话、日文贝壳被字幕挡住、中文重甲立绘侧面切边分别记录。中文技术退回集中在同一本，不放松全局审核标准。未发布的中文默认版不参与成片结论，改稿后另评。
5. 相同评分标签不一定有相同原因。日文 73–74 的花茎缺画和英文 231–241 的来客提前移到窗前，一个是遗漏，一个是提前；只作时机对照。日文 33 是句内停顿，一人 0、一人 1；英文 91–92 和 350–351 是连续两屏同文同画，两人均为 1。不把三处合并成删重复台词的依据。
