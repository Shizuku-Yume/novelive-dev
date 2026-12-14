# 真实模型短篇实跑

到达阶段：尚未到达

最后动作：原文拖入后按默认位置创建工程

最近已持久化会话条目：没有可见记录

最后可见实时行：无

用户数据目录：/dev/shm/ac-14/real-1796984352714-103937/app/user-data（位于已验证 tmpfs/ramfs 内存文件系统的本次实跑目录内，收尾时已随整目录删除）

失败原因：创建工程出现提示：无法完成操作，请重试。详细信息创作端命令失败：ENOENT: no such file or directory, realpath '/dev/shm/ac-14/real-1796984352714-103937/app/home/Documents/Novelive'
发现 2 项可见文本泄漏。

## 步骤与截图

- 启动 Electron 0.2.0（本地构建）。默认工程目录尚未创建。
- 设置 OpenAI 兼容供应商与五个模型槽 · 到达 尚未到达 · 亮色截图 /home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/real/settings-light.png
  最近已持久化会话条目：没有可见会话
  最后实时会话行：无
- 原文拖入后按默认位置创建工程 · 到达 尚未到达 · 亮色截图 /home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/real/import-form-light.png
  最近已持久化会话条目：没有可见会话
  最后实时会话行：无
- 最后动作停在 原文拖入后按默认位置创建工程 · 截图 /home/shizuku/Project/Novelive/.workflow/evidence/agent-crew/task14/real/stopped-light.png

## 可见文本泄漏

- 原文拖入后按默认位置创建工程 · 英文段落 ENOENT: no such file or directory, realpath
- 原文拖入后按默认位置创建工程 · 内部错误码 ENOENT

## 渲染端控制台与页面错误

- 原文拖入后按默认位置创建工程 · 界面提示：无法完成操作，请重试。
  详细信息
  创作端命令失败：ENOENT: no such file or directory, realpath '/dev/shm/ac-14/real-1796984352714-103937/app/home/Documents/Novelive'

## 创作端日志摘要

应用未生成独立 creator.log。

Electron 进程输出末尾（含共享的子进程标准流，若有）：

(node:104175) Warning: The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set.
(Use `exe --trace-warnings ...` to show where the warning was created)
(node:104175) [SharpElectronLinux] Warning: Binaries provided by Electron for use on Linux may be incompatible with sharp - see https://sharp.pixelplumbing.com/install#electron-and-linux
Debugger ending on ws://127.0.0.1:43221/562804f2-4ea5-4f69-926b-0a59489e157a
For help, see: https://nodejs.org/learn/getting-started/debugging

## 停止探针

未启用。
