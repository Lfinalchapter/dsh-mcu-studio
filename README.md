# dsh-mcu-studio

面向 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 的本地 DAPLink / CMSIS-DAP 烧录与调试工作台。它把 OpenOCD 的连接、烧录校验、擦除、内存读写和 Cortex-M 内核控制放进 DSH 会话里的「烧录调试」视图，重点是可观察、可确认、可核对。

- **默认自动识别 STM32 目标**：不需要先知道该选哪个 OpenOCD target 脚本。
- **默认自动协商适配器速度**：从可配置上限向下逐级尝试，适配不同型号和规格的 DAPLink。
- **不绑定特定探针**：使用 OpenOCD 通用 `interface/cmsis-dap.cfg`，不依赖特定厂商 VID/PID 或专有 CLI。
- **危险操作两段式确认**：烧录、扇区擦除、全片擦除和原始内存写入先出计划，再执行；校验凭据来自 OpenOCD 的 `Programming Finished` + `Verified OK`。
- **本机优先**：固件、内存缓冲、日志只在本机插件进程与临时目录中流转，不上传外部网络。

## 功能

| 模块 | 能力 |
| --- | --- |
| 连接 | 自动选择或按序列号指定 CMSIS-DAP 探针；SWD / JTAG；手动填 100–`maxAdapterSpeedKHz` kHz 或留空自动 |
| 目标识别 | SWD 下先读取 ARM CPUID 与 STM32 DBGMCU IDCODE，再按 DEV_ID 自动匹配唯一的 OpenOCD 家族脚本；支持手动选择其他 target |
| 烧录 | `.elf` / `.hex` / `.bin` 解析与地址段预览；`.bin` 必填基地址；按需扇区擦除或先全片擦除；写入后回读校验；成功后可复位运行、复位暂停或不复位 |
| 擦除 | Flash 扇区图多选擦除；按存储体或所有 Flash 存储体全片擦除；执行前展示目标、范围与影响 |
| 内存 | 按地址/长度读取，分页十六进制 + ASCII 显示，下载读取结果为 BIN；暂停状态下按 8/16/32 位小端或原始字节写入并立即回读比对；禁止把原始写入定向到 Flash |
| 内核 | 暂停、继续、单指令步进、复位并运行、复位并暂停、刷新；显示目标实际报告的核心寄存器（只读） |
| 可观察性 | 实时显示连接/内核状态、活动操作阶段与耗时、取消、最近结果、增量日志和原始 OpenOCD 输出 |

## 环境要求

- DeepSeek Harness `0.3.0-rc.5`（`engines.dsh: ^0.3.0-rc.5`）。
- Node.js 20+（仅在开发/构建时需要；DSH 运行时使用自己的 Node 环境）。
- 本机安装 OpenOCD `0.11+`，含 `scripts/interface/cmsis-dap.cfg` 与 `scripts/target/*.cfg`。在 xPack OpenOCD `0.12.0` 上做过主要验证；把 `openocd` 加入 `PATH`，或在插件配置中设置 `openocdPath`。
- 标准 CMSIS-DAP / DAPLink 探针与目标板。Windows 上使用系统 HID/通用驱动；某些 CMSIS-DAP v2 探针可能需要系统已安装合适的 WinUSB/libusb 驱动。
- 首版目标识别针对 STM32；其他 ARM MCU 手动选择对应 OpenOCD target 即可连接、看寄存器/内存，具备 Flash bank 后也可通过 OpenOCD 烧录。

首次环境探测会枚举 Windows USB 设备，可能耗时数秒；部分厂商自定义 VID/PID 的设备不一定出现在枚举列表里，此时仍可让 OpenOCD 自动选择探针，或手动输入 USB 序列号。枚举只用于展示，**不会限制支持的 DAPLink 型号**。

## 安装

包内已包含预构建的 `dist/client.js`，安装插件不需要构建前端。

### 从源码目录安装（当前方式）

1. 获取本仓库并进入目录：

   ```bash
   git clone https://github.com/Lfinalchapter/dsh-mcu-studio.git
   cd dsh-mcu-studio
   ```

2. 在 DeepSeek Harness 的插件管理界面使用本地目录安装入口，选择本目录。`package.json` 已声明 `dsh.bundle.patch` 与 `dsh.client`，包名为 `dsh-mcu-studio`。
3. 在任意会话顶部的视图切换里打开「烧录调试」。

如果只使用发布包/已克隆仓库，不必先执行 `npm install`。需要重新构建前端时：

```bash
npm install
npm test
npm run build:client
```

`npm install` 只安装开发期打包工具 `esbuild`；插件运行时没有额外 npm 依赖，也没有安装脚本。

### npm 发布后

项目当前没有自动发布到 npm。仓库维护者确认发布后，用户可以通过 DSH 的插件安装入口按包名 `dsh-mcu-studio` 安装。

## 快速开始

1. 打开「烧录调试」。首次探测完成后，保持默认：
   - 探针：`自动选择（由 OpenOCD 选择第一个可用探针）`
   - 目标：`自动识别（推荐）`
   - 传输：`SWD`
   - 适配器速度：留空（`自动`）
2. 点击「连接目标」。连接前会执行一次只读的目标探测，成功后顶部显示实际目标、内核状态与自动选择的速度。
3. 在「烧录」页拖入或选择 `.elf` / `.hex` / `.bin`，核对地址段、SHA-256 与 Flash 覆盖，点击「烧录并校验」。
4. 在确认框中检查目标、探针、固件摘要、加载地址范围、擦除方式与复位方式，确认后才写入硬件。
5. 在「内存」「内核」「日志」页读取内存、单步/复位、查看原始 OpenOCD 输出。

断开连接时默认先恢复目标运行再释放探针；可取消勾选「手动断开时恢复目标运行」。空闲释放（默认 300 秒）总会恢复目标运行后释放，避免探针长期被占用。

## 自动识别与速度策略

### 目标识别

- 在 **SWD** 下，先加载不含 Flash 驱动、不会擦写或复位目标的通用 Cortex-M 探针配置，以 1000 kHz 读取：
  - CPUID（`0xE000ED00`）
  - STM32 DBGMCU IDCODE（`0xE0042000`）
  - 16 KiB Flash 只读指纹（`0x08000000`，仅当读到了 STM32 IDCODE）
- CPUID 必须是 ARM Cortex-M 实现；随后按 `IDCODE.DEV_ID` 查内置事实表（STM32 系列）映射到唯一 OpenOCD 脚本。
- 当前可自动选择的系列：`C0 F0 F1 F2 F3 F4 F7 G0 G4 L4 L5 U0 U3 U5 WB WBA WL`。自动脚本必须在已安装的 OpenOCD `target` 目录中存在。
- L0/L1/H7 有多个双存储体/内核变体脚本，未自动猜测；非 STM32、JTAG、OpenOCD 0.12 未提供脚本的系列同样保留手动选择。
- 识别失败会说明读到的 CPUID/IDCODE 或原因，不会回退到随机脚本。

### 适配器速度

- 默认上限 `maxAdapterSpeedKHz = 50000`（50 MHz），可配置 `100`–`100000`；手动速度上限与界面输入上限随配置变化。
- 自动模式从当前上限开始，按密集阶梯逐级向下尝试（默认 `50 → 40 → 30 → 25 → 20 → 16 → 12 → 10 → 8 → 6 → 5 → 4 → 3 → 2 → 1.5 → 1 → 0.5 → 0.25 → 0.1 MHz`），每个候选的实际打开方式与手动指定完全一致。
- 每个候选必须连接成功，并满足只读完整性校验：CPUID 与 DBGMCU IDCODE 重复读取、16 KiB Flash 指纹重复读取，均与 1000 kHz 探测基准完全一致；连接失败、超时或回读不一致时回退到下一档。
- 这使高速 CMSIS-DAP v2 探针可以直接用到更高时钟，而旧款/低速探针自动降档，无需改代码。
- 手动填入 100–上限 kHz 时只使用该速度；目标脚本加载后再次应用，避免脚本默认值覆盖用户选择。

> 速度与限制：OpenOCD 会接受并报告请求的适配器速度，但探针固件可能把请求钳到自身实际上限，USB 全速/HID 探针的实际吞吐也可能先受总线限制。自动校验是短样本只读完整性检查，不等于对所有探针/线材的长时间误码率或高速烧录稳定性保证。信号较差时请手动降速。

## 安全模型

- **无自动写操作探测**：目标识别与速度协商只读取 CPUID / IDCODE / Flash 指纹，不执行 Flash 编程、擦除或内存写。
- **计划—确认—执行**：烧录、扇区擦除、全片擦除、原始内存写入要先通过 `POST /plans` 生成一次性计划；计划绑定连接代次、目标、固件 SHA-256、地址范围等。用户在界面确认后才 `POST /plans/execute`，过期、已用或目标已变化的计划会被拒绝。
- **证据而非仅返回码**：烧录成功要求 OpenOCD 输出 `Programming Finished` 与 `Verified OK`，且 `lastResult.details.verified === true` 才显示「已校验」。缺少凭据按失败处理。
- **失败不装成功**：烧录/擦除/写内存失败、取消或超时后，插件终止 OpenOCD，连接标记为错误，目标标记为「状态未知」，要求重新连接并重新核对/烧录。
- **单实例串行**：连点、并发操作、旧计划与过时状态会被拒绝；一个插件 Host 服务只持有一个 OpenOCD 连接。
- **不执行任意 Tcl**：目标脚本只从 OpenOCD `scripts/target` 已有文件白名单选择；探针序列号和内部参数经校验后作为参数数组传给 OpenOCD，不经 shell。OpenOCD 的 Tcl RPC 只绑定 `127.0.0.1` 临时端口。
- **原始写入范围限制**：落入已识别 Flash 存储体的原始内存写入被服务端拒绝，避免绕过 Flash 编程/校验流程；写入后立即回读比对。
- **清理**：插件卸载、显式断开、空闲到期、取消/超时会终止自己启动的 OpenOCD 并回收临时目录。它不能强制清理其他调试器/插件占用的探针；占用会作为连接失败返回。

运行界面只使用 DSH 主题令牌，不加载外部 CDN、字体或网络资源。固件不会上传到外部服务或发送给模型。

## 配置

在 `cordis.patch.yml` 的 `dsh-mcu-studio` 行配置：

| 键 | 默认值 | 说明 |
| --- | --- | --- |
| `openocdPath` | `''` | 显式指定 OpenOCD 可执行文件；留空依次检查 `OPENOCD_PATH` 和 `PATH` |
| `adapterSpeedKHz` | `0` | `0` = 自动从 `maxAdapterSpeedKHz` 向下协商；非零 = 未显式传速度的 API 调用的手动默认值；界面留空始终自动 |
| `maxAdapterSpeedKHz` | `50000` | 自动与手动速度上限（kHz），可配置 `100`–`100000` |
| `idleReleaseSeconds` | `300` | 没有工作台轮询时多久释放探针；`0` 不自动释放 |
| `operationTimeoutSeconds` | `600` | 单次烧录/擦除/内存写入上限；超时终止 OpenOCD |
| `startupTimeoutMs` | `20000` | 连接/OpenOCD 初始化等待上限 |
| `imageTtlSeconds` | `600` | 浏览器上传固件的 Host 暂存时长 |
| `planTtlSeconds` | `120` | 操作计划有效期 |

## 验证状态

- 自动测试：`npm test`，覆盖固件解析与校验、Tcl 输出解析、参数注入拒绝、计划失效/过期/并发、内存写回读、烧录证据、取消/失败/进程丢失清理、HTTP 路由、自动目标映射、可配置速度上限、逐级回退与回读不一致拒绝等。
- 真机非破坏性验证：在 DAPLink + STM32F10x（256 KiB Flash）上验证了自动目标识别（`Cortex-M3` / DEV_ID `0x418` → `stm32f1x.cfg`）、自动速度默认 50 MHz 候选的连接与 16 KiB Flash 指纹重复回读、Flash 银行/128 个扇区、23 个核心寄存器、内存读取、单指令步进、断开恢复运行和进程清理。
- 真机构建/UI 验证：在 DSH Desktop 中安装为本地 bundle 后，实际验证了「烧录调试」视图、自动目标+自动速度连接、内存读取、核心寄存器与单步、日志与断开提示；界面依照 DSH 主题令牌构建，曾在深色主题下目检。
- **未作为真机已通过项**：破坏性烧录、扇区擦除、全片擦除、RAM/外设写入未在验证用原固件板上执行；这些路径由假适配器集成测试与真实 OpenOCD 命令/输出语义核对覆盖。某些旧款 DAPLink 固件在长时间高时钟大块传输压力下表现不稳定，因此自动速度只承诺上述短样本完整性校验与回退，不保证所有探针在所有线材下的持续极限速度。

## 仓库结构

```text
lib/                 Host 服务与 OpenOCD/固件/映射实现
  index.js           DSH Host 入口与路由注册
  service.js         状态机、计划/确认、操作与清理
  openocd.js         子进程、回环 Tcl RPC、自动目标探测
  stm32-device-map.js DEV_ID → 系列 → OpenOCD target 的静态事实映射
  environment.js     工具、脚本与探针发现
  image.js           ELF / Intel HEX / BIN 解析校验
  tcl-list.js        Tcl 列表/寄存器/扇区输出解析
client/              前端源码（React + esbuild 构建到 dist/client.js）
dist/client.js       预构建的 DSH Client 模块
locale/              中英文插件元数据
docs/                API 契约、插件详情与流程示意图
test/                Node 原生测试（假 OpenOCD 适配器、无真机依赖）
```

## 开发与测试

```bash
npm install          # 只装 esbuild 作为开发依赖
npm test             # 40 项测试，不需要真机/OpenOCD
npm run build:client # 重建 dist/client.js（改了 client/ 后必须运行）
npm pack --dry-run   # 检查发布包文件
```

- 运行时 Host 仅用 Node 内置模块；Client 从 DSH 的 React 模块表获取 React，打包时保持 external。
- 不要手工编辑 `dist/client.js`；修改 `client/src/**` 后运行 `npm run build:client` 并将构建产物一起提交。
- 真机测试前确认目标板可被擦写；不要把原业务固件/生产板当作破坏性测试板。硬件相关 PR 请说明探针/DAPLink 型号、OpenOCD 版本、目标芯片与复现步骤。

贡献指南见 [CONTRIBUTING.md](CONTRIBUTING.md)，接口契约见 [docs/API-CONTRACT.md](docs/API-CONTRACT.md)，功能细节和限制见 [docs/DETAIL.md](docs/DETAIL.md)。

## License

[MIT](LICENSE) © dsh-mcu-studio contributors
