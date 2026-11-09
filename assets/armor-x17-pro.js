(()=>{
 'use strict';
 const root=document.querySelector('.x17-pro-page');
 if(!root)return;
 // Specs images may be uploaded to Shopify Files after this template is installed.
 for(const image of root.querySelectorAll('img[data-fallback-src]')){
  const fallback=()=>{image.src=image.dataset.fallbackSrc;image.removeAttribute('data-fallback-src');image.removeEventListener('error',fallback);};
  image.addEventListener('error',fallback);
  if(image.complete&&image.naturalWidth===0)fallback();
 }
 // Use font ink metrics so every line follows the supplied PC/mobile design coordinates.
 async function fitTypography(){
  await Promise.all([document.fonts.load('400 100px X17Pro'),document.fonts.load('600 100px X17Pro'),document.fonts.load('100px BatmanForeverAlternate')]);
  const context=document.createElement('canvas').getContext('2d');
  for(const text of root.querySelectorAll('text[data-ink]')){
   const [x,y,w,h]=text.dataset.ink.split(',').map(Number);
   const family=text.classList.contains('model-name')?'BatmanForeverAlternate':'X17Pro';
   context.font=`${text.getAttribute('font-weight')||400} 100px ${family}`;
   const metrics=context.measureText(text.textContent);
   const ascent=metrics.actualBoundingBoxAscent,descent=metrics.actualBoundingBoxDescent;
   const inkWidth=metrics.actualBoundingBoxLeft+metrics.actualBoundingBoxRight;
   if(ascent+descent<=0||inkWidth<=0)continue;
   const size=100*h/(ascent+descent);
   text.setAttribute('font-size',size.toFixed(3));
   text.setAttribute('y',(y+h*ascent/(ascent+descent)).toFixed(3));
   text.setAttribute('x',(x+metrics.actualBoundingBoxLeft*w/inkWidth).toFixed(3));
   text.setAttribute('textLength',(w*metrics.width/inkWidth).toFixed(3));
  }
  root.dataset.typographyReady='true';
 }
 fitTypography().catch(()=>{root.dataset.typographyReady='fallback';});
 const tabs=[...root.querySelectorAll('[role=tab]')];
 const panels=[...root.querySelectorAll('[role=tabpanel]')];
 const productNav=root.querySelector('#faq_nav');
 // The theme fixes this bar below its header, so reserve its real height in flow.
 // ResizeObserver also follows the mobile dropdown and any theme font changes.
 function reserveNavSpace(){
  const detached=['fixed','absolute'].includes(getComputedStyle(productNav).position);
  root.style.setProperty('--x17-product-nav-height',(detached?Math.ceil(productNav.getBoundingClientRect().height):0)+'px');
 }
 new ResizeObserver(reserveNavSpace).observe(productNav);
 reserveNavSpace();
 const siteHeader=document.getElementById('site-control');
 function syncHeaderHeight(){
  if(!siteHeader)return;
  const top=window.scrollY>0&&siteHeader.classList.contains('nav-hidden')?0:siteHeader.offsetHeight;
  productNav.style.setProperty('top',top+'px','important');
 }
 if(siteHeader)new ResizeObserver(syncHeaderHeight).observe(siteHeader);
 requestAnimationFrame(syncHeaderHeight);
 function headerOffset(){
  const header=document.getElementById('site-control');
  if(!header)return 0;
  const position=getComputedStyle(header).position;
  return ['sticky','fixed'].includes(position)?Math.max(0,header.getBoundingClientRect().bottom):0;
 }
 let featuresScroll=0;
 function showTab(name,{scroll=true}={}){
  const isSpecs=name==='specs';
  const features=root.querySelector('#featurescontent');
  if(isSpecs&&!features.hidden&&scroll)featuresScroll=window.scrollY;
  for(const button of tabs){const active=button.dataset.panel===name;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;button.closest('li').classList.toggle('active-button',active);}
  for(const panel of panels){panel.hidden=panel.id!==(isSpecs?'speccontent':'featurescontent');panel.style.display='';}
  const dropdown=root.querySelector('.subnav-dd');
  if(dropdown){dropdown.classList.remove('is-open');const toggle=dropdown.querySelector('.subnav-dd__toggle');toggle.setAttribute('aria-expanded','false');toggle.textContent=tabs.find(button=>button.dataset.panel===name).textContent;}
  if(scroll){
   const navBottom=root.querySelector('#faq_nav').getBoundingClientRect().bottom;
   const top=Math.max(0,root.querySelector('#speccontent').getBoundingClientRect().top+window.scrollY-Math.max(navBottom,headerOffset())-10);
   window.scrollTo({top:isSpecs?top:featuresScroll,behavior:'instant'});
   if(isSpecs)requestAnimationFrame(()=>{
    const bottom=Math.max(root.querySelector('#faq_nav').getBoundingClientRect().bottom,headerOffset());
    const diff=root.querySelector('#speccontent').getBoundingClientRect().top-bottom-10;
    if(Math.abs(diff)>1)window.scrollBy({top:diff,behavior:'instant'});
   });
  }
 }
 tabs.forEach(button=>{
  // The layout also loads products-liu.js, which listens on the parent <li>.
  // Stop this handled click there so it cannot override the selected panel.
  button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();showTab(button.dataset.panel);history.replaceState(null,'',button.dataset.panel==='specs'?'#specs':location.pathname+location.search);});
  button.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const next=event.key==='Home'?tabs[0]:event.key==='End'?tabs[1]:tabs.find(x=>x!==button);next.focus();next.click();}});
 });
 if(location.hash==='#specs'){
  showTab('specs',{scroll:false});
  // Align direct Specs links after the browser restores scroll and theme fonts settle.
  const alignInitialSpecs=()=>requestAnimationFrame(()=>{if(location.hash==='#specs')showTab('specs');});
  if(document.readyState==='complete')alignInitialSpecs();
  else window.addEventListener('load',alignInitialSpecs,{once:true});
 }
 const track=root.querySelector('.color-track');
 const swatches=[...root.querySelectorAll('.color-swatch')];
 const slides=[...root.querySelectorAll('.color-slide')];
 const status=root.querySelector('.carousel-status');
 const colors=['Rock Black','Solar Yellow','Jungle Green'];
 let selected=0,raf;
 function update(index){
  selected=index;
  swatches.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
  slides.forEach((slide,i)=>slide.setAttribute('aria-hidden',String(i!==index)));
  status.textContent=colors[index]+', '+(index+1)+' of 3';
 }
 function go(index){const i=(index+3)%3;track.scrollTo({left:track.clientWidth*i,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 swatches.forEach((button,i)=>button.addEventListener('click',()=>go(i)));
 root.querySelector('.carousel-prev').addEventListener('click',()=>go(selected-1));
 root.querySelector('.carousel-next').addEventListener('click',()=>go(selected+1));
 track.addEventListener('scroll',()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>update(Math.min(2,Math.round(track.scrollLeft/track.clientWidth))));},{passive:true});
 track.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();go(selected+(event.key==='ArrowRight'?1:-1));}});
 new ResizeObserver(()=>track.scrollTo({left:track.clientWidth*selected,behavior:'instant'})).observe(track);
 update(0);
})();
