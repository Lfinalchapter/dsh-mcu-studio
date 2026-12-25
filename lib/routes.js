import { StudioError, asError, publicError } from './errors.js';

export const API_BASE = '/dsh-mcu-studio/api';
export const API_PATHS = [
  `${API_BASE}/state`,
  `${API_BASE}/environment/refresh`,
  `${API_BASE}/connect`,
  `${API_BASE}/disconnect`,
  `${API_BASE}/images`,
  `${API_BASE}/images/inspect`,
  `${API_BASE}/images/remove`,
  `${API_BASE}/plans`,
  `${API_BASE}/plans/execute`,
  `${API_BASE}/cancel`,
  `${API_BASE}/core`,
  `${API_BASE}/memory/read`,
];

const ROUTE_METHODS = {
  [API_PATHS[0]]: ['GET'],
  [API_PATHS[1]]: ['POST'],
  [API_PATHS[2]]: ['POST'],
  [API_PATHS[3]]: ['POST'],
  [API_PATHS[4]]: ['POST'],
  [API_PATHS[5]]: ['POST'],
  [API_PATHS[6]]: ['POST'],
  [API_PATHS[7]]: ['POST'],
  [API_PATHS[8]]: ['POST'],
  [API_PATHS[9]]: ['POST'],
  [API_PATHS[10]]: ['POST'],
  [API_PATHS[11]]: ['POST'],
};

function methodNotAllowed(allow) {
  return new StudioError('METHOD_NOT_ALLOWED', `此接口只接受 ${allow.join(' / ')} 请求。`, {
    status: 405,
    details: { allow },
  });
}

/**
 * Transport-neutral API dispatcher used by both the DSH web route and tests.
 * `body` is the already-parsed JSON value (or undefined for GET).
 */
export async function handleApiRequest({ service, method, path, query, body }) {
  const allowed = ROUTE_METHODS[path];
  if (!allowed) throw new StudioError('NOT_FOUND', '接口不存在。', { status: 404 });
  const verb = String(method ?? 'GET').toUpperCase();
  if (!allowed.includes(verb)) throw methodNotAllowed(allowed);
  const payload = body === undefined || body === null ? {} : body;

  if (path === API_PATHS[0]) {
    const after = Number(query?.after ?? 0);
    return service.getState(Number.isInteger(after) && after > 0 ? after : 0);
  }
  if (path === API_PATHS[1]) {
    const state = await service.refreshEnvironment();
    return { accepted: false, state };
  }
  if (path === API_PATHS[2]) {
    const state = await service.connect(payload);
    return { accepted: true, state };
  }
  if (path === API_PATHS[3]) {
    const state = await service.disconnect(payload);
    return { accepted: true, state };
  }
  if (path === API_PATHS[4]) {
    const image = service.uploadImage(payload);
    return { image };
  }
  if (path === API_PATHS[5]) {
    const { id, ...rest } = payload;
    const image = service.inspectImage(id, rest);
    return { image };
  }
  if (path === API_PATHS[6]) {
    return service.removeImage(payload.id);
  }
  if (path === API_PATHS[7]) {
    const plan = service.createPlan(payload);
    return { plan };
  }
  if (path === API_PATHS[8]) {
    return service.executePlan(payload.planId);
  }
  if (path === API_PATHS[9]) {
    return service.cancel(payload);
  }
  if (path === API_PATHS[10]) {
    const state = await service.coreAction(payload);
    return { state };
  }
  if (path === API_PATHS[11]) {
    const data = await service.readMemory(payload);
    return { data };
  }
  throw new StudioError('NOT_FOUND', '接口不存在。', { status: 404 });
}

function parseUrl(rawUrl) {
  try {
    return new URL(typeof rawUrl === 'string' && rawUrl ? rawUrl : '/', 'http://127.0.0.1');
  } catch {
    return new URL('/', 'http://127.0.0.1');
  }
}

function sendJson(response, status, payload) {
  const text = JSON.stringify(payload);
  if (typeof response.writeHead === 'function') {
    response.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-length': Buffer.byteLength(text),
    });
  }
  if (typeof response.end === 'function') response.end(text);
}

function readRequestBody(request, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let done = false;
    const finish = (error, value) => {
      if (done) return;
      done = true;
      if (error) reject(error);
      else resolve(value);
    };
    request.on('data', (chunk) => {
      if (done) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buffer.length;
      if (total > maxBytes) {
        finish(new StudioError('BODY_TOO_LARGE', '请求体超过允许的大小。', { status: 413 }));
        return;
      }
      chunks.push(buffer);
    });
    request.once('end', () => finish(null, Buffer.concat(chunks)));
    request.once('error', (error) => finish(new StudioError('REQUEST_BODY_FAILED', `读取请求体失败：${asError(error).message}`)));
    request.once('aborted', () => finish(new StudioError('REQUEST_ABORTED', '请求被中断。', { status: 400 })));
  });
}

/**
 * Make the raw Node HTTP handler used by ctx.webServer.register for one exact
 * API path. The host web server supplies authentication/authorization.
 */
export function createWebHandler(service, path) {
  const maxBodyBytes = Math.ceil((32 * 1024 * 1024) / 3) * 4 + 256 * 1024;
  return async (request, response) => {
    const url = parseUrl(request?.url);
    const method = String(request?.method ?? 'GET').toUpperCase();
    const allowed = ROUTE_METHODS[path] ?? ['POST'];
    try {
      if (!allowed.includes(method)) throw methodNotAllowed(allowed);
      let body;
      if (method !== 'GET' && method !== 'HEAD') {
        const contentLength = Number(request?.headers?.['content-length']);
        if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
          request.resume?.();
          throw new StudioError('BODY_TOO_LARGE', '请求体超过允许的大小。', { status: 413 });
        }
        const raw = await readRequestBody(request, maxBodyBytes);
        const text = raw.toString('utf8').trim();
        if (!text) body = {};
        else {
          try {
            body = JSON.parse(text);
          } catch {
            throw new StudioError('INVALID_JSON', '请求体不是有效的 JSON。', { status: 400 });
          }
        }
      }
      const query = Object.fromEntries(url.searchParams.entries());
      const result = await handleApiRequest({ service, method, path, query, body });
      sendJson(response, 200, { ok: true, ...result });
    } catch (error) {
      const err = error instanceof StudioError
        ? error
        : new StudioError('INTERNAL_ERROR', asError(error).message || '插件内部错误。', { status: 500 });
      if (!(error instanceof StudioError)) {
        try {
          service._emit('error', `接口 ${path} 内部错误：${err.message}`);
        } catch {
          // Never fail a response because logging failed.
        }
      }
      sendJson(response, err.status, { ok: false, error: publicError(err) });
    }
  };
}

export { ROUTE_METHODS };
