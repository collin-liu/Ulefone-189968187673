(()=>{
 const boot=root=>{
  if(root.dataset.initialized)return;
  root.dataset.initialized='true';
  const nav=root.querySelector('.a36-nav');
  const tabs=[...root.querySelectorAll('[role=tab]')];
  const toggle=root.querySelector('.a36-menu-toggle');
  const label=toggle.querySelector('.a36-menu-label');
  const tablist=root.querySelector('[role=tablist]');
  const mobile=window.matchMedia('(max-width:767px)');
  const header=document.getElementById('site-control');
  // Park inactive panel content outside the document so mobile image layers
  // cannot remain painted behind the other tab. Reuse the original nodes.
  const panels=tabs.map(tab=>({tab,panel:root.querySelector('#'+tab.getAttribute('aria-controls')),parked:document.createDocumentFragment()}));
  const showPanel=selected=>panels.forEach(({tab,panel,parked})=>{
   const active=tab===selected;
   tab.setAttribute('aria-selected',String(active));
   tab.tabIndex=active?0:-1;
   if(active){
    panel.appendChild(parked);
    panel.hidden=false;
    panel.removeAttribute('inert');
    panel.setAttribute('aria-hidden','false');
   }else{
    panel.hidden=true;
    panel.setAttribute('inert','');
    panel.setAttribute('aria-hidden','true');
    while(panel.firstChild)parked.appendChild(panel.firstChild);
   }
  });
  let lastFeatureY=0,headerOffset=0,frame=0;
  const closeMenu=()=>{nav.classList.remove('a36-menu-open');toggle.setAttribute('aria-expanded','false');};
  const syncHeader=()=>{
   frame=0;
   headerOffset=0;
   if(header){
    const style=getComputedStyle(header);
    if(style.position==='fixed'||style.position==='sticky')headerOffset=Math.max(0,header.getBoundingClientRect().bottom);
   }
   root.style.setProperty('--a36-sticky-top',headerOffset+'px');
  };
  const scheduleHeader=()=>{if(!frame)frame=requestAnimationFrame(syncHeader);};
  const select=(tab,scroll=true)=>{
   const id=tab.getAttribute('aria-controls');
   const productTop=root.getBoundingClientRect().top+window.scrollY;
   if(!root.querySelector('#a36-features').hidden)lastFeatureY=window.scrollY;
   showPanel(tab);
   label.textContent=tab.textContent;
   closeMenu();
   syncHeader();
   if(scroll)window.scrollTo({top:Math.max(0,id==='a36-features'?lastFeatureY:productTop-headerOffset),behavior:'instant'});
   if(mobile.matches)toggle.focus({preventScroll:true});
  };
  toggle.addEventListener('click',()=>{
   const open=!nav.classList.contains('a36-menu-open');
   nav.classList.toggle('a36-menu-open',open);
   toggle.setAttribute('aria-expanded',String(open));
  });
  toggle.addEventListener('keydown',e=>{
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();nav.classList.add('a36-menu-open');toggle.setAttribute('aria-expanded','true');
    tabs.find(el=>el.getAttribute('aria-selected')==='true').focus();
   }
  });
  document.addEventListener('click',e=>{if(!nav.contains(e.target))closeMenu();});
  nav.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();toggle.focus({preventScroll:true});}});
  tabs.forEach((tab,i)=>{
   tab.addEventListener('click',()=>select(tab));
   tab.addEventListener('keydown',e=>{
    let next=i;
    if(e.key==='ArrowRight'||e.key==='ArrowDown')next=(i+1)%tabs.length;
    else if(e.key==='ArrowLeft'||e.key==='ArrowUp')next=(i+tabs.length-1)%tabs.length;
    else if(e.key==='Home')next=0;
    else if(e.key==='End')next=tabs.length-1;
    else return;
    e.preventDefault();select(tabs[next]);
    if(!mobile.matches)tabs[next].focus();
   });
  });
  const syncMode=()=>{closeMenu();tablist.setAttribute('aria-orientation',mobile.matches?'vertical':'horizontal');};
  mobile.addEventListener('change',syncMode);
  window.addEventListener('scroll',scheduleHeader,{passive:true});
  window.addEventListener('resize',scheduleHeader,{passive:true});
  if(header){
   new ResizeObserver(scheduleHeader).observe(header);
   new MutationObserver(scheduleHeader).observe(header,{attributes:true,attributeFilter:['class','style']});
  }
  showPanel(tabs.find(tab=>tab.getAttribute('aria-selected')==='true')||tabs[0]);
  syncMode();syncHeader();
 };
 document.querySelectorAll('.a36-product').forEach(boot);
 document.addEventListener('shopify:section:load',e=>e.target.querySelectorAll('.a36-product').forEach(boot));
})();

