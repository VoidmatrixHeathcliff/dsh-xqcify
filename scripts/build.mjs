import { execFileSync } from 'node:child_process';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const esbuild = require.resolve('esbuild/bin/esbuild');
const options = { cwd: root, stdio: 'inherit', windowsHide: true };
const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

function bundle(entry, output, ...args) {
  const flags = [entry, '--bundle', '--outfile=' + output, ...args];
  if (process.platform === 'win32') {
    // esbuild ships a Node launcher on Windows and a native binary on Unix.
    execFileSync(process.execPath, [esbuild, ...flags], options);
  } else {
    execFileSync(esbuild, flags, options);
  }
}

await mkdir(new URL('../lib/', import.meta.url), { recursive: true });
bundle('src/core/index.ts', 'lib/core.js',
  '--platform=neutral', '--target=es2022', '--format=esm', '--sourcemap');
bundle('src/index.ts', 'lib/index.js',
  '--platform=node', '--target=node22', '--format=esm', '--sourcemap', '--packages=external');

// The DSH browser module loader provides React and the host UI primitives at runtime.
bundle('src/client/index.ts', 'lib/client.js',
  '--platform=browser', '--target=es2022', '--format=cjs', '--jsx=automatic',
  '--external:react', ...manifest.dsh.client.external.map(id => '--external:' + id),
  '--banner:js=window.__ModuleLoader__.load({ id: "dsh-xqcify", factory: (require) => { var module = { exports: {} }; var exports = module.exports;',
  '--footer:js=return module.exports; } });');

execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', 'tsconfig.build.json'], options);
const outputs = new Set([manifest.types]);
for (const entry of Object.values(manifest.exports)) {
  if (typeof entry === 'object') {
    outputs.add(entry.types);
    outputs.add(entry.default);
  }
}
for (const output of outputs) {
  const info = await stat(new URL('../' + output, import.meta.url));
  if (!info.isFile() || !info.size) throw new Error('Missing or empty build output: ' + output);
}
console.log('Verified host, client and core bundles and TypeScript declarations.');
