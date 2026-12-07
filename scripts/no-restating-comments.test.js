import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('no-restating-comments lint', () => {
  it('flags historical section-banner comments from mainline UI files', () => {
    const weed = `
export default function Weed() {
  return (
    <div>
      {/* ── HEADER ── */}
      <h1>Finance Pro</h1>
      {/* Search bar */}
      <input />
    </div>
  );
}
`;
    const target = path.join(root, 'src/components/_comment_weed.jsx');
    fs.writeFileSync(target, weed);
    try {
      const result = spawnSync('npx', ['eslint', 'src/components/_comment_weed.jsx'], {
        cwd: root,
        encoding: 'utf8',
      });
      assert.notEqual(result.status, 0);
      const out = result.stdout + result.stderr;
      assert.match(out, /no-section-banner-comments|── HEADER/);
    } finally {
      fs.rmSync(target, { force: true });
    }
  });

  it('passes on current src after comment cleanup', () => {
    const result = spawnSync('npx', ['eslint', 'src'], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stdout + result.stderr);
  });

  it('inventory: no unenforced agent prose rules present', () => {
    // AGENTS.md / .cursor rules are absent; DESIGN_REVIEW.md is human design notes, not agent policy.
    assert.equal(fs.existsSync(path.join(root, 'AGENTS.md')), false);
    assert.equal(fs.existsSync(path.join(root, '.cursor')), false);
    const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
    assert.doesNotMatch(readme, /MUST|ALWAYS|NEVER|agents? must/i);
  });
});
