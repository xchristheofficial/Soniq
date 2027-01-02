// Trending feed: instant audition player, likes, comments, one-click Fork.
// Also renders the royalty-free sample pack browser on the Explore page.
import { api, getToken, showToast } from '../core/api.js';
import { goToAuth, mountAuthNav, refreshStoredUser } from '../core/router.js';
import { engine } from '../audio/AudioEngine.js';
import { playDrumStep, kick, snare, hat } from '../audio/DrumSynth.js';
import { playBassStep, glide } from '../audio/BassSynth.js';
import { playSynthStep, pluck } from '../audio/PolySynth.js';

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function fmtDate(value) {
  const d = new Date(String(value).replace(' ', 'T') + (String(value).includes('T') ? '' : 'Z'));
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

// Shared registry so player/fork actions can find full project summaries.
const projectCache = new Map();
export function registerProjects(list = []) {
  for (const p of list) projectCache.set(p.id, p);
}

// ---------- Beat cards ----------
export function beatCardHTML(p) {
  const owner = p.owner || {};
  return `
  <article class="beat-card" data-project-id="${p.id}">
    <div class="card-top">
      <div>
        <h3>${escapeHtml(p.title)}</h3>
        <div class="owner">by <a href="/profile.html?u=${encodeURIComponent(owner.username || '')}">@${escapeHtml(owner.username || 'unknown')}</a>${owner.displayName ? ` · ${escapeHtml(owner.displayName)}` : ''}</div>
      </div>
      <span class="chip">${escapeHtml(p.genre || 'Trap')}</span>
    </div>
    ${p.forkedFrom ? `<div class="forked-from">🍴 forked from project #${p.forkedFrom}</div>` : ''}
    <div class="meta"><span>${p.bpm} BPM</span><span>${escapeHtml(p.key || '')}</span><span>${p.published ? '● Public' : ''}</span></div>
    <div class="stats">
      <span>▶ <b data-stat-plays>${p.playCount ?? 0}</b></span>
      <span>♥ <b data-stat-likes>${p.likeCount ?? 0}</b></span>
      <span>💬 <b data-stat-comments>${p.commentCount ?? 0}</b></span>
      <span>🍴 <b>${p.forkCount ?? 0}</b></span>
    </div>
    <div class="card-actions">
      <button class="action-btn" data-action="play" data-id="${p.id}">▶ Play</button>
      <button class="action-btn fork-btn" data-action="fork" data-id="${p.id}">🍴 Remix / Fork</button>
      <button class="action-btn ${p.liked ? 'liked' : ''}" data-action="like" data-id="${p.id}">${p.liked ? '♥ Liked' : '♡ Like'}</button>
      <button class="action-btn" data-action="comments" data-id="${p.id}">💬 Comments</button>
    </div>
    <div class="comments-box" data-comments-box="${p.id}">
      <div class="comments-list"><p class="muted" style="font-size:12px">No comments loaded yet.</p></div>
      <form class="comment-form" data-comment-form="${p.id}">
        <input class="text-input" placeholder="Add a comment…" maxlength="500" autocomplete="off">
        <button class="btn-primary" type="submit" style="padding:8px 14px">Post</button>
      </form>
    </div>
  </article>`;
}

export function renderBeatCards(container, projects) {
  registerProjects(projects);
  if (!projects?.length) {
    container.innerHTML = `<div class="empty-state" style="grid-column:1/-1">No beats here yet — open the Studio, make something loud, and publish it. 🎛️</div>`;
    return;
  }
  container.innerHTML = projects.map(beatCardHTML).join('');
}

function commentHTML(c) {
  const a = c.author || {};
  return `<div class="comment">
    <a class="c-author" href="/profile.html?u=${encodeURIComponent(a.username || '')}">@${escapeHtml(a.username || 'unknown')}</a>
    <span class="c-time">${fmtDate(c.createdAt)}</span>
    <div>${escapeHtml(c.body)}</div>
  </div>`;
}

// ---------- Instant preview player ----------
function tracksMapFromProject(project) {
  const map = {
    drums: { steps: Array(16).fill(0), vol: 0.85, mute: false, solo: false, pianoRoll: Array(16).fill(null) },
    bass: { steps: Array(16).fill(0), vol: 0.8, mute: false, solo: false, pianoRoll: Array(16).fill(null) },
    synth: { steps: Array(16).fill(0), vol: 0.7, mute: false, solo: false, pianoRoll: Array(16).fill(null) },
    vocal: { steps: Array(16).fill(0), vol: 0.9, mute: false, solo: false, pianoRoll: Array(16).fill(null) },
  };
  for (const t of project.tracks || []) {
    if (map[t.type]) {
      map[t.type] = {
        steps: Array.from({ length: 16 }, (_, i) => (t.steps?.[i] ? 1 : 0)),
        pianoRoll: t.pianoRoll || Array(16).fill(null),
        vol: typeof t.vol === 'number' ? t.vol : 0.8,
        mute: !!t.mute,
        solo: !!t.solo,
      };
    }
  }
  return map;
}

class PreviewPlayer {
  constructor() {
    this.timer = null;
    this.currentId = null;
    this.step = 0;
  }

  stop(resetButtons = true) {
    clearTimeout(this.timer);
    this.timer = null;
    const wasId = this.currentId;
    this.currentId = null;
    document.querySelectorAll('.beat-card.playing-now').forEach((c) => c.classList.remove('playing-now'));
    if (resetButtons) {
      document.querySelectorAll('[data-action="play"]').forEach((b) => {
        if (Number(b.dataset.id) === wasId) { b.textContent = '▶ Play'; b.classList.remove('playing-btn'); }
      });
    }
    return wasId;
  }

  async toggle(summary, cardEl) {
    if (this.currentId === summary.id) { this.stop(); return; }
    this.stop();
    let project = summary;
    if (!project.tracks) {
      try { project = (await api.getProject(summary.id)).project; }
      catch (err) { showToast(err.message); return; }
    }
    registerProjects([project]);
    engine.init();
    const tracks = tracksMapFromProject(project);
    engine.syncMixer(tracks);
    this.currentId = project.id;
    this.step = 0;
    const bpm = Math.min(200, Math.max(60, project.bpm || 124));
    const stepMs = (60 / bpm / 4) * 1000;

    const card = cardEl || document.querySelector(`[data-project-id="${project.id}"]`);
    card?.classList.add('playing-now');
    const playBtn = card?.querySelector('[data-action="play"]');
    if (playBtn) { playBtn.textContent = '⏸ Stop'; playBtn.classList.add('playing-btn'); }
    api.play(project.id).catch(() => {});
    const playsEl = card?.querySelector('[data-stat-plays]');
    if (playsEl) playsEl.textContent = String((Number(playsEl.textContent) || 0) + 1);

    const tick = () => {
      if (this.currentId !== project.id) return;
      const s = this.step % 16;
      const t = engine.now();
      if (tracks.drums.steps[s]) playDrumStep(engine.ctx, engine.trackGain('drums'), s, 1, t);
      if (tracks.bass.steps[s]) playBassStep(engine.ctx, engine.trackGain('bass'), s, 1, t);
      if (tracks.synth.steps[s]) {
        playSynthStep(engine.ctx, engine.trackGain('synth'), s, 1, { pianoRoll: tracks.synth.pianoRoll, send: engine.fxSend(), when: t });
      }
      this.step += 1;
      this.timer = setTimeout(tick, stepMs);
    };
    tick();
  }
}

export const previewPlayer = new PreviewPlayer();

// ---------- Card actions (play / like / fork / comments) ----------
export function bindBeatCardActions(container, player = previewPlayer) {
  container.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const card = btn.closest('.beat-card');
    const action = btn.dataset.action;

    if (action === 'play') {
      const summary = projectCache.get(id) || { id };
      await player.toggle(summary, card);
    } else if (action === 'like') {
      if (!getToken()) { goToAuth(); return; }
      try {
        const { liked, likeCount } = await api.like(id);
        btn.classList.toggle('liked', liked);
        btn.textContent = liked ? '♥ Liked' : '♡ Like';
        const el = card?.querySelector('[data-stat-likes]');
        if (el) el.textContent = String(likeCount);
      } catch (err) { showToast(err.message); }
    } else if (action === 'fork') {
      if (!getToken()) { showToast('Log in to fork this beat into your studio.'); goToAuth(); return; }
      btn.disabled = true;
      try {
        const { project } = await api.forkProject(id);
        showToast(`Forked as "${project.title}" — opening in Studio…`);
        window.location.href = `/studio.html?projectId=${project.id}`;
      } catch (err) {
        showToast(err.message);
        btn.disabled = false;
      }
    } else if (action === 'comments') {
      const box = card?.querySelector(`[data-comments-box="${id}"]`);
      if (!box) return;
      const opening = !box.classList.contains('open');
      box.classList.toggle('open', opening);
      if (opening && !box.dataset.loaded) {
        box.dataset.loaded = '1';
        const list = box.querySelector('.comments-list');
        try {
          const { comments } = await api.comments(id);
          list.innerHTML = comments.length
            ? comments.map(commentHTML).join('')
            : '<p class="muted" style="font-size:12px">No comments yet — start the conversation.</p>';
        } catch (err) {
          list.innerHTML = `<p class="muted" style="font-size:12px">${escapeHtml(err.message)}</p>`;
        }
      }
    }
  });

  container.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-comment-form]');
    if (!form) return;
    e.preventDefault();
    const id = Number(form.dataset.commentForm);
    const input = form.querySelector('input');
    const body = input.value.trim();
    if (!body) return;
    if (!getToken()) { goToAuth(); return; }
    try {
      const { comment } = await api.addComment(id, body);
      const list = form.closest('.comments-box')?.querySelector('.comments-list');
      list?.querySelector('.muted')?.remove();
      list?.insertAdjacentHTML('beforeend', commentHTML(comment));
      input.value = '';
      const card = form.closest('.beat-card');
      const el = card?.querySelector('[data-stat-comments]');
      if (el) el.textContent = String((Number(el.textContent) || 0) + 1);
      const box = form.closest('[data-comments-box]');
      if (box) box.dataset.loaded = '1';
    } catch (err) { showToast(err.message); }
  });
}

// ---------- Samples ----------
const SAMPLE_ICONS = { kick: '🥁', snare: '👏', hat: '🎩', bass: '🎸', pluck: '🎹', percussion: '🪇', loop: '🔁' };

function sampleCardHTML(s) {
  return `<div class="sample-card">
    <button class="play-sample" data-sample-id="${s.id}" title="Preview">${SAMPLE_ICONS[s.kind] || '🎵'}</button>
    <div>
      <h4>${escapeHtml(s.title)}</h4>
      <div class="s-meta">${escapeHtml(s.pack)} · ${escapeHtml(s.kind)} · ${s.bpm || '—'} BPM · <span data-sample-plays="${s.id}">${s.plays ?? 0}</span> plays</div>
    </div>
  </div>`;
}

function previewSampleSound(sample) {
  engine.init();
  const ctx = engine.ctx;
  const t = ctx.currentTime + 0.02;
  switch (sample.kind) {
    case 'kick': kick(ctx, engine.trackGain('drums'), t, 1); break;
    case 'snare': snare(ctx, engine.trackGain('drums'), t, 1); break;
    case 'hat': hat(ctx, engine.trackGain('drums'), t, 1); hat(ctx, engine.trackGain('drums'), t + 0.22, 1, { open: true }); break;
    case 'percussion':
      for (let i = 0; i < 8; i++) hat(ctx, engine.trackGain('drums'), t + i * 0.16, 0.8, { bright: i % 2 === 0 });
      break;
    case 'bass': glide(ctx, engine.trackGain('bass'), 92.5, t, 1, 0.5); break;
    case 'pluck': pluck(ctx, engine.trackGain('synth'), 369.99, t, 1, { send: engine.fxSend() }); break;
    default: // loop: quick 4-step groove
      for (let i = 0; i < 8; i++) {
        if (i % 4 === 0) kick(ctx, engine.trackGain('drums'), t + i * 0.18, 0.9);
        else hat(ctx, engine.trackGain('drums'), t + i * 0.18, 0.8);
      }
  }
}

export async function renderSamples(container, params = {}) {
  const { samples } = await api.samples({ limit: 24, ...params });
  container._samples = new Map(samples.map((s) => [s.id, s]));
  container.innerHTML = samples.length
    ? samples.map(sampleCardHTML).join('')
    : '<p class="muted">No samples match that filter.</p>';
  return samples;
}

export function bindSampleActions(container) {
  container.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-sample-id]');
    if (!btn) return;
    const id = Number(btn.dataset.sampleId);
    const sample = container._samples?.get(id);
    if (sample) previewSampleSound(sample);
    try {
      const { plays } = await api.playSample(id);
      const el = container.querySelector(`[data-sample-plays="${id}"]`);
      if (el) el.textContent = String(plays);
    } catch { /* plays counter is best-effort */ }
  });
}

// ---------- Explore page controller ----------
export function initExplorePage() {
  mountAuthNav();
  refreshStoredUser().then(() => mountAuthNav());

  const grid = document.getElementById('feedGrid');
  const samplesGrid = document.getElementById('samplesGrid');
  const genreWrap = document.getElementById('genreFilters');
  const searchInput = document.getElementById('feedSearch');
  const sortSelect = document.getElementById('sortSelect');
  if (!grid) return;

  const state = { genre: 'All', q: '', sort: 'trending', genresLoaded: false };
  bindBeatCardActions(grid);
  if (samplesGrid) bindSampleActions(samplesGrid);

  function renderGenrePills(genres) {
    if (!genreWrap || state.genresLoaded) return;
    state.genresLoaded = true;
    const names = ['All', ...genres.map((g) => g.genre)];
    genreWrap.innerHTML = names.map((g) =>
      `<button class="pill ${g === state.genre ? 'active' : ''}" data-genre="${escapeHtml(g)}">${escapeHtml(g)}</button>`).join('');
    genreWrap.querySelectorAll('[data-genre]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.genre = btn.dataset.genre;
        genreWrap.querySelectorAll('.pill').forEach((p) => p.classList.toggle('active', p === btn));
        loadFeed();
      });
    });
  }

  async function loadFeed() {
    grid.innerHTML = '<p class="muted">Loading beats…</p>';
    try {
      const data = await api.feed({ genre: state.genre, q: state.q, sort: state.sort, limit: 24 });
      renderGenrePills(data.genres || []);
      renderBeatCards(grid, data.projects);
    } catch (err) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">${escapeHtml(err.message)}</div>`;
    }
  }

  let debounce = null;
  searchInput?.addEventListener('input', (e) => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { state.q = e.target.value.trim(); loadFeed(); }, 300);
  });
  sortSelect?.addEventListener('change', (e) => { state.sort = e.target.value; loadFeed(); });

  loadFeed();
  if (samplesGrid) renderSamples(samplesGrid).catch(() => {
    samplesGrid.innerHTML = '<p class="muted">Samples unavailable right now.</p>';
  });
}
