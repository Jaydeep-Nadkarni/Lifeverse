// Lists the files of a build for the Android app, so that the app can tell whether it has the newest
// screens, and check what it downloads. Use: node scripts/list-files.js <folder>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

// Raise it, together with `phoneVersion` in app/lib/screens/screens.dart, when the screens start to
// use something that an installed app does not have. Older apps then keep their screens and ask the
// user to install the new app.
const NEEDS = 1;
const NAME = 'update.json';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

// When the code was last changed, in seconds. It is not the time of the build, because building old
// code again must not replace newer screens.
function changedAt() {
  try {
    if (!git('status', '--porcelain', '.')) return Number(git('log', '-1', '--format=%ct'));
  } catch {
    // Built without Git.
  }
  return Math.floor(Date.now() / 1000);
}

const folder = process.argv[2];
const files = readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name !== NAME)
  .map((entry) => join(entry.parentPath, entry.name))
  .map((file) => {
    const data = readFileSync(file);
    const path = relative(folder, file).replaceAll('\\', '/');
    return { path, size: data.length, sha256: sha256(data) };
  })
  .sort((a, b) => (a.path < b.path ? -1 : 1));

const version = sha256(JSON.stringify(files)).slice(0, 16);
const list = { version, at: changedAt(), needs: NEEDS, files };
writeFileSync(join(folder, NAME), JSON.stringify(list));
console.log(`${NAME}: version ${version}, ${files.length} files`);
