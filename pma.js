const header=document.querySelector('#navbar'),burger=document.querySelector('#navbar-burger'),menu=document.querySelector('#navbar-menu');
const labels=document.body.dataset;
function closeMenu(){burger.classList.remove('is-active');menu.classList.remove('is-active');burger.setAttribute('aria-expanded','false');burger.setAttribute('aria-label',labels.menuOpen||'Open menu')}
burger?.addEventListener('click',()=>{const open=burger.getAttribute('aria-expanded')!=='true';burger.classList.toggle('is-active',open);menu.classList.toggle('is-active',open);burger.setAttribute('aria-expanded',String(open));burger.setAttribute('aria-label',open?(labels.menuClose||'Close menu'):(labels.menuOpen||'Open menu'))});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
addEventListener('scroll',()=>header.classList.toggle('scrolled',scrollY>50),{passive:true});
const video=document.querySelector('#hero-video');
if(video&&matchMedia('(prefers-reduced-motion:reduce)').matches)video.pause();
