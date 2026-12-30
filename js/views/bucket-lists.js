// Stadium bucket lists (#/bucket-lists): progress through every league, conference and division,
// with a medal for each one finished. Worked out from the fan's logs, so nothing extra is stored.
import { getLogs, getProfile, isSignedIn } from '../store.js';
import { BUCKET_GROUPS, bucketProgress, closestToDone } from '../data/bucket-lists.js';
import { bucketCard, bucketRow, bucketMedal } from '../components/bucket.js';
import { esc } from '../components/ui.js';

const FILTERS = [['all', 'All'], ['MLB', 'MLB'], ['NFL', 'NFL'], ['NBA', 'NBA'], ['NHL', 'NHL'], ['CFB', 'College football']];

export function renderBucketLists(root) {
  const me = getProfile();
  const progress = bucketProgress(getLogs());
  const byId = Object.fromEntries(progress.map(p => [p.id, p]));
  const done = progress.filter(p => p.done);
  const next = closestToDone(progress).slice(0, 3);
  const focus = new URLSearchParams(location.hash.split('?')[1] || '').get('list');

  root.innerHTML = `
  <section class="passport-head">
    <div>
      <div class="eyebrow">Passport · @${esc(me.username)}</div>
      <h1>Bucket lists</h1>
      <p class="muted">Work through a league, a conference or a division one stadium at a time. Finish one to earn its medal.</p>
    </div>
    <div class="statline">
      <div><b>${done.length}<small>/${progress.length}</small></b><span>Completed</span></div>
      <div><b>${progress.filter(p => p.have.length && !p.done).length}</b><span>In progress</span></div>
    </div>
  </section>
  ${isSignedIn() ? '' : '<p class="next-up"><span class="eyebrow">Try it out</span><b>This shows the sample fan’s progress. <a href="#/join">Create your Fancrd</a> to track your own.</b></p>'}

  ${done.length ? `<section class="section"><div class="section__head"><h2>Medals earned</h2><span class="muted">${done.length}</span></div>
    <div class="bucket-medals">${done.map(p => `<a href="#list-${p.id}" data-jump="${p.id}" class="bucket-medals__item">${bucketMedal(p, 72)}<small>${esc(p.name)}</small></a>`).join('')}</div></section>` : ''}

  ${next.length ? `<section class="section"><div class="section__head"><h2>Closest to finishing</h2></div>
    <div class="bucket-rows">${next.map(p => `${bucketRow(p, { jump: true })}`).join('')}</div></section>` : ''}

  <div class="bucket-filters"><div class="seg" role="group" aria-label="Show lists for">
    ${FILTERS.map(([id, label], i) => `<button type="button" class="${i ? '' : 'on'}" data-league="${id}" aria-pressed="${!i}">${label}</button>`).join('')}
  </div></div>

  ${BUCKET_GROUPS.map(g => `<section class="section" data-group="${g.id}">
    <div class="section__head"><h2>${esc(g.name)}</h2><span class="muted">${g.lists.filter(l => byId[l.id].done).length}/${g.lists.length} completed</span></div>
    <div class="bucket-grid">${g.lists.map(l => bucketCard(byId[l.id], { open: l.id === focus })).join('')}</div>
  </section>`).join('')}
  <p class="muted small">College lists use each conference’s members for the 2026 season. A stadium two teams share counts once.</p>`;

  const jump = id => {
    const el = root.querySelector(`#list-${id}`);
    if (!el) return;
    setFilter('all');
    el.querySelector('details').open = true;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('is-flash');
    setTimeout(() => el.classList.remove('is-flash'), 1600);
  };
  const setFilter = league => {
    root.querySelectorAll('[data-league]').forEach(b => { const on = b.dataset.league === league; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    root.querySelectorAll('.bucket').forEach(card => {
      const p = byId[card.id.slice(5)];
      card.hidden = league !== 'all' && p.league !== league;
    });
    root.querySelectorAll('[data-group]').forEach(s => { s.hidden = ![...s.querySelectorAll('.bucket')].some(c => !c.hidden); });
  };
  root.querySelectorAll('[data-league]').forEach(b => b.addEventListener('click', () => setFilter(b.dataset.league)));
  root.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); jump(b.dataset.jump); }));
  if (focus) requestAnimationFrame(() => jump(focus));
}
