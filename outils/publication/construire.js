'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const esbuild = require('esbuild');

const depot = path.resolve(__dirname, '..', '..');
const sortie = path.resolve(process.argv[2] || '_site');
const version = (process.argv[3] || execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { cwd: depot }).toString().trim()).replace(/[^0-9a-z]/gi, '');
const EXCLUS = /^(\.github\/|outils\/|supabase\/tests\/|app-android\/|serveur\/)/;
const DICTS = ['js/i18n-dict.js', 'js/academy/academy-dict.js'];
const LANGUES = { en: 0, es: 1, ar: 2 };

fs.rmSync(sortie, { recursive: true, force: true });
const fichiers = execFileSync('git', ['ls-files', '-z'], { cwd: depot }).toString().split('\0').filter(f => f && !EXCLUS.test(f));
for (const f of fichiers) {
  const d = path.join(sortie, f);
  fs.mkdirSync(path.dirname(d), { recursive: true });
  fs.copyFileSync(path.join(depot, f), d);
}

const fenetre = { I18N_DICT: undefined };
const ctx = vm.createContext({ window: fenetre });
for (const f of DICTS) vm.runInContext(fs.readFileSync(path.join(depot, f), 'utf8'), ctx, { filename: f });
const tout = fenetre.I18N_DICT;
for (const f of DICTS) {
  const sandbox = { window: { I18N_DICT: {} } };
  vm.runInContext(fs.readFileSync(path.join(depot, f), 'utf8'), vm.createContext(sandbox));
  const cles = Object.keys(sandbox.window.I18N_DICT);
  for (const [l, i] of Object.entries(LANGUES)) {
    const t = {};
    for (const k of cles) { const v = (tout[k] || [])[i]; if (v) t[k.replace(/\s+/g, ' ').trim()] = v; }
    const code = `(window.I18N_LANGS=window.I18N_LANGS||{}).${l}=Object.assign(window.I18N_LANGS.${l}||{},${JSON.stringify(t)});`;
    fs.writeFileSync(path.join(sortie, f.replace(/\.js$/, `.${l}.js`)), code);
  }
}

let avant = 0, apres = 0;
const aCompacter = [];
(function parcourir(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name), rel = path.relative(sortie, p).split(path.sep).join('/');
    if (e.isDirectory()) { if (!/^js\/vendor$/.test(rel)) parcourir(p); continue; }
    if (/\.(js|css)$/.test(e.name) && !/\.min\.(js|css)$/.test(e.name)) aCompacter.push([p, rel]);
  }
})(sortie);
for (const [p, rel] of aCompacter) {
  const src = fs.readFileSync(p, 'utf8');
  const r = esbuild.transformSync(src, { loader: rel.endsWith('.css') ? 'css' : 'js', minify: true, charset: 'utf8', legalComments: 'none', sourcefile: rel });
  avant += Buffer.byteLength(src); apres += Buffer.byteLength(r.code);
  if (process.env.DETAIL) console.log(rel, Buffer.byteLength(src), Buffer.byteLength(r.code));
  fs.writeFileSync(p, r.code);
}

const SUPA = 'wqgnwbhwopzlwxnydgti.supabase.co';
const regle = (empreintes, evalAutorise) => [
  "default-src 'self'",
  `script-src 'self' 'wasm-unsafe-eval'${evalAutorise ? " 'unsafe-eval'" : ''} ${empreintes.join(' ')} https://challenges.cloudflare.com https://unpkg.com https://cdn.jsdelivr.net https://giscus.app https://gc.zgo.at`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  `img-src 'self' data: blob: https://i.ytimg.com https://${SUPA} https://*.goatcounter.com`,
  `media-src 'self' blob: https://${SUPA}`,
  `connect-src 'self' data: blob: https://i.ytimg.com https://${SUPA} wss://${SUPA} https://formsubmit.co https://abacus.jasoncameron.dev https://fonts.googleapis.com https://fonts.gstatic.com https://*.workers.dev https://www.gstatic.com https://cdn.jsdelivr.net https://unpkg.com https://*.goatcounter.com https://challenges.cloudflare.com`,
  "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com https://challenges.cloudflare.com https://giscus.app",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://formsubmit.co",
  "manifest-src 'self'"
].join('; ');
const crypto = require('crypto');
const html = fs.readdirSync(sortie).filter(f => f.endsWith('.html')).map(f => path.join(sortie, f));
for (const f of html) {
  let s = fs.readFileSync(f, 'utf8').replace(/\.(js|css)\?v=[0-9a-z]+/gi, `.$1?v=${version}`);
  if (/<meta http-equiv="Content-Security-Policy"/i.test(s)) throw new Error('CSP déjà présente : ' + f);
  if (/<[a-z][^>]*\son[a-z]+=/i.test(s.replace(/<script[\s\S]*?<\/script>/gi, ''))) throw new Error('attribut on…= interdit par la CSP : ' + f);
  const empreintes = [];
  s.replace(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi, (m, attrs = '', code) => {
    if (/\ssrc=/i.test(attrs) || /type=["']?application\/ld\+json/i.test(attrs) || !code.trim()) return m;
    empreintes.push(`'sha256-${crypto.createHash('sha256').update(code, 'utf8').digest('base64')}'`);
    return m;
  });
  const meta = `<meta http-equiv="Content-Security-Policy" content="${regle(empreintes, path.basename(f) === 'admin.html')}">`;
  if (!/<meta charset="[^"]*"\s*\/?>/i.test(s)) throw new Error('meta charset absente : ' + f);
  s = s.replace(/(<meta charset="[^"]*"\s*\/?>)/i, `$1\n  ${meta}`);
  fs.writeFileSync(f, s);
}
const sw = path.join(sortie, 'sw.js');
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/(["'])ya-v\d+\1/, `"ya-${version}"`));
if (!/ya-[0-9a-z]{7}/i.test(fs.readFileSync(sw, 'utf8'))) throw new Error('version du service worker non remplacée');
fs.writeFileSync(path.join(sortie, '.nojekyll'), '');

console.log(`${fichiers.length} fichiers, version ${version}`);
console.log(`code compacté : ${(avant / 1024).toFixed(0)} Ko → ${(apres / 1024).toFixed(0)} Ko (${aCompacter.length} fichiers)`);
for (const f of DICTS) for (const l of Object.keys(LANGUES)) console.log(`${f.replace(/\.js$/, `.${l}.js`)} : ${(fs.statSync(path.join(sortie, f.replace(/\.js$/, `.${l}.js`))).size / 1024).toFixed(0)} Ko`);
