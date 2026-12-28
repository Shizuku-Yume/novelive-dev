# 11: 核准 0.4.0 候选版本与真实升级

**Effort:** release-040
**Blocked by:** 09, 10, continuity-next/01, continuity-next/02, continuity-next/03
**Task type:** spike
**Covers:** W1, W11
**Files:** apps/desktop/package.json
**Read first:** .workflow/specs/release-040.md，.workflow/standards.md
**Check:** `pnpm test tests/unit/m5-package-contract.test.ts` → 定向检查通过 (on base: passes)
**Base commit:** c38a5ef31eaf0514d37bd534bb8705cc47c22b8c

- [x] 定稿双语文档与版本，注明打开旧工程后 0.3.8 不能再打开，校验 notes；同提交 dev CI、原生三平台。干净安装能启动，公开 0.3.8 更新后能启动；最终包真实模型样片至工作台、导出与离线末页，限 10 张。
- [x] 真实入口与异常路径均保留收据。

## Progress

- Check before: 本地快照 `b9d10c846`，定向检查通过；`.workflow/evidence/continuity-next/log/pre-040.log`。
- Check after: `pnpm test tests/unit/m5-package-contract.test.ts` 与更新、发行说明合计 41 项通过。候选 889df78cb 在三平台打包通过；实机更新、模型制作与离线末页均通过。详见各步收据。
- Review: pass (base c38a5ef31, reviewer oracle)

## Findings

`pnpm test tests/unit/m5-package-contract.test.ts` 与更新、发行说明合计 41 项通过。候选 889df78cb 在三平台打包通过；实机更新、模型制作与离线末页均通过。详见各步收据。
- 候选 `889df78cb4ba1fc50ed7ed5f00db373feda56bcc`：`node tools/release/notes.mjs 0.4.0` 通过，双语安装说明、升级提示、README 已核对；`pnpm test tests/unit/m5-package-contract.test.ts` 与更新、发行说明共 41 项通过，类型、lint、边界通过。开发仓库 [CI](https://github.com/Shizuku-Yume/novelive-dev/actions/runs/52240778149) 和 [Native packages](https://github.com/Shizuku-Yume/novelive-dev/actions/runs/52240794544) 同一提交全部通过。收据 `.workflow/evidence/continuity-next/log/release25-*.log`，`.workflow/evidence/v040/notes.md`、`v040/gates/889df78cb4ba1fc50ed7ed5f00db373feda56bcc/package-result.json`。
- 原生制品：Windows x64、macOS ARM64、Linux x64 均已下载，分别 3、5、2 个 SHA-256 条目全部匹配。两份 verification 和 macOS 制品归档与 Actions 的 digest 相同；Windows NSIS 安装、启动、离线播放、卸载以及 macOS 挂载、复制、启动、离线播放、卸载挂载均通过。收据 `v040/gates/889df78cb4ba1fc50ed7ed5f00db373feda56bcc/{linux-check.txt,windows-check.txt,receipts/archives.log,receipts/mac.log,receipts/verification-*/*.json}`。
- Linux 实机更新通过：隔离空档，用公开 0.3.8 AppImage 从本机源取候选，点击「重启安装」。同一路径替换，进程 123 → 375；两次 FUSE 挂载内的版本、安装包与待安装包 SHA-256 均通过，0.4.0 `app.asar` 为 `c8b7fc9b6a71a2a07fb5a80dbdbc81c4257ed4fc2d996f18dcff9edf2c4fb9fd`。本机源未支持差分响应，自动改下完整包。冷启动和重启均隔离 GPU，逐进程检查 NVIDIA 设备占用为零；退出后挂载和临时目录已清除。收据 `.workflow/evidence/v040/update/local.R4hRTh/{session.log,fds.jsonl,06-downloaded.png,08-verify.png,result.txt,cleanup.log}`。
- 最终 Linux 包实机通过：全新创作档实接 Sonnet 5.6 和 gpt-image-2.6-sunburst，导入《风铃归位》→ 生成并采用样片 → 发布一章 → 工作台选两句，给“这就对了。”前加 0.7 秒停顿 → 同句对照（2,244 → 2,943 毫秒）→ 采用、应用、导出。文字 19 次、图片 4/10 张，全部成功。退出后用无外网的全新书库安装，逐句读完 9 句至「全书完」，安装后的场景和素材与包一致，CRC 通过。两次均检查 GPU 启动参数和 Mesa 环境，逐进程扫描 NVIDIA fd 为零。收据 `.workflow/evidence/v040/candidate/ZH/{archive.json,events.jsonl,billing.json,fds.jsonl,shots/player-13-last.png,shots/player-14-returned.png}`。
