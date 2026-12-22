// Run `npm run stamp` after changing any game file, before committing.
// Browsers keep old copies of files for a while. This gives every file an address that
// changes with its contents, so players never see a mix of old and new.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (name) => readFileSync(new URL(name, root));

export function stamp() {
  const scripts = readdirSync(new URL('js/', root)).filter((f) => f.endsWith('.js')).sort().map((f) => `js/${f}`);
  const assets = readdirSync(new URL('assets/', root)).sort().map((f) => `assets/${f}`);
  // Leave the stamps themselves out, or the version would change every time.
  const page = read('index.html').toString()
    .replace(/<meta name="version" content="[^"]*">/, '<meta name="version" content="">')
    .replace(/<script type="importmap">.*<\/script>/, '<script type="importmap"></script>')
    .replace(/(style\.css|js\/main\.js)\?v=\w*/g, '$1?v=');
  const hash = createHash('sha256').update(page);
  for (const f of ['style.css', 'vendor/three.min.js', 'vendor/peerjs.min.js', ...scripts, ...assets]) hash.update(f).update(read(f));
  const version = hash.digest('hex').slice(0, 8);

  const imports = { three: `./vendor/three.min.js?v=${version}` };
  for (const f of scripts) imports[`./${f}`] = `./${f}?v=${version}`;
  const html = page
    .replace('<meta name="version" content="">', `<meta name="version" content="${version}">`)
    .replace('<script type="importmap"></script>', `<script type="importmap">${JSON.stringify({ imports })}</script>`)
    .replace(/(style\.css|js\/main\.js)\?v=/g, `$1?v=${version}`);
  return { version, html };
}

if (process.argv[1]?.endsWith('stamp.js')) {
  const { version, html } = stamp();
  writeFileSync(new URL('index.html', root), html);
  writeFileSync(new URL('version.txt', root), `${version}\n`);
  console.log(`Stamped version ${version}`);
}
