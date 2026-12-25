/* Generated from client/src by client/build.mjs. Do not edit dist/client.js directly. */
window.__ModuleLoader__.load({
  id: 'dsh-mcu-studio',
  factory(require) {
var __mcuStudioPlugin = (() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x)(function(x) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x + '" is not supported');
  });
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // client/src/main.jsx
  var main_exports = {};
  __export(main_exports, {
    apply: () => apply,
    inject: () => inject
  });
  var import_react8 = __toESM(__require("react"), 1);

  // client/src/App.jsx
  var import_react7 = __toESM(__require("react"), 1);

  // client/src/api.js
  var API_BASE = "/dsh-mcu-studio/api";
  var StudioApiError = class extends Error {
    constructor(message, code = "REQUEST_FAILED", status = 0, details = void 0, network = false) {
      super(message);
      this.name = "StudioApiError";
      this.code = code;
      this.status = status;
      this.details = details;
      this.network = network;
    }
  };
  function isAbort(error) {
    return Boolean(error) && (error.name === "AbortError" || error.code === 20);
  }
  async function request(path, { method = "GET", body, signal } = {}) {
    let response;
    try {
      const init = {
        method,
        credentials: "same-origin",
        cache: "no-store",
        headers: { accept: "application/json" }
      };
      if (method !== "GET") {
        init.headers["content-type"] = "application/json";
        init.body = JSON.stringify(body === void 0 ? {} : body);
      }
      if (signal) init.signal = signal;
      response = await fetch(`${API_BASE}${path}`, init);
    } catch (error) {
      if (isAbort(error)) throw error;
      throw new StudioApiError(
        `无法连接到 MCU Studio 服务：${error && error.message || "网络错误"}`,
        "NETWORK",
        0,
        void 0,
        true
      );
    }
    let text = "";
    try {
      text = await response.text();
    } catch (error) {
      if (isAbort(error)) throw error;
      throw new StudioApiError("读取服务响应失败：网络中断。", "NETWORK", response.status, void 0, true);
    }
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new StudioApiError(
        `服务返回了非 JSON 响应（HTTP ${response.status}）。请确认插件后端已启用并与页面同源。`,
        "BAD_RESPONSE",
        response.status
      );
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new StudioApiError(`服务响应格式异常（HTTP ${response.status}）。`, "BAD_RESPONSE", response.status);
    }
    if (payload.ok === false) {
      const error = payload.error && typeof payload.error === "object" ? payload.error : {};
      throw new StudioApiError(
        String(error.message || `请求失败（HTTP ${response.status}）。`),
        String(error.code || "ERROR"),
        response.status,
        error.details
      );
    }
    if (!response.ok) {
      throw new StudioApiError(
        String(payload.message || `请求失败（HTTP ${response.status}）。`),
        `HTTP_${response.status}`,
        response.status
      );
    }
    return payload;
  }
  function getState(after, signal) {
    const cursor = Number.isFinite(after) && after > 0 ? Math.trunc(after) : 0;
    return request(`/state?after=${encodeURIComponent(cursor)}`, { signal });
  }
  function postApi(path, body) {
    return request(path, { method: "POST", body: body === void 0 ? {} : body });
  }

  // client/src/format.js
  var ADDRESS_MAX = 4294967295;
  var pad2 = (n) => String(n).padStart(2, "0");
  function fmtHex(value) {
    if (typeof value !== "number" || !Number.isFinite(value)) return "—";
    const n = Math.max(0, Math.trunc(value));
    return `0x${n.toString(16).toUpperCase().padStart(8, "0")}`;
  }
  function hexPlain(value, width = 8) {
    if (typeof value !== "number" || !Number.isFinite(value)) return "";
    return Math.max(0, Math.trunc(value)).toString(16).toUpperCase().padStart(width, "0");
  }
  function fmtInt(n) {
    return typeof n === "number" && Number.isFinite(n) ? n.toLocaleString("en-US") : "—";
  }
  function fmtBytes(n) {
    if (typeof n !== "number" || !Number.isFinite(n)) return "—";
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) {
      const k = n / 1024;
      return `${k >= 100 || Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1)} KiB`;
    }
    const m = n / (1024 * 1024);
    return `${Number.isInteger(m) ? m.toFixed(0) : m.toFixed(2)} MiB`;
  }
  function fmtSectorSize(n) {
    if (typeof n !== "number" || !Number.isFinite(n)) return "—";
    if (n >= 1024 && n % 1024 === 0) return `${n / 1024}K`;
    return fmtBytes(n);
  }
  function fmtDuration(ms) {
    if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return "—";
    if (ms < 1e3) return `${Math.round(ms)} ms`;
    if (ms < 6e4) return `${(ms / 1e3).toFixed(1)} s`;
    return `${Math.floor(ms / 6e4)} 分 ${(ms / 1e3 % 60).toFixed(1)} 秒`;
  }
  function fmtClock(ts, withMs = false) {
    if (typeof ts !== "number" || !Number.isFinite(ts)) return "—";
    const d = new Date(ts);
    const hhmmss = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    return withMs ? `${hhmmss}.${String(d.getMilliseconds()).padStart(3, "0")}` : hhmmss;
  }
  function bytesToBase64(bytes) {
    if (!bytes || typeof bytes.length !== "number") return "";
    const CHUNK = 32768;
    let binary = "";
    for (let i = 0; i < bytes.length; i += CHUNK) {
      const slice = bytes.subarray ? bytes.subarray(i, i + CHUNK) : bytes.slice(i, i + CHUNK);
      binary += String.fromCharCode.apply(null, slice);
    }
    return btoa(binary);
  }
  function base64ToBytes(base64) {
    const binary = atob(String(base64 ?? ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  function parseAddressInput(input) {
    const raw = String(input ?? "").trim();
    if (!raw) return { ok: false, error: "请输入地址。" };
    let value;
    if (/^0x[0-9a-f]+$/i.test(raw)) value = parseInt(raw.slice(2), 16);
    else if (/^[0-9]+$/.test(raw)) value = Number(raw);
    else return { ok: false, error: "地址必须是 0x 开头的十六进制数或十进制整数，例如 0x08000000。" };
    if (!Number.isSafeInteger(value) || value < 0 || value > ADDRESS_MAX) {
      return { ok: false, error: "地址超出 32 位范围（0x00000000–0xFFFFFFFF）。" };
    }
    return { ok: true, value };
  }
  function parseUintInput(input, max) {
    const raw = String(input ?? "").trim();
    if (!raw) return { ok: false, empty: true, error: "请输入数值。" };
    let value;
    if (/^0x[0-9a-f]+$/i.test(raw)) value = parseInt(raw.slice(2), 16);
    else if (/^[0-9]+$/.test(raw)) value = Number(raw);
    else return { ok: false, error: "请输入十进制整数或 0x 开头的十六进制数。" };
    if (!Number.isSafeInteger(value) || value < 0 || value > max) {
      return { ok: false, error: `数值超出范围（0–0x${max.toString(16).toUpperCase()}）。` };
    }
    return { ok: true, value };
  }
  function parseHexBytes(input) {
    const compact = String(input ?? "").replace(/[\s,:_-]+/g, "");
    if (!compact) return { ok: false, empty: true, error: "请输入十六进制字节。" };
    if (!/^[0-9a-fA-F]+$/.test(compact)) {
      return { ok: false, error: "只能输入十六进制数字（0–9、A–F）；字节之间可用空格分隔。" };
    }
    if (compact.length % 2 !== 0) {
      return { ok: false, error: "十六进制字节必须成对书写，例如 DE AD BE EF。" };
    }
    const bytes = [];
    for (let i = 0; i < compact.length; i += 2) bytes.push(parseInt(compact.slice(i, i + 2), 16));
    return { ok: true, bytes };
  }
  function leBytes(value, bits) {
    const out = [];
    let v = value;
    const count = bits / 8;
    for (let i = 0; i < count; i += 1) {
      out.push(v % 256);
      v = Math.floor(v / 256);
    }
    return out;
  }
  function bytesToHexPreview(bytes, limit = 24) {
    if (!bytes || bytes.length === 0) return "";
    const list = Array.from(bytes.slice(0, limit), (b) => b.toString(16).padStart(2, "0").toUpperCase());
    return `${list.join(" ")}${bytes.length > limit ? ` …（共 ${bytes.length} 字节）` : ""}`;
  }
  function formatIndexRanges(nums, prefix = "") {
    const list = Array.from(new Set((nums || []).filter((n) => Number.isInteger(n)))).sort((a, b) => a - b);
    if (list.length === 0) return "";
    const parts = [];
    let start = list[0];
    let prev = list[0];
    const flush = () => {
      if (start === prev) parts.push(`${prefix}${start}`);
      else parts.push(`${prefix}${start}–${prefix}${prev}`);
    };
    for (let i = 1; i < list.length; i += 1) {
      if (list[i] === prev + 1) {
        prev = list[i];
      } else {
        flush();
        start = list[i];
        prev = list[i];
      }
    }
    flush();
    return parts.join(", ");
  }
  var REGISTER_NAMES = {
    xpsr: "xPSR",
    apsr: "APSR",
    ipsr: "IPSR",
    epsr: "EPSR",
    iepsr: "IEPSR",
    iapsr: "IAPSR",
    eapsr: "EAPSR",
    msp: "MSP",
    psp: "PSP",
    primask: "PRIMASK",
    basepri: "BASEPRI",
    faultmask: "FAULTMASK",
    control: "CONTROL",
    fpscr: "FPSCR",
    msp_ns: "MSP_NS",
    psp_ns: "PSP_NS",
    primask_ns: "PRIMASK_NS",
    basepri_ns: "BASEPRI_NS",
    faultmask_ns: "FAULTMASK_NS",
    control_ns: "CONTROL_NS"
  };
  function registerDisplayName(raw) {
    const name = String(raw ?? "");
    const lower = name.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(REGISTER_NAMES, lower)) return REGISTER_NAMES[lower];
    if (/^(r\d+|x\d+|d\d+|s\d+|q\d+|w\d+|lr|pc|sp|fp|ip)$/.test(lower)) return lower.toUpperCase();
    return name;
  }
  function formatRegisterHex(value) {
    const raw = String(value ?? "");
    if (/^0x[0-9a-f]+$/i.test(raw)) return `0x${raw.slice(2).toUpperCase()}`;
    return raw;
  }
  function kindLabel(kind) {
    switch (kind) {
      case "program":
        return "烧录";
      case "erase-sectors":
        return "扇区擦除";
      case "erase-chip":
        return "全片擦除";
      case "memory-write":
        return "内存写入";
      default:
        return kind ? String(kind) : "操作";
    }
  }
  function phaseLabel(phase) {
    switch (phase) {
      case "preparing":
        return "准备";
      case "erase":
        return "擦除";
      case "program":
        return "写入";
      case "verify":
        return "校验";
      case "reset":
        return "复位";
      case "write":
        return "写入";
      default:
        return phase ? String(phase) : "执行中";
    }
  }
  function coreStateLabel(state) {
    if (state === "halted") return "已暂停";
    if (state === "running") return "运行中";
    if (state === "unknown") return "状态未知";
    return "状态未知";
  }
  function coreStateTone(state) {
    if (state === "halted") return "brand";
    if (state === "running") return "success";
    return "warn";
  }
  function connectionLabel(status) {
    switch (status) {
      case "ready":
        return "已连接";
      case "connecting":
        return "连接中";
      case "disconnecting":
        return "断开中";
      case "error":
        return "连接错误";
      default:
        return "未连接";
    }
  }
  function connectionTone(status) {
    switch (status) {
      case "ready":
        return "success";
      case "connecting":
      case "disconnecting":
        return "warn";
      case "error":
        return "error";
      default:
        return "idle";
    }
  }
  function resetAfterLabel(resetAfter) {
    if (resetAfter === "run") return "复位后运行";
    if (resetAfter === "halt") return "复位后暂停";
    if (resetAfter === "none") return "不复位";
    return resetAfter || "—";
  }
  function eraseModeLabel(eraseMode) {
    return eraseMode === "chip" ? "先全片擦除" : "按需擦除相关扇区";
  }
  function describeResult(result) {
    if (!result || typeof result !== "object") return null;
    const kind = kindLabel(result.kind);
    if (result.ok) {
      if (result.kind === "program") {
        const verified = Boolean(result.details && result.details.verified === true);
        if (verified) {
          return {
            tone: "success",
            title: "烧录成功 · 已校验",
            text: result.summary || "固件已写入并通过回读校验。",
            stale: false
          };
        }
        return {
          tone: "warn",
          title: "烧录操作已返回（未确认校验证据）",
          text: `${result.summary || "烧录操作已返回。"} 服务端结果未包含 verified=true 的校验证据，不能确认写入正确，请查看日志。`,
          stale: false
        };
      }
      return { tone: "success", title: `${kind}成功`, text: result.summary || `${kind}已完成。`, stale: false };
    }
    const code = result.error && result.error.code;
    const message = result.error && result.error.message || "未知错误";
    if (code === "OPERATION_CANCELLED") {
      return {
        tone: "warn",
        title: "操作已取消 · 目标可能处于中间状态",
        text: `${result.summary || "操作已取消"}：${message}`,
        stale: true,
        staleText: "OpenOCD 已终止。目标可能处于未完成状态，请重新连接并核对 Flash / RAM 内容后再继续。"
      };
    }
    if (code === "OPERATION_TIMEOUT") {
      return {
        tone: "warn",
        title: "操作超时 · 目标可能处于中间状态",
        text: `${result.summary || "操作超时"}：${message}`,
        stale: true,
        staleText: "OpenOCD 已被终止。请重新连接并核对 Flash / RAM 内容后再继续。"
      };
    }
    return {
      tone: "error",
      title: `${kind}未成功`,
      text: `${result.summary || "操作未成功"}：${message}`,
      stale: true,
      staleText: "破坏性操作失败后连接进入错误状态、目标状态未知；请重新连接后再操作。"
    };
  }

  // client/src/ui.jsx
  var import_react = __toESM(__require("react"), 1);
  function Spinner({ large = false }) {
    return /* @__PURE__ */ import_react.default.createElement("span", { className: `mcu-spinner${large ? " is-large" : ""}`, "aria-hidden": "true" });
  }
  function Notice({ tone = "info", title, children, role, className = "" }) {
    const glyph = tone === "error" ? "!" : tone === "success" ? "✓" : tone === "warn" ? "!" : "i";
    return /* @__PURE__ */ import_react.default.createElement(
      "div",
      {
        className: `mcu-alert is-${tone} ${className}`.trim(),
        role: role || (tone === "error" ? "alert" : "status")
      },
      /* @__PURE__ */ import_react.default.createElement("span", { className: "mcu-alert-glyph", "aria-hidden": "true" }, glyph),
      /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-alert-body" }, title ? /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-alert-title" }, title) : null, /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-alert-text" }, children))
    );
  }
  function Toasts({ toasts, onDismiss }) {
    if (!toasts || toasts.length === 0) return null;
    return /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-toasts", "aria-label": "通知" }, toasts.map((t) => /* @__PURE__ */ import_react.default.createElement(
      "div",
      {
        key: t.id,
        className: `mcu-toast is-${t.kind || "info"}`,
        role: t.kind === "error" ? "alert" : "status"
      },
      /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-toast-main" }, /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-toast-title" }, t.title), t.message ? /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-toast-msg" }, t.message) : null),
      /* @__PURE__ */ import_react.default.createElement("button", { type: "button", className: "mcu-iconbtn", "aria-label": "关闭通知", onClick: () => onDismiss(t.id) }, "×")
    )));
  }
  function OperationBar({ op, cancelling, onCancel }) {
    const [now, setNow] = (0, import_react.useState)(() => Date.now());
    (0, import_react.useEffect)(() => {
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), 500);
      return () => clearInterval(timer);
    }, [op.id]);
    const elapsed = Math.max(0, now - (Number.isFinite(op.startedAt) ? op.startedAt : now));
    const p = op.progress;
    const determinate = Boolean(
      p && Number.isFinite(p.total) && p.total > 0 && Number.isFinite(p.done)
    );
    const pct = determinate ? Math.max(0, Math.min(100, Math.round(p.done / p.total * 100))) : null;
    return /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-opbar", role: "group", "aria-label": "活动硬件操作" }, /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-opbar-row" }, /* @__PURE__ */ import_react.default.createElement(Spinner, null), /* @__PURE__ */ import_react.default.createElement("span", { className: "mcu-chip is-kind" }, kindLabel(op.kind)), /* @__PURE__ */ import_react.default.createElement("span", { className: "mcu-chip is-phase" }, phaseLabel(op.phase)), /* @__PURE__ */ import_react.default.createElement("span", { className: "mcu-opbar-msg" }, op.message || "正在执行…"), /* @__PURE__ */ import_react.default.createElement("span", { className: "mcu-opbar-elapsed", title: "已耗时" }, /* @__PURE__ */ import_react.default.createElement("span", { className: "mcu-opbar-elapsed-k" }, "已耗时"), " ", fmtDuration(elapsed)), op.cancellable ? /* @__PURE__ */ import_react.default.createElement(
      "button",
      {
        type: "button",
        className: "mcu-btn mcu-btn-sm mcu-btn-danger-outline",
        onClick: onCancel,
        disabled: cancelling
      },
      cancelling ? "正在取消…" : "取消操作"
    ) : /* @__PURE__ */ import_react.default.createElement("span", { className: "mcu-opbar-lock" }, cancelling ? "正在取消…" : "正在收尾，不可取消")), /* @__PURE__ */ import_react.default.createElement(
      "div",
      {
        className: `mcu-progress ${determinate ? "is-determinate" : "is-indeterminate"}`,
        role: "progressbar",
        "aria-label": "操作进度",
        "aria-valuemin": determinate ? 0 : void 0,
        "aria-valuemax": determinate ? p.total : void 0,
        "aria-valuenow": determinate ? Math.min(Math.max(0, p.done), p.total) : void 0,
        "aria-valuetext": determinate ? `${pct}%` : "进度不确定"
      },
      determinate ? /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-progress-fill", style: { width: `${pct}%` } }) : /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-progress-slide" })
    ), /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-opbar-sub" }, /* @__PURE__ */ import_react.default.createElement("span", { className: "mcu-opbar-progress-text" }, determinate ? `进度：${fmtInt(p.done)} / ${fmtInt(p.total)} 字节 · ${pct}%` : "进度：不确定（由 OpenOCD 阶段驱动）"), /* @__PURE__ */ import_react.default.createElement("span", { className: "sr-only", "aria-live": "polite" }, `${phaseLabel(op.phase)}：${op.message || ""}`)));
  }
  function ResultBar({ result, onDismiss }) {
    const info = describeResult(result);
    if (!info) return null;
    return /* @__PURE__ */ import_react.default.createElement(
      "div",
      {
        className: `mcu-resultbar is-${info.tone}`,
        role: info.tone === "error" ? "alert" : "status",
        "aria-label": "最近一次操作结果"
      },
      /* @__PURE__ */ import_react.default.createElement("span", { className: "mcu-resultbar-glyph", "aria-hidden": "true" }, info.tone === "success" ? "✓" : info.tone === "warn" ? "!" : "×"),
      /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-resultbar-main" }, /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-resultbar-title" }, /* @__PURE__ */ import_react.default.createElement("strong", null, info.title), /* @__PURE__ */ import_react.default.createElement("span", { className: "mcu-resultbar-meta" }, kindLabel(result.kind), " · ", fmtClock(result.finishedAt), " · 耗时 ", fmtDuration(result.durationMs))), /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-resultbar-text" }, info.text), info.stale && info.staleText ? /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-resultbar-warn" }, info.staleText) : null),
      /* @__PURE__ */ import_react.default.createElement("button", { type: "button", className: "mcu-iconbtn", "aria-label": "关闭最近结果提示", onClick: onDismiss }, "×")
    );
  }
  function PlanRow({ label, children }) {
    return /* @__PURE__ */ import_react.default.createElement("div", { className: "plan-row" }, /* @__PURE__ */ import_react.default.createElement("dt", null, label), /* @__PURE__ */ import_react.default.createElement("dd", null, children));
  }
  function groupAffected(list) {
    const map = /* @__PURE__ */ new Map();
    for (const item of list || []) {
      const key = item.bank;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    }
    return Array.from(map.entries()).map(([bank, items]) => ({
      bank,
      indices: items.map((item) => item.index),
      totalBytes: items.reduce((sum, item) => sum + (Number(item.size) || 0), 0)
    }));
  }
  function SegmentsList({ segments }) {
    if (!Array.isArray(segments) || segments.length === 0) return /* @__PURE__ */ import_react.default.createElement("span", null, "—");
    return /* @__PURE__ */ import_react.default.createElement("div", { className: "plan-lines" }, segments.map((seg, i) => /* @__PURE__ */ import_react.default.createElement("div", { key: `${seg.address}-${i}`, className: "plan-mono-line" }, /* @__PURE__ */ import_react.default.createElement("code", null, fmtHex(seg.address)), /* @__PURE__ */ import_react.default.createElement("span", { "aria-hidden": "true" }, "–"), /* @__PURE__ */ import_react.default.createElement("code", null, fmtHex(seg.address + Math.max(0, seg.size - 1))), /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-dim" }, "（", fmtBytes(seg.size), "）"))));
  }
  function PlanDialog({ plan, context, busy, onConfirm, onCancel }) {
    const dialogRef = (0, import_react.useRef)(null);
    const cancelRef = (0, import_react.useRef)(null);
    const busyRef = (0, import_react.useRef)(busy);
    busyRef.current = busy;
    const cancelRefFn = (0, import_react.useRef)(onCancel);
    cancelRefFn.current = onCancel;
    (0, import_react.useEffect)(() => {
      const previous = typeof document !== "undefined" ? document.activeElement : null;
      const timer = setTimeout(() => {
        if (cancelRef.current) cancelRef.current.focus();
      }, 0);
      return () => {
        clearTimeout(timer);
        if (previous && typeof previous.focus === "function") {
          try {
            previous.focus();
          } catch {
          }
        }
      };
    }, []);
    (0, import_react.useEffect)(() => {
      function onKeyDown(event) {
        if (!dialogRef.current) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          if (!busyRef.current) cancelRefFn.current?.();
          return;
        }
        if (event.key !== "Tab") return;
        const nodes = Array.from(
          dialogRef.current.querySelectorAll(
            'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
        if (nodes.length === 0) {
          event.preventDefault();
          return;
        }
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        const active = document.activeElement;
        if (!dialogRef.current.contains(active)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
          return;
        }
        if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
      document.addEventListener("keydown", onKeyDown, true);
      return () => document.removeEventListener("keydown", onKeyDown, true);
    }, []);
    const type = plan.type;
    const d = plan.details || {};
    const chipErase = type === "erase-chip" || type === "program" && d.eraseMode === "chip";
    const title = type === "program" ? "确认烧录并校验" : type === "erase-sectors" ? "确认擦除所选扇区" : type === "erase-chip" ? "确认全片擦除" : "确认写入内存";
    const confirmLabel = type === "program" ? "确认烧录" : type === "erase-sectors" ? "确认擦除" : type === "erase-chip" ? "确认全片擦除" : "确认写入";
    const titleId = "mcu-plan-title";
    const descId = "mcu-plan-desc";
    let body = null;
    if (type === "program") {
      const affected = groupAffected(d.affectedSectors);
      const affectedBytes = (d.affectedSectors || []).reduce((sum, s) => sum + (Number(s.size) || 0), 0);
      body = /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, chipErase ? /* @__PURE__ */ import_react.default.createElement("div", { className: "plan-danger-banner" }, /* @__PURE__ */ import_react.default.createElement("strong", null, "不可恢复："), "先全片擦除会清空目标 Flash 存储体", (d.bankIndices || []).map((n) => ` ${n}`).join("、"), " 的全部内容，包括不属于该固件的区域。") : null, /* @__PURE__ */ import_react.default.createElement("dl", { className: "plan-rows" }, /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "目标" }, /* @__PURE__ */ import_react.default.createElement("strong", null, context?.targetName || "目标"), context?.targetConfig ? /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-dim" }, " · target/", context.targetConfig, ".cfg") : null, context?.probe ? /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-dim" }, " · 探针 ", context.probe) : null), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "固件摘要" }, /* @__PURE__ */ import_react.default.createElement("strong", null, d.imageName || "—"), /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-dim" }, " ", "· ", String(d.format || "").toUpperCase(), " · ", fmtBytes(d.totalBytes)), /* @__PURE__ */ import_react.default.createElement("div", { className: "plan-hash" }, /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-hash-k" }, "SHA-256"), /* @__PURE__ */ import_react.default.createElement("code", null, d.imageSha256 || "—"))), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "加载地址范围" }, /* @__PURE__ */ import_react.default.createElement(SegmentsList, { segments: d.segments })), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "擦除模式" }, /* @__PURE__ */ import_react.default.createElement("strong", null, eraseModeLabel(d.eraseMode)), chipErase ? /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-dim" }, " · 先擦除 Flash 存储体 ", (d.bankIndices || []).join("、") || "—") : d.sectorsKnown === false ? /* @__PURE__ */ import_react.default.createElement("div", { className: "plan-note" }, "扇区几何未知：“按需擦除”由 OpenOCD 按其默认方式处理，无法在确认前列出具体擦除扇区。") : affected.length > 0 ? /* @__PURE__ */ import_react.default.createElement("div", { className: "plan-note" }, "将擦除 ", fmtInt((d.affectedSectors || []).length), " 个受影响扇区（共 ", fmtBytes(affectedBytes), "）：", affected.map((g) => /* @__PURE__ */ import_react.default.createElement("div", { key: g.bank, className: "plan-mono-line" }, "存储体 ", g.bank, "：", formatIndexRanges(g.indices, "#"), "（", fmtBytes(g.totalBytes), "）"))) : /* @__PURE__ */ import_react.default.createElement("div", { className: "plan-note" }, "没有匹配到需要按需擦除的扇区；OpenOCD 将按其默认流程写入，请核对上面的加载地址范围。")), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "复位方式" }, /* @__PURE__ */ import_react.default.createElement("strong", null, resetAfterLabel(d.resetAfter)))), /* @__PURE__ */ import_react.default.createElement("p", { className: "plan-footnote" }, "确认后才会执行；写入完成后由 OpenOCD 回读校验，只有结果带 verified=true 才显示“已校验”。"));
    } else if (type === "erase-sectors") {
      const ranges = Array.isArray(d.ranges) ? d.ranges : [];
      body = /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("div", { className: "plan-danger-banner" }, /* @__PURE__ */ import_react.default.createElement("strong", null, "不可恢复："), "所选扇区中的内容将被永久擦除，不会自动备份。"), /* @__PURE__ */ import_react.default.createElement("dl", { className: "plan-rows" }, /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "目标" }, /* @__PURE__ */ import_react.default.createElement("strong", null, context?.targetName || "目标"), context?.probe ? /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-dim" }, " · 探针 ", context.probe) : null), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "Flash 存储体" }, "存储体 ", /* @__PURE__ */ import_react.default.createElement("strong", null, d.bank), context?.bank ? /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-dim" }, " · ", context.bank.name, " · ", fmtHex(context.bank.base), "，", fmtBytes(context.bank.size)) : null), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "已选扇区" }, formatIndexRanges(d.sectors || [], "#") || "—"), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "合计大小" }, fmtInt((d.sectors || []).length), " 个扇区 · ", fmtBytes(d.totalBytes), "（", fmtInt(d.totalBytes), " 字节）"), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "擦除范围" }, /* @__PURE__ */ import_react.default.createElement("div", { className: "plan-ranges" }, ranges.length === 0 ? "—" : ranges.map((r) => /* @__PURE__ */ import_react.default.createElement("div", { key: `${r.bank}-${r.index}`, className: "plan-range-line" }, /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-range-idx" }, "#", r.index), /* @__PURE__ */ import_react.default.createElement("code", null, fmtHex(r.start)), /* @__PURE__ */ import_react.default.createElement("span", { "aria-hidden": "true" }, "–"), /* @__PURE__ */ import_react.default.createElement("code", null, fmtHex(r.start + r.size - 1)), /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-dim" }, fmtBytes(r.size))))))), /* @__PURE__ */ import_react.default.createElement("p", { className: "plan-footnote" }, "确认后才会执行；擦除期间请勿断开探针或断电。"));
    } else if (type === "erase-chip") {
      const banks = Array.isArray(d.banks) ? d.banks : [];
      body = /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("div", { className: "plan-danger-banner is-strong" }, /* @__PURE__ */ import_react.default.createElement("strong", null, "危险 · 不可恢复："), "全片擦除会清空整个 Flash 存储体。固件、配置与校准数据都会丢失，且无法撤销。"), /* @__PURE__ */ import_react.default.createElement("dl", { className: "plan-rows" }, /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "目标" }, /* @__PURE__ */ import_react.default.createElement("strong", null, context?.targetName || "目标"), context?.probe ? /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-dim" }, " · 探针 ", context.probe) : null), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "Flash 存储体" }, (d.bankIndices || []).length > 0 ? (d.bankIndices || []).map((n) => /* @__PURE__ */ import_react.default.createElement("span", { key: n, className: "mcu-tag" }, "存储体 ", n)) : "—"), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "擦除范围" }, /* @__PURE__ */ import_react.default.createElement("div", { className: "plan-ranges" }, banks.length === 0 ? "—" : banks.map((b) => /* @__PURE__ */ import_react.default.createElement("div", { key: b.index, className: "plan-range-line" }, /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-range-idx" }, "存储体 ", b.index), /* @__PURE__ */ import_react.default.createElement("code", null, fmtHex(b.base)), /* @__PURE__ */ import_react.default.createElement("span", { "aria-hidden": "true" }, "–"), /* @__PURE__ */ import_react.default.createElement("code", null, fmtHex(b.base + b.size - 1)), /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-dim" }, fmtBytes(b.size), b.sectorsKnown ? "" : " · 扇区几何未知"))))), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "擦除总量" }, /* @__PURE__ */ import_react.default.createElement("strong", null, fmtBytes(d.totalBytes)), /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-dim" }, "（", fmtInt(d.totalBytes), " 字节）"))), /* @__PURE__ */ import_react.default.createElement("p", { className: "plan-footnote" }, "全片擦除完成后目标 Flash 为空；请准备好要重新烧录的固件。控制台会在完成后报告结果。"));
    } else if (type === "memory-write") {
      const bytes = d.hex ? (() => {
        const clean = String(d.hex).replace(/[^0-9a-fA-F]/g, "");
        const out = [];
        for (let i = 0; i < clean.length; i += 2) out.push(parseInt(clean.slice(i, i + 2), 16));
        return out;
      })() : [];
      body = /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement(Notice, { tone: "warn", title: "仅用于 RAM 或外设寄存器" }, "不要用原始写入烧录 Flash。若地址落在已知 Flash 存储体内，服务端会拒绝计划；Flash 编程请使用“烧录”页。"), /* @__PURE__ */ import_react.default.createElement("dl", { className: "plan-rows" }, /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "目标" }, /* @__PURE__ */ import_react.default.createElement("strong", null, context?.targetName || "目标"), /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-dim" }, " · 内核已暂停")), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "写入地址" }, /* @__PURE__ */ import_react.default.createElement("code", null, fmtHex(d.address))), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "长度" }, fmtInt(d.length), " 字节"), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "写入内容" }, /* @__PURE__ */ import_react.default.createElement("code", { className: "plan-hex" }, bytes.length ? bytesToHexPreview(bytes, 256) : d.hex || "—")), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "内容摘要" }, /* @__PURE__ */ import_react.default.createElement("div", { className: "plan-hash" }, /* @__PURE__ */ import_react.default.createElement("span", { className: "plan-hash-k" }, "SHA-256"), /* @__PURE__ */ import_react.default.createElement("code", null, d.sha256 || "—"))), /* @__PURE__ */ import_react.default.createElement(PlanRow, { label: "Flash 重叠" }, d.flashOverlap === false ? "未落在已知 Flash 存储体内（服务端已校验）" : "请核对目标地址")), /* @__PURE__ */ import_react.default.createElement("p", { className: "plan-footnote" }, "确认后才会写入，并在写入后回读校验；回读不一致会判定失败。"));
    }
    const expiry = Number.isFinite(plan.expiresAt) ? `有效期至 ${fmtClock(plan.expiresAt)}` : "";
    return /* @__PURE__ */ import_react.default.createElement(
      "div",
      {
        className: "mcu-modal-overlay",
        onMouseDown: (event) => {
          if (event.target === event.currentTarget && !busy) onCancel();
        }
      },
      /* @__PURE__ */ import_react.default.createElement(
        "div",
        {
          ref: dialogRef,
          className: `mcu-modal${chipErase ? " is-danger" : ""}`,
          role: "dialog",
          "aria-modal": "true",
          "aria-labelledby": titleId,
          "aria-describedby": descId,
          onMouseDown: (event) => event.stopPropagation()
        },
        /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-modal-head" }, /* @__PURE__ */ import_react.default.createElement("span", { className: "mcu-modal-glyph", "aria-hidden": "true" }, "!"), /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-modal-heading" }, /* @__PURE__ */ import_react.default.createElement("h2", { id: titleId }, title), /* @__PURE__ */ import_react.default.createElement("p", { id: descId, className: "mcu-modal-summary" }, plan.summary || ""))),
        /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-modal-body" }, body),
        /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-modal-foot" }, /* @__PURE__ */ import_react.default.createElement("span", { className: "mcu-modal-expiry" }, "计划仅可执行一次", expiry ? ` · ${expiry}` : ""), /* @__PURE__ */ import_react.default.createElement("div", { className: "mcu-modal-actions" }, /* @__PURE__ */ import_react.default.createElement("button", { ref: cancelRef, type: "button", className: "mcu-btn", onClick: onCancel, disabled: busy }, "取消"), /* @__PURE__ */ import_react.default.createElement(
          "button",
          {
            type: "button",
            className: `mcu-btn ${chipErase || type === "erase-sectors" || type === "memory-write" ? "mcu-btn-danger" : "mcu-btn-primary"}`,
            onClick: onConfirm,
            disabled: busy
          },
          busy ? "正在提交…" : confirmLabel
        )))
      )
    );
  }

  // client/src/ConnectionPanel.jsx
  var import_react2 = __toESM(__require("react"), 1);
  var SERIAL_RE = /^[A-Za-z0-9._: -]{1,128}$/;
  function deriveSerial(form) {
    const choice = form.probeChoice || "auto";
    if (choice === "auto") return { ok: true, serial: null };
    if (choice === "manual") {
      const value = String(form.manualSerial || "").trim();
      if (!value) return { ok: false, serial: null, error: "请输入探针序列号，或改回“自动选择”。" };
      if (!SERIAL_RE.test(value)) {
        return {
          ok: false,
          serial: null,
          error: "序列号只能包含字母、数字、点、下划线、冒号、连字符和空格（1–128 个字符）。"
        };
      }
      return { ok: true, serial: value };
    }
    if (choice.startsWith("serial:")) {
      const value = choice.slice("serial:".length);
      if (SERIAL_RE.test(value)) return { ok: true, serial: value };
      return { ok: false, serial: null, error: "检测到的探针序列号无效，请改用“自动选择”或手动输入。" };
    }
    return { ok: true, serial: null };
  }
  function probeOptionLabel(probe) {
    const parts = [probe.label || "DAPLink / CMSIS-DAP"];
    if (probe.serial) parts.push(probe.serial);
    if (probe.vidPid) parts.push(probe.vidPid);
    if (probe.status && probe.status !== "OK") parts.push(probe.status);
    return parts.join(" · ");
  }
  function ConnectionPanel({
    env,
    connection,
    activeOperation,
    online,
    maxSpeedKHz = 5e4,
    busyKeys,
    connectError,
    envError,
    form,
    setForm,
    onConnect,
    onRefreshEnv
  }) {
    const [query, setQuery] = (0, import_react2.useState)("");
    const environment = env || {};
    const envReady = Boolean(environment.ready);
    const targets = Array.isArray(environment.targets) ? environment.targets : [];
    const probes = Array.isArray(environment.probes) ? environment.probes : [];
    const problems = Array.isArray(environment.problems) ? environment.problems : [];
    const warnings = Array.isArray(environment.warnings) ? environment.warnings : [];
    const status = connection?.status || "disconnected";
    const lastError = connection?.lastError || null;
    const envBusy = Boolean(busyKeys["env-refresh"]);
    const connectingLocal = Boolean(busyKeys.connect);
    const connecting = connectingLocal || status === "connecting";
    const discovering = !envReady && (problems.length === 0 || problems.every((p) => p && p.code === "DISCOVERING"));
    (0, import_react2.useEffect)(() => {
      if (!envReady || !form.targetConfig) return;
      if (form.targetConfig === "auto") return;
      if (!targets.some((t) => t.id === form.targetConfig)) setForm({ targetConfig: "" });
    }, [envReady, targets, form.targetConfig, setForm]);
    (0, import_react2.useEffect)(() => {
      if (!form.probeChoice.startsWith("serial:")) return;
      const serial = form.probeChoice.slice("serial:".length);
      if (!probes.some((p) => p.serial === serial)) setForm({ probeChoice: "auto" });
    }, [probes, form.probeChoice, setForm]);
    const filtered = (0, import_react2.useMemo)(() => {
      const q = query.trim().toLowerCase();
      if (!q) return targets;
      return targets.filter((t) => {
        const hay = `${t.id || ""} ${t.group || ""} ${t.path || ""}`.toLowerCase();
        return hay.includes(q);
      });
    }, [targets, query]);
    const groups = (0, import_react2.useMemo)(() => {
      const map = /* @__PURE__ */ new Map();
      for (const t of filtered) {
        const key = t.group || "其他";
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(t);
      }
      return Array.from(map.entries());
    }, [filtered]);
    const serialInfo = deriveSerial(form);
    const speedRaw = String(form.speedInput ?? "").trim();
    const speedAuto = speedRaw === "";
    const speedNumber = Number(speedRaw);
    const speedOk = speedAuto || /^\d+$/.test(speedRaw) && Number.isInteger(speedNumber) && speedNumber >= 100 && speedNumber <= maxSpeedKHz;
    const autoTarget = form.targetConfig === "auto";
    const targetValid = autoTarget ? form.transport !== "jtag" : Boolean(form.targetConfig) && targets.some((t) => t.id === form.targetConfig);
    const locked = Boolean(activeOperation) || status === "disconnecting";
    const canConnect = envReady && online && serialInfo.ok && speedOk && targetValid && !connecting && !locked;
    function submit(event) {
      event.preventDefault();
      if (connecting || !envReady || !online || locked) return;
      if (!serialInfo.ok) return;
      if (!speedOk) return;
      if (!targetValid) return;
      onConnect({
        serial: serialInfo.serial,
        targetConfig: form.targetConfig,
        transport: form.transport === "jtag" ? "jtag" : "swd",
        speedKHz: speedAuto ? "auto" : speedNumber
      });
    }
    const chosenTarget = targets.find((t) => t.id === form.targetConfig) || null;
    return /* @__PURE__ */ import_react2.default.createElement("section", { className: "mcu-card mcu-setup", "aria-labelledby": "mcu-setup-title" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-card-head" }, /* @__PURE__ */ import_react2.default.createElement("h2", { id: "mcu-setup-title", className: "mcu-h2" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-kicker" }, "LINK"), " 探针与目标"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-hint" }, "连接后内核会被暂停，并读取寄存器与 Flash 布局")), status === "error" ? /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-alert is-error", role: "alert" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-alert-glyph", "aria-hidden": "true" }, "!"), /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-alert-body" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-alert-title" }, connection?.target ? "连接已中断，目标状态未知" : "连接失败，目标状态未知"), /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-alert-text" }, lastError ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-errcode-line" }, lastError.code ? /* @__PURE__ */ import_react2.default.createElement("code", { className: "mcu-code-tag" }, lastError.code) : null, " ", lastError.message) : "上一个连接不可用。", /* @__PURE__ */ import_react2.default.createElement("div", null, "请检查探针、接线与供电后重新连接；在重新连接成功前，请勿继续烧录、擦除或写入内存。")))) : null, connectError && !(status === "error" && lastError) ? /* @__PURE__ */ import_react2.default.createElement(Notice, { tone: "error", title: "连接失败" }, connectError.code ? /* @__PURE__ */ import_react2.default.createElement("code", { className: "mcu-code-tag" }, connectError.code) : null, " ", connectError.message, /* @__PURE__ */ import_react2.default.createElement("div", null, "请检查探针与目标选择后重试连接。")) : null, status === "connecting" ? /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-inline-status", role: "status" }, /* @__PURE__ */ import_react2.default.createElement(Spinner, null), " 正在连接探针并暂停内核…（OpenOCD 启动可能需要数秒）") : null, !envReady ? /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-env" }, discovering ? /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-inline-status", role: "status" }, /* @__PURE__ */ import_react2.default.createElement(Spinner, null), " 正在探测本机 OpenOCD 与 DAPLink / CMSIS-DAP 探针…（首次可能需要数秒）") : /* @__PURE__ */ import_react2.default.createElement(Notice, { tone: "error", title: "环境未就绪" }, "需要 OpenOCD 0.12 及可用的 DAPLink 探针。请按下面的提示修复后重新探测。"), problems.length > 0 ? /* @__PURE__ */ import_react2.default.createElement("ul", { className: "mcu-issue-list", "aria-label": "环境问题" }, problems.map((p, i) => /* @__PURE__ */ import_react2.default.createElement("li", { key: `${p?.code || "problem"}-${i}`, className: discovering && p?.code === "DISCOVERING" ? "is-muted" : "is-problem" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-issue-tag" }, p?.code || "PROBLEM"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-issue-text" }, p?.message || String(p))))) : null, warnings.length > 0 ? /* @__PURE__ */ import_react2.default.createElement("ul", { className: "mcu-issue-list", "aria-label": "环境警告" }, warnings.map((w, i) => /* @__PURE__ */ import_react2.default.createElement("li", { key: `${w?.code || "warning"}-${i}`, className: "is-warning" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-issue-tag" }, "警告 · ", w?.code || "WARNING"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-issue-text" }, w?.message || String(w))))) : null, envError ? /* @__PURE__ */ import_react2.default.createElement(Notice, { tone: "error", title: "重新探测失败" }, envError.code ? /* @__PURE__ */ import_react2.default.createElement("code", { className: "mcu-code-tag" }, envError.code) : null, " ", envError.message) : null, /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-actions-row" }, /* @__PURE__ */ import_react2.default.createElement(
      "button",
      {
        type: "button",
        className: "mcu-btn",
        onClick: onRefreshEnv,
        disabled: envBusy || Boolean(activeOperation) || !online
      },
      envBusy ? "正在重新探测…" : "重新探测环境"
    ), warnings.length > 0 && envReady ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-hint" }, "存在环境警告，见上方列表。") : null)) : null, envReady ? /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-env-line" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-dot is-ok", "aria-hidden": "true" }), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-env-version" }, "OpenOCD ", /* @__PURE__ */ import_react2.default.createElement("code", null, environment.openocd?.version || "unknown")), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-env-path", title: environment.openocd?.path || "" }, environment.openocd?.path || "路径未知"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-env-count" }, targets.length, " 个目标脚本 · ", probes.length, " 个检测到的探针"), /* @__PURE__ */ import_react2.default.createElement(
      "button",
      {
        type: "button",
        className: "mcu-btn mcu-btn-sm mcu-btn-ghost",
        onClick: onRefreshEnv,
        disabled: envBusy || locked || connecting || !online,
        title: "重新扫描 OpenOCD、target 脚本与探针"
      },
      envBusy ? "探测中…" : "重新探测"
    )), envError ? /* @__PURE__ */ import_react2.default.createElement(Notice, { tone: "error", title: "重新探测失败" }, envError.code ? /* @__PURE__ */ import_react2.default.createElement("code", { className: "mcu-code-tag" }, envError.code) : null, " ", envError.message) : null, warnings.length > 0 ? /* @__PURE__ */ import_react2.default.createElement("ul", { className: "mcu-issue-list", "aria-label": "环境警告" }, warnings.map((w, i) => /* @__PURE__ */ import_react2.default.createElement("li", { key: `${w?.code || "warning"}-${i}`, className: "is-warning" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-issue-tag" }, "警告 · ", w?.code || "WARNING"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-issue-text" }, w?.message || String(w))))) : null, problems.length > 0 ? /* @__PURE__ */ import_react2.default.createElement("ul", { className: "mcu-issue-list", "aria-label": "环境问题" }, problems.map((p, i) => /* @__PURE__ */ import_react2.default.createElement("li", { key: `${p?.code || "problem"}-${i}`, className: "is-problem" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-issue-tag" }, p?.code || "PROBLEM"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-issue-text" }, p?.message || String(p))))) : null, /* @__PURE__ */ import_react2.default.createElement("form", { className: "mcu-setup-form", onSubmit: submit, noValidate: true }, /* @__PURE__ */ import_react2.default.createElement("fieldset", { className: "mcu-fieldset mcu-setup-col", disabled: connecting || locked }, /* @__PURE__ */ import_react2.default.createElement("legend", null, "探针与接口"), /* @__PURE__ */ import_react2.default.createElement("label", { className: "mcu-field" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-label" }, "调试探针"), /* @__PURE__ */ import_react2.default.createElement(
      "select",
      {
        className: "mcu-input",
        value: form.probeChoice,
        onChange: (event) => setForm({ probeChoice: event.target.value }),
        "aria-label": "调试探针"
      },
      /* @__PURE__ */ import_react2.default.createElement("option", { value: "auto" }, "自动选择（由 OpenOCD 选择第一个可用探针）"),
      probes.map((probe) => {
        const serial = probe.serial;
        if (!serial) {
          return /* @__PURE__ */ import_react2.default.createElement("option", { key: probe.id || probe.label, value: `detected:${probe.id}`, disabled: true }, probeOptionLabel(probe), "（未读到序列号，请用自动选择或手动输入）");
        }
        return /* @__PURE__ */ import_react2.default.createElement("option", { key: probe.id || serial, value: `serial:${serial}` }, probeOptionLabel(probe));
      }),
      /* @__PURE__ */ import_react2.default.createElement("option", { value: "manual" }, "手动输入序列号…")
    )), form.probeChoice === "manual" ? /* @__PURE__ */ import_react2.default.createElement("label", { className: "mcu-field" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-label" }, "探针序列号"), /* @__PURE__ */ import_react2.default.createElement(
      "input",
      {
        className: "mcu-input mcu-mono",
        type: "text",
        value: form.manualSerial,
        onChange: (event) => setForm({ manualSerial: event.target.value }),
        placeholder: "例如 0001A0001234",
        spellCheck: false,
        autoComplete: "off",
        "aria-invalid": !serialInfo.ok && Boolean(form.manualSerial) ? "true" : void 0,
        "aria-describedby": !serialInfo.ok && form.manualSerial ? "mcu-manual-serial-error" : void 0
      }
    ), !serialInfo.ok && form.manualSerial ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-error", id: "mcu-manual-serial-error", role: "alert" }, serialInfo.error) : /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-hint" }, "作为 OpenOCD 的 adapter serial 使用；留空会禁用连接。")) : null, form.probeChoice === "manual" && !form.manualSerial ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-error", role: "alert" }, serialInfo.error) : null, probes.length === 0 ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-hint" }, "未从系统枚举到 DAPLink 探针；仍可用“自动选择”或手动输入序列号连接。") : null, /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-field-pair" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-field" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-label", id: "mcu-transport-label" }, "传输接口"), /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-segmented", role: "radiogroup", "aria-labelledby": "mcu-transport-label" }, /* @__PURE__ */ import_react2.default.createElement("label", null, /* @__PURE__ */ import_react2.default.createElement(
      "input",
      {
        type: "radio",
        name: "mcu-transport",
        value: "swd",
        checked: form.transport !== "jtag",
        onChange: () => setForm({ transport: "swd" })
      }
    ), /* @__PURE__ */ import_react2.default.createElement("span", null, "SWD")), /* @__PURE__ */ import_react2.default.createElement("label", null, /* @__PURE__ */ import_react2.default.createElement(
      "input",
      {
        type: "radio",
        name: "mcu-transport",
        value: "jtag",
        checked: form.transport === "jtag",
        onChange: () => setForm({ transport: "jtag" })
      }
    ), /* @__PURE__ */ import_react2.default.createElement("span", null, "JTAG")))), /* @__PURE__ */ import_react2.default.createElement("label", { className: "mcu-field" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-label" }, "适配器速度（kHz）"), /* @__PURE__ */ import_react2.default.createElement(
      "input",
      {
        className: "mcu-input mcu-mono",
        type: "number",
        inputMode: "numeric",
        min: 100,
        max: maxSpeedKHz,
        step: 100,
        placeholder: "自动",
        value: form.speedInput,
        onChange: (event) => setForm({ speedInput: event.target.value }),
        "aria-invalid": !speedOk ? "true" : void 0,
        "aria-describedby": !speedOk ? "mcu-speed-error" : void 0,
        "aria-label": "适配器速度（kHz，留空自动）"
      }
    ), !speedOk ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-error", id: "mcu-speed-error", role: "alert" }, "速度需为 100–", maxSpeedKHz, " 之间的整数，或留空使用自动选择。") : speedAuto ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-hint" }, "留空 = 自动（推荐）：从当前上限（默认 50 MHz）逐级尝试并回退，选通过连接与 16 KiB 回读校验的最高速度；目标识别阶段固定 1000 kHz。") : /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-hint" }, "手动指定 100–", maxSpeedKHz, " kHz；清空此栏恢复自动。")))), /* @__PURE__ */ import_react2.default.createElement("fieldset", { className: "mcu-fieldset mcu-setup-col mcu-target-col", disabled: connecting || locked }, /* @__PURE__ */ import_react2.default.createElement("legend", null, "目标"), /* @__PURE__ */ import_react2.default.createElement("label", { className: `mcu-target-row mcu-target-auto${autoTarget ? " is-auto-selected" : ""}` }, /* @__PURE__ */ import_react2.default.createElement(
      "input",
      {
        type: "radio",
        name: "mcu-target",
        value: "auto",
        checked: autoTarget,
        onChange: () => setForm({ targetConfig: "auto" })
      }
    ), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-target-row-main" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-target-id" }, "自动识别（推荐）"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-target-path" }, form.transport === "jtag" ? "自动识别目前只支持 SWD；请切回 SWD，或在下方手动选择目标脚本。" : "连接时先读取 CPUID 与 STM32 DBGMCU IDCODE，再自动加载匹配的 OpenOCD target 脚本。"))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-target-search" }, /* @__PURE__ */ import_react2.default.createElement(
      "input",
      {
        className: "mcu-input",
        type: "search",
        value: query,
        onChange: (event) => setQuery(event.target.value),
        placeholder: "搜索 target id、分组或路径，例如 stm32f1 / STM32",
        "aria-label": "搜索目标脚本",
        autoComplete: "off",
        spellCheck: false
      }
    ), query ? /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "mcu-btn mcu-btn-sm mcu-btn-ghost", onClick: () => setQuery("") }, "清除搜索") : null), /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-target-meta" }, /* @__PURE__ */ import_react2.default.createElement("span", null, "共 ", targets.length, " 个脚本", query ? `，匹配 ${filtered.length} 个` : ""), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-target-chosen" }, autoTarget ? /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, "已选：", /* @__PURE__ */ import_react2.default.createElement("strong", null, "自动识别"), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-hint" }, " · ", form.transport === "jtag" ? "仅支持 SWD" : "连接时探测")) : chosenTarget ? /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, "已选：", /* @__PURE__ */ import_react2.default.createElement("strong", null, chosenTarget.id), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-hint" }, " · ", chosenTarget.group || "其他")) : "尚未选择目标或自动识别")), /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-target-list", role: "radiogroup", "aria-label": "目标脚本" }, targets.length === 0 ? /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-empty mcu-empty-sm" }, "OpenOCD 的 scripts/target 目录里没有可用脚本。") : filtered.length === 0 ? /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-empty mcu-empty-sm" }, "没有匹配“", query.trim(), "”的目标脚本，请换个关键字。") : groups.map(([group, items]) => /* @__PURE__ */ import_react2.default.createElement("div", { key: group, className: "mcu-target-group" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-target-group-head" }, group, " ", /* @__PURE__ */ import_react2.default.createElement("span", null, items.length)), /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-target-group-items" }, items.map((t) => /* @__PURE__ */ import_react2.default.createElement("label", { key: t.id, className: "mcu-target-row" }, /* @__PURE__ */ import_react2.default.createElement(
      "input",
      {
        type: "radio",
        name: "mcu-target",
        value: t.id,
        checked: form.targetConfig === t.id,
        onChange: () => setForm({ targetConfig: t.id })
      }
    ), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-target-row-main" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-target-id" }, t.id), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-target-path" }, t.path || `target/${t.id}.cfg`)))))))), /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-hint" }, "自动识别覆盖常见 STM32 系列（SWD），只有读取到明确匹配的 DEV_ID 才会选择脚本；其他厂商或未覆盖型号请在下方手动选择。")), /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-setup-foot" }, /* @__PURE__ */ import_react2.default.createElement(
      "button",
      {
        type: "submit",
        className: "mcu-btn mcu-btn-primary mcu-btn-lg",
        disabled: !canConnect,
        "aria-busy": connecting ? "true" : void 0
      },
      connecting ? /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, /* @__PURE__ */ import_react2.default.createElement(Spinner, null), " 连接中…") : busyKeys.connect ? "连接中…" : "连接目标"
    ), /* @__PURE__ */ import_react2.default.createElement("div", { className: "mcu-setup-notes" }, !online ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-error" }, "状态同步中断；恢复后才能连接。") : autoTarget && form.transport === "jtag" ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-error" }, "自动识别目前只支持 SWD；请改用 SWD，或手动选择目标脚本。") : !targetValid ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-hint" }, "请选择自动识别，或在目标列表中手动选择一个目标脚本。") : !serialInfo.ok ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-error" }, "请修正探针序列号。") : !speedOk ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-field-error" }, "请修正适配器速度。") : locked ? /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-hint" }, "当前有硬件操作进行中，暂时不能连接。") : /* @__PURE__ */ import_react2.default.createElement("span", { className: "mcu-hint" }, autoTarget ? `将先用通用 Cortex-M 目标读取 CPUID / DBGMCU ID，再以 ${form.transport === "jtag" ? "JTAG" : "SWD"} · ${speedAuto ? "自动速度" : `${speedRaw} kHz`} 连接匹配的 STM32 脚本；不会写入或擦除 Flash。` : `连接以 ${form.transport === "jtag" ? "JTAG" : "SWD"} · ${speedAuto ? "自动速度" : `${speedRaw} kHz`} 暂停内核；连接期间不会写入或擦除 Flash。`))))) : null);
  }

  // client/src/FlashTab.jsx
  var import_react3 = __toESM(__require("react"), 1);
  var DEFAULT_MAX_IMAGE = 32 * 1024 * 1024;
  function metadataText(image) {
    const meta = image && image.metadata ? image.metadata : {};
    if (image.format === "elf") {
      const parts = [];
      if (meta.elfClass) parts.push(`ELF${meta.elfClass}`);
      if (Number.isFinite(meta.machine)) parts.push(`machine ${meta.machine}`);
      if (Number.isFinite(meta.entry)) parts.push(`entry ${fmtHex(meta.entry)}`);
      return parts.length ? parts.join(" · ") : "—";
    }
    if (image.format === "hex") return "Intel HEX（按记录展开）";
    if (image.format === "bin") {
      return Number.isFinite(meta.baseAddress) ? `加载基地址 ${fmtHex(meta.baseAddress)}` : "—";
    }
    return "—";
  }
  function flagsText(flags) {
    if (!Number.isFinite(flags)) return "—";
    const r = flags & 4 ? "R" : "-";
    const w = flags & 2 ? "W" : "-";
    const x = flags & 1 ? "X" : "-";
    return `${r}${w}${x}`;
  }
  function FlashTab({ snapshot, api, online }) {
    const connection = snapshot.connection || {};
    const status = connection.status || "disconnected";
    const connected = status === "ready";
    const activeOperation = snapshot.activeOperation || null;
    const limits = snapshot.limits || {};
    const maxImageBytes = Number.isFinite(limits.maxImageBytes) ? limits.maxImageBytes : DEFAULT_MAX_IMAGE;
    const target = connection.target || null;
    const flashBanks = Array.isArray(connection.flashBanks) ? connection.flashBanks : [];
    const firstBase = flashBanks.length > 0 && Number.isFinite(flashBanks[0].base) ? flashBanks[0].base : null;
    const [image, setImage] = (0, import_react3.useState)(null);
    const imageRef = (0, import_react3.useRef)(null);
    const [imageError, setImageError] = (0, import_react3.useState)(null);
    const [planError, setPlanError] = (0, import_react3.useState)(null);
    const [uploading, setUploading] = (0, import_react3.useState)(false);
    const uploadingRef = (0, import_react3.useRef)(false);
    const [dragOver, setDragOver] = (0, import_react3.useState)(false);
    const dragDepth = (0, import_react3.useRef)(0);
    const fileInputRef = (0, import_react3.useRef)(null);
    const [removing, setRemoving] = (0, import_react3.useState)(false);
    const removingRef = (0, import_react3.useRef)(false);
    const [inspecting, setInspecting] = (0, import_react3.useState)(false);
    const inspectingRef = (0, import_react3.useRef)(false);
    const [baseInput, setBaseInput] = (0, import_react3.useState)("0x08000000");
    const baseTouchedRef = (0, import_react3.useRef)(false);
    const [eraseMode, setEraseMode] = (0, import_react3.useState)("auto");
    const [resetAfter, setResetAfter] = (0, import_react3.useState)("run");
    const [selected, setSelected] = (0, import_react3.useState)({});
    const [creatingKind, setCreatingKind] = (0, import_react3.useState)(null);
    const creatingPlan = creatingKind !== null;
    const creatingRef = (0, import_react3.useRef)(false);
    (0, import_react3.useEffect)(() => {
      if (!baseTouchedRef.current && typeof firstBase === "number") setBaseInput(fmtHex(firstBase));
    }, [firstBase]);
    const seenActiveRef = (0, import_react3.useRef)(null);
    (0, import_react3.useEffect)(() => {
      if (activeOperation && activeOperation.id !== seenActiveRef.current) {
        seenActiveRef.current = activeOperation.id;
        if (activeOperation.kind === "erase-sectors" || activeOperation.kind === "erase-chip") setSelected({});
      }
    }, [activeOperation]);
    const imageLocked = Boolean(activeOperation);
    const controlsReady = connected && online && !activeOperation;
    async function handleFile(file) {
      if (!file || uploadingRef.current) return;
      if (imageLocked) {
        setImageError("硬件操作进行中，请等待完成或取消后再更换固件。");
        return;
      }
      uploadingRef.current = true;
      setUploading(true);
      setImageError(null);
      setPlanError(null);
      try {
        if (file.size === 0) {
          setImageError("文件为空，无法上传。");
          return;
        }
        if (file.size > maxImageBytes) {
          setImageError(`文件 ${file.name} 为 ${fmtBytes(file.size)}，超过允许的上限 ${fmtBytes(maxImageBytes)}（${fmtInt(maxImageBytes)} 字节），未上传。`);
          return;
        }
        let buffer;
        try {
          buffer = await file.arrayBuffer();
        } catch {
          setImageError(`无法读取本地文件：${file.name}`);
          return;
        }
        const base64 = bytesToBase64(new Uint8Array(buffer));
        const res = await api.post("/images", { name: file.name, base64 });
        if (!res.ok) {
          setImageError(res.error.message);
          return;
        }
        const next = res.data && res.data.image;
        if (!next || !next.id) {
          setImageError("服务端响应缺少固件信息。");
          return;
        }
        const prev = imageRef.current;
        imageRef.current = next;
        setImage(next);
        if (next.requiresBaseAddress && (!baseTouchedRef.current || !parseAddressInput(baseInput).ok)) {
          setBaseInput(typeof firstBase === "number" ? fmtHex(firstBase) : "0x08000000");
        }
        if (next.requiresBaseAddress) {
          api.addToast("info", "BIN 固件已上传", "请填写加载基地址并点击“设置基地址并解析”。");
        } else {
          api.addToast("success", "固件已解析", `${next.name} · ${String(next.format).toUpperCase()} · ${next.segments?.length || 0} 个加载段`);
        }
        if (prev && prev.id !== next.id) {
          void api.post("/images/remove", { id: prev.id });
        }
      } catch (error) {
        setImageError(error && error.message || "上传固件失败。");
      } finally {
        uploadingRef.current = false;
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    }
    async function handleRemove() {
      if (removingRef.current || !image) return;
      if (imageLocked) {
        setImageError("硬件操作进行中，请等待完成或取消后再移除固件。");
        return;
      }
      removingRef.current = true;
      setRemoving(true);
      setImageError(null);
      setPlanError(null);
      try {
        const res = await api.post("/images/remove", { id: image.id });
        if (res.ok || res.error?.code === "IMAGE_NOT_FOUND") {
          imageRef.current = null;
          setImage(null);
          if (!res.ok) api.addToast("info", "固件已不在服务器暂存区", "已从界面清除该固件。");
        } else {
          setImageError(res.error.message);
        }
      } finally {
        removingRef.current = false;
        setRemoving(false);
      }
    }
    async function handleInspect(event) {
      event.preventDefault();
      if (!image || inspectingRef.current || imageLocked) return;
      const parsed = parseAddressInput(baseInput);
      if (!parsed.ok) {
        setImageError(parsed.error);
        return;
      }
      inspectingRef.current = true;
      setInspecting(true);
      setImageError(null);
      setPlanError(null);
      try {
        const res = await api.post("/images/inspect", { id: image.id, baseAddress: parsed.value });
        if (!res.ok) {
          setImageError(res.error.message);
          return;
        }
        const next = res.data && res.data.image;
        if (!next || !next.id) {
          setImageError("服务端响应缺少固件信息。");
          return;
        }
        imageRef.current = next;
        setImage(next);
        api.addToast("success", "BIN 加载地址已设置", `${fmtHex(next.segments?.[0]?.address ?? parsed.value)} · ${fmtBytes(next.totalBytes)}`);
      } finally {
        inspectingRef.current = false;
        setInspecting(false);
      }
    }
    function openPicker() {
      if (uploading || imageLocked) return;
      if (fileInputRef.current) fileInputRef.current.click();
    }
    function onDragEnter(event) {
      event.preventDefault();
      dragDepth.current += 1;
      if (!imageLocked) setDragOver(true);
    }
    function onDragOver(event) {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = imageLocked ? "none" : "copy";
    }
    function onDragLeave(event) {
      event.preventDefault();
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragOver(false);
    }
    function onDrop(event) {
      event.preventDefault();
      dragDepth.current = 0;
      setDragOver(false);
      const file = event.dataTransfer && event.dataTransfer.files ? event.dataTransfer.files[0] : null;
      if (file) handleFile(file);
    }
    const coveredSet = (0, import_react3.useMemo)(() => {
      const set = /* @__PURE__ */ new Set();
      const segments = image && !image.requiresBaseAddress && Array.isArray(image.segments) ? image.segments : [];
      if (segments.length === 0) return set;
      for (const bank of flashBanks) {
        if (!bank.sectorsKnown) continue;
        for (const sector of bank.sectors || []) {
          const sEnd = sector.start + sector.size - 1;
          if (segments.some((seg) => seg.size > 0 && seg.address <= sEnd && seg.address + seg.size - 1 >= sector.start)) {
            set.add(`${bank.index}:${sector.index}`);
          }
        }
      }
      return set;
    }, [image, flashBanks]);
    const selectionSummary = (0, import_react3.useMemo)(() => {
      const bankKeys = Object.keys(selected).filter((k) => (selected[k] || []).length > 0);
      let count = 0;
      let bytes = 0;
      for (const key of bankKeys) {
        const bank = flashBanks.find((b) => String(b.index) === String(key));
        if (!bank) continue;
        for (const idx of selected[key]) {
          const sector = (bank.sectors || [])[idx];
          if (sector) {
            count += 1;
            bytes += sector.size;
          }
        }
      }
      return { bankKeys, count, bytes };
    }, [selected, flashBanks]);
    (0, import_react3.useEffect)(() => {
      setSelected((prev) => {
        const next = {};
        for (const key of Object.keys(prev)) {
          const bank = flashBanks.find((b) => String(b.index) === String(key) && b.sectorsKnown);
          if (!bank) continue;
          const valid = (prev[key] || []).filter((idx) => (bank.sectors || []).some((s) => s.index === idx));
          if (valid.length > 0) next[key] = valid;
        }
        return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
      });
    }, [flashBanks]);
    const selectionEnabled = connected && !activeOperation;
    const canCreatePlanBase = controlsReady && !creatingPlan;
    const canEraseSelected = canCreatePlanBase && selectionSummary.count > 0 && selectionSummary.bankKeys.length === 1;
    const canEraseChip = canCreatePlanBase && flashBanks.length > 0;
    function toggleSector(bankIndex, sectorIndex) {
      if (!selectionEnabled) return;
      setSelected((prev) => {
        const list = Array.isArray(prev[bankIndex]) ? prev[bankIndex] : [];
        const nextList = list.includes(sectorIndex) ? list.filter((x) => x !== sectorIndex) : [...list, sectorIndex].sort((a, b) => a - b);
        const next = { ...prev };
        if (nextList.length > 0) next[bankIndex] = nextList;
        else delete next[bankIndex];
        return next;
      });
    }
    function selectAllBank(bank) {
      if (!selectionEnabled || !bank.sectorsKnown) return;
      const all = (bank.sectors || []).map((s) => s.index);
      if (all.length === 0) return;
      setSelected({ [bank.index]: all });
    }
    function clearBank(bankIndex) {
      if (!selectionEnabled) return;
      setSelected((prev) => {
        if (!prev[bankIndex]) return prev;
        const next = { ...prev };
        delete next[bankIndex];
        return next;
      });
    }
    async function createPlan(request2) {
      if (creatingRef.current) return;
      creatingRef.current = true;
      setCreatingKind(request2.type);
      setPlanError(null);
      try {
        const res = await api.requestPlan(request2);
        if (!res.ok) setPlanError(res.error.message);
      } finally {
        creatingRef.current = false;
        setCreatingKind(null);
      }
    }
    function handleProgram() {
      if (!image || image.requiresBaseAddress || creatingRef.current) return;
      void createPlan({ type: "program", imageId: image.id, eraseMode, resetAfter });
    }
    function handleEraseSelected() {
      if (!canEraseSelected || creatingRef.current) return;
      const bankIndex = selectionSummary.bankKeys[0];
      const bank = flashBanks.find((b) => String(b.index) === String(bankIndex));
      if (!bank) return;
      const known = new Set((bank.sectors || []).map((s) => s.index));
      const sectors = (selected[bank.index] || []).filter((idx) => known.has(idx)).sort((a, b) => a - b);
      if (sectors.length === 0) return;
      void createPlan({ type: "erase-sectors", bank: bank.index, sectors });
    }
    function handleEraseChip() {
      if (!canEraseChip || creatingRef.current) return;
      void createPlan({ type: "erase-chip" });
    }
    let programBlockReason = "";
    if (!connected) programBlockReason = "请先连接目标。";
    else if (!online) programBlockReason = "状态同步中断，恢复后才能执行硬件操作。";
    else if (activeOperation) programBlockReason = "硬件操作进行中，请等待完成或取消。";
    else if (!image) programBlockReason = "请先选择固件文件。";
    else if (image.requiresBaseAddress) programBlockReason = "BIN 固件需要先填写加载基地址并解析。";
    else if (!Array.isArray(image.segments) || image.segments.length === 0) programBlockReason = "固件没有可加载的段。";
    else if (flashBanks.length === 0) programBlockReason = "目标没有报告可编程的 Flash 存储体，无法从这里烧录。";
    else if (!online) programBlockReason = "状态同步中断。";
    else if (creatingPlan) programBlockReason = "正在生成操作计划…";
    const canProgram = !programBlockReason;
    const bankCount = flashBanks.length;
    const coveredSectorCount = Array.from(coveredSet).filter((key) => flashBanks.some((b) => key.startsWith(`${b.index}:`) && b.sectorsKnown)).length;
    return /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, !connected ? /* @__PURE__ */ import_react3.default.createElement(Notice, { tone: status === "error" ? "error" : "info" }, status === "error" ? "连接已失效、目标状态未知：请重新连接后才能查看 Flash 布局并烧录或擦除。仍可在下方选择固件文件。" : status === "disconnecting" ? "正在断开连接；完成后才能重新连接目标。" : "连接目标后显示 Flash 存储体 / 扇区图，并启用烧录与擦除。现在可以先选择并解析固件文件。") : null, connected && !online ? /* @__PURE__ */ import_react3.default.createElement(Notice, { tone: "warn" }, "状态同步中断，正在重试；恢复前硬件操作不可用。") : null, /* @__PURE__ */ import_react3.default.createElement("section", { className: "mcu-card", "aria-labelledby": "mcu-fw-title" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-card-head" }, /* @__PURE__ */ import_react3.default.createElement("h2", { id: "mcu-fw-title", className: "mcu-h2" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-kicker" }, "FW"), " 固件文件"), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-hint" }, ".elf / .hex / .bin · 上限 ", fmtBytes(maxImageBytes))), /* @__PURE__ */ import_react3.default.createElement(
      "input",
      {
        ref: fileInputRef,
        className: "mcu-file-input",
        type: "file",
        accept: ".elf,.hex,.bin,.srec,.s19,.mot",
        tabIndex: -1,
        "aria-hidden": "true",
        onChange: (event) => {
          const file = event.target.files && event.target.files[0];
          if (file) handleFile(file);
        }
      }
    ), /* @__PURE__ */ import_react3.default.createElement(
      "div",
      {
        className: `mcu-dropwrap${dragOver ? " is-over" : ""}`,
        onDragEnter,
        onDragOver,
        onDragLeave,
        onDrop
      },
      /* @__PURE__ */ import_react3.default.createElement(
        "button",
        {
          type: "button",
          className: "mcu-dropzone",
          onClick: openPicker,
          disabled: uploading || imageLocked,
          "aria-label": "选择或拖放固件文件（.elf、.hex、.bin）",
          "aria-busy": uploading ? "true" : void 0
        },
        /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-drop-icon", "aria-hidden": "true" }, "⇩"),
        /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-drop-main" }, uploading ? "正在读取并上传固件…" : image ? "拖放新文件到此处，或点击选择以替换当前固件" : "拖放固件到此处，或点击选择文件"),
        /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-drop-sub" }, uploading ? "正在计算 SHA-256 并解析加载段，请稍候" : imageLocked ? "硬件操作进行中，完成或取消后才能更换固件" : "支持 ELF / Intel HEX / BIN；S-record 会被服务端明确拒绝")
      )
    ), imageError ? /* @__PURE__ */ import_react3.default.createElement(Notice, { tone: "error", title: "固件处理失败" }, imageError) : null, uploading ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-inline-status", role: "status" }, /* @__PURE__ */ import_react3.default.createElement(Spinner, null), " 正在上传并解析固件…") : null, image ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-fw" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-fw-head" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: `mcu-format-tag is-${image.format}` }, String(image.format || "?").toUpperCase()), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-fw-name", title: image.name }, image.name), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-fw-size" }, fmtBytes(image.totalBytes)), /* @__PURE__ */ import_react3.default.createElement(
      "button",
      {
        type: "button",
        className: "mcu-btn mcu-btn-sm",
        onClick: handleRemove,
        disabled: removing || imageLocked,
        title: imageLocked ? "硬件操作进行中，完成或取消后才能移除固件" : "从服务端暂存区移除固件"
      },
      removing ? "移除中…" : "移除固件"
    )), /* @__PURE__ */ import_react3.default.createElement("dl", { className: "mcu-kv" }, /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("dt", null, "文件名"), /* @__PURE__ */ import_react3.default.createElement("dd", { className: "mcu-break" }, image.name)), /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("dt", null, "格式 / 大小"), /* @__PURE__ */ import_react3.default.createElement("dd", null, String(image.format || "").toUpperCase(), " · 文件 ", fmtInt(image.size), " 字节 · 加载 ", fmtInt(image.totalBytes), " 字节")), /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("dt", null, "SHA-256"), /* @__PURE__ */ import_react3.default.createElement("dd", null, /* @__PURE__ */ import_react3.default.createElement("code", { className: "mcu-sha" }, image.sha256 || "—"))), /* @__PURE__ */ import_react3.default.createElement("div", null, /* @__PURE__ */ import_react3.default.createElement("dt", null, "元数据"), /* @__PURE__ */ import_react3.default.createElement("dd", null, metadataText(image), image.requiresBaseAddress ? " · 等待输入加载基地址" : ""))), image.requiresBaseAddress ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-bin-box" }, /* @__PURE__ */ import_react3.default.createElement(Notice, { tone: "warn", title: "BIN 文件没有自带加载地址" }, "请填写基地址并调用“inspect”解析；不设置基地址就无法生成烧录计划。"), /* @__PURE__ */ import_react3.default.createElement("form", { className: "mcu-bin-form", onSubmit: handleInspect, noValidate: true }, /* @__PURE__ */ import_react3.default.createElement("label", { className: "mcu-field" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-field-label" }, "加载基地址"), /* @__PURE__ */ import_react3.default.createElement(
      "input",
      {
        className: "mcu-input mcu-mono",
        type: "text",
        value: baseInput,
        onChange: (event) => {
          baseTouchedRef.current = true;
          setBaseInput(event.target.value);
        },
        placeholder: "0x08000000",
        spellCheck: false,
        autoComplete: "off",
        disabled: inspecting || imageLocked,
        "aria-label": "BIN 加载基地址"
      }
    ), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-field-hint" }, "0x 开头的十六进制地址或十进制整数，例如 0x08000000。")), /* @__PURE__ */ import_react3.default.createElement(
      "button",
      {
        type: "submit",
        className: "mcu-btn mcu-btn-primary",
        disabled: inspecting || imageLocked
      },
      inspecting ? "正在解析…" : "设置基地址并解析"
    ))) : image.format === "bin" ? /* @__PURE__ */ import_react3.default.createElement("form", { className: "mcu-bin-form is-inline", onSubmit: handleInspect, noValidate: true }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-bin-current" }, "当前加载基地址：", /* @__PURE__ */ import_react3.default.createElement("code", null, fmtHex(image.segments?.[0]?.address))), /* @__PURE__ */ import_react3.default.createElement("label", { className: "mcu-inline-field" }, /* @__PURE__ */ import_react3.default.createElement("span", null, "修改为"), /* @__PURE__ */ import_react3.default.createElement(
      "input",
      {
        className: "mcu-input mcu-mono mcu-input-sm",
        type: "text",
        value: baseInput,
        onChange: (event) => {
          baseTouchedRef.current = true;
          setBaseInput(event.target.value);
        },
        spellCheck: false,
        autoComplete: "off",
        disabled: inspecting || imageLocked,
        "aria-label": "修改 BIN 加载基地址"
      }
    )), /* @__PURE__ */ import_react3.default.createElement("button", { type: "submit", className: "mcu-btn mcu-btn-sm", disabled: inspecting || imageLocked }, inspecting ? "正在解析…" : "更新基地址")) : null, /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-table-block" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-table-caption" }, "加载段", /* @__PURE__ */ import_react3.default.createElement("span", null, Array.isArray(image.segments) ? image.segments.length : 0, " 个 · 合计 ", fmtInt(image.totalBytes), " 字节")), Array.isArray(image.segments) && image.segments.length > 0 ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-table-scroll", tabIndex: 0, role: "region", "aria-label": "固件加载段表" }, /* @__PURE__ */ import_react3.default.createElement("table", { className: "mcu-table mcu-seg-table" }, /* @__PURE__ */ import_react3.default.createElement("thead", null, /* @__PURE__ */ import_react3.default.createElement("tr", null, /* @__PURE__ */ import_react3.default.createElement("th", { scope: "col" }, "#"), /* @__PURE__ */ import_react3.default.createElement("th", { scope: "col" }, "类型"), /* @__PURE__ */ import_react3.default.createElement("th", { scope: "col" }, "加载地址"), /* @__PURE__ */ import_react3.default.createElement("th", { scope: "col" }, "结束地址"), /* @__PURE__ */ import_react3.default.createElement("th", { scope: "col" }, "大小"), /* @__PURE__ */ import_react3.default.createElement("th", { scope: "col" }, "文件偏移"), /* @__PURE__ */ import_react3.default.createElement("th", { scope: "col" }, "内存大小"), /* @__PURE__ */ import_react3.default.createElement("th", { scope: "col" }, "标志"))), /* @__PURE__ */ import_react3.default.createElement("tbody", null, image.segments.map((seg, i) => /* @__PURE__ */ import_react3.default.createElement("tr", { key: `${seg.address}-${seg.index ?? i}` }, /* @__PURE__ */ import_react3.default.createElement("td", null, seg.index ?? i), /* @__PURE__ */ import_react3.default.createElement("td", null, seg.kind || "—"), /* @__PURE__ */ import_react3.default.createElement("td", { className: "mcu-mono" }, fmtHex(seg.address)), /* @__PURE__ */ import_react3.default.createElement("td", { className: "mcu-mono" }, fmtHex(seg.address + seg.size - 1)), /* @__PURE__ */ import_react3.default.createElement("td", null, fmtInt(seg.size), " B"), /* @__PURE__ */ import_react3.default.createElement("td", { className: "mcu-mono" }, Number.isFinite(seg.fileOffset) ? fmtHex(seg.fileOffset) : "—"), /* @__PURE__ */ import_react3.default.createElement("td", null, Number.isFinite(seg.memSize) ? `${fmtInt(seg.memSize)} B` : "—"), /* @__PURE__ */ import_react3.default.createElement("td", { className: "mcu-mono" }, flagsText(seg.flags))))))) : /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-empty mcu-empty-sm" }, "尚无加载段：", image.requiresBaseAddress ? "BIN 文件需要先设置加载基地址。" : "该固件没有报告任何加载段。")), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mcu-hint" }, "固件只暂存在服务器内存中（当前页面会话有效）；刷新页面后需重新选择。SHA-256 与段表由服务端解析结果给出。")) : null), /* @__PURE__ */ import_react3.default.createElement("section", { className: "mcu-card", "aria-labelledby": "mcu-flash-title" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-card-head" }, /* @__PURE__ */ import_react3.default.createElement("h2", { id: "mcu-flash-title", className: "mcu-h2" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-kicker" }, "FLASH"), " 存储体与扇区图"), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-hint" }, connected ? `${bankCount} 个 Flash 存储体${target?.name ? ` · ${target.name}` : ""}` : "连接后显示真实 Flash 布局")), !connected ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-empty" }, status === "disconnecting" ? "正在断开探针…" : "连接目标后，这里会显示 OpenOCD 报告的真实 Flash 存储体、起始地址、大小与扇区几何。") : flashBanks.length === 0 ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-empty" }, "目标没有报告 Flash 存储体。若该芯片的 Flash 由外部存储器或 OpenOCD 无法识别，则不能从本工作台烧录或擦除。") : /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-legend", "aria-label": "扇区图图例" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-legend-item" }, /* @__PURE__ */ import_react3.default.createElement("i", { className: "mcu-swatch is-plain", "aria-hidden": "true" }), "可选扇区"), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-legend-item" }, /* @__PURE__ */ import_react3.default.createElement("i", { className: "mcu-swatch is-covered", "aria-hidden": "true" }), "固件覆盖"), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-legend-item" }, /* @__PURE__ */ import_react3.default.createElement("i", { className: "mcu-swatch is-selected", "aria-hidden": "true" }), "已选中待擦除"), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-legend-note" }, image && !image.requiresBaseAddress ? `当前固件覆盖 ${coveredSectorCount} 个扇区；扇区格大小不代表容量，悬停可看精确范围` : "点击扇区可多选要擦除的扇区；扇区格大小不代表容量，悬停可看精确范围")), /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-bank-list" }, flashBanks.map((bank) => {
      const sectors = Array.isArray(bank.sectors) ? bank.sectors : [];
      const known = Boolean(bank.sectorsKnown);
      const bankSelected = Array.isArray(selected[bank.index]) ? selected[bank.index] : [];
      const bankEnd = bank.base + bank.size - 1;
      return /* @__PURE__ */ import_react3.default.createElement("div", { key: bank.index, className: "mcu-bank" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-bank-head" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-bank-titleline" }, /* @__PURE__ */ import_react3.default.createElement("strong", { className: "mcu-bank-index" }, "存储体 ", bank.index), /* @__PURE__ */ import_react3.default.createElement("code", { className: "mcu-bank-name" }, bank.name || "flash"), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-bank-driver" }, bank.driver || "—")), /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-bank-meta" }, /* @__PURE__ */ import_react3.default.createElement("code", null, fmtHex(bank.base), "–", fmtHex(bankEnd)), /* @__PURE__ */ import_react3.default.createElement("span", null, " · ", fmtBytes(bank.size)), /* @__PURE__ */ import_react3.default.createElement("span", null, " · ", known ? `${sectors.length} 个扇区` : "扇区几何未知"), bank.busWidth || bank.chipWidth ? /* @__PURE__ */ import_react3.default.createElement("span", null, " · 总线 ", bank.busWidth || "?", " / 芯片 ", bank.chipWidth || "?") : null), known && sectors.length > 0 ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-bank-tools" }, /* @__PURE__ */ import_react3.default.createElement(
        "button",
        {
          type: "button",
          className: "mcu-btn mcu-btn-sm mcu-btn-ghost",
          onClick: () => selectAllBank(bank),
          disabled: !selectionEnabled
        },
        "全选本存储体"
      ), /* @__PURE__ */ import_react3.default.createElement(
        "button",
        {
          type: "button",
          className: "mcu-btn mcu-btn-sm mcu-btn-ghost",
          onClick: () => clearBank(bank.index),
          disabled: !selectionEnabled || bankSelected.length === 0
        },
        "清除本存储体选择"
      )) : null), !known ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-bank-unknown" }, "该存储体未报告扇区几何：不能按扇区选择擦除，也无法计算固件覆盖；仍可使用“全片擦除”。") : sectors.length === 0 ? /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-bank-unknown" }, "该存储体没有可列出的扇区。") : /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-sector-grid", role: "group", "aria-label": `Flash 存储体 ${bank.index} 扇区` }, sectors.map((sector) => {
        const isSel = bankSelected.includes(sector.index);
        const covered = coveredSet.has(`${bank.index}:${sector.index}`);
        const start = sector.start;
        const end = sector.start + sector.size - 1;
        return /* @__PURE__ */ import_react3.default.createElement(
          "button",
          {
            key: sector.index,
            type: "button",
            className: `mcu-sector${covered ? " is-covered" : ""}${isSel ? " is-selected" : ""}`,
            "aria-pressed": isSel,
            "aria-label": `扇区 #${sector.index}，${fmtHex(start)}–${fmtHex(end)}，${fmtBytes(sector.size)}${covered ? "，固件覆盖" : ""}${isSel ? "，已选中待擦除" : ""}`,
            title: `#${sector.index} · ${fmtHex(start)}–${fmtHex(end)} · ${fmtBytes(sector.size)}（${fmtInt(sector.size)} 字节）${covered ? " · 固件覆盖" : ""}`,
            onClick: () => toggleSector(bank.index, sector.index),
            disabled: !selectionEnabled
          },
          /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-sector-top" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-sector-id" }, isSel ? "✓" : "", "#", sector.index), covered ? /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-sector-fw", "aria-hidden": "true" }) : null),
          /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-sector-size" }, fmtSectorSize(sector.size))
        );
      })));
    })), /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-erase-panel" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-erase-info", "aria-live": "polite" }, selectionSummary.count === 0 ? /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-hint" }, "点击上方扇区可多选要擦除的扇区（选中后才会启用“擦除所选扇区”）。") : selectionSummary.bankKeys.length > 1 ? /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-field-error" }, "已跨 ", selectionSummary.bankKeys.length, " 个存储体选择 ", selectionSummary.count, " 个扇区；一次只能擦除一个存储体的扇区，请清除其他存储体的选择。") : /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-erase-selection" }, "已选 ", /* @__PURE__ */ import_react3.default.createElement("strong", null, selectionSummary.count), " 个扇区 · 共 ", /* @__PURE__ */ import_react3.default.createElement("strong", null, fmtBytes(selectionSummary.bytes)), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-erase-selection-scope" }, "存储体 ", selectionSummary.bankKeys[0], "：", formatIndexRanges(selected[selectionSummary.bankKeys[0]] || [], "#")))), /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-erase-buttons" }, /* @__PURE__ */ import_react3.default.createElement(
      "button",
      {
        type: "button",
        className: "mcu-btn mcu-btn-sm",
        onClick: () => setSelected({}),
        disabled: selectionSummary.count === 0 || !selectionEnabled
      },
      "清除选择"
    ), /* @__PURE__ */ import_react3.default.createElement(
      "button",
      {
        type: "button",
        className: "mcu-btn mcu-btn-danger-outline",
        onClick: handleEraseSelected,
        disabled: !canEraseSelected || creatingPlan,
        title: selectionSummary.bankKeys.length > 1 ? "一次只能擦除一个存储体的扇区" : !connected ? "请先连接目标" : activeOperation ? "硬件操作进行中" : ""
      },
      "擦除所选扇区"
    ), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-btn-sep", "aria-hidden": "true" }), /* @__PURE__ */ import_react3.default.createElement(
      "button",
      {
        type: "button",
        className: "mcu-btn mcu-btn-danger",
        onClick: handleEraseChip,
        disabled: !canEraseChip,
        title: activeOperation ? "硬件操作进行中" : "生成全片擦除计划，随后需要在确认框中再次确认"
      },
      creatingKind === "erase-chip" ? "正在生成计划…" : "全片擦除"
    ))), /* @__PURE__ */ import_react3.default.createElement("p", { className: "mcu-hint" }, "擦除不可恢复。点击按钮只会生成操作计划，必须在确认对话框中再次确认后才会执行；一次只能执行一个硬件操作。"))), /* @__PURE__ */ import_react3.default.createElement("section", { className: "mcu-card", "aria-labelledby": "mcu-prog-title" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-card-head" }, /* @__PURE__ */ import_react3.default.createElement("h2", { id: "mcu-prog-title", className: "mcu-h2" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-kicker" }, "PROGRAM"), " 烧录并校验"), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-hint" }, "先生成计划，确认后再执行")), /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-option-grid" }, /* @__PURE__ */ import_react3.default.createElement("fieldset", { className: "mcu-fieldset", disabled: !connected || Boolean(activeOperation) || creatingPlan }, /* @__PURE__ */ import_react3.default.createElement("legend", null, "擦除模式"), /* @__PURE__ */ import_react3.default.createElement("label", { className: `mcu-option${eraseMode === "auto" ? " is-checked" : ""}` }, /* @__PURE__ */ import_react3.default.createElement(
      "input",
      {
        type: "radio",
        name: "mcu-erase-mode",
        value: "auto",
        checked: eraseMode === "auto",
        onChange: () => setEraseMode("auto")
      }
    ), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-body" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-title" }, "按需擦除相关扇区 ", /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-pill is-recommended" }, "默认")), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-desc" }, "只擦除固件加载段覆盖的扇区，由服务端在生成计划时计算范围。"))), /* @__PURE__ */ import_react3.default.createElement("label", { className: `mcu-option${eraseMode === "chip" ? " is-checked is-danger" : ""}` }, /* @__PURE__ */ import_react3.default.createElement(
      "input",
      {
        type: "radio",
        name: "mcu-erase-mode",
        value: "chip",
        checked: eraseMode === "chip",
        onChange: () => setEraseMode("chip")
      }
    ), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-body" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-title" }, "先全片擦除"), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-desc" }, "写入前擦除固件涉及的整个 Flash 存储体，耗时更长，也会清除该存储体内的其他数据。")))), /* @__PURE__ */ import_react3.default.createElement("fieldset", { className: "mcu-fieldset", disabled: !connected || Boolean(activeOperation) || creatingPlan }, /* @__PURE__ */ import_react3.default.createElement("legend", null, "写入后的复位方式"), /* @__PURE__ */ import_react3.default.createElement("label", { className: `mcu-option${resetAfter === "run" ? " is-checked" : ""}` }, /* @__PURE__ */ import_react3.default.createElement(
      "input",
      {
        type: "radio",
        name: "mcu-reset-after",
        value: "run",
        checked: resetAfter === "run",
        onChange: () => setResetAfter("run")
      }
    ), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-body" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-title" }, "复位后运行 ", /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-pill" }, "默认")), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-desc" }, "校验通过后复位并运行新固件。"))), /* @__PURE__ */ import_react3.default.createElement("label", { className: `mcu-option${resetAfter === "halt" ? " is-checked" : ""}` }, /* @__PURE__ */ import_react3.default.createElement("input", { type: "radio", name: "mcu-reset-after", value: "halt", checked: resetAfter === "halt", onChange: () => setResetAfter("halt") }), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-body" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-title" }, "复位后暂停"), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-desc" }, "复位后停住内核，便于马上到“内核”页检查寄存器与内存。"))), /* @__PURE__ */ import_react3.default.createElement("label", { className: `mcu-option${resetAfter === "none" ? " is-checked" : ""}` }, /* @__PURE__ */ import_react3.default.createElement("input", { type: "radio", name: "mcu-reset-after", value: "none", checked: resetAfter === "none", onChange: () => setResetAfter("none") }), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-body" }, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-title" }, "不复位"), /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-option-desc" }, "写入并校验后不自动复位（内核保持暂停）。"))))), planError ? /* @__PURE__ */ import_react3.default.createElement(Notice, { tone: "error", title: "无法生成操作计划" }, planError, /* @__PURE__ */ import_react3.default.createElement("div", null, "没有执行任何写入。请修正后重新点击按钮生成新计划并确认。")) : null, /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-program-foot" }, /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-program-target" }, image && !image.requiresBaseAddress ? /* @__PURE__ */ import_react3.default.createElement("span", null, "将烧录 ", /* @__PURE__ */ import_react3.default.createElement("strong", null, image.name), connected && target?.name ? /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, " 到 ", /* @__PURE__ */ import_react3.default.createElement("code", null, target.name)) : null, /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-hint" }, " · ", image.segments?.length || 0, " 个加载段 · ", fmtBytes(image.totalBytes))) : /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-hint" }, "选择并解析固件后，可在这里生成烧录计划。")), /* @__PURE__ */ import_react3.default.createElement("div", { className: "mcu-program-action" }, !canProgram && programBlockReason && !creatingPlan ? /* @__PURE__ */ import_react3.default.createElement("span", { className: "mcu-hint mcu-program-block" }, programBlockReason) : null, /* @__PURE__ */ import_react3.default.createElement(
      "button",
      {
        type: "button",
        className: "mcu-btn mcu-btn-primary mcu-btn-lg",
        onClick: handleProgram,
        disabled: !canProgram,
        "aria-busy": creatingPlan ? "true" : void 0,
        title: programBlockReason || "生成烧录计划，随后在确认对话框再次确认"
      },
      creatingKind === "program" ? /* @__PURE__ */ import_react3.default.createElement(import_react3.default.Fragment, null, /* @__PURE__ */ import_react3.default.createElement(Spinner, null), " 正在生成计划…") : "烧录并校验"
    ))), eraseMode === "chip" ? /* @__PURE__ */ import_react3.default.createElement(Notice, { tone: "warn" }, "已选择“先全片擦除”：确认对话框会列出将被整片擦除的 Flash 存储体，执行后这些存储体内的所有数据都会丢失。") : null));
  }

  // client/src/MemoryTab.jsx
  var import_react4 = __toESM(__require("react"), 1);
  var PAGE_SIZE = 256;
  function buildHexRows(bytes, baseAddress) {
    const rows = [];
    for (let off = 0; off < bytes.length; off += 16) {
      const chunk = bytes.subarray(off, off + 16);
      let hex = "";
      for (let i = 0; i < 16; i += 1) {
        hex += i < chunk.length ? chunk[i].toString(16).padStart(2, "0").toUpperCase() : "  ";
        if (i === 7) hex += " ";
        if (i < 15) hex += " ";
      }
      let ascii = "";
      for (let i = 0; i < chunk.length; i += 1) {
        const b = chunk[i];
        ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : ".";
      }
      rows.push({ key: baseAddress + off, addr: hexPlain(baseAddress + off), hex, ascii });
    }
    return rows;
  }
  function MemoryTab({ snapshot, api, online }) {
    const connection = snapshot.connection || {};
    const status = connection.status || "disconnected";
    const connected = status === "ready";
    const activeOperation = snapshot.activeOperation || null;
    const limits = snapshot.limits || {};
    const maxReadBytes = Number.isFinite(limits.maxReadBytes) ? limits.maxReadBytes : 65536;
    const maxWriteBytes = Number.isFinite(limits.maxWriteBytes) ? limits.maxWriteBytes : 4096;
    const target = connection.target || null;
    const flashBanks = Array.isArray(connection.flashBanks) ? connection.flashBanks : [];
    const [addressInput, setAddressInput] = (0, import_react4.useState)(() => {
      const base = flashBanks.length > 0 && Number.isFinite(flashBanks[0].base) ? flashBanks[0].base : 134217728;
      return fmtHex(base);
    });
    const addrTouchedRef = (0, import_react4.useRef)(false);
    const [lengthInput, setLengthInput] = (0, import_react4.useState)("256");
    const [reading, setReading] = (0, import_react4.useState)(false);
    const readingRef = (0, import_react4.useRef)(false);
    const [readError, setReadError] = (0, import_react4.useState)(null);
    const [dump, setDump] = (0, import_react4.useState)(null);
    const [page, setPage] = (0, import_react4.useState)(0);
    const downloadRef = (0, import_react4.useRef)(null);
    const [writeAddress, setWriteAddress] = (0, import_react4.useState)("");
    const [writeWidth, setWriteWidth] = (0, import_react4.useState)("8");
    const [writeValue, setWriteValue] = (0, import_react4.useState)("");
    const [writeError, setWriteError] = (0, import_react4.useState)(null);
    const [creatingWrite, setCreatingWrite] = (0, import_react4.useState)(false);
    const creatingWriteRef = (0, import_react4.useRef)(false);
    const flashBase = flashBanks.length > 0 && Number.isFinite(flashBanks[0].base) ? flashBanks[0].base : null;
    (0, import_react4.useEffect)(() => {
      if (!addrTouchedRef.current && flashBase !== null) setAddressInput(fmtHex(flashBase));
    }, [flashBase]);
    const addrParsed = parseAddressInput(addressInput);
    const lengthRaw = String(lengthInput).trim();
    const lengthNum = /^\d+$/.test(lengthRaw) ? Number(lengthRaw) : NaN;
    const lengthOk = Number.isInteger(lengthNum) && lengthNum >= 1 && lengthNum <= maxReadBytes;
    const lengthError = !lengthOk ? `长度需为 1–${fmtInt(maxReadBytes)} 之间的整数（字节）。` : "";
    const readBlockedReason = !connected ? "连接目标后才能读取内存。" : !online ? "状态同步中断，恢复后才能读取。" : activeOperation ? "硬件操作进行中，请等待完成或取消。" : "";
    const canRead = connected && online && !activeOperation && !reading && addrParsed.ok && lengthOk;
    async function handleRead(event) {
      event.preventDefault();
      if (readingRef.current) return;
      if (!connected || !online || activeOperation) return;
      if (!addrParsed.ok || !lengthOk) return;
      readingRef.current = true;
      setReading(true);
      setReadError(null);
      try {
        const res = await api.post("/memory/read", { address: addrParsed.value, length: lengthNum });
        if (!res.ok) {
          setReadError(res.error.message);
          return;
        }
        const data = res.data && res.data.data;
        if (!data || typeof data.base64 !== "string") {
          setReadError("服务端响应缺少读取数据。");
          return;
        }
        let bytes;
        try {
          bytes = base64ToBytes(data.base64);
        } catch {
          setReadError("服务端返回的 base64 读取数据无法解码。");
          return;
        }
        setDump({
          address: Number.isFinite(data.address) ? data.address : addrParsed.value,
          bytes
        });
        setPage(0);
      } catch (error) {
        setReadError(error && error.message || "读取内存失败。");
      } finally {
        readingRef.current = false;
        setReading(false);
      }
    }
    const pageCount = dump ? Math.max(1, Math.ceil(dump.bytes.length / PAGE_SIZE)) : 0;
    const safePage = pageCount > 0 ? Math.min(Math.max(0, page), pageCount - 1) : 0;
    const pageOffset = safePage * PAGE_SIZE;
    const pageBytes = (0, import_react4.useMemo)(
      () => dump ? dump.bytes.subarray(pageOffset, pageOffset + PAGE_SIZE) : new Uint8Array(0),
      [dump, pageOffset]
    );
    const pageAddress = dump ? dump.address + pageOffset : 0;
    const rows = (0, import_react4.useMemo)(() => buildHexRows(pageBytes, pageAddress), [pageBytes, pageAddress]);
    function handleDownload() {
      if (!dump || !downloadRef.current) return;
      const blob = new Blob([dump.bytes], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const anchor = downloadRef.current;
      anchor.href = url;
      anchor.download = `memory-${fmtHex(dump.address)}-${dump.bytes.length}B.bin`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
    const writeAddrParsed = parseAddressInput(writeAddress);
    const writeEmpty = !String(writeValue).trim();
    let writeBytes = null;
    let writeValueError = "";
    if (!writeEmpty) {
      if (writeWidth === "raw") {
        const parsed = parseHexBytes(writeValue);
        if (parsed.ok) {
          if (parsed.bytes.length > maxWriteBytes) {
            writeValueError = `一次最多写入 ${fmtInt(maxWriteBytes)} 字节（当前 ${fmtInt(parsed.bytes.length)} 字节）。`;
          } else {
            writeBytes = parsed.bytes;
          }
        } else {
          writeValueError = parsed.error || "十六进制字节无效。";
        }
      } else {
        const bits = Number(writeWidth);
        const max = bits === 32 ? 4294967295 : Math.pow(2, bits) - 1;
        const parsed = parseUintInput(writeValue, max);
        if (parsed.ok) writeBytes = leBytes(parsed.value, bits);
        else writeValueError = parsed.error || "数值无效。";
      }
    }
    let writeAddrError = "";
    if (!writeAddress.trim()) writeAddrError = "";
    else if (!writeAddrParsed.ok) writeAddrError = writeAddrParsed.error;
    else if (writeBytes && writeAddrParsed.value + writeBytes.length - 1 > 4294967295) {
      writeAddrError = "写入范围超过 32 位地址空间。";
    }
    let flashOverlapBank = null;
    if (writeAddrParsed.ok && writeBytes && !writeAddrError) {
      const start = writeAddrParsed.value;
      const end = start + writeBytes.length - 1;
      flashOverlapBank = flashBanks.find((bank) => start <= bank.base + bank.size - 1 && end >= bank.base) || null;
    }
    let writeLockReason = "";
    if (!connected) writeLockReason = "写入需要已连接目标并暂停内核。";
    else if (!online) writeLockReason = "状态同步中断，恢复后才能写入。";
    else if (activeOperation) writeLockReason = "硬件操作进行中，请等待完成或取消。";
    else if (!target || target.state !== "halted") {
      writeLockReason = `写入需要内核处于暂停状态（当前：${target ? coreStateLabel(target.state) : "状态未知"}）。请先到“内核”页暂停内核。`;
    }
    const writeLocked = Boolean(writeLockReason);
    const writeFormOk = !writeLocked && writeAddrParsed.ok && Boolean(writeBytes) && !writeAddrError && !flashOverlapBank;
    const canCreateWritePlan = writeFormOk && !creatingWrite;
    async function handleWrite() {
      if (creatingWriteRef.current || !canCreateWritePlan) return;
      creatingWriteRef.current = true;
      setCreatingWrite(true);
      setWriteError(null);
      try {
        const res = await api.requestPlan({ type: "memory-write", address: writeAddrParsed.value, bytes: writeBytes });
        if (!res.ok) setWriteError(res.error.message);
      } finally {
        creatingWriteRef.current = false;
        setCreatingWrite(false);
      }
    }
    const noFlashBanks = flashBanks.length === 0;
    const widthHint = writeWidth === "raw" ? "字节之间可用空格、逗号或冒号分隔，例如 DE AD BE EF；1–4096 字节。" : writeWidth === "8" ? "十进制或 0x 十六进制，例如 0x5A；按 1 字节写入。" : writeWidth === "16" ? "十进制或 0x 十六进制，例如 0x1234；自动按小端组成 2 字节。" : "十进制或 0x 十六进制，例如 0x12345678；自动按小端组成 4 字节。";
    return /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, /* @__PURE__ */ import_react4.default.createElement("section", { className: "mcu-card", "aria-labelledby": "mcu-mem-read-title" }, /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-card-head" }, /* @__PURE__ */ import_react4.default.createElement("h2", { id: "mcu-mem-read-title", className: "mcu-h2" }, /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-kicker" }, "MEM READ"), " 读取内存"), /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-hint" }, "1–", fmtInt(maxReadBytes), " 字节 · 每页 ", PAGE_SIZE, " 字节")), /* @__PURE__ */ import_react4.default.createElement("form", { className: "mcu-mem-form", onSubmit: handleRead, noValidate: true }, /* @__PURE__ */ import_react4.default.createElement("label", { className: "mcu-field" }, /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-label" }, "起始地址"), /* @__PURE__ */ import_react4.default.createElement(
      "input",
      {
        className: "mcu-input mcu-mono",
        type: "text",
        value: addressInput,
        onChange: (event) => {
          addrTouchedRef.current = true;
          setAddressInput(event.target.value);
        },
        placeholder: "0x08000000",
        spellCheck: false,
        autoComplete: "off",
        disabled: reading,
        "aria-invalid": !addrParsed.ok ? "true" : void 0,
        "aria-describedby": !addrParsed.ok ? "mcu-mem-addr-error" : void 0
      }
    ), !addrParsed.ok ? /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-error", id: "mcu-mem-addr-error", role: "alert" }, addrParsed.error) : /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-hint" }, "默认取 Flash 起始地址或 0x08000000；可输入 0x… 或十进制。")), /* @__PURE__ */ import_react4.default.createElement("label", { className: "mcu-field mcu-field-narrow" }, /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-label" }, "长度（字节）"), /* @__PURE__ */ import_react4.default.createElement(
      "input",
      {
        className: "mcu-input mcu-mono",
        type: "number",
        inputMode: "numeric",
        min: 1,
        max: maxReadBytes,
        step: 1,
        value: lengthInput,
        onChange: (event) => setLengthInput(event.target.value),
        disabled: reading,
        "aria-invalid": !lengthOk ? "true" : void 0,
        "aria-describedby": !lengthOk ? "mcu-mem-len-error" : void 0
      }
    ), lengthError ? /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-error", id: "mcu-mem-len-error", role: "alert" }, lengthError) : /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-hint" }, "按 16 字节一行显示，可分页。")), /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-field mcu-field-action" }, /* @__PURE__ */ import_react4.default.createElement(
      "button",
      {
        type: "submit",
        className: "mcu-btn mcu-btn-primary",
        disabled: !canRead,
        "aria-busy": reading ? "true" : void 0,
        title: readBlockedReason || (!addrParsed.ok ? "请修正起始地址" : !lengthOk ? "请修正读取长度" : "读取目标内存")
      },
      reading ? /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, /* @__PURE__ */ import_react4.default.createElement(Spinner, null), " 读取中…") : "读取内存"
    ))), readBlockedReason && !reading ? /* @__PURE__ */ import_react4.default.createElement(Notice, { tone: "info" }, readBlockedReason) : null, reading ? /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-inline-status", role: "status" }, /* @__PURE__ */ import_react4.default.createElement(Spinner, null), " 正在读取 ", fmtHex(addrParsed.value), " 起 ", fmtInt(lengthNum), " 字节…") : null, readError ? /* @__PURE__ */ import_react4.default.createElement(Notice, { tone: "error", title: "读取内存失败" }, readError) : null, dump ? /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-dump" }, /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-dump-head" }, /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-dump-range" }, "已读取 ", /* @__PURE__ */ import_react4.default.createElement("strong", null, fmtInt(dump.bytes.length)), " 字节", /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-dim" }, " · "), /* @__PURE__ */ import_react4.default.createElement("code", null, fmtHex(dump.address)), "–", /* @__PURE__ */ import_react4.default.createElement("code", null, fmtHex(dump.address + dump.bytes.length - 1))), /* @__PURE__ */ import_react4.default.createElement("button", { type: "button", className: "mcu-btn mcu-btn-sm", onClick: handleDownload }, "下载原始 .bin"), /* @__PURE__ */ import_react4.default.createElement("a", { ref: downloadRef, className: "mcu-download-anchor", tabIndex: -1, "aria-hidden": "true", hidden: true }, "下载")), pageCount > 1 ? /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-pager", role: "group", "aria-label": "十六进制转储分页" }, /* @__PURE__ */ import_react4.default.createElement(
      "button",
      {
        type: "button",
        className: "mcu-btn mcu-btn-sm",
        onClick: () => setPage(Math.max(0, safePage - 1)),
        disabled: safePage <= 0,
        "aria-label": "上一页"
      },
      "← 上一页"
    ), /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-pager-info", "aria-live": "polite" }, "第 ", /* @__PURE__ */ import_react4.default.createElement("strong", null, safePage + 1), " / ", pageCount, " 页", /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-dim" }, " · 当前范围 "), /* @__PURE__ */ import_react4.default.createElement("code", null, fmtHex(pageAddress)), "–", /* @__PURE__ */ import_react4.default.createElement("code", null, fmtHex(pageAddress + pageBytes.length - 1))), /* @__PURE__ */ import_react4.default.createElement(
      "button",
      {
        type: "button",
        className: "mcu-btn mcu-btn-sm",
        onClick: () => setPage(Math.min(pageCount - 1, safePage + 1)),
        disabled: safePage >= pageCount - 1,
        "aria-label": "下一页"
      },
      "下一页 →"
    ), /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-hint" }, "每页 ", PAGE_SIZE, " 字节")) : /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-pager is-single" }, /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-pager-info" }, "当前范围 ", /* @__PURE__ */ import_react4.default.createElement("code", null, fmtHex(pageAddress)), "–", /* @__PURE__ */ import_react4.default.createElement("code", null, fmtHex(pageAddress + pageBytes.length - 1)), /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-dim" }, " · 共 ", dump.bytes.length, " 字节", dump.bytes.length < PAGE_SIZE ? "（不足一页）" : ""))), /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-hexdump-wrap" }, /* @__PURE__ */ import_react4.default.createElement(
      "div",
      {
        className: "mcu-hexdump",
        role: "region",
        "aria-label": `内存十六进制转储：${fmtHex(pageAddress)} 到 ${fmtHex(pageAddress + Math.max(0, pageBytes.length - 1))}`,
        tabIndex: 0
      },
      /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-hexdump-head", "aria-hidden": "true" }, /* @__PURE__ */ import_react4.default.createElement("span", null, "地址"), /* @__PURE__ */ import_react4.default.createElement("span", null, "十六进制字节（16 / 行）"), /* @__PURE__ */ import_react4.default.createElement("span", null, "ASCII")),
      rows.map((row) => /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-hex-row", key: row.key }, /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-hex-addr" }, row.addr), /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-hex-bytes" }, row.hex), /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-hex-ascii" }, `|${row.ascii}|`)))
    )), /* @__PURE__ */ import_react4.default.createElement("p", { className: "mcu-hint" }, "每行 16 字节：地址 + 十六进制字节 + ASCII（不可打印字符显示为 .）。下载得到的是本次读取的原始字节（", fmtBytes(dump.bytes.length), "）。")) : /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-empty" }, "尚无读取结果。输入起始地址与长度后点击“读取内存”；成功后可以分页查看十六进制与 ASCII，并下载原始 .bin。")), /* @__PURE__ */ import_react4.default.createElement("details", { className: "mcu-card mcu-write" }, /* @__PURE__ */ import_react4.default.createElement("summary", { className: "mcu-write-summary" }, /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-h2 mcu-h2-inline" }, /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-kicker" }, "MEM WRITE"), " 写入内存（高级）"), /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-hint" }, "默认收起 · 仅已连接且内核暂停时可用")), /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-write-body" }, writeLocked ? /* @__PURE__ */ import_react4.default.createElement(Notice, { tone: "warn", title: "当前不能写入内存" }, writeLockReason) : /* @__PURE__ */ import_react4.default.createElement(Notice, { tone: "warn", title: "不要用原始写入烧录 Flash" }, "原始内存写入只适用于 RAM 或外设寄存器。若地址落在已知 Flash 存储体内，服务端会拒绝计划；烧录固件请使用“烧录”页。", noFlashBanks ? " 当前目标未报告 Flash 存储体，服务端仍会自行校验。" : ""), /* @__PURE__ */ import_react4.default.createElement("fieldset", { className: "mcu-write-fields", disabled: writeLocked || creatingWrite }, /* @__PURE__ */ import_react4.default.createElement("legend", { className: "sr-only" }, "内存写入参数"), /* @__PURE__ */ import_react4.default.createElement("label", { className: "mcu-field" }, /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-label" }, "写入地址"), /* @__PURE__ */ import_react4.default.createElement(
      "input",
      {
        className: "mcu-input mcu-mono",
        type: "text",
        value: writeAddress,
        onChange: (event) => {
          setWriteAddress(event.target.value);
          setWriteError(null);
        },
        placeholder: "例如 0x20000000",
        spellCheck: false,
        autoComplete: "off",
        "aria-invalid": Boolean(writeAddrError) || Boolean(flashOverlapBank) ? "true" : void 0,
        "aria-describedby": writeAddrError || flashOverlapBank ? "mcu-write-addr-error" : void 0
      }
    ), writeAddrError ? /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-error", id: "mcu-write-addr-error", role: "alert" }, writeAddrError) : flashOverlapBank ? /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-error", id: "mcu-write-addr-error", role: "alert" }, "该地址范围落在 Flash 存储体 ", flashOverlapBank.index, "（", fmtHex(flashOverlapBank.base), "–", fmtHex(flashOverlapBank.base + flashOverlapBank.size - 1), "）内。 不要用原始写入烧 Flash，请改用“烧录”页。") : /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-hint" }, "0x 开头的十六进制地址或十进制整数。")), /* @__PURE__ */ import_react4.default.createElement("label", { className: "mcu-field mcu-field-narrow" }, /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-label" }, "数据宽度"), /* @__PURE__ */ import_react4.default.createElement(
      "select",
      {
        className: "mcu-input",
        value: writeWidth,
        onChange: (event) => {
          setWriteWidth(event.target.value);
          setWriteError(null);
        }
      },
      /* @__PURE__ */ import_react4.default.createElement("option", { value: "8" }, "8 位（1 字节）"),
      /* @__PURE__ */ import_react4.default.createElement("option", { value: "16" }, "16 位（小端，2 字节）"),
      /* @__PURE__ */ import_react4.default.createElement("option", { value: "32" }, "32 位（小端，4 字节）"),
      /* @__PURE__ */ import_react4.default.createElement("option", { value: "raw" }, "原始十六进制字节")
    ), /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-hint" }, writeWidth === "raw" ? "直接输入要写入的字节序列。" : "数值会自动转换成小端字节序。")), /* @__PURE__ */ import_react4.default.createElement("label", { className: "mcu-field mcu-field-wide" }, /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-label" }, writeWidth === "raw" ? "十六进制字节" : "数值"), /* @__PURE__ */ import_react4.default.createElement(
      "input",
      {
        className: "mcu-input mcu-mono",
        type: "text",
        value: writeValue,
        onChange: (event) => {
          setWriteValue(event.target.value);
          setWriteError(null);
        },
        placeholder: writeWidth === "raw" ? "DE AD BE EF" : writeWidth === "8" ? "例如 0x5A" : writeWidth === "16" ? "例如 0x1234" : "例如 0x12345678",
        spellCheck: false,
        autoComplete: "off",
        "aria-invalid": Boolean(writeValueError) ? "true" : void 0,
        "aria-describedby": writeValueError || writeBytes ? "mcu-write-value-msg" : void 0
      }
    ), writeValueError ? /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-error", id: "mcu-write-value-msg", role: "alert" }, writeValueError) : writeBytes ? /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-hint", id: "mcu-write-value-msg" }, "将写入 ", /* @__PURE__ */ import_react4.default.createElement("strong", null, writeBytes.length), " 字节", writeWidth !== "raw" ? "（小端）" : "", "：", /* @__PURE__ */ import_react4.default.createElement("code", { className: "mcu-inline-hex" }, bytesToHexPreview(writeBytes, 24))) : /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-field-hint" }, widthHint))), writeError ? /* @__PURE__ */ import_react4.default.createElement(Notice, { tone: "error", title: "无法生成内存写入计划" }, writeError, /* @__PURE__ */ import_react4.default.createElement("div", null, "没有写入任何字节。请修正后重新点击按钮生成新计划并确认。")) : null, /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-program-foot" }, /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-program-target" }, writeBytes && writeAddrParsed.ok && !writeAddrError && !flashOverlapBank ? /* @__PURE__ */ import_react4.default.createElement("span", null, "将向 ", /* @__PURE__ */ import_react4.default.createElement("code", null, fmtHex(writeAddrParsed.value)), " 写入 ", writeBytes.length, " 字节", /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-hint" }, " · 生成计划 → 确认 → 写入并回读校验")) : /* @__PURE__ */ import_react4.default.createElement("span", { className: "mcu-hint" }, writeLocked ? "写入控件暂不可用；请先连接目标并暂停内核。" : "填写地址与数值后，可生成写入计划并在确认对话框中查看完整字节。")), /* @__PURE__ */ import_react4.default.createElement("div", { className: "mcu-program-action" }, /* @__PURE__ */ import_react4.default.createElement(
      "button",
      {
        type: "button",
        className: "mcu-btn mcu-btn-primary",
        onClick: handleWrite,
        disabled: !canCreateWritePlan,
        "aria-busy": creatingWrite ? "true" : void 0,
        title: writeLocked ? writeLockReason : !writeFormOk ? "请填写有效的地址与数据" : "生成内存写入计划，随后在确认对话框再次确认"
      },
      creatingWrite ? /* @__PURE__ */ import_react4.default.createElement(import_react4.default.Fragment, null, /* @__PURE__ */ import_react4.default.createElement(Spinner, null), " 正在生成计划…") : "写入内存"
    ))))));
  }

  // client/src/CoreTab.jsx
  var import_react5 = __toESM(__require("react"), 1);
  var ACTIONS = [
    { action: "halt", label: "暂停", busy: "正在暂停…" },
    { action: "resume", label: "继续", busy: "正在继续…" },
    { action: "step", label: "单步", busy: "正在单步…" },
    { action: "reset-run", label: "复位并运行", busy: "正在复位并运行…" },
    { action: "reset-halt", label: "复位并暂停", busy: "正在复位并暂停…" },
    { action: "refresh", label: "刷新", busy: "正在刷新…" }
  ];
  function actionDisabledReason(action, { connected, online, activeOperation, busy, state, pending }) {
    if (!connected) return "请先连接目标。";
    if (!online) return "状态同步中断，恢复后才能操作。";
    if (activeOperation) return "硬件操作进行中，请等待完成或取消。";
    if (busy) return pending ? "正在等待上一个内核操作完成。" : "正在执行内核操作。";
    if (action === "step" && state !== "halted") {
      return state === "running" ? "单步需要先暂停内核。" : "内核状态未知；请先刷新或重新连接。";
    }
    if (action === "halt" && state === "halted") return "内核已经暂停。";
    if (action === "resume" && state === "running") return "内核已经在运行。";
    return "";
  }
  function CoreTab({ snapshot, api, online }) {
    const connection = snapshot.connection || {};
    const status = connection.status || "disconnected";
    const connected = status === "ready";
    const activeOperation = snapshot.activeOperation || null;
    const target = connection.target || null;
    const state = target && target.state ? target.state : "unknown";
    const registers = Array.isArray(target && target.registers) ? target.registers : [];
    const [pending, setPending] = (0, import_react5.useState)(null);
    const pendingRef = (0, import_react5.useRef)(null);
    const [feedback, setFeedback] = (0, import_react5.useState)(null);
    const busy = pending !== null;
    async function run(action) {
      if (pendingRef.current) return;
      const def = ACTIONS.find((a) => a.action === action);
      const reason = actionDisabledReason(action, { connected, online, activeOperation, busy, state, pending });
      if (reason) return;
      pendingRef.current = action;
      setPending(action);
      setFeedback(null);
      try {
        const res = await api.post("/core", { action });
        if (res.ok) {
          const nextState = res.data?.state?.connection?.target?.state;
          setFeedback({
            tone: "success",
            text: `${def ? def.label : action} 完成：内核${coreStateLabel(nextState)}。`
          });
          if (res.data && res.data.state) api.applyState(res.data.state);
        } else {
          setFeedback({
            tone: "error",
            text: `${def ? def.label : action} 失败（${res.error.code || "ERROR"}）：${res.error.message}`
          });
        }
      } finally {
        pendingRef.current = null;
        setPending(null);
      }
    }
    const showRegs = connected && state === "halted" && registers.length > 0;
    let regsEmpty = null;
    if (!connected) {
      regsEmpty = status === "error" ? "连接已失效、内核状态未知：旧寄存器已隐藏。请重新连接后再查看。" : "连接目标后可查看内核寄存器。";
    } else if (state === "running") {
      regsEmpty = "内核运行中，暂停后可查看寄存器。运行状态下不会展示或保留上一组寄存器。";
    } else if (state === "unknown" || !target) {
      regsEmpty = "内核状态未知，旧寄存器已隐藏。请点击“刷新”或重新连接后再读取。";
    } else if (registers.length === 0) {
      regsEmpty = "目标没有返回寄存器数据。可点击“刷新”重试，或重新连接目标。";
    }
    return /* @__PURE__ */ import_react5.default.createElement(import_react5.default.Fragment, null, connected && !online ? /* @__PURE__ */ import_react5.default.createElement(Notice, { tone: "warn" }, "状态同步中断，正在重试；恢复前内核操作不可用。") : null, /* @__PURE__ */ import_react5.default.createElement("section", { className: "mcu-card", "aria-labelledby": "mcu-core-title" }, /* @__PURE__ */ import_react5.default.createElement("div", { className: "mcu-card-head" }, /* @__PURE__ */ import_react5.default.createElement("h2", { id: "mcu-core-title", className: "mcu-h2" }, /* @__PURE__ */ import_react5.default.createElement("span", { className: "mcu-kicker" }, "CORE"), " 内核控制"), /* @__PURE__ */ import_react5.default.createElement("div", { className: "mcu-core-badge-row" }, /* @__PURE__ */ import_react5.default.createElement("span", { className: "mcu-hint" }, connected && target?.name ? /* @__PURE__ */ import_react5.default.createElement("code", null, target.name) : "未连接目标"), /* @__PURE__ */ import_react5.default.createElement("span", { className: `mcu-statebadge is-${connected ? coreStateTone(state) : "idle"}` }, /* @__PURE__ */ import_react5.default.createElement("span", { className: "mcu-dot", "aria-hidden": "true" }), connected ? coreStateLabel(state) : "未连接"))), /* @__PURE__ */ import_react5.default.createElement("div", { className: "mcu-core-buttons", role: "group", "aria-label": "内核操作" }, ACTIONS.map((def) => {
      const reason = actionDisabledReason(def.action, { connected, online, activeOperation, busy, state, pending });
      const isPending = pending === def.action;
      const isPrimaryState = def.action === "resume" && state === "halted";
      return /* @__PURE__ */ import_react5.default.createElement(
        "button",
        {
          key: def.action,
          type: "button",
          className: `mcu-btn${isPrimaryState ? " mcu-btn-primary" : def.action === "refresh" ? " mcu-btn-ghost" : ""}`,
          onClick: () => run(def.action),
          disabled: Boolean(reason),
          title: reason || `内核操作：${def.label}`,
          "aria-busy": isPending ? "true" : void 0
        },
        isPending ? /* @__PURE__ */ import_react5.default.createElement(import_react5.default.Fragment, null, /* @__PURE__ */ import_react5.default.createElement(Spinner, null), " ", def.busy) : def.label
      );
    })), !connected ? /* @__PURE__ */ import_react5.default.createElement("p", { className: "mcu-hint" }, status === "error" ? "连接已失效：请先到页面顶部重新连接；重新连接时 OpenOCD 会再次暂停内核并读取 Flash 与寄存器。" : "连接目标后可用：暂停、继续、单步、复位并运行、复位并暂停、刷新。") : /* @__PURE__ */ import_react5.default.createElement("p", { className: "mcu-hint" }, "单步仅在“已暂停”时可用；暂停/继续与当前状态不符时也会禁用。所有内核操作都会在读回结果后刷新上方状态。 断开连接时是否恢复目标运行可在页面顶部勾选。"), feedback ? /* @__PURE__ */ import_react5.default.createElement(Notice, { tone: feedback.tone === "success" ? "success" : "error" }, feedback.text) : null), /* @__PURE__ */ import_react5.default.createElement("section", { className: "mcu-card", "aria-labelledby": "mcu-regs-title" }, /* @__PURE__ */ import_react5.default.createElement("div", { className: "mcu-card-head" }, /* @__PURE__ */ import_react5.default.createElement("h2", { id: "mcu-regs-title", className: "mcu-h2" }, /* @__PURE__ */ import_react5.default.createElement("span", { className: "mcu-kicker" }, "REGISTERS"), " 寄存器"), /* @__PURE__ */ import_react5.default.createElement("span", { className: "mcu-hint" }, showRegs ? `${fmtInt(registers.length)} 个 · 来自 OpenOCD 的暂停快照` : "仅在已暂停且状态已知时显示")), showRegs ? /* @__PURE__ */ import_react5.default.createElement("div", { className: "mcu-table-scroll", tabIndex: 0, role: "region", "aria-label": "内核寄存器表" }, /* @__PURE__ */ import_react5.default.createElement("table", { className: "mcu-table mcu-reg-table" }, /* @__PURE__ */ import_react5.default.createElement("thead", null, /* @__PURE__ */ import_react5.default.createElement("tr", null, /* @__PURE__ */ import_react5.default.createElement("th", { scope: "col" }, "名称"), /* @__PURE__ */ import_react5.default.createElement("th", { scope: "col" }, "位宽"), /* @__PURE__ */ import_react5.default.createElement("th", { scope: "col" }, "十六进制值"))), /* @__PURE__ */ import_react5.default.createElement("tbody", null, registers.map((reg, i) => {
      const raw = String(reg?.name ?? "");
      const shown = registerDisplayName(raw);
      return /* @__PURE__ */ import_react5.default.createElement("tr", { key: `${raw}-${i}` }, /* @__PURE__ */ import_react5.default.createElement("th", { scope: "row", className: "mcu-reg-name", title: shown !== raw ? `原始名称：${raw}` : raw }, shown || "—"), /* @__PURE__ */ import_react5.default.createElement("td", null, Number.isFinite(reg?.bits) ? `${reg.bits} 位` : "—"), /* @__PURE__ */ import_react5.default.createElement("td", { className: "mcu-mono mcu-reg-value" }, formatRegisterHex(reg?.hex)));
    })))) : /* @__PURE__ */ import_react5.default.createElement("div", { className: "mcu-empty" }, regsEmpty)));
  }

  // client/src/LogTab.jsx
  var import_react6 = __toESM(__require("react"), 1);
  var LOCAL_LOG_LIMIT = 1500;
  var RENDER_WINDOW = 200;
  function levelLabel(level) {
    if (level === "error") return "错误";
    if (level === "warn") return "警告";
    return "信息";
  }
  function sourceLabel(source) {
    if (source === "openocd") return "OPENOCD";
    if (source === "operation") return "OPERATION";
    return "HOST";
  }
  function LogTab({ events, onClear, online }) {
    const [autoScroll, setAutoScroll] = (0, import_react6.useState)(true);
    const [onlyIssues, setOnlyIssues] = (0, import_react6.useState)(false);
    const [showAll, setShowAll] = (0, import_react6.useState)(false);
    const listRef = (0, import_react6.useRef)(null);
    const filtered = (0, import_react6.useMemo)(
      () => onlyIssues ? events.filter((e) => e.level === "warn" || e.level === "error") : events,
      [events, onlyIssues]
    );
    const hiddenCount = showAll ? 0 : Math.max(0, filtered.length - RENDER_WINDOW);
    const shown = (0, import_react6.useMemo)(
      () => hiddenCount > 0 ? filtered.slice(filtered.length - RENDER_WINDOW) : filtered,
      [filtered, hiddenCount]
    );
    const lastSeq = shown.length > 0 ? shown[shown.length - 1].seq : null;
    const issueCount = (0, import_react6.useMemo)(
      () => events.reduce((n, e) => n + (e.level === "warn" || e.level === "error" ? 1 : 0), 0),
      [events]
    );
    const openocdCount = (0, import_react6.useMemo)(() => events.reduce((n, e) => n + (e.source === "openocd" ? 1 : 0), 0), [events]);
    (0, import_react6.useEffect)(() => {
      if (!autoScroll) return;
      const el = listRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    }, [autoScroll, lastSeq, shown.length, onlyIssues]);
    function jumpToLatest() {
      setAutoScroll(true);
      const el = listRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    }
    return /* @__PURE__ */ import_react6.default.createElement("section", { className: "mcu-card mcu-log-card", "aria-labelledby": "mcu-log-title" }, /* @__PURE__ */ import_react6.default.createElement("div", { className: "mcu-card-head" }, /* @__PURE__ */ import_react6.default.createElement("h2", { id: "mcu-log-title", className: "mcu-h2" }, /* @__PURE__ */ import_react6.default.createElement("span", { className: "mcu-kicker" }, "LOG"), " 日志"), /* @__PURE__ */ import_react6.default.createElement("span", { className: "mcu-hint" }, "共 ", events.length, " 条 · 警告/错误 ", issueCount, " · OpenOCD ", openocdCount, events.length >= LOCAL_LOG_LIMIT ? ` · 已达本地上限 ${LOCAL_LOG_LIMIT} 条（仅保留最新）` : "")), /* @__PURE__ */ import_react6.default.createElement("div", { className: "mcu-log-tools" }, /* @__PURE__ */ import_react6.default.createElement("div", { className: "mcu-log-tools-left" }, /* @__PURE__ */ import_react6.default.createElement("label", { className: "mcu-check" }, /* @__PURE__ */ import_react6.default.createElement("input", { type: "checkbox", checked: autoScroll, onChange: (event) => setAutoScroll(event.target.checked) }), /* @__PURE__ */ import_react6.default.createElement("span", null, "自动滚动")), /* @__PURE__ */ import_react6.default.createElement("label", { className: "mcu-check" }, /* @__PURE__ */ import_react6.default.createElement("input", { type: "checkbox", checked: onlyIssues, onChange: (event) => setOnlyIssues(event.target.checked) }), /* @__PURE__ */ import_react6.default.createElement("span", null, "仅警告与错误")), !autoScroll ? /* @__PURE__ */ import_react6.default.createElement("button", { type: "button", className: "mcu-btn mcu-btn-sm mcu-btn-ghost", onClick: jumpToLatest }, "跳到最新") : null, hiddenCount > 0 ? /* @__PURE__ */ import_react6.default.createElement("button", { type: "button", className: "mcu-btn mcu-btn-sm mcu-btn-ghost", onClick: () => setShowAll(true) }, "显示更早的 ", hiddenCount, " 条") : null, showAll && filtered.length > RENDER_WINDOW ? /* @__PURE__ */ import_react6.default.createElement("button", { type: "button", className: "mcu-btn mcu-btn-sm mcu-btn-ghost", onClick: () => setShowAll(false) }, "仅显示最近 ", RENDER_WINDOW, " 条") : null), /* @__PURE__ */ import_react6.default.createElement("div", { className: "mcu-log-tools-right" }, /* @__PURE__ */ import_react6.default.createElement("span", { className: "mcu-log-live" }, /* @__PURE__ */ import_react6.default.createElement("span", { className: `mcu-dot ${online ? "is-live" : "is-offline"}`, "aria-hidden": "true" }), online ? "轮询中" : "状态同步中断"), /* @__PURE__ */ import_react6.default.createElement("button", { type: "button", className: "mcu-btn mcu-btn-sm", onClick: onClear, disabled: events.length === 0 }, "清空显示"))), /* @__PURE__ */ import_react6.default.createElement("p", { className: "mcu-hint mcu-log-note" }, "日志由 ", /* @__PURE__ */ import_react6.default.createElement("code", null, "/state?after=lastSeq"), " 增量轮询获得，按 seq 去重追加（本地上限 ", LOCAL_LOG_LIMIT, " 条）；“清空显示”只清除本页视图，不影响服务端保留的日志（最近 2000 条），也不会回退读取游标。 为保持界面流畅，默认只渲染最近 ", RENDER_WINDOW, " 条；更早的日志仍保留在本页内存中，可用“显示更早”查看。"), events.length === 0 ? /* @__PURE__ */ import_react6.default.createElement("div", { className: "mcu-empty" }, "暂无日志事件。连接、烧录、内核操作和 OpenOCD 输出都会显示在这里。") : shown.length === 0 ? /* @__PURE__ */ import_react6.default.createElement("div", { className: "mcu-empty" }, "当前没有警告或错误；取消勾选“仅警告与错误”可查看全部 ", events.length, " 条日志。") : /* @__PURE__ */ import_react6.default.createElement(
      "div",
      {
        className: "mcu-log-scroll",
        ref: listRef,
        tabIndex: 0,
        role: "region",
        "aria-label": "操作与 OpenOCD 日志列表"
      },
      shown.map((event, i) => {
        const level = event.level === "error" || event.level === "warn" ? event.level : "info";
        const source = event.source === "openocd" ? "openocd" : event.source === "operation" ? "operation" : "host";
        return /* @__PURE__ */ import_react6.default.createElement(
          "div",
          {
            key: `${event.seq}-${i}`,
            className: `mcu-log-row is-level-${level} is-source-${source}`,
            "data-seq": event.seq
          },
          /* @__PURE__ */ import_react6.default.createElement("span", { className: "mcu-log-time", title: `本地时间 ${fmtClock(event.time, true)}` }, fmtClock(event.time, true)),
          /* @__PURE__ */ import_react6.default.createElement("span", { className: "mcu-log-seq" }, "#", event.seq),
          /* @__PURE__ */ import_react6.default.createElement("span", { className: `mcu-log-level is-${level}` }, levelLabel(level)),
          /* @__PURE__ */ import_react6.default.createElement("span", { className: `mcu-log-source is-${source}` }, sourceLabel(source)),
          /* @__PURE__ */ import_react6.default.createElement("span", { className: "mcu-log-text" }, event.text),
          event.opId ? /* @__PURE__ */ import_react6.default.createElement("span", { className: "mcu-log-op", title: `操作 ${event.opId}` }, "op:", String(event.opId).slice(0, 8)) : null
        );
      })
    ), /* @__PURE__ */ import_react6.default.createElement("div", { className: "mcu-log-legend" }, /* @__PURE__ */ import_react6.default.createElement("span", null, /* @__PURE__ */ import_react6.default.createElement("i", { className: "mcu-log-swatch is-info", "aria-hidden": "true" }), "信息"), /* @__PURE__ */ import_react6.default.createElement("span", null, /* @__PURE__ */ import_react6.default.createElement("i", { className: "mcu-log-swatch is-warn", "aria-hidden": "true" }), "警告"), /* @__PURE__ */ import_react6.default.createElement("span", null, /* @__PURE__ */ import_react6.default.createElement("i", { className: "mcu-log-swatch is-error", "aria-hidden": "true" }), "错误"), /* @__PURE__ */ import_react6.default.createElement("span", null, /* @__PURE__ */ import_react6.default.createElement("i", { className: "mcu-log-swatch is-openocd", "aria-hidden": "true" }), "来自 OpenOCD 的原始输出"), onlyIssues ? /* @__PURE__ */ import_react6.default.createElement("span", { className: "mcu-hint" }, "筛选：仅警告与错误（", shown.length, " / ", events.length, "）") : null));
  }

  // client/src/App.jsx
  var LOCAL_LOG_LIMIT2 = 1500;
  var MAX_TOASTS = 4;
  var EMPTY_FORM = {
    probeChoice: "auto",
    manualSerial: "",
    targetConfig: "auto",
    transport: "swd",
    speedInput: ""
  };
  var TAB_IDS = ["flash", "memory", "core", "log"];
  var TAB_LABELS = { flash: "烧录", memory: "内存", core: "内核", log: "日志" };
  function StudioMark() {
    const pins = [];
    for (const x of [10.5, 14, 17.5]) {
      pins.push(/* @__PURE__ */ import_react7.default.createElement("line", { key: `t${x}`, x1: x, y1: "3", x2: x, y2: "7" }));
      pins.push(/* @__PURE__ */ import_react7.default.createElement("line", { key: `b${x}`, x1: x, y1: "21", x2: x, y2: "25" }));
      pins.push(/* @__PURE__ */ import_react7.default.createElement("line", { key: `l${x}`, x1: "3", y1: x, x2: "7", y2: x }));
      pins.push(/* @__PURE__ */ import_react7.default.createElement("line", { key: `r${x}`, x1: "21", y1: x, x2: "25", y2: x }));
    }
    return /* @__PURE__ */ import_react7.default.createElement("svg", { className: "mcu-mark", viewBox: "0 0 28 28", width: "26", height: "26", "aria-hidden": "true", focusable: "false" }, /* @__PURE__ */ import_react7.default.createElement("g", { stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round" }, pins), /* @__PURE__ */ import_react7.default.createElement("rect", { x: "7", y: "7", width: "14", height: "14", rx: "2.5", fill: "none", stroke: "currentColor", strokeWidth: "1.8" }), /* @__PURE__ */ import_react7.default.createElement(
      "path",
      {
        d: "M9.6 14h2.2l1.3-2.7 1.8 5.4 1.3-2.7h2.2",
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "1.6",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }
    ));
  }
  function App(props) {
    void props;
    const [snapshot, setSnapshot] = (0, import_react7.useState)(null);
    const snapshotRef = (0, import_react7.useRef)(null);
    const [events, setEvents] = (0, import_react7.useState)([]);
    const eventsSeqRef = (0, import_react7.useRef)(0);
    const seqRef = (0, import_react7.useRef)(0);
    const [pollError, setPollError] = (0, import_react7.useState)(null);
    const [online, setOnline] = (0, import_react7.useState)(true);
    const [toasts, setToasts] = (0, import_react7.useState)([]);
    const toastSeqRef = (0, import_react7.useRef)(0);
    const toastTimersRef = (0, import_react7.useRef)(/* @__PURE__ */ new Map());
    const [tab, setTab] = (0, import_react7.useState)("flash");
    const [busyKeys, setBusyKeys] = (0, import_react7.useState)({});
    const busyRef = (0, import_react7.useRef)({});
    const [confirm, setConfirm] = (0, import_react7.useState)(null);
    const confirmRef = (0, import_react7.useRef)(null);
    const [dialogBusy, setDialogBusy] = (0, import_react7.useState)(false);
    const [stalePlan, setStalePlan] = (0, import_react7.useState)(null);
    const [dismissedResultId, setDismissedResultId] = (0, import_react7.useState)(null);
    const [connectError, setConnectError] = (0, import_react7.useState)(null);
    const [envError, setEnvError] = (0, import_react7.useState)(null);
    const [resumeOnDisconnect, setResumeOnDisconnect] = (0, import_react7.useState)(true);
    const [form, setFormState] = (0, import_react7.useState)(EMPTY_FORM);
    const pokeRef = (0, import_react7.useRef)(null);
    const stateInitRef = (0, import_react7.useRef)(false);
    const lastResultSeenRef = (0, import_react7.useRef)(null);
    const tabRefs = (0, import_react7.useRef)({});
    const setForm = (0, import_react7.useCallback)((patch) => {
      setFormState((prev) => ({ ...prev, ...patch }));
    }, []);
    const markBusy = (0, import_react7.useCallback)((key, on) => {
      const next = { ...busyRef.current };
      if (on) next[key] = true;
      else delete next[key];
      busyRef.current = next;
      setBusyKeys(next);
    }, []);
    const dismissToast = (0, import_react7.useCallback)((id) => {
      const timer = toastTimersRef.current.get(id);
      if (timer) clearTimeout(timer);
      toastTimersRef.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);
    const addToast = (0, import_react7.useCallback)((kind, title, message) => {
      const id = ++toastSeqRef.current;
      setToasts((prev) => [...prev.slice(-(MAX_TOASTS - 1)), { id, kind: kind || "info", title, message: message || "" }]);
      const timer = setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, kind === "error" || kind === "warn" ? 9e3 : 4500);
      toastTimersRef.current.set(id, timer);
    }, []);
    (0, import_react7.useEffect)(() => {
      const timers = toastTimersRef.current;
      return () => {
        timers.forEach((timer) => clearTimeout(timer));
        timers.clear();
      };
    }, []);
    const applyState = (0, import_react7.useCallback)((next) => {
      if (!next || typeof next !== "object") return false;
      const cur = snapshotRef.current;
      if (cur && Number.isFinite(cur.revision) && Number.isFinite(next.revision) && next.revision < cur.revision) {
        return false;
      }
      if (cur === next) return false;
      snapshotRef.current = next;
      setSnapshot(next);
      if (!stateInitRef.current) {
        stateInitRef.current = true;
        lastResultSeenRef.current = next.lastResult ? next.lastResult.id : null;
      } else if (next.lastResult && next.lastResult.id !== lastResultSeenRef.current) {
        lastResultSeenRef.current = next.lastResult.id;
        const info = describeResult(next.lastResult);
        if (info) addToast(info.tone === "success" ? "success" : info.tone === "error" ? "error" : "warn", info.title, info.text);
      }
      return true;
    }, [addToast]);
    const appendEvents = (0, import_react7.useCallback)((incoming) => {
      if (!Array.isArray(incoming) || incoming.length === 0) return;
      const fresh = [];
      for (const ev of incoming) {
        if (!ev || !Number.isFinite(ev.seq)) continue;
        if (ev.seq > eventsSeqRef.current) {
          fresh.push(ev);
          eventsSeqRef.current = ev.seq;
        }
      }
      if (fresh.length === 0) return;
      setEvents((prev) => {
        const merged = prev.concat(fresh);
        return merged.length > LOCAL_LOG_LIMIT2 ? merged.slice(merged.length - LOCAL_LOG_LIMIT2) : merged;
      });
    }, []);
    const processPoll = (0, import_react7.useCallback)((data) => {
      if (!data || typeof data !== "object" || !data.state || typeof data.state !== "object") {
        throw new Error("服务返回的状态数据格式异常。");
      }
      appendEvents(data.events);
      applyState(data.state);
      const lastSeq = Number.isFinite(data.lastSeq) ? data.lastSeq : Number.isFinite(data.state.events?.lastSeq) ? data.state.events.lastSeq : null;
      if (lastSeq !== null && lastSeq > seqRef.current) seqRef.current = lastSeq;
    }, [appendEvents, applyState]);
    (0, import_react7.useEffect)(() => {
      let disposed = false;
      let timer = null;
      let controller = null;
      let busy = false;
      let wantImmediate = false;
      let retryDelay = 0;
      const clearTimer = () => {
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
      };
      const schedule = (ms) => {
        if (disposed) return;
        clearTimer();
        timer = setTimeout(() => {
          timer = null;
          void tick();
        }, ms);
      };
      async function tick() {
        if (disposed) return;
        if (busy) {
          wantImmediate = true;
          return;
        }
        busy = true;
        const ctrl = new AbortController();
        controller = ctrl;
        let nextDelay = 1e3;
        try {
          const data = await getState(seqRef.current, ctrl.signal);
          if (disposed) return;
          processPoll(data);
          setPollError(null);
          setOnline(true);
          retryDelay = 0;
          const st = data.state;
          const hot = Boolean(st.activeOperation) || st.connection?.status === "connecting" || st.connection?.status === "disconnecting";
          nextDelay = hot ? 300 : 1e3;
        } catch (error) {
          if (disposed || error && (error.name === "AbortError" || error.code === 20)) return;
          setPollError({ message: error && error.message || "状态请求失败。", code: error && error.code || "NETWORK" });
          setOnline(false);
          retryDelay = retryDelay === 0 ? 1500 : Math.min(Math.round(retryDelay * 1.8), 5e3);
          nextDelay = retryDelay;
        } finally {
          if (controller === ctrl) controller = null;
          busy = false;
          if (!disposed) {
            if (wantImmediate) {
              wantImmediate = false;
              schedule(0);
            } else {
              schedule(nextDelay);
            }
          }
        }
      }
      const poke = () => {
        if (disposed) return;
        wantImmediate = true;
        if (!busy) {
          wantImmediate = false;
          schedule(0);
        }
      };
      pokeRef.current = poke;
      schedule(0);
      return () => {
        disposed = true;
        clearTimer();
        if (controller) controller.abort();
        if (pokeRef.current === poke) pokeRef.current = null;
      };
    }, [processPoll]);
    const post = (0, import_react7.useCallback)(async (path, body) => {
      try {
        const data = await postApi(path, body === void 0 ? {} : body);
        return { ok: true, data };
      } catch (error) {
        if (error && error.name === "AbortError") {
          return { ok: false, error: { code: "ABORTED", message: "请求已取消。", network: false } };
        }
        return {
          ok: false,
          error: {
            code: error && error.code || "REQUEST_FAILED",
            message: error && error.message || "请求失败。",
            status: error && error.status || 0,
            details: error && error.details,
            network: Boolean(error && error.network)
          }
        };
      } finally {
        if (pokeRef.current) pokeRef.current();
      }
    }, []);
    const requestPlan = (0, import_react7.useCallback)(async (request2) => {
      const res = await post("/plans", request2);
      if (res.ok && res.data && res.data.plan && res.data.plan.id) {
        confirmRef.current = { plan: res.data.plan };
        setConfirm(confirmRef.current);
        setStalePlan(null);
        return { ok: true, plan: res.data.plan };
      }
      const error = res.ok ? { code: "INVALID_PLAN_RESPONSE", message: "服务端没有返回有效的操作计划。", network: false } : res.error;
      if (error.code === "PLAN_EXPIRED" || error.code === "PLAN_INVALID") {
        setStalePlan({ message: error.message, code: error.code, at: Date.now() });
      }
      return { ok: false, error };
    }, [post]);
    const closeConfirm = (0, import_react7.useCallback)(() => {
      if (busyRef.current.execute) return;
      confirmRef.current = null;
      setConfirm(null);
    }, []);
    async function executeConfirm() {
      const current = confirmRef.current;
      if (!current || !current.plan || busyRef.current.execute) return;
      const plan = current.plan;
      markBusy("execute", true);
      setDialogBusy(true);
      let res;
      try {
        res = await post("/plans/execute", { planId: plan.id });
      } finally {
        markBusy("execute", false);
        setDialogBusy(false);
      }
      confirmRef.current = null;
      setConfirm(null);
      if (res.ok) {
        setStalePlan(null);
        addToast("info", "操作已提交", "正在执行，可在页面顶部查看进度并取消。");
        return;
      }
      const err = res.error || { code: "REQUEST_FAILED", message: "请求失败。" };
      const unknown = Boolean(err.network) || err.code === "BAD_RESPONSE";
      const message = unknown ? `提交结果未知：${err.message} 请先查看顶部活动操作与状态，确认没有开始后再重新生成计划；不要立即重复提交。` : `计划未执行（${err.code || "ERROR"}）：${err.message}`;
      setStalePlan({ message, code: err.code, at: Date.now() });
      addToast("error", "操作计划未执行", err.message);
    }
    async function doRefreshEnv() {
      if (busyRef.current["env-refresh"]) return;
      markBusy("env-refresh", true);
      setEnvError(null);
      try {
        const res = await post("/environment/refresh", {});
        if (res.ok) {
          setEnvError(null);
          if (res.data && res.data.state) applyState(res.data.state);
        } else {
          setEnvError(res.error);
        }
      } finally {
        markBusy("env-refresh", false);
      }
    }
    async function doConnect(payload) {
      if (busyRef.current.connect) return;
      markBusy("connect", true);
      setConnectError(null);
      try {
        const res = await post("/connect", payload);
        if (res.ok) {
          setConnectError(null);
          if (res.data && res.data.state) applyState(res.data.state);
          const resolvedConfig = res.data?.state?.connection?.targetConfig || payload.targetConfig;
          const resolvedSpeed = res.data?.state?.connection?.speedKHz;
          const autoSpeed = payload.speedKHz === "auto" || res.data?.state?.connection?.speedMode === "auto";
          const speedText = autoSpeed ? Number.isFinite(resolvedSpeed) ? `自动速度 ${resolvedSpeed} kHz` : "自动速度" : `${payload.speedKHz} kHz`;
          addToast(
            "success",
            payload.targetConfig === "auto" ? "已自动识别并连接目标" : "已连接目标",
            `target/${resolvedConfig}.cfg · ${payload.transport.toUpperCase()} · ${speedText}`
          );
        } else {
          setConnectError(res.error);
        }
      } finally {
        markBusy("connect", false);
      }
    }
    async function doDisconnect() {
      if (busyRef.current.disconnect) return;
      const resume = resumeOnDisconnect !== false;
      markBusy("disconnect", true);
      try {
        const res = await post("/disconnect", { resume });
        if (res.ok) {
          if (res.data && res.data.state) applyState(res.data.state);
          addToast("info", "已断开探针", resume ? "手动断开前已恢复目标运行。" : "已断开，目标保持当前状态。");
        } else {
          addToast("error", "断开失败", res.error.message);
        }
      } finally {
        markBusy("disconnect", false);
      }
    }
    async function doCancel() {
      if (busyRef.current.cancel) return;
      const op = snapshotRef.current && snapshotRef.current.activeOperation;
      markBusy("cancel", true);
      try {
        const res = await post("/cancel", op ? { opId: op.id } : {});
        if (!res.ok) {
          addToast("error", "取消操作失败", res.error.message);
        }
      } finally {
        markBusy("cancel", false);
      }
    }
    const api = (0, import_react7.useMemo)(() => ({ post, applyState, requestPlan, addToast }), [post, applyState, requestPlan, addToast]);
    function clearLog() {
      setEvents([]);
    }
    function onTabKeyDown(event, id) {
      const index = TAB_IDS.indexOf(id);
      let next = -1;
      if (event.key === "ArrowRight") next = (index + 1) % TAB_IDS.length;
      else if (event.key === "ArrowLeft") next = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = TAB_IDS.length - 1;
      if (next < 0) return;
      event.preventDefault();
      const targetId = TAB_IDS[next];
      setTab(targetId);
      const node = tabRefs.current[targetId];
      if (node) node.focus();
    }
    if (!snapshot) {
      return /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-root mcu-boot", role: "main", "aria-label": "MCU 烧录调试工作台", "aria-busy": pollError ? void 0 : "true" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-boot-card" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-boot-mark" }, /* @__PURE__ */ import_react7.default.createElement(StudioMark, null)), pollError ? /* @__PURE__ */ import_react7.default.createElement(import_react7.default.Fragment, null, /* @__PURE__ */ import_react7.default.createElement("h1", null, "无法连接 MCU Studio 服务"), /* @__PURE__ */ import_react7.default.createElement("p", { className: "mcu-boot-msg", role: "alert" }, pollError.message), /* @__PURE__ */ import_react7.default.createElement("p", { className: "mcu-boot-hint" }, "请确认 dsh-mcu-studio 插件后端已启用并与页面同源。将自动按退避间隔重试（最长 5 秒），不会高频快速重试。"), /* @__PURE__ */ import_react7.default.createElement("button", { type: "button", className: "mcu-btn mcu-btn-primary", onClick: () => pokeRef.current && pokeRef.current() }, "立即重试")) : /* @__PURE__ */ import_react7.default.createElement(import_react7.default.Fragment, null, /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-inline-status" }, /* @__PURE__ */ import_react7.default.createElement(Spinner, { large: true }), " 正在连接 MCU Studio 本机服务…"), /* @__PURE__ */ import_react7.default.createElement("h1", null, "正在探测 OpenOCD 与调试探针…"), /* @__PURE__ */ import_react7.default.createElement("p", { className: "mcu-boot-hint" }, "正在读取环境与工作台状态，首次探测可能需要数秒，请稍候。"))));
    }
    const env = snapshot.environment || {};
    const connection = snapshot.connection || {};
    const status = connection.status || "disconnected";
    const target = connection.target || null;
    const activeOperation = snapshot.activeOperation || null;
    const lastResult = snapshot.lastResult || null;
    const limits = snapshot.limits || {};
    const connectedOrDisconnecting = status === "ready" || status === "disconnecting";
    const showSetup = !connectedOrDisconnecting;
    const idleSeconds = Number.isFinite(limits.idleReleaseSeconds) ? limits.idleReleaseSeconds : null;
    const probeText = connection.probe?.serial ? connection.probe.serial : connection.probe?.label || "自动选择";
    const disconnectingNow = Boolean(busyKeys.disconnect) || status === "disconnecting";
    const statusTone = connectionTone(status);
    const statusLabel = connectionLabel(status);
    const displaySpeed = connection.speedMode === "auto" ? Number.isFinite(connection.speedKHz) ? `自动 · ${fmtInt(connection.speedKHz)} kHz` : "自动速度" : `${fmtInt(connection.speedKHz)} kHz`;
    return /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-root", role: "main", "aria-label": "MCU 烧录调试工作台" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-sticky" }, /* @__PURE__ */ import_react7.default.createElement("header", { className: "mcu-header" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-brand" }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "mcu-brand-mark" }, /* @__PURE__ */ import_react7.default.createElement(StudioMark, null)), /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-brand-text" }, /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-title" }, "MCU 烧录调试"), /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-subtitle" }, "DAPLink · OpenOCD 本机工作台"))), /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-header-right" }, /* @__PURE__ */ import_react7.default.createElement("span", { className: `mcu-badge is-${statusTone}`, role: "status", "aria-label": `连接状态：${statusLabel}` }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "mcu-dot", "aria-hidden": "true" }), statusLabel), connectedOrDisconnecting ? /* @__PURE__ */ import_react7.default.createElement(import_react7.default.Fragment, null, /* @__PURE__ */ import_react7.default.createElement("label", { className: "mcu-check", title: "仅手动断开时生效：是否让已暂停的内核恢复运行；空闲自动释放总会恢复运行" }, /* @__PURE__ */ import_react7.default.createElement(
      "input",
      {
        type: "checkbox",
        checked: resumeOnDisconnect,
        onChange: (event) => setResumeOnDisconnect(event.target.checked),
        disabled: disconnectingNow
      }
    ), /* @__PURE__ */ import_react7.default.createElement("span", null, "手动断开时恢复目标运行")), /* @__PURE__ */ import_react7.default.createElement(
      "button",
      {
        type: "button",
        className: "mcu-btn mcu-btn-sm",
        onClick: doDisconnect,
        disabled: disconnectingNow || Boolean(activeOperation),
        title: activeOperation ? "硬件操作进行中；请先等待完成或取消，再断开连接。" : disconnectingNow ? "正在断开" : resumeOnDisconnect ? "断开探针（若内核暂停则先恢复运行）并释放 OpenOCD" : "断开探针并释放 OpenOCD（不改变目标当前运行状态）"
      },
      disconnectingNow ? /* @__PURE__ */ import_react7.default.createElement(import_react7.default.Fragment, null, /* @__PURE__ */ import_react7.default.createElement(Spinner, null), " 断开中…") : "断开连接"
    )) : null)), connectedOrDisconnecting ? /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-connbar", "aria-label": "当前连接摘要" }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "mcu-conn-item" }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "k" }, "探针"), /* @__PURE__ */ import_react7.default.createElement("code", { title: connection.probe?.label || "" }, probeText), connection.probe?.serial && connection.probe?.label && connection.probe.label !== connection.probe.serial ? /* @__PURE__ */ import_react7.default.createElement("span", { className: "mcu-dim mcu-conn-probe-label" }, " · ", connection.probe.label) : null), /* @__PURE__ */ import_react7.default.createElement("span", { className: "mcu-conn-item" }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "k" }, "目标"), /* @__PURE__ */ import_react7.default.createElement("code", null, connection.targetConfig || "—"), target?.name ? /* @__PURE__ */ import_react7.default.createElement("span", { className: "mcu-dim" }, " · ", target.name) : null), /* @__PURE__ */ import_react7.default.createElement("span", { className: "mcu-conn-item" }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "k" }, "接口 / 速度"), /* @__PURE__ */ import_react7.default.createElement("span", null, String(connection.transport || "swd").toUpperCase(), " · ", displaySpeed)), /* @__PURE__ */ import_react7.default.createElement("span", { className: "mcu-conn-item" }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "k" }, "内核"), /* @__PURE__ */ import_react7.default.createElement("span", { className: `mcu-statebadge is-${coreStateTone(target?.state)}` }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "mcu-dot", "aria-hidden": "true" }), coreStateLabel(target?.state))), /* @__PURE__ */ import_react7.default.createElement(
      "span",
      {
        className: "mcu-occupancy",
        title: "本工作台通过 OpenOCD 占用探针，其他调试软件此时无法使用。空闲超时会自动断开并恢复目标运行。"
      },
      /* @__PURE__ */ import_react7.default.createElement("span", { className: "mcu-occupancy-dot", "aria-hidden": "true" }),
      "探针占用中",
      idleSeconds === null ? "" : idleSeconds > 0 ? ` · 空闲 ${idleSeconds} 秒自动释放` : " · 空闲不自动释放"
    )) : null, activeOperation ? /* @__PURE__ */ import_react7.default.createElement(OperationBar, { op: activeOperation, cancelling: Boolean(busyKeys.cancel), onCancel: doCancel }) : null, lastResult && dismissedResultId !== lastResult.id ? /* @__PURE__ */ import_react7.default.createElement(ResultBar, { result: lastResult, onDismiss: () => setDismissedResultId(lastResult.id) }) : null, /* @__PURE__ */ import_react7.default.createElement(Toasts, { toasts, onDismiss: dismissToast })), /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-body" }, pollError ? /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-pollerr", role: "alert" }, /* @__PURE__ */ import_react7.default.createElement("span", { className: "mcu-pollerr-text" }, /* @__PURE__ */ import_react7.default.createElement("strong", null, "状态同步中断："), pollError.message || "无法刷新服务状态。", " 自动重试中（间隔逐步退避，最长 5 秒）…"), /* @__PURE__ */ import_react7.default.createElement("button", { type: "button", className: "mcu-btn mcu-btn-sm", onClick: () => pokeRef.current && pokeRef.current() }, "立即重试")) : null, stalePlan ? /* @__PURE__ */ import_react7.default.createElement(Notice, { tone: "warn", role: "alert", title: "上一次操作计划未执行或已失效" }, /* @__PURE__ */ import_react7.default.createElement("div", null, stalePlan.message), /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-stale-extra" }, "不会自动重试或复用旧计划；请重新点击对应按钮生成新计划，并再次在确认框确认。"), /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-stale-actions" }, /* @__PURE__ */ import_react7.default.createElement("button", { type: "button", className: "mcu-btn mcu-btn-sm", onClick: () => setStalePlan(null) }, "知道了"))) : null, showSetup ? /* @__PURE__ */ import_react7.default.createElement(
      ConnectionPanel,
      {
        env,
        connection,
        activeOperation,
        online,
        maxSpeedKHz: limits.maxAdapterSpeedKHz || 5e4,
        busyKeys,
        connectError,
        envError,
        form,
        setForm,
        onConnect: doConnect,
        onRefreshEnv: doRefreshEnv
      }
    ) : null, /* @__PURE__ */ import_react7.default.createElement("nav", { className: "mcu-tabs", role: "tablist", "aria-label": "工作台页面" }, TAB_IDS.map((id) => /* @__PURE__ */ import_react7.default.createElement(
      "button",
      {
        key: id,
        ref: (node) => {
          tabRefs.current[id] = node;
        },
        id: `mcu-tab-${id}`,
        type: "button",
        role: "tab",
        className: "mcu-tab",
        "aria-selected": tab === id ? "true" : "false",
        "aria-controls": `mcu-panel-${id}`,
        tabIndex: tab === id ? 0 : -1,
        onClick: () => setTab(id),
        onKeyDown: (event) => onTabKeyDown(event, id)
      },
      TAB_LABELS[id],
      id === "log" ? /* @__PURE__ */ import_react7.default.createElement("span", { className: "mcu-tab-count", "aria-label": `${events.length} 条日志` }, events.length > 999 ? "999+" : events.length) : null
    ))), /* @__PURE__ */ import_react7.default.createElement("div", { className: "mcu-panels" }, /* @__PURE__ */ import_react7.default.createElement(
      "div",
      {
        id: "mcu-panel-flash",
        role: "tabpanel",
        "aria-labelledby": "mcu-tab-flash",
        hidden: tab !== "flash",
        className: "mcu-panel"
      },
      /* @__PURE__ */ import_react7.default.createElement(FlashTab, { snapshot, api, online })
    ), /* @__PURE__ */ import_react7.default.createElement(
      "div",
      {
        id: "mcu-panel-memory",
        role: "tabpanel",
        "aria-labelledby": "mcu-tab-memory",
        hidden: tab !== "memory",
        className: "mcu-panel"
      },
      /* @__PURE__ */ import_react7.default.createElement(MemoryTab, { snapshot, api, online })
    ), /* @__PURE__ */ import_react7.default.createElement(
      "div",
      {
        id: "mcu-panel-core",
        role: "tabpanel",
        "aria-labelledby": "mcu-tab-core",
        hidden: tab !== "core",
        className: "mcu-panel"
      },
      /* @__PURE__ */ import_react7.default.createElement(CoreTab, { snapshot, api, online })
    ), /* @__PURE__ */ import_react7.default.createElement(
      "div",
      {
        id: "mcu-panel-log",
        role: "tabpanel",
        "aria-labelledby": "mcu-tab-log",
        hidden: tab !== "log",
        className: "mcu-panel"
      },
      /* @__PURE__ */ import_react7.default.createElement(LogTab, { events, onClear: clearLog, online })
    ))), confirm ? /* @__PURE__ */ import_react7.default.createElement(
      PlanDialog,
      {
        plan: confirm.plan,
        busy: dialogBusy,
        onConfirm: executeConfirm,
        onCancel: closeConfirm,
        context: {
          targetName: target?.name || connection.targetConfig || "",
          targetConfig: connection.targetConfig || "",
          probe: probeText,
          bank: confirm.plan.type === "erase-sectors" ? (connection.flashBanks || []).find((b) => b.index === confirm.plan.details?.bank) || null : null
        }
      }
    ) : null);
  }

  // client/src/main.jsx
  var inject = ["slots"];
  function apply(ctx) {
    ctx.effect(
      () => ctx.slots.inject(
        "conversation.view",
        () => ctx.slots.register(
          {
            name: "conversation.view",
            id: "mcu-studio",
            order: 41,
            label: () => "烧录调试",
            inject: (sessionId) => ({ sessionId })
          },
          App
        )
      ),
      "dsh-mcu-studio: burn & debug workbench"
    );
  }
  return __toCommonJS(main_exports);
})();

    const __mcuCss = "/* client/src/styles.css */\n.mcu-root {\n  --mcu-bg: var(--dsw-alias-bg-base);\n  --mcu-layer1: var(--dsw-alias-bg-layer-1);\n  --mcu-layer2: var(--dsw-alias-bg-layer-2);\n  --mcu-overlay: var(--dsw-alias-bg-overlay);\n  --mcu-border: var(--dsw-alias-border-l1);\n  --mcu-border-strong: var(--dsw-alias-border-l2);\n  --mcu-brand: var(--dsw-alias-brand-primary);\n  --mcu-text: var(--dsw-alias-label-primary);\n  --mcu-muted: var(--dsw-alias-label-secondary);\n  --mcu-idle: var(--dsw-alias-state-idle-primary);\n  --mcu-error: var(--dsw-alias-state-error-primary);\n  --mcu-success: var(--dsw-alias-state-success-primary);\n  --mcu-warn: var(--dsw-alias-state-warn-primary);\n  --mcu-on-color: var(--dsw-alias-label-on-color, var(--dsw-alias-bg-base));\n  --mcu-mono:\n    ui-monospace,\n    SFMono-Regular,\n    \"Cascadia Code\",\n    \"Cascadia Mono\",\n    Consolas,\n    \"Liberation Mono\",\n    Menlo,\n    monospace;\n  --mcu-sans:\n    system-ui,\n    -apple-system,\n    \"Segoe UI\",\n    \"Microsoft YaHei UI\",\n    \"PingFang SC\",\n    \"Noto Sans SC\",\n    sans-serif;\n  --mcu-tint: color-mix(in srgb, var(--mcu-text) 6%, transparent);\n  --mcu-tint-strong: color-mix(in srgb, var(--mcu-text) 11%, transparent);\n  --mcu-shadow: 0 10px 28px color-mix(in srgb, var(--mcu-text) 20%, transparent);\n  position: relative;\n  display: flex;\n  flex-direction: column;\n  width: 100%;\n  max-width: 100%;\n  min-width: 0;\n  height: 100%;\n  max-height: 100%;\n  min-height: 0;\n  overflow-x: hidden;\n  overflow-y: auto;\n  background: var(--mcu-bg);\n  color: var(--mcu-text);\n  font-family: var(--mcu-sans);\n  font-size: 13px;\n  line-height: 1.5;\n  text-align: left;\n  -webkit-font-smoothing: antialiased;\n}\n.mcu-root,\n.mcu-root *,\n.mcu-root *::before,\n.mcu-root *::after {\n  box-sizing: border-box;\n}\n.mcu-root h1,\n.mcu-root h2,\n.mcu-root p,\n.mcu-root dl,\n.mcu-root dd,\n.mcu-root ul,\n.mcu-root ol,\n.mcu-root fieldset,\n.mcu-root legend {\n  margin: 0;\n  padding: 0;\n}\n.mcu-root ul,\n.mcu-root ol {\n  list-style: none;\n}\n.mcu-root fieldset {\n  border: 0;\n  min-width: 0;\n}\n.mcu-root :where(button, input, select, textarea) {\n  font: inherit;\n  color: inherit;\n}\n.mcu-root code {\n  font-family: var(--mcu-mono);\n  font-size: 0.94em;\n}\n.mcu-root a {\n  color: inherit;\n}\n.mcu-root .sr-only {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  padding: 0;\n  margin: -1px;\n  overflow: hidden;\n  clip: rect(0, 0, 0, 0);\n  white-space: nowrap;\n  border: 0;\n}\n.mcu-mono {\n  font-family: var(--mcu-mono);\n  font-variant-numeric: tabular-nums;\n}\n.mcu-dim {\n  color: var(--mcu-muted);\n}\n.mcu-break {\n  overflow-wrap: anywhere;\n  word-break: break-word;\n}\n.mcu-hint {\n  color: var(--mcu-muted);\n  font-size: 12px;\n  line-height: 1.5;\n}\n.mcu-inline-hex {\n  font-family: var(--mcu-mono);\n  overflow-wrap: anywhere;\n  margin-left: 4px;\n}\n.mcu-btn {\n  appearance: none;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 6px;\n  min-height: 32px;\n  padding: 5px 12px;\n  border-radius: 7px;\n  border: 1px solid var(--mcu-border-strong);\n  background: var(--mcu-layer1);\n  color: var(--mcu-text);\n  font-family: var(--mcu-sans);\n  font-size: 13px;\n  font-weight: 550;\n  line-height: 1.25;\n  white-space: nowrap;\n  cursor: pointer;\n  transition: background-color 0.12s ease, border-color 0.12s ease;\n}\n.mcu-btn:hover:not(:disabled) {\n  background: color-mix(in srgb, var(--mcu-text) 7%, var(--mcu-layer1));\n  border-color: var(--mcu-text);\n}\n.mcu-btn:active:not(:disabled) {\n  background: color-mix(in srgb, var(--mcu-text) 13%, var(--mcu-layer1));\n}\n.mcu-btn:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: 2px;\n}\n.mcu-btn:disabled {\n  opacity: 0.5;\n  cursor: not-allowed;\n}\n.mcu-btn-sm {\n  min-height: 27px;\n  padding: 3px 9px;\n  font-size: 12px;\n  border-radius: 6px;\n}\n.mcu-btn-lg {\n  min-height: 38px;\n  padding: 7px 18px;\n  font-size: 14px;\n  font-weight: 650;\n  border-radius: 8px;\n}\n.mcu-btn-primary {\n  background: var(--mcu-brand);\n  border-color: var(--mcu-brand);\n  color: var(--mcu-bg);\n}\n.mcu-btn-primary:hover:not(:disabled) {\n  background: color-mix(in srgb, var(--mcu-brand) 84%, var(--mcu-bg));\n  border-color: var(--mcu-brand);\n}\n.mcu-btn-primary:active:not(:disabled) {\n  background: color-mix(in srgb, var(--mcu-brand) 72%, var(--mcu-bg));\n}\n.mcu-btn-ghost {\n  border-color: transparent;\n  background: transparent;\n  color: var(--mcu-muted);\n}\n.mcu-btn-ghost:hover:not(:disabled) {\n  color: var(--mcu-text);\n  background: var(--mcu-tint);\n  border-color: var(--mcu-border-strong);\n}\n.mcu-btn-danger {\n  background: var(--mcu-error);\n  border-color: var(--mcu-error);\n  color: var(--mcu-on-color);\n}\n.mcu-btn-danger:hover:not(:disabled) {\n  background: color-mix(in srgb, var(--mcu-error) 86%, var(--mcu-text));\n  border-color: var(--mcu-error);\n}\n.mcu-btn-danger-outline {\n  border-color: color-mix(in srgb, var(--mcu-error) 68%, transparent);\n  background: color-mix(in srgb, var(--mcu-error) 8%, var(--mcu-layer1));\n  color: var(--mcu-error);\n}\n.mcu-btn-danger-outline:hover:not(:disabled) {\n  background: color-mix(in srgb, var(--mcu-error) 15%, var(--mcu-layer1));\n  border-color: var(--mcu-error);\n}\n.mcu-iconbtn {\n  appearance: none;\n  flex: none;\n  width: 24px;\n  height: 24px;\n  display: inline-grid;\n  place-items: center;\n  border: 0;\n  border-radius: 6px;\n  background: transparent;\n  color: var(--mcu-muted);\n  font-size: 18px;\n  line-height: 1;\n  cursor: pointer;\n}\n.mcu-iconbtn:hover {\n  background: var(--mcu-tint);\n  color: var(--mcu-text);\n}\n.mcu-iconbtn:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: 1px;\n}\n.mcu-btn-sep {\n  width: 1px;\n  height: 22px;\n  background: var(--mcu-border-strong);\n  margin: 0 2px;\n}\n.mcu-spinner {\n  display: inline-block;\n  flex: none;\n  width: 13px;\n  height: 13px;\n  border-radius: 50%;\n  border: 2px solid color-mix(in srgb, var(--mcu-text) 24%, transparent);\n  border-top-color: var(--mcu-text);\n  animation: mcu-spin 0.8s linear infinite;\n}\n.mcu-spinner.is-large {\n  width: 22px;\n  height: 22px;\n  border-width: 3px;\n}\n@keyframes mcu-spin {\n  to {\n    transform: rotate(360deg);\n  }\n}\n.mcu-input {\n  width: 100%;\n  min-width: 0;\n  min-height: 32px;\n  padding: 5px 9px;\n  border-radius: 6px;\n  border: 1px solid var(--mcu-border-strong);\n  background: var(--mcu-layer1);\n  color: var(--mcu-text);\n  font-family: var(--mcu-sans);\n  font-size: 13px;\n  line-height: 1.4;\n}\n.mcu-input.mcu-mono {\n  font-family: var(--mcu-mono);\n}\n.mcu-input::placeholder {\n  color: color-mix(in srgb, var(--mcu-muted) 78%, transparent);\n}\n.mcu-input:hover:not(:disabled) {\n  border-color: color-mix(in srgb, var(--mcu-text) 45%, var(--mcu-border-strong));\n}\n.mcu-input:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: 1px;\n  border-color: var(--mcu-brand);\n}\n.mcu-input:disabled {\n  opacity: 0.55;\n  cursor: not-allowed;\n}\n.mcu-input[aria-invalid=true] {\n  border-color: var(--mcu-error);\n}\n.mcu-input-sm {\n  min-height: 27px;\n  padding: 3px 7px;\n  font-size: 12px;\n}\nselect.mcu-input {\n  cursor: pointer;\n}\n.mcu-check {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 12px;\n  color: var(--mcu-text);\n  cursor: pointer;\n  white-space: nowrap;\n}\n.mcu-check input {\n  flex: none;\n  width: 14px;\n  height: 14px;\n  margin: 0;\n  cursor: pointer;\n}\n.mcu-check input:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: 2px;\n}\n.mcu-check input:disabled {\n  cursor: not-allowed;\n}\n.mcu-alert {\n  display: flex;\n  gap: 9px;\n  align-items: flex-start;\n  padding: 9px 11px;\n  border-radius: 8px;\n  border: 1px solid var(--mcu-border-strong);\n  background: var(--mcu-tint);\n  font-size: 12.5px;\n  line-height: 1.55;\n  color: var(--mcu-text);\n  min-width: 0;\n}\n.mcu-alert-glyph {\n  flex: none;\n  display: inline-grid;\n  place-items: center;\n  width: 18px;\n  height: 18px;\n  margin-top: 1px;\n  border-radius: 50%;\n  font-family: var(--mcu-mono);\n  font-size: 12px;\n  font-weight: 700;\n  line-height: 1;\n  color: var(--mcu-layer1);\n  background: var(--mcu-text);\n}\n.mcu-alert-body {\n  min-width: 0;\n  flex: 1 1 auto;\n}\n.mcu-alert-title {\n  font-weight: 650;\n  margin-bottom: 2px;\n}\n.mcu-alert-text {\n  overflow-wrap: anywhere;\n}\n.mcu-alert-text > div + div {\n  margin-top: 3px;\n}\n.mcu-alert.is-info {\n  border-color: color-mix(in srgb, var(--mcu-text) 22%, transparent);\n  background: color-mix(in srgb, var(--mcu-text) 5%, transparent);\n}\n.mcu-alert.is-info .mcu-alert-glyph {\n  background: color-mix(in srgb, var(--mcu-text) 70%, transparent);\n}\n.mcu-alert.is-warn {\n  border-color: color-mix(in srgb, var(--mcu-warn) 55%, transparent);\n  background: color-mix(in srgb, var(--mcu-warn) 11%, transparent);\n}\n.mcu-alert.is-warn .mcu-alert-glyph {\n  background: var(--mcu-warn);\n}\n.mcu-alert.is-warn .mcu-alert-title {\n  color: color-mix(in srgb, var(--mcu-warn) 72%, var(--mcu-text));\n}\n.mcu-alert.is-error {\n  border-color: color-mix(in srgb, var(--mcu-error) 58%, transparent);\n  background: color-mix(in srgb, var(--mcu-error) 9%, transparent);\n}\n.mcu-alert.is-error .mcu-alert-glyph {\n  background: var(--mcu-error);\n  color: var(--mcu-on-color);\n}\n.mcu-alert.is-error .mcu-alert-title {\n  color: color-mix(in srgb, var(--mcu-error) 74%, var(--mcu-text));\n}\n.mcu-alert.is-success {\n  border-color: color-mix(in srgb, var(--mcu-success) 55%, transparent);\n  background: color-mix(in srgb, var(--mcu-success) 10%, transparent);\n}\n.mcu-alert.is-success .mcu-alert-glyph {\n  background: var(--mcu-success);\n  color: var(--mcu-on-color);\n}\n.mcu-alert.is-success .mcu-alert-title {\n  color: color-mix(in srgb, var(--mcu-success) 74%, var(--mcu-text));\n}\n.mcu-code-tag {\n  display: inline-block;\n  padding: 0 5px;\n  border-radius: 4px;\n  border: 1px solid var(--mcu-border-strong);\n  background: var(--mcu-layer1);\n  font-family: var(--mcu-mono);\n  font-size: 11px;\n  line-height: 1.55;\n  white-space: nowrap;\n}\n.mcu-errcode-line {\n  display: block;\n  overflow-wrap: anywhere;\n}\n.mcu-inline-status {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  color: var(--mcu-muted);\n  font-size: 12.5px;\n  line-height: 1.5;\n}\n.mcu-actions-row {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px 12px;\n}\n.mcu-boot {\n  align-items: center;\n  justify-content: center;\n  padding: 24px 16px;\n  overflow-y: auto;\n}\n.mcu-boot-card {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 10px;\n  width: min(560px, 100%);\n  padding: 24px 26px;\n  border-radius: 12px;\n  border: 1px solid var(--mcu-border);\n  background: var(--mcu-layer1);\n}\n.mcu-boot-mark {\n  color: var(--mcu-text);\n  margin-bottom: 2px;\n}\n.mcu-boot-card h1 {\n  font-size: 17px;\n  font-weight: 650;\n  line-height: 1.35;\n}\n.mcu-boot-msg {\n  font-size: 13px;\n  overflow-wrap: anywhere;\n  color: var(--mcu-error);\n}\n.mcu-boot-hint {\n  font-size: 12.5px;\n  color: var(--mcu-muted);\n  line-height: 1.6;\n}\n.mcu-sticky {\n  position: sticky;\n  top: 0;\n  z-index: 30;\n  flex: none;\n  width: 100%;\n  min-width: 0;\n  background: var(--mcu-bg);\n  border-bottom: 1px solid var(--mcu-border);\n  box-shadow: 0 6px 16px -12px color-mix(in srgb, var(--mcu-text) 35%, transparent);\n}\n.mcu-header {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px 14px;\n  padding: 8px 18px 7px;\n  min-height: 48px;\n}\n.mcu-brand {\n  display: flex;\n  align-items: center;\n  gap: 9px;\n  min-width: 0;\n}\n.mcu-brand-mark {\n  display: inline-grid;\n  place-items: center;\n  width: 30px;\n  height: 30px;\n  flex: none;\n  border-radius: 8px;\n  border: 1px solid var(--mcu-border-strong);\n  background: var(--mcu-layer1);\n  color: var(--mcu-text);\n}\n.mcu-mark {\n  display: block;\n}\n.mcu-brand-text {\n  min-width: 0;\n}\n.mcu-title {\n  font-size: 14.5px;\n  font-weight: 700;\n  letter-spacing: 0.01em;\n  line-height: 1.25;\n  white-space: nowrap;\n}\n.mcu-subtitle {\n  margin-top: 1px;\n  font-family: var(--mcu-mono);\n  font-size: 10.5px;\n  letter-spacing: 0.02em;\n  color: var(--mcu-muted);\n  white-space: nowrap;\n}\n.mcu-header-right {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px 10px;\n  min-width: 0;\n}\n.mcu-badge {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  padding: 2px 9px;\n  border-radius: 999px;\n  border: 1px solid var(--mcu-border-strong);\n  font-size: 12px;\n  font-weight: 650;\n  line-height: 1.55;\n  white-space: nowrap;\n  color: var(--mcu-muted);\n  background: transparent;\n}\n.mcu-dot {\n  display: inline-block;\n  flex: none;\n  width: 7px;\n  height: 7px;\n  border-radius: 50%;\n  background: currentColor;\n}\n.mcu-badge.is-success {\n  color: color-mix(in srgb, var(--mcu-success) 70%, var(--mcu-text));\n  border-color: color-mix(in srgb, var(--mcu-success) 48%, transparent);\n  background: color-mix(in srgb, var(--mcu-success) 10%, transparent);\n}\n.mcu-badge.is-warn {\n  color: color-mix(in srgb, var(--mcu-warn) 70%, var(--mcu-text));\n  border-color: color-mix(in srgb, var(--mcu-warn) 55%, transparent);\n  background: color-mix(in srgb, var(--mcu-warn) 11%, transparent);\n}\n.mcu-badge.is-error {\n  color: color-mix(in srgb, var(--mcu-error) 76%, var(--mcu-text));\n  border-color: color-mix(in srgb, var(--mcu-error) 58%, transparent);\n  background: color-mix(in srgb, var(--mcu-error) 10%, transparent);\n}\n.mcu-badge.is-brand {\n  color: var(--mcu-text);\n  border-color: var(--mcu-brand);\n}\n.mcu-dot.is-ok,\n.mcu-dot.is-live {\n  color: var(--mcu-success);\n  background: var(--mcu-success);\n}\n.mcu-dot.is-offline {\n  color: var(--mcu-error);\n  background: var(--mcu-error);\n}\n.mcu-statebadge {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  font-size: 12px;\n  font-weight: 650;\n  white-space: nowrap;\n  color: var(--mcu-muted);\n}\n.mcu-statebadge.is-brand {\n  color: var(--mcu-text);\n}\n.mcu-statebadge.is-success {\n  color: color-mix(in srgb, var(--mcu-success) 70%, var(--mcu-text));\n}\n.mcu-statebadge.is-warn {\n  color: color-mix(in srgb, var(--mcu-warn) 76%, var(--mcu-text));\n}\n.mcu-statebadge.is-idle {\n  color: var(--mcu-muted);\n}\n.mcu-statebadge.is-brand .mcu-dot {\n  background: var(--mcu-brand);\n}\n.mcu-statebadge.is-success .mcu-dot {\n  background: var(--mcu-success);\n}\n.mcu-statebadge.is-warn .mcu-dot {\n  background: var(--mcu-warn);\n}\n.mcu-connbar {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 3px 15px;\n  padding: 0 18px 8px;\n  font-size: 12px;\n  line-height: 1.55;\n  min-width: 0;\n}\n.mcu-conn-item {\n  display: inline-flex;\n  align-items: baseline;\n  flex-wrap: wrap;\n  gap: 0 4px;\n  min-width: 0;\n  max-width: 100%;\n  overflow-wrap: anywhere;\n}\n.mcu-conn-item .k {\n  color: var(--mcu-muted);\n  font-size: 11px;\n  letter-spacing: 0.03em;\n}\n.mcu-conn-item code {\n  font-size: 12px;\n  overflow-wrap: anywhere;\n}\n.mcu-occupancy {\n  margin-left: auto;\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  padding: 1px 8px;\n  border-radius: 999px;\n  border: 1px dashed color-mix(in srgb, var(--mcu-warn) 60%, transparent);\n  color: color-mix(in srgb, var(--mcu-warn) 78%, var(--mcu-text));\n  font-size: 11.5px;\n  white-space: nowrap;\n}\n.mcu-occupancy-dot {\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n  background: var(--mcu-warn);\n}\n.mcu-opbar {\n  margin: 0 14px 8px;\n  padding: 8px 11px 7px;\n  border-radius: 9px;\n  border: 1px solid color-mix(in srgb, var(--mcu-text) 28%, transparent);\n  background: var(--mcu-layer1);\n  box-shadow: 0 1px 0 color-mix(in srgb, var(--mcu-text) 6%, transparent);\n  min-width: 0;\n}\n.mcu-opbar-row {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 5px 8px;\n  min-width: 0;\n}\n.mcu-chip {\n  display: inline-flex;\n  align-items: center;\n  padding: 0 6px;\n  border-radius: 4px;\n  border: 1px solid var(--mcu-border-strong);\n  font-family: var(--mcu-mono);\n  font-size: 11px;\n  font-weight: 600;\n  line-height: 1.6;\n  white-space: nowrap;\n}\n.mcu-chip.is-kind {\n  background: var(--mcu-brand);\n  border-color: var(--mcu-brand);\n  color: var(--mcu-bg);\n}\n.mcu-chip.is-phase {\n  background: var(--mcu-layer2);\n  color: var(--mcu-text);\n}\n.mcu-opbar-msg {\n  flex: 1 1 160px;\n  min-width: 0;\n  font-size: 12.5px;\n  font-weight: 550;\n  overflow-wrap: anywhere;\n}\n.mcu-opbar-elapsed {\n  font-family: var(--mcu-mono);\n  font-size: 12px;\n  white-space: nowrap;\n  font-variant-numeric: tabular-nums;\n}\n.mcu-opbar-elapsed-k {\n  color: var(--mcu-muted);\n  font-family: var(--mcu-sans);\n  font-size: 11px;\n}\n.mcu-opbar-lock {\n  font-size: 11.5px;\n  color: var(--mcu-muted);\n  white-space: nowrap;\n}\n.mcu-progress {\n  position: relative;\n  overflow: hidden;\n  height: 5px;\n  margin-top: 7px;\n  border-radius: 999px;\n  background: color-mix(in srgb, var(--mcu-text) 13%, transparent);\n}\n.mcu-progress-fill {\n  height: 100%;\n  border-radius: inherit;\n  background: var(--mcu-brand);\n  transition: width 0.25s ease;\n}\n.mcu-progress.is-indeterminate .mcu-progress-slide {\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  left: 0;\n  width: 34%;\n  border-radius: inherit;\n  background: var(--mcu-brand);\n  animation: mcu-progress-slide 1.25s ease-in-out infinite alternate;\n}\n@keyframes mcu-progress-slide {\n  from {\n    transform: translateX(-70%);\n  }\n  to {\n    transform: translateX(265%);\n  }\n}\n.mcu-opbar-sub {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: space-between;\n  gap: 2px 10px;\n  margin-top: 4px;\n}\n.mcu-opbar-progress-text {\n  font-family: var(--mcu-mono);\n  font-size: 11px;\n  color: var(--mcu-muted);\n}\n.mcu-resultbar {\n  display: flex;\n  align-items: flex-start;\n  gap: 8px;\n  margin: 0 14px 8px;\n  padding: 7px 9px 7px 10px;\n  border-radius: 9px;\n  border: 1px solid var(--mcu-border-strong);\n  border-left-width: 4px;\n  background: var(--mcu-layer1);\n  font-size: 12px;\n  line-height: 1.5;\n  min-width: 0;\n}\n.mcu-resultbar-glyph {\n  flex: none;\n  display: inline-grid;\n  place-items: center;\n  width: 19px;\n  height: 19px;\n  margin-top: 1px;\n  border-radius: 50%;\n  font-family: var(--mcu-mono);\n  font-size: 12px;\n  font-weight: 700;\n  line-height: 1;\n  color: var(--mcu-on-color);\n  background: var(--mcu-muted);\n}\n.mcu-resultbar-main {\n  flex: 1 1 auto;\n  min-width: 0;\n}\n.mcu-resultbar-title {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  gap: 1px 10px;\n}\n.mcu-resultbar-title strong {\n  font-size: 12.5px;\n  font-weight: 700;\n}\n.mcu-resultbar-meta {\n  font-family: var(--mcu-mono);\n  font-size: 11px;\n  color: var(--mcu-muted);\n  white-space: nowrap;\n}\n.mcu-resultbar-text {\n  overflow-wrap: anywhere;\n  margin-top: 1px;\n}\n.mcu-resultbar-warn {\n  margin-top: 4px;\n  padding: 4px 7px;\n  border-radius: 5px;\n  background: color-mix(in srgb, var(--mcu-warn) 14%, transparent);\n  border: 1px solid color-mix(in srgb, var(--mcu-warn) 45%, transparent);\n  font-weight: 550;\n  overflow-wrap: anywhere;\n}\n.mcu-resultbar.is-success {\n  border-color: color-mix(in srgb, var(--mcu-success) 45%, transparent);\n  border-left-color: var(--mcu-success);\n  background: color-mix(in srgb, var(--mcu-success) 9%, var(--mcu-layer1));\n}\n.mcu-resultbar.is-success .mcu-resultbar-glyph {\n  background: var(--mcu-success);\n}\n.mcu-resultbar.is-success .mcu-resultbar-title strong {\n  color: color-mix(in srgb, var(--mcu-success) 72%, var(--mcu-text));\n}\n.mcu-resultbar.is-warn {\n  border-color: color-mix(in srgb, var(--mcu-warn) 50%, transparent);\n  border-left-color: var(--mcu-warn);\n  background: color-mix(in srgb, var(--mcu-warn) 10%, var(--mcu-layer1));\n}\n.mcu-resultbar.is-warn .mcu-resultbar-glyph {\n  background: var(--mcu-warn);\n}\n.mcu-resultbar.is-warn .mcu-resultbar-title strong {\n  color: color-mix(in srgb, var(--mcu-warn) 74%, var(--mcu-text));\n}\n.mcu-resultbar.is-error {\n  border-color: color-mix(in srgb, var(--mcu-error) 50%, transparent);\n  border-left-color: var(--mcu-error);\n  background: color-mix(in srgb, var(--mcu-error) 8%, var(--mcu-layer1));\n}\n.mcu-resultbar.is-error .mcu-resultbar-glyph {\n  background: var(--mcu-error);\n}\n.mcu-resultbar.is-error .mcu-resultbar-title strong {\n  color: color-mix(in srgb, var(--mcu-error) 74%, var(--mcu-text));\n}\n.mcu-body {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  width: 100%;\n  max-width: 1320px;\n  margin: 0 auto;\n  padding: 13px 18px 48px;\n  min-width: 0;\n  flex: 1 1 auto;\n}\n.mcu-pollerr {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px 12px;\n  padding: 7px 11px;\n  border-radius: 8px;\n  border: 1px solid color-mix(in srgb, var(--mcu-warn) 55%, transparent);\n  background: color-mix(in srgb, var(--mcu-warn) 12%, transparent);\n  font-size: 12.5px;\n  line-height: 1.5;\n}\n.mcu-pollerr-text {\n  flex: 1 1 240px;\n  min-width: 0;\n  overflow-wrap: anywhere;\n}\n.mcu-stale-extra {\n  margin-top: 3px;\n  font-size: 12px;\n}\n.mcu-stale-actions {\n  margin-top: 6px;\n}\n.mcu-tabs {\n  display: flex;\n  gap: 2px;\n  width: 100%;\n  min-width: 0;\n  overflow-x: auto;\n  border-bottom: 1px solid var(--mcu-border);\n  scrollbar-width: thin;\n}\n.mcu-tab {\n  appearance: none;\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  flex: none;\n  margin-bottom: -1px;\n  padding: 8px 14px 7px;\n  border: 0;\n  border-bottom: 2px solid transparent;\n  background: transparent;\n  color: var(--mcu-muted);\n  font-family: var(--mcu-sans);\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 1.3;\n  white-space: nowrap;\n  cursor: pointer;\n  border-radius: 6px 6px 0 0;\n}\n.mcu-tab:hover {\n  color: var(--mcu-text);\n  background: var(--mcu-tint);\n}\n.mcu-tab[aria-selected=true] {\n  color: var(--mcu-text);\n  border-bottom-color: var(--mcu-brand);\n}\n.mcu-tab:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: -2px;\n}\n.mcu-tab-count {\n  display: inline-block;\n  padding: 0 6px;\n  border-radius: 999px;\n  background: var(--mcu-tint-strong);\n  color: var(--mcu-muted);\n  font-family: var(--mcu-mono);\n  font-size: 10.5px;\n  line-height: 1.6;\n}\n.mcu-tab[aria-selected=true] .mcu-tab-count {\n  color: var(--mcu-text);\n}\n.mcu-panels {\n  min-width: 0;\n}\n.mcu-panel {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  min-width: 0;\n}\n.mcu-panel[hidden] {\n  display: none;\n}\n.mcu-card {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  min-width: 0;\n  padding: 13px 15px 14px;\n  border-radius: 11px;\n  border: 1px solid var(--mcu-border);\n  background: var(--mcu-layer1);\n}\n.mcu-card-head {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  justify-content: space-between;\n  gap: 3px 12px;\n  min-width: 0;\n}\n.mcu-h2 {\n  display: inline-flex;\n  align-items: baseline;\n  gap: 8px;\n  font-family: var(--mcu-sans);\n  font-size: 14px;\n  font-weight: 650;\n  line-height: 1.4;\n  letter-spacing: 0.01em;\n  color: var(--mcu-text);\n}\n.mcu-h2-inline {\n  display: inline-flex;\n}\n.mcu-kicker {\n  font-family: var(--mcu-mono);\n  font-size: 10px;\n  font-weight: 600;\n  letter-spacing: 0.09em;\n  color: var(--mcu-muted);\n  border: 1px solid var(--mcu-border-strong);\n  border-radius: 4px;\n  padding: 0 5px;\n  line-height: 1.55;\n  white-space: nowrap;\n}\n.mcu-empty {\n  padding: 14px 12px;\n  border: 1px dashed var(--mcu-border-strong);\n  border-radius: 8px;\n  color: var(--mcu-muted);\n  font-size: 12.5px;\n  line-height: 1.6;\n  background: color-mix(in srgb, var(--mcu-layer2) 45%, transparent);\n}\n.mcu-empty-sm {\n  padding: 9px 10px;\n}\n.mcu-setup {\n  border-color: var(--mcu-border-strong);\n}\n.mcu-setup-form {\n  display: grid;\n  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);\n  gap: 12px 20px;\n  min-width: 0;\n}\n.mcu-setup-col {\n  display: flex;\n  flex-direction: column;\n  gap: 9px;\n  min-width: 0;\n}\n.mcu-setup-col > legend,\n.mcu-option-grid > fieldset > legend {\n  float: left;\n  width: 100%;\n  margin-bottom: 5px;\n  font-family: var(--mcu-mono);\n  font-size: 10.5px;\n  font-weight: 600;\n  letter-spacing: 0.07em;\n  color: var(--mcu-muted);\n  text-transform: uppercase;\n}\n.mcu-setup-col > legend + *,\n.mcu-option-grid > fieldset > legend + * {\n  clear: both;\n}\n.mcu-field {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  min-width: 0;\n}\n.mcu-field-label {\n  font-size: 12px;\n  font-weight: 600;\n  color: var(--mcu-text);\n  line-height: 1.4;\n}\n.mcu-field-hint {\n  font-size: 11.5px;\n  line-height: 1.5;\n  color: var(--mcu-muted);\n  overflow-wrap: anywhere;\n}\n.mcu-field-error {\n  font-size: 11.5px;\n  line-height: 1.5;\n  color: var(--mcu-error);\n  overflow-wrap: anywhere;\n}\n.mcu-field-pair {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);\n  gap: 10px;\n  align-items: start;\n}\n.mcu-segmented {\n  display: inline-flex;\n  gap: 2px;\n  width: fit-content;\n  max-width: 100%;\n  padding: 2px;\n  border-radius: 7px;\n  border: 1px solid var(--mcu-border-strong);\n  background: var(--mcu-layer2);\n}\n.mcu-segmented label {\n  position: relative;\n  display: inline-block;\n  cursor: pointer;\n}\n.mcu-segmented input {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  margin: 0;\n  opacity: 0;\n  cursor: pointer;\n}\n.mcu-segmented label > span {\n  display: inline-block;\n  padding: 4px 15px;\n  border-radius: 5px;\n  font-family: var(--mcu-mono);\n  font-size: 12px;\n  font-weight: 600;\n  line-height: 1.45;\n  color: var(--mcu-muted);\n  white-space: nowrap;\n}\n.mcu-segmented input:checked + span {\n  background: var(--mcu-brand);\n  color: var(--mcu-bg);\n}\n.mcu-segmented input:focus-visible + span {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: 2px;\n}\n.mcu-segmented input:disabled + span {\n  opacity: 0.55;\n}\n.mcu-env {\n  display: flex;\n  flex-direction: column;\n  gap: 9px;\n  min-width: 0;\n}\n.mcu-issue-list {\n  display: flex;\n  flex-direction: column;\n  gap: 5px;\n  min-width: 0;\n}\n.mcu-issue-list li {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  gap: 3px 8px;\n  padding: 6px 9px;\n  border-radius: 7px;\n  border: 1px solid var(--mcu-border-strong);\n  border-left-width: 3px;\n  background: var(--mcu-tint);\n  font-size: 12.5px;\n  line-height: 1.55;\n  min-width: 0;\n}\n.mcu-issue-list li.is-problem {\n  border-left-color: var(--mcu-error);\n  background: color-mix(in srgb, var(--mcu-error) 7%, transparent);\n}\n.mcu-issue-list li.is-warning {\n  border-left-color: var(--mcu-warn);\n  background: color-mix(in srgb, var(--mcu-warn) 9%, transparent);\n}\n.mcu-issue-list li.is-muted {\n  border-left-color: var(--mcu-muted);\n  background: transparent;\n}\n.mcu-issue-tag {\n  flex: none;\n  font-family: var(--mcu-mono);\n  font-size: 10.5px;\n  font-weight: 600;\n  letter-spacing: 0.03em;\n  color: var(--mcu-muted);\n  white-space: nowrap;\n}\n.mcu-issue-list li.is-problem .mcu-issue-tag {\n  color: var(--mcu-error);\n}\n.mcu-issue-list li.is-warning .mcu-issue-tag {\n  color: color-mix(in srgb, var(--mcu-warn) 74%, var(--mcu-text));\n}\n.mcu-issue-text {\n  flex: 1 1 220px;\n  min-width: 0;\n  overflow-wrap: anywhere;\n}\n.mcu-env-line {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px 8px;\n  padding: 5px 9px;\n  border-radius: 7px;\n  border: 1px solid var(--mcu-border);\n  background: color-mix(in srgb, var(--mcu-layer2) 55%, transparent);\n  font-size: 12px;\n  line-height: 1.5;\n  min-width: 0;\n}\n.mcu-env-version {\n  white-space: nowrap;\n}\n.mcu-env-path {\n  flex: 1 1 160px;\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  font-family: var(--mcu-mono);\n  font-size: 11px;\n  color: var(--mcu-muted);\n}\n.mcu-env-count {\n  white-space: nowrap;\n  font-size: 11.5px;\n  color: var(--mcu-muted);\n}\n.mcu-target-search {\n  display: flex;\n  gap: 6px;\n  align-items: center;\n  min-width: 0;\n}\n.mcu-target-search .mcu-input {\n  flex: 1 1 auto;\n}\n.mcu-target-meta {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: space-between;\n  gap: 2px 10px;\n  font-size: 11.5px;\n  color: var(--mcu-muted);\n  line-height: 1.5;\n}\n.mcu-target-chosen {\n  color: var(--mcu-text);\n  overflow-wrap: anywhere;\n}\n.mcu-target-list {\n  max-height: 256px;\n  overflow-y: auto;\n  overflow-x: hidden;\n  border: 1px solid var(--mcu-border-strong);\n  border-radius: 8px;\n  background: var(--mcu-layer1);\n  padding: 4px;\n  scrollbar-width: thin;\n}\n.mcu-target-group + .mcu-target-group {\n  margin-top: 4px;\n}\n.mcu-target-group-head {\n  position: sticky;\n  top: -4px;\n  z-index: 1;\n  display: flex;\n  justify-content: space-between;\n  padding: 4px 7px 3px;\n  background: var(--mcu-layer1);\n  font-family: var(--mcu-mono);\n  font-size: 10.5px;\n  font-weight: 600;\n  letter-spacing: 0.05em;\n  color: var(--mcu-muted);\n  border-bottom: 1px solid var(--mcu-border);\n}\n.mcu-target-group-items {\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  padding-top: 2px;\n}\n.mcu-target-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  padding: 4px 7px;\n  border-radius: 5px;\n  border: 1px solid transparent;\n  cursor: pointer;\n  min-width: 0;\n}\n.mcu-target-row:hover {\n  background: var(--mcu-tint);\n}\n.mcu-target-row input {\n  flex: none;\n  width: 14px;\n  height: 14px;\n  margin: 0;\n  cursor: pointer;\n}\n.mcu-target-row input:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: 2px;\n}\n.mcu-target-row:has(input:checked) {\n  background: color-mix(in srgb, var(--mcu-brand) 10%, var(--mcu-layer1));\n  border-color: var(--mcu-brand);\n}\n.mcu-target-auto {\n  align-items: flex-start;\n  gap: 9px;\n  margin-bottom: 8px;\n  padding: 9px 10px;\n  border-color: var(--mcu-border-strong);\n  background: var(--mcu-layer1);\n}\n.mcu-target-auto input {\n  margin-top: 2px;\n}\n.mcu-target-auto .mcu-target-row-main {\n  flex-direction: column;\n  flex-wrap: nowrap;\n  align-items: flex-start;\n  gap: 2px;\n}\n.mcu-target-auto .mcu-target-id {\n  font-family: var(--mcu-sans);\n  font-size: 13px;\n  font-weight: 650;\n}\n.mcu-target-auto .mcu-target-path {\n  font-family: var(--mcu-sans);\n  font-size: 11.5px;\n  line-height: 1.5;\n  overflow-wrap: anywhere;\n}\n.mcu-target-row-main {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  gap: 0 8px;\n  min-width: 0;\n  flex: 1 1 auto;\n}\n.mcu-target-id {\n  font-family: var(--mcu-mono);\n  font-size: 12px;\n  font-weight: 600;\n  overflow-wrap: anywhere;\n}\n.mcu-target-path {\n  font-family: var(--mcu-mono);\n  font-size: 10.5px;\n  color: var(--mcu-muted);\n  overflow-wrap: anywhere;\n}\n.mcu-setup-foot {\n  grid-column: 1 / -1;\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px 14px;\n  padding-top: 10px;\n  border-top: 1px solid var(--mcu-border);\n  min-width: 0;\n}\n.mcu-setup-notes {\n  flex: 1 1 240px;\n  min-width: 0;\n  font-size: 12px;\n  line-height: 1.5;\n  overflow-wrap: anywhere;\n}\n.mcu-file-input {\n  display: none;\n}\n.mcu-dropwrap {\n  border-radius: 10px;\n  min-width: 0;\n}\n.mcu-dropwrap.is-over {\n  outline: 2px dashed var(--mcu-brand);\n  outline-offset: 2px;\n}\n.mcu-dropzone {\n  appearance: none;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  gap: 2px;\n  width: 100%;\n  padding: 15px 14px 14px;\n  border-radius: 10px;\n  border: 1px dashed var(--mcu-border-strong);\n  background: color-mix(in srgb, var(--mcu-layer2) 50%, transparent);\n  color: var(--mcu-text);\n  text-align: center;\n  cursor: pointer;\n  transition: border-color 0.12s ease, background-color 0.12s ease;\n}\n.mcu-dropzone:hover:not(:disabled) {\n  border-color: var(--mcu-brand);\n  background: var(--mcu-tint);\n}\n.mcu-dropzone:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: 2px;\n}\n.mcu-dropzone:disabled {\n  opacity: 0.6;\n  cursor: not-allowed;\n}\n.mcu-drop-icon {\n  display: inline-grid;\n  place-items: center;\n  width: 26px;\n  height: 26px;\n  border-radius: 7px;\n  border: 1px solid var(--mcu-border-strong);\n  background: var(--mcu-layer1);\n  font-family: var(--mcu-mono);\n  font-size: 15px;\n  line-height: 1;\n  margin-bottom: 2px;\n}\n.mcu-drop-main {\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 1.45;\n  overflow-wrap: anywhere;\n}\n.mcu-drop-sub {\n  font-size: 11.5px;\n  line-height: 1.5;\n  color: var(--mcu-muted);\n  overflow-wrap: anywhere;\n}\n.mcu-fw {\n  display: flex;\n  flex-direction: column;\n  gap: 9px;\n  min-width: 0;\n  padding-top: 2px;\n  border-top: 1px solid var(--mcu-border);\n}\n.mcu-fw-head {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px 9px;\n  min-width: 0;\n  padding-top: 6px;\n}\n.mcu-format-tag {\n  flex: none;\n  display: inline-block;\n  padding: 1px 7px;\n  border-radius: 4px;\n  border: 1px solid var(--mcu-brand);\n  background: var(--mcu-brand);\n  color: var(--mcu-bg);\n  font-family: var(--mcu-mono);\n  font-size: 11px;\n  font-weight: 700;\n  letter-spacing: 0.04em;\n  line-height: 1.55;\n}\n.mcu-format-tag.is-hex {\n  background: transparent;\n  color: var(--mcu-text);\n}\n.mcu-format-tag.is-bin {\n  background: var(--mcu-layer2);\n  border-color: var(--mcu-border-strong);\n  color: var(--mcu-text);\n}\n.mcu-fw-name {\n  flex: 1 1 160px;\n  min-width: 0;\n  font-size: 13.5px;\n  font-weight: 650;\n  overflow-wrap: anywhere;\n}\n.mcu-fw-size {\n  font-family: var(--mcu-mono);\n  font-size: 12px;\n  color: var(--mcu-muted);\n  white-space: nowrap;\n}\n.mcu-kv {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr);\n  gap: 4px;\n  min-width: 0;\n}\n.mcu-kv > div {\n  display: grid;\n  grid-template-columns: 86px minmax(0, 1fr);\n  gap: 4px 12px;\n  align-items: baseline;\n  min-width: 0;\n  font-size: 12.5px;\n  line-height: 1.55;\n}\n.mcu-kv dt {\n  color: var(--mcu-muted);\n  font-size: 11.5px;\n  white-space: nowrap;\n}\n.mcu-kv dd {\n  min-width: 0;\n  overflow-wrap: anywhere;\n}\n.mcu-sha {\n  font-family: var(--mcu-mono);\n  font-size: 11.5px;\n  line-height: 1.55;\n  overflow-wrap: anywhere;\n  word-break: break-all;\n  user-select: text;\n}\n.mcu-bin-box {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  min-width: 0;\n}\n.mcu-bin-form {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: flex-end;\n  gap: 8px 10px;\n  min-width: 0;\n}\n.mcu-bin-form .mcu-field {\n  flex: 1 1 220px;\n  min-width: 0;\n}\n.mcu-bin-form.is-inline {\n  align-items: center;\n  gap: 6px 12px;\n  padding: 7px 10px;\n  border-radius: 8px;\n  border: 1px solid var(--mcu-border);\n  background: color-mix(in srgb, var(--mcu-layer2) 50%, transparent);\n  font-size: 12px;\n}\n.mcu-bin-current {\n  overflow-wrap: anywhere;\n}\n.mcu-inline-field {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n}\n.mcu-inline-field .mcu-input {\n  width: 150px;\n}\n.mcu-table-block {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  min-width: 0;\n}\n.mcu-table-caption {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: space-between;\n  gap: 2px 10px;\n  font-size: 12px;\n  font-weight: 600;\n  line-height: 1.5;\n}\n.mcu-table-caption > span {\n  font-weight: 400;\n  color: var(--mcu-muted);\n  font-size: 11.5px;\n}\n.mcu-table-scroll {\n  width: 100%;\n  max-width: 100%;\n  overflow-x: auto;\n  border: 1px solid var(--mcu-border);\n  border-radius: 8px;\n  background: var(--mcu-layer1);\n  scrollbar-width: thin;\n}\n.mcu-table-scroll:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: 1px;\n}\n.mcu-table {\n  width: 100%;\n  border-collapse: collapse;\n  font-size: 12px;\n  line-height: 1.5;\n}\n.mcu-table th,\n.mcu-table td {\n  padding: 4px 9px;\n  text-align: left;\n  vertical-align: top;\n  white-space: nowrap;\n  border-bottom: 1px solid var(--mcu-border);\n}\n.mcu-table thead th {\n  position: sticky;\n  top: 0;\n  background: color-mix(in srgb, var(--mcu-layer2) 78%, var(--mcu-layer1));\n  font-family: var(--mcu-sans);\n  font-size: 11px;\n  font-weight: 600;\n  color: var(--mcu-muted);\n  letter-spacing: 0.02em;\n}\n.mcu-table tbody tr:last-child th,\n.mcu-table tbody tr:last-child td {\n  border-bottom: 0;\n}\n.mcu-table tbody tr:nth-child(even) td,\n.mcu-table tbody tr:nth-child(even) th {\n  background: color-mix(in srgb, var(--mcu-layer2) 36%, transparent);\n}\n.mcu-table td.mcu-mono,\n.mcu-table .mcu-mono {\n  font-family: var(--mcu-mono);\n  font-size: 11.5px;\n  font-variant-numeric: tabular-nums;\n}\n.mcu-legend {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px 14px;\n  font-size: 11.5px;\n  line-height: 1.5;\n  color: var(--mcu-muted);\n}\n.mcu-legend-item {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  white-space: nowrap;\n}\n.mcu-swatch {\n  display: inline-block;\n  width: 13px;\n  height: 12px;\n  border-radius: 3px;\n  border: 1px solid var(--mcu-border-strong);\n  background: var(--mcu-layer2);\n}\n.mcu-swatch.is-covered {\n  border-color: color-mix(in srgb, var(--mcu-brand) 62%, var(--mcu-border-strong));\n  background: color-mix(in srgb, var(--mcu-brand) 16%, var(--mcu-layer2));\n}\n.mcu-swatch.is-selected {\n  border-color: var(--mcu-error);\n  background: color-mix(in srgb, var(--mcu-error) 26%, var(--mcu-layer2));\n  box-shadow: inset 0 0 0 1px var(--mcu-error);\n}\n.mcu-legend-note {\n  flex: 1 1 240px;\n  min-width: 0;\n  overflow-wrap: anywhere;\n}\n.mcu-bank-list {\n  display: flex;\n  flex-direction: column;\n  gap: 9px;\n  min-width: 0;\n}\n.mcu-bank {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding: 9px 10px 10px;\n  border-radius: 9px;\n  border: 1px solid var(--mcu-border);\n  background: color-mix(in srgb, var(--mcu-layer2) 32%, transparent);\n  min-width: 0;\n}\n.mcu-bank-head {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 2px 10px;\n  min-width: 0;\n}\n.mcu-bank-titleline {\n  display: inline-flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  gap: 0 8px;\n  min-width: 0;\n}\n.mcu-bank-index {\n  font-size: 13px;\n  font-weight: 700;\n  white-space: nowrap;\n}\n.mcu-bank-name {\n  font-family: var(--mcu-mono);\n  font-size: 12px;\n  overflow-wrap: anywhere;\n}\n.mcu-bank-driver {\n  font-family: var(--mcu-mono);\n  font-size: 10.5px;\n  color: var(--mcu-muted);\n  border: 1px solid var(--mcu-border-strong);\n  border-radius: 4px;\n  padding: 0 5px;\n  line-height: 1.55;\n  white-space: nowrap;\n}\n.mcu-bank-meta {\n  flex: 1 1 240px;\n  min-width: 0;\n  font-size: 11.5px;\n  color: var(--mcu-muted);\n  line-height: 1.5;\n  overflow-wrap: anywhere;\n}\n.mcu-bank-meta code {\n  color: var(--mcu-text);\n  font-size: 11.5px;\n  white-space: nowrap;\n}\n.mcu-bank-tools {\n  display: inline-flex;\n  flex-wrap: wrap;\n  gap: 2px;\n  margin-left: auto;\n}\n.mcu-bank-unknown {\n  padding: 7px 9px;\n  border-radius: 7px;\n  border: 1px dashed var(--mcu-border-strong);\n  font-size: 12px;\n  line-height: 1.55;\n  color: var(--mcu-muted);\n  overflow-wrap: anywhere;\n}\n.mcu-sector-grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fill, minmax(58px, 1fr));\n  gap: 4px;\n  min-width: 0;\n}\n.mcu-sector {\n  appearance: none;\n  display: flex;\n  flex-direction: column;\n  align-items: stretch;\n  gap: 1px;\n  min-width: 0;\n  padding: 3px 5px 3px;\n  border-radius: 5px;\n  border: 1px solid var(--mcu-border-strong);\n  background: var(--mcu-layer1);\n  color: var(--mcu-text);\n  font-family: var(--mcu-mono);\n  text-align: left;\n  line-height: 1.25;\n  cursor: pointer;\n  transition: border-color 0.1s ease, background-color 0.1s ease;\n}\n.mcu-sector:hover:not(:disabled) {\n  border-color: var(--mcu-text);\n}\n.mcu-sector:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: 1px;\n  position: relative;\n  z-index: 1;\n}\n.mcu-sector:disabled {\n  cursor: not-allowed;\n  opacity: 0.62;\n}\n.mcu-sector.is-covered {\n  border-color: color-mix(in srgb, var(--mcu-brand) 55%, var(--mcu-border-strong));\n  background: color-mix(in srgb, var(--mcu-brand) 12%, var(--mcu-layer1));\n}\n.mcu-sector.is-selected {\n  border-color: var(--mcu-error);\n  background: color-mix(in srgb, var(--mcu-error) 22%, var(--mcu-layer1));\n  box-shadow: inset 0 0 0 1px var(--mcu-error);\n}\n.mcu-sector.is-selected.is-covered {\n  background: color-mix(in srgb, var(--mcu-error) 24%, var(--mcu-layer1));\n}\n.mcu-sector-top {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 2px;\n  min-width: 0;\n}\n.mcu-sector-id {\n  font-size: 10.5px;\n  font-weight: 650;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n.mcu-sector-fw {\n  flex: none;\n  width: 5px;\n  height: 5px;\n  border-radius: 50%;\n  background: var(--mcu-brand);\n}\n.mcu-sector.is-selected .mcu-sector-fw {\n  background: var(--mcu-text);\n}\n.mcu-sector-size {\n  font-size: 10px;\n  color: var(--mcu-muted);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n.mcu-sector.is-selected .mcu-sector-size {\n  color: var(--mcu-text);\n}\n.mcu-erase-panel {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 7px 12px;\n  margin-top: 2px;\n  padding-top: 9px;\n  border-top: 1px solid var(--mcu-border);\n  min-width: 0;\n}\n.mcu-erase-info {\n  flex: 1 1 260px;\n  min-width: 0;\n  font-size: 12px;\n  line-height: 1.55;\n  overflow-wrap: anywhere;\n}\n.mcu-erase-selection {\n  display: inline-flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  gap: 0 5px;\n}\n.mcu-erase-selection-scope {\n  display: block;\n  width: 100%;\n  font-family: var(--mcu-mono);\n  font-size: 11px;\n  color: var(--mcu-muted);\n  overflow-wrap: anywhere;\n}\n.mcu-erase-buttons {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n  margin-left: auto;\n}\n.mcu-option-grid {\n  display: grid;\n  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);\n  gap: 12px 22px;\n  min-width: 0;\n}\n.mcu-option {\n  display: flex;\n  align-items: flex-start;\n  gap: 8px;\n  padding: 6px 8px;\n  border-radius: 7px;\n  border: 1px solid transparent;\n  cursor: pointer;\n  min-width: 0;\n}\n.mcu-option:hover {\n  background: var(--mcu-tint);\n}\n.mcu-option.is-checked {\n  border-color: var(--mcu-border-strong);\n  background: var(--mcu-tint);\n}\n.mcu-option.is-checked.is-danger {\n  border-color: color-mix(in srgb, var(--mcu-error) 52%, transparent);\n  background: color-mix(in srgb, var(--mcu-error) 8%, transparent);\n}\n.mcu-option input {\n  flex: none;\n  width: 14px;\n  height: 14px;\n  margin: 2px 0 0;\n  cursor: pointer;\n}\n.mcu-option input:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: 2px;\n}\n.mcu-option-body {\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  min-width: 0;\n}\n.mcu-option-title {\n  font-size: 12.5px;\n  font-weight: 600;\n  line-height: 1.45;\n}\n.mcu-option-desc {\n  font-size: 11.5px;\n  line-height: 1.5;\n  color: var(--mcu-muted);\n  overflow-wrap: anywhere;\n}\n.mcu-pill {\n  display: inline-block;\n  margin-left: 4px;\n  padding: 0 5px;\n  border-radius: 999px;\n  border: 1px solid var(--mcu-border-strong);\n  font-family: var(--mcu-mono);\n  font-size: 10px;\n  font-weight: 500;\n  line-height: 1.55;\n  color: var(--mcu-muted);\n  vertical-align: 1px;\n  white-space: nowrap;\n}\n.mcu-pill.is-recommended {\n  border-color: var(--mcu-brand);\n  color: var(--mcu-text);\n}\n.mcu-tag {\n  display: inline-block;\n  margin-right: 5px;\n  padding: 0 5px;\n  border-radius: 4px;\n  border: 1px solid var(--mcu-border-strong);\n  font-family: var(--mcu-mono);\n  font-size: 11px;\n  line-height: 1.6;\n}\n.mcu-program-foot {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px 16px;\n  min-width: 0;\n}\n.mcu-program-target {\n  flex: 1 1 280px;\n  min-width: 0;\n  font-size: 12.5px;\n  line-height: 1.55;\n  overflow-wrap: anywhere;\n}\n.mcu-program-target code {\n  font-family: var(--mcu-mono);\n}\n.mcu-program-action {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 6px 10px;\n  margin-left: auto;\n  min-width: 0;\n}\n.mcu-program-block {\n  flex: 1 1 200px;\n  text-align: right;\n  min-width: 0;\n}\n.mcu-mem-form {\n  display: grid;\n  grid-template-columns: minmax(0, 1.4fr) minmax(120px, 0.6fr) auto;\n  gap: 10px 12px;\n  align-items: start;\n  min-width: 0;\n}\n.mcu-field-action {\n  justify-content: flex-end;\n  padding-top: 21px;\n}\n.mcu-dump {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding-top: 10px;\n  border-top: 1px solid var(--mcu-border);\n  min-width: 0;\n}\n.mcu-dump-head {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 5px 10px;\n  min-width: 0;\n}\n.mcu-dump-range {\n  font-size: 12.5px;\n  line-height: 1.55;\n  overflow-wrap: anywhere;\n  min-width: 0;\n}\n.mcu-pager {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px 9px;\n  padding: 6px 9px;\n  border-radius: 7px;\n  border: 1px solid var(--mcu-border);\n  background: color-mix(in srgb, var(--mcu-layer2) 42%, transparent);\n  font-size: 12px;\n  line-height: 1.5;\n  min-width: 0;\n}\n.mcu-pager-info {\n  flex: 1 1 240px;\n  min-width: 0;\n  overflow-wrap: anywhere;\n}\n.mcu-hexdump-wrap {\n  width: 100%;\n  max-width: 100%;\n  overflow: hidden;\n  border-radius: 8px;\n  border: 1px solid var(--mcu-border);\n  background: color-mix(in srgb, var(--mcu-layer2) 45%, var(--mcu-layer1));\n}\n.mcu-hexdump {\n  display: grid;\n  grid-template-columns: max-content max-content max-content;\n  column-gap: 18px;\n  row-gap: 0;\n  width: max-content;\n  min-width: 100%;\n  max-height: 430px;\n  overflow: auto;\n  padding: 7px 11px 9px;\n  font-family: var(--mcu-mono);\n  font-size: 12px;\n  line-height: 1.55;\n  font-variant-numeric: tabular-nums;\n  scrollbar-width: thin;\n  outline-offset: -2px;\n}\n.mcu-hexdump:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n}\n.mcu-hexdump-head {\n  grid-column: 1 / -1;\n  display: grid;\n  grid-template-columns: subgrid;\n  column-gap: 18px;\n  padding-bottom: 4px;\n  margin-bottom: 4px;\n  border-bottom: 1px solid var(--mcu-border);\n  font-family: var(--mcu-sans);\n  font-size: 10.5px;\n  font-weight: 600;\n  letter-spacing: 0.03em;\n  color: var(--mcu-muted);\n  white-space: nowrap;\n}\n.mcu-hex-row {\n  grid-column: 1 / -1;\n  display: grid;\n  grid-template-columns: subgrid;\n  column-gap: 18px;\n  white-space: pre;\n}\n.mcu-hex-addr {\n  color: var(--mcu-muted);\n  user-select: text;\n}\n.mcu-hex-bytes {\n  color: var(--mcu-text);\n  user-select: text;\n}\n.mcu-hex-ascii {\n  color: var(--mcu-muted);\n  user-select: text;\n}\n.mcu-write {\n  padding: 0;\n  gap: 0;\n}\n.mcu-write-summary {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  justify-content: space-between;\n  gap: 2px 12px;\n  padding: 12px 15px;\n  cursor: pointer;\n  list-style-position: outside;\n  border-radius: 11px;\n  min-width: 0;\n}\n.mcu-write-summary:hover {\n  background: var(--mcu-tint);\n}\n.mcu-write-summary .mcu-h2::before {\n  content: \"▸\";\n  flex: none;\n  margin-right: 1px;\n  color: var(--mcu-muted);\n  font-family: var(--mcu-mono);\n  font-size: 11px;\n  line-height: 1.7;\n}\n.mcu-write[open] .mcu-write-summary .mcu-h2::before {\n  content: \"▾\";\n}\n.mcu-write-summary:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: -3px;\n}\n.mcu-write[open] > .mcu-write-summary {\n  border-bottom: 1px solid var(--mcu-border);\n  border-radius: 11px 11px 0 0;\n}\n.mcu-write-body {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  padding: 12px 15px 14px;\n  min-width: 0;\n}\n.mcu-write-fields {\n  display: grid;\n  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr) minmax(0, 1fr);\n  gap: 10px 12px;\n  align-items: start;\n  min-width: 0;\n}\n.mcu-core-badge-row {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px 12px;\n  min-width: 0;\n}\n.mcu-core-buttons {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n  min-width: 0;\n}\n.mcu-reg-table {\n  min-width: 360px;\n}\n.mcu-reg-name {\n  font-family: var(--mcu-mono);\n  font-size: 12px;\n  font-weight: 650;\n  text-align: left;\n}\n.mcu-reg-value {\n  font-family: var(--mcu-mono);\n  font-size: 12px;\n  user-select: text;\n}\n.mcu-log-tools {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px 12px;\n  min-width: 0;\n}\n.mcu-log-tools-left,\n.mcu-log-tools-right {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px 12px;\n  min-width: 0;\n}\n.mcu-log-live {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  font-size: 11.5px;\n  color: var(--mcu-muted);\n  white-space: nowrap;\n  margin-right: 2px;\n}\n.mcu-log-card > .mcu-card-head .mcu-hint {\n  overflow-wrap: anywhere;\n}\n.mcu-log-scroll {\n  height: min(56vh, 560px);\n  min-height: 200px;\n  overflow-y: auto;\n  overflow-x: hidden;\n  border: 1px solid var(--mcu-border);\n  border-radius: 8px;\n  background: color-mix(in srgb, var(--mcu-layer2) 40%, var(--mcu-layer1));\n  padding: 3px 0;\n  scrollbar-width: thin;\n}\n.mcu-log-scroll:focus-visible {\n  outline: 2px solid var(--mcu-brand);\n  outline-offset: 1px;\n}\n.mcu-log-row {\n  display: grid;\n  grid-template-columns: max-content max-content max-content max-content minmax(0, 1fr) max-content;\n  column-gap: 8px;\n  align-items: baseline;\n  padding: 2px 9px 2px 8px;\n  border-left: 3px solid transparent;\n  font-family: var(--mcu-mono);\n  font-size: 11.5px;\n  line-height: 1.6;\n}\n.mcu-log-row + .mcu-log-row {\n  border-top: 1px solid color-mix(in srgb, var(--mcu-border) 55%, transparent);\n}\n.mcu-log-row.is-level-warn {\n  border-left-color: var(--mcu-warn);\n  background: color-mix(in srgb, var(--mcu-warn) 9%, transparent);\n}\n.mcu-log-row.is-level-error {\n  border-left-color: var(--mcu-error);\n  background: color-mix(in srgb, var(--mcu-error) 9%, transparent);\n}\n.mcu-log-row.is-source-openocd:not(.is-level-warn):not(.is-level-error) {\n  border-left-color: color-mix(in srgb, var(--mcu-brand) 55%, transparent);\n  background: color-mix(in srgb, var(--mcu-brand) 4%, transparent);\n}\n.mcu-log-time {\n  color: var(--mcu-muted);\n  white-space: nowrap;\n  font-variant-numeric: tabular-nums;\n}\n.mcu-log-seq {\n  color: var(--mcu-muted);\n  white-space: nowrap;\n  font-variant-numeric: tabular-nums;\n  min-width: 4ch;\n  text-align: right;\n}\n.mcu-log-level {\n  display: inline-block;\n  padding: 0 4px;\n  border-radius: 3px;\n  border: 1px solid var(--mcu-border-strong);\n  font-family: var(--mcu-sans);\n  font-size: 10px;\n  font-weight: 600;\n  line-height: 1.55;\n  color: var(--mcu-muted);\n  white-space: nowrap;\n}\n.mcu-log-level.is-warn {\n  border-color: var(--mcu-warn);\n  color: color-mix(in srgb, var(--mcu-warn) 76%, var(--mcu-text));\n}\n.mcu-log-level.is-error {\n  border-color: var(--mcu-error);\n  color: var(--mcu-error);\n}\n.mcu-log-source {\n  display: inline-block;\n  padding: 0 4px;\n  border-radius: 3px;\n  font-family: var(--mcu-mono);\n  font-size: 9.5px;\n  font-weight: 600;\n  letter-spacing: 0.03em;\n  line-height: 1.65;\n  white-space: nowrap;\n  color: var(--mcu-muted);\n  border: 1px solid var(--mcu-border);\n}\n.mcu-log-source.is-openocd {\n  color: var(--mcu-text);\n  border-color: color-mix(in srgb, var(--mcu-brand) 55%, transparent);\n  background: color-mix(in srgb, var(--mcu-brand) 8%, transparent);\n}\n.mcu-log-source.is-operation {\n  color: var(--mcu-text);\n  border-style: dashed;\n}\n.mcu-log-text {\n  min-width: 0;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n  word-break: break-word;\n  user-select: text;\n}\n.mcu-log-row.is-level-error .mcu-log-text {\n  color: var(--mcu-text);\n  font-weight: 550;\n}\n.mcu-log-op {\n  color: var(--mcu-muted);\n  font-size: 10px;\n  white-space: nowrap;\n}\n.mcu-log-legend {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 3px 13px;\n  font-size: 11px;\n  color: var(--mcu-muted);\n}\n.mcu-log-legend > span {\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  white-space: nowrap;\n}\n.mcu-log-swatch {\n  display: inline-block;\n  width: 10px;\n  height: 10px;\n  border-radius: 2px;\n  border-left: 3px solid var(--mcu-muted);\n  background: var(--mcu-tint);\n}\n.mcu-log-swatch.is-warn {\n  border-left-color: var(--mcu-warn);\n  background: color-mix(in srgb, var(--mcu-warn) 14%, transparent);\n}\n.mcu-log-swatch.is-error {\n  border-left-color: var(--mcu-error);\n  background: color-mix(in srgb, var(--mcu-error) 14%, transparent);\n}\n.mcu-log-swatch.is-openocd {\n  border-left-color: var(--mcu-brand);\n  background: color-mix(in srgb, var(--mcu-brand) 8%, transparent);\n}\n.mcu-toasts {\n  position: absolute;\n  right: 14px;\n  bottom: 10px;\n  z-index: 1200;\n  display: flex;\n  flex-direction: column;\n  gap: 7px;\n  width: min(360px, calc(100% - 28px));\n  max-width: calc(100% - 28px);\n  pointer-events: none;\n}\n.mcu-download-anchor {\n  display: none;\n}\n.mcu-toast {\n  pointer-events: auto;\n  display: flex;\n  align-items: flex-start;\n  gap: 8px;\n  padding: 8px 8px 8px 11px;\n  border-radius: 9px;\n  border: 1px solid var(--mcu-border-strong);\n  border-left-width: 4px;\n  background: var(--mcu-overlay, var(--mcu-layer1));\n  color: var(--mcu-text);\n  box-shadow: var(--mcu-shadow);\n  font-size: 12.5px;\n  line-height: 1.5;\n  min-width: 0;\n}\n.mcu-toast-main {\n  flex: 1 1 auto;\n  min-width: 0;\n  overflow-wrap: anywhere;\n}\n.mcu-toast-title {\n  font-weight: 650;\n}\n.mcu-toast-msg {\n  margin-top: 1px;\n  color: var(--mcu-muted);\n  font-size: 12px;\n  overflow-wrap: anywhere;\n}\n.mcu-toast.is-info {\n  border-left-color: var(--mcu-muted);\n}\n.mcu-toast.is-success {\n  border-left-color: var(--mcu-success);\n  background: color-mix(in srgb, var(--mcu-success) 8%, var(--mcu-overlay, var(--mcu-layer1)));\n}\n.mcu-toast.is-success .mcu-toast-title {\n  color: color-mix(in srgb, var(--mcu-success) 74%, var(--mcu-text));\n}\n.mcu-toast.is-warn {\n  border-left-color: var(--mcu-warn);\n  background: color-mix(in srgb, var(--mcu-warn) 10%, var(--mcu-overlay, var(--mcu-layer1)));\n}\n.mcu-toast.is-warn .mcu-toast-title {\n  color: color-mix(in srgb, var(--mcu-warn) 76%, var(--mcu-text));\n}\n.mcu-toast.is-error {\n  border-left-color: var(--mcu-error);\n  background: color-mix(in srgb, var(--mcu-error) 8%, var(--mcu-overlay, var(--mcu-layer1)));\n}\n.mcu-toast.is-error .mcu-toast-title {\n  color: color-mix(in srgb, var(--mcu-error) 76%, var(--mcu-text));\n}\n.mcu-modal-overlay {\n  position: fixed;\n  inset: 0;\n  z-index: 1100;\n  display: flex;\n  align-items: flex-start;\n  justify-content: center;\n  padding: 22px 14px 32px;\n  overflow-y: auto;\n  overscroll-behavior: contain;\n  background: color-mix(in srgb, var(--mcu-text) 42%, transparent);\n}\n.mcu-modal {\n  display: flex;\n  flex-direction: column;\n  width: min(620px, 100%);\n  margin: auto 0;\n  max-height: none;\n  border-radius: 13px;\n  border: 1px solid var(--mcu-border-strong);\n  background: var(--mcu-bg);\n  color: var(--mcu-text);\n  box-shadow: 0 24px 60px color-mix(in srgb, var(--mcu-text) 34%, transparent);\n  overflow: hidden;\n  min-width: 0;\n}\n.mcu-modal.is-danger {\n  border-color: var(--mcu-error);\n  border-top: 5px solid var(--mcu-error);\n}\n.mcu-modal-head {\n  display: flex;\n  align-items: flex-start;\n  gap: 11px;\n  padding: 15px 18px 11px;\n  border-bottom: 1px solid var(--mcu-border);\n  background: var(--mcu-layer1);\n  min-width: 0;\n}\n.mcu-modal-glyph {\n  flex: none;\n  display: inline-grid;\n  place-items: center;\n  width: 26px;\n  height: 26px;\n  margin-top: 2px;\n  border-radius: 50%;\n  border: 2px solid var(--mcu-text);\n  font-family: var(--mcu-mono);\n  font-size: 15px;\n  font-weight: 700;\n  line-height: 1;\n}\n.mcu-modal.is-danger .mcu-modal-glyph {\n  border-color: var(--mcu-error);\n  color: var(--mcu-error);\n}\n.mcu-modal-heading {\n  min-width: 0;\n  flex: 1 1 auto;\n}\n.mcu-modal-heading h2 {\n  font-size: 17px;\n  font-weight: 700;\n  line-height: 1.35;\n  letter-spacing: 0.01em;\n}\n.mcu-modal-summary {\n  margin-top: 3px;\n  font-size: 12.5px;\n  line-height: 1.55;\n  color: var(--mcu-muted);\n  overflow-wrap: anywhere;\n}\n.mcu-modal.is-danger .mcu-modal-heading h2 {\n  color: color-mix(in srgb, var(--mcu-error) 78%, var(--mcu-text));\n}\n.mcu-modal-body {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  padding: 12px 18px 14px;\n  overflow-y: auto;\n  min-width: 0;\n  font-size: 12.5px;\n  line-height: 1.55;\n}\n.plan-danger-banner {\n  padding: 9px 11px;\n  border-radius: 8px;\n  border: 1px solid color-mix(in srgb, var(--mcu-error) 55%, transparent);\n  background: color-mix(in srgb, var(--mcu-error) 10%, transparent);\n  color: var(--mcu-text);\n  font-size: 12.5px;\n  line-height: 1.6;\n  overflow-wrap: anywhere;\n}\n.plan-danger-banner strong {\n  color: var(--mcu-error);\n}\n.plan-danger-banner.is-strong {\n  border-width: 2px;\n  background: color-mix(in srgb, var(--mcu-error) 15%, transparent);\n  font-size: 13px;\n}\n.plan-rows {\n  display: flex;\n  flex-direction: column;\n  min-width: 0;\n}\n.plan-row {\n  display: grid;\n  grid-template-columns: 92px minmax(0, 1fr);\n  gap: 4px 12px;\n  padding: 6px 0;\n  border-top: 1px solid var(--mcu-border);\n  min-width: 0;\n  align-items: baseline;\n}\n.plan-row:first-child {\n  border-top: 0;\n}\n.plan-row dt {\n  color: var(--mcu-muted);\n  font-size: 11.5px;\n  white-space: nowrap;\n}\n.plan-row dd {\n  min-width: 0;\n  overflow-wrap: anywhere;\n  line-height: 1.6;\n}\n.plan-dim {\n  color: var(--mcu-muted);\n}\n.plan-hash {\n  display: grid;\n  grid-template-columns: max-content minmax(0, 1fr);\n  gap: 2px 7px;\n  align-items: baseline;\n  margin-top: 3px;\n  min-width: 0;\n}\n.plan-hash-k {\n  font-family: var(--mcu-mono);\n  font-size: 10px;\n  font-weight: 600;\n  color: var(--mcu-muted);\n  letter-spacing: 0.03em;\n}\n.plan-hash code {\n  font-family: var(--mcu-mono);\n  font-size: 11px;\n  line-height: 1.55;\n  overflow-wrap: anywhere;\n  word-break: break-all;\n  user-select: text;\n}\n.plan-lines {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  min-width: 0;\n}\n.plan-mono-line {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  gap: 2px 5px;\n  font-family: var(--mcu-mono);\n  font-size: 11.5px;\n  line-height: 1.6;\n  min-width: 0;\n  overflow-wrap: anywhere;\n}\n.plan-note {\n  margin-top: 3px;\n  font-size: 12px;\n  color: var(--mcu-muted);\n  line-height: 1.55;\n}\n.plan-ranges {\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  max-height: 132px;\n  overflow-y: auto;\n  padding: 4px 7px;\n  border-radius: 6px;\n  border: 1px solid var(--mcu-border);\n  background: color-mix(in srgb, var(--mcu-layer2) 45%, transparent);\n  scrollbar-width: thin;\n}\n.plan-range-line {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: baseline;\n  gap: 0 5px;\n  font-family: var(--mcu-mono);\n  font-size: 11px;\n  line-height: 1.6;\n}\n.plan-range-idx {\n  min-width: 5.5ch;\n  color: var(--mcu-muted);\n}\n.plan-hex {\n  font-family: var(--mcu-mono);\n  font-size: 11.5px;\n  line-height: 1.6;\n  overflow-wrap: anywhere;\n  word-break: break-word;\n  user-select: text;\n}\n.plan-footnote {\n  font-size: 11.5px;\n  line-height: 1.55;\n  color: var(--mcu-muted);\n  overflow-wrap: anywhere;\n}\n.mcu-modal-foot {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px 14px;\n  padding: 11px 18px 13px;\n  border-top: 1px solid var(--mcu-border);\n  background: var(--mcu-layer1);\n  min-width: 0;\n}\n.mcu-modal-expiry {\n  flex: 1 1 210px;\n  min-width: 0;\n  font-family: var(--mcu-mono);\n  font-size: 11px;\n  color: var(--mcu-muted);\n  line-height: 1.5;\n  overflow-wrap: anywhere;\n}\n.mcu-modal-actions {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: flex-end;\n  gap: 7px;\n  margin-left: auto;\n}\n@media (max-width: 1000px) {\n  .mcu-setup-form {\n    grid-template-columns: minmax(0, 1fr);\n  }\n  .mcu-option-grid {\n    grid-template-columns: minmax(0, 1fr);\n    gap: 8px;\n  }\n  .mcu-write-fields {\n    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);\n  }\n  .mcu-write-fields .mcu-field:first-child {\n    grid-column: 1 / -1;\n  }\n}\n@media (max-width: 820px) {\n  .mcu-header {\n    padding: 7px 12px 6px;\n  }\n  .mcu-connbar {\n    padding: 0 12px 7px;\n    gap: 3px 11px;\n  }\n  .mcu-opbar,\n  .mcu-resultbar {\n    margin-left: 8px;\n    margin-right: 8px;\n  }\n  .mcu-body {\n    padding: 11px 12px 40px;\n    gap: 10px;\n  }\n  .mcu-card {\n    padding: 11px 12px 12px;\n  }\n  .mcu-occupancy {\n    margin-left: 0;\n  }\n  .mcu-mem-form {\n    grid-template-columns: minmax(0, 1fr) minmax(110px, 0.55fr);\n  }\n  .mcu-mem-form .mcu-field-action {\n    grid-column: 1 / -1;\n    padding-top: 0;\n    flex-direction: row;\n    justify-content: flex-start;\n  }\n  .mcu-mem-form .mcu-field-action .mcu-btn {\n    min-height: 34px;\n  }\n  .mcu-kv > div {\n    grid-template-columns: 78px minmax(0, 1fr);\n  }\n  .mcu-modal-overlay {\n    padding: 12px 8px 20px;\n  }\n  .mcu-modal-head,\n  .mcu-modal-body,\n  .mcu-modal-foot {\n    padding-left: 13px;\n    padding-right: 13px;\n  }\n}\n@media (max-width: 680px) {\n  .mcu-subtitle {\n    display: none;\n  }\n  .mcu-field-pair {\n    grid-template-columns: minmax(0, 1fr);\n  }\n  .mcu-write-fields {\n    grid-template-columns: minmax(0, 1fr);\n  }\n  .mcu-sector-grid {\n    grid-template-columns: repeat(auto-fill, minmax(52px, 1fr));\n  }\n  .mcu-log-row {\n    grid-template-columns: max-content max-content max-content minmax(0, 1fr);\n    row-gap: 1px;\n  }\n  .mcu-log-source {\n    grid-column: 2 / 3;\n  }\n  .mcu-log-text {\n    grid-column: 1 / -1;\n    padding-left: 2px;\n  }\n  .mcu-log-op {\n    display: none;\n  }\n  .mcu-program-action {\n    justify-content: flex-start;\n    margin-left: 0;\n  }\n  .mcu-program-block {\n    text-align: left;\n  }\n  .mcu-erase-buttons {\n    margin-left: 0;\n  }\n  .plan-row {\n    grid-template-columns: minmax(0, 1fr);\n    gap: 1px;\n  }\n  .plan-hash {\n    grid-template-columns: minmax(0, 1fr);\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  .mcu-spinner {\n    animation: none;\n  }\n  .mcu-progress.is-indeterminate .mcu-progress-slide {\n    animation: none;\n    width: 100%;\n    transform: none;\n    opacity: 0.45;\n  }\n  .mcu-btn,\n  .mcu-progress-fill {\n    transition: none;\n  }\n}\n";
    if (!__mcuCss) return __mcuStudioPlugin;
    const __mcuOriginalApply = __mcuStudioPlugin.apply;
    return {
      ...__mcuStudioPlugin,
      apply(ctx) {
        const style = document.createElement('style');
        style.dataset.dshMcuStudio = 'true';
        style.textContent = __mcuCss;
        document.head.appendChild(style);
        if (ctx && typeof ctx.effect === 'function') ctx.effect(() => () => style.remove(), 'mcu-studio: client styles');
        return __mcuOriginalApply.call(this, ctx);
      },
    };
  },
});
