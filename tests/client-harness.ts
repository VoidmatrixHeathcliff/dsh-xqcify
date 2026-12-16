import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { compileFunction } from 'node:vm';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { isValidElement, type ReactElement } from 'react';

// Compile the actual browser entry and TSX in memory. The host provides Tooltip
// and the React dispatcher. No DOM, browser profile, or prebuilt lib is needed.
type Client = typeof import('../src/client/index.ts');
type Effect = () => void | (() => void);
type Memo = { deps: readonly unknown[]; cleanup?: () => void; value?: unknown };
type Props = Record<string, any>;

function loadClient(hooks: object): Client {
  const require = createRequire(new URL('../src/client/index.ts', import.meta.url));
  function load(id: string) {
    if (id === 'react') return hooks;
    if (id === '@deepseek-ai/dsh-client-ui-primitives/client') return { Tooltip: 'tooltip' };
    if (!id.endsWith('.tsx') && id !== './index.ts') return require(id);
    const filename = fileURLToPath(new URL('../src/client/' + id, import.meta.url));
    const js = ts.transpileModule(readFileSync(filename, 'utf8'), {
      fileName: filename,
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      },
    }).outputText;
    const exports = {};
    compileFunction(js, ['exports', 'require'], { filename })(exports, load);
    return exports;
  }
  return load('./index.ts') as Client;
}

/** Deterministic hook slots with explicit renders, effect cleanup, and the real JSX element runtime. */
export function clientHarness() {
  const values: unknown[] = [];
  const memos = new Map<number, Memo>();
  const pending: Array<() => void> = [];
  let cursor = 0;
  let tree: ReactElement | undefined;

  function changed(index: number, deps: readonly unknown[]) {
    const old = memos.get(index);
    return !old || old.deps.length !== deps.length || deps.some((dep, i) => !Object.is(old.deps[i], dep));
  }
  function effect(fn: Effect, deps: readonly unknown[]) {
    const index = cursor++;
    if (!changed(index, deps)) return;
    pending.push(() => {
      memos.get(index)?.cleanup?.();
      memos.set(index, { deps, cleanup: fn() || undefined });
    });
  }
  const client = loadClient({
    useRef(value: unknown) {
      const index = cursor++;
      return values[index] ??= { current: value };
    },
    useState(initial: unknown) {
      const index = cursor++;
      if (!(index in values)) values[index] = initial;
      return [values[index], (next: unknown) => { values[index] = next; }];
    },
    useCallback(fn: unknown, deps: readonly unknown[]) {
      const index = cursor++;
      if (changed(index, deps)) memos.set(index, { deps, value: fn });
      return memos.get(index)?.value;
    },
    useLayoutEffect: effect,
    useEffect: effect,
  });

  function render<P>(Component: (props: P) => ReactElement, props: P) {
    cursor = 0;
    tree = Component(props);
    for (const commit of pending.splice(0)) commit();
  }
  function find(type: string): Props[] {
    const found: Props[] = [];
    function visit(node: unknown) {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!isValidElement<Props>(node)) return;
      if (node.type === type) found.push(node.props);
      visit(node.props.children);
    }
    visit(tree);
    return found;
  }
  function unmount() {
    for (const memo of memos.values()) memo.cleanup?.();
    memos.clear();
    values.length = 0;
  }
  return { client, render, find, unmount };
}
