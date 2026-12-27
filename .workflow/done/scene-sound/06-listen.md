# 06: 读者和创作者控件、实听对照

**Effort:** scene-sound
**Blocked by:** 03, 04, 05
**Covers:** W6
**Files:** packages/ui/, tests/e2e-v8/
**Read first:** .workflow/specs/scene-sound.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-locales.test.ts` → 专项通过 (on base: passes)
**Base commit:** b78e829a2272fcef45696626b3c525163956e78d

- [x] 真实桌面导入、标记、调度、发布到重读，验证静音持久化、偏好和恢复。录制相同画面的有声、无声两组含音轨视频作匿名听审，分开记录信号检测与真实听者的选择。
- [x] 检查三档屏宽与明暗主题、键盘操作、音频录屏，记录是否达到默认开启条件。

## Progress

- Check before: 2e70c274f，`.workflow/evidence/acting/next-base.log`。
- Check after: `pnpm test tests/unit/m5-locales.test.ts` 通过。创作者和读者界面三档尺寸实测；同组视频流哈希一致，每组 A/B 各约 14.5 秒，共 116 秒。盲听材料和极简记录表在 next/K/盲听，答案单存。四组音频实录 −33.2 至 −30.5 LUFS，最高真峰值 −14.4 dB。听审尚无主观结论，默认保持关闭。按维护者决定不因罕见混合换行阻塞；已就地沿用插入点分隔符，保留空行与正文。
- Review: pass (base b78e829a2272fcef45696626b3c525163956e78d, reviewer oracle)
