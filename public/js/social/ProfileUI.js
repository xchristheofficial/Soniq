// Creator profiles: bio, stats, followers, pinned track, discography.
import { api, getToken, getStoredUser, showToast } from '../core/api.js';
import { usernameFromUrl, mountAuthNav, refreshStoredUser, goToAuth } from '../core/router.js';
import { escapeHtml, renderBeatCards, bindBeatCardActions, registerProjects } from './FeedUI.js';

export async function initProfilePage() {
  mountAuthNav();
  refreshStoredUser().then(() => mountAuthNav());

  const root = document.getElementById('profileRoot');
  if (!root) return;
  const username = usernameFromUrl();

  let data;
  try {
    data = await api.profile(username);
  } catch (err) {
    root.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}<br><br><a href="/explore.html">Browse the feed →</a></div>`;
    return;
  }

  const profile = data.profile;
  registerProjects(data.projects || []);
  if (data.pinned) registerProjects([data.pinned]);
  bindBeatCardActions(root);

  const initial = (profile.displayName || profile.username || '?').trim().charAt(0).toUpperCase();
  const canFollow = getToken() && getStoredUser() && !profile.isOwn;

  root.innerHTML = `
    <div class="profile-head">
      <div class="avatar" style="background:${escapeHtml(profile.avatarColor || '#00f0ff')}">${escapeHtml(initial)}</div>
      <div style="flex:1;min-width:260px">
        <h1>${escapeHtml(profile.displayName || profile.username)}</h1>
        <div class="handle">@${escapeHtml(profile.username)}</div>
        <p class="bio">${profile.bio ? escapeHtml(profile.bio) : '<span class="muted">No bio yet.</span>'}</p>
        <div class="profile-stats">
          <div class="stat"><b data-followers>${profile.stats.followers}</b><span>Followers</span></div>
          <div class="stat"><b>${profile.stats.following}</b><span>Following</span></div>
          <div class="stat"><b>${profile.stats.publishedProjects}</b><span>Public beats</span></div>
          <div class="stat"><b>${profile.stats.forksReceived}</b><span>Forks received</span></div>
          <div class="stat"><b>${profile.stats.likesReceived}</b><span>Likes received</span></div>
        </div>
      </div>
      <div>
        ${profile.isOwn
          ? '<a class="btn-primary" href="/studio.html" style="text-decoration:none">Open Studio</a>'
          : canFollow
            ? `<button class="btn-ghost" id="followBtn">${profile.isFollowing ? 'Following' : 'Follow'}</button>`
            : '<button class="btn-ghost" id="followBtn">Follow</button>'}
      </div>
    </div>

    ${data.pinned ? `
    <div class="pinned-banner">
      <span style="font-size:20px">📌</span>
      <div style="flex:1;min-width:200px">
        <div style="font-size:11px;color:var(--accent-amber);font-weight:700;text-transform:uppercase;letter-spacing:0.6px">Pinned track</div>
        <div style="font-weight:700">${escapeHtml(data.pinned.title)}</div>
      </div>
      <button class="action-btn" data-action="play" data-id="${data.pinned.id}">▶ Play</button>
      <button class="action-btn fork-btn" data-action="fork" data-id="${data.pinned.id}">🍴 Remix / Fork</button>
    </div>` : ''}

    <h2 class="section-title" style="margin-top:28px">Discography</h2>
    <p class="section-sub">Public beats by @${escapeHtml(profile.username)} — hit play to audition, fork to make it yours.</p>
    <div class="feed-grid" id="profileProjects" style="padding-bottom:40px"></div>`;

  const grid = document.getElementById('profileProjects');
  if (grid) renderBeatCards(grid, data.projects || []);

  const followBtn = document.getElementById('followBtn');
  followBtn?.addEventListener('click', async () => {
    if (!getToken()) { goToAuth(); return; }
    followBtn.disabled = true;
    try {
      const res = await api.follow(profile.username);
      followBtn.textContent = res.following ? 'Following' : 'Follow';
      const el = root.querySelector('[data-followers]');
      if (el) el.textContent = String(res.followerCount);
      showToast(res.following ? `Following @${profile.username}` : `Unfollowed @${profile.username}`);
    } catch (err) {
      showToast(err.message);
    } finally {
      followBtn.disabled = false;
    }
  });
}
