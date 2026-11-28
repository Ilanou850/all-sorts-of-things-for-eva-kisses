// One shared, viewport-sized optical environment. The lens samples a displaced
// strip of that same environment at each edge; DOM text and pictures stay sharp.
export function applyOptics() {
  const field = document.createElement('canvas');
  field.id = 'atmosphere';
  field.setAttribute('aria-hidden','true');
  document.body.prepend(field);
  const context = field.getContext('2d');
  if (!context) return;
  const media = matchMedia('(prefers-reduced-transparency: reduce)');
  const hero = document.querySelector('.hero');
  const heroField = document.createElement('canvas');
  const heroPhoto = new Image();
  let heroReady = false;

  function paintHero() {
    if (!heroPhoto.naturalWidth) return;
    const w = heroField.width = Math.ceil(hero.clientWidth * .65);
    const h = heroField.height = Math.ceil(hero.clientHeight * .65);
    const ctx = heroField.getContext('2d');
    const scale = Math.max(w / heroPhoto.naturalWidth, h / heroPhoto.naturalHeight);
    const iw = heroPhoto.naturalWidth * scale, ih = heroPhoto.naturalHeight * scale;
    const mobile = matchMedia('(max-width:735px)').matches;
    ctx.drawImage(heroPhoto, (w-iw)*(mobile ? .64 : .5), (h-ih)*(mobile ? .5 : .53), iw, ih);
    const glow = ctx.createLinearGradient(0,0,w,0);
    const stops = mobile ? [[0,'#f6eddfed'],[.32,'#f3e9dac7'],[.72,'#f2e8da33'],[1,'#f2e8da00']]
      : [[0,'#f4ebdcf5'],[.22,'#f1e7d7e8'],[.51,'#f2e8d85c'],[.78,'#f2e8d800']];
    for (const [at, color] of stops) glow.addColorStop(at,color);
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
    heroReady=true;
  }
  heroPhoto.onload=()=>{paintHero();schedule();};
  heroPhoto.src='/assets/editorial/still-life.webp';
  const panels = new Map();
  const visible = new Set();
  let frame = 0;
  function paintField() {
    const w = field.width = Math.ceil(innerWidth * .6);
    const h = field.height = Math.ceil(innerHeight * .6);
    const gradient = context.createLinearGradient(0,0,w,h);
    gradient.addColorStop(0,'#fdfbf6');gradient.addColorStop(.55,'#faf7f1');gradient.addColorStop(1,'#efe7db');
    context.fillStyle = gradient;context.fillRect(0,0,w,h);
    for (const [x,y,r,tint] of [[.91,.15,.49,'229,237,242'],[.1,.84,.60,'236,220,199'],[.70,.92,.48,'242,228,229']]) {
      const radius = Math.max(w,h)*r;
      const glow = context.createRadialGradient(x*w,y*h,0,x*w,y*h,radius);
      glow.addColorStop(0,'rgba('+tint+',.7)');glow.addColorStop(1,'rgba('+tint+',0)');
      context.fillStyle=glow;context.fillRect(0,0,w,h);
    }
    const light = context.createLinearGradient(0,h*.3,w,h*.8);
    for (const [at,alpha] of [[0,0],[.18,0],[.22,.31],[.26,0],[.77,0],[.81,.42],[.87,0],[1,0]]) light.addColorStop(at,'rgba(255,255,255,'+alpha+')');
    context.fillStyle=light;context.fillRect(0,0,w,h);
  }
  function refract() {
    frame=0;
    if (media.matches) return;
    const heroBox=hero.getBoundingClientRect();
    for (const panel of visible) {
      const canvas=panels.get(panel), box=panel.getBoundingClientRect();
      const w=Math.ceil(box.width*.65), h=Math.ceil(box.height*.65);
      if (!w || !h) continue;
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
      const ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,w,h);
      const onHero=heroReady && hero.contains(panel);
      const source=onHero ? heroField : field;
      const x0=onHero ? heroBox.left : 0, y0=onHero ? heroBox.top : 0;
      const ratioX=source.width/(onHero ? heroBox.width : innerWidth);
      const ratioY=source.height/(onHero ? heroBox.height : innerHeight);
      const sample=(x,y,sw,sh,dx,dy,dw,dh)=>ctx.drawImage(source,(x-x0)*ratioX,(y-y0)*ratioY,sw*ratioX,sh*ratioY,dx,dy,dw,dh);
      const depth=Math.min(8,Math.ceil(h/5));
      // Refraction increases towards the curved rim. Each band samples
      // farther across the backdrop than the adjacent inner band.
      for(let i=0;i<depth;i++){
        const bend=(1-i/depth)**2, n=bend*14;
        ctx.globalAlpha=.35+bend*.28;
        sample(box.left+n,box.top+n,box.width-n*2,2,i,i,w-i*2,1.15);
        sample(box.left+n,box.bottom-n-2,box.width-n*2,2,i,h-i-1,w-i*2,1.15);
        sample(box.left+n,box.top+n,2,box.height-n*2,i,i,1.15,h-i*2);
        sample(box.right-n-2,box.top+n,2,box.height-n*2,w-i-1,i,1.15,h-i*2);
      }
      ctx.globalAlpha=1;
    }
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(refract);}
  const intersection=new IntersectionObserver(entries=>{
    for(const e of entries){if(e.isIntersecting)visible.add(e.target);else visible.delete(e.target);}
    schedule();
  });
  // Older WebKit lacks CSS corner-shape. A path with straight tangents and a
  // flattened fourth-order corner maintains the radius at every aspect ratio.
  const nativeCurve=CSS.supports('corner-shape','superellipse(1.6)');
  const resize=new ResizeObserver(entries=>{
    if(!nativeCurve) for(const e of entries){
      const el=e.target,w=el.offsetWidth,h=el.offsetHeight;
      if(!w || !h || !el.matches('.tile,.hero'))continue;
      const r=Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius)||16,w/2,h/2),q=.19*r;
      el.style.clipPath='path("M '+r+' 0 H '+(w-r)+' C '+(w-q)+' 0 '+w+' '+q+' '+w+' '+r+' V '+(h-r)+' C '+w+' '+(h-q)+' '+(w-q)+' '+h+' '+(w-r)+' '+h+' H '+r+' C '+q+' '+h+' 0 '+(h-q)+' 0 '+(h-r)+' V '+r+' C 0 '+q+' '+q+' 0 '+r+' 0 Z")';
    }
    schedule();
  });
  for (const el of document.querySelectorAll('.glass')) {
    const c=document.createElement('canvas');c.className='lens';c.setAttribute('aria-hidden','true');el.prepend(c);panels.set(el,c);intersection.observe(el);resize.observe(el);
  }
  if (!nativeCurve)document.querySelectorAll('.tile,.hero').forEach(el=>resize.observe(el));
  paintField();schedule();
  addEventListener('resize',()=>{paintField();paintHero();schedule();});
  addEventListener('scroll',schedule,{passive:true});
}
