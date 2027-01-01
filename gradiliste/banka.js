'use strict';
/* ---- Spisak za banku sa papira: slike strana se pročitaju na telefonu, a uzimaju se samo radnici koji su na spisku tog mjeseca. Učitava se prije app.js.
   Na papiru je lijevo ime i prezime, a desno iznos; na kraju može biti zbir, po kojem se provjeri čitanje. S.bankaSl: {k: mjesec, slike: [id]} dok se spisak ne upiše; pročitano se ne čuva, jer su tu i drugi ljudi.
   Radnik može imati imeBanka: kako piše na papiru, kad je povezan rukom. ---- */
const Spisak = (() => {
  const SLOVA = /[a-zčćšžđ\u0400-\u04ff]{2,}/i, ZBIR = /^\W*(ukupno|svega|zbir|suma|total|укупно|свега|збир)/i;
  /* „1234,50“, „1.234,50“, „1234.50.“, „1 234,50“; bez zareza se ne pogađa, nego se traži provjera */
  function iznos(t) {
    const s = t.replace(/[oOоО]/g, '0').replace(/[lI|]/g, '1').replace(/[^\d.,]/g, '').replace(/^[.,]+|[.,]+$/g, ''), m = /^([\d.,]*\d)[.,](\d\d)$/.exec(s);
    if (m) return { n: +(m[1].replace(/[.,]/g, '') + '.' + m[2]) }; const c = s.replace(/[.,]/g, ''); return /^\d{2,9}$/.test(c) ? /^\d{1,3}(\.\d{3})+$|^\d{1,4}$/.test(s) ? { n: +c } : { n: +c / 100, sumnja: true } : null;
  }
  function procitaj(tekst) {
    const red = []; let zbir = null;
    for (const r of tekst.split('\n')) {
      const m = /^(.*?)((?:\d{1,3}[ ])?[\doOlI|][\doOlI|.,]{2,})\W*(?:KM|BAM)?\W*$/.exec(r.trim()); if (!m) continue; const x = iznos(m[2]), ime = m[1].replace(/^[\s\d.,)|_-]+/, '').replace(/[^\p{L}\s.'-]+/gu, ' ').replace(/[\s.-]+$/, '').replace(/\s+/g, ' ');
      if (!x || !/\d.*\d/.test(m[2])) continue; if (!SLOVA.test(ime) || ZBIR.test(ime)) { if (x.n > 0) zbir = x.n; } else red.push({ ime, ...x });
    }
    return { red, zbir };
  }
  /* Dva čitanja iste strane: gdje se razlikuju, drugi broj ostaje kao mogućnost */
  function spoji(a, b) {
    const k = s => s.toLowerCase().replace(/[^\p{L}]/gu, '').replace(/[ij]/g, 'i'); const po = new Map(); for (const r of b.red) po.set(k(r.ime), po.has(k(r.ime)) ? null : r);
    return { zbir: a.zbir ?? b.zbir, red: a.red.map(r => { const q = po.get(k(r.ime)); return q && q.n !== r.n ? r.sumnja && !q.sumnja ? { ...q, ime: r.ime } : { ...r, ili: q.n } : r; }) };
  }
  const c = n => Math.round(n * 100);
  /* Zbir se ne slaže: ispravka je tamo gdje je samo jedan red mogao biti pogrešno pročitan */
  function provjeri(red, zbir) {
    const uk = red.reduce((z, r) => z + c(r.n), 0); if (zbir == null) return { uk: uk / 100 }; const fali = c(zbir) - uk; if (!fali) return { uk: uk / 100, ok: true };
    const ili = red.filter(r => r.ili != null && c(r.ili) - c(r.n) === fali); if (ili.length === 1) return { uk: uk / 100, fali: fali / 100, red: ili[0], n: ili[0].ili };
    const SLICNE = ['17', '14', '38', '56', '68', '08', '06', '39', '49', '35', '27', '58', '89'], l = red.filter(r => { const a = String(c(r.n)), b = String(c(r.n) + fali); if (a.length !== b.length) return false; const d = [...a].map((x, i) => [x, b[i]]).filter(([x, y]) => x !== y); return d.length === 1 && SLICNE.includes(d[0].sort().join('')); });
    return { uk: uk / 100, fali: fali / 100, ...(l.length === 1 ? { red: l[0], n: (c(l[0].n) + fali) / 100 } : { moguci: l }) };
  }
  const gola = t => rijeci(t).join(' '), tacna = t => [...t.toLowerCase()].map(x => CIR[x] || x).join('').split(/[^\p{L}]+/u).filter(Boolean).sort().join(' ');
  function razlika(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(q[j - 1] + 1, p[j] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; }
  /* Koji red pripada kom radniku. Redoslijed imena i prezimena nije bitan; dvojica sa skoro istim imenom se razlikuju po tačnim slovima, a ako ni to nije dovoljno, bira korisnik */
  function povezi(ljudi, red) {
    const uzeto = new Set(), r = new Map(), krug = (f, slicno) => {
      const l = ljudi.filter(x => !r.has(x.id)).map(x => [x, red.filter((y, i) => !uzeto.has(i) && f(x, y))]);
      for (const [x, m] of l) { if (m.length !== 1 || l.filter(([, n]) => n.includes(m[0])).length !== 1) continue; r.set(x.id, { red: m[0], slicno }); }
      for (const v of r.values()) uzeto.add(red.indexOf(v.red));
    };
    krug((x, y) => x.imeBanka && tacna(x.imeBanka) === tacna(y.ime)); krug((x, y) => tacna(x.ime) === tacna(y.ime)); krug((x, y) => gola(x.ime) === gola(y.ime));
    krug((x, y) => { const a = gola(x.ime), b = gola(y.ime); return a.includes(' ') && razlika(a, b) <= (Math.min(a.length, b.length) > 12 ? 2 : 1); }, true); return r;
  }
  return { procitaj, spoji, provjeri, povezi };
})();

const bsProcitano = new Map(); let bsIzbor = {};
function formaSpisakBanke(k) {
  const d = S.bankaSl && S.bankaSl.k === k ? S.bankaSl : { k, slike: [] }, sl = d.slike, V = esc(S.valuta), ceka = sl.filter(x => !bsProcitano.has(x)), y = dlg.open && dlg.querySelector('.bsp') ? dlg.scrollTop : 0;
  const uzmi = t => N && N.photo ? `<div class="row"><button type="button"${sl.length ? '' : ' class="pri"'} data-a="bsuzmi" data-k="${k}" data-v="1">Uslikaj${t}</button><button type="button" data-a="bsuzmi" data-k="${k}">Iz galerije</button></div>` : '<p class="m">Slike se dodaju na telefonu.</p>';
  const vrh = `<div><h2>Spisak za banku</h2><p class="m">${velikoSlovo(MJ[k.slice(5) - 1].toLowerCase())} ${k.slice(0, 4)}. Uzimaju se samo radnici s tvog spiska.</p></div>`, strane = sl.length ? `<div class="sls">${sl.map((s, i) => `<button type="button" class="sl" data-a="bsbez" data-k="${k}" data-id="${s}" aria-label="Ukloni stranu ${i + 1}"><img src="racun/${s}.jpg" alt="Strana ${i + 1}"></button>`).join('')}</div>` : '';
  if (!sl.length) return otvori(`<div class="f bsp">${vrh}<p>Uslikaj spisak ili izaberi sliku. Ako ima više strana, dodaj ih jednu po jednu. Papir neka bude ravan i cijeli na slici.</p>${uzmi('')}<button class="dno" data-a="zatvori">Zatvori</button></div>`);
  if (ceka.length) { otvori(`<div class="f bsp">${vrh}${strane}<p role="status">Čitam spisak, sačekaj malo…</p><button class="dno" data-a="zatvori">Zatvori</button></div>`); return citajSpisak(ceka[0], k); }
  const str = sl.map(s => bsProcitano.get(s)), red = str.flatMap(x => x.red), zb = str.map(x => x.zbir).filter(x => x != null).pop() ?? null, pr = Spisak.provjeri(red, zb), ljudi = spisak(k).map(r => ({ ...r, imeBanka: radnik(r.id).imeBanka })), po = Spisak.povezi(ljudi, red), b = mj(k).banka || {};
  for (const [id, i] of Object.entries(bsIzbor)) { const x = red[i]; if (x && ljudi.some(r => r.id === id)) { for (const [o, v] of po) if (v.red === x) po.delete(o); po.set(id, { red: x, rukom: true }); } }
  const sl2 = ljudi.map(r => { const v = po.get(r.id), isp = v && pr.red === v.red; return { r, v, staro: b[r.id], novo: v ? isp ? pr.n : v.red.n : null, isp, sumnja: v && !isp && (v.red.sumnja || (v.red.ili != null && !pr.ok)) }; }), slob = red.map((x, i) => [x, i]).filter(([x]) => ![...po.values()].some(v => v.red === x));
  const nadj = sl2.filter(x => x.v), mijenja = nadj.filter(x => x.staro !== x.novo || x.sumnja || x.v.slicno), isto = nadj.length - mijenja.length, nema = sl2.filter(x => !x.v);
  const stavka = x => `<div class="li bsr"><label><b>${esc(x.r.ime)}</b><small>${[x.v.slicno || x.v.rukom ? `<span${x.v.slicno ? ' class="bad"' : ''}>na papiru: ${esc(x.v.red.ime)}${x.v.slicno ? ', provjeri da li je to on' : ''}</span>` : '', x.staro == null ? 'nije bilo upisano' : x.staro === x.novo ? 'isto kao sada' : `sada je upisano ${money(x.staro)} ${V}`, x.isp ? `<span class="bad">pročitano ${money(x.v.red.n)}, a po zbiru treba ${money(x.novo)}</span>` : x.sumnja ? `<span class="bad">provjeri broj na papiru${x.v.red.ili != null ? `, može biti i ${money(x.v.red.ili)}` : ''}</span>` : ''].filter(Boolean).join('<br>')}</small><input inputmode="decimal" autocomplete="off" name="b_${x.r.id}" value="${fmt(x.novo)}" aria-label="Na banku: ${esc(x.r.ime)}"></label></div>`;
  otvori(`<form class="bsp" novalidate>${vrh}${strane}${!red.length ? '<p class="bad">Na slici nije nađen nijedan red s imenom i iznosom. Uslikaj ponovo, izbliza i bez sjene.</p>' : `<p class="num">${pr.ok ? `Pročitano je ${red.length} redova i zbir se slaže s papirom: <b>${money(pr.uk)} ${V}</b>.` : zb == null ? `Pročitano je ${red.length} redova. Zbir nije nađen, pa provjeri brojeve ili dodaj stranu na kojoj je zbir.` : `<span class="bad">Zbir se ne slaže: na papiru je ${money(zb)}, a pročitano ${money(pr.uk)} ${V}.</span> ${pr.red ? `Vjerovatno je greška kod: <b>${esc(pr.red.ime)}</b>, treba ${money(pr.n)} umjesto ${money(pr.red.n)}.` : pr.moguci && pr.moguci.length && pr.moguci.length < 6 ? `Greška je vjerovatno kod jednog od ovih: <b>${pr.moguci.map(x => esc(x.ime)).join(', ')}</b>. Uporedi ih s papirom.` : 'Provjeri da li su dodane sve strane i uporedi brojeve s papirom.'}`}</p>
    ${mijenja.length ? `<h3>Upisuje se (${mijenja.length})</h3><div>${mijenja.map(stavka).join('')}</div>` : ''}${isto ? `<p class="num">Već je isto upisano: ${radnika(isto)}.</p>` : ''}
    ${nema.length ? `<h3>Nisu nađeni na papiru (${nema.length})</h3><p class="m">Ako na papiru piše drugačije ime, izaberi ga. Inače ostaje kako je.</p><div>${nema.map(x => `<div class="li bsr"><label><b>${esc(x.r.ime)}</b>${x.staro ? `<small>sada je upisano ${money(x.staro)} ${V}</small>` : ''}<select data-bs="${x.r.id}">${opcija('', '', 'Nije na papiru')}${slob.map(([y, i]) => opcija('', String(i), `${y.ime}, ${money(y.n)}`)).join('')}</select></label></div>`).join('')}</div>` : ''}${slob.length ? `<p class="m num">Na papiru je još ${rijec(slob.length, 'osoba koja nije', 'osobe koje nisu', 'osoba koje nisu')} na tvom spisku. Ne upisuju se.</p>` : ''}`}
    <h3>Ima još strana?</h3>${uzmi(' još jednu')}<p class="bad" role="alert"></p><button type="button" data-a="bsodbaci">Odbaci slike</button>${mijenja.length ? '<button type="button" data-a="zatvori">Zatvori</button><button class="pri dno">Upiši iznose</button>' : '<button type="button" class="dno" data-a="zatvori">Zatvori</button>'}</form>`, f => {
    const l = []; for (const x of mijenja) { const e = f['b_' + x.r.id], t = e.value.trim(), n = /^0+([.,]0+)?$/.test(t) ? 0 : broj(t); if (n == null) { e.focus(); return greska(`Upiši iznos za ${x.r.ime} kao broj.`); } l.push([x, n]); }
    zatvori(); saVracanjem(`Iznos za banku je upisan: ${radnika(l.length)}.`, () => { for (const [x, n] of l) { upisiBanku(x.r.id, n, k); if (x.v.rukom || x.v.slicno) radnik(x.r.id).imeBanka = x.v.red.ime; } delete S.bankaSl; }); bsIzbor = {}; bsProcitano.clear(); zvuk('da');
  });
  dlg.scrollTop = y; dlg.querySelectorAll('[data-bs]').forEach(s => { s.onchange = () => { if (s.value) bsIzbor[s.dataset.bs] = +s.value; else delete bsIzbor[s.dataset.bs]; formaSpisakBanke(k); }; });
}
let bsCita = '';
async function citajSpisak(id, k) {
  if (bsCita) return; bsCita = id; let r; try { r = await Faktura.spisak(id); } catch (e) { r = { red: [], zbir: null }; }
  bsCita = ''; bsProcitano.set(id, r); if (dlg.open && dlg.querySelector('.bsp') && S.bankaSl && S.bankaSl.k === k) formaSpisakBanke(k);
}
function stiglaStranaBanke(z, id) { const d = S.bankaSl && S.bankaSl.k === z.k ? S.bankaSl : S.bankaSl = { k: z.k, slike: [] }; d.slike.push(id); save(); if (!dlg.open || dlg.querySelector('.bsp')) { if (vidi) formaSpisakBanke(z.k); else otkljucaj(() => formaSpisakBanke(z.k)); } }
function urediBanku(x) { const b = x.bankaSl; if (b && !(jeObjekat(b) && /^\d{4}-\d\d$/.test(b.k) && Array.isArray(b.slike) && b.slike.every(s => typeof s === 'string' && /^\w+$/.test(s)))) delete x.bankaSl; for (const r of x.radnici) if ('imeBanka' in r && typeof r.imeBanka !== 'string') delete r.imeBanka; }
const BANKA_A = {
  bankaspisak() { formaSpisakBanke(S.bankaSl && !zamrznut(S.bankaSl.k) && S.bankaSl.k === mk() ? S.bankaSl.k : mk()); }, bsuzmi(b) { uzmiSliku({ sta: 'bs', k: b.dataset.k }, !!b.dataset.v); },
  bsbez(b) { const { k, id } = b.dataset; izmjena(() => { S.bankaSl.slike = S.bankaSl.slike.filter(x => x !== id); }); bsIzbor = {}; formaSpisakBanke(k); }, bsodbaci() { izmjena(() => { delete S.bankaSl; }); bsIzbor = {}; bsProcitano.clear(); zatvori(); }
};
