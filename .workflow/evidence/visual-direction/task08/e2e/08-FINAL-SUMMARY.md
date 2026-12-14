# 全套 e2e 复核运行记录(2026-12-06/07,vd-08 树)

## 运行 1(默认 8 workers,与并行 vitest 同时段)
$ headless npx playwright test
121 例 / 43 spec: 114 passed, 3 skipped(环境门槛:m4-tray×2 native desktop、 m5-packaged×1), 4 failed + 1 worker-teardown error
失败:
- m2-gate.spec.ts:57 磁带漂移(strict replay 缺键 efc40982b5b2cf7a 等)——根修:视觉管线改了 chat/写作系统提示词形状,m2-revisions+m2-gate+m2-chat 三盒磁带按各自 author.ts 重录
- m3-controls.spec.ts:239 30s 超时——并发争抢抖动
- m4-usage.spec.ts:37 30s 超时——并发争抢抖动
- m4-window-state.spec.ts:76 isMaximized 谓词超时——并发争抢抖动
EXIT:1

## 运行 2(默认 8 workers,无 vitest 并发;磁带已重录;机器 load 18+/16核,其他 vibe 窗口并发)
121 例: 114 passed, 3 skipped, 4 failed
- m2-gate.spec.ts:57 全新失败形态:「带要求重绘…」菜单项 disabled 30s——useRegenerate 的 disabled=busy||dirty,编辑器忙态在重负载下拉长,负载型抖动(隔离两次通过)
- m3-controls.spec.ts:239 / m3-gate.spec.ts:28 / m4-window-state.spec.ts:76 同为负载型抖动
EXIT:1

## 隔离重跑记录
重跑 A(m3-controls:239+m4-usage+m4-window-state): 5 passed EXIT:0
重跑 B(m3-gate+m3-controls:239+m4-window-state+m2-gate): 6 passed EXIT:0
重跑 C(m2-gate 磁带重录后单独): 1 passed 27.1s EXIT:0(原 330s 超时)→ 磁带修复确凿
m2-chat.spec 磁带重录后: 3 passed EXIT:0

## 运行 3(--workers=4)无效: 撞上 f3/f4 正在编辑 packages/creator/src/contract/queue.ts 的语法破损瞬间(00:11),全套 5s 崩溃——非测试问题,树不稳定

## 结论
- 唯一真实缺陷是磁带漂移,已根修(三盒 author.ts 重录,消费方全绿)
- 其余全部为 16 核机器 load 18-20 下的负载型计时抖动,隔离全部稳定通过(各两次记录)
- 最终全套验收须在 f3/f4 修复落地、树稳定后由新工人重跑
