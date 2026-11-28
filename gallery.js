// Sample a lightly underdamped spring into native keyframes. The clock and
// composited transforms stay with the browser, including during reversal.
const flightMs = 630;
const samples = 34;
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');

function spring(t, seconds = .63, stiffness = 135, damping = 21) {
  if (t === 1) return 1;
  const decay = damping / 2;
  const freq = Math.sqrt(stiffness - decay * decay);
  const s = t * seconds;
  return 1 - Math.exp(-decay * s) * (Math.cos(freq * s) + decay / freq * Math.sin(freq * s));
}

function frames(makeFrame) {
  return Array.from({length: samples + 1}, (_, i) => {
    const t = i / samples;
    return {...makeFrame(spring(t), t), offset: t};
  });
}

const mix = (a, b, t) => a + (b - a) * t;

function node(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function pressFeedback(button) {
  let animation;
  let pointer;
  let downAt;
  let lastY;
  let lastAt;
  let speed;

  function light(event) {
    const rect = button.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, (event.clientX - rect.left) / rect.width * 100));
    const y = Math.min(100, Math.max(0, (event.clientY - rect.top) / rect.height * 100));
    button.style.setProperty('--touch-x', x + '%');
    button.style.setProperty('--touch-y', y + '%');
  }
  function release() {
    if (pointer == null) return;
    pointer = null;
    const current = getComputedStyle(button).transform;
    animation?.cancel();
    if (motionPreference.matches) return;
    const depth = current === 'none' ? 1 : new DOMMatrixReadOnly(current).a;
    const ms = Math.min(285, 185 + (performance.now() - downAt) * .15 + speed * 12);
    animation = button.animate(frames((_, t) => ({
      transform: 'scale(' + mix(depth, 1, spring(t, ms / 1000, 510, 39)) + ')'
    })), {duration: ms, easing: 'linear'});
  }
  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = event.pointerId;
    downAt = lastAt = performance.now();
    lastY = event.clientY;
    speed = 0;
    light(event);
    const current = getComputedStyle(button).transform;
    animation?.cancel();
    if (!motionPreference.matches) animation = button.animate([
      {transform: current}, {transform: 'scale(.984)'}
    ], {duration: 110, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'forwards'});
  });
  button.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' || pointer === event.pointerId) light(event);
    if (pointer !== event.pointerId) return;
    const now = performance.now();
    speed = Math.abs(event.clientY - lastY) / Math.max(1, now - lastAt);
    lastY = event.clientY;
    lastAt = now;
  }, {passive: true});
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture', 'blur']) {
    button.addEventListener(type, release);
  }
  return () => { pointer = null; animation?.cancel(); };
}

export function setupGallery({collections, renderProduct}) {
  const dialog = document.querySelector('#gallery');
  const buttons = [...document.querySelectorAll('.collection-open')];
  const buttonsById = new Map(buttons.map(b => [b.closest('.collection').dataset.id, b]));
  const catalog = new Map(collections.map(c => [c.id, c]));
  const clearPress = new Map(buttons.map(b => [b, pressFeedback(b)]));
  let view = null;
  let run = 0;

  function group(products, className) {
    const grid = node('div', className);
    products.forEach(product => {
      const card = node('article', 'gallery-product');
      card.dataset.productId = product.id;
      const markup = renderProduct(product);
      if (typeof markup === 'string') card.innerHTML = markup;
      else card.append(markup);
      grid.append(card);
    });
    return grid;
  }

  function build(collection) {
    const surface = node('div', 'gallery-surface');
    surface.setAttribute('aria-hidden', 'true');
    const shell = node('div', 'gallery-shell');
    const header = node('header', 'gallery-header');
    const heading = node('h2', 'gallery-title', collection.name);
    heading.id = 'gallery-title';
    const close = node('button', 'gallery-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close collection');
    close.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    pressFeedback(close);
    close.addEventListener('click', requestClose);
    header.append(heading, close);
    shell.append(header, group(collection.products.filter(p => p.featured), 'gallery-featured'));
    const extras = collection.products.filter(p => !p.featured);
    if (extras.length) {
      const more = node('section', 'gallery-more');
      more.append(node('h3', 'gallery-subtitle', 'Also on my list'), group(extras, 'gallery-extras'));
      shell.append(more);
    }
    dialog.setAttribute('aria-labelledby', heading.id);
    dialog.replaceChildren(surface, shell);
    return close;
  }

  function setInteractive(ready) {
    for (const grid of dialog.querySelectorAll('.gallery-featured, .gallery-more')) grid.inert = !ready;
    dialog.dataset.phase = ready ? 'open' : view.phase;
    dialog.style.overflow = ready ? '' : 'hidden';
  }

  function cleanFlight() {
    if (!view.flight) return;
    const {animations, plane, hidden, sources} = view.flight;
    for (const animation of animations) animation.cancel();
    plane.remove();
    for (const art of hidden) art.style.removeProperty('visibility');
    for (const tile of sources) tile.style.removeProperty('opacity');
    view.flight = null;
  }

  function finish(open) {
    ++run;
    cleanFlight();
    if (open) {
      view.phase = 'open';
      setInteractive(true);
      return;
    }
    const old = view;
    view = null;
    if (dialog.open) dialog.close();
    dialog.replaceChildren();
    dialog.style.removeProperty('overflow');
    for (const [name, value] of Object.entries(old.bodyStyles)) document.body.style[name] = value;
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo(old.x, old.y);
    old.button.focus({preventScroll:true});
    document.documentElement.style.scrollBehavior = old.scrollBehavior;
    old.button.setAttribute('aria-expanded', 'false');
    delete dialog.dataset.phase;
  }

  function makeFlight() {
    const plane = node('div', 'gallery-flight');
    plane.setAttribute('aria-hidden', 'true');
    plane.inert = true;
    Object.assign(plane.style, {position:'fixed', inset:'0', pointerEvents:'none', overflow:'hidden', zIndex:'2'});
    dialog.querySelector('.gallery-shell').append(plane);
    const hidden = [];
    const sources = [];
    const animations = [];
    function animate(el, keys) {
      const a = el.animate(keys, {duration:flightMs, fill:'both', easing:'linear'});
      a.pause();
      animations.push(a);
    }

    const box = view.button.getBoundingClientRect();
    const width = dialog.clientWidth;
    const height = dialog.clientHeight;
    const top = Math.max(0, box.top), left = Math.max(0, box.left);
    const right = Math.max(0, width - box.right), bottom = Math.max(0, height - box.bottom);
    const surface = dialog.querySelector('.gallery-surface');
    animate(surface, frames(p => {
      const q = Math.max(0, 1 - p);
      return {clipPath: 'inset(' + [top*q, right*q, bottom*q, left*q].map(v => v+'px').join(' ') + ' round '+ 32*q +'px)'};
    }));
    const destinations = new Map([...dialog.querySelectorAll('.gallery-product')].map(card => [card.dataset.productId, card]));
    const tiles = [...view.button.querySelectorAll('.tile[data-product-id]')];
    tiles.forEach(tile => {
      const endArt = destinations.get(tile.dataset.productId)?.querySelector('.art');
      if (!endArt) return;
      const start = tile.getBoundingClientRect();
      const end = endArt.getBoundingClientRect();
      if (!start.width || !end.width) return;
      const clone = tile.cloneNode(true);
      // WebKit's measured path on the thumbnail belongs to its original size.
      // Let the flight follow a fluid border radius as its aspect ratio changes.
      clone.style.removeProperty('clip-path');
      for (const img of clone.querySelectorAll('img')) img.loading = 'eager';
      clone.removeAttribute('id');
      clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
      clone.classList.add('gallery-flying-tile');
      Object.assign(clone.style, {
        position:'absolute', left:'0', top:'0', margin:'0', display:'block', minWidth:'0',
        minHeight:'0', maxWidth:'none', maxHeight:'none', transformOrigin:'top left',
        width:start.width+'px', height:start.height+'px', overflow:'hidden', willChange:'transform'
      });
      plane.append(clone);
      const fromRadius = parseFloat(getComputedStyle(tile).borderTopLeftRadius) || 0;
      const toRadius = parseFloat(getComputedStyle(endArt).borderTopLeftRadius) || 0;
      sources.push(tile);
      tile.style.opacity = '0';
      hidden.push(endArt);
      endArt.style.visibility = 'hidden';
      // Independent lateral arcs let the diagonal previews part before they
      // settle into the collection. Animate the box dimensions so object-fit
      // preserves the product's proportions when the destination ratio changes.
      animate(clone, frames((p,t) => {
        const arc = Math.sin(Math.PI * t) * (1-t);
        const dx = tiles.length < 2 ? 0 : (start.left + start.width/2 < box.left + box.width/2 ? -1 : 1) * Math.min(50, box.width*.095);
        const relativeY = (start.top + start.height/2 - box.top) / box.height - .5;
        const dy = relativeY * Math.min(190, box.height*.48);
        return {
          transform: 'translate3d('+ (mix(start.left,end.left,p)+dx*arc) +'px,'+(mix(start.top,end.top,p)+dy*arc)+'px,0)',
          width: mix(start.width,end.width,p)+'px', height: mix(start.height,end.height,p)+'px',
          borderRadius: mix(fromRadius,toRadius,p)+'px'
        };
      }));
      const labels = clone.querySelectorAll('.tile-label');
      for (const label of labels) animate(label, [{opacity:1},{opacity:0,offset:.3},{opacity:0}]);

    });

    for (const el of dialog.querySelectorAll('.gallery-title, .gallery-subtitle, .gallery-product')) {
      animate(el, [{opacity:0}, {opacity:0,offset:.35}, {opacity:1}]);
    }
    animate(dialog.querySelector('.gallery-close'), [{opacity:0}, {opacity:1,offset:.27}, {opacity:1}]);
    view.flight = {animations, plane, hidden, sources};
  }

  function move(open) {
    if (!view) return;
    const phase = open ? 'opening' : 'closing';
    if (view.phase === phase) return;
    view.phase = phase;
    setInteractive(false);
    if (motionPreference.matches || !Element.prototype.animate) return finish(open);
    const fresh = !view.flight;
    if (fresh) makeFlight();
    const serial = ++run;
    const animations = view.flight.animations;
    for (const a of animations) {
      if (fresh) a.currentTime = open ? 0 : flightMs;
      a.playbackRate = open ? 1 : -1;
      a.play();
    }
    Promise.all(animations.map(a => a.finished)).then(() => {
      if (serial === run && view) finish(open);
    }).catch(() => {}); // cancelled when the viewport or the requested collection changes
  }

  function show(id) {
    const collection = catalog.get(id), button = buttonsById.get(id);
    if (!collection || !button) return;
    if (view?.id === id) {
      if (view.phase === 'closing') move(true);
      return;
    }
    if (view) finish(false);
    clearPress.get(button)();
    const {scrollX:x, scrollY:y} = window;
    const bodyStyles = {};
    for (const key of ['position','left','top','width','overflow']) bodyStyles[key] = document.body.style[key];
    view = {id, button, x, y, bodyStyles, scrollBehavior:document.documentElement.style.scrollBehavior, phase:'idle', flight:null};
    Object.assign(document.body.style, {position:'fixed', left:-x+'px', top:-y+'px', width:'100%', overflow:'hidden'});
    const close = build(collection);
    button.setAttribute('aria-expanded', 'true');
    dialog.showModal();
    dialog.scrollTop = 0;
    close.focus({preventScroll:true});
    move(true);
  }

  const prefix = '#collection/';
  function currentId() {
    if (!location.hash.startsWith(prefix)) return null;
    try { return decodeURIComponent(location.hash.slice(prefix.length)); } catch { return null; }
  }

  function requestClose() {
    if (!view || view.phase === 'closing') return;
    const owned = history.state?.evaCollection === view.id;
    if (owned) history.back();
    else if (currentId() === view.id) {
      const url = new URL(location.href);
      url.hash = '';
      history.replaceState(history.state, '', url);
    }
    move(false);
  }

  function synchronize() {
    const id = currentId();
    if (id && catalog.has(id)) show(id);
    else if (view) move(false);
  }
  for (const [id, button] of buttonsById) {
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-controls',dialog.id);
    button.setAttribute('aria-expanded','false');
    button.addEventListener('click', () => {
      if (!view && currentId() !== id) {
        history.pushState({...history.state, evaCollection:id}, '', prefix + encodeURIComponent(id));
      }
      show(id);
    });
  }
  dialog.addEventListener('cancel', e => { e.preventDefault(); requestClose(); });
  addEventListener('popstate', synchronize);
  addEventListener('hashchange', synchronize);
  // Mobile browser chrome frequently changes only the viewport height while
  // scrolling. Remeasure on the next flight, settle an interrupted flight now.
  addEventListener('resize', () => { if (view?.flight) finish(view.phase !== 'closing'); });
  motionPreference.addEventListener('change', () => { if (view?.flight) finish(view.phase !== 'closing'); });
  synchronize();
}
