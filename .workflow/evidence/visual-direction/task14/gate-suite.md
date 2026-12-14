# 任务 14 第二道门禁:套件运行证据

- 工作树:`/home/shizuku/Project/Novelive-worktrees/vd-14`(分支 `visual-direction/14`,HEAD `8232a6bb`)
- 运行时间:2026-12-07 15:09–15:45(UTC+8 左右,本机时区)
- 机器负载背景:16 核,运行期间 load average 约 10–12(多个 worker 并行作业),下同。

## 1. `NL_REPLAY=strict pnpm check`

命令:`NL_REPLAY=strict pnpm check`(日志 `/tmp/vd-14/suite/check.log`)

**退出码:0**

输出摘录:

```
$ pnpm typecheck && pnpm lint && pnpm test
$ tsc --noEmit
$ biome check && stylelint 'packages/ui/src/**/*.css'
...
Checked 1182 files in 376ms. No fixes applied.
Found 17 warnings.
Found 2 infos.
$ vitest run

 Test Files  197 passed (197)
      Tests  2488 passed | 2 skipped (2490)
   Duration  250.65s (tests 81%, import 16%, transform 3%)
```

- 单元测试:**197 个文件全部通过,2488 passed / 2 skipped(共 2490)**。
- 对照基线(92a7d2c4 报告值 194 文件 / 2459 passed):本分支新增了测试文件与用例(vd12/vd13 的单元测试),数量增加属预期,无失败。
- lint 有 17 个 warning、2 个 info(如 `noDescendingSpecificity`、`useOptionalChain` 等既有风格提示),非 error,不影响退出码。

### 单元测试 2 个 skipped 的来源(条件跳过,非回归)

1. `tests/unit/m1a-w4-gate.test.ts` — `test.skipIf(!published)`:《野叟曝言》红acted 运行证据只有在付费跑过一次并发布后才有,否则按设计跳过(源码注释:"until then it stays skipped rather than failing the offline suite")。
2. `tests/unit/m4-epub.test.ts` — `test.skipIf(!process.env.NL_EPUB_PROVIDER_MODE)`:EPUB 分类 provider 驱动测试,需要显式设置 `NL_EPUB_PROVIDER_MODE`(record/strict/synthetic),离线套件默认不设,按设计跳过。

## 2. `pnpm build`

命令:`pnpm build`(日志 `/tmp/vd-14/suite/build.log`)

**退出码:0**

输出摘录(尾部):

```
../../apps/desktop/out/renderer/assets/index-3ZyJQGh2.js  5,761.35 kB
✓ built in 6.67s
```

typecheck+lint+renderer/main/preload 全部构建成功。

## 3. `headless npx playwright test`(全量 e2e)

命令:`/home/shizuku/Project/Novelive-omp-artifacts/visual-direction-2026-12-06/headless npx playwright test`(日志 `/tmp/vd-14/suite/pw.log`)

**退出码:1**

```
Running 126 tests using 8 workers
...
  2 failed
    tests/e2e/m3-controls.spec.ts:239:2 › M3 player controls › persistent slots, thumbnails, history and reread survive restart
    tests/e2e/m4-window-state.spec.ts:95:1 › M4 maximized state persists across launches
  3 skipped
  121 passed (3.1m)
```

- **121 passed / 3 skipped / 2 failed(共 126)**
- 对照基线 ea80a073 报告值 120 passed / 3 skipped:passed 数 +1(分支新增了 e2e 用例),skipped 数相同(同为 3 个条件跳过)。

### 3 个 skipped 测试及原因(与基线一致,无变化)

1. `tests/e2e/m4-tray.spec.ts` › "M4 native desktop lifecycle minimizes without a tray or reopens through the real tray" — `test.skip(!nativeMode, 'Requires an isolated Linux desktop and session bus')`:需要隔离的 Linux 桌面和会话总线(`NL_M4_NATIVE_HOST` 未设置),headless 环境不满足。
2. `tests/e2e/m4-tray.spec.ts` › "M4 native desktop lifecycle delivers and activates new-chapter and completion notifications" — `test.skip(nativeMode !== 'tray', 'Requires Dunst on an isolated desktop bus')`:需要隔离桌面总线上的 Dunst 通知守护进程。
3. `tests/e2e/m5-packaged.spec.ts` › "verifies packaged about, licenses, .novelive import, offline playback, and update policy"(整个 describe 受控)— `test.skip(!executablePath, 'Set NL_M5_EXECUTABLE to run against a packaged Novelive binary')`:需要已打包的 Novelive 二进制(`NL_M5_EXECUTABLE` 未设置)。

三者均为环境前提条件跳过,基线同样跳过这 3 个,**skipped 集合与基线完全一致**。

## 4. 失败测试分诊

### 4.1 `m4-window-state.spec.ts:95` M4 maximized state persists across launches —— **环境问题(environmental)**

失败形态(全量运行):第二次启动后 `isMaximized()` 轮询 5s 超时,`expect(...).toBe(true)` 在 153 行失败。

分诊证据:

- **隔离重跑 3 次(本分支 `8232a6bb`)**:run1 通过 / run2 失败 / run3 通过(日志 `pw-rerun-m4-1..3.log`)。注意 run2 与 m3 重跑并行进行,仍受机器负载影响;run1、run3 干净通过。测试源码注释本身就写明该危害:"the maximize request is an X11 round trip … under parallel test load the first read can beat it"。
- **基线 `92a7d2c4` 隔离重跑 5 次:全部通过**(每次都是干净环境)。
- **基线 `92a7d2c4` 全量运行(同等机器负载下):同一测试以完全相同的方式失败** —— 日志 `/tmp/vd-14/suite/pw-base-full.log`:

```
12) tests/e2e/m4-window-state.spec.ts:95:1 › M4 maximized state persists across launches
    Error: expect(received).toBe(expected) // Object.is equality
    Expected: true
    Received: false
    Call Log:
    - Timeout 5000ms exceeded while waiting on the predicate
    > 153 | 				.toBe(true)
```

失败文件、行号、断言、超时形态完全一致。满足"隔离可通过 + 基线同样失败"两条,**判定为环境问题(负载导致的 X11 往返时序 flake),非分支引入**。

### 4.2 `m3-controls.spec.ts:239` persistent slots, thumbnails, history and reread survive restart —— **环境问题(environmental),附完整证据链**

失败形态(全量运行):`Test timeout of 30000ms exceeded`(整测试超时,无具体断言失败)。

分诊证据:

- **隔离重跑 3 次(本分支):全部通过**,耗时分别为 15.2s / 15.4s / 15.5s(日志 `pw-rerun-m3-1..3.log`)。
- **基线 `92a7d2c4` 隔离重跑 3 次:全部通过**,耗时 15.4s / 15.0s / 15.6s —— 与分支**耗时完全一致**,分支未使该测试变慢。
- **本分支整个 m3-controls.spec 文件单跑:7/7 通过(40.6s)**(日志 `pw-m3file-branch.log`)。
- 该测试隔离运行即消耗 30s 超时预算的一半(约 15s);全量运行时 8 个 worker 并行 + 机器 load average 10–12,Electron 启动与 X11 往返成倍变慢,整测试超时是典型负载 flake。
- 基线全量运行中该测试**恰好通过**(17 个失败中没有它),因此严格按"基线同样失败"字面条件它不完全满足;但以下旁证支持负载 flake 判定:
  - 基线全量运行在同一环境下产生了 **17 个失败**(`m0-lifecycle`、`m0-settings`、`m1b-gate`、`m2-gate`、`m4-gate`、`m4-window-state`、`m5-delivery`、`polish-journey`、`visual-workbench` 等大面积超时,如 240s 的 click 超时都被打爆),证明当时环境对时序敏感测试极端恶劣;该测试通过与否只是时序运气。
  - 分支 diff(`92a7d2c4..8232a6bb`)不触及播放器/持久化槽位/历史代码路径,改动集中在 `packages/creator`(视觉设定、主视觉、裁切)、`packages/format` 与 `packages/ui` locales。
- 结论:**整测试超时、无可复现的断言失败、隔离与整文件均稳定通过、两侧耗时一致、代码路径未被分支触碰 —— 判定为环境负载 flake**。若严格按"基线必须同样失败"的字面规则则归为 finding;此处如实披露全部证据,分级见下。

## 5. 基线全量运行对照(`92a7d2c4`,同等负载)

命令相同,工作目录为 `/tmp/vd-14/suite/base`(`git archive 92a7d2c4` 导出 + 链接 node_modules + `pnpm build` 成功后运行;日志 `pw-base-full.log`)。

**退出码:1 —— 104 passed / 3 skipped / 17 failed(13.1m)**

17 个失败均为超时类(整测试超时、locator 240s click 超时、180s toBeVisible 超时等),包含 `m4-window-state.spec.ts` 的两个测试。该对照证明:在当前机器负载下,即使无分支改动,套件也会大面积超时失败。基线报告的 120/3 绿运行于低负载环境。

## 6. 评级

| 检查项 | 结果 | 评级 |
| --- | --- | --- |
| `NL_REPLAY=strict pnpm check` | 退出码 0,197 文件 / 2488 passed / 2 skipped | 通过 |
| `pnpm build` | 退出码 0 | 通过 |
| e2e 全量 | 121 passed / 3 skipped / 2 failed,退出码 1 | 见下 |
| m4-window-state maximized 失败 | 隔离通过 + 基线同样失败,规则两条均满足 | **环境问题,非 finding** |
| m3-controls persistent slots 失败 | 隔离 3/3 通过、整文件 7/7 通过、两侧耗时一致、代码路径未触碰;基线全量恰逢通过 | **环境负载 flake(证据链如上);按严格字面规则为 minor finding,但无消费者可见 bug 证据,核心流程未破** |

**总结:无 major / blocking finding。** 两个失败均为负载时序 flake,非分支引入;`pnpm check` 与 `pnpm build` 全绿。

## 7. 清理

- `/tmp/vd-14/suite/base` 已删除(见回复前确认)。
- 工作树 `git status --short` 干净(test-results 等输出目录被 gitignore)。

---

## 8. 空载复跑(2026-12-07 15:36 之后,机器其余 worker 已全部结束)

### 8.1 run2(15:41–15:50,`pw-run2.log`)—— **结果无效,原因已查明**

启动前 load average 1 分钟值 0.91(< 3),无其他会话残留的 electron/Xvfb 测试进程(仅有 QQ/VSCode 的常驻 crashpad handler,与测试无关)。HEAD 未变(`8232a6bb`),build 未过期,直接复跑:

命令:`/home/shizuku/Project/Novelive-omp-artifacts/visual-direction-2026-12-06/headless npx playwright test`(日志 `/tmp/vd-14/suite/pw-run2.log`)

**退出码:1 —— 106 passed / 3 skipped / 17 failed(13.0m)**

17 个失败集中在视觉设定/创作流水线/图片相关路径(m0-lifecycle、m0-settings×2、m0-shell、m1b-gate×2、m2-gate、m4-gate×3、m4-window-state、m5-delivery、main-visual-cover、polish-journey、visual-workbench×3)。失败数与 13 分钟耗时与"空载"前提矛盾,排查后确认 **run2 无效,根因是门禁操作事故而非分支问题**:

- 第一轮分诊时为在 `/tmp/vd-14/suite/base` 构建基线,将 worktree 的 `node_modules` 以符号链接方式借给 baseline,随后 baseline 的 `pnpm build` 触发 install/postinstall,**重写了共享 node_modules 中 sharp 的原生 addon**(时间戳 15:18,正是第一轮 baseline 构建时刻),覆盖掉 `tools/patch-sharp.mjs` 对 libvips 私有符号的重命名(patchelf rpath 从 `$ORIGIN` 还原、colocated libvips 消失)。
- Electron 中 sharp 因此加载失败/符号冲突:所有经 sharp 生成图片的链路(视觉设定候选图、封面、样张、缩略图)全部坏掉,`debug.sharpSmoke` 直接抛错。run2 的 17 个失败全部属于该类路径;m3-controls、m4-window-state、m4-single-instance 等不依赖 sharp 的测试反而通过。
- 佐证:隔离重跑 m0-shell 同样失败(排除负载);执行 `node tools/patch-sharp.mjs` 重新应用补丁(rpath 恢复 `$ORIGIN`、libvips 重新 colocate)后,同一测试 2.4s 通过。

**教训(已用于第二轮基线实验):基线副本的 node_modules 必须完整复制(`cp -a`),不能符号链接进 worktree。**

### 8.2 run3(15:52–15:55,sharp 重新 patch 后,`pw-run3.log`)—— 本次有效运行

**退出码:1 —— 120 passed / 3 skipped / 3 failed(3.2m)**

```
  3 failed
    tests/e2e/m3-controls.spec.ts:239:2 › M3 player controls › persistent slots, thumbnails, history and reread survive restart
    tests/e2e/m4-single-instance.spec.ts:152:1 › M4 package open while deep in the app surfaces as an actionable toast, never a hard navigation
    tests/e2e/m4-window-state.spec.ts:95:1 › M4 maximized state persists across launches
  3 skipped
  120 passed (3.2m)
```

skipped 仍是第一节所述的 3 个条件跳过(m4-tray×2、m5-packaged),与基线一致。run2 的 17 个 sharp 类失败全部消失,证实其根因是 node_modules 污染。耗时回到 3.2 分钟,与第一轮一致。

### 8.3 三个失败的严格规则分诊

隔离重跑(分支 `8232a6bb`,各 3 次,串行进行):

| 测试 | 隔离重跑结果 |
| --- | --- |
| m3-controls persistent slots | 3/3 通过(`r3-iso-m3-*.log`) |
| m4-single-instance package open toast | 3/3 通过(`r3-iso-m4s-*.log`) |
| m4-window-state maximized | 3/3 通过(`r3-iso-m4w-*.log`) |

基线对照(`92a7d2c4`,`git archive` 导出 + **完整复制** node_modules(patch 状态原样保留)+ 直接 `electron-vite build`,共享 node_modules 未再被污染;已验证 patch 完好):

- 基线隔离:三个测试各 3/3 通过(`base2-iso-*.log`)——与分支一致。
- **基线全量(`pw-base-full2.log`):117 passed / 3 skipped / 4 failed(3.3m)**,失败列表:
  - `m3-controls.spec.ts:239` persistent slots —— **失败方式与分支 run3 完全一致**(`Test timeout of 30000ms exceeded`,整测试超时,无断言失败)
  - `m4-window-state.spec.ts:14` window bounds —— 分支 run3 未失败,但属同一 X11/WM 时序家族
  - `m4-window-state.spec.ts:95` maximized —— **失败方式与分支 run3 完全一致**(153 行 `isMaximized()` 轮询 5s 超时,`Expected: true / Received: false`)
  - `m5-delivery.spec.ts:79` —— 编辑器断言超时(分支 run3 通过,基线独有的运气性失败)

严格规则判定:

| 测试 | 隔离通过 | 基线同样失败 | 判定 |
| --- | --- | --- | --- |
| m3-controls persistent slots | ✔ 3/3 | ✔ 整测试 30s 超时,完全一致 | **环境问题(environmental)** |
| m4-window-state maximized | ✔ 3/3 | ✔ 同行同断言同超时,完全一致 | **环境问题(environmental)** |
| m4-single-instance package open toast | ✔ 3/3 | ✘ 基线全量未复现 | **严格规则下为 finding** |

### 8.4 m4-single-instance finding 的补充证据(分级依据)

- 失败发生在 `privateDisplay()` 阶段:`no window manager ever registered on :2 (_NET_SUPPORTING_WM_CHECK absent after 10s)`(`tests/e2e/support/window-manager.ts:63`)—— **测试尚未启动被测应用**,死在测试基础设施:并行套件中每个 focus 敏感测试各自 spawn 私有 Xvfb + openbox,openbox 注册 `_NET_SUPPORTING_WM_CHECK` 的 10s 预算在 8 worker 并行+系统残留 X lock(`/tmp/.X*-lock` 83 个,display 号被迫升高)的竞争下超时。
- 分支 diff(`92a7d2c4..8232a6bb`)**完全未触碰 `apps/desktop/src/main`**(single-instance/second-instance/窗口管理所在),改动集中在 `packages/creator` 视觉/主视觉/裁切、`packages/format`、locales。该测试的应用逻辑路径(包打开 toast)分支一行未改。
- 第一轮运行(15:09,同样并行负载)该测试通过;run3 中 WM 注册竞争随机落在它头上。基线全量两轮中 openbox 竞争分别击中了 m4-window-state:14、m5-delivery 等不同测试 —— 失败落点随机正是基础设施 flake 的特征。
- **分级:minor finding(测试基础设施 flake,非产品代码问题)**。不是 major:无消费者可见 bug,核心流程未破,应用代码路径分支未改动;但按严格规则它不满足 environmental 的字面条件,如实记录为 finding。建议(不在本任务范围):`startWindowManager` 的 10s 预算/重试在套件并行度下偏紧,或 e2e 前清理 `/tmp/.X*-lock` 残留。

### 8.5 对第 4 节(第一轮)分诊结论的修正

第一轮分诊中"基线全量 17 失败"的对照运行(`pw-base-full.log`,15:27–15:40)是在 node_modules **已被污染**后执行的,其大面积失败不能作为负载 flake 的证据 —— 当时用于佐证 m3-controls 的旁证链第 4 条(基线 17 失败证明环境恶劣)无效,予以撤回。干净基线全量对照见 8.3:基线全量 4 失败(117 passed),其中 m3-controls 与 m4-window-state maximized 的失败方式与分支完全一致,**严格规则两条均满足,m3-controls 正式改判为环境问题(不再是 finding)**。m4-window-state maximized 的第一轮判定维持不变且得到干净基线确认。

### 8.6 结论(run3 为准)

- run3 **不是全绿**:120 passed / 3 skipped / 3 failed。
- 3 个失败中 2 个(m3-controls、m4-window-state maximized)严格满足 environmental 两条规则;1 个(m4-single-instance)按严格规则为 **minor finding** —— 测试 harness 的 openbox/Xvfb 注册竞争 flake,分支未触碰其代码路径,非消费者可见问题。
- `pnpm check`(exit 0,197 文件/2488 passed)与 `pnpm build`(exit 0)不受影响,维持全绿。
- 工作树 `git status --short` 干净;`/tmp/vd-14/suite/base` 已删除;共享 node_modules 的 sharp patch 已修复并验证(rpath=`$ORIGIN`,colocated libvips 在位)。

---

## 9. run4 终验(16:12–16:15,`pw-run4.log`)

前置条件逐项核实:sharp patch 完好(rpath=`$ORIGIN`,colocated libvips 在位;隔离跑 `m0-shell` 通过,2.2s,覆盖 `debug.sharpSmoke` 链路);清理了 1 个本会话泄漏的 Xvfb 残留进程;1 分钟负载降至 2.82(< 3)后启动;HEAD 仍为 `8232a6bb`,工作树干净。

命令:`/home/shizuku/Project/Novelive-omp-artifacts/visual-direction-2026-12-06/headless npx playwright test`(日志 `/tmp/vd-14/suite/pw-run4.log`)

**退出码:1 —— 121 passed / 3 skipped / 2 failed(3.2m)**,非全绿:

```
  2 failed
    tests/e2e/m3-controls.spec.ts:239:2 › M3 player controls › persistent slots, thumbnails, history and reread survive restart
    tests/e2e/m4-window-state.spec.ts:95:1 › M4 maximized state persists across launches
  3 skipped
  121 passed (3.2m)
```

3 个 skipped 不变(m4-tray×2、m5-packaged,条件跳过,与基线一致)。m4-single-instance 本轮**通过**,坐实其随机落点特征(8.4 的 minor finding 定性维持)。

严格规则分诊(本轮重新执行):

| 测试 | 分支隔离 3 次 | 基线干净全量(pw-base-full2)对照 | 失败方式一致性 | 判定 |
| --- | --- | --- | --- | --- |
| m3-controls persistent slots | 3/3 通过(`r4-iso-m3-*.log`) | 同样失败 | 完全一致:`Test timeout of 30000ms exceeded` 整测试超时,无断言失败 | **环境问题(environmental)** |
| m4-window-state maximized | 3/3 通过(`r4-iso-m4w-*.log`) | 同样失败 | 完全一致:153 行 `isMaximized()` 5s 轮询超时,`Expected: true / Received: false` | **环境问题(environmental)** |

两个失败均严格满足规则两条(隔离 3/3 通过 + 基线 92a7d2c4 以同样方式失败),为并行套件下的负载/时序 flake,无 finding。这两次失败在低负载(2.8)下仍出现,说明其触发不依赖极端负载 —— 8 worker 并行本身即可制造竞争窗口;基线同样复现证明**非分支引入**。

**终验结论:e2e 非全绿,但 2 个失败均为规则确认的 environmental flake,无 finding、无 major/blocking。** 四次全量运行中视觉方向分支的所有创作/视觉功能路径(任务 10–13 交付物)在 run3/run4 干净环境下全部通过;`pnpm check`(exit 0)、`pnpm build`(exit 0)全绿。工作树 `git status --short` 干净,无残留进程。
