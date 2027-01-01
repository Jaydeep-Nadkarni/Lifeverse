import { AppError } from '../../http/errors.js';
import { ERROR_CODES } from '../../constants.js';

const TIMEOUT_MS = 8000;
const MAX_CODE = 12_000;
const MAX_FILES = 3;
const CODE_FILE =
  /\.(py|js|jsx|ts|tsx|java|kt|c|cc|cpp|cs|go|rs|rb|swift|scala|php|dart|sql|sh|ipynb|txt|md)$/i;

const problem = (message) =>
  new AppError(400, ERROR_CODES.VALIDATION_FAILED, message, [{ path: 'url', message }]);

// Splits a GitHub link into its parts. Only these parts are ever used to build an address, so a
// link cannot make the server open any other site.
export function parseGithubUrl(text) {
  const url = URL.parse(text);
  if (url?.protocol !== 'https:' || !['github.com', 'www.github.com'].includes(url.hostname)) {
    throw problem('Use a link that starts with https://github.com/.');
  }
  let parts;
  try {
    parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    throw problem('This link is broken.');
  }
  const [owner, repo, type, ...rest] = parts;
  const valid =
    [owner, repo].every((name) => /^[\w.-]+$/.test(name ?? '')) &&
    parts.every((part) => part !== '.' && part !== '..' && !/[\\/]/.test(part));
  if (!valid || !['blob', 'tree', 'commit'].includes(type) || rest.length === 0) {
    throw problem(
      'Link to the file, folder or commit with your solution, not to a whole repository.',
    );
  }
  if (type === 'tree' && rest.length < 2) {
    throw problem('Link to the folder of this one problem, not to the whole repository.');
  }
  return { owner, repo, type, rest };
}

async function open(url, accept) {
  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: accept, 'User-Agent': 'lifeverse-server' },
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new AppError(503, ERROR_CODES.SERVICE_UNAVAILABLE, 'GitHub did not answer. Try again.');
  }
  if (response.status === 404) {
    throw problem('GitHub cannot find this. Check the link, and that the repository is public.');
  }
  if (!response.ok) {
    throw new AppError(
      503,
      ERROR_CODES.SERVICE_UNAVAILABLE,
      'GitHub is not letting us look right now. Try again in a while.',
    );
  }
  return response;
}

const encode = (parts) => parts.map(encodeURIComponent).join('/');

async function readRaw(owner, repo, rest) {
  const url = `https://raw.githubusercontent.com/${encode([owner, repo, ...rest])}`;
  return (await (await open(url, 'text/plain')).text()).slice(0, MAX_CODE);
}

const readApi = async (path) =>
  (await open(`https://api.github.com/repos/${path}`, 'application/vnd.github+json')).json();

// The text of the solution behind a link, with the names of its files.
export async function readSolution(link) {
  const { owner, repo, type, rest } = parseGithubUrl(link);
  let files;
  if (type === 'blob') {
    files = [{ name: rest.at(-1), text: await readRaw(owner, repo, rest) }];
  } else if (type === 'commit') {
    const commit = await readApi(`${encode([owner, repo])}/commits/${encodeURIComponent(rest[0])}`);
    files = (commit.files ?? [])
      .filter(({ filename, patch }) => CODE_FILE.test(filename) && patch)
      .slice(0, MAX_FILES)
      .map(({ filename, patch }) => ({ name: filename, text: patch }));
  } else {
    const [ref, ...folder] = rest;
    const path = `${encode([owner, repo])}/contents/${encode(folder)}?ref=${encodeURIComponent(ref)}`;
    const entries = await readApi(path);
    const names = (Array.isArray(entries) ? entries : [])
      .filter((entry) => entry.type === 'file' && CODE_FILE.test(entry.name))
      // Code first, notes last.
      .toSorted((a, b) => /\.(md|txt)$/i.test(a.name) - /\.(md|txt)$/i.test(b.name))
      .slice(0, MAX_FILES)
      .map(({ name }) => name);
    files = await Promise.all(
      names.map(async (name) => ({
        name,
        text: await readRaw(owner, repo, [...rest, name]),
      })),
    );
  }
  const found = files.filter(({ text }) => text.trim());
  if (found.length === 0) throw problem('There is no code behind this link.');
  return found.map(({ name, text }) => ({
    name,
    text: text.slice(0, MAX_CODE / found.length),
  }));
}
