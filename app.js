'use strict';

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => Array.from(parent.querySelectorAll(selector));
const html = document.documentElement;
const onChange = (query, callback) => query.addEventListener ? query.addEventListener('change', callback) : query.addListener(callback);

// Navigation, time in Harare and page position.
const nav = $('#main-nav');
const menuButton = $('.menu-toggle');
function menu(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  nav.classList.toggle('open', open);
}
menuButton.addEventListener('click', () => {
  const open = !nav.classList.contains('open');
  menu(open);
  if (open) $('a',nav).focus({preventScroll:true});
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    menu(false);
    menuButton.focus();
  }
});
document.addEventListener('click', event => {
  if (!menuButton.contains(event.target)) menu(false);
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.site-header')) menu(false);
});
onChange(matchMedia('(min-width: 801px)'), () => menu(false));
const clock = $('.clock');
const harare = new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Harare', hour:'2-digit', minute:'2-digit',hourCycle:'h23'});
function setTime(){
  const current = harare.format(new Date());
  clock.textContent = current + ' CAT';
  clock.dateTime = current;
}
setTime();
setInterval(setTime, 10000);

const motion = $('#motion-toggle');
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
let preference = 'on';
try { preference = localStorage.getItem('tadi-motion') || 'on'; } catch {}
const canAnimate = () => html.dataset.motion === 'on';
function syncMotion(){
  const animate = preference !== 'off' && !systemMotion.matches;
  html.dataset.motion = animate ? 'on' : 'off';
  motion.hidden = false;
  motion.disabled = systemMotion.matches;
  motion.textContent = systemMotion.matches ? 'Reduced motion' : animate ? 'Motion on' : 'Motion off';
  motion.setAttribute('aria-pressed',String(animate));
  motion.title = systemMotion.matches ? 'Following your device settings' : 'Toggle animations';
  if(!animate) resetDepth();
}
motion.addEventListener('click', () => {
  preference = canAnimate() ? 'off' : 'on';
  try { localStorage.setItem('tadi-motion', preference); } catch {}
  syncMotion();
});
onChange(systemMotion,syncMotion);

const disc = $('.disc');
const hero = $('.hero');
const header = $('.site-header');
const anchors = $$('#main-nav a, .talk');
const sections = anchors.map(link => document.querySelector(link.hash));
function resetDepth(){
  disc.style.removeProperty('--dx');
  disc.style.removeProperty('--dy');
}
syncMotion();
hero.addEventListener('pointermove',event => {
  if (!canAnimate() || event.pointerType !== 'mouse') return;
  const rect = hero.getBoundingClientRect();
  disc.style.setProperty('--dx', ((event.clientX - rect.left) / rect.width - .5) * 24 + 'px');
  disc.style.setProperty('--dy', ((event.clientY - rect.top) / rect.height - .5) * 20 + 'px');
},{passive:true});
hero.addEventListener('pointerleave',resetDepth);
const ribbon = $('.ribbon');
const track = $('.ribbon-track');
const items = $('ul', track);
function expandRibbon(){
  if(!items.offsetWidth) return;
  const copies = Math.max(2,Math.ceil(ribbon.clientWidth / items.offsetWidth)+1);
  if(copies === track.childElementCount) return;
  while(track.childElementCount > 1) track.lastElementChild.remove();
  for(let i=1;i<copies;i++){
    const repeat = items.cloneNode(true);
    repeat.setAttribute('aria-hidden','true');
    track.append(repeat);
  }
  track.style.setProperty('--copies',copies);
}
expandRibbon();
let scheduled = false;
function refreshPosition(){
  scheduled = false;
  const offset = header.offsetHeight + window.innerHeight * .19;
  const bottom = html.scrollHeight - window.innerHeight;
  const active = sections.reduce((current,section,i) => section.getBoundingClientRect().top <= offset ? i : current, -1);
  const progress = Math.min(1, Math.max(0,window.scrollY / Math.max(1,bottom)));
  anchors.forEach((link,i) => {
    if(i === (progress > .99 ? sections.length - 1 : active)) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
  header.style.setProperty('--progress',progress.toFixed(4));
}
function requestRefresh(){
  if(!scheduled){
    scheduled = true;
    requestAnimationFrame(refreshPosition);
  }
}
window.addEventListener('scroll',requestRefresh,{passive:true});
window.addEventListener('resize',()=>{expandRibbon();requestRefresh();},{passive:true});
if ('ResizeObserver' in window) new ResizeObserver(requestRefresh).observe(document.body);
if(document.fonts) document.fonts.ready.then(()=>{expandRibbon();requestRefresh();});
if('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(!entry.isIntersecting) return;
      if(canAnimate()) entry.target.classList.add('appear');
      reveal.unobserve(entry.target);
    });
  },{threshold:.06});
  $$('.reveal').forEach(element=>reveal.observe(element));
  new IntersectionObserver(entries=>{
    ribbon.classList.toggle('still', !entries[0].isIntersecting);
  }).observe(ribbon);
}

// Project navigation also works with the standard tablist keyboard controls.
const tabs = $$('[role=tab]');
const panels = tabs.map(tab=>document.getElementById(tab.getAttribute('aria-controls')));
const tabList = $('.tabs');
function selectProject(index,focus = false){
  tabs.forEach((tab,i)=>{
    const chosen = i === index;
    tab.setAttribute('aria-selected',String(chosen));
    tab.tabIndex = chosen ? 0 : -1;
    panels[i].hidden = !chosen;
  });
  if(focus) tabs[index].focus();
}
tabs.forEach((tab,i)=>{
  tab.addEventListener('click',()=>selectProject(i));
  tab.addEventListener('keydown',event=>{
    const target = { ArrowRight:(i+1)%tabs.length, ArrowLeft:(i+tabs.length-1)%tabs.length, Home:0, End:tabs.length-1 }[event.key];
    if(typeof target === 'number'){
      event.preventDefault();
      selectProject(target,true);
    }
  });
  panels[i].setAttribute('role','tabpanel');
  panels[i].tabIndex = 0;
});
selectProject(0);
tabList.hidden = false;

// This is a hand-drawn example, independent of employer data and services.
const scrub = $('#scrub');
const frame = $('#frame-readout');
function trackBall(){
  const t = (Number(scrub.value)-1)/89;
  const y = 177 - 71*t - Math.sin(t*Math.PI)*27;
  const place = (selector, x, y) => $(selector).setAttribute('transform', 'translate('+x+' '+y+')');
  place('#near-player',84-12*t,166+30*t);
  place('#far-player',515-11*t,149-28*t);
  place('#tennis-ball',119+346*t,y);
  frame.textContent = 'Frame ' + scrub.value;
  scrub.setAttribute('aria-valuetext', frame.textContent + ' of 90');
}
scrub.addEventListener('input',trackBall);
trackBall();
const outputs = ['access','billing','I think it’s access.'];
let sample = 0;
$('#try-case').addEventListener('click',()=>{
  sample = (sample+1)%outputs.length;
  $('#sample-result').textContent = outputs[sample];
  $('#sample-judgment').textContent = ['PASS','FAIL · wrong class','FAIL · extra words'][sample];
  $('#sample-judgment').classList.toggle('fail',sample !== 0);
});

const cases = {
  shava:{
    category:'Shava.ai',
    title:'Training data, reviewed by people',
    lead:'I founded Shava.ai to give AI teams a way to collect, label and review training data.',
    notes:[
      ['Deciding what counts','If a player is partly hidden, should a box cover only the visible area? I use questions like this to make the labelling rules precise before a team starts work.'],
      ['Types of data','For images and video, we use boxes, segmentation and keypoints. For text, we mark names, intent and sentiment. We also work on audio transcription and custom data collection.'],
      ['Quality review','I compare examples against the instructions and record difficult cases so the next reviewer can follow the same decision.']
    ]
  },
  vision:{
    category:'SportAI',
    title:'Tracking a rally',
    lead:'A good annotation has to make sense in the frames before and after it.',
    notes:[
      ['The challenge','A player can become hard to see behind a net or another player. A single uncertain frame can affect the rest of a sequence.'],
      ['My role','I annotated tennis and padel footage using bounding boxes, polygons and polylines in CVAT and Labelbox. I checked visibility changes across frames and documented edge cases.'],
      ['Preparing the data','I used Python, Pandas and OpenCV to help automate repetitive processing and prepare consistent exports for computer vision workflows.']
    ]
  },
  cli:{
    category:'Talent.Africa',
    title:'Repeatable prompt tests',
    lead:'I built a Python command-line tool to test prompts during my software development internship.',
    notes:[
      ['Why I built it','Changing a prompt can fix one answer and break another. I wanted a straightforward way to repeat a check after a change.'],
      ['How I used it','The CLI let me run prompts consistently and review the responses. I also investigated bugs and documented test findings for the team.'],
      ['The example','The sample checks both meaning and format. An answer can identify the right category and still fail a one-word instruction. The examples are illustrative and run entirely in this page.']
    ]
  }
};
const projectDialog = $('#project-dialog');
const gallery = $('#gallery');
let previousFocus;
function openDialog(dialog,source){
  previousFocus = source;
  dialog.showModal();
  document.body.classList.add('locked');
  dialog.scrollTop=0;
}
for(const dialog of [projectDialog,gallery]){
  $('.close',dialog).addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{
    if(dialog===gallery && event.target === $('.gallery-inner')) dialog.close();
    if(event.target!==dialog) return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom) dialog.close();
  });
  dialog.addEventListener('close',()=>{
    document.body.classList.remove('locked');
    if(previousFocus) previousFocus.focus({preventScroll:true});
  });
}
$$('[data-project]').forEach(button=>button.addEventListener('click',()=>{
  const item = cases[button.dataset.project];
  $('#dialog-category').textContent = item.category;
  $('#dialog-title').textContent = item.title;
  $('#dialog-lead').textContent = item.lead;
  const body = $('#dialog-body');
  body.replaceChildren();
  for (const [heading,detail] of item.notes){
    const h = document.createElement('h3');
    const p = document.createElement('p');
    h.textContent = heading;
    p.textContent = detail;
    body.append(h,p);
  }
  openDialog(projectDialog,button);
}));

// Source files are shown in full colour, without the masks used in the layout.
const portraits = ['.hero-photo','.balcony img','.window img','.suit img'].map(selector=>$(selector));
const viewer = $('#viewer');
let activePhoto=0;
const thumbs = portraits.map((photo,i)=>{
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Show photo ' + (i+1) + ', ' +photo.alt);
  const img = new Image();
  img.alt='';img.loading='lazy';img.src=photo.src;
  button.append(img);
  button.addEventListener('click',()=>displayPhoto(i));
  $('#thumbs').append(button);
  return button;
});
function displayPhoto(index){
  activePhoto = (index+portraits.length)%portraits.length;
  viewer.src = portraits[activePhoto].src;
  viewer.alt = portraits[activePhoto].alt;
  $('#photo-status').textContent='Photo '+(activePhoto+1)+' of '+portraits.length+'. '+viewer.alt;
  thumbs.forEach((button,i)=>button.setAttribute('aria-pressed',String(activePhoto===i)));
}
$$('[data-photo]').forEach(trigger=>trigger.addEventListener('click',()=>{
  displayPhoto(Number(trigger.dataset.photo));
  openDialog(gallery,trigger);
}));
gallery.addEventListener('keydown',event=>{
  if(event.key==='ArrowRight' || event.key==='ArrowLeft'){
    event.preventDefault();
    displayPhoto(activePhoto+(event.key==='ArrowRight'?1:-1));
    thumbs[activePhoto].focus({preventScroll:true});
  }
});
let swipe;
viewer.addEventListener('touchstart',event=>{
  const t=event.touches[0];
  swipe = event.touches.length === 1 ? [t.clientX,t.clientY] : null;
},{passive:true});
viewer.addEventListener('touchend',event=>{
  if(!swipe) return;
  const t=event.changedTouches[0],dx=t.clientX-swipe[0],dy=t.clientY-swipe[1];
  if(Math.abs(dx)>40 && Math.abs(dx)>1.5*Math.abs(dy)) displayPhoto(activePhoto + (dx<0 ? 1 : -1));
  swipe=null;
},{passive:true});
const email = $('#email');
const copyStatus = $('#copy-status');
let copyTimer;
$('#copy-email').addEventListener('click',async()=>{
  clearTimeout(copyTimer);
  try{
    await navigator.clipboard.writeText(email.textContent.trim());
    copyStatus.textContent = 'Email copied';
  }catch{
    const range = document.createRange();
    range.selectNodeContents(email);
    const selection = window.getSelection();
    selection.removeAllRanges();selection.addRange(range);
    copyStatus.textContent='Address selected. Choose Copy.';
  }
  copyTimer = setTimeout(()=>{copyStatus.textContent='';},3500);
});
refreshPosition();
