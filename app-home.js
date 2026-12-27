/* App navigation uses ordinary URL fragments, so deep links and Back still work. */
(()=>{
  'use strict';
  const root=document.documentElement,home=document.querySelector('#home-view'),messages=document.querySelector('#series'),watch=document.querySelector('#watch-library');
  if(!home||!messages||!watch)return;
  const map={'#series':'messages','#watch-library':'watch','#main':'home','#personal':'home','#preferences':'home','':'home'};
  let active;
  function render(hash,{scroll=true,focus=false}={}){
    const view=map[hash]||'home';
    root.dataset.appUi='';root.dataset.appView=view;
    home.hidden=view!=='home';messages.hidden=view!=='messages';watch.hidden=view!=='watch';
    active=view;
    if(scroll){window.scrollTo({top:0,behavior:'instant'});if(hash==='#personal')requestAnimationFrame(()=>document.querySelector('#personal')?.scrollIntoView({block:'start'}));}
    if(focus&&view!=='home'){const heading=(view==='messages'?messages:watch).querySelector('h2');heading?.setAttribute('tabindex','-1');heading?.focus({preventScroll:true});}
    window.dispatchEvent(new Event('founderyviewchange'));
  }
  function navigate(hash,{focus=true,openSeries=false}={}){
    if(!Object.hasOwn(map,hash))return false;
    if(location.hash!==hash)history.pushState(null,'',hash||location.pathname+location.search);
    render(hash,{focus});
    if(openSeries){const series=messages.querySelector('details.series');if(series)series.open=true;}
    return true;
  }
  window.FounderyHome={navigate,get view(){return active}};
  document.addEventListener('click',event=>{
    const anchor=event.target.closest('a[href^="#"]');
    if(!anchor||anchor.classList.contains('skip')||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const hash=anchor.getAttribute('href');
    if(!Object.hasOwn(map,hash))return;
    event.preventDefault();navigate(hash,{focus:anchor.id!=='header-search',openSeries:anchor.hasAttribute('data-open-series')});
  });
  window.addEventListener('popstate',()=>render(location.hash));
  window.addEventListener('hashchange',()=>render(location.hash));
  render(location.hash,{scroll:false});
})();
