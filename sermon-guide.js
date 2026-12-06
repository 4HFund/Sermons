/* Shared sermon guide controls. Requires the per-sermon note storage script. */
const sizeButtons=[...document.querySelectorAll('[data-size]')];
function setReadingSize(size){if(!['normal','large','extra'].includes(size))size='normal';document.documentElement.dataset.readingSize=size;sizeButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.size===size)));try{localStorage.setItem('foundery-sermon-reading-size',size)}catch(e){}}
let preferredSize='normal';try{preferredSize=localStorage.getItem('foundery-sermon-reading-size')||'normal'}catch(e){}setReadingSize(preferredSize);
sizeButtons.forEach(b=>b.addEventListener('click',()=>setReadingSize(b.dataset.size)));
const sectionToggle=document.getElementById('section-toggle'),sectionMenu=document.getElementById('section-menu');
const companionStatus=document.getElementById('companion-status');
function notice(message){companionStatus.textContent=message}
function readPref(key,fallback){try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch(e){return fallback}}
function writePref(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch(e){return false}}
function toggleMenu(open){sectionMenu.hidden=!open;sectionToggle.setAttribute('aria-expanded',String(open));if(open)sectionMenu.querySelector('a').focus()}
sectionToggle.addEventListener('click',()=>toggleMenu(sectionMenu.hidden));
document.querySelectorAll('.nav a').forEach(a=>a.addEventListener('click',()=>toggleMenu(false)));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!sectionMenu.hidden){toggleMenu(false);sectionToggle.focus()}});
document.addEventListener('click',e=>{if(!sectionMenu.hidden&&!e.target.closest('.nav'))toggleMenu(false)});
const outline=document.querySelector('.outline-toggle'),settings=document.getElementById('reading-settings');
document.querySelectorAll('a[href="#outline"]').forEach(a=>a.addEventListener('click',()=>outline.open=true));
document.querySelectorAll('a[href="#reading-settings"]').forEach(a=>a.addEventListener('click',()=>settings.open=true));
const themeBtn=document.getElementById('theme-toggle'),liveBtn=document.getElementById('live-toggle');
function theme(dark){document.documentElement.dataset.theme=dark?'dark':'light';themeBtn.setAttribute('aria-pressed',String(dark));themeBtn.textContent=dark?'Light reading':'Dark reading';writePref('foundery-reading-dark',dark);document.querySelector('meta[name=theme-color]').content=dark?'#141c17':'#223a2e'}
theme(readPref('foundery-reading-dark',false)===true);
themeBtn.addEventListener('click',()=>theme(themeBtn.getAttribute('aria-pressed')!=='true'));
function live(on){document.documentElement.dataset.live=String(on);liveBtn.setAttribute('aria-pressed',String(on));liveBtn.textContent=on?'Exit live mode':'Live sermon mode';writePref('foundery-reading-live',on)}
live(readPref('foundery-reading-live',false)===true);
liveBtn.addEventListener('click',()=>{live(liveBtn.getAttribute('aria-pressed')!=='true');notice('Reading mode updated.')});
const points=[...document.querySelectorAll('article[id^="point-"]')],resume=document.getElementById('resume-reading'),progressLabel=document.getElementById('reading-progress-label'),progressBar=document.getElementById('sermon-progress'),fill=document.getElementById('sermon-progress-fill');
const pointCount=points.length;
const positionKey=storageKey+'-position',bookmarkKey=storageKey+'-bookmarks';let current=Math.max(0,Math.min(pointCount,Number(readPref(positionKey,0))||0));
function position(n){current=n;progressLabel.textContent=n+' of '+pointCount+' points';progressBar.setAttribute('aria-valuenow',String(n));fill.style.width=(n/Math.max(1,pointCount)*100)+'%';resume.href='#'+(points[(n||1)-1]?.id||'sermon');resume.textContent=n?'Continue reading · Point '+n+' ↓':'Start reading the sermon ↓'}
position(current);
let pending=false;function track(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;let n=0;for(let i=0;i<points.length;i++){if(points[i].getBoundingClientRect().top<=Math.min(innerHeight*.4,220))n=i+1}const end=document.getElementById('bookmarked').getBoundingClientRect().top;if(n&&end>0&&n!==current){position(n);writePref(positionKey,n)}})}
addEventListener('scroll',track,{passive:true});
document.querySelectorAll('a[href^="#point-"]').forEach(a=>a.addEventListener('click',()=>{let n=points.findIndex(p=>'#'+p.id===a.getAttribute('href'))+1;if(n>=1&&n<=pointCount){position(n);writePref(positionKey,n)}}));
const storedBookmarks=readPref(bookmarkKey,[]);let bookmarks=new Set(Array.isArray(storedBookmarks)?storedBookmarks.filter(n=>Number.isInteger(n)&&n>=1&&n<=pointCount):[]);
const bookmarkButtons=[...document.querySelectorAll('[data-bookmark]')],bookmarkList=document.getElementById('bookmark-list');
function renderBookmarks(){bookmarkList.replaceChildren();document.getElementById('bookmark-empty').hidden=bookmarks.size>0;bookmarkButtons.forEach(b=>{let on=bookmarks.has(Number(b.dataset.bookmark));b.setAttribute('aria-pressed',String(on));b.textContent=on?'★ Saved · Remove bookmark':'☆ Save this point'});[...bookmarks].sort((a,b)=>a-b).forEach(n=>{let a=document.createElement('a');a.className='bookmark-link';a.href='#'+points[n-1].id;a.textContent=n+' · '+points[n-1].querySelector('h3').textContent;bookmarkList.append(a)})}
renderBookmarks();bookmarkButtons.forEach(b=>b.addEventListener('click',()=>{let n=Number(b.dataset.bookmark);if(bookmarks.has(n))bookmarks.delete(n);else bookmarks.add(n);const ok=writePref(bookmarkKey,[...bookmarks]);renderBookmarks();if(!ok)notice('Bookmarks could not be saved after closing this page.')}));
fields.forEach(f=>{let feedback=f.nextElementSibling;if(!feedback||!feedback.classList.contains('note-feedback'))return;if(f.value)feedback.textContent=storageOK?'Saved on this device':'Download notes to keep a copy';f.addEventListener('input',()=>{feedback.textContent=storageOK?'Automatically saved on this device':'Unable to save here. Download your notes.'})});
document.getElementById('clear').addEventListener('click',()=>{if(fields.every(f=>!f.value))document.querySelectorAll('.note-feedback').forEach(el=>el.textContent='Your notes stay on this device.')});
const awakeBtn=document.getElementById('awake-toggle');let wake=null,awakeWanted=false;
async function acquireWake(){if(!awakeWanted||document.visibilityState!=='visible'||wake)return;try{wake=await navigator.wakeLock.request('screen');awakeBtn.setAttribute('aria-pressed','true');awakeBtn.textContent='Screen awake · On';notice('Screen will stay awake while this page is visible.');wake.addEventListener('release',()=>{wake=null;awakeBtn.setAttribute('aria-pressed','false');awakeBtn.textContent='Keep screen awake'})}catch(e){awakeWanted=false;notice('Screen wake is unavailable on this device right now.')}}
if('wakeLock' in navigator){awakeBtn.hidden=false;awakeBtn.addEventListener('click',async()=>{awakeWanted=!awakeWanted;if(awakeWanted)await acquireWake();else if(wake)await wake.release()});document.addEventListener('visibilitychange',()=>{if(awakeWanted)acquireWake()})}
document.getElementById('share-sermon').addEventListener('click',async()=>{toggleMenu(false);let url=location.href.split('#')[0];try{if(navigator.share){await navigator.share({title:document.title,url});return}if(navigator.clipboard){await navigator.clipboard.writeText(url);settings.open=true;settings.scrollIntoView();notice('Sermon link copied.');return}}catch(e){if(e.name==='AbortError')return}window.prompt('Copy this sermon link:',url)});
document.getElementById('print-shortcut').addEventListener('click',()=>{toggleMenu(false);window.print()});
function network(){document.getElementById('offline-indicator').hidden=navigator.onLine}addEventListener('online',network);addEventListener('offline',network);network();
if(location.hash==='#reading-settings')settings.open=true;if(location.hash==='#outline')outline.open=true;
