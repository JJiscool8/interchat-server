const net = require('net');

const PORT = process.env.PORT || 9989;

// All connected clients
const clients = new Map(); // socket -> { username, id }
let nextId = 1;

const server = net.createServer(socket => {
  const id = nextId++;
  clients.set(socket, { id, username: `User${id}` });

  console.log(`[+] Client ${id} connected from ${socket.remoteAddress}`);
  broadcast(`*** User${id} joined the server ***\r\n`, socket);

  socket.on('data', data => {
    const msg = data.toString('utf8');

    // Check if client is sending a username handshake
    // Format: "USERNAME:<name>\r\n"
    if (msg.startsWith('USERNAME:')) {
      const name = msg.replace('USERNAME:', '').replace(/[\r\n]/g, '').trim();
      clients.get(socket).username = name;
      console.log(`[~] Client ${id} identified as: ${name}`);
      broadcast(`*** ${name} joined the server ***\r\n`, socket);
      return;
    }

    // Relay message to all other clients
    console.log(`[>] ${clients.get(socket).username}: ${msg.trim()}`);
    broadcast(msg, socket);
  });

  socket.on('close', () => {
    const info = clients.get(socket);
    if (info) {
      console.log(`[-] Client ${info.id} (${info.username}) disconnected`);
      clients.delete(socket);
      broadcast(`*** ${info.username} left the server ***\r\n`, null);
    }
  });

  socket.on('error', err => {
    const info = clients.get(socket);
    console.log(`[!] Error from ${info ? info.username : 'unknown'}: ${err.message}`);
    clients.delete(socket);
  });
});

function broadcast(msg, exclude) {
  for (const [sock] of clients) {
    if (sock !== exclude && !sock.destroyed) {
      try { sock.write(msg); } catch (e) {}
    }
  }
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Inter-Chat Relay Server running on port ${PORT}`);
  console.log(`Waiting for connections...`);
});

server.on('error', err => {
  console.error('Server error:', err.message);
});
