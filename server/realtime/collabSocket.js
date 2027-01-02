// Real-time collaboration: WebSocket rooms keyed by project id.
// Clients sync step toggles, patterns, transport, BPM, cursors and presence.
// Auth is optional here (token in ?token=) — guests join as "Guest".
const { WebSocketServer } = require('ws');
const { verifyToken } = require('../middleware/auth');

const rooms = new Map(); // projectId -> Set<client>

function attachCollabSocket(httpServer) {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    let url;
    try { url = new URL(req.url, 'http://localhost'); } catch { socket.destroy(); return; }
    if (url.pathname !== '/collab') { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req, url));
  });

  function room(projectId) {
    if (!rooms.has(projectId)) rooms.set(projectId, new Set());
    return rooms.get(projectId);
  }

  function send(ws, obj) {
    if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj));
  }

  function broadcast(projectId, except, obj) {
    for (const client of room(projectId)) {
      if (client.ws !== except) send(client.ws, obj);
    }
  }

  function presence(projectId) {
    const members = [...room(projectId)].map((c) => ({ name: c.name, userId: c.userId }));
    return { type: 'presence', count: members.length, users: members };
  }

  wss.on('connection', (ws, req, url) => {
    const projectId = url.searchParams.get('projectId') || 'lobby';
    const payload = verifyToken(url.searchParams.get('token') || '');
    const client = {
      ws,
      projectId,
      userId: payload ? payload.sub : null,
      name: url.searchParams.get('name') || (payload ? payload.username : 'Guest'),
      alive: true,
    };
    room(projectId).add(client);
    console.log(`[collab] ${client.name} joined room "${projectId}" (${room(projectId).size} online)`);
    send(ws, { ...presence(projectId), self: client.name });
    broadcast(projectId, ws, presence(projectId));

    ws.on('pong', () => { client.alive = true; });
    ws.on('message', (data) => {
      let msg;
      try { msg = JSON.parse(data.toString()); } catch { return; }
      const out = { ...msg, from: client.name };
      switch (msg.type) {
        case 'hello':
          if (msg.name) client.name = String(msg.name).slice(0, 40);
          broadcast(projectId, null, presence(projectId));
          break;
        case 'step':
        case 'pattern':
        case 'transport':
        case 'bpm':
        case 'cursor':
          broadcast(projectId, ws, out);
          break;
        case 'chat':
          broadcast(projectId, ws, { type: 'chat', text: String(msg.text || '').slice(0, 200), from: client.name });
          break;
        default:
          break;
      }
    });

    ws.on('close', () => {
      room(projectId).delete(client);
      if (!room(projectId).size) rooms.delete(projectId);
      broadcast(projectId, null, presence(projectId));
    });
    ws.on('error', () => {});
  });

  const heartbeat = setInterval(() => {
    for (const clients of rooms.values()) {
      for (const client of clients) {
        if (!client.alive) { client.ws.terminate(); continue; }
        client.alive = false;
        client.ws.ping();
      }
    }
  }, 30000);
  heartbeat.unref?.();

  return {
    wss,
    roomCount: () => rooms.size,
    clientCount: () => [...rooms.values()].reduce((n, s) => n + s.size, 0),
    close: () => { clearInterval(heartbeat); wss.close(); },
  };
}

module.exports = { attachCollabSocket };
