# Contributing to dsh-mcu-studio

欢迎提交 issue 和 pull request。这个项目直接操作硬件，提交改动时请把可复现性和安全边界放在首位。

## 开发环境

- Node.js 20+
- DeepSeek Harness `0.3.0-rc.5`（与 `package.json` 的 `engines.dsh` 保持一致）
- OpenOCD `0.11+`（主要验证环境是 xPack OpenOCD `0.12.0`）
- 可选：标准 CMSIS-DAP / DAPLink 探针和一块允许擦写的测试板

## 本地检查

```bash
npm install
npm test
npm run build:client
npm pack --dry-run
```

- `npm test` 完全使用假 OpenOCD 适配器与本地 HTTP 夹具，不需要连接硬件或启动 `openocd.exe`，请不要在自动测试里接入真机。
- 改了 `client/src/**` 后必须运行 `npm run build:client`，并把更新后的 `dist/client.js` 一起提交。
- `dist/client.js` 是生成物，不要直接手工编辑；修改应落在 `client/src/**` 与 `client/build.mjs`。
- 改了 Host 运行时文件、`package.json`、bundle patch、locale 或 icon 时，请同时更新受影响文档与测试。

## 改动约定

- **安全默认**：不要把识别/排序/校验阶段变成写操作。目标探测和速度协商应只读；烧录/擦除/内存写必须继续走一次性计划与用户确认。
- **不要绑定单支探针**：通用 CMSIS-DAP/DAPLink 路径不应按厂商 VID/PID、序列号或某一固件的最高时钟做硬编码。探针差异放到可配置项或自动回退逻辑里。
- **自动速度**：改动 `autoSpeedCandidates` 或上限时，保留“从上限逐级回退 + 回读校验 + 失败不会导致假成功”的性质，并补相应假适配器测试。
- **烧录成功条件**：只有同时看到 OpenOCD 的 `Programming Finished` 与 `Verified OK` 才能视为已校验成功；不要用命令返回码或单个标记替代。
- **日志和文档**：不要把真实设备序列号、个人信息、绝对路径或本机私有目录写进源码/文档。硬件验证记录请写清楚型号类别、固件/工具版本、测试范围和没测到的部分。
- **依赖**：运行时只使用 Node 内置模块；`esbuild` 是开发依赖。新增运行时依赖/原生模块前请先开 issue 讨论，以免破坏 DSH 本地安装和跨平台使用。

## 提交 pull request

1. 从 `main` 建一个主题分支。
2. 保持改动聚焦；UI 改动附上真实 DSH 窗口的浅/深色或窄宽截图（如条件允许）。
3. 写明测试命令与结果；涉及硬件的改动标明是否真机验证、探针/板卡/OpenOCD 版本、以及执行过的破坏性操作。
4. 不要把未验证的硬件结论写成已验证；无法复现时明确说明限制。

## 硬件测试安全

- 只在你确认允许擦写的测试板上做烧录、擦除、Option Bytes（本插件不支持）或外部内存测试。
- 不要把生产设备、含唯一校准数据或不可恢复固件的板卡当作测试板。
- 高速时钟测试可能在部分旧探针固件上导致掉线；需要长时间/大规模压力测试时请先备份目标 Flash，并做好重新插拔探针的准备。
- 不要为了测试去修改用户其他插件、个人配置或系统调试器。

## 报告问题

提交 issue 时请包含：DSH 版本、OpenOCD 版本、探针类型、目标 MCU、操作步骤、期望结果/实际结果，以及可公开的日志片段。请先移除序列号、路径中的用户名、固件二进制和任何敏感信息。
