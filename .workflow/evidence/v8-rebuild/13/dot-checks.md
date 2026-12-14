# 13 · 命令与实际输出

基线：`9e634fa00ce424fc3ebbcd8e7610bff5c62369b5`。只用离线录制和严格回放；未解密、未推仓。

补丁：`13.patch`；SHA-256 `3c8a093aa20c2b7a00c40d60bb899f7e37315820502c3d8558d665d813d6115e`。基线干净索引 `git apply --check --cached` 和 `git diff --check` 均退出 0。

## 全量检查、构建、架构边界

```sh
NL_REPLAY=strict pnpm check && pnpm build && pnpm check:boundaries
```

退出码：`0`。

```text
  creator-subdomain-index                   37      32  DOWN (-5)
  creator-cycle-runtime-edges                0       0  OK
 Test Files  121 passed (121)
      Tests  1681 passed (1681)
✓ built in 11.84s
✓ built in 262ms
✓ built in 3.06s
  creator-subdomain-index                   37      32  DOWN (-5)
  creator-cycle-runtime-edges                0       0  OK

# 末尾输出
  no-raw-json-contract (hard)                0       0  OK
  unanalyzable-dynamic-import (hard)         0       0  OK
  no-test-file-import (hard)                 0       0  OK
  creator-layer-dag                         10      10  OK
  creator-contract-isolation                 0       0  OK
  creator-subdomain-index                   37      32  DOWN (-5)
  creator-cycle-static-edges                 0       0  OK
  creator-cycle-runtime-edges                0       0  OK
  creator-cycle-dynamic-edges                0       0  OK
  creator-cycle-all-edges                   21      21  OK
  creator-cycle-all-edge-files              12      12  OK
  ui-layer-dag                               0       0  OK
  ui-feature-isolation                       0       0  OK
  ui-page-private-import                     0       0  OK
  ui-cross-page-private-import               0       0  OK
  ui-shell-private-import                    0       0  OK
  ui-components-private-import               0       0  OK
  ui-kit-private-import                      0       0  OK
  ui-cycle-runtime-edges                     0       0  OK
  ui-cycle-all-edges                         0       0  OK
  max-file-lines                             0       0  OK
```

## k1-decisions（真实 Creator 注册表）

```sh
NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k1-decisions.test.ts
```

退出码：`0`。

```text

 RUN  v5.1.1 /workspace/scratch/65c1eaa77d32/novelive-v8-13


 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  05:26:02
   Duration  6.67s (tests 65%, import 21%, transform 14%)

```

## k1-outline（真实 Creator 注册表）

```sh
NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k1-outline.test.ts
```

退出码：`0`。

```text

 RUN  v5.1.1 /workspace/scratch/65c1eaa77d32/novelive-v8-13


 Test Files  1 passed (1)
      Tests  10 passed (10)
   Start at  05:26:09
   Duration  6.88s (tests 70%, import 18%, transform 12%)

```

## k5-queue（真实 Creator 注册表）

```sh
NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k5-queue.test.ts
```

退出码：`0`。

```text

 RUN  v5.1.1 /workspace/scratch/65c1eaa77d32/novelive-v8-13


 Test Files  1 passed (1)
      Tests  14 passed (14)
   Start at  05:26:17
   Duration  6.53s (tests 69%, import 17%, transform 14%)

```

## 旧入口移除

```sh
rg -n "canvas\.confirm" packages apps
```

退出码：`1`。

```text
（无匹配；rg 退出 1 是预期结果。）
```

## Linux x64 AppImage 打包

```sh
NL_REPLAY=strict pnpm --filter @novelive/desktop package:linux
```

退出码：`0`。

```text
✓ built in 2.98s
  • electron-builder  version=26.18.0 os=6.18.64
  • loaded configuration  file=/workspace/scratch/65c1eaa77d32/novelive-v8-13/apps/desktop/electron-builder.yml
  • packageManager not detected by file, falling back to environment detection  resolvedPackageManager=pnpm detected=/workspace/scratch/65c1eaa77d32/novelive-v8-13/apps/desktop
  • detected workspace root for project using packageManager field  pm=pnpm config=pnpm@12.21.0 resolved=/workspace/scratch/65c1eaa77d32/novelive-v8-13 projectDir=/workspace/scratch/65c1eaa77d32/novelive-v8-13/apps/desktop
  • skipped dependencies rebuild  reason=npmRebuild is set to false
  • packaging       platform=linux arch=x64 electron=45.4.1 appOutDir=dist/linux-x64-5aZqmx/linux-unpacked
  • downloaded      label=electron progress=100%
  • downloaded electron zip extracted successfully  output=/workspace/scratch/65c1eaa77d32/novelive-v8-13/apps/desktop/dist/linux-x64-5aZqmx/linux-unpacked
  • searching for node modules  pm=pnpm searchDir=/workspace/scratch/65c1eaa77d32/novelive-v8-13/apps/desktop
  • platform-specific optional dependencies not bundled — add them to your project's optionalDependencies if your app requires them (pnpm 10+ does not auto-install transitive platform binaries)  dependencies=["@img/sharp-darwin-arm64@0.35.5","@img/sharp-darwin-x64@0.35.5","@img/sharp-libvips-darwin-arm64@1.3.4","@img/sharp-libvips-darwin-x64@1.3.4","@img/sharp-libvips-linux-arm@1.3.4","@img/sharp-libvips-linux-arm64@1.3.4","@img/sharp-libvips-linux-ppc64@1.3.4","@img/sharp-libvips-linux-riscv64@1.3.4","@img/sharp-libvips-linux-s390x@1.3.4","@img/sharp-linux-arm@0.35.5","@img/sharp-linux-arm64@0.35.5","@img/sharp-linux-ppc64@0.35.5","@img/sharp-linux-riscv64@0.35.5","@img/sharp-linux-s390x@0.35.5","@img/sharp-win32-arm64@0.35.5","@img/sharp-win32-ia32@0.35.5","@img/sharp-win32-x64@0.35.5","@napi-rs/canvas-android-arm64@1.2.0","@napi-rs/canvas-darwin-arm64@1.2.0","@napi-rs/canvas-darwin-x64@1.2.0","@napi-rs/canvas-linux-arm-gnueabihf@1.2.0","@napi-rs/canvas-linux-arm64-gnu@1.2.0","@napi-rs/canvas-linux-arm64-musl@1.2.0","@napi-rs/canvas-linux-riscv64-gnu@1.2.0","@napi-rs/canvas-linux-x64-musl@1.2.0","@napi-rs/canvas-win32-arm64-msvc@1.2.0","@napi-rs/canvas-win32-x64-msvc@1.2.0"]
  • missing optional dependencies  dependencies=["@img/sharp-freebsd-wasm32@0.35.5","@img/sharp-libvips-linuxmusl-arm64@1.3.4","@img/sharp-libvips-linuxmusl-x64@1.3.4","@img/sharp-linuxmusl-arm64@0.35.5","@img/sharp-linuxmusl-x64@0.35.5","@img/sharp-webcontainers-wasm32@0.35.5"]
  • building        target=AppImage arch=x64 file=dist/linux-x64-5aZqmx/Novelive-0.2.0-linux-x86_64.AppImage
  • building embedded block map  file=dist/linux-x64-5aZqmx/Novelive-0.2.0-linux-x86_64.AppImage
Novelive 0.2.0 linux/x64 artifacts: /workspace/scratch/65c1eaa77d32/novelive-v8-13/apps/desktop/dist/linux-x64-5aZqmx/artifacts
```

## Linux 包的校验和

```sh
node tools/package/verify-artifacts.mjs linux
```

退出码：`0`。

```text
Verified linux-x64-5aZqmx: 2 checksummed artifacts, licenses in 1 resources dir(s)
Verified linux-x64-CSrr5y: 2 checksummed artifacts, licenses in 1 resources dir(s)
Verified linux-x64-x843rN: 2 checksummed artifacts, licenses in 1 resources dir(s)
```

## Linux AppImage 实际解包

```sh
set -eo pipefail; artifact="$(find "$PWD/apps/desktop/dist" -type f -name "*.AppImage" -printf "%T@ %p\n" | sort -nr | head -1 | cut -d" " -f2-)"; test -f "$artifact"; stage="$(mktemp -d)"; trap 'rm -rf "$stage"' EXIT; cd "$stage"; "$artifact" --appimage-extract; test -s squashfs-root/resources/app.asar; test -s squashfs-root/resources/licenses/LICENSE.txt; test -s squashfs-root/resources/licenses/THIRD_PARTY_NOTICES.txt; du -h squashfs-root/resources/{app.asar,licenses/*}
```

退出码：`0`。

```text
squashfs-root/usr/share/icons/hicolor/48x48/apps/novelive.png
squashfs-root/usr/share/icons/hicolor/512x512
squashfs-root/usr/share/icons/hicolor/512x512/apps
squashfs-root/usr/share/icons/hicolor/512x512/apps/novelive.png
squashfs-root/usr/share/icons/hicolor/64x64
squashfs-root/usr/share/icons/hicolor/64x64/apps
squashfs-root/usr/share/icons/hicolor/64x64/apps/novelive.png
squashfs-root/usr/share/mime
squashfs-root/usr/share/mime/packages
squashfs-root/usr/share/mime/packages/novelive.xml
squashfs-root/v8_context_snapshot.bin
squashfs-root/vk_swiftshader_icd.json
53M	squashfs-root/resources/app.asar
36K	squashfs-root/resources/licenses/LICENSE.txt
956K	squashfs-root/resources/licenses/THIRD_PARTY_NOTICES.txt
```

## 原生 Electron：v8

```sh
NL_REPLAY=strict xvfb-run -a pnpm exec playwright test -c playwright.v8.config.ts
```

退出码：`1`。

```text
      - [pid=2886][err] [2886:1215/052806.629585:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
      - [pid=2931][err] [2931:1215/052807.988155:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)

# 末尾输出
      53 | 	)
      54 |
    > 55 | 	const app = await electron.launch({
         | 	            ^
      56 | 		executablePath: require('electron'),
      57 | 		args: ['apps/desktop', '--no-sandbox', `--user-data-dir=${profileDir}`],
      58 | 		env: {
        at launchV8Electron (/workspace/scratch/65c1eaa77d32/novelive-v8-13/tests/e2e-v8/support/shoot.ts:55:14)
        at /workspace/scratch/65c1eaa77d32/novelive-v8-13/tests/e2e-v8/shell.spec.ts:164:25

    Error Context: ../../../../tmp/v8-playwright/results-3009-1797280089442/shell-真实工程：创建系列及多卷，打开会话宿主，Esc-按层返回/error-context.md

  4 failed
    tests/e2e-v8/kit.spec.ts:90:1 › kit controls: every primitive is interactive ───────────────────
    tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（no-preference） ───────────────────────────────
    tests/e2e-v8/shell.spec.ts:13:2 › 真实入口：两步欢迎、书库和通知（reduce） ──────────────────────────────────────
    tests/e2e-v8/shell.spec.ts:161:1 › 真实工程：创建系列及多卷，打开会话宿主，Esc 按层返回 ────────────────────────────────
  15 did not run
```

## 原生 Electron：默认配置

```sh
NL_REPLAY=strict xvfb-run -a pnpm exec playwright test
```

退出码：`1`。

```text
      - [pid=3178][err] [3178:1215/052812.542490:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)
      - [pid=3328][err] [3328:1215/052813.983234:FATAL:chrome/browser/process_singleton_posix.cc:319] Check failed: . socket() failed: Operation not permitted (1)

# 末尾输出
      55 | 			)
        at ChildProcess.<anonymous> (/workspace/scratch/65c1eaa77d32/novelive-v8-13/tests/e2e/support/display.ts:52:5)

    Error Context: test-results/m4-window-state-M4-maximized-state-persists-across-launches-x11-wm/error-context.md

  11 failed
    [default] › tests/e2e/m0-lifecycle.spec.ts:12:1 › M0 creator lifecycle and protocol recovers an interrupted generation and confines cache images 
    [default] › tests/e2e/m0-lifecycle.spec.ts:116:1 › M0 creator lifecycle and protocol stops after three failed handshakes until manually restarted 
    [default] › tests/e2e/m0-lifecycle.spec.ts:180:1 › M0 hang detection surfaces the slow notice when the creator is stopped and recovers after restart 
    [default] › tests/e2e/m0-lifecycle.spec.ts:249:1 › M0 hang detection restart action in the slow notice restarts a wedged creator 
    [default] › tests/e2e/m0-shell.spec.ts:38:1 › M0 desktop shell renders the empty library and connects to a real creator 
    [default] › tests/e2e/m0-shell.spec.ts:76:1 › M0 desktop shell does not register debug commands without NL_E2E 
    [default] › tests/e2e/m1b-production-contract.spec.ts:15:1 › M1b fixed scene renders two host resources from the built Electron renderer 
    [default] › tests/e2e/m5-share-ui.spec.ts:12:1 › M5 share surfaces confirm overwrite after adding the package extension 
    [x11-wm] › tests/e2e/m4-single-instance.spec.ts:19:1 › M4 same-profile second instance exits and focuses the hidden original; distinct profiles remain independent 
    [x11-wm] › tests/e2e/m4-window-state.spec.ts:14:1 › M4 window bounds persist across launches and validate against the display 
    [x11-wm] › tests/e2e/m4-window-state.spec.ts:104:1 › M4 maximized state persists across launches 
  1 passed (9.7s)
```

## 58 合入后预检（仅临时索引）

58 提交：`d654f7b45574293bb32f3ca64f076ed9fdea28bc`。直接 `git apply --check --cached` 退出 1；三方 `git apply --3way --cached` 退出 0。未修改任何实际分支，也未在合并状态运行全仓或桌面端套件。


在同一临时合入状态另外跑了定向回放（不代表已合并）：

```sh
NL_REPLAY=strict pnpm exec vitest run tests/unit/v8/k1-decisions.test.ts tests/unit/v8/k1-outline.test.ts tests/unit/v8/k5-queue.test.ts tests/unit/v8/k2-sessions.test.ts tests/unit/v8/k3-source.test.ts tests/unit/agent-crew-domain.test.ts tests/unit/v8/assembly.test.ts
```

退出码：`0`。

```text

 RUN  v5.1.1 /workspace/scratch/65c1eaa77d32/novelive-13-rehearsal


 Test Files  7 passed (7)
      Tests  84 passed (84)
   Start at  05:26:04
   Duration  10.71s (tests 62%, import 28%, transform 11%)

```

## 首轮全量的失败与修正

首轮 1676/1678，失败的是新核心表与新事件没有列入旧枚举断言。已把预期改为 23 张核心表，并断言新增四表及三个事件；保留旧条目断言，同时移掉一处重复取消检查。

第二轮全仓 1678/1678，但合入 58 的定向回放暴露真实异步竞态：运行时关闭后仍晚写一个 82 B WebP，清理报 ENOTEMPTY；在临时树再次复现。最终关闭和释放会等在途缓存复制收尾，新增真实缓存字节及关闭后无事件断言，未增加重试或不看错误。最后增加真实 EPUB 和资料员工具的留图／淘汰录放：原版会把淘汰图重新列为保留，丢类别和说明；修正后保留工具结论，用户明确反选仍优先。上方为同一最终补丁的全部复跑。
