# 04: 程序环境声和播放器切场

**Effort:** scene-sound
**Blocked by:** 01
**Covers:** W4
**Files:** packages/player/src/
**Read first:** .workflow/specs/scene-sound.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/player-stage.test.ts` → 专项通过 (on base: passes)
**Base commit:** b78e829a2272fcef45696626b3c525163956e78d

- [x] 当前场、同曲续播、换场交叉淡化、跳过、回看、读档、停止和销毁不漏声不叠播。五种环境声可辨；未启用时不初始化声源。
- [x] 只按当前场恢复，无曲目、坏文件、快速切场不打断阅读。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
- Check after: `pnpm test tests/unit/player-stage.test.ts` 通过。实际 Electron 私有声卡检查：暂停、窗口隐藏失焦、快进、静音与播放结束均停声，回前台、读档到原场和关闭快进可恢复。同曲连续、延迟解码交叉淡化、失效请求见专项。五类程序合成波形已录，峰值、边界与响度见 next/K 和 verified-edge.log。
- Review: pass (base b78e829a2272fcef45696626b3c525163956e78d, reviewer oracle)
