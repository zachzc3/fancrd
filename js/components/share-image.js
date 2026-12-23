// Draws a fan's year in review as a 1080x1350 image (the size Instagram and X show in full) and
// downloads it. Venue photos come from Wikimedia, which allows them to be drawn into a canvas.
import { venuePhoto, loadVenuePhotos } from '../photos.js';
import { VENUE_BY_ID } from '../data/venues.js';

const W = 1080, H = 1350;

const loadImage = src => new Promise(resolve => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

// Draws img to fill the box, cropping the overflow (like background-size: cover)
function cover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

export async function downloadRecapImage({ name, year, stats, venueIds, highlight, newVenues = [], preview = null }) {
  await Promise.all([document.fonts.load('700 120px Oswald'), document.fonts.load('600 32px Inter')]).catch(() => {});
  await loadVenuePhotos(venueIds.slice(0, 4));
  const photos = (await Promise.all(venueIds.slice(0, 4).map(id => {
    const p = venuePhoto(id);
    return p ? loadImage(p.src).then(img => img && { img, id, p }) : null;
  }))).filter(Boolean);
  const logo = await loadImage('logo.png');

  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d1d1d';
  ctx.fillRect(0, 0, W, H);

  // Photo mosaic across the top
  const top = 500;
  if (photos.length) {
    const cols = photos.length === 1 ? 1 : 2, rows = photos.length > 2 ? 2 : 1;
    const cw = W / cols, ch = top / rows;
    photos.forEach(({ img }, i) => cover(ctx, img, (i % cols) * cw, Math.floor(i / cols) * ch, cw + 1, ch + 1));
  } else {
    ctx.fillStyle = '#303030';
    ctx.fillRect(0, 0, W, top);
  }
  const fade = ctx.createLinearGradient(0, top - 260, 0, top);
  fade.addColorStop(0, 'rgba(29,29,29,0)');
  fade.addColorStop(1, 'rgba(29,29,29,1)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, top - 260, W, 260);

  if (logo) ctx.drawImage(logo, 60, 50, 96, 96);
  ctx.fillStyle = '#fff';
  ctx.font = '600 28px Inter, sans-serif';
  ctx.fillText((name + ' · year in review').toUpperCase(), 60, top - 120);
  ctx.font = '700 128px Oswald, sans-serif';
  ctx.fillText(String(year), 60, top);
  const yw = ctx.measureText(String(year) + ' ').width;
  ctx.fillStyle = '#e30a0a';
  ctx.fillText('FANCRD.', 60 + yw, top);

  // Stats, two rows of three
  const cells = stats.slice(0, 6);
  const gx = 60, gy = top + 60, cw = (W - 120 - 40) / 3, chh = 150;
  cells.forEach(([value, label], i) => {
    const x = gx + (i % 3) * (cw + 20), y = gy + Math.floor(i / 3) * (chh + 20);
    ctx.fillStyle = '#303030';
    ctx.beginPath();
    ctx.roundRect(x, y, cw, chh, 18);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 76px Oswald, sans-serif';
    ctx.fillText(String(value), x + 26, y + 86);
    ctx.fillStyle = '#a8a8a8';
    ctx.font = '600 24px Inter, sans-serif';
    ctx.fillText(label.toUpperCase(), x + 26, y + 126);
  });

  // Highlight line (game of the year)
  let y = gy + 2 * (chh + 20) + 40;
  if (highlight) {
    ctx.fillStyle = '#ff3b3b';
    ctx.font = '600 24px Inter, sans-serif';
    ctx.fillText('GAME OF THE YEAR', 60, y);
    ctx.fillStyle = '#fff';
    ctx.font = '600 40px Oswald, sans-serif';
    ctx.fillText(highlight, 60, y + 52);
    y += 52;
  }

  // New stamps: the venues visited for the first time this year
  if (newVenues.length) {
    y += 70;
    ctx.fillStyle = '#ff3b3b';
    ctx.font = '600 24px Inter, sans-serif';
    ctx.fillText(`NEW STAMPS (${newVenues.length})`, 60, y);
    ctx.fillStyle = '#f4ecd8';
    ctx.font = '500 32px Oswald, sans-serif';
    wrap(ctx, newVenues.map(id => VENUE_BY_ID[id]?.name).filter(Boolean).join('  ·  '), 60, y + 48, W - 120, 44, 2);
  }

  // Footer: site, tag and photo credits (shortened; the full credits are on fancrd.com/#/credits)
  ctx.fillStyle = '#fff';
  ctx.font = '700 40px Oswald, sans-serif';
  ctx.fillText('fancrd.com', 60, H - 100);
  ctx.fillStyle = '#e30a0a';
  ctx.textAlign = 'right';
  ctx.fillText('#FancrdIt', W - 60, H - 100);
  ctx.textAlign = 'left';
  if (photos.length) {
    ctx.fillStyle = '#8a8a8a';
    ctx.font = '400 16px Inter, sans-serif';
    // Every photographer and licence, in the order the photos appear (top left first)
    const credit = 'Photos via Wikimedia Commons, top left to bottom right: ' + photos.map(({ p }) => `${p.author.length > 28 ? p.author.slice(0, 27) + '…' : p.author} (${p.license})`).join(' · ');
    wrap(ctx, credit, 60, H - 62, W - 120, 20, 3);
  }

  // Draw into the page instead of downloading (used to check the design: #/recap?card)
  if (preview) { c.style.width = '100%'; preview.replaceChildren(c); return; }
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  if (!blob) throw new Error('Could not make the image');
  const file = new File([blob], `fancrd-${year}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: `My ${year} on Fancrd` }); return; } catch { /* fall back to a download */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function wrap(ctx, text, x, y, maxW, lineH, maxLines) {
  const words = text.split(' ');
  let line = '', n = 0;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      if (++n >= maxLines) { ctx.fillText(line + '…', x, y); return; }
      ctx.fillText(line, x, y);
      line = w; y += lineH;
    } else line = test;
  }
  ctx.fillText(line, x, y);
}
