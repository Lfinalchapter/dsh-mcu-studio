# MCU Studio Host ↔ Client contract

All routes live under `/dsh-mcu-studio/api` on the existing DSH Web origin.
Use `fetch(url, { credentials: 'same-origin', headers: { 'content-type': 'application/json' } })`.
Successful responses are HTTP 200 with `{ ok: true, ... }`. Failures use the HTTP
status in the table below and `{ ok: false, error: { code, message, details? } }`.
Show `error.message` to the user and keep the raw message in logs; never render it as HTML.

| Method | Path | JSON body | Success data |
| --- | --- | --- | --- |
| GET | `/state?after=<seq>` | — | `{ state, events, lastSeq }` |
| POST | `/environment/refresh` | `{}` | `{ state }` (can take several seconds on Windows) |
| POST | `/connect` | `{ serial?: string\|null, targetConfig?: string\|'auto', transport?: 'swd'\|'jtag', speedKHz?: number\|'auto' }` | `{ state }` after OpenOCD has connected and halted the core. `targetConfig:'auto'`（省略时默认）先用通用 Cortex-M SWD（固定安全 1000 kHz）读取 CPUID/DBGMCU IDCODE 与 16 KiB Flash 指纹，再把匹配的脚本写入 `connection.targetConfig`；JTAG 或不支持的型号可显式传入手动脚本名。`speedKHz:'auto'`（或 `0`/`null`）从配置上限 `maxAdapterSpeedKHz`（默认 50000，可配到 100000）开始，按内置密集阶梯逐级回退，只有通过连接和 CPUID/IDCODE/16 KiB Flash 指纹重复回读一致性的最高候选生效；省略时使用插件 `adapterSpeedKHz` 配置（默认 0 = 自动），显式 100–`maxAdapterSpeedKHz` 则作为手动覆盖并在加载目标脚本后重新生效。该上限/档位不绑定特定 DAPLink 型号。 |
| POST | `/disconnect` | `{ resume?: boolean }` | `{ state }` (`resume` defaults to true) |
| POST | `/images` | `{ name, base64, baseAddress?: number\|string }` | `{ image }` |
| POST | `/images/inspect` | `{ id, baseAddress }` | `{ image }` (needed for `.bin`) |
| POST | `/images/remove` | `{ id }` | `{ removed, id }` |
| POST | `/plans` | plan request, see below | `{ plan }` |
| POST | `/plans/execute` | `{ planId }` | `{ accepted: true, opId }` immediately |
| POST | `/cancel` | `{ opId? }` | `{ accepted: true, opId }` immediately |
| POST | `/core` | `{ action: 'halt'\|'resume'\|'step'\|'reset-run'\|'reset-halt'\|'refresh' }` | `{ state }` |
| POST | `/memory/read` | `{ address: number\|string, length: number }` (1–65536) | `{ data: { address, length, base64 } }` |

## State

`GET state` returns the full snapshot plus only events newer than `after`. Call it
with `after=lastSeq`. Append returned events by `seq` to your local log list. Poll
about every 300 ms while an operation or connection attempt is active, otherwise
about every 1000 ms while mounted. An empty `after=0` first call returns all retained
events. Events include `{ seq, time, kind: 'log', level: 'info'|'warn'|'error', source: 'host'|'openocd'|'operation', text, opId? }`.
The ring is bounded to 2000 entries server-side.

```jsonc
{
  "revision": 123,
  "serverTime": 1798090000000,
  "environment": {
    "ready": true,
    "openocd": { "path": "…openocd.exe", "version": "0.12.0…", "scriptsDir": "…scripts", "source": "PATH" },
    "targets": [{ "id": "stm32f1x", "path": "target/stm32f1x.cfg", "group": "STM32" }],
    "probes": [{ "id": "DAP_0001", "serial": "DAP 0001", "label": "USB Composite Device", "vidPid": "VID_…", "status": "OK", "source": "windows-pnp" }],
    "problems": [{ "code": "…", "message": "…" }],
    "warnings": [{ "code": "…", "message": "…" }]
  },
  "connection": {
    "status": "disconnected|connecting|ready|disconnecting|error",
    "generation": 3,
    "probe": { "serial": null, "label": "自动选择" }, // or null
    "transport": "swd",
    "speedKHz": 1000, // auto 模式下为从 OpenOCD 日志读到的实际生效 kHz；无法确认时为 null
    "speedMode": "auto", // auto | manual
    "targetConfig": "stm32f1x", // or null
    "target": { "name": "stm32f1x.cpu", "state": "halted|running|unknown", "registers": [{ "name": "r0", "bits": 32, "hex": "0x00000000" }] }, // or null
    "flashBanks": [{
      "index": 0, "number": 0, "name": "stm32f1x.flash", "driver": "stm32f1x",
      "base": 134217728, "size": 262144, "busWidth": 0, "chipWidth": 0, "target": "stm32f1x.cpu",
      "sectors": [{ "index": 0, "start": 134217728, "size": 2048 }], "sectorsKnown": true
    }],
    "lastError": { "code": "…", "message": "…" }, // or null
    "connectedAt": 1798090000000 // or null
  },
  "activeOperation": { "id": "uuid", "kind": "program|erase-sectors|erase-chip|memory-write", "phase": "preparing|erase|program|verify|reset|write", "message": "…", "startedAt": 1798090000000, "cancellable": true, "progress": null },
  "lastResult": {
    "id": "uuid", "kind": "program", "ok": true, "summary": "烧录并校验成功：app.bin",
    "startedAt": 1798090000000, "finishedAt": 1798090001500, "durationMs": 1500,
    "details": { "verified": true, "image": { "name": "app.bin", "sha256": "…", "size": 1234, "format": "bin", "totalBytes": 1234 }, "segments": [{ "address": 134217728, "size": 1234 }], "eraseMode": "auto", "resetAfter": "run", "targetState": "running" }
  }, // or null; on failure it has { ok:false, error:{ code,message,details? } }
  "limits": { "maxImageBytes": 33554432, "maxReadBytes": 65536, "maxWriteBytes": 4096, "maxAdapterSpeedKHz": 50000, "idleReleaseSeconds": 300 },
  "events": { "firstSeq": 1, "lastSeq": 123 }
}
```

`connection.status` is the link state; while a plan operation runs it remains
`ready` and `activeOperation` is non-null. Disable all hardware-mutating controls
while `activeOperation` exists, but keep the Cancel button available when
`activeOperation.cancellable` is true. Uploading/removing a local image is still safe.
The server sends no WebSocket/SSE; polling is the contract.

## Images

`image` = `{ id, format: 'elf'|'hex'|'bin', name, size, sha256, totalBytes,
segments: [{ index, address, size, fileOffset, memSize?, flags?, kind? }],
metadata: { … }, requiresBaseAddress: boolean }`.

A `.bin` upload succeeds with `requiresBaseAddress: true` and no segments. Ask for
an address (hex `0x08000000` or decimal) and call `/images/inspect`; the returned
image then has `requiresBaseAddress: false` and one segment. ELF/HEX take their
addresses from the file. Keep the image id for `/plans`. Show format, totalBytes,
name, SHA-256, segments, and validation messages. `.srec`/`.s19` receive an explicit
`UNSUPPORTED_IMAGE_FORMAT` error from the server.

## Plans (two-step destructive operations)

Create a plan with `POST /plans`; show the returned `summary` and relevant details
in a confirmation dialog. Only after the user explicitly confirms, call
`POST /plans/execute`. A plan is one-shot, expires after about 120 seconds, and is
invalid if the connection generation/target changes. Never cache or auto-retry an
executed plan id.

1. Program: `{ type: 'program', imageId, eraseMode?: 'auto'|'chip', resetAfter?: 'run'|'halt'|'none' }`.
   Defaults are `auto`, `run`. `details` has `imageName`, `imageSha256`, `format`,
   `segments`, `totalBytes`, `eraseMode`, `resetAfter`, `bankIndices`,
   `affectedSectors: [{ bank, index, start, size }]`, `sectorsKnown`.
2. Erase selected sectors: `{ type: 'erase-sectors', bank: number, sectors: number[] }`.
   `details = { bank, sectors, ranges:[{ bank,index,start,size }], totalBytes }`.
   Server rejects if geometry is unknown or any index is out of range.
3. Erase whole bank(s): `{ type: 'erase-chip', bank?: number|null }`. Omitting bank
   means all banks. `details = { bankIndices, banks:[{ index,base,size,sectorsKnown }], totalBytes }`.
   Stronger warning required for this irreversible action.
4. Raw memory write: `{ type: 'memory-write', address, hex?: 'DE AD BE EF' | bytes?: number[] }`.
   Only when `target.state === 'halted'`; 1–4096 bytes; server rejects addresses
   overlapping a known Flash bank with `MEMORY_WRITE_FLASH` (tell the user to use
   the flash programmer). `details = { address, length, hex, sha256, flashOverlap:false }`.
   For width 8/16/32 in the UI, compose little-endian bytes before sending.

After `/plans/execute`, show `activeOperation` across all tabs. Poll state. When
`lastResult.id === opId` or active becomes null, show success/failure with
`lastResult.summary`/`error.message`. The service keeps the connection after a
successful operation; failed or cancelled destructive operations move the
connection to `status:'error'` with target `state:'unknown'`. Require reconnecting
before further hardware actions. Logs and `lastResult.details` are the evidence:
only `ok:true` with `details.verified === true` should be presented as verified.

Error codes worth special phrasing (all include `message`):
`NOT_CONNECTED`, `CONNECTION_ERROR`, `BUSY`, `NOT_HALTED`, `PLAN_INVALID`,
`PLAN_EXPIRED`, `OUT_OF_FLASH`, `NO_FLASH`, `MEMORY_WRITE_FLASH`,
`SECTORS_UNKNOWN`, `BASE_ADDRESS_REQUIRED`, `INVALID_IMAGE`,
`UNSUPPORTED_IMAGE_FORMAT`, `OPENOCD_PROBE_NOT_FOUND`, `OPENOCD_PROBE_BUSY`,
`OPENOCD_TARGET_FAILED`, `OPERATION_CANCELLED`, `OPERATION_TIMEOUT`.
自动识别相关：`AUTO_TARGET_REQUIRES_SWD`、`TARGET_AUTODETECT_UNSUPPORTED`（`details.reading` 与 `details.identified` 给出 CPUID/DEV_ID/原因，不阻止随后手动选择脚本重连）。

## Client module and UI rules

- Build with `node client/build.mjs` from the package root. esbuild is already
  available in `node_modules` for this workspace; it is not a runtime dependency.
  `dist/client.js` must remain a prebuilt loader artifact. Do not add a build step
  at install time or bundle a copy of React.
- Source entry: `client/src/main.jsx` (ES module). Use `import React from 'react'`
  in JSX files and plain classic JSX. esbuild is configured with classic
  `React.createElement`, external `react`, IIFE global `__mcuStudioPlugin`.
  Export `{ apply, inject }` from `client/src/main.jsx`.
- Register one session view exactly like the installed dsh-stm32 client does:
  `ctx.slots.inject('conversation.view', () => ctx.slots.register({ name:'conversation.view', id:'mcu-studio', order:41, label: () => '烧录调试', inject: (sessionId) => ({ sessionId }) }, App))`
  wrapped in `ctx.effect(...)`. Export `inject = ['slots']`. Do not touch slot
  internals, DOM outside your React subtree, or `document.body`.
- All styling is in `client/src/styles.css` (import it in the bundle) and must use
  DSH theme tokens only. Live Theme inspection on this installation exposes:
  `--dsw-alias-bg-base`, `--dsw-alias-bg-layer-1`, `--dsw-alias-bg-layer-2`,
  `--dsw-alias-bg-overlay`, `--dsw-alias-border-l1`, `--dsw-alias-border-l2`,
  `--dsw-alias-brand-primary`, `--dsw-alias-label-primary`,
  `--dsw-alias-label-secondary`, `--dsw-alias-state-error-primary`,
  `--dsw-alias-state-idle-primary`, `--dsw-alias-state-success-primary`,
  `--dsw-alias-state-warn-primary`, `--dsw-specific-sidebar-fill`.
  You may use `color-mix(in srgb, var(...) N%, transparent)` for soft tints;
  verify any other token against installed DSH styles rather than guessing a name.
  No hard-coded page backgrounds or fixed dark palette; must work in light and dark.
  Use system-ui for labels and ui-monospace for hex/code. Respect reduced motion.
  Make buttons, selects, inputs, dialog and tabs keyboard accessible with visible
  focus. Destructive confirmation dialog: role="dialog", aria-modal="true", labelled
  title, Escape closes only when not executing, initial focus on Cancel, overlay
  z-index above your page. No external fonts, CDNs, images or network requests.
- The page is a session main view at roughly 900–1400 px wide, but must also work
  around 760 px and narrower without page-level horizontal scrolling. Dense data
  tables may scroll horizontally inside their own card. Follow a professional
  engineering-tool look: clear hierarchy, compact controls, restrained brand accent,
  status communicated with text/icon as well as color. Use the existing DSH tokens
  rather than inventing a separate theme. Avoid huge empty decorative blocks.
- UI language: Simplified Chinese first, with an English dictionary too if practical
  (the user is Chinese). At minimum every visible label/feedback is Chinese and
  understandable. The plugin-level `locale/zh.json` and `locale/en.json` supply
  `meta.title`/`meta.description`.
