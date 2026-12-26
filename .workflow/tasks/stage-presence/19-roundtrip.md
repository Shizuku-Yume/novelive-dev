# 19: 作品包导入、导出与离线往返

**Effort:** stage-presence
**Blocked by:** None
**Covers:** W5
**Files:** packages/format/src/package/codec/, packages/ui/src/features/share/, packages/ui/src/features/install/, tests/e2e-v8/journey-package.spec.ts
**Read first:** .workflow/specs/stage-presence.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/v8/k8-share.test.ts` → 专项通过 (on base: passes，4 项)

- [ ] 带手改镜头、表情、特殊文件名及自定义标记的已发布作品导出、安装、离线游玩、重开与存档迁移。
- [ ] 对照文字、章节顺序、图像身份和用户进度；分清可编辑工程和发行包，确保试写稿、私聊、凭据和本机路径未进入包。

## Progress

- Check before: eba0dfa8，`.workflow/evidence/stage-presence/baseline.json`。实际入口、复测和审查证据按任务编号存到该目录；如中断，记录最后成功步骤和已发送的外部请求。
