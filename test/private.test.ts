// No private text may stand in any file of the repository.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { privateText } from '../tools/private.ts';

const root = path.join(import.meta.dirname, '..');
const NAMES_THE_RULES = ['tools/private.ts', 'test/private.test.ts'];

test('no private text in any file of the repository', () => {
  const list = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' });
  const files = list
    .split('\n')
    .filter(
      (file) =>
        file &&
        !NAMES_THE_RULES.includes(file) &&
        fs.statSync(path.join(root, file), { throwIfNoEntry: false })?.isFile(),
    );
  assert.ok(files.length > 50, 'git found the files');
  for (const file of files) {
    const bytes = fs.readFileSync(path.join(root, file));
    const found = privateText(file) ?? privateText(bytes.toString('utf8')) ?? privateText(bytes.toString('latin1'));
    assert.equal(found, null, `${file}: ${found?.slice(0, 3).join(' | ')}`);
  }
});

test('the check finds private text', () => {
  assert.ok(privateText('look in /Users/somebody/notes.txt'));
  assert.ok(privateText('open LOCALHOST here', ['localhost']));
  assert.equal(privateText('New York to London'), null);
});
