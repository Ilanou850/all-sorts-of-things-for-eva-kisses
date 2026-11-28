import {cp, mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.join(root, 'dist');
const stage = await mkdtemp(path.join(root, '.wishlist-build-'));
const publicFiles = new Set([
  'style.css', 'gallery.js', 'optics.js', 'app.js', 'data/collections.json',
  'assets/bookmark.svg', 'assets/social.jpg', 'assets/editorial/still-life.webp',
  'assets/fonts/dm-sans.woff2', 'assets/fonts/LICENSE'
]);

// Quiz exports may contain administrative or private fields. Only publish the
// fields consumed by the wishlist; image provenance stays in the source repo.
const displayFields = [
  'id','category','name','description','indicativePrice','verifiedPrice','currency',
  'interest','status','featured','imageAsset','imageKind','imageCaption','imageAlt',
  'editorialAsset','editorialAlt','editorialCaption','primaryShoppingUrl','linkLabel','notes'
];
const renderingFields = ['scale','offsetX','offsetY','padding','shadowOpacity','shadowBlur','objectFit','objectPosition'];
function pick(source, keys) {
  return Object.fromEntries(keys.filter(key => Object.hasOwn(source,key)).map(key => [key,source[key]]));
}
function forDisplay(p) {
  return {...pick(p,displayFields), imageRendering:pick(p.imageRendering || {},renderingFields)};
}

function checkProduct(p, ids) {
  if (!p.id || ids.has(p.id) || !p.name || p.currency !== 'EUR' ||
      !Number.isFinite(p.indicativePrice) || p.indicativePrice < 0 ||
      (p.verifiedPrice != null && (!Number.isFinite(p.verifiedPrice) || p.verifiedPrice < 0))) {
    throw Error('Invalid catalogue entry: ' + p.id);
  }
  if (p.primaryShoppingUrl && new URL(p.primaryShoppingUrl).protocol !== 'https:') {
    throw Error('Shopping link requires HTTPS: ' + p.id);
  }
  ids.add(p.id);
  for (const asset of [p.imageAsset, p.editorialAsset].filter(Boolean)) {
    if (!/^assets\/[a-z0-9-]+\/[a-z0-9-]+\.(webp|png|jpe?g)$/i.test(asset)) {
      throw Error('Invalid photo path: ' + asset);
    }
    publicFiles.add(asset);
  }
}

try {
  const definitions = JSON.parse(await readFile(path.join(root, 'data/collections.json'), 'utf8'));
  const ids = new Set();
  await mkdir(path.join(stage, 'data'));
  for (const collection of definitions) {
    if (!/^[a-z0-9-]+\.json$/.test(collection.file)) throw Error('Invalid collection filename');
    const data = JSON.parse(await readFile(path.join(root, 'data', collection.file), 'utf8'));
    const selected = data.filter(p => p.status === 'Confirmed');
    selected.forEach(p => checkProduct(p, ids));
    await writeFile(path.join(stage, 'data', collection.file), JSON.stringify(selected.map(forDisplay)));
  }
  for (const file of publicFiles) {
    const dest = path.join(stage, file);
    await mkdir(path.dirname(dest), {recursive:true});
    await cp(path.join(root, file), dest);
  }
  let html = await readFile(path.join(root, 'index.html'), 'utf8');
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const base = process.env.SITE_URL || (host && 'https://' + host);
  if (base) {
    const url = new URL(base);
    if (url.protocol !== 'https:') throw Error('Production site URL requires HTTPS');
    const canonical = url.origin + '/';
    html = html.replace('<!--production-url-->',
      '<link rel="canonical" href="' + canonical + '"><meta property="og:url" content="' + canonical + '">');
    html = html.replace('content="/assets/social.jpg"', 'content="' + canonical + 'assets/social.jpg"');
  } else if (process.env.VERCEL_ENV === 'production') {
    throw Error('Set SITE_URL to the public HTTPS domain or enable Vercel system environment variables.');
  }
  await writeFile(path.join(stage, 'index.html'), html);
  // Replace only the generated distribution after the entire new build passes.
  await rm(out, {recursive:true, force:true});
  await rename(stage, out);
  console.log('Built ' + ids.size + ' wishes in ' + definitions.length + ' collections.');
} finally {
  await rm(stage, {recursive:true, force:true});
}
