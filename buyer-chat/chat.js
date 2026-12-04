'use strict';
(() => {
  const by = id => document.getElementById(id);
  const storage = 'pma-buyer-chat-session-v1';
  const start = by('chat-start'), startButton = by('chat-start-button'), route = by('chat-route');
  const session = by('chat-session'), compose = by('chat-compose'), message = by('chat-message');
  const send = by('chat-send'), restart = by('chat-restart'), update = by('chat-update');
  const status = by('chat-status'), feedback = by('chat-feedback'), transcript = by('chat-transcript');
  let current = null, draft = null, sending = false, reading = false, closed = false, last = '';
  try {
    const saved = JSON.parse(sessionStorage.getItem(storage) || 'null');
    if (saved && /^[\w-]{24}$/.test(saved.id) && /^[\w-]{43}$/.test(saved.guestToken)) current = saved;
  } catch {}
  const endpoint = () => '/api/chat/' + current.id + '/messages';
  async function request(path, options = {}) {
    const response = await fetch(path, {cache:'no-store', credentials:'omit', ...options,
      signal:AbortSignal.timeout(7000)});
    const data = await response.json();
    if (!response.ok) throw Object.assign(new Error(data.error || 'Chat unavailable.'), {status:response.status});
    return data;
  }
  const post = (path, body, guest = false) => request(path, {method:'POST', body:JSON.stringify(body),
    headers:{'Content-Type':'application/json', ...(guest ? {'X-Guest-Token':current.guestToken} : {})}});
  async function loadRoutes() {
    route.disabled = startButton.disabled = true;
    try {
      const data = await request('/api/chat/routes');
      for (const value of Object.keys(data.routes)) route.add(new Option(value, value));
      route.disabled = startButton.disabled = false;
      status.textContent = 'Choose a topic to start a PMA conversation.';
    } catch {
      status.textContent = 'Chat is unavailable. Reload to try again or use the contact page.';
    }
  }
  function conversation() {
    start.hidden = true;
    session.hidden = false;
    status.textContent = 'Connecting to your conversation…';
    compose.hidden = restart.hidden = false;
    restart.hidden = true;
  }
  function finish(text) {
    closed = true;
    compose.hidden = true;
    restart.hidden = false;
    status.textContent = text;
  }
  async function read() {
    if (!current || reading || closed) return;
    reading = true;
    try {
      const data = await request(endpoint(), {headers:{'X-Guest-Token':current.guestToken}});
      const ids = data.messages.map(m => m.id).join(',');
      if (ids !== last) {
        transcript.replaceChildren(...data.messages.map(row => {
          const line = document.createElement('li');
          line.dataset.author = row.author === 'agent' ? 'agent' : 'guest';
          const label = document.createElement('strong');
          label.textContent = row.author === 'agent' ? 'PMA representative: ' : 'You: ';
          line.append(label, document.createTextNode(row.body));
          return line;
        }));
        last = ids;
      }
      if (data.state === 'CLOSED') finish('The PMA team closed this conversation.');
      else status.textContent = 'Connected to ' + data.department + '. Replies appear here.';
    } catch (error) {
      if ([401,404].includes(error.status)) finish('This chat session is no longer available.');
      else status.textContent = 'Could not check for replies. Reconnecting…';
    } finally { reading = false; }
  }
  start.addEventListener('submit', async event => {
    event.preventDefault();
    if (startButton.disabled || !route.value || current) return;
    startButton.disabled = true;
    try {
      current = await post('/api/chat/conversations', {route:route.value});
      try { sessionStorage.setItem(storage, JSON.stringify(current)); } catch {}
      conversation();
      message.focus();
      await read();
    } catch {
      status.textContent = 'Could not confirm the chat started. Please check the service before trying again.';
    } finally { startButton.disabled = false; }
  });
  compose.addEventListener('submit', async event => {
    event.preventDefault();
    const body = message.value.trim();
    if (!current || sending || closed || !body) return;
    if (!draft || draft.body !== body) draft = {body,clientKey:crypto.randomUUID()};
    sending = true;
    send.disabled = message.readOnly = true;
    try {
      await post(endpoint(), draft, true);
      draft = null;
      message.value = '';
      feedback.textContent = 'Message saved in this conversation.';
      await read();
    } catch (error) {
      feedback.textContent = [400,401,404,409].includes(error.status) ? 'The message was not accepted. Check the chat status before retrying.' : 'Send could not be confirmed. Retry without changing the message to avoid duplicates.';
      await read();
    } finally { sending = send.disabled = message.readOnly = false; }
  });
  restart.addEventListener('click', () => {
    try { sessionStorage.removeItem(storage); } catch {}
    location.reload();
  });
  update.addEventListener('click', read);
  if (current) { conversation(); read(); } else loadRoutes();
  setInterval(() => { if (!document.hidden) read(); }, 3500);
})();
