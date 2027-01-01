'use strict';
/* Radni sati mašina i kilometri auta, servis, potrošnja goriva i rezervni dijelovi. Učitava se prije app.js, a sve se zove tek kad je app.js spreman.
   S.stanja: [{id, vozilo, dan:'2027-01-05', stanje: koliko piše na satu mašine (h) ili auta (km), tel: telefon čovjeka koji sipa, ako je otuda, ime: naziv s tog telefona dok se ne zna koje je to vozilo,
     rucno:true (ispravljeno ovdje, pa ga drugi telefon više ne mijenja), obrisano:true (obrisano ovdje, a stiglo s drugog telefona)}]
   S.stanjaKad: 'mjesec' (zadnji dan u mjesecu i do 5. narednog) ili '7' (svakih 7 dana).
   vozilo ima i: servisNa (svakih koliko h ili km), servisi:[{dan, stanje, opis}], bezStanja:true (ne traže se sati), pitano: kad je zadnji put poslana poruka radniku, serija (serijski broj), plocica (slika pločice), slike: [{id, dan}] najviše dvije, kako mašina izgleda,
     dijelovi:[{id, naziv, broj, slika}]. */
const jeAuto = v => v.vrsta === 'auto', jedV = v => jeAuto(v) ? 'km' : 'h', uJed = (v, n) => `${kolicina(r2(n))}\u00a0${jedV(v)}`, staV = v => jeAuto(v) ? 'Kilometri' : 'Radni sati';
const danaIzmedju = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5), pomakni = (d, n) => new Date(+new Date(d) + n * 864e5).toISOString().slice(0, 10);
const stanjaV = id => (S.stanja || []).filter(s => s.vozilo === id && !s.obrisano).sort((a, b) => a.dan < b.dan ? -1 : a.dan > b.dan ? 1 : a.stanje - b.stanje), zadnjeStanje = id => stanjaV(id).pop() || null;
const koRadi = id => S.radnici.filter(r => !r.arhiva && r.vozilo === id).sort(poImenu);

/* Što u podacima nije ispravno, izbaci se, a ostalo ostaje (zove ga ucitaj() u app.js) */
function urediEvidenciju(x) {
  const T = (o, ...p) => p.every(k => o[k] == null || typeof o[k] === 'string'), br = n => Number.isFinite(n) && n >= 0, id = s => typeof s === 'string' && /^\w+$/.test(s), sl = s => s == null || s === '' || id(s);
  const cist = (k, ok) => { if (k in x) x[k] = Array.isArray(x[k]) ? x[k].filter(o => jeObjekat(o) && id(o.id) && ok(o)) : []; };
  cist('stanja', o => typeof o.vozilo === 'string' && ISO.test(o.dan) && br(o.stanje) && T(o, 'tel', 'ime')); cist('poslovi', o => typeof o.ime === 'string' && o.ime.trim());
  cist('kolicine', o => ISO.test(o.dan) && typeof o.opis === 'string' && br(o.kol) && typeof o.jm === 'string'); cist('prijem', o => ISO.test(o.dan) && typeof o.sta === 'string' && br(o.kol) && typeof o.jm === 'string' && T(o, 'firma', 'broj') && sl(o.slika));
  urediBeton(x); urediCisternu(x); urediBanku(x); urediKoverte(x); if (x.stanjaKad !== '7') delete x.stanjaKad; if (x.slikaZa && !(jeObjekat(x.slikaZa) && id(x.slikaZa.id))) delete x.slikaZa;
  for (const v of x.vozila) {
    if ('servisi' in v) v.servisi = Array.isArray(v.servisi) ? v.servisi.filter(s => jeObjekat(s) && ISO.test(s.dan) && br(s.stanje)) : [];
    if ('dijelovi' in v) v.dijelovi = Array.isArray(v.dijelovi) ? v.dijelovi.filter(o => jeObjekat(o) && id(o.id) && typeof o.naziv === 'string' && T(o, 'broj') && sl(o.slika)) : [];
    if (!(v.servisNa > 0 && Number.isFinite(v.servisNa))) delete v.servisNa; if (typeof v.serija !== 'string') delete v.serija; if (!(typeof v.plocica === 'string' && /^\w+$/.test(v.plocica))) delete v.plocica;
    if ('slike' in v) { v.slike = (Array.isArray(v.slike) ? v.slike : []).filter(x => jeObjekat(x) && typeof x.id === 'string' && /^\w+$/.test(x.id) && praviDan(x.dan)).slice(0, 2).map(({ id, dan }) => ({ id, dan })); if (!v.slike.length) delete v.slike; }
  }
  for (const m of Object.values(x.mjeseci)) {
    for (const [k, ok] of [['dnevnikSlike', l => Array.isArray(l) && l.every(id)], ['vrijeme', o => jeObjekat(o) && typeof o.t === 'string'], ['posao', o => jeObjekat(o) && Object.values(o).every(id)]])
      if (k in m) { if (!jeObjekat(m[k])) delete m[k]; else for (const d in m[k]) if (!ok(m[k][d])) delete m[k][d]; }
  }
}

/* ---- Računanje ---- */
/* Stanje na kraju dana; između dva upisa se dijeli po danima */
function stanjeNa(l, dan) {
  let a = null, b = null; for (const s of l) if (s.dan <= dan) a = s; else { b = s; break; }
  if (!a) return l[0].stanje; if (!b || a.dan === dan) return a.stanje;
  return a.stanje + (b.stanje - a.stanje) * danaIzmedju(a.dan, dan) / danaIzmedju(a.dan, b.dan);
}
/* Koliko je mašina radila u mjesecu, ili null dok nema dva upisa */
function radiloU(id, k) {
  const l = stanjaV(id); if (l.length < 2) return null;
  const n = stanjeNa(l, `${k}-${p2(dana(+k.slice(0, 4), k.slice(5) - 1))}`) - stanjeNa(l, pomakni(`${k}-01`, -1)); return n > 0 ? Math.round(n) : null;
}
const gorivoV = id => Object.entries(S.mjeseci).flatMap(([k, m]) => (m.gorivo || []).filter(g => g.vozilo === id).map(g => ({ dan: `${k}-${p2(g.dan)}`, l: g.litara })));
/* Gorivo nasuto između dva upisa stanja, podijeljeno s pređenim. Prekratki razmaci i oni bez goriva spajaju se s narednim. vise: zadnji razmak je više od 30 % iznad ranijih. */
function potrosnja(v) {
  const l = stanjaV(v.id), g = gorivoV(v.id), min = jeAuto(v) ? 150 : 8, o = [], po = (x) => r2(x.reduce((s, y) => s + y.l, 0) / x.reduce((s, y) => s + y.n, 0) * (jeAuto(v) ? 100 : 1)); let a = l[0];
  for (const s of l.slice(1)) { const n = s.stanje - a.stanje, lit = g.filter(x => x.dan > a.dan && x.dan <= s.dan).reduce((z, x) => z + x.l, 0); if (n < min || !lit) continue; o.push({ od: a.dan, do: s.dan, n, l: lit }); a = s; }
  if (!o.length) return null; const z = o[o.length - 1], prije = o.slice(0, -1);
  return { uk: po(o), zadnja: po([z]), prije: prije.length ? po(prije) : null, do: z.do, vise: prije.length > 1 && po([z]) > po(prije) * 1.3 };
}
const jedP = v => jeAuto(v) ? 'l na 100 km' : 'l na sat', uP = (v, n) => `${fmt(n)}\u00a0${jedP(v)}`;
/* Do servisa: isto pravilo ima servisi() u Podsjetnik.java. Javlja se na 25 h odnosno 1000 km prije, i još jednom kad prođe. */
function servis(v) {
  const l = v.servisi || []; if (!v.servisNa || !l.length) return null;
  const z = [...l].sort((a, b) => a.stanje - b.stanje).pop(), s = zadnjeStanje(v.id), ost = r2(z.stanje + v.servisNa - Math.max(z.stanje, s ? s.stanje : 0));
  return { z, ost, hitno: ost <= (jeAuto(v) ? 1000 : 25), k: `servis:${v.id}:${z.stanje}:${ost < 0 ? 'x' : 'u'}`, tekst: ost < 0 ? `servis kasni ${uJed(v, -ost)}` : ost ? `servis za ${uJed(v, ost)}` : 'servis je sada' };
}
/* Za koje vozilo danas treba upisati stanje; isto pravilo ima stanja() u Podsjetnik.java */
const pratiSe = v => !v.bezStanja && (koRadi(v.id).length > 0 || stanjaV(v.id).length > 0);
function trebaStanje() {
  const t = danas(), dat = danasIso(), l = vozila().filter(pratiSe);
  if (S.stanjaKad === '7') return l.filter(v => { const z = zadnjeStanje(v.id); return !z || danaIzmedju(z.dan, dat) >= 7; });
  const od = t.d === dana(t.y, t.m) ? dat : t.d <= 5 ? pomakni(iso(t.y, t.m, 1), -1) : ''; return od ? l.filter(v => { const z = zadnjeStanje(v.id); return !z || z.dan < od; }) : [];
}
function obavMasina(nova, min, dat) {
  if (min < 540) return; const l = trebaStanje(), ime = v => znakV(v.naziv);
  if (l.length) nova(`stanja:${dat}`, `Upiši radne sate i kilometre: ${l.length}`, `${l.slice(0, 4).map(ime).join('<br>')}${l.length > 4 ? `<br>i još ${l.length - 4}` : ''}<br>Poruka za radnika je već napisana.`, () => self.otvoriStanja());
  for (const v of vozila()) {
    const s = servis(v), p = potrosnja(v); if (s && s.hitno) nova(s.k, `Servis: ${ime(v)}`, `${velikoSlovo(s.tekst)}. Dodirni i upiši kad se uradi.`, () => self.otvoriMasinu(v.id));
    if (p && p.vise) nova(`trosi:${v.id}:${p.do}`, `Troši više nego inače: ${ime(v)}`, `Zadnje: ${uP(v, p.zadnja)}, a ranije ${uP(v, p.prije)}. Može biti kvar, greška u upisu ili teži posao.`, () => self.otvoriMasinu(v.id));
  }
}
/* Stanje koje stigne uz gorivo s drugog telefona */
const ispravnoStanje = s => !!s && typeof s.id === 'string' && ID.test(s.id) && praviDan(s.dan) && s.dan <= pomakni(danasIso(), 1) && typeof s.ko === 'string' && typeof s.ime === 'string' && Number.isFinite(s.stanje) && s.stanje >= 0 && s.stanje < 1e7;
function primiStanja(d) {
  const p = sipacW(); let n = 0; S.stanja = S.stanja || []; const cije = s => { const x = koJeSipao({ ko: s.ko, v: 1, ime: s.ime }); return x[0] === 'v' ? x.slice(2) : ''; };
  for (const s of S.stanja) if (!s.vozilo && s.ime) { const v = cije({ ko: s.ko || '', ime: s.ime }); if (v) { s.vozilo = v; delete s.ime; delete s.ko; n++; } }
  if (!d || !Array.isArray(d.stanja)) return n; if (!jeObjekat(p.stanjaT)) p.stanjaT = {}; if (p.stanjaT[d.uredjaj] > d.vrijeme) return n; p.stanjaT[d.uredjaj] = d.vrijeme;
  /* Uvijek stiže sve od dana „od“, pa je ono čega više nema obrisano na tom telefonu */
  const tu = new Set(d.stanja.map(s => s && s.id)), prije = S.stanja.length; S.stanja = S.stanja.filter(s => s.tel !== d.uredjaj || s.rucno || s.obrisano || s.dan < d.od || tu.has(s.id)); n += prije - S.stanja.length;
  for (const s of d.stanja.filter(ispravnoStanje)) {
    const ima = S.stanja.find(x => x.id === s.id); if (ima && (ima.rucno || ima.obrisano)) continue;
    const v = cije(s), x = { id: s.id, vozilo: v, dan: s.dan, stanje: r2(s.stanje), tel: d.uredjaj, ...(v ? {} : { ime: s.ime, ko: s.ko }) }; if (ima && ima.dan === x.dan && ima.stanje === x.stanje && ima.vozilo === x.vozilo) continue;
    S.stanja = S.stanja.filter(y => y !== ima).concat(x); n++;
  }
  return n;
}

/* ---- Kartica Vozila ---- */
function opisStanja(v) { const z = zadnjeStanje(v.id), s = servis(v), p = potrosnja(v); return [z && uJed(v, z.stanje), s && `<span class="${s.hitno ? 'bad' : ''}">${s.tekst}</span>`, p && `troši ${uP(v, p.uk)}`].filter(Boolean).join(', '); }
const dugmeMasina = v => `<button data-a="masina" data-id="${v.id}" data-f="m${v.id}" aria-label="${staV(v)}, servis i dijelovi: ${esc(v.naziv)}">${jeAuto(v) ? 'Km' : 'Sati'}, servis, dijelovi</button>`;
/* ---- Dvije slike mašine ili vozila, da se vidi u kakvom je stanju ---- */
const slikeV = v => v.slike || [];
const redSlika = v => slikeV(v).length ? `<button class="slv num" data-a="slikev" data-id="${v.id}" data-f="sv${v.id}" aria-label="Slike: ${esc(v.naziv)}">${slikeV(v).map(x => `<span><img src="racun/${x.id}.jpg" alt="" loading="lazy"><small>${dmy(x.dan)}</small></span>`).join('')}</button>` : '';
const dugmeSlika = v => slikeV(v).length ? '' : `<button data-a="slikev" data-id="${v.id}" data-f="sv${v.id}" aria-label="Dodaj slike: ${esc(v.naziv)}">Dodaj slike</button>`;
function formaSlike(id) {
  const v = vozilo(id), y = dlg.open && dlg.querySelector('[data-slikev]') ? dlg.scrollTop : 0, l = slikeV(v), D = i => `data-id="${id}" data-i="${i}"`;
  const uzmi = (i, t) => N && N.photo ? `<div class="row"><button${t ? '' : ' class="pri"'} data-a="slikavuzmi" ${D(i)} data-v="1">${t || 'Uslikaj'}</button><button data-a="slikavuzmi" ${D(i)}>Iz galerije</button></div>` : '';
  otvori(`<div class="f" data-slikev="${id}"><div><h2>${znakV(v.naziv)}</h2><p class="m">${l.length ? 'Slike pokazuju stanje na dan koji piše ispod njih.' : 'Dodaj dvije slike, na primjer s prednje i zadnje strane, da se vidi u kakvom je stanju.'}</p></div>
    ${l.map((x, i) => `<div class="sec"><img class="rac" src="racun/${x.id}.jpg" alt="Slika ${i + 1}: ${esc(v.naziv)}"><p class="num">Slika ${i + 1}, ${dmy(x.dan)}</p>${uzmi(i, 'Uslikaj ponovo')}<div class="row">${N && N.share ? `<button data-a="dnpodijeli" data-id="${x.id}">Pošalji sliku</button>` : ''}<button data-a="slikavbrisi" ${D(i)}>Obriši sliku</button></div></div>`).join('')}
    ${l.length < 2 ? `<div class="sec"><h3>Slika ${l.length + 1}</h3>${uzmi(l.length) || '<p class="m">Slike se dodaju na telefonu.</p>'}</div>` : ''}<button class="dno" data-a="zatvori">Zatvori</button></div>`); dlg.scrollTop = y;
}
function stiglaSlikaV(z, id) {
  const v = S.vozila.find(x => x.id === z.vozilo); if (v) { const l = v.slike = slikeV(v); l[Math.min(z.i, l.length, 1)] = { id, dan: danasIso() }; } save(); render();
  if (v && (!dlg.open || dlg.querySelector(`[data-slikev="${v.id}"]`))) formaSlike(v.id);
}
function dioStanja() {
  if (!vozila().length) return ''; const n = trebaStanje().length, nz = (S.stanja || []).filter(s => !s.vozilo && !s.obrisano).map(s => s.ime);
  return `<div class="sec">${objasni('st', '<h2>Radni sati i kilometri</h2>', 'Važi za ono na čemu neko radi. Ti ih upisuješ, a radniku možeš poslati gotovu poruku da ti javi stanje.')}${n ? `<p class="bad">Treba upisati za: ${n}.</p>` : ''}<button${n ? ' class="pri"' : ''} data-a="stanja">Upiši sate i kilometre</button>
    <fieldset class="tip"><legend>Podsjeti me</legend>${[['mjesec', 'Na kraju i početku mjeseca'], ['7', 'Svakih 7 dana']].map(([v, t]) => `<label><input type="radio" name="stkad" value="${v}"${(S.stanjaKad || 'mjesec') === v ? ' checked' : ''}>${t}</label>`).join('')}</fieldset>
    ${nz.length ? `<p class="bad">S drugog telefona su stigli sati za: ${esc([...new Set(nz)].join(', '))}. Dodaj mašinu pod tim nazivom.</p>` : ''}</div>`;
}

/* ---- Prozori ---- */
const porukaStanja = (r, v) => `Zdravo${r ? `, ${r.ime}` : ''}! Molim te, javi mi koliko ${jeAuto(v) ? 'kilometara' : 'radnih sati'} sada pokazuje ${v.naziv}${v.tablica ? `, ${v.tablica}` : ''}. Hvala!`;
const dugmadPitaj = v => !N || !N.viberTo ? '' : (koRadi(v.id).length ? koRadi(v.id) : [null]).map(r => `<div class="pitaj"><p class="m num">${r ? `${esc(r.ime)}${r.tel ? `, ${esc(r.tel)}` : ', nema broja'}` : 'Niko nije dodijeljen'}</p><div class="row">${[['viber', VB, 'Viber', 'vb'], ['whatsapp', WA, 'WhatsApp', 'vb wa']].map(([k, z, t, c]) => `<button type="button" class="${c}" data-a="pitajstanje" data-id="${v.id}" data-r="${r ? r.id : ''}" data-v="${k}" aria-label="${t}: ${esc(r ? r.ime : v.naziv)}">${z}${t}</button>`).join('')}</div></div>`).join('') + (v.pitano ? `<p class="m num">Zadnja poruka: ${dmy(v.pitano)}</p>` : '');
/* Vraća tekst ako je upis sumnjiv, pa se traži još jedan dodir */
function sumnjivo(v, stanje, dan, bez) {
  const l = stanjaV(v.id).filter(s => s.id !== bez), p = l.filter(s => s.dan <= dan).pop(), n = l.find(s => s.dan > dan), naj = jeAuto(v) ? 1500 : 24;
  if (p && stanje < p.stanje) return `${v.naziv}: ${dmy(p.dan)} je već bilo ${uJed(v, p.stanje)}, a ovo je manje.`; if (n && stanje > n.stanje) return `${v.naziv}: ${dmy(n.dan)} je bilo ${uJed(v, n.stanje)}, a ovo je više.`;
  if (p && stanje - p.stanje > naj * (danaIzmedju(p.dan, dan) + 1)) return `${v.naziv}: od ${dmy(p.dan)} je to ${uJed(v, stanje - p.stanje)} više, što nije moguće.`; return '';
}
const brojStanja = s => { const n = broj(s.replace(/\.(?=\d{3}(\D|$))/g, '')); return n != null && n < 1e7 ? n : null; };
function formaStanja(samo) {
  const l = samo ? [vozilo(samo)] : trebaStanje(), sva = l.length ? l : vozila(); if (!sva.length) return formaVozilo();
  otvori(`<form novalidate class="stf"><div><h2>${samo ? staV(l[0]) : 'Radni sati i kilometri'}</h2><p class="m">Upiši koliko piše na satu. Što ne znaš, ostavi prazno.</p></div><label>Dan<input name="dan" type="date" value="${danasIso()}" max="${danasIso()}"></label>
    ${sva.map(v => { const z = zadnjeStanje(v.id); return `<div class="sec"><label><span>${znakV(v.naziv)}</span><input name="s_${v.id}" inputmode="decimal" autocomplete="off" maxlength="12" placeholder="${jeAuto(v) ? 'kilometri' : 'radni sati'}" aria-label="${staV(v)}: ${esc(v.naziv)}"></label><p class="m num">${z ? `Zadnje: ${uJed(v, z.stanje)}, ${dmy(z.dan)}` : 'Još nije upisano.'}</p>${dugmadPitaj(v)}</div>`; }).join('')}
    <p class="bad" role="alert"></p><div class="row dno"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const dan = f.dan.value; if (!ISO.test(dan) || dan > danasIso()) { f.dan.focus(); return greska('Izaberi dan, najkasnije današnji.'); } const novi = []; let sum = '';
    for (const v of sva) { const e = f['s_' + v.id], t = e.value.trim(); if (!t) continue; const n = brojStanja(t); if (n == null) { e.focus(); return greska(`${v.naziv}: upiši broj, na primjer 4250.`); } sum = sum || sumnjivo(v, n, dan); novi.push({ id: noviId() + novi.length, vozilo: v.id, dan, stanje: n }); }
    if (!novi.length) return greska('Upiši bar jedno stanje.'); const k = JSON.stringify(novi.map(x => [x.vozilo, x.dan, x.stanje])); if (sum && f.dataset.da !== k) { f.dataset.da = k; return greska(`${sum} Ako je ipak tačno, dodirni Sačuvaj još jednom.`); }
    zatvori(); saVracanjem(`Upisano: ${rijec(novi.length, 'stanje', 'stanja', 'stanja')}.`, () => { S.stanja = (S.stanja || []).filter(s => s.tel || !novi.some(n => n.vozilo === s.vozilo && n.dan === s.dan)).concat(novi); }); if (samo) formaMasina(samo);
  });
}
function formaJednoStanje(id) {
  const s = S.stanja.find(x => x.id === id), v = vozilo(s.vozilo);
  otvori(`<form novalidate><h2>${znakV(v.naziv)}</h2>${s.tel ? '<p class="m">Stiglo s drugog telefona.</p>' : ''}<label>${staV(v)}<input name="n" inputmode="decimal" autocomplete="off" maxlength="12" value="${fmt(s.stanje)}"></label><label>Dan<input name="dan" type="date" value="${s.dan}" max="${danasIso()}"></label><p class="bad" role="alert"></p>
    <button class="pri">Sačuvaj</button><div class="row"><button value="x">Obriši</button><button type="button" data-a="masina" data-id="${v.id}">Nazad</button></div></form>`, (f, b) => {
    if (b === 'x') { saVracanjem('Upis je obrisan.', () => { if (s.tel) { const y = S.stanja.find(x => x.id === id); y.obrisano = true; } else S.stanja = S.stanja.filter(x => x.id !== id); }); return formaMasina(v.id); }
    const n = brojStanja(f.n.value), dan = f.dan.value; if (n == null) { f.n.focus(); return greska('Upiši broj, na primjer 4250.'); } if (!ISO.test(dan) || dan > danasIso()) { f.dan.focus(); return greska('Izaberi dan, najkasnije današnji.'); }
    const t = sumnjivo(v, n, dan, id); if (t && f.dataset.da !== n + dan) { f.dataset.da = n + dan; return greska(`${t} Ako je ipak tačno, dodirni Sačuvaj još jednom.`); }
    izmjena(() => Object.assign(S.stanja.find(x => x.id === id), { stanje: n, dan }, s.tel ? { rucno: true } : {})); formaMasina(v.id);
  });
}
const jeCat = v => { const m = markaV(v.naziv); return !!m && m.id === 'cat'; };
function formaMasina(id) {
  const v = vozilo(id), l = stanjaV(id).reverse(), s = servis(v), p = potrosnja(v), k = mk(T.y, T.m), r = radiloU(id, k), pr = radiloU(id, prosliMj(T)), M = x => MJ[x.slice(5) - 1], dj = v.dijelovi || [], sv = [...(v.servisi || [])].sort((a, b) => a.dan < b.dan ? 1 : -1);
  const red = (n, t) => `<dt>${n}</dt><dd>${t}</dd>`;
  otvori(`<div class="f mas"><div><h2>${znakV(v.naziv)}</h2>${l.length ? `<p class="num"><b class="vst">${uJed(v, l[0].stanje)}</b><br><span class="m">upisano ${dmy(l[0].dan)}</span></p>` : `<p class="m">${staV(v)} još nisu upisani.</p>`}</div><button class="pri" data-a="novostanje" data-id="${id}">Upiši ${jeAuto(v) ? 'kilometre' : 'radne sate'}</button>
    ${r || pr || p ? `<dl class="uk num">${r ? red(M(k), uJed(v, r)) : ''}${pr ? red(M(prosliMj(T)), uJed(v, pr)) : ''}${p ? red('Potrošnja', uP(v, p.uk)) + (p.prije != null ? red('Zadnja potrošnja', uP(v, p.zadnja)) : '') : ''}</dl>${p && p.vise ? '<p class="bad">Troši više nego inače.</p>' : ''}` : `<p class="m">Poslije drugog upisa ovdje piše koliko je radilo, a kad sipaš gorivo na ovo vozilo i koliko troši.</p>`}
    <div class="sec"><h3>Servis</h3>${s ? `<p class="${s.hitno ? 'bad' : ''}">${velikoSlovo(s.tekst)}</p><p class="m num">Na svakih ${uJed(v, v.servisNa)}. Zadnji: ${uJed(v, s.z.stanje)}, ${dmy(s.z.dan)}${s.z.opis ? `<br>${esc(s.z.opis)}` : ''}</p><button${s.hitno ? ' class="pri"' : ''} data-a="servisuradjen" data-id="${id}">Servis je urađen</button><button data-a="servis" data-id="${id}">Izmijeni</button>` : `<p class="m">Upiši kad je bio zadnji servis, pa te aplikacija podsjeti prije narednog.</p><button data-a="servis" data-id="${id}">Uključi podsjetnik za servis</button>`}${sv.length > 1 ? `<details><summary>Raniji servisi (${sv.length - 1})</summary><div class="f">${sv.slice(1).map(x => `<p class="num">${dmy(x.dan)}, ${uJed(v, x.stanje)}${x.opis ? `<br>${esc(x.opis)}` : ''}</p>`).join('')}</div></details>` : ''}</div>
    <div class="sec"><h3>Rezervni dijelovi</h3>${v.serija ? `<p class="num">Serijski broj: <b>${esc(v.serija)}</b></p>` : ''}<button data-a="serija" data-id="${id}">${v.serija ? 'Promijeni serijski broj' : 'Upiši serijski broj'}</button>
      ${jeCat(v) && N && N.cat && !JAVNA ? `<p class="m">Šeme i kataloški brojevi su u zvaničnoj CAT aplikaciji SIS2GO. ${v.serija ? 'Serijski broj se sam kopira, tamo ga samo zalijepi.' : 'Traži se po serijskom broju.'} Kad nađeš dio, snimi ekran i dodaj sliku ovdje.</p><div class="row"><button data-a="cat" data-id="${id}" data-v="sis">CAT šeme (SIS2GO)</button><button data-a="cat" data-id="${id}" data-v="dio">CAT prodavnica dijelova</button></div>` : ''}
      ${dj.length ? `<div>${dj.map(x => `<div class="li duo"><button class="who" data-a="dio" data-id="${id}" data-v="${x.id}"><span class="g">${esc(x.naziv)}${x.broj ? `<small class="num">${esc(x.broj)}</small>` : ''}</span>${x.slika ? `<img class="mala" src="racun/${x.slika}.jpg" alt="">` : ''}</button></div>`).join('')}</div>` : ''}<button data-a="dio" data-id="${id}">Dodaj dio ili šemu</button></div>
    ${l.length ? `<details><summary>Svi upisi (${l.length})</summary><div>${l.map(x => `<button class="who li num" data-a="jednostanje" data-id="${x.id}"><span class="g">${dmy(x.dan)}${x.tel ? '<small>s drugog telefona</small>' : ''}</span><b>${uJed(v, x.stanje)}</b></button>`).join('')}</div></details>` : ''}
    <button class="who" role="checkbox" aria-checked="${!v.bezStanja}" data-a="bezstanja" data-id="${id}"><span class="box"></span><span class="g">Podsjećaj me na ${jeAuto(v) ? 'kilometre' : 'radne sate'}</span></button><button class="dno" data-a="zatvori">Zatvori</button></div>`);
}
function formaServis(id, uradjen) {
  const v = vozilo(id), s = servis(v), z = zadnjeStanje(id), st = uradjen || !s ? z && z.stanje : s.z.stanje;
  otvori(`<form novalidate><div><h2>${uradjen ? 'Servis je urađen' : 'Servis'}</h2><p>${znakV(v.naziv)}</p></div><label>Servis na svakih (${jedV(v)})<input name="na" inputmode="decimal" autocomplete="off" value="${fmt(v.servisNa || (jeAuto(v) ? 15000 : 250))}"></label>
    <label>${staV(v)} na ${uradjen ? 'ovom' : 'zadnjem'} servisu<input name="st" inputmode="decimal" autocomplete="off" value="${st == null ? '' : fmt(st)}"></label><label>Dan servisa<input name="dan" type="date" max="${danasIso()}" value="${s && !uradjen ? s.z.dan : danasIso()}"></label>
    <label>Šta je urađeno<textarea name="o" rows="3" maxlength="500" placeholder="npr. ulje i filteri">${esc(s && !uradjen ? s.z.opis || '' : '')}</textarea></label><p class="bad" role="alert"></p><button class="pri">Sačuvaj</button><div class="row">${v.servisNa && !uradjen ? '<button value="x">Isključi podsjetnik</button>' : ''}<button type="button" data-a="masina" data-id="${id}">Nazad</button></div></form>`, (f, b) => {
    if (b === 'x') { izmjena(() => { delete vozilo(id).servisNa; }); return formaMasina(id); }
    const na = broj(f.na.value), n = brojStanja(f.st.value), dan = f.dan.value; if (!na) { f.na.focus(); return greska('Upiši na koliko se radi servis.'); } if (n == null) { f.st.focus(); return greska('Upiši broj, na primjer 4250.'); } if (!ISO.test(dan) || dan > danasIso()) { f.dan.focus(); return greska('Izaberi dan, najkasnije današnji.'); }
    izmjena(() => { const x = vozilo(id), stari = uradjen || !s ? null : s.z; x.servisNa = na; x.servisi = (x.servisi || []).filter(y => y !== stari && y.dan !== dan).concat({ dan, stanje: n, opis: f.o.value.trim() }); if (!z || n > z.stanje && dan >= z.dan) S.stanja = (S.stanja || []).concat({ id: noviId(), vozilo: id, dan, stanje: n }); }); formaMasina(id);
  });
}
/* upisano: ono što je bilo u polju prije slikanja; procitaj: slika je upravo stigla, pa se s nje čita broj */
function formaSerija(id, upisano, procitaj) {
  const v = vozilo(id);
  otvori(`<form novalidate data-serija="${id}"><h2>Serijski broj</h2>${v.plocica ? `<img class="rac" src="racun/${v.plocica}.jpg" alt="Pločica">` : ''}<div id="procit" role="status"></div><label>Broj s pločice na vozilu<input name="n" maxlength="40" autocomplete="off" autocapitalize="characters" value="${esc(upisano ?? (v.serija || ''))}" placeholder="npr. ZCT00123"></label>${N && N.photo ? `<p class="m">${v.plocica ? 'Ako nije dobro pročitano, uslikaj ponovo, ravno i bez odsjaja.' : 'Uslikaj pločicu izbliza, ravno i bez odsjaja, pa se broj sam pročita.'}</p><div class="row"><button type="button" data-a="plocica" data-id="${id}">Iz galerije</button><button type="button" data-a="plocica" data-id="${id}" data-v="1">Uslikaj pločicu</button></div>` : ''}<button class="pri">Sačuvaj</button><button type="button" data-a="masina" data-id="${id}">Nazad</button></form>`, f => { izmjena(() => { const x = vozilo(id), n = f.n.value.trim().toUpperCase(); if (n) x.serija = n; else delete x.serija; }); formaMasina(id); });
  if (procitaj) citajPlocicu(id); else if (!v.plocica) dlg.querySelector('input').focus();
}
async function citajPlocicu(id) {
  const sl = vozilo(id).plocica, tu = () => dlg.open && vozilo(id).plocica === sl && dlg.querySelector(`form[data-serija="${id}"]`), kaze = h => { const f = tu(); if (f) f.querySelector('#procit').innerHTML = h; }; let l = [];
  kaze('<p class="m">Čitam pločicu, sačekaj malo…</p>'); try { l = await Faktura.plocica(sl); } catch (e) { /* ispod */ }
  const f = tu(); if (!f) return; if (!l.length) return kaze('<p class="bad">Broj nije pročitan. Upiši ga sa slike ili uslikaj pločicu ponovo.</p>');
  const prije = f.n.value.trim(); if (!prije) f.n.value = l[0];
  kaze(`<p><b>Uporedi broj sa slikom</b>, posebno 0 i O, 8 i B, 1 i I.</p>${l.length > 1 || prije ? `<div class="pred">${l.map(s => `<button type="button" class="who li num" data-sb="${s}">${s}</button>`).join('')}</div>` : ''}`);
  f.querySelector('#procit').onclick = e => { const b = e.target.closest('[data-sb]'); if (b) f.n.value = b.dataset.sb; };
}
const porukaDio = (v, x) => `Zdravo! Treba mi dio za ${v.naziv}${v.serija ? `, serijski broj ${v.serija}` : ''}: ${x.naziv}${x.broj ? `, kataloški broj ${x.broj}` : ''}. Molim cijenu i rok isporuke. Hvala!`;
function formaDio(id, dioId) {
  const v = vozilo(id), x = (v.dijelovi || []).find(d => d.id === dioId) || { naziv: '', broj: '', slika: '' }, nov = !x.id;
  otvori(`<form novalidate data-dio="${x.id || ''}"><div><h2>${nov ? 'Novi dio ili šema' : 'Rezervni dio'}</h2><p>${znakV(v.naziv)}</p></div><label>Naziv<input name="n" maxlength="100" autocomplete="off" autocapitalize="sentences" value="${esc(x.naziv)}" placeholder="npr. filter ulja"></label><label>Kataloški broj<input name="b" maxlength="40" autocomplete="off" autocapitalize="characters" value="${esc(x.broj || '')}" placeholder="npr. 1R-0716"></label>
    ${x.slika ? `<img class="rac" src="racun/${x.slika}.jpg" alt="Slika: ${esc(x.naziv)}">` : ''}${N && N.photo ? `<div class="row"><button value="cam">${x.slika ? 'Uslikaj ponovo' : 'Uslikaj'}</button><button value="gal">Šema iz galerije</button></div>` : ''}<p class="bad" role="alert"></p><button class="pri">Sačuvaj</button>
    ${!nov && N && N.viber ? `<button class="vb" value="viber">${VB}Traži ponudu na Viberu</button><button class="vb wa" value="whatsapp">${WA}Traži ponudu na WhatsAppu</button>` : ''}<div class="row">${nov ? '' : '<button value="x">Obriši</button>'}<button type="button" data-a="masina" data-id="${id}">Nazad</button></div></form>`, (f, b) => {
    if (b === 'x') { saVracanjem(`${x.naziv}: obrisano.`, () => { const y = vozilo(id); y.dijelovi = y.dijelovi.filter(d => d.id !== x.id); }); return formaMasina(id); }
    const naziv = f.n.value.trim().replace(/\s+/g, ' '); if (!naziv) { f.n.focus(); return greska('Upiši naziv dijela.'); }
    const y = { id: x.id || noviId(), naziv, broj: f.b.value.trim().toUpperCase(), slika: x.slika || '' };
    izmjena(() => { const w = vozilo(id), l = w.dijelovi || [], i = l.findIndex(d => d.id === y.id); if (i < 0) l.push(y); else l[i] = y; w.dijelovi = l; });
    if (b === 'cam' || b === 'gal') { formaDio(id, y.id); return uzmiSliku({ sta: 'di', vozilo: id, ref: y.id }, b === 'cam'); }
    if (b === 'viber' || b === 'whatsapp') { const t = porukaDio(vozilo(id), y), ok = y.slika ? drugaApp().sendPages(b, y.slika, t) : b === 'viber' ? (drugaApp().viber(t), true) : drugaApp().whatsapp(t); if (!ok) { vani = 0; return greska(`${b === 'viber' ? 'Viber' : 'WhatsApp'} nije instaliran na ovom telefonu.`); } return; }
    formaMasina(id);
  });
}
self.otvoriStanja = () => cimMoze(() => { tab = 'vozila'; render(); scrollTo(0, 0); formaStanja(); }, 'form.stf');
self.otvoriMasinu = id => cimMoze(() => { tab = 'vozila'; render(); scrollTo(0, 0); if (S.vozila.some(v => v.id === id)) formaMasina(id); });
const MASINE_A = {
  masina(b) { formaMasina(b.dataset.id); }, stanja() { formaStanja(); }, novostanje(b) { formaStanja(b.dataset.id); }, jednostanje(b) { formaJednoStanje(b.dataset.id); },
  slikev(b) { formaSlike(b.dataset.id); }, slikavuzmi(b) { uzmiSliku({ sta: 'vs', vozilo: b.dataset.id, i: +b.dataset.i }, !!b.dataset.v); },
  slikavbrisi(b) { const { id, i } = b.dataset; saVracanjem('Slika je obrisana.', () => { const v = vozilo(id); v.slike = slikeV(v).filter((_, n) => n !== +i); if (!v.slike.length) delete v.slike; }); formaSlike(id); },
  servis(b) { formaServis(b.dataset.id); }, servisuradjen(b) { formaServis(b.dataset.id, true); }, serija(b) { formaSerija(b.dataset.id); }, plocica(b) { const f = dlg.querySelector('[data-serija]'); uzmiSliku({ sta: 'pc', vozilo: b.dataset.id, n: f.n.value.trim() }, !!b.dataset.v); }, dio(b) { formaDio(b.dataset.id, b.dataset.v); },
  bezstanja(b) { const id = b.dataset.id, y = dlg.scrollTop; izmjena(() => { const v = vozilo(id); if (v.bezStanja) delete v.bezStanja; else v.bezStanja = true; }); formaMasina(id); dlg.scrollTop = y; },
  cat(b) { drugaApp().cat(b.dataset.v, vozilo(b.dataset.id).serija || ''); },
  pitajstanje(b) {
    const v = vozilo(b.dataset.id), r = b.dataset.r ? radnik(b.dataset.r) : null, t = porukaStanja(r, v), wa = b.dataset.v === 'whatsapp';
    if (wa) { if (!(r && r.tel ? drugaApp().whatsappTo(medju(r.tel), t) : drugaApp().whatsapp(t))) { vani = 0; return toast('WhatsApp nije instaliran na ovom telefonu.'); } } else if (r && r.tel) drugaApp().viberTo(medju(r.tel), t); else drugaApp().viber(t);
    v.pitano = danasIso(); save(); if (!b.textContent.endsWith('✓')) b.append(' ✓'); // bez novog crtanja, da ostane ono što je već upisano
  }
};
