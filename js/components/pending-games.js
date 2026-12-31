// Games a visitor checked on the season page before making an account. They wait in this browser,
// and once the visitor signs in they can add them all to their log in one tap.
import { getLogs, saveLogBatch } from '../store.js';
import { esc, toast } from './ui.js';

const KEY = 'fancrd.pendingGames';
export const gameKey = g => `${g.league}|${g.date}|${g.home}|${g.away}`;
export const getPending = () => { try { const x = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(x) ? x : []; } catch { return []; } };
export const setPending = list => {
  try { if (list.length) localStorage.setItem(KEY, JSON.stringify(list)); else localStorage.removeItem(KEY); } catch { /* storage blocked: nothing to carry over */ }
};

// Picks that aren't in the log yet. Counted, so both games of a doubleheader carry over.
function fresh() {
  const have = {};
  getLogs().forEach(l => { have[gameKey(l)] = (have[gameKey(l)] || 0) + 1; });
  return getPending().filter(g => !(have[gameKey(g)]-- > 0));
}

export function pendingBanner() {
  const n = fresh().length;
  return n ? `<div class="next-up pending" data-pending><div><span class="eyebrow">Picked before you signed in</span><b>${n} game${n > 1 ? 's' : ''} ready to log</b></div>
    <div class="btn-row"><button type="button" class="btn btn--primary btn--sm" data-add>Add ${n > 1 ? 'them' : 'it'} to my log</button><button type="button" class="btn btn--ghost btn--sm" data-drop>Discard</button></div></div>` : '';
}

export function bindPending(root) {
  const el = root.querySelector('[data-pending]');
  if (!el) return;
  el.querySelector('[data-drop]').addEventListener('click', () => { setPending([]); el.remove(); });
  el.querySelector('[data-add]').addEventListener('click', async e => {
    e.target.disabled = true;
    const add = fresh();
    try {
      await saveLogBatch({ add });
      setPending([]);
      el.remove();
      document.querySelector('[data-pending]')?.remove();
      toast(`<b>${add.length} game${add.length > 1 ? 's' : ''} logged.</b>`);
    } catch (ex) { e.target.disabled = false; toast(esc(ex.message || 'Could not save. Please try again.')); }
  });
}
