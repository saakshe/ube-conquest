// Stops are kept in this GitHub repo: data/conquests.json and photos/. Everyone reads the published files.
// Saving uses the owner's own GitHub token, kept only in their browser. Each save is one commit.
const DIR = 'docs/', FILE = 'data/conquests.json', KEY = 'ube-github-token';
const set = document.querySelector('meta[name=repo]')?.content.trim(), user = /^([^.]+)\.github\.io$/i.exec(location.hostname)?.[1], first = location.pathname.split('/').filter(s => s && !s.includes('.'))[0];
export const REPO = set || (user ? `${user}/${first || user + '.github.io'}` : '');
let token = ''; try { token = localStorage.getItem(KEY) || ''; } catch {}
let branch = '';
async function api(path, { method = 'GET', body, raw } = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}${path}`, { method, cache: 'no-store', headers: { Authorization: 'Bearer ' + token, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' }, body: body && JSON.stringify(body) });
  if (!r.ok) { const e = new Error({ 401: 'GitHub no longer accepts this token. Sign in again with a new one.', 403: 'This token is not allowed to change the repo. It needs Contents: read and write.', 404: `GitHub can't find ${REPO} with this token.` }[r.status] || `GitHub answered ${r.status}.`); e.status = r.status; throw e; }
  return r.json();
}
export const signedIn = () => !!token && !!REPO;
export async function signIn(t) { // check the token before keeping it
  const old = token; token = t.trim(); try { if (!REPO) throw new Error('This only works on your GitHub Pages site.'); const r = await api(''); if (!r.permissions?.push) throw new Error('This token can read the repo but not change it. It needs Contents: read and write.'); branch = r.default_branch; } catch (e) { token = old; throw e; }
  try { localStorage.setItem(KEY, token); } catch {}
}
export function signOut() { token = ''; try { localStorage.removeItem(KEY); } catch {} }
const tidy = d => ({ names: { one: '', two: '', ...d?.names }, stops: Array.isArray(d?.stops) ? d.stops : [] });
export async function load() {
  if (signedIn()) try { return tidy(await api(`/contents/${DIR}${FILE}`, { raw: true })); } catch (e) { if (e.status === 401) signOut(); } // the owner sees a save at once
  const r = await fetch(FILE, { cache: 'no-cache' }); if (!r.ok) throw new Error('No data'); return tidy(await r.json());
}
const b64 = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(blob); });
// change(data) edits the latest saved data. add: [{path, blob}], remove: [path]
export async function commit(message, change, add = [], remove = [], progress = () => {}) {
  branch ||= (await api('')).default_branch; const tree = [];
  for (const [i, p] of add.entries()) { progress(`Uploading photo ${i + 1} of ${add.length}…`); tree.push({ path: DIR + p.path, mode: '100644', type: 'blob', sha: (await api('/git/blobs', { method: 'POST', body: { content: await b64(p.blob), encoding: 'base64' } })).sha }); }
  progress('Saving…');
  for (let go = 0; ; go++) try {
    const head = (await api(`/git/ref/heads/${branch}`)).object.sha, base = (await api(`/git/commits/${head}`)).tree.sha, data = tidy(await api(`/contents/${DIR}${FILE}?ref=${head}`, { raw: true })); change(data);
    const gone = remove.length ? new Set((await api(`/git/trees/${base}?recursive=1`)).tree.map(f => f.path)) : null;
    const t = await api('/git/trees', { method: 'POST', body: { base_tree: base, tree: [...tree, ...remove.map(p => DIR + p).filter(p => gone.has(p)).map(path => ({ path, mode: '100644', type: 'blob', sha: null })), { path: DIR + FILE, mode: '100644', type: 'blob', content: JSON.stringify(data, null, 2) + '\n' }] } });
    const c = await api('/git/commits', { method: 'POST', body: { message, tree: t.sha, parents: [head] } }); await api(`/git/refs/heads/${branch}`, { method: 'PATCH', body: { sha: c.sha } }); return data;
  } catch (e) { if (![409, 422].includes(e.status) || go > 2) throw e; } // the other person saved at the same moment: redo on top of theirs
}
// A photo saved a moment ago may not be on the site yet, so fall back to the repo itself.
export const fallback = p => `https://raw.githubusercontent.com/${REPO}/HEAD/${DIR}${p}`;
