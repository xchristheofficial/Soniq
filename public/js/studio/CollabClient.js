// Live WebSocket sync for multi-user studio rooms (/collab?projectId=...).
// Degrades gracefully: if sockets are unavailable the DAW still works solo.
import { getToken, getStoredUser } from '../core/api.js';

export class CollabClient {
  constructor() {
    this.ws = null;
    this.connected = false;
    this.intentionalClose = false;
    this.reconnectTimer = null;
    this.onmessage = null;
    this.statusEl = null;
    this.params = null;
  }

  bindStatus(el) {
    this.statusEl = el;
    this.updateStatus();
  }

  updateStatus(extra = '') {
    if (!this.statusEl) return;
    if (this.connected) {
      this.statusEl.innerHTML = `<span class="dot">●</span> Collab live${extra ? ` — ${extra}` : ''}`;
    } else {
      this.statusEl.textContent = extra || 'Collab offline (solo mode)';
    }
  }

  connect(projectId, { name } = {}) {
    this.disconnect(true);
    this.intentionalClose = false;
    this.params = { projectId: projectId || 'lobby', name };
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const displayName = name || getStoredUser()?.username || 'Guest';
    const url = `${proto}//${window.location.host}/collab`
      + `?projectId=${encodeURIComponent(this.params.projectId)}`
      + `&name=${encodeURIComponent(displayName)}`
      + `&token=${encodeURIComponent(getToken() || '')}`;

    let ws;
    try {
      ws = new WebSocket(url);
    } catch {
      this.updateStatus('Collab unavailable in this browser');
      return;
    }
    this.ws = ws;

    ws.addEventListener('open', () => {
      this.connected = true;
      this.updateStatus('connected');
    });
    ws.addEventListener('message', (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      if (msg.type === 'presence') {
        this.updateStatus(`${msg.count} online`);
      }
      this.onmessage?.(msg);
    });
    ws.addEventListener('close', () => {
      this.connected = false;
      this.updateStatus();
      if (!this.intentionalClose && this.params) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => this.connect(this.params.projectId, { name: this.params.name }), 3000);
      }
    });
    ws.addEventListener('error', () => { try { ws.close(); } catch { /* noop */ } });
  }

  send(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try { this.ws.send(JSON.stringify(obj)); } catch { /* socket dropped */ }
    }
  }

  disconnect(silent = false) {
    this.intentionalClose = true;
    clearTimeout(this.reconnectTimer);
    if (this.ws) {
      try { this.ws.close(); } catch { /* noop */ }
      this.ws = null;
    }
    this.connected = false;
    if (!silent) this.updateStatus();
  }
}
