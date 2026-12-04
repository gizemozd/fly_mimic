const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
for(const video of document.querySelectorAll('video')){
  // Only the teaser autoplays. User-paused video stays paused on re-entry.
  let autoplayAllowed=video.id==='ppo-video'&&!reducedMotion.matches;
  video.addEventListener('pointerdown',()=>autoplayAllowed=false);
  video.addEventListener('keydown',()=>autoplayAllowed=false);
  new IntersectionObserver(entries=>{
    if(entries[0].isIntersecting&&autoplayAllowed)video.play().catch(()=>{});
    else if(!entries[0].isIntersecting)video.pause();
  },{threshold:.25}).observe(video);
  reducedMotion.addEventListener('change',()=>{if(reducedMotion.matches){autoplayAllowed=false;video.pause();}});
}
fetch('./static/videos/chapters.json').then(r=>r.json()).then(chapters=>{
 const video=document.getElementById('opensim-video'),nav=document.getElementById('opensim-chapters');
 chapters.forEach((chapter,i)=>{const b=document.createElement('button');b.textContent=chapter.label;b.setAttribute('aria-pressed','false');b.onclick=()=>{video.currentTime=chapter.time;video.play().catch(()=>{});};nav.append(b);});
 video.addEventListener('timeupdate',()=>{const i=chapters.findLastIndex(c=>c.time<=video.currentTime);[...nav.children].forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));});
}).catch(()=>{});
