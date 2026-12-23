// Badge gallery (#/badges): every badge's artwork in full colour, grouped by difficulty,
// with the ones you've earned marked. Open one to see it large.
import { getLogs, getProfile } from '../store.js';
import { evaluateBadges, DIFFICULTY_ORDER } from '../badges-engine.js';
import { badgeArt } from '../components/badge-art.js';
import { esc, openModal, closeModal } from '../components/ui.js';

const TIER_NOTE = {
  Easy: 'Round green patches. Most fans earn these in their first few games.',
  Medium: 'Blue shields, for the regulars.',
  Hard: 'Purple hexagons. These take a road trip or a lucky night.',
  Extreme: 'Red seals, for the truly committed.',
  Impossible: 'The gold crown. Good luck.',
};

export function renderBadges(root) {
  const badges = evaluateBadges(getLogs(), getProfile());
  const earned = badges.filter(b => b.earned).length;
  root.innerHTML = `
  <section class="page-head"><h1>Badges</h1>
    <p class="muted">${badges.length} badges to collect. ${earned ? `You've earned ${earned}. ` : ''}The shape and colour of each patch tell you how hard it is.</p>
    <p><a class="btn btn--ghost" href="#/passport">Your passport →</a></p></section>
  ${DIFFICULTY_ORDER.map(d => {
    const list = badges.filter(b => b.difficulty === d);
    if (!list.length) return '';
    const got = list.filter(b => b.earned).length;
    return `<section class="section">
      <div class="section__head"><h2>${d}</h2><span class="muted">${got}/${list.length} earned</span></div>
      <p class="muted small">${TIER_NOTE[d] || ''}</p>
      <div class="badge-gallery">${list.map(b => `<button type="button" class="badge-gallery__item${b.earned ? ' is-earned' : ''}" data-badge="${esc(b.id)}">
        ${badgeArt(b, { size: 110 })}<b>${esc(b.name)}</b><small>${esc(b.league)}${b.earned ? ' · ✓ Earned' : ''}</small></button>`).join('')}</div>
    </section>`;
  }).join('')}`;
  root.addEventListener('click', e => {
    const btn = e.target.closest('[data-badge]');
    if (!btn) return;
    const b = badges.find(x => x.id === btn.dataset.badge);
    openModal(`<div class="badge-detail">${badgeArt(b, { size: 220 })}
      <h2>${esc(b.name)}</h2>
      <p class="muted">${esc(b.league)} · ${esc(b.difficulty)}${b.region && b.region !== 'All' ? ` · ${esc(b.region)}` : ''}</p>
      <p>${esc(b.description)}</p>
      ${b.earned ? '<p class="badge-detail__got">✓ You\'ve earned this one</p>'
        : b.progress ? `<p class="muted">${b.progress[0]} of ${b.progress[1]} so far</p>`
        : b.pending ? '<p class="muted">Tracking for this badge is coming soon.</p>' : ''}
      <button class="btn btn--ghost" type="button" data-close>Close</button></div>`, {
      onMount: m => m.querySelector('[data-close]')?.addEventListener('click', closeModal),
    });
  });
}
