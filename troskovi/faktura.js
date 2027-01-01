'use strict';
/* Čitanje računa za telefon iz PDF-a, na samom telefonu. Redovi: [{t:tekst, s:[{x, a:početak u t}]}], odozgo nadolje.
   Siguran rezultat se upisuje sam; sve ostalo samo popuni prozor za unos. */
const FAKTURA = (() => {
  const CIR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'dj', е: 'e', ж: 'z', з: 'z', и: 'i', ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'c', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'c', џ: 'dz', ш: 's' };
  const cist = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/đ/g, 'dj').replace(/[а-џ]/g, c => CIR[c] || c);
  const OPERATORI = [['m:tel', /\bm\s?:\s?tel\b|\bmtel\b|telekom\w* srpske/], ['BH Telecom', /bh ?telecom/], ['HT Eronet', /eronet|ht mostar/], ['Telemach', /telemach/], ['mts', /telekom\w* srbija|\bmts\b/], ['Yettel', /yettel/], ['A1', /\ba1 (srbija|hrvatska|slovenija)/], ['Lebara', /lebara/]];
  const BR = /(?<![\d.,/-])(\d{1,3}(?:[. ]\d{3})+,\d{2}|\d{1,3}(?:,\d{3})+\.\d{2}|\d+[.,]\d{2})(?![\d/%]|[.,-]\d|\s?%)/g;
  const fen = s => +s.replace(/\D/g, '');
  const ZA_UPLATU = /(?:ukup\w*|iznos\w*)?\s*za\s+(?:uplatu|placanje|platiti|naplatu)/g;
  const OVAJ_RACUN = /(?:ukup\w*\s+)?iznos\s+(?:ovog\s+)?(?:racuna|fakture)|ukup\w*\s+(?:racun|faktura|zaduzenje za)\b|zaduzenje\s+za\s+(?:tekuci|obracunski)/g;
  const UKUPNO = /\bukupno\b/g;

  function redovi(strane) { // dijelovi istog reda spojeni slijeva nadesno
    const sve = [];
    for (const l of strane) {
      const r = [];
      for (const d of [...l].filter(d => d.s.trim()).sort((a, b) => b.y - a.y)) { const z = r[r.length - 1]; if (z && Math.abs(z.y - d.y) < Math.max(3, d.h * .4)) z.d.push(d); else r.push({ y: d.y, d: [d] }); }
      for (const q of r) {
        let t = '', kraj = null; const s = [];
        for (const d of q.d.sort((a, b) => a.x - b.x)) { const c = cist(d.s); if (kraj !== null && d.x - kraj > d.h * .15) t += ' '; s.push({ x: d.x, a: t.length, w: d.w / (c.length || 1) }); t += c; kraj = d.x + d.w; }
        sve.push({ t, s });
      }
      sve.push({ t: '', s: [] }, { t: '', s: [] }, { t: '', s: [] }); // vrijednost se ne traži na sljedećoj strani
    }
    return sve;
  }
  const xNa = (r, i) => { const q = r.s.filter(s => s.a <= i).pop(); return q ? q.x + (i - q.a) * q.w : 0; };
  function uz(R, oznaka) { // iznosi uz oznaku: desno od nje, inače ispod nje
    const l = [];
    R.forEach((r, i) => {
      for (const m of r.t.matchAll(oznaka)) {
        if (/(rok|datum|dan|poziv na broj)\s*$/.test(r.t.slice(0, m.index))) continue;
        const a = m.index + m[0].length, d = [...r.t.slice(a).matchAll(BR)];
        if (d.length) { l.push({ i: fen(d[d.length - 1][1]), r: r.t }); continue; }
        const x1 = xNa(r, m.index), x2 = xNa(r, a);
        for (const n of R.slice(i + 1, i + 4)) {
          const k = [...n.t.matchAll(BR)].map(b => ({ i: fen(b[1]), r: n.t, o: Math.max(0, x1 - xNa(n, b.index + b[0].length), xNa(n, b.index) - x2) })).sort((p, q) => p.o - q.o)[0];
          if (k) { if (k.o < 40) l.push(k); break; }
        }
      }
    });
    return l.filter(q => q.i > 0);
  }
  function procitaj(R, valuta) {
    const t = R.map(r => r.t).join('\n'), op = OPERATORI.find(o => o[1].test(t));
    const A = uz(R, ZA_UPLATU), B = uz(R, OVAJ_RACUN), C = uz(R, UKUPNO), jed = l => [...new Set(l.map(q => q.i))], a = jed(A), b = jed(B), c = jed(C);
    let i = 0, siguran = false, dug = 0;
    if (a.length === 1 && b.length === 1 && b[0] < a[0]) { i = b[0]; dug = a[0]; } // za uplatu je i raniji dug, koji je već upisan
    else if (a.length === 1) { i = a[0]; siguran = !b.length || b.includes(i); }
    else if (!a.length && b.length === 1) { i = b[0]; siguran = true; }
    else if (a.length) i = Math.max(...a);
    else if (b.length) i = Math.max(...b);
    else if (c.length) i = Math.max(...c);
    const V = { KM: /\b(km|bam)\b/, '€': /€|\beur\b/, RSD: /\b(rsd|din)\b/ }, red = [...A, ...B, ...C].filter(q => q.i === i).map(q => q.r).join(' ');
    const tudja = !V[valuta].test(red) && Object.entries(V).some(([v, x]) => v !== valuta && x.test(red));
    const p = /(?:obracunsk\w+ period|racun za|za mjesec|za mesec|period)\D{0,25}(?:\d{1,2}\.\s?)?(0?[1-9]|1[0-2])[./]\s?(20\d\d)/.exec(t);
    return { i: tudja ? 0 : i, siguran: siguran && !tudja && !!op, op: op ? op[0] : '', dug: tudja ? 0 : dug, mjesec: p ? `${p[2]}-${p[1].padStart(2, '0')}` : '', tudja };
  }
  const otisak = t => { let a = 0x811c9dc5, b = 5381; for (let i = 0; i < t.length; i++) { a = Math.imul(a ^ t.charCodeAt(i), 16777619) >>> 0; b = (Math.imul(b, 33) + t.charCodeAt(i)) >>> 0; } return a.toString(36) + b.toString(36); };

  async function citaj(podaci, valuta) {
    await import('./pdf/pdf.worker.min.mjs'); // postavi pdfjsWorker, pa se čita bez posebne niti
    const P = await import('./pdf/pdf.min.mjs'), dok = await P.getDocument({ data: podaci, isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise, strane = [];
    try { for (let n = 1; n <= Math.min(dok.numPages, 12); n++) { const c = await (await dok.getPage(n)).getTextContent(); strane.push(c.items.filter(q => q.str).map(q => ({ s: q.str, x: q.transform[4], y: q.transform[5], w: q.width, h: q.height || 10 }))); } } finally { dok.destroy(); }
    const R = redovi(strane), t = R.map(r => r.t).join('\n');
    return { ...procitaj(R, valuta), prazan: t.trim().length < 40, id: otisak(t) };
  }
  return { citaj };
})();
