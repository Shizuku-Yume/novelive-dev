# 22: 只在目标作品可用时从完本页进入故事

**Effort:** two-books
**Blocked by:** 13
**Covers:** W7
**Files:** packages/ui/src/features/player/, packages/ui/src/features/story/, tests/e2e-v8/player.spec.ts
**Read first:** .workflow/specs/two-books.md，13 的修订
**Check:** `pnpm test tests/unit/player-reload.test.ts` → 专项通过 (on base: passes)
**Base commit:** 2e70c274f5b6d39fc41ea8272c2b703c791d5908

- [x] 已确认绑定的工程和可用安装包能进入故事，从第一章播放到结尾再返回仍续在原作品末句。
- [x] 临时未绑定工程不显示入口，不探写、不自动记住，不把目录打开成功当成目标作品已绑定。保留重看、回书库。

## Progress

- 复走入口：返回菜单动画结束后再点舞台的实际画布，不能把不可接收指针事件的文字图层当作点击目标。目录在读到末句后用文件系统移动，核对已读内容仍能收尾，不会把旧目录视为有效入口。

- Check before: 24a1c6eaf，`.workflow/evidence/acting/baseline.log`。
- Check after: `pnpm test tests/unit/player-reload.test.ts` 通过。工程和安装包可见，按首章开始读完再返回仍回到主线末句。外部移动、取消绑定、手动打开均验证入口隐藏且不写入。link 与 link3 共 4 项桌面通过，亮底 1280 与 1920 无遮挡。
- Review: pass (base 2e70c274f5b6d39fc41ea8272c2b703c791d5908, reviewer oracle)
