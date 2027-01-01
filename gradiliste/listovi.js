'use strict';
/* Listovi građevinskog dnevnika: trajan redni broj, štampa, potpis i ispravke, i dodatna polja za dan. Učitava se poslije dnevnik.js, a prije app.js.
   S.listovi: {'2027-01-05': {br: redni broj kroz cijelo gradilište, st: kad je napravljen za štampu, h: otisak sadržaja koji je tada bio, pot: kad je potpisan,
     sn: sadržaj potpisanog lista (ponovo se štampa baš on), slike: [slike potpisanog lista], izm: [{kad, razlog, pot, sn, slike}] ranije potpisano}}.
   S.dnOd: od kojeg dana se opominje da list nije potpisan (kad je ova mogućnost stigla). S.obrazac.prvi i .od: broj prvog lista i dan od kojeg se vodi.
   U mjesecu: dnPolja: {'27': {od, do, h: sati zastoja, zasto, nadzor, uzorci, posjete, povrede}}. */
const jeList = i => (S.listovi || {})[i], potpisan = (k, d) => !!(jeList(danK(k, d)) || {}).pot;
const poljaDana = (k, d) => (mj(k).dnPolja || {})[d] || {};
const RUBRIKE = [['nadzor', 'Nalog ili primjedba nadzora'], ['uzorci', 'Uzeti uzorci i ispitivanja'], ['posjete', 'Posjete i inspekcija'], ['povrede', 'Povrede na radu']];
const opisZastoja = p => [p.h ? `${fmt(p.h)} h` : '', p.zasto].filter(Boolean).join(', ');
const daniDnevnika = k => { const m = mj(k); return Array.from({ length: 31 }, (_, i) => i + 1).filter(d => (m.dnevnik || {})[d] || (m.dnevnikSlike || {})[d] || (m.dnPolja || {})[d] || ljudiDan(d, k)); };
/* Svi dani s dnevnikom, redom, do danas */
const sviDaniDnevnika = () => Object.keys(S.mjeseci).sort().flatMap(k => daniDnevnika(k).map(d => danK(k, d))).filter(i => i >= (obrazac().od || '') && i <= danasIso());
const rastavi = i => [i.slice(0, 7), +i.slice(8)];

/* ---- Sadržaj jednog lista ---- */
function sadrzajLista(k, d) {
  const m = mj(k), y = +k.slice(0, 4), q = k.slice(5) - 1, i = danK(k, d), ids = Object.keys(m.dani[d] || {}), p = poljaDana(k, d), broji = l => [...l.reduce((o, x) => o.set(x, (o.get(x) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'hr')), r = ids.map(id => raz(kodDana(id, d, k) ?? kod(radnik(id))));
  return { datum: `${d}.${q + 1}.${y}.`, dan: DAN[new Date(y, q, d).getDay()], vrijeme: vrijemeDana(k, d), neradni: !!neradni(d, k), ukupno: ids.length, ljudi: broji(r.map(x => x.t || 'radnik')), masine: broji(r.filter(x => x.v).map(x => vozilo(x.v).naziv)), opis: (m.dnevnik || {})[d] || '',
    kol: (S.kolicine || []).filter(x => x.dan === i).map(x => [x.opis, kolicina(x.kol), x.jm]), pri: (S.prijem || []).filter(x => x.dan === i).map(x => [[x.sta, x.firma, x.broj && `otpremnica ${x.broj}`].filter(Boolean).join(', '), kolicina(x.kol), x.jm]),
    od: p.od || '', do: p.do || '', zastoj: opisZastoja(p), ...Object.fromEntries(RUBRIKE.map(([r]) => [r, p[r] || ''])), slike: [...((m.dnevnikSlike || {})[d] || [])], ...(bezKolicine(k, d).length ? { stavke: bezKolicine(k, d).map(imeStavke) } : {}) };
}
/* Kratak otisak sadržaja (cyrb53), da se vidi da li je dan mijenjan poslije štampe */
function otisakLista(o) {
  const t = JSON.stringify(o); let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
/* 'potpisan', 'odstampan', 'mijenjan' poslije štampe ili 'nije' odštampan */
function stanjeLista(i) { const l = jeList(i); return l && l.pot ? 'potpisan' : !l || !l.st ? 'nije' : l.h === otisakLista(sadrzajLista(...rastavi(i))) ? 'odstampan' : 'mijenjan'; }
function opisLista(i) {
  const l = jeList(i), s = stanjeLista(i), b = l ? `List ${l.br}` : 'List';
  return s === 'potpisan' ? `<span class="dobro">${b}, potpisan ${dmy(l.pot)} ✓</span>` : s === 'odstampan' ? `${b}, odštampan ${dmy(l.st)}, čeka potpis` : s === 'mijenjan' ? `<span class="bad">${b}: mijenjan je poslije štampe, pa ga treba štampati ponovo</span>` : 'List još nije odštampan';
}
function dioLista(k, d) {
  const i = danK(k, d), s = stanjeLista(i); if (s === 'nije' && !daniDnevnika(k).includes(d)) return '';
  return `<p class="m num lst">${opisLista(i)}${s === 'mijenjan' && (jeList(i).izm || []).length ? '. Potpisani list je bio otključan za ispravku' : ''}.</p>${s === 'odstampan' ? `<button type="button" data-a="potpisanje" data-v="${i}">Potpisan je</button>` : ''}`;
}

/* ---- Štampa ---- */
/* Broj dobija svaki dan do zadatog koji ga još nema, redom po datumu, i više se ne mijenja. Dan koji je upisan naknadno dobija sljedeći slobodan broj. */
function dodijeliBrojeve(doDana) {
  const l = S.listovi = S.listovi || {}; let n = Math.max((+obrazac().prvi || 1) - 1, ...Object.values(l).map(x => x.br));
  for (const i of sviDaniDnevnika()) if (i <= doDana && !l[i]) l[i] = { br: ++n };
}
const ucitajSlike = async l => (await Promise.all((l || []).map(ucitajSliku))).filter(Boolean);
function zaStampu(i) {
  const l = jeList(i), x = l.pot && l.sn ? l.sn : sadrzajLista(...rastavi(i)), z = (l.izm || [])[l.izm ? l.izm.length - 1 : 0];
  return { ...x, o: x.o || obrazac(), br: l.br, ispravka: z ? `Ispravljen list (${l.izm.length}. put), ${dmy(z.kad)}: ${z.razlog}` : '', slike: () => ucitajSlike(x.slike) };
}
const faliNaObrascu = () => { const o = obrazac(); return OBRAZAC.filter(([id]) => !o[id]).map(r => r[1]); };
/* d: samo taj dan, inače cijeli mjesec */
async function stampaj(k, d, ipak) {
  const l = daniDnevnika(k).filter(x => danK(k, x) <= danasIso() && danK(k, x) >= (obrazac().od || '')), dani = (d ? l.filter(x => x === d) : l).map(x => danK(k, x));
  if (!dani.length) return toast(d && obrazac().od ? `Dnevnik se vodi od ${dmy(obrazac().od)}, pa za ovaj dan nema lista.` : 'Za taj dan još ništa nije upisano.');
  if (!ipak && faliNaObrascu().length) return formaFali(k, d);
  const br = Object.keys(S.listovi || {}).length; dodijeliBrojeve(dani[dani.length - 1]); if (Object.keys(S.listovi).length !== br && !save()) return;
  for (const i of dani) { const [x, y] = rastavi(i), v = vrijemeDana(x, y); if (v && !jeList(i).pot && !(mj(x).vrijeme || {})[y]) { const m = mjW(x); (m.vrijeme = m.vrijeme || {})[y] = { t: v }; } } // da na papiru i ovdje ostane isto
  const listovi = dani.map(zaStampu), h = Object.fromEntries(dani.filter(i => !jeList(i).pot).map(i => [i, otisakLista(sadrzajLista(...rastavi(i)))])), o = obrazac();
  const ok = await izdajPdf({ naslov: 'Građevinski dnevnik', a4: { mjesec: `${naziv(k).toLowerCase()}.`, naslovna: !d, polja: OBRAZAC.map(([id, n]) => [n, o[id] || '']), o: Object.fromEntries(OBRAZAC.map(([id]) => [id, o[id] || ''])), listovi } }, d ? `Građevinski dnevnik ${d}.${k.slice(5) - 1 + 1}.${k.slice(0, 4)}` : `Građevinski dnevnik ${naziv(k)}`);
  if (ok) izmjena(() => { for (const i in h) if (jeList(i) && !jeList(i).pot) Object.assign(jeList(i), { st: danasIso(), h: h[i] }); });
}
/* A6: šta fali na obrascu, prije štampe */
function formaFali(k, d) {
  otvori(`<div class="f"><div><h2>Na listu još fali</h2><ul class="tac">${faliNaObrascu().map(n => `<li>${n}</li>`).join('')}</ul><p class="m">Na tim mjestima ostaje crta da se upiše rukom.</p></div><div class="row"><button data-a="dnlistipak" data-k="${k}" data-v="${d || ''}">Štampaj ovako</button><button class="pri" data-a="dnobrazac">Upiši podatke</button></div><button data-a="zatvori">Zatvori</button></div>`);
}

/* ---- Potpis i ispravka ---- */
function potpisi(dani, kad) { for (const i of dani) { const l = jeList(i), o = obrazac(); Object.assign(l, { pot: kad, sn: { ...sadrzajLista(...rastavi(i)), o: Object.fromEntries(OBRAZAC.map(([id]) => [id, o[id] || ''])) } }); } }
/* Dani koje još treba štampati ili potpisati; stariji od uvođenja listova samo ako su već štampani */
const nepotpisani = () => sviDaniDnevnika().filter(i => i < danasIso() && !(jeList(i) || {}).pot && (i >= (S.dnOd || '9') || (jeList(i) || {}).st));
/* Koji čekaju duže od 3 dana; isto pravilo ima listovi() u Podsjetnik.java */
const kasneListovi = () => S.dnOd ? sviDaniDnevnika().filter(i => i >= S.dnOd && !(jeList(i) || {}).pot && -doDana(i) > 3) : [];
function formaPotpisi(poruka) {
  const l = nepotpisani(), c = l.filter(i => stanjeLista(i) === 'odstampan'), s = l.filter(i => !c.includes(i)), ime = i => { const [k, d] = rastavi(i); return `${d}. ${MJ[k.slice(5) - 1].toLowerCase()}, ${DAN[new Date(+k.slice(0, 4), k.slice(5) - 1, d).getDay()]}`; };
  otvori(`<form novalidate class="potp"><h2>Potpisivanje listova</h2>${poruka ? `<p role="status">${poruka}</p>` : ''}${c.length ? `<p>Označi listove koje je nadzor potpisao. Poslije toga se dan zaključava.</p><div>${c.map(i => `<label class="kvc num"><input type="checkbox" name="p" value="${i}"><span>${ime(i)}<small>List ${jeList(i).br}</small></span></label>`).join('')}</div>${c.length > 1 ? '<button type="button" id="svip">Označi sve</button>' : ''}<label>Potpisano dana<input type="date" name="kad" value="${danasIso()}" max="${danasIso()}"></label><p class="bad" role="alert"></p><button class="pri">Potpisani su</button>` : `<p>${s.length ? 'Nijedan odštampan list ne čeka potpis.' : 'Svi listovi su potpisani.'}</p>`}
    ${s.length ? `<div><h3>Treba štampati</h3>${s.map(i => `<button type="button" class="who li num" data-a="dnlistza" data-v="${i}"><span class="g">${ime(i)}${stanjeLista(i) === 'mijenjan' ? '<small class="bad">mijenjan poslije štampe</small>' : ''}</span><b>Štampaj</b></button>`).join('')}</div>` : ''}<button type="button" data-a="zatvori">Zatvori</button></form>`, f => {
    const dani = [...f.querySelectorAll('[name=p]:checked')].map(e => e.value), kad = f.kad.value; if (!dani.length) return greska('Označi bar jedan list.');
    if (!ISO.test(kad) || kad > danasIso() || dani.some(i => kad < i)) { f.kad.focus(); return greska('Dan potpisa ne može biti prije dana na listu ni poslije danas.'); }
    const sad = dani.filter(i => stanjeLista(i) === 'odstampan'); zatvori(); saVracanjem(sad.length === 1 ? 'List je potpisan i zaključan.' : `Potpisano i zaključano: ${rijec(sad.length, 'list', 'lista', 'listova')}.`, () => potpisi(sad, kad));
  });
  if ($('#svip')) $('#svip').onclick = () => dlg.querySelectorAll('[name=p]').forEach(e => { e.checked = true; });
}
self.otvoriListove = () => cimMoze(() => { izObavjestenja('dnevnik'); formaPotpisi(); }, 'form.potp');
/* Potpisan dan se samo gleda */
function formaPotpisan(i) {
  const l = jeList(i), x = l.sn, sl = l.slike || [], r = (n, t) => t ? `<div class="li"><small class="m">${n}</small><p class="op">${esc(t)}</p></div>` : '', kol = (n, q) => q.length ? `<div class="li num"><small class="m">${n}</small>${q.map(y => `<p>${esc(y[0])} <b>${esc(y[1])} ${esc(y[2])}</b></p>`).join('')}</div>` : '';
  otvori(`<div class="f potd" data-v="${i}"><div><h2>${esc(x.dan[0].toUpperCase() + x.dan.slice(1))}, ${esc(x.datum)}</h2><p class="num">${opisLista(i)}</p></div><div>${r('Šta se radilo', x.opis || 'Nije upisano.')}${r('Na poslu', `${x.ukupno}${x.neradni ? ', neradni dan' : ''}`)}${r('Radno vrijeme', x.od && `${x.od} – ${x.do}`)}${r('Zastoj', x.zastoj)}${r('Vrijeme', x.vrijeme)}${r('Stavke iz predmjera', (x.stavke || []).join('\n'))}${kol('Izvedene količine', x.kol)}${kol('Primljen materijal', x.pri)}${RUBRIKE.map(([p, n]) => r(n, x[p])).join('')}</div>
    ${x.slike.length ? `<div class="sls">${x.slike.map((s, n) => `<img class="sl" src="racun/${s}.jpg" alt="Slika ${n + 1}" loading="lazy">`).join('')}</div>` : ''}${sl.map((s, n) => `<div class="f"><img class="rac" src="racun/${s}.jpg" alt="Potpisani list, slika ${n + 1}">${N && N.share ? `<button data-a="dnpodijeli" data-id="${s}">Pošalji sliku lista</button>` : ''}</div>`).join('')}
    ${N && N.photo ? `<p class="m">${sl.length ? 'Dodaj još jednu stranu:' : 'Uslikaj potpisani list, da ga imaš i u telefonu:'}</p><div class="row"><button data-a="potslika" data-v="${i}">Iz galerije</button><button data-a="potslika" data-v="${i}" data-kam="1"${sl.length ? '' : ' class="pri"'}>Uslikaj list</button></div>` : ''}
    <button data-a="dnlistza" data-v="${i}">List za štampu</button>${(l.izm || []).length ? `<details><summary>Ispravke (${l.izm.length})</summary><div>${l.izm.map(z => `<div class="li num"><p>${dmy(z.kad)}: ${esc(z.razlog)}</p><small class="m">Bio je potpisan ${dmy(z.pot)}. Prije ispravke je pisalo: ${esc((z.sn || {}).opis || 'ništa')}</small></div>`).join('')}</div></details>` : ''}<button data-a="otkljucajlist" data-v="${i}">Ispravi potpisan dan</button><button class="dno" data-a="zatvori">Zatvori</button></div>`);
}
function formaOtkljucajList(i) {
  otvori(`<form novalidate><div><h2>Ispravka potpisanog dana</h2><p>List ${jeList(i).br}, ${dmy(i)} Ono što je potpisano ostaje sačuvano, a razlog se štampa na novom listu. Novi list treba ponovo potpisati.</p></div><label>Zašto se ispravlja<input name="r" maxlength="120" autocomplete="off" autocapitalize="sentences" placeholder="npr. pogrešna količina betona"></label><p class="bad" role="alert"></p><button class="pri">Otključaj</button><button type="button" data-a="zatvori">Odustani</button></form>`, f => {
    const razlog = f.r.value.trim().replace(/\s+/g, ' '); if (!razlog) { f.r.focus(); return greska('Upiši razlog.'); }
    potvrdi({ opis: `Ispravka potpisanog dnevnika za ${dmy(i)}`, naslov: 'Ispravka potpisanog dana', tekst: '', dugme: 'Otključaj', iliSifra: true, gotovo() {
      zatvori(); const [k, d] = rastavi(i); cur = { y: +k.slice(0, 4), m: k.slice(5) - 1, d };
      saVracanjem('Dan je otključan za ispravku.', () => { const l = jeList(i); (l.izm = l.izm || []).push({ kad: danasIso(), razlog, pot: l.pot, sn: l.sn, ...(l.slike ? { slike: l.slike } : {}) }); delete l.pot; delete l.sn; delete l.slike; l.h = ''; }); formaDnevnik(d, true, true);
    } });
  }); dlg.querySelector('input').focus();
}
/* Upis količine ili materijala u dan koji je potpisan */
function zakljucanDan(...dani) { const i = dani.find(x => x && (jeList(x) || {}).pot); if (i) greska(`${dmy(i)} je potpisan i zaključan. Ispravlja se u kartici Dnevnik.`); return !!i; }

/* ---- Radno vrijeme, zastoj i ostale rubrike ---- */
function dioPolja(k, d) {
  const p = poljaDana(k, d), t = [p.od && `${p.od}–${p.do}`, opisZastoja(p) && `zastoj ${opisZastoja(p)}`, ...RUBRIKE.filter(([r]) => p[r]).map(([, n]) => n.toLowerCase())].filter(Boolean).join(', ');
  return `<button type="button" class="who li num" data-a="dnpolja" data-k="${k}" data-d="${d}"><span class="g"><small>Radno vrijeme, zastoj, nadzor, uzorci, posjete</small>${t ? esc(t[0].toUpperCase() + t.slice(1)) : 'Upiši'}</span></button>`;
}
function formaPolja(k, d) {
  const p = poljaDana(k, d), zad = p.od ? p : (x => x ? poljaDana(...rastavi(x)) : {})(sviDaniDnevnika().filter(i => i < danK(k, d) && poljaDana(...rastavi(i)).od).pop());
  otvori(`<form novalidate class="dnpo"><div><h2>Podaci za dnevnik, ${danNaziv(d)}</h2><p class="m">Upiši samo ono čega je bilo. Ostalo na listu ostaje prazno.</p></div><div class="dvije"><label>Radilo se od<input type="time" name="od" value="${esc(zad.od || '')}"></label><label>do<input type="time" name="do" value="${esc(zad.do || '')}"></label></div>
    <div class="dvije"><label>Zastoj (sati)<input name="h" inputmode="decimal" maxlength="5" autocomplete="off" value="${p.h ? fmt(p.h) : ''}"></label><label>Razlog<input name="zasto" maxlength="60" autocomplete="off" list="razlozi" value="${esc(p.zasto || '')}" placeholder="npr. kiša"></label></div><datalist id="razlozi">${['kiša', 'snijeg', 'kvar mašine', 'čekanje materijala', 'čekanje nadzora'].map(t => `<option value="${t}">`).join('')}</datalist>
    ${RUBRIKE.map(([r, n]) => `<label>${n}<textarea name="${r}" rows="2" maxlength="240" autocapitalize="sentences">${esc(p[r] || '')}</textarea></label>`).join('')}<p class="bad" role="alert"></p><button class="pri">Sačuvaj</button>${NAZAD}</form>`, f => {
    const v = n => f[n].value.trim().replace(/\s+/g, ' '), h = v('h') ? broj(v('h')) : 0, x = {};
    if (!v('od') !== !v('do') || (v('od') && v('od') === v('do'))) { f[v('od') ? 'do' : 'od'].focus(); return greska('Upiši od kada do kada se radilo.'); }
    if (v('h') && (h === null || h > 24)) { f.h.focus(); return greska('Zastoj upiši u satima, na primjer 2,5.'); } if (h && !v('zasto')) { f.zasto.focus(); return greska('Upiši razlog zastoja.'); }
    if (v('od')) Object.assign(x, { od: v('od'), do: v('do') }); if (h) x.h = h; if (v('zasto')) x.zasto = v('zasto'); for (const [r] of RUBRIKE) if (v(r)) x[r] = v(r);
    izmjena(() => { const m = mjW(k); m.dnPolja = m.dnPolja || {}; if (Object.keys(x).length) m.dnPolja[d] = x; else delete m.dnPolja[d]; }); vratiSe();
  });
}

const slikeListova = () => Object.values(S.listovi || {}).flatMap(l => [l, ...(l.izm || [])].flatMap(z => [...(z.slike || []), ...((z.sn || {}).slike || [])]));
/* Učitani podaci: ono što nije ispravno se izbaci, da ništa ne stane */
function urediListove(x) {
  const id = s => typeof s === 'string' && /^\w+$/.test(s), sl = l => Array.isArray(l) && l.every(id), red = l => Array.isArray(l) && l.every(r => Array.isArray(r)), snOk = s => jeObjekat(s) && typeof s.datum === 'string' && typeof s.dan === 'string' && !!s.dan && [s.ljudi, s.masine, s.kol, s.pri].every(red) && sl(s.slike) && jeObjekat(s.o);
  if (!jeObjekat(x.listovi)) delete x.listovi; else for (const i in x.listovi) {
    const l = x.listovi[i]; if (!praviDan(i) || !jeObjekat(l) || !(Number.isInteger(l.br) && l.br > 0)) { delete x.listovi[i]; continue; }
    if (l.pot && !(praviDan(l.pot) && snOk(l.sn))) { delete l.pot; delete l.sn; } if (l.st && !praviDan(l.st)) delete l.st; if (l.slike && !sl(l.slike)) delete l.slike;
    if (l.izm) { l.izm = Array.isArray(l.izm) ? l.izm.filter(z => jeObjekat(z) && praviDan(z.kad) && typeof z.razlog === 'string' && praviDan(z.pot) && (!z.sn || snOk(z.sn)) && (!z.slike || sl(z.slike))) : []; if (!l.izm.length) delete l.izm; }
  }
  if (x.mojPotpis && !(jeObjekat(x.mojPotpis) && (x.mojPotpis.img == null || potpisOk(x.mojPotpis)))) delete x.mojPotpis;
  if (x.dnOd && !praviDan(x.dnOd)) delete x.dnOd;
  for (const m of Object.values(x.mjeseci)) if ('dnPolja' in m) { if (!jeObjekat(m.dnPolja)) delete m.dnPolja; else for (const d in m.dnPolja) { const p = m.dnPolja[d]; if (!jeObjekat(p) || Object.entries(p).some(([n, v]) => n === 'h' ? !(v > 0 && v <= 24) : typeof v !== 'string')) delete m.dnPolja[d]; } }
}

/* ---- Zahtijeva pažnju (početni ekran): ono što treba uraditi, dok se ne uradi. Za razliku od zvonceta ne nestaje poslije 4 h, nego samo kad se obriše ili riješi. ---- */
const SAMO_ZVONCE = ['sipanje', 'km', 'kmm', 'zadaci', 'vrijeme', 'praznik', 'naj'];
const zaPaznju = () => obavjestenja().filter(o => !SAMO_ZVONCE.includes(o.k.split(':')[0]) && kadVidjeno(o.k) !== 0 && (o.k.startsWith('reg:') || !naOdmoru()));
function redPaznje() {
  const l = zaPaznju(); if (!l.length) return '';
  return `<button class="paz num" data-a="paznja" data-f="ppaz"><b class="bp2">${l.length}</b><span class="g"><b>Zahtijeva pažnju</b><small>${l[0].naslov}${l.length > 1 ? ` i još ${l.length - 1}` : ''}</small></span></button>`;
}
function formaPaznja() {
  const l = zaPaznju(); otvori(`<div class="f"><h2>Zahtijeva pažnju</h2>${l.length ? `<div>${l.map(o => `<div class="li"><button class="who" data-a="obavijest" data-k="${esc(o.k)}"><span class="g"><span class="nsl">${o.naslov}</span><small>${o.tekst}</small></span></button></div>`).join('')}</div>` : '<p>Sve je riješeno.</p>'}<button class="dno" data-a="zatvori">Zatvori</button></div>`);
}

/* ---- Ista faktura dva puta ---- */
const sveUJedno = t => golo(t || '').replace(/[^a-z0-9]/g, '');
/* Ista firma i broj; isti broj i iznos kad firma nije ista ili nije upisana; ili ista firma, datum i iznos kad broj fali */
function istaFaktura(f) {
  const b = sveUJedno(f.broj), n = sveUJedno(f.firma); return (S.fakture || []).find(x => { if (x.id === f.id) return false; const c = sveUJedno(x.broj), if1 = sveUJedno(x.firma) === n, iz = f.iznos != null && x.iznos === f.iznos; return b && b === c ? if1 || iz : (!b || !c) && if1 && iz && !!f.datum && f.datum === x.datum; });
}
const opisIste = x => `${esc(nazivFakture(x))}, ${x.placeno ? `plaćena ${dmy(x.placeno)}` : `upisana ${dmy(x.dan)}`}`;

const LISTOVI_A = {
  dnlistipak(b) { const d = +b.dataset.v || 0, k = b.dataset.k; zatvori(); return stampaj(k, d, true); },
  dnlistza(b) { const [k, d] = rastavi(b.dataset.v); zatvori(); return stampaj(k, d); },
  potpisanje(b) { const i = b.dataset.v; if (dlg.open) zavrsi(); else sacuvajDanas(); if (stanjeLista(i) !== 'odstampan') { crtajDnp(); return toast('Dan je mijenjan poslije štampe. Štampaj list ponovo.'); } zatvori(); saVracanjem('List je potpisan i zaključan.', () => potpisi([i], danasIso())); formaPotpisan(i); },
  potpisi() { sacuvajDanas(); if (dlg.open) zavrsi(); formaPotpisi(); }, potpisan(b) { formaPotpisan(b.dataset.v); },
  potslika(b) { uzmiSliku({ sta: 'pl', dan: b.dataset.v }, !!b.dataset.kam); }, otkljucajlist(b) { formaOtkljucajList(b.dataset.v); },
  dnpolja(b) { izDnevnika(b); formaPolja(b.dataset.k, +b.dataset.d); }, paznja() { formaPaznja(); }
};

/* ---- Moj potpis: uslika se jednom na bijelom papiru, pozadina se ukloni, a linija oboji u plavo. S.mojPotpis: {img: PNG bez pozadine ('' ako je uklonjen), svuda: false ako ide samo na dnevnik}.
   Dok ništa nije izabrano, koristi se onaj ugrađen pri pravljenju APK-a (self.POTPIS, nije u repozitoriju). (S.potpis i S.slika su nešto drugo: ime i crtež na dnu ekrana.) ---- */
const potpisOk = p => jeObjekat(p) && typeof p.img === 'string' && (!p.img || (/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(p.img) && p.img.length < 400000));
const potpisImg = () => { const p = S.mojPotpis; return p && p.img != null ? p.img : self.POTPIS || ''; }, potpisSvuda = () => (S.mojPotpis || {}).svuda !== false;
/* PDF ga traži sam: za dnevnik uvijek, za ostale ako nije isključeno */
self.potpisZaPdf = dnevnik => new Promise(ok => { const p = potpisImg(); if (!p || (!dnevnik && !potpisSvuda())) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = p; });
/* Za Excel: {b: bajtovi PNG-a, w, h} ili null; mjere su u zaglavlju PNG-a */
self.potpisZaExcel = () => { const p = potpisImg(); if (!p || !potpisSvuda()) return null; const b = Uint8Array.from(atob(p.split(',')[1]), c => c.charCodeAt(0)), v = new DataView(b.buffer); return { b, w: v.getUint32(16), h: v.getUint32(20) }; };
/* Slika -> samo linija potpisa. Papir ne mora biti jednako osvijetljen: svaka tačka se poredi s okolinom. Vraća null ako potpis nije nađen. */
function izvadiPotpis(sl, okret) {
  const q = Math.min(1, 1100 / Math.max(sl.width, sl.height)), a = Math.round(sl.width * q), b = Math.round(sl.height * q), bok = okret % 2, w = bok ? b : a, h = bok ? a : b, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  c.width = w; c.height = h; x.translate(w / 2, h / 2); x.rotate(okret * Math.PI / 2); x.drawImage(sl, -a / 2, -b / 2, a, b); const s = x.getImageData(0, 0, w, h).data, n = w * h, g = new Float32Array(n), I = new Float64Array((w + 1) * (h + 1));
  for (let i = 0; i < n; i++) g[i] = s[i * 4] * 0.65 + s[i * 4 + 1] * 0.35; // crveni kanal: na njemu je i plavo i crno mastilo tamno
  for (let Y = 0; Y < h; Y++) { let z = 0; for (let X = 0; X < w; X++) { z += g[Y * w + X]; I[(Y + 1) * (w + 1) + X + 1] = I[Y * (w + 1) + X + 1] + z; } }
  const R = Math.round(Math.max(w, h) / 22), k = new Float32Array(n);
  for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) { const x0 = Math.max(0, X - R), x1 = Math.min(w, X + R + 1), y0 = Math.max(0, Y - R), y1 = Math.min(h, Y + R + 1), sr = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)); k[Y * w + X] = Math.max(0, 1 - g[Y * w + X] / Math.max(20, sr)); }
  const jak = Float32Array.from(k).sort()[Math.floor(n * 0.998)]; if (jak < 0.15) return null; const prag = Math.max(0.1, jak * 0.38);
  /* Povezani dijelovi: mrlje i ono što dodiruje ivicu slike (sjena, rub papira) se odbacuju */
  const ozn = new Int32Array(n), dij = [null], st = []; for (let i = 0; i < n; i++) if (k[i] >= prag && !ozn[i]) {
    const o = { n: 0, x0: w, x1: 0, y0: h, y1: 0 }, br = dij.push(o) - 1; ozn[i] = br; st.push(i);
    while (st.length) { const j = st.pop(), X = j % w, Y = (j - X) / w; o.n++; if (X < o.x0) o.x0 = X; if (X > o.x1) o.x1 = X; if (Y < o.y0) o.y0 = Y; if (Y > o.y1) o.y1 = Y; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const A = X + dx, B = Y + dy, m = B * w + A; if (A >= 0 && B >= 0 && A < w && B < h && k[m] >= prag && !ozn[m]) { ozn[m] = br; st.push(m); } } }
  }
  const ivica = o => o.x0 < 3 || o.y0 < 3 || o.x1 > w - 4 || o.y1 > h - 4, naj = Math.max(0, ...dij.slice(1).filter(o => !ivica(o)).map(o => o.n)); if (naj < 60) return null;
  /* Potpis je najveći dio i sve što je blizu njega, da mrlje i slova dalje na papiru ne uđu */
  const ima = dij.map(() => false); ima[dij.findIndex(o => o && !ivica(o) && o.n === naj)] = true;
  for (let jos = true; jos;) { jos = false; dij.forEach((o, i) => { if (!o || ima[i] || ivica(o) || o.n < Math.max(12, naj * 0.012)) return; const D = Math.max(w, h) / 12; if (dij.some((q, j) => ima[j] && o.x0 - q.x1 < D && q.x0 - o.x1 < D && o.y0 - q.y1 < D / 2 && q.y0 - o.y1 < D / 2)) ima[i] = jos = true; }); }
  const d = dij.filter((_, i) => ima[i]), x0 = Math.max(0, Math.min(...d.map(o => o.x0)) - 4), y0 = Math.max(0, Math.min(...d.map(o => o.y0)) - 4), x1 = Math.min(w, Math.max(...d.map(o => o.x1)) + 5), y1 = Math.min(h, Math.max(...d.map(o => o.y1)) + 5), W = x1 - x0, H = y1 - y0;
  const e = document.createElement('canvas'), y = e.getContext('2d'); e.width = W; e.height = H; const r = y.createImageData(W, H), donji = prag * 0.55;
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const m = (Y + y0) * w + X + x0; let nas = ima[ozn[m]]; if (!nas && !ozn[m]) for (let dy = -1; dy <= 1 && !nas; dy++) for (let dx = -1; dx <= 1; dx++) { const A = X + x0 + dx, B = Y + y0 + dy; if (A >= 0 && B >= 0 && A < w && B < h && ima[ozn[B * w + A]]) { nas = true; break; } }
    const o = (Y * W + X) * 4; r.data[o] = 28; r.data[o + 1] = 62; r.data[o + 2] = 170; r.data[o + 3] = nas ? Math.round(255 * Math.min(1, Math.max(0, (k[m] - donji) / (jak * 0.72 - donji)))) : 0;
  }
  y.putImageData(r, 0, 0); const p = Math.min(1, 760 / W, 380 / H), f = document.createElement('canvas'); f.width = Math.max(1, Math.round(W * p)); f.height = Math.max(1, Math.round(H * p)); const v = f.getContext('2d'); v.imageSmoothingQuality = 'high'; v.drawImage(e, 0, 0, f.width, f.height); return f.toDataURL('image/png');
}
function formaPotpis(greska) {
  const p = potpisImg();
  otvori(`<div class="f mojp"><div><h2>Moj potpis</h2><p>${p ? 'Ovako se štampa na tvom mjestu, uz „Odgovorno lice za građenje“.' : 'Potpiši se na čist bijeli papir i uslikaj ga izbliza, bez sjene. Na PDF-u će biti plave boje.'}</p></div>${greska ? `<p class="bad" role="alert">${greska}</p>` : ''}${p ? `<div class="ppo"><img src="${p}" alt="Moj potpis"></div><button class="duo2" role="checkbox" aria-checked="${potpisSvuda()}" data-a="potpissvuda"><span class="box"></span><span class="g">Stavi ga na svaki PDF i Excel<small>Bez toga je samo na građevinskom dnevniku.</small></span></button>` : ''}${N && N.photo ? `<div class="row"><button data-a="potpisslika">Iz galerije</button><button data-a="potpisslika" data-kam="1"${p ? '' : ' class="pri"'}>Uslikaj${p ? ' novi' : ' potpis'}</button></div>` : ''}${p ? '<button data-a="potpisbrisi">Ukloni potpis</button>' : ''}<button class="dno" data-a="zatvori">Zatvori</button></div>`);
}
/* Prvo se vidi kako izgleda, pa se tek onda čuva */
async function stigaoPotpis(id, okret = 0) {
  toast('Obrađujem potpis…'); const sl = await ucitajSliku(id), img = sl && izvadiPotpis(sl, okret); $('#toast').hidden = true;
  cimMoze(() => {
    if (!img && !okret) return formaPotpis('Potpis se ne vidi dovoljno. Uslikaj ga ponovo, izbliza i na čistom bijelom papiru.');
    otvori(`<div class="f mojp"><div><h2>Da li je potpis dobar?</h2><p class="m">Ako fali dio linije ili ima mrlja, uslikaj ponovo.</p></div><div class="ppo">${img ? `<img src="${img}" alt="Moj potpis">` : ''}</div><button id="okr">Okreni</button><div class="row"><button data-a="potpisslika" data-kam="1">Uslikaj ponovo</button><button class="pri" id="da">Dobar je</button></div><button data-a="zatvori">Odustani</button></div>`);
    $('#okr').onclick = () => { stigaoPotpis(id, (okret + 1) % 4); }; $('#da').onclick = () => { if (!img) return; saVracanjem('Potpis je sačuvan i stavlja se na PDF.', () => { S.mojPotpis = { ...(S.mojPotpis || {}), img }; }); formaPotpis(); };
  });
}
Object.assign(LISTOVI_A, {
  mojpotpis() { sacuvajDanas(); if (dlg.open) zavrsi(); formaPotpis(); }, potpisslika(b) { uzmiSliku({ sta: 'mp' }, !!b.dataset.kam); },
  potpissvuda() { izmjena(() => { S.mojPotpis = { ...(S.mojPotpis || {}), svuda: !potpisSvuda() }; }); formaPotpis(); }, potpisbrisi() { saVracanjem('Potpis je uklonjen.', () => { S.mojPotpis = { ...(S.mojPotpis || {}), img: '' }; }); formaPotpis(); }
});
