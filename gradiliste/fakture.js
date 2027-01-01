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
  /* Serijski broj s pločice mašine ili vozila, od najvjerovatnijeg: PIN/VIN od 17 znakova, CAT (3 znaka i 5 cifara), pa ono što stoji uz „Serial No.“ i slično */
  function serije(tekst) {
    const m = new Map(), l = tekst.toUpperCase().split('\n').map(x => x.trim()).filter(Boolean), LAB = /SERIAL|SERIE|SERIJSK|\bS\s?[\/.]?\s?N\b|\bPIN\b|\bVIN\b|\bFIN\b|IDENTIF|CHASSIS|FAHRGEST|FABR|MASCH|PRODUCT\s*ID/;
    const dodaj = (s, b) => { s = s.replace(/^-+|-+$/g, ''); if (s.length > 5 && s.length < 21) m.set(s, (m.get(s) || 0) + b); };
    l.forEach((r, i) => {
      const uz = LAB.test(r) ? 3 : i && LAB.test(l[i - 1]) ? 2 : 0;
      for (const t of r.replace(/[^A-Z0-9 -]+/g, ' ').split(/\s+/)) {
        const c = (t.match(/\d/g) || []).length; if (t.length < 6 || c < 3 || /^(19|20)\d\d(-|$)/.test(t) || /^\d+(KG|KW|HP|KS|MM|BAR|V|W)$/.test(t)) continue;
        const v = t.replace(/[OQ]/g, '0').replace(/I/g, '1'), pin = /^[A-HJ-NPR-Z0-9]{17}$/.test(v);
        if (pin && /^CAT/.test(v)) { dodaj(v.slice(-8), 9); dodaj(v, 6); } else if (pin) dodaj(v, 7); else if (/^(?=.*[A-Z])[A-Z0-9]{3}\d{5}$/.test(t)) dodaj(t, 5 + uz); else if (uz || (c > 4 && t.length > 6)) dodaj(t, 1 + uz);
      }
    });
    const s = [...m].filter(([x]) => !/^CAT[0O]{1,2}\d/.test(x) || x.length === 17).sort((a, b) => b[1] - a[1]); // nepotpun PIN i komad duže oznake ne trebaju
    return s.filter(([x], i) => !s.some(([y], j) => j < i && y !== x && y.startsWith(x))).slice(0, 4).map(x => x[0]);
  }
  /* Pločice su metalne, s odsjajem i utisnutim slovima, pa se čitaju triput: kako jesu i s izjednačenim osvjetljenjem, jednom kao razbacan, a jednom kao povezan tekst */
  function zaCitanje(sl) {
    const q = Math.min(2, 1800 / Math.max(sl.width, sl.height)), w = Math.round(sl.width * q), h = Math.round(sl.height * q), plat = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, a = plat(), x = a.getContext('2d', { willReadFrequently: true }); x.drawImage(sl, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h), n = w * h, g = new Float32Array(n), I = new Float64Array((w + 1) * (h + 1)), Q = new Float64Array((w + 1) * (h + 1)), R = Math.round(Math.max(w, h) / 40);
    for (let i = 0; i < n; i++) g[i] = d.data[i * 4] * 0.3 + d.data[i * 4 + 1] * 0.59 + d.data[i * 4 + 2] * 0.11;
    for (let Y = 0; Y < h; Y++) { let z = 0, k = 0; for (let X = 0; X < w; X++) { const v = g[Y * w + X], j = (Y + 1) * (w + 1) + X + 1; z += v; k += v * v; I[j] = I[j - w - 1] + z; Q[j] = Q[j - w - 1] + k; } }
    const isto = plat(), e = isto.getContext('2d'), p = e.createImageData(w, h);
    for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) { const x0 = Math.max(0, X - R), x1 = Math.min(w, X + R + 1), y0 = Math.max(0, Y - R) * (w + 1), y1 = Math.min(h, Y + R + 1) * (w + 1), b = (x1 - x0) * (y1 - y0) / (w + 1), u = T => T[y1 + x1] - T[y0 + x1] - T[y1 + x0] + T[y0 + x0], sr = u(I) / b, sd = Math.sqrt(Math.max(0, u(Q) / b - sr * sr)), v = Math.max(0, Math.min(255, 140 + 75 * (g[Y * w + X] - sr) / Math.max(12, sd))), o = (Y * w + X) * 4; p.data[o] = p.data[o + 1] = p.data[o + 2] = v; p.data[o + 3] = 255; }
    e.putImageData(p, 0, 0); return [[a, '11'], [isto, '11'], [isto, '6']];
  }
  const plocica = id => red = red.catch(() => {}).then(async () => {
    const sl = new Image(); sl.src = new URL(`racun/${id}.jpg`, document.baseURI).href; await sl.decode(); const w = await citac();
    try { let t = ''; for (const [c, nacin] of zaCitanje(sl)) { await w.setParameters({ tessedit_pageseg_mode: nacin }); t += (await w.recognize(c)).data.text + '\n\n'; } return serije(t); } finally { w.terminate(); }
  });
  /* Spisak za banku: jasan štampan tekst, uvećan i onakav kakav jeste; poređenjem dva čitanja se nađe sumnjiv broj */
  const spisak = id => red = red.catch(() => {}).then(async () => {
    const sl = new Image(); sl.src = new URL(`racun/${id}.jpg`, document.baseURI).href; await sl.decode(); const w = await citac(), q = Math.min(2, 3200 / Math.max(sl.width, sl.height)), r = [];
    try { await w.setParameters({ tessedit_pageseg_mode: '6' }); for (const z of [q, q * .6]) { const c = document.createElement('canvas'); c.width = Math.round(sl.width * z); c.height = Math.round(sl.height * z); c.getContext('2d').drawImage(sl, 0, 0, c.width, c.height); r.push(Spisak.procitaj((await w.recognize(c)).data.text)); } return Spisak.spoji(...r); } finally { w.terminate(); }
  });
  let red = Promise.resolve();
  const skripta = () => self.Tesseract ? Promise.resolve() : new Promise((ok, ne) => { const s = document.createElement('script'); s.src = 'ocr/tesseract.min.js'; s.onload = ok; s.onerror = () => { s.remove(); ne(new Error('nema čitača')); }; document.head.append(s); });
  const citac = async (jezik = ['bos']) => { await skripta(); const put = new URL('ocr', document.baseURI).href; return Tesseract.createWorker(jezik, 1, { workerPath: `${put}/worker.min.js`, corePath: put, langPath: put, workerBlobURL: false, cacheMethod: 'none', gzip: false }); };
  /* Prva strana i zadnje dvije: firma i broj su na početku, a zbir na kraju */
  const citaj = (slike, poznate, moja) => red = red.catch(() => {}).then(async () => {
    const w = await citac(['bos', 'srp']);
    try { let t = ''; for (const s of slike.filter((_, i) => !i || i >= slike.length - 2)) t += (await w.recognize(new URL(`racun/${s}.jpg`, document.baseURI).href)).data.text + '\n'; return procitaj(t, poznate, moja); } finally { w.terminate(); }
  });
  return { procitaj, citaj, serije, plocica, spisak };
})();
if (typeof module !== 'undefined') module.exports = Faktura;
