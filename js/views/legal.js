// Privacy policy and terms. Keep these in step with what the site really does: what store.js saves,
// which outside services the pages call, and what other fans can see.
const UPDATED = 'December 31, 2026';
const CONTACT = 'message <a href="https://www.instagram.com/officialfancrd/" target="_blank" rel="noopener">@officialfancrd on Instagram</a> or <a href="https://x.com/Fancrd" target="_blank" rel="noopener">@Fancrd on X</a>';

export const PRIVACY = `<article class="legal"><h1>Privacy</h1><p class="muted">Last updated ${UPDATED}</p>
<p>Fancrd keeps a record of the games you go to. This page says what we save, who can see it and how to remove it.</p>
<h2>What we save</h2>
<ul>
<li><b>Your account:</b> email address, username, display name and favorite teams. Passwords are handled by our account provider, Supabase; we never see them.</li>
<li><b>What you add:</b> games and visits, who you tagged, reviews, venue ratings, notes, photos, plans to attend and fans you follow.</li>
<li><b>Your location, only if you turn it on when you sign up:</b> used to find nearby venues and for local badges and trip distances. "Venues near you" uses your location in your browser and doesn't save it.</li>
<li><b>Your email choice:</b> whether you want the weekly recap email.</li>
</ul>
<h2>Who can see it</h2>
<ul>
<li><b>Public by default:</b> your username, display name, card, favorite teams, who you follow, logged games (with dates, reviews and notes) and venue ratings. Uploaded photos are hidden from other fans until reviewed, but anyone with a photo's exact web address can open it.</li>
<li><b>If you make your game log private</b> (under Customize my Fancrd): your game log and venue ratings are visible only to you. Your profile card and who you follow stay public.</li>
<li><b>Plans to attend:</b> only fans you follow can see them, and nobody else can if your game log is private.</li>
<li><b>Never shown to other fans:</b> your email address, saved location and email choice.</li>
</ul>
<p>We don't sell your information, and the site has no ads.</p>
<h2>Services the site uses</h2>
<p>Your browser contacts these services as you use Fancrd, and they receive standard details such as your IP address:</p>
<ul>
<li>Supabase: accounts and saved data</li>
<li>GitHub Pages: website hosting</li>
<li>Google Fonts, jsDelivr and cdnjs: fonts and code</li>
<li>OpenStreetMap: map images</li>
<li>Wikipedia and Wikimedia Commons: venue descriptions and some photos</li>
<li>Open-Meteo: weather, looked up by venue and date</li>
</ul>
<h2>What stays in your browser</h2>
<p>Your sign-in, light or dark setting, rivalry picks, games you check before making an account, and saved copies of venue and weather lookups. If you turn on location at sign-up, it also waits here until you confirm your email. Clearing your browser's site data removes all of it.</p>
<h2>The earlier waitlist</h2>
<p>If you joined the Fancrd waitlist, your email is stored in a Google Form that belongs to Fancrd. Ask us and we'll remove it.</p>
<h2>Changing or deleting your information</h2>
<p>You can edit your profile and delete games, ratings and plans yourself. To remove your saved location, delete your whole account or get a copy of your data, ${CONTACT}. Please don't send your password.</p>
<h2>Children</h2>
<p>Fancrd isn't for children under 13. If you think a child has made an account, tell us and we'll delete it.</p>
<h2>Changes</h2>
<p>If this policy changes, we'll update the date at the top.</p></article>`;

export const TERMS = `<article class="legal"><h1>Terms</h1><p class="muted">Last updated ${UPDATED}</p>
<p>By making a Fancrd account you agree to these terms and to the <a href="/privacy">privacy policy</a>.</p>
<h2>Your account</h2>
<ul>
<li>You must be at least 13.</li>
<li>Keep your password to yourself, and don't pretend to be someone else.</li>
</ul>
<h2>What you post</h2>
<ul>
<li>Your logs, notes, ratings and photos stay yours. You let Fancrd store them and show them on the site under your privacy setting.</li>
<li>Only upload photos you have the right to share.</li>
<li>Don't post anything illegal, hateful, harassing or sexual, and don't post fake ratings or spam.</li>
<li>We may remove posts or accounts that break these rules.</li>
</ul>
<h2>Early access</h2>
<p>Fancrd is free and still being built. Features may change, and we can't promise the site will always be available or that every score, schedule and venue detail is right. Check official sources before you travel or buy tickets.</p>
<h2>Teams and leagues</h2>
<p>Team and league names and logos belong to their owners. Fancrd isn't affiliated with or endorsed by any team, league or conference. Photo and data sources are on the <a href="/credits">credits page</a>.</p>
<h2>Questions</h2>
<p>To reach us, ${CONTACT}.</p></article>`;

export const renderPrivacy = root => { root.innerHTML = PRIVACY; };
export const renderTerms = root => { root.innerHTML = TERMS; };
