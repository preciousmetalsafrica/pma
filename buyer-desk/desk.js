'use strict';
const byId = id => document.getElementById(id);
const onServer = ['http:', 'https:'].includes(location.protocol);
const message = (id, value) => { byId(id).textContent = value; };

function downloadText(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function api(path, body) {
  if (!onServer) throw new Error('Open this desk on the PMA service to check live records.');
  const response = await fetch('/api/v1/' + path, {
    method:body === undefined ? 'GET' : 'POST',
    credentials:'same-origin',
    headers:body === undefined ? {Accept:'application/json'} : {'Content-Type':'application/json',Accept:'application/json'},
    body:body === undefined ? undefined : JSON.stringify(body),
    cache:'no-store',
    signal:AbortSignal.timeout(12000)
  });
  const json = response.headers.get('content-type')?.includes('application/json');
  if (!json) throw new Error('The PMA service is unavailable on this host.');
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(response.status === 429 ? 'Too many requests. Please try again later.' : 'The service could not complete this check.');
    error.status = response.status;
    error.detail = typeof data.detail === 'string' ? data.detail : '';
    throw error;
  }
  return data;
}

function setupChecklist() {
  const boxes = Array.from(document.querySelectorAll('input[name="review"]'));
  const key = 'pma-desk-document-review-v1';
  let saved = [];
  try { const value = JSON.parse((localStorage.getItem('pma-consent-v1') === 'allow' ? localStorage : sessionStorage).getItem(key) || '[]'); if (Array.isArray(value)) saved = value; } catch {}
  boxes.forEach(b => {b.checked = saved.includes(b.value);});
  function refresh() {
    const selected = boxes.filter(b => b.checked).map(b => b.value);
    message('count', selected.length+' of '+boxes.length+' reviewed');
    byId('progress').value = selected.length;
    try {(localStorage.getItem('pma-consent-v1') === 'allow' ? localStorage : sessionStorage).setItem(key, JSON.stringify(selected));} catch {}
  }
  boxes.forEach(b => b.addEventListener('change',refresh));
  byId('clear-checks').onclick = () => {boxes.forEach(b => b.checked = false);refresh();};
  byId('export-checks').onclick = () => {
    const list = boxes.map(b => (b.checked ? '[x] ' : '[ ] ') + b.nextElementSibling.querySelector('b').textContent);
    downloadText('PMA-document-checklist.txt', ['Precious Metals Africa | Buyer document checklist', 'Personal review only', '', ...list].join('\n'));
  };
  refresh();
}

function setupEnquiry() {
  const form = byId('enquiry'), review = byId('review'), send = byId('send');
  let payload, text, revision = 0;
  form.onsubmit = async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    for (const key of Object.keys(data)) data[key] = String(data[key]).trim();
    for (const field of ['name','company','destination','purpose']) {
      if (data[field].length < (field === 'purpose' ? 10 : field === 'name' ? 2 : 1)) {
        form.elements[field].setCustomValidity('Please enter the requested details.');
        form.elements[field].reportValidity();
        form.elements[field].setCustomValidity('');
        return;
      }
    }
    const lines = ['Organisation: '+data.company, 'Destination: '+data.destination,'Form: '+data.form,'Indicative quantity: '+data.quantity+' kg','','Enquiry: '+data.purpose];
    payload = {name:data.name,email:data.email,topic:'International buyer enquiry',message:lines.join('\n'),website:data.website};
    text = ['Precious Metals Africa | Buyer enquiry','Contact: '+data.name,'Email: '+data.email,'',...lines].join('\n');
    message('brief',text);message('send-result','');send.hidden=true;send.disabled=false;
    form.hidden=true;review.hidden=false;byId('edit').hidden=false;byId('edit').focus();
    const current = ++revision;
    message('connection','Your draft is ready to download. No enquiry has been sent.');
    if (!onServer) return;
    try {
      const config = await api('public/config');
      if (current !== revision || typeof config.registration_enabled !== 'boolean' || typeof config.payments_enabled !== 'boolean') return;
      send.textContent = config.mode === 'local-staging' ? 'Save to local staging' : 'Submit to PMA';
      message('connection',config.mode === 'local-staging' ? 'Local staging accepts synthetic enquiries only. Use test contact details.' : 'Review your corporate contact details before submitting to PMA.');
      send.hidden=false;
    } catch { /* An offline draft remains downloadable. */ }
  };
  byId('edit').onclick = () => {revision++;review.hidden=true;form.hidden=false;form.elements.name.focus();};
  byId('download').onclick = () => downloadText('PMA-buyer-enquiry.txt',text);
  send.onclick = async () => {
    send.disabled=true;byId('edit').disabled=true;
    try {
      const result = await api('inquiries',payload);
      if (typeof result.reference !== 'string' || !result.reference || result.status !== 'received') throw new Error('The service returned no confirmed reference.');
      message('send-result','Recorded. Reference: '+result.reference+'. Keep this with your enquiry.');send.hidden=true;byId('edit').hidden=true;
    } catch (error) {
      message('send-result',error.status === 429 ? error.message : 'Receipt could not be confirmed. Keep your draft and check with the desk before submitting again.');
    } finally {byId('edit').disabled=false;send.disabled=false;}
  };
}

function setupVerify() {
  const form = byId('lookup');
  form.onsubmit = async e => {
    e.preventDefault();const button=form.querySelector('button');button.disabled=true;
    const reference=form.elements.reference.value.trim();
    if(reference.length<4){message('lot-result','Enter at least four characters.');button.disabled=false;return;}
    message('lot-result','Checking the public record…');
    try {
      const row=await api('lots/lookup',{reference});
      if (row.status!=='verified_pma_record' || row.reference!==reference) throw new Error('The response did not confirm this reference.');
      message('lot-result',[row.reference,row.material,row.assay_status,row.note].filter(v=>typeof v==='string' && v).join(' · '));
    } catch(error) {
      message('lot-result',error.status===404 && /no public verified/i.test(error.detail) ? 'No released lot record was found for that reference.' : error.status===429 ? error.message : 'Live lot verification is unavailable here. No result has been confirmed.');
    } finally {button.disabled=false;}
  };
  const button=byId('load-register'),out=byId('register-result');
  button.onclick=async()=>{
    button.disabled=true;out.textContent='Checking the register…';
    try {
      const data=await api('diligence/public');
      const rows=Array.isArray(data)?data:(data.records??data.items??data.evidence);
      if(!Array.isArray(rows)) throw new Error('Unsupported response');
      if(!rows.length){out.textContent='No approved records are currently listed in this register.';return;}
      const list=document.createElement('ul');
      for(const row of rows){
        if (!row || typeof row.title !== 'string' || !row.title.trim()) continue;
        const item=document.createElement('li');
        const fields=[row.title,row.issuer,row.reference,row.valid_until].filter(v=>typeof v==='string'&&v.trim());
        item.textContent=fields.join(' · ');
        if(typeof row.download_url==='string' && row.download_url.startsWith('/api/v1/diligence/public/')){
          const u=new URL(row.download_url,location.origin);
          if(u.origin===location.origin && u.pathname.startsWith('/api/v1/diligence/public/')){
            const a=document.createElement('a');a.href=u.href;a.textContent='Download released copy';item.append(' ',a);
          }
        }
        list.append(item);
      }
      if(list.children.length)out.replaceChildren(list);
      else out.textContent='The register returned records this edition could not display.';
    } catch {out.textContent='The live register is unavailable here. No licence or partner claim has been confirmed.';}
    finally {button.disabled=false;}
  };
}
if(byId('checklist')) setupChecklist();
if(byId('enquiry')) setupEnquiry();
if(byId('lookup')) setupVerify();
document.addEventListener('keydown', e => {
  const menu=document.querySelector('.menu[open]');
  if(e.key==='Escape' && menu){menu.open=false;menu.querySelector('summary').focus();}
});
