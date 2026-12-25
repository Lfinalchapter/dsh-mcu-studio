import { McuStudioService } from './service.js';
import { API_PATHS, createWebHandler } from './routes.js';

export const name = 'mcu-studio';
export const inject = ['webServer'];

/**
 * Host half of the MCU Studio bundle. It owns one probe service for the plugin
 * fiber and exposes it to the same-origin Client view through exact DSH web
 * routes. No profile files or other plugins are modified here.
 */
export function apply(ctx, config = {}) {
  const service = new McuStudioService({ config });
  const disposers = [];
  for (const path of API_PATHS) {
    const dispose = ctx.webServer.register({
      kind: 'exact',
      path,
      handler: createWebHandler(service, path),
    });
    if (typeof dispose === 'function') disposers.push(dispose);
  }
  const dispose = () => {
    for (const off of disposers.splice(0)) {
      try {
        off();
      } catch {
        // Continue disposing the remaining routes.
      }
    }
    void service.dispose();
  };
  if (typeof ctx.effect === 'function') ctx.effect(() => dispose);
  // Kick off read-only environment discovery; GET state exposes progress.
  void service.init().catch(() => {});
}

export { McuStudioService } from './service.js';
export { API_PATHS } from './routes.js';
