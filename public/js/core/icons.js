// Custom vector icon suite — every icon is inline SVG (no icon fonts).
export const Icons = {
  logo: `<svg class="icon" style="width:20px;height:20px;stroke:#050608;stroke-width:2.5" viewBox="0 0 24 24">
    <path d="M3 12h3l2-6 4 12 3-9 2 3h4"/>
  </svg>`,
  studio: `<svg class="icon" viewBox="0 0 24 24">
    <line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/>
    <line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/>
    <line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/>
    <circle cx="4" cy="12" r="2"/><circle cx="12" cy="10" r="2"/><circle cx="20" cy="14" r="2"/>
  </svg>`,
  explore: `<svg class="icon" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10"/>
    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
  </svg>`,
  play: `<svg class="icon" style="fill:currentColor;stroke:none" viewBox="0 0 24 24">
    <polygon points="6 4 20 12 6 20 6 4"/>
  </svg>`,
  pause: `<svg class="icon" style="fill:currentColor;stroke:none" viewBox="0 0 24 24">
    <rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>
  </svg>`,
  stop: `<svg class="icon" style="fill:currentColor;stroke:none" viewBox="0 0 24 24">
    <rect x="6" y="6" width="12" height="12" rx="1.5"/>
  </svg>`,
  mic: `<svg class="icon" viewBox="0 0 24 24">
    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/>
  </svg>`,
  fork: `<svg class="icon" viewBox="0 0 24 24">
    <circle cx="12" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/>
    <path d="M18 9v1a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9"/><line x1="12" y1="12" x2="12" y2="15"/>
  </svg>`,
  download: `<svg class="icon" viewBox="0 0 24 24">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
  </svg>`,
  publish: `<svg class="icon" viewBox="0 0 24 24">
    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
    <polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>
  </svg>`,
  heart: `<svg class="icon" viewBox="0 0 24 24">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
  </svg>`,
};

export function injectIcons() {
  document.querySelectorAll('[data-icon]').forEach((el) => {
    const key = el.getAttribute('data-icon');
    if (Icons[key]) el.innerHTML = Icons[key];
  });
}
