'use strict';
/* ---- Sljedeći korak: dugme na vrhu ekrana pogađa šta je sljedeće na redu, dodir dovede do toga, a kad se korak završi ekran sam pređe na idući.
   Korak: {id, t: tekst, sel: gdje je na ovom ekranu, otvori: dodir ga i otvara ako se već vidi, sam: po završetku ekran sam ide dalje, idi: kad je na drugom ekranu}.
   Redoslijed: šta fali na ovom ekranu, pa prvo iz „Zahtijeva pažnju“, pa ekran na koji se odavde najčešće ide (S.tok: {'dan>dnevnik|sihterica': koliko puta}). S.bezKoraka = isključeno. ---- */
const EKRAN_IME = { dan: 'Rade danas', dnevnik: 'Dnevnik', spisak: 'Radnici', mjesec: 'Mjesec', kes: 'Keš', troskovi: 'Troškovi', fakture: 'Žiralno', gorivo: 'Gorivo', vozila: 'Vozila', kvarovi: 'Kvarovi', todo: 'TO DO', info: 'Put M-20' };
function korakEkrana() {
  const k = mk(), m = mj(), dat = danK(k, cur.d), tek = k === mk(T.y, T.m);
  if (GRUPE.novac.includes(tab) && grupa === 'novac' && !vidi) return null;
  if (tab === 'dan') {
    if (dat > danasIso() || zakljucan(k) || (isT() && naOdmoru())) return null;
    const sp = spisak(), d = m.dani[cur.d] || {}, tu = sp.filter(r => r.id in d), fali = tu.filter(r => d[r.id] == null && r.fiksno == null);
    if (!sp.length) return { id: 'spisak', t: 'Upiši spisak radnika', idi: () => A.tab({ dataset: { v: 'spisak' } }) };
    if (!tu.length) return !isT() || neradni(cur.d) ? null : $('main [data-a=ekipa]') ? { id: 'ekipa', t: 'Označi ko je na poslu', sel: '[data-a=ekipa]' } : { id: 'tu', t: 'Označi ko je na poslu', sel: '.rd:not(.po,.ob) .who' };
    if (nudiSate() && fali.length) return fali.length === tu.length && tu.length > 1 ? { id: 'svima', t: `Upiši sate: ${radnika(fali.length)}`, sel: '[data-a=unossvima]', otvori: true, sam: true } : { id: `h${fali[0].id}`, t: `Upiši sate: ${esc(fali[0].ime)}`, sel: `[data-a=unos][data-id="${fali[0].id}"]`, otvori: true, sam: true };
    if (!isT()) return null;
    const min = minuta(), nije = vr => { const o = obrok(cur.d, k, vr); return o.ljudi && !(o.svjez && o.z.javljeno); };
    if (min < kadObav('dorucak') + 165 && nije('obroci')) return { id: 'dorucak', t: 'Javi broj doručaka', sel: '[data-a=obroci]', otvori: true, sam: true };
    if (min >= 840 && min < 1200 && nije('vecere')) return { id: 'vecera', t: 'Javi broj večera', sel: '[data-a=vecere]', otvori: true, sam: true };
    return min >= 600 && !(m.dnevnik || {})[T.d] ? { id: 'dnevnik', t: 'Upiši dnevnik za danas', idi: () => A.tab({ dataset: { v: 'dnevnik', g: 'sihterica' } }) } : null;
  }
  if (tab === 'dnevnik') {
    const t = m.dnevnik || {};
    if (tek && ljudiDan(T.d) && $('#danas')) return t[T.d] ? { id: 'gotovo', t: 'Završi današnji dnevnik', sel: '[data-a=gotovodanas]', sam: true } : { id: 'danas', t: 'Opiši današnje radove', sel: '#danas', otvori: true };
    if (k > mk(T.y, T.m)) return null;
    for (let d = tek ? T.d - 1 : dana(); d > 0; d--) if (ljudiDan(d) && !t[d] && !neradni(d)) return { id: `n${d}`, t: `Upiši dnevnik za ${d}.${cur.m + 1}.`, sel: `[data-f="n${d}"]`, otvori: true, sam: true };
  }
  if (tab === 'mjesec') { const e = $('main [data-a=vodi]'); if (e) { const v = e.dataset.v; return { id: `v${v}`, t: { sati: 'Nađi gdje fale sati', satnica: 'Upiši satnicu', banka: 'Upiši iznos za banku' }[v], idi: () => A.vodi({ dataset: { v } }) }; } if ($('main .pri[data-a=poruka]')) return { id: 'provjera', t: 'Provjeri sate s radnicima', sel: '[data-a=poruka]', otvori: true }; }
  if (tab === 'kes' && k === mk(T.y, T.m) && T.d >= 15 && $('main [data-a=placeno]')) return { id: 'placeno', t: 'Označi kad isplatiš plate', sel: '[data-a=placeno]' };
  if (tab === 'gorivo' && $('main [data-a=stiglo]')) return { id: 'stiglo', t: 'Odgovori za gorivo', sel: '[data-a=stiglo]', otvori: true };
  if (tab === 'todo') { const z = otvoreni()[0]; if (z) return { id: `z${z.id}`, t: `Na redu: ${esc(z.tekst)}`, sel: `[data-f="zz${z.id}"]`, sam: true }; }
  return null;
}
function navika() {
  const l = Object.entries(jeObjekat(S.tok) ? S.tok : {}).filter(([p, n]) => p.startsWith(`${tab}>`) && n > 0), uk = l.reduce((z, x) => z + x[1], 0), [p, n] = l.sort((a, b) => b[1] - a[1])[0] || ['', 0];
  const [v, g] = p.slice(tab.length + 1).split('|'); return n >= 4 && n * 2 > uk && EKRAN_IME[v] ? { id: `o${v}`, t: `Otvori: ${EKRAN_IME[v]}`, idi: () => A.tab({ dataset: { v, g } }) } : null;
}
function zapamtiTok(sa, na, g) {
  if (sa === na || !EKRAN_IME[sa] || !EKRAN_IME[na]) return; if (!jeObjekat(S.tok)) S.tok = {};
  const p = `${sa}>${na}|${g}`; S.tok[p] = (S.tok[p] || 0) + 1; // sačuva se uz prvu sljedeću izmjenu
  if (S.tok[p] > 30) for (const x in S.tok) if (x.startsWith(`${sa}>`) && !(S.tok[x] = Math.floor(S.tok[x] / 2))) delete S.tok[x]; // nova navika brzo nadjača staru
}
function sljedeci() {
  if (S.bezKoraka || tab === 'vise') return null;
  const s = tab === 'pocetna' ? null : korakEkrana(); if (s && (!s.sel || $(`main ${s.sel}`))) return s;
  const o = zaPaznju()[0]; if (o) return { id: o.k, t: o.naslov, idi: o.idi };
  return tab === 'pocetna' ? null : navika();
}
const korakHtml = (s, kl = '') => `<button class="krk ${kl}" data-a="korak" data-f="korak"><span class="g"><small>Sljedeće</small><b>${s.t}</b></span><i aria-hidden="true">${s.sel ? '↓' : '›'}</i></button>`;
const cijelaNaEkranu = e => { const r = e.getBoundingClientRect(); return r.top >= $('#top').getBoundingClientRect().bottom && r.bottom <= innerHeight - ($('#nav').offsetHeight || 0); };
let korakPrije = null, korakZ = 0;
function doKoraka(e) {
  e.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  e.classList.remove('nared'); void e.offsetWidth; e.classList.add('nared'); setTimeout(() => e.classList.remove('nared'), 1800);
}
function crtajKorak() {
  const m = $('#top'); let e = $('#korak'); if (!e) { e = document.createElement('div'); e.id = 'korak'; e.className = 'w'; m.append(e); }
  const s = sljedeci(), h = s && tab !== 'pocetna' ? korakHtml(s) : ''; if (e.innerHTML !== h) e.innerHTML = h;
  if (dlg.open) return; // dok se nešto upisuje, korak još traje
  const ekran = [tab, mk(), tab === 'dan' ? cur.d : ''].join(), p = korakPrije; korakPrije = s && { ekran, id: s.id, sam: s.sam };
  if (!p || !p.sam || !s || !s.sel || p.ekran !== ekran || p.id === s.id) return;
  clearTimeout(korakZ); korakZ = setTimeout(() => { const c = $(`main ${s.sel}`); if (c && !dlg.open && korakPrije && korakPrije.id === s.id && !/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName) && !cijelaNaEkranu(c)) doKoraka(c); }, 250);
}
dlg.addEventListener('close', () => setTimeout(() => { if (!dlg.open) crtajKorak(); }));
app.addEventListener('input', e => { if (e.target.id === 'danas') setTimeout(crtajKorak, 500); });
A.korak = () => {
  const s = sljedeci(); if (!s) return render(); if (!s.sel) return s.idi();
  const c = $(`main ${s.sel}`); if (!cijelaNaEkranu(c)) return doKoraka(c); // prvo pokaži gdje je
  if (s.otvori) { if (c.tagName === 'TEXTAREA') c.focus(); else c.click(); } else doKoraka(c);
};
A.koraci = b => { if (S.bezKoraka) delete S.bezKoraka; else S.bezKoraka = true; save(); b.setAttribute('aria-checked', !S.bezKoraka); crtajKorak(); };
if (!dlg.open) crtajKorak();
/* ---- Početni ekran bez skrolovanja: dugmad rastu kad ima praznog prostora, a umanjuju se kad ga nema, pa i kad su slova na telefonu uvećana. Uspravan je samo početni ekran. ---- */
let uspravan = null;
function uklopiPocetnu() {
  const poc = tab === 'pocetna', h = document.documentElement, b = document.body; h.classList.remove('stane');
  if (uspravan !== poc && N && N.portrait) { uspravan = poc; N.portrait(poc); }
  b.classList.remove('zbijeno', 'kratko'); if (!poc) { b.style.removeProperty('--k'); return; }
  const stane = (k, kl = []) => { b.style.setProperty('--k', k); b.classList.add(...kl); return b.scrollHeight <= innerHeight && [...document.querySelectorAll('.plo')].every(e => e.scrollHeight <= e.clientHeight + 1); };
  const trazi = (od, do_, kl) => { for (let k = od; k >= do_; k -= 4) if (stane(k / 100, kl)) return true; return false; };
  h.classList.toggle('stane', trazi(160, 100, []) || trazi(100, 72, ['kratko']) || trazi(68, 36, ['kratko']) || trazi(40, 0, ['kratko', 'zbijeno']));
  if (h.classList.contains('stane')) scrollTo(0, 0); // ako ni tako ne stane, skrolovanje ostaje, da ništa ne bude nedostupno
}
addEventListener('resize', uklopiPocetnu); if (document.fonts) document.fonts.ready.then(uklopiPocetnu); addEventListener('load', uklopiPocetnu);
uklopiPocetnu();
