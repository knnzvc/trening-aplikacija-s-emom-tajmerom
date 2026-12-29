'use strict';
/* Čitanje fakture sa slike, na telefonu i bez interneta. Tekst prepoznaje Tesseract (assets/ocr, vidi android/build.sh), a procitajFakturu iz njega vadi podatke.
   Pogrešno pročitano je gore od nepročitanog: šta nije sigurno, ostaje prazno, a korisnik svakako potvrđuje. */
const Faktura = (() => {
  const CIR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'dj', е: 'e', ж: 'z', з: 'z', и: 'i', ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'c', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'c', џ: 'dz', ш: 's' };
  const lat = t => [...t.toLowerCase()].map(c => CIR[c] || c).join('').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'dj');
  /* Samo iznosi s dvije decimale: 25.542,27 / 25 542,27 / 25542,27 / 25,542.27 */
  const iznosi = red => [...red.matchAll(/(?<![\d.,\/-])(\d{1,3}(?:[. ]\d{3})+,\d{2}|\d{1,3}(?:,\d{3})+\.\d{2}|\d+[.,]\d{2})(?![\d%]|[.,\/-]\d|\s*%)/g)].map(m => {
    const t = m[1]; return +(t.slice(0, -3).replace(/[ .,]/g, '') + '.' + t.slice(-2));
  }).filter(n => n > 0);
  const datum = t => { const m = /(?<!\d)(\d{1,2})\s?[.\/-]\s?(\d{1,2})\s?[.\/-]\s?(20\d\d|\d\d)(?!\d)/.exec(t); if (!m) return ''; const [d, k, g] = [+m[1], +m[2], +(m[3].length === 2 ? '20' + m[3] : m[3])], x = new Date(Date.UTC(g, k - 1, d)); return x.getUTCMonth() === k - 1 && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : ''; };
  const bodovi = r => /bez\s*(pdv|poreza)|osnovic|rabat|popust|avans|uplaceno|pdv\s*\(?17|iznos\s*pdv|ukupan?\s*pdv|ukupno\s*pdv/.test(r) && !/za\s*(u)?platu|za\s*placanje|sa\s*pdv/.test(r) ? 0
    : /za\s*(u)?platu|za\s*placanje|za\s*platiti|preostal\w*\s*(za|dug)|amount\s*due/.test(r) ? 4 : /sveukupno|sa\s*pdv|s\s*pdv|iznos\s*(fakture|racuna)|ukupan\s*iznos|grand\s*total/.test(r) ? 3 : /ukupno|total|svega/.test(r) ? 2 : 0;
  /* poznate: imena firmi koje su već upisane; moja: naziv naše firme, da se kupac ne uzme za prodavca */
  function procitaj(tekst, poznate = [], moja = '') {
    const redovi = tekst.split('\n').map(x => x.trim()).filter(Boolean), l = redovi.map(lat), r = { firma: '', broj: '', iznos: null, datum: '', rok: '' };
    let naj = 0;
    l.forEach((x, i) => { const b = bodovi(x); if (!b || b < naj) return; let n = iznosi(redovi[i]); if (!n.length && i + 1 < l.length && !/[a-z]{3}/.test(l[i + 1].replace(/\b(kn|km|bam|eur|rsd)\b/g, ''))) n = iznosi(redovi[i + 1]); if (n.length) { if (b === naj && b < 4) r.iznos = Math.max(r.iznos, n[n.length - 1]); else r.iznos = n[n.length - 1]; naj = b; } });
    if (r.iznos != null && /(eur|€)/.test(l.join(' ')) && !/\b(km|bam)\b/.test(l.join(' '))) { r.iznos = null; r.eur = true; }
    for (let i = 0; i < l.length && !r.broj; i++) {
      const m = /(?:faktur\w*|racun\w*|otpremnic\w*|invoice|predracun\w*)[^\n\d]{0,40}?(?:\bbr(?:oj)?\b\.?|\bno\b\.?|#|:)\s*[:.]?\s*([a-z]{0,5}[-\/ ]?\d[\w\/.-]*)/.exec(l[i]); if (!m || /ziro|transakcijsk|tekuci|banka/.test(l[i].slice(0, m.index + 12)) || m[1].replace(/\D/g, '').length > 12) continue;
      r.broj = m[1].toUpperCase().replace(/[.\-\/]+$/, '').trim(); if (datum(r.broj)) r.broj = '';
    }
    for (let i = 0; i < l.length; i++) {
      const u = /(rok\s*(placanja|uplate)?|dospijec\w*|dospec\w*|valuta\s*(placanja)?|platiti\s*do)/.exec(l[i]); if (u && !r.rok) r.rok = datum(l[i].slice(u.index));
      const d = /(datum|dana)/.exec(l[i]); if (d && !r.datum && !(u && u.index <= d.index + 12)) r.datum = datum(l[i].slice(d.index));
    }
    if (!r.datum) for (let i = 0; i < l.length && !r.datum; i++) if (!/rok|valuta|dospije|isporuk/.test(l[i])) r.datum = datum(l[i]);
    if (r.rok && r.datum && r.rok < r.datum) r.rok = '';
    const sve = ' ' + l.join(' ').replace(/[^a-z0-9]+/g, ' ') + ' ', kljuc = t => lat(t).replace(/\b(d\.?\s?o\.?\s?o|d\.?\s?d|a\.?\s?d|s\.?\s?p)\b\.?/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim(), ja = kljuc(moja).split(' ').slice(0, 2).join(' ');
    const p = poznate.filter(f => kljuc(f).length > 3 && sve.includes(` ${kljuc(f)} `)).sort((a, b) => b.length - a.length)[0]; if (p) r.firma = p;
    const OBLIK = /\s*,?\s*(d\s?\.?\s?o\s?\.?\s?o\b\.?|\bd\s?\.\s?d\b\.?|\ba\s?\.\s?d\b\.?|\bs\s?\.\s?p\b\.?|д\s?\.?\s?о\s?\.?\s?о(?![а-я])\.?|(?<![а-я])а\s?\.\s?д\.?|(?<![а-я])с\s?\.\s?п\.?)/i;
    for (let i = 0; i < l.length && !r.firma; i++) {
      if (/kupac|kupca|primalac|primaoc|narucilac|narucioc|bank/.test(l[i]) || (i && /^(kupac|primalac|narucilac)\W*$/.test(l[i - 1])) || (ja && kljuc(redovi[i]).includes(ja))) continue;
      const m = OBLIK.exec(redovi[i]); if (!m) continue; const t = redovi[i].slice(0, m.index + m[0].length).replace(/^(prodavac|izdavalac|izdaje|dobavlja\S*|продавац|издавалац)\s*:?\s*/i, '').replace(/^[^\p{L}\d]+/u, '').trim(); if (t.replace(/[^\p{L}]/gu, '').length > 5) r.firma = t.slice(0, 80);
    }
    return r;
  }
  let red = Promise.resolve();
  const skripta = () => self.Tesseract ? Promise.resolve() : new Promise((ok, ne) => { const s = document.createElement('script'); s.src = 'ocr/tesseract.min.js'; s.onload = ok; s.onerror = () => { s.remove(); ne(new Error('nema čitača')); }; document.head.append(s); });
  /* Prva strana i zadnje dvije: firma i broj su na početku, a zbir na kraju */
  const citaj = (slike, poznate, moja) => red = red.catch(() => {}).then(async () => {
    await skripta(); const put = new URL('ocr', document.baseURI).href;
    const w = await Tesseract.createWorker(['bos', 'srp'], 1, { workerPath: `${put}/worker.min.js`, corePath: put, langPath: put, workerBlobURL: false, cacheMethod: 'none', gzip: false });
    try { let t = ''; for (const s of slike.filter((_, i) => !i || i >= slike.length - 2)) t += (await w.recognize(new URL(`racun/${s}.jpg`, document.baseURI).href)).data.text + '\n'; return procitaj(t, poznate, moja); } finally { w.terminate(); }
  });
  return { procitaj, citaj };
})();
if (typeof module !== 'undefined') module.exports = Faktura;
