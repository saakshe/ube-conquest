// node tools/shots.cjs outDir w h '{"travel":"car"}' t1 t2 ...   (needs a server on :8123)
const { chromium } = require('playwright');
(async () => { const [out, w, h, conf, ...ts] = process.argv.slice(2); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +w, height: +h } });
  p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 500))); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.goto('http://localhost:8123/index.html#capture'); await p.waitForFunction('window.ready', null, { timeout: 40000 }); await p.evaluate(c => film.load(JSON.parse(c)), conf);
  const tag = JSON.parse(conf).travel + JSON.parse(conf).setting; for (const t of ts) { await p.evaluate(t => film.seek(t), +t); await p.screenshot({ path: `${out}/${tag}${String((+t).toFixed(1)).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 88 }); } await b.close(); })();
