// Build the Client half into the loader format DSH's Web module table expects.
// esbuild is a development tool only; the delivered package ships dist/client.js.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const result = await build({
  entryPoints: [path.join(here, 'src', 'main.jsx')],
  outdir: path.join(root, 'dist'),
  bundle: true,
  write: false,
  format: 'iife',
  globalName: '__mcuStudioPlugin',
  platform: 'browser',
  target: ['es2020'],
  jsx: 'transform',
  jsxFactory: 'React.createElement',
  jsxFragment: 'React.Fragment',
  external: ['react'],
  minify: false,
  legalComments: 'none',
  charset: 'utf8',
  logLevel: 'warning',
});
const jsFile = result.outputFiles.find((file) => file.path.endsWith('.js'));
const cssFile = result.outputFiles.find((file) => file.path.endsWith('.css'));
if (!jsFile) throw new Error('esbuild did not emit a JavaScript entry');
const body = jsFile.text;
const css = cssFile ? cssFile.text : '';
const wrapped = [
  "/* Generated from client/src by client/build.mjs. Do not edit dist/client.js directly. */",
  'window.__ModuleLoader__.load({',
  "  id: 'dsh-mcu-studio',",
  '  factory(require) {',
  body,
  `    const __mcuCss = ${JSON.stringify(css)};`,
  '    if (!__mcuCss) return __mcuStudioPlugin;',
  '    const __mcuOriginalApply = __mcuStudioPlugin.apply;',
  '    return {',
  '      ...__mcuStudioPlugin,',
  '      apply(ctx) {',
  "        const style = document.createElement('style');",
  "        style.dataset.dshMcuStudio = 'true';",
  '        style.textContent = __mcuCss;',
  '        document.head.appendChild(style);',
  "        if (ctx && typeof ctx.effect === 'function') ctx.effect(() => () => style.remove(), 'mcu-studio: client styles');",
  '        return __mcuOriginalApply.call(this, ctx);',
  '      },',
  '    };',
  '  },',
  '});',
  '',
].join('\n');
await mkdir(path.join(root, 'dist'), { recursive: true });
await writeFile(path.join(root, 'dist', 'client.js'), wrapped, 'utf8');
console.log(`Built dist/client.js (${Buffer.byteLength(wrapped)} bytes)`);
