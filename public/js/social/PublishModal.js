// Publish modal: export the current studio session to the public feed.
import { store } from '../core/store.js';
import { showToast } from '../core/api.js';
import { saveCurrentProject } from '../studio/TransportUI.js';

export function initPublishModal({ onPublished } = {}) {
  const modal = document.getElementById('publishModal');
  const openBtn = document.getElementById('btnPublish');
  const form = document.getElementById('publishForm');
  if (!modal || !openBtn) return { open: () => {}, close: () => {} };

  const close = () => modal.classList.remove('open');
  const open = () => {
    const title = document.getElementById('publishTitle');
    const genre = document.getElementById('publishGenre');
    if (title) title.value = store.state.title.replace(/\s*\(Fork\)\s*$/, '');
    if (genre) genre.value = store.state.genre;
    modal.classList.add('open');
  };

  openBtn.addEventListener('click', open);
  modal.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', close));
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('publishTitle')?.value.trim();
    const genre = document.getElementById('publishGenre')?.value;
    if (title) store.state.title = title;
    if (genre) store.state.genre = genre;
    store.state.published = true;

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const project = await saveCurrentProject();
      if (project) {
        close();
        showToast(`"${project.title}" is live on the feed 🚀`);
        onPublished?.(project);
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  return { open, close };
}
