// Sign in, create account, password reset. Passwords go only to Supabase Auth.
import { navigate } from '../router.js';
import { signIn, signUp, signInWithGoogle, googleEnabled, sendPasswordReset, setNewPassword, isUsernameTaken, isSignedIn, accountsAvailable } from '../store.js';
import { TEAMS } from '../data/venues.js';
import { esc, refereeSvg, toast } from '../components/ui.js';
import { validateUsername } from './profile.js';

const PASSWORD_RULES = [
  ['len', 'At least 8 characters', p => p.length >= 8],
  ['cap', 'A capital letter', p => /[A-Z]/.test(p)],
  ['num', 'A number', p => /\d/.test(p)],
  ['sym', 'A special character', p => /[^A-Za-z0-9]/.test(p)],
];
const passwordOk = p => PASSWORD_RULES.every(([, , test]) => test(p));

const refereeList = () => `<ul class="ref-list" aria-live="polite">
  ${PASSWORD_RULES.map(([k, label]) => `<li data-rule="${k}">${refereeSvg(false)}<span>${label}</span></li>`).join('')}
</ul>`;

function bindReferees(form, input) {
  input.addEventListener('input', () => {
    PASSWORD_RULES.forEach(([k, , test]) => {
      const li = form.querySelector(`[data-rule=${k}]`);
      const ok = test(input.value);
      li.classList.toggle('ok', ok);
      li.querySelector('svg').outerHTML = refereeSvg(ok);
    });
  });
}

const googleBlock = '<div data-google hidden><button class="btn btn--ghost btn--block" type="button">Continue with Google</button><div class="divider"><span>or</span></div></div>';

// Reveals the Google button only once Google sign-in is switched on in Supabase
async function bindGoogle(root) {
  const block = root.querySelector('[data-google]');
  if (!(await googleEnabled())) return;
  block.hidden = false;
  block.querySelector('button').addEventListener('click', async () => {
    try {
      await signInWithGoogle();
    } catch (ex) {
      toast(esc(friendlyAuthError(ex)));
    }
  });
}

const unavailable = root => {
  root.innerHTML = `<section class="auth"><h1>Accounts are unavailable</h1>
    <p class="muted">We couldn't reach our account service. Check your connection and try again.</p></section>`;
};

const friendlyAuthError = err => {
  const msg = err?.message || '';
  if (/invalid login/i.test(msg)) return 'That email or username and password don’t match.';
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email first. Check your inbox for the link.';
  if (/rate limit|security purposes/i.test(msg)) return 'Too many attempts. Please wait a few minutes and try again.';
  if (/different from the old password/i.test(msg)) return 'That’s your current password. Pick a new one, or just keep using it.';
  if (/already registered/i.test(msg)) return 'That email already has an account. Try signing in.';
  if (/database error saving/i.test(msg)) return 'That username isn’t available. Please try another.';
  return msg || 'Something went wrong. Please try again.';
};

async function submitting(button, work) {
  button.disabled = true;
  try { await work(); } finally { button.disabled = false; }
}

export function renderSignIn(root) {
  if (!accountsAvailable()) return unavailable(root);
  if (isSignedIn()) { navigate('/profile'); return; }
  root.innerHTML = `
  <section class="auth">
    <h1>Welcome back</h1>
    ${googleBlock}
    <form class="form" id="signin" novalidate>
      <label class="field"><span>Email or username</span><input type="text" name="email" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
      <label class="field"><span>Password</span><input type="password" name="password" autocomplete="current-password" required></label>
      <p class="err" data-err></p>
      <button class="btn btn--primary btn--block" type="submit">Sign in</button>
      <button class="link" type="button" data-forgot>Forgot your password?</button>
    </form>
    <p class="muted">New here? <a href="/join">Create your Fancrd</a></p>
  </section>`;
  bindGoogle(root);
  const form = root.querySelector('#signin');
  const err = form.querySelector('[data-err]');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    err.textContent = '';
    await submitting(form.querySelector('[type=submit]'), async () => {
      try {
        await signIn(form.elements.email.value.trim(), form.elements.password.value);
        navigate('/profile');
        toast('Signed in');
      } catch (ex) {
        err.textContent = friendlyAuthError(ex);
      }
    });
  });
  form.querySelector('[data-forgot]').addEventListener('click', async () => {
    const email = form.elements.email.value.trim();
    if (!email.includes('@')) { err.textContent = 'Enter your email above first (not your username).'; return; }
    try {
      await sendPasswordReset(email);
      err.textContent = '';
      toast('If that email has an account, a reset link is on its way.');
    } catch (ex) {
      err.textContent = friendlyAuthError(ex);
    }
  });
}

export function renderJoin(root) {
  if (!accountsAvailable()) return unavailable(root);
  if (isSignedIn()) { navigate('/profile'); return; }
  let home = null;
  root.innerHTML = `
  <section class="auth auth--wide">
    <h1>Create your Fancrd</h1>
    <p class="muted">Free. Covers the NFL, college football, MLB, the NBA and the NHL.</p>
    ${googleBlock}
    <form class="form" id="join" novalidate>
      <label class="field"><span>Email</span><input type="email" name="email" placeholder="you@example.com" autocomplete="email" required><small class="err" data-err="email"></small></label>
      <div class="form-grid">
        <label class="field"><span>Username</span><input name="username" autocomplete="username" placeholder="e.g. lambeaulover" required><small class="err" data-err="username"></small></label>
        <label class="field"><span>Display name</span><input name="displayName" maxlength="30" placeholder="Shown on your card" required><small class="err" data-err="displayName"></small></label>
      </div>
      <label class="field"><span>Password</span><input type="password" name="password" autocomplete="new-password" required><small class="err" data-err="password"></small></label>
      <label class="check-row"><input type="checkbox" data-show-password> Show password</label>
      ${refereeList()}
      <label class="field"><span>Favorite team (optional)</span>
        <select name="team"><option value="">Pick later</option>${Object.values(TEAMS).sort((a, b) => a.name.localeCompare(b.name))
          .map(t => `<option value="${t.id}">${esc(t.name)} (${t.league})</option>`).join('')}</select></label>
      <div class="toggle-row">
        <label class="switch"><input type="checkbox" name="location"><i></i></label>
        <div><b>Use my location</b><p class="muted small">Finds the closest stadiums you haven't visited and unlocks local badges like No Place Like Home. Only you can see it.</p><small data-loc class="muted"></small></div>
      </div>
      <div class="toggle-row">
        <label class="switch"><input type="checkbox" name="weekly" checked><i></i></label>
        <div><b>Weekly Fancrd recap email</b><p class="muted small">Your recent games, the closest stadium you haven't been to, and a fan story or fun fact. Unsubscribe anytime.</p></div>
      </div>
      <p class="err" data-err="form"></p>
      <button class="btn btn--primary btn--block" type="submit">Create your Fancrd</button>
      <p class="muted small">By creating an account you agree to the <a href="/terms">terms</a> and <a href="/privacy">privacy policy</a>. Your game log is public unless you make it private under Customize my Fancrd.</p>
    </form>
    <p class="muted">Already have an account? <a href="/signin">Sign in</a></p>
  </section>`;

  bindGoogle(root);
  const form = root.querySelector('#join');
  const $ = n => form.elements[n];
  const setErr = (k, msg) => { form.querySelector(`[data-err=${k}]`).textContent = msg; };

  bindReferees(form, $('password'));
  form.querySelector('[data-show-password]').addEventListener('change', e => { $('password').type = e.target.checked ? 'text' : 'password'; });

  $('location').addEventListener('change', () => {
    const note = form.querySelector('[data-loc]');
    if (!$('location').checked) { home = null; note.textContent = ''; return; }
    if (!navigator.geolocation) { note.textContent = 'Location isn’t available in this browser.'; $('location').checked = false; return; }
    note.textContent = 'Asking your browser…';
    navigator.geolocation.getCurrentPosition(
      pos => { home = { city: 'Near you', lat: pos.coords.latitude, lng: pos.coords.longitude }; note.textContent = 'Location on.'; },
      () => { $('location').checked = false; note.textContent = 'Location was not shared. You can turn it on later.'; },
      { maximumAge: 600000, timeout: 10000 },
    );
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('email').value.trim();
    const username = $('username').value.trim().toLowerCase();
    const displayName = $('displayName').value.trim();
    const errs = {
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'Enter a valid email.',
      username: validateUsername(username, null, null),
      displayName: displayName ? '' : 'Add a display name for your card.',
      password: passwordOk($('password').value) ? '' : 'Your password needs a thumbs-up from every referee.',
      form: '',
    };
    Object.entries(errs).forEach(([k, v]) => setErr(k, v));
    if (Object.values(errs).some(Boolean)) return;

    await submitting(form.querySelector('[type=submit]'), async () => {
      try {
        if (await isUsernameTaken(username)) { setErr('username', 'That username is taken.'); return; }
        const mustConfirm = await signUp({
          email, password: $('password').value, username, displayName,
          favoriteTeam: $('team').value, weeklyEmail: $('weekly').checked, home,
        });
        if (mustConfirm) {
          root.innerHTML = `<section class="auth"><h1>Check your email</h1>
            <p>We sent a confirmation link to <b>${esc(email)}</b>. Open it on this device and browser to finish creating your Fancrd.</p>
            <p class="muted small">Nothing there? Check your spam folder, or try signing in after a few minutes.</p></section>`;
        } else {
          navigate('/profile');
          toast(`Welcome to Fancrd, ${esc(displayName)}!`);
        }
      } catch (ex) {
        setErr('form', friendlyAuthError(ex));
      }
    });
  });
}

export function renderNewPassword(root) {
  root.innerHTML = `
  <section class="auth">
    <h1>Set a new password</h1>
    <form class="form" id="new-password" novalidate>
      <label class="field"><span>New password</span><input type="password" name="password" autocomplete="new-password" required></label>
      ${refereeList()}
      <p class="err" data-err></p>
      <button class="btn btn--primary btn--block" type="submit">Save password</button>
    </form>
  </section>`;
  const form = root.querySelector('#new-password');
  const err = form.querySelector('[data-err]');
  bindReferees(form, form.elements.password);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const password = form.elements.password.value;
    if (!passwordOk(password)) { err.textContent = 'Your password needs a thumbs-up from every referee.'; return; }
    await submitting(form.querySelector('[type=submit]'), async () => {
      try {
        await setNewPassword(password);
        navigate('/profile');
        toast('Password updated');
      } catch (ex) {
        err.textContent = friendlyAuthError(ex);
      }
    });
  });
}
