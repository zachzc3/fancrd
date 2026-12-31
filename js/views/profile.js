import { navigate } from '../router.js';
import { getLogs, getVenueRatings, getProfile, saveProfile, getFriends, getSampleFan, getSampleFanLogs, fetchFan, follow, unfollow, isSignedIn, isUsernameTaken } from '../store.js';
import { TEAMS } from '../data/venues.js';
import { BLOCKED_USERNAME_WORDS } from '../data/sample.js';
import { computeStats, favoriteVenues } from '../stats.js';
import { evaluateBadges } from '../badges-engine.js';
import { esc, stars, iconSvg, ICON_IDS, teamChip, teamLogo, miniLogo, openModal, closeModal, toast } from '../components/ui.js';
import { fancrdCard, bindCards, CARD_FONTS } from '../components/card.js';
import { ticketStub, bindStubs } from '../components/stub.js';
import { mountVisitMap } from '../components/map.js';
import { badgeArt } from '../components/badge-art.js';
import { standsSection, fillStands } from '../game-stats.js';
import { plansSection, bindPlans } from '../components/plans.js';
import { bucketProgress, closestToDone } from '../data/bucket-lists.js';
import { bucketRow } from '../components/bucket.js';

const USERNAME_COOLDOWN_DAYS = 30;
const teamColor = p => TEAMS[p.favoriteTeams?.[0]]?.colors[0] || '#e30a0a';

export function badgeTile(b) {
  const prog = b.progress && !b.earned ? `<div class="badge__prog"><i style="width:${(b.progress[0] / b.progress[1]) * 100}%"></i></div><small>${b.progress[0]}/${b.progress[1]}</small>` : '';
  return `<div class="badge ${b.earned ? 'badge--earned' : 'badge--locked'} badge--${b.difficulty.toLowerCase()}" title="${esc(b.description)}">
    <div class="badge__medal">${badgeArt(b, { size: 76 })}${b.earned ? '' : `<span class="badge__lock" aria-label="${b.pending ? 'Tracking soon' : 'Not earned yet'}">${b.pending ? '…' : '🔒'}</span>`}</div>
    <div class="badge__name">${esc(b.name)}</div>
    <div class="badge__meta">${esc(b.league)} · ${esc(b.difficulty)}</div>
    ${prog}
  </div>`;
}

// Medals earned first, then the lists closest to done, three rows in all
function bucketSection(logs) {
  const progress = bucketProgress(logs);
  const rows = [...progress.filter(p => p.done), ...closestToDone(progress)].slice(0, 3);
  return `<section class="section">
    <div class="section__head"><h2>Bucket lists</h2><a href="/bucket-lists">All ${progress.length} lists →</a></div>
    ${rows.length ? `<div class="bucket-rows">${rows.map(p => bucketRow(p)).join('')}</div>`
      : '<p class="muted">Log a game to start on <a href="/bucket-lists">your first bucket list</a>, like every MLB ballpark or every SEC stadium.</p>'}
  </section>`;
}

export function renderProfile(root) {
  const signedIn = isSignedIn();
  const me = getProfile();
  const logs = getLogs();
  const stats = computeStats(logs);
  const badges = evaluateBadges(logs, me);
  const earned = badges.filter(b => b.earned);
  const shown = (me.displayedBadges?.length ? me.displayedBadges.map(id => earned.find(b => b.id === id)).filter(Boolean) : earned).slice(0, 10);
  const favs = favoriteVenues(logs, getVenueRatings());
  const following = getFriends().filter(f => (me.following || []).includes(f.username));

  root.innerHTML = `
  ${signedIn && me.username.startsWith('fan_') ? '<button class="next-up next-up--button" data-edit type="button"><span class="eyebrow">Almost there</span><b>Choose your username →</b></button>' : ''}
  ${signedIn ? '' : '<a class="next-up" href="/join"><span class="eyebrow">This is a sample profile</span><b>Create your own Fancrd →</b></a>'}
  <section class="profile-top">
    <div class="profile-card">${fancrdCard(me, stats, { size: 'fc--lg' })}
      ${signedIn ? '<button class="btn btn--ghost btn--sm" data-edit type="button">Customize my Fancrd</button>' : ''}
    </div>
    <div class="profile-summary">
      <div class="eyebrow">@${esc(me.username)} · ${esc(me.home?.city || 'Location off')}</div>
      <h1>${esc(me.displayName)}</h1>
      <div class="fav-teams">${(me.favoriteTeams || []).map(id => teamChip(id)).join('')}</div>
      <div class="statline">
        <div><b>${stats.games}</b><span>Events</span></div>
        <div><b>${stats.venues}</b><span>Venues</span></div>
        <div><b>${stats.teams}</b><span>Teams seen</span></div>
        <div><b>${earned.length}</b><span>Badges</span></div>
        <div><b>${following.length}</b><span>Following</span></div>
      </div>
      ${stats.mostVisited ? `<div class="most-visited"><span class="eyebrow">Most visited</span>
        <a href="/venue/${stats.mostVisited.venue.id}">${esc(stats.mostVisited.venue.name)}</a> · ${stats.mostVisited.count} visit${stats.mostVisited.count > 1 ? 's' : ''}</div>` : ''}
      <div class="hero__cta"><a class="btn btn--primary" href="/passport">Open passport →</a><a class="btn btn--ghost" href="/recap">Year in review</a></div>
    </div>
  </section>

  <section class="section">
    <div class="section__head"><h2>Badge showcase</h2><a href="/passport">All ${badges.length} badges →</a></div>
    <div class="badge-row">${shown.map(badgeTile).join('') || '<p class="muted">Log a game to start earning badges.</p>'}</div>
  </section>

  ${bucketSection(logs)}

  ${plansSection({ where: 'profile' })}

  ${standsSection(logs, me.favoriteTeams || [])}

  <div class="two-col">
    <section class="section">
      <div class="section__head"><h2>Latest events</h2><span class="head-links"><a href="/season">Log a season</a><a href="/log">+ Log</a></span></div>
      <div class="stub-list">${logs.slice(0, 5).map(ticketStub).join('') || '<p class="muted">No events yet. <a href="/log">Log your first game</a>.</p>'}</div>
    </section>
    <section class="section">
      <div class="section__head"><h2>Top 3 venues</h2></div>
      <ol class="fav-venues">${favs.map(f => `<li><a href="/venue/${f.venue.id}">${esc(f.venue.name)}</a>
        <span>${stars(f.avg)} <small class="muted">${f.visits} visit${f.visits === 1 ? "" : "s"}</small></span></li>`).join('')}</ol>
    </section>
  </div>

  <section class="section">
    <div class="section__head"><h2>Where I've been</h2>
      <div class="seg" role="tablist"><button class="on" data-mode="pins" type="button">Pins</button><button data-mode="heat" type="button">Heat map</button></div>
    </div>
    <div class="map" id="visit-map"></div>
  </section>

  <section class="section">
    <div class="section__head"><h2>Following</h2>
      <a class="section__more" href="/compare">Fan vs. fan →</a>
      <div class="seg"><button class="on" data-view="binder" type="button">Binder</button><button data-view="list" type="button">List</button></div>
    </div>
    <div id="following"></div>
  </section>`;

  bindCards(root);
  bindStubs(root, id => getLogs().find(l => l.id === id));
  fillStands(root, logs);
  bindPlans(root);
  root.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => openEditProfile(me, earned)));

  const mapCtl = mountVisitMap(root.querySelector('#visit-map'), logs);
  root.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
    root.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('on', x === b));
    mapCtl?.setMode(b.dataset.mode);
  }));

  renderFollowing(root.querySelector('#following'), following, 'binder');
  root.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => {
    root.querySelectorAll('[data-view]').forEach(x => x.classList.toggle('on', x === b));
    renderFollowing(root.querySelector('#following'), following, b.dataset.view);
  }));

  return () => mapCtl?.map.remove();
}

// Followers as a card binder: sleeves of 9 per page, or a plain list
function renderFollowing(el, people, view, page = 0) {
  if (!people.length) { el.innerHTML = '<p class="muted">Not following anyone yet. Search for a fan to get started.</p>'; return; }
  if (view === 'list') {
    el.innerHTML = `<ul class="people-list">${people.map(p => `<li>
      <a class="avatar" href="/u/${esc(p.username)}" style="--c1:${teamColor(p)}">${iconSvg(p.icon)}</a>
      <a href="/u/${esc(p.username)}"><b>${esc(p.displayName)}</b> <span class="muted">@${esc(p.username)}</span></a>${miniLogo(p.favoriteTeams?.[0], 'fan-team')}
      <span class="muted small">${p.stats.venues} venues</span></li>`).join('')}</ul>`;
    return;
  }
  const pages = Math.ceil(people.length / 9);
  const slice = people.slice(page * 9, page * 9 + 9);
  el.innerHTML = `<div class="binder">
    <div class="binder__page">${slice.map(p => `<a class="sleeve" href="/u/${esc(p.username)}">${fancrdCard(p, p.stats, { size: 'fc--sm', flippable: false })}</a>`).join('')}
      ${Array.from({ length: 9 - slice.length }, () => '<div class="sleeve sleeve--empty"></div>').join('')}</div>
    <div class="binder__nav">
      <button class="btn btn--ghost btn--sm" data-pg="-1" ${page === 0 ? 'disabled' : ''} type="button">← Prev</button>
      <span>Page ${page + 1} of ${pages}</span>
      <button class="btn btn--ghost btn--sm" data-pg="1" ${page >= pages - 1 ? 'disabled' : ''} type="button">Next →</button>
    </div></div>`;
  el.querySelectorAll('[data-pg]').forEach(b => b.addEventListener('click', () => renderFollowing(el, people, 'binder', page + +b.dataset.pg)));
}

// Quick feedback only; the database enforces these rules and uniqueness
export function validateUsername(name, current, lastChanged) {
  if (!/^[a-z0-9_]{3,20}$/.test(name)) return '3–20 characters: lowercase letters, numbers and underscores.';
  if (BLOCKED_USERNAME_WORDS.some(w => name.includes(w))) return 'That username isn’t allowed.';
  if (name !== current && lastChanged) {
    const days = (Date.now() - new Date(lastChanged).getTime()) / 86400000;
    if (days < USERNAME_COOLDOWN_DAYS) return `You can change your username again in ${Math.ceil(USERNAME_COOLDOWN_DAYS - days)} days.`;
  }
  return '';
}

function openEditProfile(me, earned) {
  let photo = me.photo, photoFile = null, backPhotoFile = null, icon = me.icon;
  const shown = new Set(me.displayedBadges?.length ? me.displayedBadges : earned.slice(0, 10).map(b => b.id));
  const teamOpts = sel => ['', ...Object.keys(TEAMS)].map(id =>
    `<option value="${id}" ${id === sel ? 'selected' : ''}>${id ? `${TEAMS[id].league} · ${esc(TEAMS[id].name)}` : '—'}</option>`).join('');
  openModal(`
    <h2>Customize your Fancrd</h2>
    <form class="form" id="edit-form">
      <div class="form-grid">
        <label class="field"><span>Display name</span><input name="displayName" maxlength="30" value="${esc(me.displayName)}" required></label>
        <label class="field"><span>Username <small class="muted">(changeable once every ${USERNAME_COOLDOWN_DAYS} days)</small></span>
          <input name="username" value="${esc(me.username)}" autocomplete="off"><small class="err" data-err="username"></small></label>
      </div>
      <fieldset class="field"><legend>Card name style</legend><div class="chips">
        ${Object.entries(CARD_FONTS).map(([k, f]) => `<label class="chip"><input type="radio" name="cardFont" value="${k}" ${k === (me.cardFont || 'classic') ? 'checked' : ''}><span style="font-family:${f.family}">${f.label}</span></label>`).join('')}
      </div></fieldset>
      <fieldset class="field"><legend>Front of card</legend>
        <div class="icon-pick">${me.favoriteTeams?.[0] ? `<button type="button" class="icon-opt icon-opt--logo ${!photo && icon === 'team' ? 'on' : ''}" data-icon="team" aria-label="Favorite team logo" title="Your first favorite team's logo"><img src="${teamLogo(me.favoriteTeams[0])}" alt=""></button>` : ''}${ICON_IDS.map(id => `<button type="button" class="icon-opt ${!photo && id === icon ? 'on' : ''}" data-icon="${id}" aria-label="${id}">${iconSvg(id)}</button>`).join('')}</div>
        <label class="upload">Or upload a photo <input type="file" accept="image/jpeg,image/png,image/webp" data-photo="front"></label>
        <small class="muted">Other fans see your photos after our team reviews them. JPG, PNG or WebP, up to 5 MB.</small>
      </fieldset>
      <label class="upload">Back of card photo (optional) <input type="file" accept="image/jpeg,image/png,image/webp" data-photo="back"></label>
      <fieldset class="field"><legend>Favorite teams (up to 3)</legend>
        <div class="form-grid form-grid--3">${[0, 1, 2].map(i => `<select name="fav${i}">${teamOpts(me.favoriteTeams?.[i] || '')}</select>`).join('')}</div>
      </fieldset>
      <fieldset class="field"><legend>Showcase badges (up to 10)</legend>
        <div class="chips">${earned.map(b => `<label class="chip"><input type="checkbox" name="badge" value="${b.id}" ${shown.has(b.id) ? 'checked' : ''}><span>${esc(b.name)}</span></label>`).join('') || '<span class="muted">Earn badges to show them here.</span>'}</div>
      </fieldset>
      <div class="toggle-row">
        <label class="switch"><input type="checkbox" name="isPrivate" aria-label="Keep my game log private" ${me.isPrivate ? 'checked' : ''}><i></i></label>
        <div><b>Keep my game log private</b><p class="muted small">Only you see your games and venue ratings, and you stay off the leaderboards. Your card stays public.</p></div>
      </div>
      <p class="err" data-err="form"></p>
      <div class="actions"><button class="btn btn--primary" type="submit">Save card</button></div>
    </form>`, {
    wide: true,
    onMount: m => {
      m.querySelectorAll('[data-icon]').forEach(b => b.addEventListener('click', () => {
        icon = b.dataset.icon; photo = null; photoFile = null;
        m.querySelectorAll('[data-icon]').forEach(x => x.classList.toggle('on', x === b));
      }));
      m.querySelectorAll('[data-photo]').forEach(inp => inp.addEventListener('change', () => {
        const f = inp.files[0];
        if (!f) return;
        if (inp.dataset.photo === 'front') { photoFile = f; m.querySelectorAll('[data-icon]').forEach(x => x.classList.remove('on')); }
        else backPhotoFile = f;
      }));
      m.querySelectorAll('input[name=badge]').forEach(cb => cb.addEventListener('change', () => {
        if (m.querySelectorAll('input[name=badge]:checked').length > 10) { cb.checked = false; toast('Showcase holds up to 10 badges'); }
      }));
      m.querySelector('#edit-form').addEventListener('submit', async e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const username = fd.get('username').trim().toLowerCase();
        const setErr = (k, msg) => { m.querySelector(`[data-err=${k}]`).textContent = msg; };
        setErr('form', '');
        const err = validateUsername(username, me.username, me.usernameChangedAt);
        setErr('username', err);
        if (err) return;
        const button = e.target.querySelector('[type=submit]');
        button.disabled = true;
        try {
          if (username !== me.username && await isUsernameTaken(username)) {
            setErr('username', 'That username is taken.');
            return;
          }
          await saveProfile({
            displayName: fd.get('displayName').trim() || me.displayName,
            username,
            cardFont: fd.get('cardFont'),
            icon, photo, photoFile, backPhotoFile,
            favoriteTeams: [...new Set([0, 1, 2].map(i => fd.get('fav' + i)).filter(Boolean))],
            displayedBadges: fd.getAll('badge'),
            isPrivate: fd.has('isPrivate'),
          });
          closeModal();
          toast('Your Fancrd is updated');
        } catch (ex) {
          setErr('form', ex.message || 'Could not save. Please try again.');
        } finally {
          button.disabled = false;
        }
      });
    },
  });
}

function drawFan(root, fan, fanLogs, { sample }) {
  const me = getProfile();
  const isFollowing = !sample && isSignedIn() && (me.following || []).includes(fan.username);
  const isMe = isSignedIn() && me.username === fan.username;
  if (isMe) { navigate('/profile'); return; }
  root.innerHTML = `
  <section class="profile-top">
    <div class="profile-card">${fancrdCard(fan, fan.stats, { size: 'fc--lg' })}</div>
    <div class="profile-summary">
      <div class="eyebrow">@${esc(fan.username)}</div>
      <h1>${esc(fan.displayName)}</h1>
      <div class="fav-teams">${fan.favoriteTeams.map(id => teamChip(id)).join('')}</div>
      <div class="statline">
        <div><b>${fan.stats.games}</b><span>Events</span></div>
        <div><b>${fan.stats.venues}</b><span>Venues</span></div>
        <div><b>${fan.stats.teams}</b><span>Teams seen</span></div>
        <div><b>${fan.stats.badges}</b><span>Badges</span></div>
      </div>
      ${sample
        ? '<p class="muted small">Sample fan. <a href="/join">Create your own Fancrd</a> to follow real fans.</p>'
        : `<button class="btn ${isFollowing ? 'btn--ghost' : 'btn--primary'}" data-follow type="button">${isFollowing ? 'Following ✓' : 'Follow'}</button>`}
      ${fan.isPrivate ? '<p class="muted small">This fan’s game log is private.</p>' : `<p><a class="btn btn--ghost btn--sm" href="/compare/${esc(fan.username)}">Fan vs. fan</a></p>`}
    </div>
  </section>
  ${standsSection(fanLogs, fan.favoriteTeams, { mine: false })}
  ${fanLogs.length ? `<section class="section"><div class="section__head"><h2>Latest events</h2></div>
    <div class="stub-list">${fanLogs.slice(0, 10).map(ticketStub).join('')}</div></section>` : ''}`;
  bindCards(root);
  bindStubs(root, id => fanLogs.find(l => l.id === id), { editable: false, favorites: fan.favoriteTeams });
  fillStands(root, fanLogs);
  root.querySelector('[data-follow]')?.addEventListener('click', async e => {
    if (!isSignedIn()) { navigate('/join'); return; }
    e.target.disabled = true;
    try {
      await (isFollowing ? unfollow(fan.id) : follow(fan.id));
    } catch {
      e.target.disabled = false;
      toast('That didn’t work. Please try again.');
    }
  });
}

export function renderFriendProfile(root, username) {
  const sample = !isSignedIn() && getSampleFan(username);
  if (sample) { drawFan(root, sample, getSampleFanLogs(username), { sample: true }); return; }
  root.innerHTML = '<p class="muted pad">Loading…</p>';
  let cancelled = false;
  fetchFan(username)
    .then(result => {
      if (cancelled) return;
      if (!result) {
        root.innerHTML = '<section class="empty"><h1>Fan not found</h1><p><a href="/">Home</a></p></section>';
        return;
      }
      drawFan(root, result.fan, result.logs, { sample: false });
    })
    .catch(() => {
      if (!cancelled) root.innerHTML = '<section class="empty"><h1>Couldn’t load this fan</h1><p>Please try again.</p></section>';
    });
  return () => { cancelled = true; };
}
