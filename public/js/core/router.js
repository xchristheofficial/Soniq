// URL query parsing (?projectId=, ?forkFrom=, ?u=) + shared nav/auth UI.
import { getToken, getStoredUser, clearSession, api } from './api.js';

export function parseQuery() {
  return new URLSearchParams(window.location.search);
}
export function getParam(name) {
  return parseQuery().get(name);
}
export function projectIdFromUrl() {
  const id = Number.parseInt(getParam('projectId') || '', 10);
  return Number.isInteger(id) && id > 0 ? id : null;
}
export function usernameFromUrl() {
  return getParam('u') || 'demo';
}

// Where to send users after login (auth.html?next=/studio.html)
export function nextAfterAuth() {
  const next = getParam('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) return next;
  return '/studio.html';
}

export function goToAuth(next = window.location.pathname + window.location.search) {
  window.location.href = `/auth.html?next=${encodeURIComponent(next)}`;
}

// Renders Login / Get started — or @username + Logout — into `.nav-auth`.
export function mountAuthNav(root = document) {
  document.querySelectorAll('.nav-auth').forEach((el) => {
    const user = getStoredUser();
    if (getToken() && user) {
      el.innerHTML = `
        <a href="/profile.html?u=${encodeURIComponent(user.username)}" class="mono" style="color:var(--accent-cyan)">@${user.username}</a>
        <button class="btn-ghost" data-action="logout">Log out</button>`;
    } else {
      el.innerHTML = `
        <a href="/auth.html?mode=login">Log in</a>
        <a class="btn-primary" href="/auth.html?mode=signup" style="text-decoration:none">Get started</a>`;
    }
  });
  root.querySelectorAll('[data-action="logout"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearSession();
      window.location.href = '/index.html';
    });
  });
}

// Refresh cached user from the server (best-effort).
export async function refreshStoredUser() {
  if (!getToken()) return null;
  try {
    const data = await api.me();
    const { setStoredUser } = await import('./api.js');
    setStoredUser(data.user);
    return data.user;
  } catch {
    return getStoredUser();
  }
}
