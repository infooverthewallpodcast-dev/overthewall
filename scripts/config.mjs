// Personalizzazioni scritte dalla dashboard in data/config.json:
//   testi    → { chiave: "testo" }   (*parola* = parola evidenziata in rosso, a capo = nuova riga)
//   link     → { chiave: "https://…" } (episodio_youtube / episodio_spotify vuoti = ultimo episodio automatico)
//   immagini → { chiave: "assets/… o https://…" } (copertina_youtube vuota = copertina automatica)
//   aspetto  → { layout: "compatto" | "classico" }
//   sezioni  → { youtube, episodi, spotify, tiktok, instagram, storia, sostieni, contatti: "si" | "no" } ("no" = nascosta)
// Le stesse regole sono applicate dalla pagina (index.html) appena carica il file.

const escHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Testo semplice → HTML sicuro: solo <em> e <br> sono ammessi
export const md = s => escHtml(s).replace(/\*([^*\n]+)\*/g, '<em>$1</em>').replace(/\r?\n/g, '<br>');

// Solo link http(s), mailto e percorsi interni al sito (niente javascript: o simili)
export function safeUrl(u, { image = false } = {}) {
  u = String(u || '').trim();
  if (!u) return '';
  if (/^https?:\/\//i.test(u)) return u;
  if (!image && /^mailto:[^\s"<>]+$/i.test(u)) return u;
  if (image && /^(assets\/|\.\/assets\/)[\w\-./]+$/i.test(u) && !u.includes('..')) return u;
  return '';
}

const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const SEZIONI = ['youtube', 'episodi', 'spotify', 'tiktok', 'instagram', 'storia', 'sostieni', 'contatti'];
const TESSERE = ['spotify', 'tiktok', 'storia', 'sostieni']; // i 4 riquadri piccoli del layout compatto

// Layout e sezioni nascoste diventano attributi di <div class="bento">; quello che manca in config.json resta com'è
function aspetto(html, cfg) {
  const attr = (name, value) => {
    html = html.replace(new RegExp(`(<div class="bento"[^>]* ${name}=")([^"]*)(")`), (m, a, _o, b) => a + value + b);
  };
  const layout = cfg.aspetto?.layout;
  if (layout === 'compatto' || layout === 'classico') attr('data-layout', layout);
  if (cfg.sezioni) {
    const nascoste = SEZIONI.filter(k => cfg.sezioni[k] === 'no');
    attr('data-nascoste', nascoste.join(' '));
    attr('data-tessere', TESSERE.filter(k => !nascoste.includes(k)).length);
  }
  return html;
}

// Riscrive in index.html tutti i segnaposto data-t / data-l / data-i
export function bakeConfig(html, cfg) {
  if (!cfg) return html;
  html = aspetto(html, cfg);
  for (const [k, v] of Object.entries(cfg.testi || {})) {
    if (typeof v !== 'string' || !v.trim()) continue;
    html = html.replace(new RegExp(`(<span data-t="${reEsc(k)}">)([\\s\\S]*?)(</span>)`, 'g'), (m, a, _o, b) => a + md(v) + b);
  }
  for (const [k, v] of Object.entries(cfg.link || {})) {
    if (k === 'email') continue;
    const url = safeUrl(v);
    if (!url) continue;
    html = html.replace(new RegExp(`(data-l="${reEsc(k)}" href=")([^"]*)(")`, 'g'), (m, a, _o, b) => a + escHtml(url) + b);
  }
  const email = String(cfg.link?.email || '').trim();
  if (/^[^\s@"<>]+@[^\s@"<>]+\.[^\s@"<>]+$/.test(email)) {
    html = html.replace(/(data-l="email" href=")([^"]*)(")/g, (m, a, _o, b) => a + 'mailto:' + escHtml(email) + b);
    html = html.replace(/(data-copy=")([^"]*)(")/g, (m, a, _o, b) => a + escHtml(email) + b);
    html = html.replace(/(<span data-t="email">)([^<]*)(<\/span>)/g, (m, a, _o, b) => a + escHtml(email) + b);
  }
  for (const [k, v] of Object.entries(cfg.immagini || {})) {
    const url = safeUrl(v, { image: true });
    if (!url) continue;
    html = html.replace(new RegExp(`(data-i="${reEsc(k)}" src=")([^"]*)(")`, 'g'), (m, a, _o, b) => a + escHtml(url) + b);
  }
  return html;
}

// Link e copertina dell'episodio in evidenza: valore manuale se impostato, altrimenti quello automatico
export const override = (cfg, group, key, auto) => safeUrl(cfg?.[group]?.[key], { image: group === 'immagini' }) || auto;
