'use strict';
const mediaJobs=new Map();
function originalMedia(manifestUrl){
 if(mediaJobs.has(manifestUrl))return mediaJobs.get(manifestUrl);
 const job=(async()=>{
  const response=await fetch(manifestUrl);if(!response.ok)throw new Error('Media unavailable');
  const manifest=await response.json();let total=0;const buffers=[];
  for(const part of manifest.parts){
   const url=new URL(part.url,location.origin);if(url.origin!==location.origin)throw new Error('Invalid media location');
   const r=await fetch(url);if(!r.ok)throw new Error('Media unavailable');const b=await r.arrayBuffer();if(b.byteLength!==part.bytes)throw new Error('Incomplete media');buffers.push(b);total+=b.byteLength;
  }
  if(total!==manifest.bytes)throw new Error('Incomplete media');
  const blob=new Blob(buffers,{type:manifest.type});
  if(crypto.subtle){const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');if(hash!==manifest.sha256)throw new Error('Media integrity check failed');}
  return URL.createObjectURL(blob);
 })();mediaJobs.set(manifestUrl,job);job.catch(()=>mediaJobs.delete(manifestUrl));return job;
}
for(const video of document.querySelectorAll('video[data-media-manifest]')){
 const button=video.nextElementSibling?.matches('.media-load')?video.nextElementSibling:null;
 const load=async()=>{if(video.dataset.loading)return;video.dataset.loading='true';video.setAttribute('aria-busy','true');if(button)button.disabled=true;
  try{video.src=await originalMedia(video.dataset.mediaManifest);video.load();video.removeAttribute('aria-busy');if(button)button.hidden=true;if(!matchMedia('(prefers-reduced-motion:reduce)').matches||button)await video.play().catch(()=>{});}
  catch{delete video.dataset.loading;video.removeAttribute('aria-busy');if(button)button.disabled=false;video.dispatchEvent(new Event('pause'));}
 };
 if(button)button.addEventListener('click',load);
 if(video.autoplay)load();
}
for(const link of document.querySelectorAll('a[data-media-manifest]'))link.addEventListener('click',async e=>{
 e.preventDefault();link.setAttribute('aria-busy','true');try{const a=document.createElement('a');a.href=await originalMedia(link.dataset.mediaManifest);a.download=link.dataset.mediaFilename;document.body.append(a);a.click();a.remove();}finally{link.removeAttribute('aria-busy');}
});
