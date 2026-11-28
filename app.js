import {setupGallery} from './gallery.js';
import {applyOptics} from './optics.js';

const catalogue = document.querySelector('#catalogue');
const filters = document.querySelector('#filters');
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const euro = new Intl.NumberFormat('en-IE', {style:'currency', currency:'EUR', maximumFractionDigits:0});
const paths = {
  sparkles:'M13 3c.7 4.6 2.3 6.2 7 7-4.7.7-6.3 2.4-7 7-.8-4.6-2.4-6.3-7-7 4.6-.8 6.2-2.4 7-7ZM5.8 14.7l.8 2.8 2.8.8-2.8.9-.8 2.8-.9-2.8-2.7-.9 2.7-.8z',
  home:'m3 10 9-7 9 7M5.5 9v11h13V9m-9 11v-6h5v6',
  bag:'M4 8h16l-1 12H5L4 8Zm4 0V6a4 4 0 0 1 8 0v2',
  comfort:'M8 4l4 5 4-5 3 2 2 7-3 1-1-4 1 10H6l1-10-1 4-3-1 2-7 3-2ZM8 4l4 2 4-2M12 9l-3 5m-2 0h10',
  grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  arrow:'M5 12h14m-6-6 6 6-6 6', external:'M6 18 18 6M7 6h11v11'
};
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[name] || paths.grid)+'"/></svg>';
export function priceTier(price) {
  return price >= 500 ? 'Dream' : price >= 250 ? 'Premium' : price >= 100 ? 'Nice' : price >= 40 ? 'Okay' : 'Petit extra';
}
function art(p, preview=false) {
  const editorial = !p.imageAsset && p.editorialAsset;
  const src = p.imageAsset || editorial;
  const photo = editorial || p.imageKind === 'lifestyle' || p.imageRendering?.objectFit === 'cover';
  const r = p.imageRendering || {};
  const num = (v, fallback) => Number.isFinite(v) ? v : fallback;
  const style = '--scale:'+num(r.scale,1)+';--x:'+num(r.offsetX,0)+'%;--y:'+num(r.offsetY,0)+'%;--pad:'+num(r.padding,6)+'%;--shadow:'+num(r.shadowOpacity,.11)+';--blur:'+num(r.shadowBlur,8)+'px';
  const alt = editorial ? p.editorialAlt : p.imageAlt || p.name;
  const position = /^\d{1,3}% \d{1,3}%$/.test(r.objectPosition) ? r.objectPosition : '50% 50%';
  const img = src ? '<img loading="'+(preview && p.category !== 'beauty' ? 'lazy':'eager')+'" decoding="async" src="/'+escapeHTML(src)+'" alt="'+(preview?'':escapeHTML(alt))+'">' : '';
  return '<span class="art '+(photo?'photographic':'cutout')+'" style="'+style+';--position:'+position+'">'+img+'</span>';
}
function imageLabel(p) {
  if (!p.imageAsset && p.editorialAsset) return 'Material study';
  if (!p.imageAsset) return 'Image pending';
  return p.imageCaption || (p.imageKind === 'lifestyle' ? 'Illustrative scene' : '');
}
function shopping(p) {
  try { const url = new URL(p.primaryShoppingUrl); return url.protocol === 'https:' ? url.href : null; } catch { return null; }
}
function renderProduct(p) {
  const url = shopping(p);
  const picture = art(p);
  const label = imageLabel(p);
  const price = p.verifiedPrice ?? p.indicativePrice;
  const link = url ? 'href="'+escapeHTML(url)+'" target="_blank" rel="noopener noreferrer"' : '';
  const action = escapeHTML(p.linkLabel || 'See product');
  return (url ? '<a class="shop-photo" '+link+' aria-label="'+action+' for '+escapeHTML(p.name)+' (opens in a new tab)">'+picture+'</a>' : picture)
   + '<div class="gallery-meta"><div class="details-flags"><span class="interest">'+escapeHTML(p.interest)+'</span><span>'+escapeHTML(priceTier(price))+'</span></div><h3>'+escapeHTML(p.name)+'</h3><div class="price">'+(p.verifiedPrice == null ? 'Approx. ' : '')+euro.format(price)+'</div><p>'+escapeHTML(p.description)+'</p>'
   + (label ? '<span class="photo-note">'+escapeHTML(label)+'</span>' : '') + (p.notes ? '<p class="configuration">'+escapeHTML(p.notes)+'</p>':'')
   + (url ? '<a class="shop-link" '+link+'>'+action+icon('external')+'</a>':'')+'</div>';
}
function preview(p) {
  return '<span class="tile" data-product-id="'+escapeHTML(p.id)+'">'+art(p,true)+'<span class="tile-label"><span class="tile-name">'+escapeHTML(p.name)+'</span></span></span>';
}
function renderCollection(c) {
  const featured = c.products.filter(p=>p.featured);
  const tiles = featured.length ? featured : c.products.slice(0,1);
  const layout = tiles.length===4 ? 'mosaic' : tiles.length===2 ? 'duet' : 'adaptive';
  return '<section class="collection" data-id="'+escapeHTML(c.id)+'" aria-labelledby="heading-'+escapeHTML(c.id)+'"><div class="collection-heading glass"><span class="collection-icon">'+icon(c.icon)+'</span><h3 id="heading-'+escapeHTML(c.id)+'">'+escapeHTML(c.name)+'</h3><span class="item-count">'+c.products.length+' '+(c.products.length===1?'wish':'wishes')+'</span></div>'
    +'<button type="button" class="collection-open glass '+layout+'" aria-describedby="heading-'+escapeHTML(c.id)+'"><span class="tile-layout">'+tiles.map(preview).join('')+'</span><span class="collection-footer"><span>'+ (tiles.some(p=>!p.imageAsset && p.editorialAsset)?'Collection material studies':'Collection preview')+'</span><span class="open-cta" id="open-'+escapeHTML(c.id)+'">Open collection '+icon('arrow')+'</span></span></button></section>';
}
async function read(url) { const res=await fetch(url); if(!res.ok) throw new Error('Catalogue fetch failed'); return res.json(); }
async function initialize() {
  const definitions=await read('/data/collections.json');
  const collections=await Promise.all(definitions.map(async c=>({...c,products:(await read('/data/'+c.file)).filter(p=>p.status==='Confirmed')})));
  catalogue.innerHTML=collections.map(renderCollection).join('');
  catalogue.setAttribute('aria-busy','false');
  for (const c of [{id:'all',shortName:'All',icon:'grid'},...collections]) {
    const b=document.createElement('button');
    b.type='button';b.dataset.filter=c.id;b.setAttribute('aria-pressed',String(c.id==='all'));
    b.innerHTML=icon(c.icon)+'<span>'+escapeHTML(c.shortName)+'</span>';
    filters.append(b);
  }
  filters.addEventListener('click',e=>{
    const b=e.target.closest('[data-filter]'); if(!b)return;
    for(const item of filters.children)item.setAttribute('aria-pressed',String(item===b));
    for(const section of catalogue.children)section.hidden=b.dataset.filter!=='all' && section.dataset.id!==b.dataset.filter;
  });
  setupGallery({collections,renderProduct});
  applyOptics();
}
initialize().catch(()=>{catalogue.setAttribute('aria-busy','false');catalogue.innerHTML='<p>The collections could not load. <a href="/">Try again</a></p>';});
let notice;
function feedback(message) {
  const el=document.querySelector('#feedback');el.textContent=message;clearTimeout(notice);notice=setTimeout(()=>el.textContent='',2600);
}
const shareDialog=document.querySelector('#share-dialog');
async function copy(url) {
  await navigator.clipboard.writeText(url);
  feedback('Wishlist link copied');
}
document.querySelector('#share').addEventListener('click',async()=>{
  const url=document.querySelector('link[rel="canonical"]')?.href || new URL('/',location.origin).href;
  if(navigator.share) {
    try {await navigator.share({title:'My Wishlist',text:'A few lovely things I have had my eye on.',url});return;}
    catch(e) {if(e.name==='AbortError')return;}
  }
  try {await copy(url);} catch {document.querySelector('#share-url').value=url;shareDialog.showModal();document.querySelector('#share-url').select();}
});
document.querySelector('#dismiss-share').onclick=()=>shareDialog.close();
document.querySelector('#manual-copy').onclick=async()=>{
  const input=document.querySelector('#share-url'); input.select();
  try {await copy(input.value);shareDialog.close();}
  catch {if(document.execCommand('copy')) {feedback('Wishlist link copied');shareDialog.close();}else feedback('Select and copy the link');}
};
