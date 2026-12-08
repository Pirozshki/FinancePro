import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('a11y lint vs historical d1060c4 weeds', () => {
  it('flags micro-type, outline-none, and hover-only delete from pre-235d6b3 UI', () => {
    const fixture = `
export default function HistoricalWeed() {
  return (
    <div>
      <p className="text-[10px] opacity-40 uppercase">Cloud Live Sync</p>
      <input className="bg-transparent focus:outline-none text-[9px]" />
      <button className="text-red-400 opacity-0 group-hover:opacity-100">✕</button>
    </div>
  );
}
`;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-weed-'));
    const file = path.join(dir, 'HistoricalWeed.jsx');
    fs.writeFileSync(file, fixture);

    // Copy into src so eslint.config files glob matches, then remove.
    const target = path.join(root, 'src/components/_a11y_history_weed.jsx');
    fs.writeFileSync(target, fixture);
    try {
      const result = spawnSync('npx', ['eslint', 'src/components/_a11y_history_weed.jsx'], {
        cwd: root,
        encoding: 'utf8',
      });
      assert.notEqual(result.status, 0, 'expected eslint to fail on historical a11y weeds');
      const out = result.stdout + result.stderr;
      assert.match(out, /text-\[10px\]|no-micro-type/);
      assert.match(out, /focus:outline-none|no-outline-none/);
      assert.match(out, /no-hover-only-destructive|opacity-0 group-hover/);
    } finally {
      fs.rmSync(target, { force: true });
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('passes on current src tree', () => {
    const result = spawnSync('npx', ['eslint', 'src'], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  });
});
