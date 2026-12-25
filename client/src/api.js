// Same-origin JSON transport for the MCU Studio host API.
// Contract: docs/API-CONTRACT.md. Errors carry the server message verbatim.

export const API_BASE = '/dsh-mcu-studio/api';

export class StudioApiError extends Error {
  constructor(message, code = 'REQUEST_FAILED', status = 0, details = undefined, network = false) {
    super(message);
    this.name = 'StudioApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.network = network;
  }
}

function isAbort(error) {
  return Boolean(error) && (error.name === 'AbortError' || error.code === 20);
}

async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    const init = {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { accept: 'application/json' },
    };
    if (method !== 'GET') {
      init.headers['content-type'] = 'application/json';
      init.body = JSON.stringify(body === undefined ? {} : body);
    }
    if (signal) init.signal = signal;
    response = await fetch(`${API_BASE}${path}`, init);
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new StudioApiError(
      `无法连接到 MCU Studio 服务：${(error && error.message) || '网络错误'}`,
      'NETWORK',
      0,
      undefined,
      true,
    );
  }

  let text = '';
  try {
    text = await response.text();
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new StudioApiError('读取服务响应失败：网络中断。', 'NETWORK', response.status, undefined, true);
  }

  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new StudioApiError(
      `服务返回了非 JSON 响应（HTTP ${response.status}）。请确认插件后端已启用并与页面同源。`,
      'BAD_RESPONSE',
      response.status,
    );
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new StudioApiError(`服务响应格式异常（HTTP ${response.status}）。`, 'BAD_RESPONSE', response.status);
  }
  if (payload.ok === false) {
    const error = payload.error && typeof payload.error === 'object' ? payload.error : {};
    throw new StudioApiError(
      String(error.message || `请求失败（HTTP ${response.status}）。`),
      String(error.code || 'ERROR'),
      response.status,
      error.details,
    );
  }
  if (!response.ok) {
    throw new StudioApiError(
      String(payload.message || `请求失败（HTTP ${response.status}）。`),
      `HTTP_${response.status}`,
      response.status,
    );
  }
  return payload;
}

export function getState(after, signal) {
  const cursor = Number.isFinite(after) && after > 0 ? Math.trunc(after) : 0;
  return request(`/state?after=${encodeURIComponent(cursor)}`, { signal });
}

export function postApi(path, body) {
  return request(path, { method: 'POST', body: body === undefined ? {} : body });
}
