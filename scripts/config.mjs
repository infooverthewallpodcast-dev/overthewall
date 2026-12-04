// Personalizzazioni scritte dalla dashboard in data/config.json:
//   testi    → { chiave: "testo" }   (*parola* = parola evidenziata in rosso, a capo = nuova riga)
//   link     → { chiave: "https://…" } (episodio_youtube / episodio_spotify vuoti = ultimo episodio automatico)
//   immagini → { chiave: "assets/… o https://…" } (copertina_youtube vuota = copertina automatica)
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

// Riscrive in index.html tutti i segnaposto data-t / data-l / data-i
export function bakeConfig(html, cfg) {
  if (!cfg) return html;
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
