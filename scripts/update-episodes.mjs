// Aggiorna data/latest.json con gli ultimi episodi YouTube, gli ultimi shorts e l'ultimo episodio Spotify.
// Gira ogni ora tramite .github/workflows/update-episodes.yml (Node 20+, nessuna dipendenza).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { bakeConfig, override } from './config.mjs';

const CHANNEL_ID = 'UCkfp3rFpT_fDmNEAYOgCFtQ';           // @overthewallofficial
const SPOTIFY_SHOW = 'https://open.spotify.com/show/6iVGgeVR7kIVPfbmB86Rbh';
const FEED_EPISODES = `https://www.youtube.com/feeds/videos.xml?playlist_id=UULF${CHANNEL_ID.slice(2)}`; // solo video lunghi
const FEED_SHORTS = `https://www.youtube.com/feeds/videos.xml?playlist_id=UUSH${CHANNEL_ID.slice(2)}`;   // solo shorts
const OUT = new URL('../data/latest.json', import.meta.url);
const HTML = new URL('../index.html', import.meta.url);
const CONFIG = new URL('../data/config.json', import.meta.url);   // scritto dalla dashboard
const MAX_EPISODES = 12;
const MAX_SHORTS = 3;

const decode = s => s
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)); return m ? decode(m[1]) : ''; };

async function getText(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (otw-landing updater)' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}
async function exists(url) {
  try { return (await fetch(url, { method: 'HEAD' })).ok; } catch { return false; }
}
async function bestThumb(id, order) {
  for (const name of order) {
    const url = `https://i.ytimg.com/vi/${id}/${name}.jpg`;
    if (await exists(url)) return url;
  }
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

// "TITOLO - CON OSPITE (S2 EP.3)" o "(EP.6 S2)" | "TITOLO - EP.12 CON OSPITE" (formato della stagione 1) | qualsiasi altro titolo
function parseTitle(title) {
  let m = title.match(/^(.*?)\s*[-–—]\s*CON\s+(.+?)\s*\(([^)]*)\)\s*$/i);
  if (m) {
    const season = m[3].match(/\bS\s*(\d+)/i), episode = m[3].match(/\bEP\.?\s*(\d+)/i);
    return { headline: m[1], guest: m[2], season: season ? +season[1] : null, episode: episode ? +episode[1] : null };
  }
  m = title.match(/^(.*?)\s*[-–—]\s*EP\.?\s*(\d+)\s*CON\s+(.+)$/i);
  if (m) return { headline: m[1], guest: m[3], season: 1, episode: +m[2] };
  return { headline: title, guest: '', season: null, episode: null };
}

async function readFeed(url, max) {
  const xml = await getText(url);
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, max).map(([, e]) => ({
    id: tag(e, 'yt:videoId'),
    title: tag(e, 'title'),
    published: tag(e, 'published'),
  }));
}

// La pagina "embed" pubblica dello show contiene l'ultimo episodio uscito (id, titolo, data): nessuna chiave API necessaria
async function latestSpotifyEpisode() {
  const html = await getText(`https://open.spotify.com/embed/show/${SPOTIFY_SHOW.split('/').pop()}`);
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('dati embed Spotify non trovati');
  const e = JSON.parse(m[1])?.props?.pageProps?.state?.data?.entity;
  if (!e || e.type !== 'episode' || !/^[A-Za-z0-9]{22}$/.test(e.id || '')) throw new Error('ultimo episodio Spotify non trovato');
  return {
    title: e.title || e.name,
    url: `https://open.spotify.com/episode/${e.id}`,
    published: e.releaseDate?.isoString || '',
    show: SPOTIFY_SHOW,
  };
}

async function main() {
  let previous = null;
  try { previous = JSON.parse(await readFile(OUT, 'utf8')); } catch {}
  let episodes, shorts;
  try {
    [episodes, shorts] = await Promise.all([readFeed(FEED_EPISODES, MAX_EPISODES), readFeed(FEED_SHORTS, MAX_SHORTS)]);
    if (!episodes.length) throw new Error('feed episodi vuoto');
  } catch (err) {
    // YouTube non risponde: tengo i dati di prima ma applico comunque le modifiche della dashboard
    console.warn('YouTube non raggiungibile, tengo i dati precedenti:', err.message);
    if (previous) await updateHtml(previous);
    return;
  }

  const data = {
    youtube: {
      episodes: await Promise.all(episodes.map(async v => ({
        ...v, ...parseTitle(v.title),
        url: `https://www.youtube.com/watch?v=${v.id}`,
        thumb: await bestThumb(v.id, ['maxresdefault', 'sddefault', 'hqdefault']),
      }))),
      shorts: await Promise.all(shorts.map(async v => ({
        ...v,
        url: `https://www.youtube.com/shorts/${v.id}`,
        thumb: await bestThumb(v.id, ['oardefault', 'hq720', 'hqdefault']),
      }))),
    },
    spotify: null,
  };

  try {
    data.spotify = await latestSpotifyEpisode();
  } catch (err) {
    console.warn('Spotify non raggiungibile, tengo i dati precedenti:', err.message);
  }

  // Scrive solo se i contenuti sono cambiati, così il workflow non committa ogni ora
  if (previous) {
    if (!data.spotify) data.spotify = previous.spotify;
    const { updated, ...rest } = previous;
    if (JSON.stringify(rest) === JSON.stringify(data)) { await updateHtml(data); console.log('Nessuna novità.'); return; }
  }

  await mkdir(new URL('.', OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify({ updated: new Date().toISOString(), ...data }, null, 2) + '\n');
  await updateHtml(data);
  console.log(`Aggiornato: ${data.youtube.episodes[0].title}`);
}

// Riscrive anche i valori statici di index.html: il pulsante punta all'ultimo episodio anche prima che la pagina legga il JSON
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nameCase = s => s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

async function updateHtml(data) {
  let cfg = null;
  try { cfg = JSON.parse(await readFile(CONFIG, 'utf8')); } catch {}
  const e = { ...data.youtube.episodes[0] };
  e.url = override(cfg, 'link', 'episodio_youtube', e.url);
  e.thumb = override(cfg, 'immagini', 'copertina_youtube', e.thumb);
  let html = bakeConfig(await readFile(HTML, 'utf8'), cfg);
  const set = (re, value) => {
    if (!re.test(html)) throw new Error(`Segnaposto non trovato in index.html: ${re}`);
    html = html.replace(re, (m, before, _old, after) => before + value + after);
  };
  for (const id of ['hero-latest', 'yt-latest-card', 'yt-latest-link', 'yt-latest-btn']) set(new RegExp(`(id="${id}" href=")([^"]*)(")`), esc(e.url));
  set(/(id="yt-latest-img" src=")([^"]*)(")/, esc(e.thumb));
  set(/(id="yt-latest-img" src="[^"]*" width="1280" height="720" alt=")([^"]*)(")/, esc('Copertina episodio: ' + e.title));
  const kicker = [e.season && `Stagione ${e.season}`, e.episode && `Ep. ${e.episode}`, e.guest && `con ${nameCase(e.guest)}`].filter(Boolean).join(' · ');
  set(/(id="yt-latest-kicker">)([^<]*)(<)/, esc(kicker));
  set(/(id="yt-latest-title">)([^<]*)(<)/, esc(e.headline || e.title));
  if (data.spotify?.title) {
    const p = parseTitle(data.spotify.title);
    set(/(id="sp-latest-title">)([^<]*)(<)/, esc(p.guest ? `${p.headline} — CON ${p.guest.toUpperCase()}` : data.spotify.title));
    const n = [p.season && `S${p.season}`, p.episode && `EP.${p.episode}`].filter(Boolean).join(' · ');
    set(/(id="sp-latest-kicker">)([^<]*)(<)/, esc('Ultimo episodio' + (n ? ' · ' + n : '')));
  }
  const spUrl = override(cfg, 'link', 'episodio_spotify', /\/episode\//.test(data.spotify?.url || '') ? data.spotify.url : '');
  if (spUrl) {
    for (const id of ['hero-sp', 'sp-latest-card', 'sp-latest-btn']) set(new RegExp(`(id="${id}" href=")([^"]*)(")`), esc(spUrl));
  }
  if (data.youtube.shorts.length >= 3) {
    const nl = html.includes('\r\n') ? '\r\n' : '\n'; // mantiene gli a capo del file
    const figs = data.youtube.shorts.slice(0, 3).map(s =>
      `${nl}        <figure><img src="${esc(s.thumb)}" width="360" height="640" alt="" loading="lazy"><svg><use href="#u-play"/></svg></figure>`).join('');
    set(/(<div class="clips" id="tt-clips" aria-hidden="true">)([\s\S]*?)(\r?\n      <\/div>)/, figs);
  }
  await writeFile(HTML, html);
}

main().catch(err => { console.error(err); process.exit(1); });
