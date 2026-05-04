const http = require('http');
const PORT = process.env.PORT || 3000;

const messages = [];
const MAX_MESSAGES = 200;
const waiting = [];

function addMessage(msg) {
  const entry = { id: Date.now() + Math.random(), text: msg };
  messages.push(entry);
  if (messages.length > MAX_MESSAGES) messages.shift();
  const toNotify = waiting.splice(0, waiting.length);
  toNotify.forEach(w => {
    clearTimeout(w.timeout);
    try { w.res.writeHead(200, hdrs()); w.res.end(JSON.stringify([entry])); } catch(e) {}
  });
  return entry;
}

function hdrs() {
  return { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-cache' };
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(); return;
  }

  if (req.method === 'POST' && path === '/send') {
    let body = '';
    req.on('data', d => body += d);
    req.on('end', () => {
      try {
        const { text } = JSON.parse(body);
        if (!text || typeof text !== 'string') throw new Error();
        const entry = addMessage(text.slice(0, 1000));
        res.writeHead(200, hdrs());
        res.end(JSON.stringify({ ok: true, id: entry.id }));
      } catch(e) { res.writeHead(400, hdrs()); res.end(JSON.stringify({ ok: false })); }
    });
    return;
  }

  if (req.method === 'GET' && path === '/poll') {
    const since = parseFloat(url.searchParams.get('since') || '0');
    const fresh = messages.filter(m => m.id > since);
    if (fresh.length > 0) { res.writeHead(200, hdrs()); res.end(JSON.stringify(fresh)); return; }
    const timeout = setTimeout(() => {
      const idx = waiting.findIndex(w => w.res === res);
      if (idx !== -1) waiting.splice(idx, 1);
      res.writeHead(200, hdrs()); res.end(JSON.stringify([]));
    }, 25000);
    waiting.push({ res, since, timeout });
    req.on('close', () => {
      const idx = waiting.findIndex(w => w.res === res);
      if (idx !== -1) { clearTimeout(waiting[idx].timeout); waiting.splice(idx, 1); }
    });
    return;
  }

  if (req.method === 'GET' && path === '/history') {
    res.writeHead(200, hdrs()); res.end(JSON.stringify(messages.slice(-50))); return;
  }

  if (req.method === 'GET' && path === '/') {
    res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('Inter-Chat Relay Server OK'); return;
  }

  res.writeHead(404, hdrs()); res.end(JSON.stringify({ ok: false }));
});

server.listen(PORT, '0.0.0.0', () => console.log('Inter-Chat Relay Server on port ' + PORT));
