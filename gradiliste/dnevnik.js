'use strict';
/* Uz dnevnik radova: slike, vrijeme, urađene količine, prijem materijala, PDF, i ko je radio na kojem poslu. Učitava se prije app.js.
   U mjesecu: dnevnikSlike:{'27': [id slike]}, vrijeme:{'27': {t: '4 do 9 °C, kiša 12 mm', sam: true ako je upisano rukom}}, posao:{'27': {idRadnika: idPosla}}.
   S.kolicine: [{id, dan:'2027-01-05', opis, jm, kol, faza (ako je stavka iz predmjera), i mjere, vidi knjiga.js}]. S.prijem: [{id, dan, sta, kol, jm, firma, broj: otpremnice, slika}]. S.poslovi: [{id, ime, arhiva}].
   S.slikaZa: {id, sta: 'dn'|'di'|'pr', ...} čemu pripada slika koja se upravo pravi; Android za to vrijeme može ugasiti aplikaciju. */
const DJM = { m3: 'm³', m2: 'm²', "m'": 'm' }, cjm = t => { const s = t.trim(); return DJM[s.toLowerCase()] || s; };
const danK = (k, d) => `${k}-${p2(d)}`, kolJ = (n, jm) => `${kolicina(n)}\u00a0${esc(jm)}`;

/* ---- Slike ---- */
function uzmiSliku(za, kamera) {
  sacuvajDanas(); const id = (za.sta === 'bs' ? 'fak' : '') + noviId(); S.slikaZa = { ...za, id }; if (!save()) return;
  drugaApp().photo(id, kamera);
}
/* Vraća false ako slika nije tražena odavde */
function stiglaSlika(id, ok) {
  const z = S.slikaZa; if (!z || (id && id !== z.id)) return false;
  delete S.slikaZa; if (!ok || !id) { save(); toast('Slika nije sačuvana. Pokušaj ponovo.'); return true; }
  if (z.sta === 'dn') { const m = mjW(z.k), s = m.dnevnikSlike = m.dnevnikSlike || {}; (s[z.dan] = s[z.dan] || []).push(id); save(); crtajDnp(); osvjeziZvonce(); return true; }
  if (z.sta === 'pc') { const v = S.vozila.find(x => x.id === z.vozilo); if (v) v.plocica = id; save(); if (v && (!dlg.open || dlg.querySelector(`[data-serija="${z.vozilo}"]`))) formaSerija(z.vozilo, z.n || '', true); return true; }
  if (z.sta === 'bs') { stiglaStranaBanke(z, id); return true; }
  if (z.sta === 'vs') { stiglaSlikaV(z, id); return true; }
  if (z.sta === 'ko') { const q = (S.kolicine || []).find(x => x.id === z.ref); if (q) q.slika = id; save(); if (q && (!dlg.open || dlg.querySelector(`[data-ko="${z.ref}"]`))) formaKolicina(q, true); return true; }
  if (z.sta === 'mp') { save(); stigaoPotpis(id); return true; }
  if (z.sta === 'pl') { const l = jeList(z.dan); if (l && l.pot) (l.slike = l.slike || []).push(id); save(); if (l && (!dlg.open || dlg.querySelector('.potd'))) formaPotpisan(z.dan); return true; }
  const o = z.sta === 'pr' ? (S.prijem || []).find(x => x.id === z.ref) : ((S.vozila.find(v => v.id === z.vozilo) || {}).dijelovi || []).find(x => x.id === z.ref); if (o) o.slika = id; save();
  if (o && (!dlg.open || dlg.querySelector(`[data-${z.sta}="${z.ref}"]`))) { if (z.sta === 'pr') formaPrijem(z.ref); else formaDio(z.vozilo, z.ref); } return true;
}
const slikeEvidencije = () => [...Object.values(S.mjeseci).flatMap(m => Object.values(m.dnevnikSlike || {}).flat()), ...(S.prijem || []).map(p => p.slika), ...(S.kolicine || []).map(q => q.slika), ...S.vozila.flatMap(v => (v.dijelovi || []).map(d => d.slika)), ...S.vozila.map(v => v.plocica), ...S.vozila.flatMap(v => slikeV(v).map(x => x.id)), ...slikeListova(), ...((S.bankaSl || {}).slike || []), (S.slikaZa || {}).id];

/* ---- Vrijeme po danima, iz iste prognoze kao i najave padavina (Vrijeme.java) ---- */
const opisVremena = b => [b.min === b.max ? `${b.min} °C` : `${b.min} do ${b.max} °C`, b.kisa >= 1 ? `kiša ${b.kisa} mm` : '', b.snijeg >= 1 ? `snijeg ${b.snijeg} cm` : '', b.kisa < 1 && b.snijeg < 1 ? 'bez padavina' : ''].filter(Boolean).join(', ');
function vrijemeBilo() { try { return JSON.parse(N.weather()).bilo.filter(b => praviDan(b.dan) && [b.min, b.max, b.kisa, b.snijeg].every(Number.isFinite)); } catch (e) { return []; } }
function zapisiVrijeme() {
  if (losi || JAVNA) return; let novo = false;
  for (const b of vrijemeBilo()) { const k = b.dan.slice(0, 7), d = +b.dan.slice(8), t = opisVremena(b), m = mj(k), ima = (m.vrijeme || {})[d]; if (b.dan > danasIso() || (jeList(b.dan) || {}).st || (ima && (ima.sam || ima.t === t)) || !((m.dnevnik || {})[d] || ljudiDan(d, k))) continue; const w = mjW(k); (w.vrijeme = w.vrijeme || {})[d] = { t }; novo = true; }
  if (novo) save();
}
const vrijemeDana = (k, d) => { const v = (mj(k).vrijeme || {})[d]; if (v) return v.t; const b = JAVNA ? null : vrijemeBilo().find(x => x.dan === danK(k, d)); return b && b.dan <= danasIso() ? opisVremena(b) : ''; };

/* ---- Dio ispod teksta: vrijeme, slike, količine i prijem za taj dan ---- */
const dnp = (k, d) => `<div class="dnp f" data-k="${k}" data-d="${d}">${dioDana(k, d)}</div>`;
function dioDana(k, d) {
  const sl = (mj(k).dnevnikSlike || {})[d] || [], v = vrijemeDana(k, d), i = danK(k, d), q = (S.kolicine || []).filter(x => x.dan === i), p = (S.prijem || []).filter(x => x.dan === i), D = `data-k="${k}" data-d="${d}"`;
  return `${pitanjeNeradni(k, d)}${sl.length ? `<div class="sls">${sl.map((s, n) => `<button type="button" class="sl" data-a="dnslika" ${D} data-id="${s}" aria-label="Slika ${n + 1}"><img src="racun/${s}.jpg" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
    ${N && N.photo ? `<div class="row"><button type="button" data-a="dnuslikaj" ${D} data-v="1">Uslikaj radove</button><button type="button" data-a="dnuslikaj" ${D}>Iz galerije</button></div>` : ''}
    <button type="button" class="who li" data-a="dnvrijeme" ${D}><span class="g"><small>Vrijeme</small>${v ? esc(v) : 'Upiši kakvo je bilo vrijeme'}</span></button>
    ${dioPolja(k, d)}<div class="pst f">${dioStavke(k, d)}</div>${q.map(x => `<button type="button" class="who li num" data-a="kolicinaE" data-id="${x.id}"><span class="g"><small>Urađeno</small>${esc(x.opis)}</span><b>${kolJ(x.kol, x.jm)}</b></button>`).join('')}${p.map(x => `<button type="button" class="who li num" data-a="prijemE" data-id="${x.id}"><span class="g"><small>Primljeno${x.firma ? `, ${esc(x.firma)}` : ''}</small>${esc(x.sta)}</span><b>${kolJ(x.kol, x.jm)}</b></button>`).join('')}
    <div class="row"><button type="button" data-a="kolicinaE" data-v="${i}">Upiši količinu</button><button type="button" data-a="prijemE" data-v="${i}">Primljen materijal</button></div>${dioIzvjestaj(k, d)}${dioLista(k, d)}`;
}
const crtajDnp = () => document.querySelectorAll('.dnp').forEach(e => { e.innerHTML = dioDana(e.dataset.k, +e.dataset.d); });
/* Prozor otvoren iz dnevnika za neki dan vraća se na njega. Tekst je do tada već sačuvan. */
let natrag = null;
const izDnevnika = b => { const e = b.closest('.dnp'); natrag = e && dlg.open && dlg.querySelector('.dne') ? +e.dataset.d : null; if (natrag) zavrsi(); else sacuvajDanas(); };
const vratiSe = () => { const d = natrag; natrag = null; if (d) formaDnevnik(d, true, true); else zatvori(); };
const NAZAD = '<button type="button" data-a="evnazad">Nazad</button>';
function formaVrijeme(k, d) {
  otvori(`<form novalidate><h2>Vrijeme, ${danNaziv(d)}</h2><label>Kakvo je bilo<input name="t" maxlength="120" autocomplete="off" value="${esc(vrijemeDana(k, d))}" placeholder="npr. sunčano, 5 do 12 °C"></label>${JAVNA ? '' : '<p class="m">Upisuje se samo, prema prognozi sa Yr-a za Tjentište. Ako je bilo drugačije, ispravi.</p>'}<button class="pri">Sačuvaj</button>${NAZAD}</form>`, f => {
    const t = f.t.value.trim(); izmjena(() => { const m = mjW(k); m.vrijeme = m.vrijeme || {}; if (t) m.vrijeme[d] = { t, sam: true }; else delete m.vrijeme[d]; }); vratiSe();
  });
}

/* ---- Urađene količine ---- */
const sifraQ = x => `${x.faza || ''}|${x.opis}|${x.jm}`;
/* Stavke predmjera; iste se sabiraju */
function stavkeZbir() { const m = new Map(); for (const s of stavkeSve()) { const k = sifraQ(s), x = m.get(k); const ug = s.pred ?? s.kol; if (x) { x.kol = r2(x.kol + s.kol); x.ug = r2(x.ug + ug); if (s.br && !x.broj.split(', ').includes(s.br)) x.broj += (x.broj ? ', ' : '') + s.br; } else m.set(k, { faza: s.faza, opis: s.opis, jm: s.jm, kol: s.kol, ug, broj: s.br || '', kat: PREDMJER.kat(s), odj: s.odj || '' }); } return m; }
const golo = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
function formaKolicina(x, mjere, napomena) {
  const nov = !x.id, st = [...stavkeZbir().values()].map(s => ({ ...s, g: golo(`${s.faza || ''} ${s.opis}`) })); let izb = x.faza ? { faza: x.faza, opis: x.opis, jm: x.jm } : null;
  otvori(`<form novalidate class="kol" data-ko="${x.id || ''}"><h2${x.opis ? ' tabindex="-1" autofocus' : ''}>${nov ? 'Šta je urađeno' : 'Urađena količina'}</h2>${napomena ? `<p class="m" role="status">${napomena}</p>` : ''}<label>${st.length ? 'Stavka iz predmjera ili svoj naziv' : 'Naziv posla'}<textarea name="o" rows="2" maxlength="400" autocapitalize="sentences" placeholder="npr. iskop">${esc(x.opis || '')}</textarea></label><p class="m num" id="izb"></p><div id="pred" class="pred"></div>
    <div class="dvije"><label>Količina<input name="k" inputmode="decimal" autocomplete="off" maxlength="12" value="${x.kol == null ? '' : kolicina(x.kol).replace(/\./g, '')}"></label><label>Mjera<input name="j" maxlength="10" autocomplete="off" autocapitalize="none" value="${esc(x.jm || '')}" placeholder="m³"></label></div><label>Dan<input name="dan" type="date" value="${x.dan}" max="${danasIso()}"></label>${mjereHtml(x, mjere)}<p class="bad" role="alert"></p>
    <button class="pri">Sačuvaj</button>${nov ? '' : '<button value="x">Obriši</button>'}${NAZAD}</form>`, (f, b) => {
    if (b === 'x') { if (zakljucanDan(x.dan)) return; saVracanjem('Količina je obrisana.', () => { S.kolicine = S.kolicine.filter(y => y.id !== x.id); urediBrojeve(); }); return vratiSe(); }
    const opis = f.o.value.trim().replace(/\s+/g, ' '), jm = cjm(f.j.value), c = citajMjere(f, jm), ra = c.polje ? null : racunMjera(c.mj, jm), kol = ra && ra.kol ? ra.kol : broj(f.k.value), dan = f.dan.value; if (c.polje) { c.polje.focus(); return greska(c.t); } if (ra && ra.fali) return greska(ra.fali); if (!opis) { f.o.focus(); return greska('Upiši šta je urađeno.'); } if (!kol) { f.k.focus(); return greska('Upiši količinu, na primjer 45,5.'); } if (!jm) { f.j.focus(); return greska('Upiši mjeru, na primjer m³.'); }
    if (!ISO.test(dan) || dan > danasIso()) { f.dan.focus(); return greska('Izaberi dan, najkasnije današnji.'); }
    const slika = b === 'bezsl' ? '' : x.slika, y = { id: x.id || noviId(), dan, opis: izb ? izb.opis : opis, jm, kol, ...(izb && izb.jm === jm && izb.faza ? { faza: izb.faza } : {}), ...(c.mj ? { mj: c.mj } : {}), ...(c.gdje ? { gdje: c.gdje } : {}), ...(slika ? { slika } : {}) };
    const isto = x.id && x.dan === dan && x.kol === kol && sifraQ(x) === sifraQ(y); // u potpisan dan mogu se dopisati samo mjere koje daju istu količinu
    if (!isto && x.id && ra && x.dan === dan && sifraQ(x) === sifraQ(y) && (jeList(dan) || {}).pot) return greska(`Po mjerama je ${kolicina(kol)} ${jm}, a na potpisanom listu piše ${kolicina(x.kol)} ${jm}. Provjeri mjere ili ispravi potpisan dan u kartici Dnevnik.`);
    if (!isto && zakljucanDan(x.id && x.dan, dan)) return;
    izmjena(() => { S.kolicine = (S.kolicine || []).filter(z => z.id !== y.id).concat(y); urediBrojeve(); }); if (b === 'bezsl') return formaKolicina(y, true);
    if (b === 'cam' || b === 'gal') { formaKolicina(y, true); return uzmiSliku({ sta: 'ko', ref: y.id }, b === 'cam'); } vratiSe();
  });
  const f = dlg.querySelector('form'), info = () => { const s = izb && st.find(y => sifraQ(y) === sifraQ(izb)), u = s ? uradjeno().get(sifraQ(s)) || 0 : 0; $('#izb').textContent = s ? `${s.faza ? `${s.faza}. ` : ''}U predmjeru ${kolicina(s.kol)} ${s.jm}, upisano ${kolicina(u)}.` : ''; };
  const trazi = () => {
    const w = golo(f.o.value).split(/\s+/).filter(Boolean), l = izb || !w.length || w.join('').length < 2 ? [] : st.filter(s => w.every(y => s.g.includes(y))).slice(0, 8);
    $('#pred').innerHTML = l.map(s => `<button type="button" class="who li" data-i="${st.indexOf(s)}"><span class="g"><small>${esc(s.faza || '')}</small>${esc(s.opis.length > 90 ? s.opis.slice(0, 90) + '…' : s.opis)}</span><b class="num">${esc(s.jm)}</b></button>`).join('');
  };
  f.o.oninput = () => { izb = null; info(); trazi(); }; $('#pred').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; const s = st[b.dataset.i]; izb = { faza: s.faza, opis: s.opis, jm: s.jm }; f.o.value = s.opis.slice(0, 400); f.j.value = s.jm; info(); trazi(); f.dispatchEvent(new Event('mjere')); (f.querySelector('.mjere').open ? f.gdje : f.k).focus(); };
  info(); pratiMjere(f); if (nov && !x.opis) f.o.focus();
}
const uradjeno = () => { const m = new Map(); for (const x of S.kolicine || []) m.set(sifraQ(x), r2((m.get(sifraQ(x)) || 0) + x.kol)); return m; };

/* ---- Prijem materijala ---- */
let prijemK = '';
const prijemM = () => (S.prijem || []).filter(p => p.dan.slice(0, 7) === (prijemK || mk(T.y, T.m))).sort((a, b) => a.dan < b.dan ? 1 : a.dan > b.dan ? -1 : 0);
/* Zbir po dobavljaču i materijalu, da se uporedi s fakturom */
function prijemPoFirmi(l) { const m = new Map(); for (const p of l) { const f = p.firma || 'Bez dobavljača', k = `${p.sta.toLowerCase()}|${p.jm}`, x = m.get(f) || m.set(f, new Map()).get(f), y = x.get(k) || x.set(k, { sta: p.sta, jm: p.jm, kol: 0, n: 0 }).get(k); y.kol = r2(y.kol + p.kol); y.n++; } return [...m].sort((a, b) => a[0].localeCompare(b[0], 'hr')); }
const otpremnica = n => rijec(n, 'isporuka', 'isporuke', 'isporuka');
function vPrijem() {
  const k = prijemK || mk(T.y, T.m), l = prijemM(), y = +k.slice(0, 4), m = k.slice(5) - 1, dalje = k < mk(T.y, T.m), sus = n => { const d = new Date(y, m + n, 1); return mk(d.getFullYear(), d.getMonth()); };
  return `<div class="sec"><button class="pri" data-a="prijemE">Upiši isporuku</button><div class="red3"><button data-a="prijemMj" data-v="${sus(-1)}" aria-label="Prethodni mjesec">‹</button><b>${naziv(k)}.</b><button data-a="prijemMj" data-v="${sus(1)}" aria-label="Sljedeći mjesec"${dalje ? '' : ' disabled'}>›</button></div>${l.length ? '<button data-a="prijemPdf">Preuzmi PDF</button>' : '<p class="m">U ovom mjesecu nema upisanih isporuka. Uslikaj otpremnicu, a na kraju mjeseca uporedi zbir s fakturom dobavljača.</p>'}</div>
    ${prijemPoFirmi(l).map(([f, x]) => `<div class="sec num"><h2>${esc(f)}</h2>${[...x.values()].map(z => `<div class="li prog"><span class="g">${esc(z.sta)}<small>${otpremnica(z.n)}</small></span><b>${kolJ(z.kol, z.jm)}</b></div>`).join('')}</div>`).join('')}
    ${l.length ? `<h2>Sve isporuke</h2><div class="gr">${l.map(p => `<div class="li duo"><button class="who num" data-a="prijemE" data-id="${p.id}"><span class="g">${esc(p.sta)}<small>${dmy(p.dan)}${p.firma ? `, ${esc(p.firma)}` : ''}${p.broj ? `, br. ${esc(p.broj)}` : ''}</small></span><b>${kolJ(p.kol, p.jm)}</b>${p.slika ? `<img class="mala" src="racun/${p.slika}.jpg" alt="" loading="lazy">` : ''}</button></div>`).join('')}</div>` : ''}`;
}
function formaPrijem(id, dan) {
  const x = id ? S.prijem.find(p => p.id === id) : { dan: dan || danasIso(), sta: '', jm: '', firma: '', broj: '', slika: '' }, l = S.prijem || [], jed = a => [...new Set(a.filter(Boolean))].slice(-40).map(v => `<option value="${esc(v)}">`).join('');
  otvori(`<form novalidate data-pr="${id || ''}"><h2>${id ? 'Isporuka' : 'Nova isporuka'}</h2><label>Šta je stiglo<input name="s" maxlength="100" autocomplete="off" autocapitalize="sentences" list="ls" value="${esc(x.sta)}" placeholder="npr. beton C30/37"></label><datalist id="ls">${jed(l.map(p => p.sta))}</datalist><div class="dvije"><label>Količina<input name="k" inputmode="decimal" autocomplete="off" maxlength="12" value="${x.kol == null ? '' : fmt(x.kol)}"></label><label>Mjera<input name="j" maxlength="10" autocomplete="off" autocapitalize="none" value="${esc(x.jm)}" placeholder="m³"></label></div>
    <label>Dobavljač<input name="f" maxlength="80" autocomplete="off" list="lf" value="${esc(x.firma || '')}"></label><datalist id="lf">${jed([...l.map(p => p.firma), ...(S.firme || []).map(p => p.ime)])}</datalist><label>Broj otpremnice<input name="b" maxlength="40" autocomplete="off" value="${esc(x.broj || '')}"></label><label>Dan<input name="dan" type="date" value="${x.dan}" max="${danasIso()}"></label>
    ${x.slika ? `<img class="rac" src="racun/${x.slika}.jpg" alt="Otpremnica">` : ''}${N && N.photo ? `<div class="row"><button value="cam">${x.slika ? 'Uslikaj ponovo' : 'Uslikaj otpremnicu'}</button><button value="gal">Iz galerije</button></div>` : ''}<p class="bad" role="alert"></p><button class="pri">Sačuvaj</button>${id ? '<button value="x">Obriši</button>' : ''}${NAZAD}</form>`, (f, b) => {
    if (b === 'x') { if (zakljucanDan(x.dan)) return; saVracanjem(`${x.sta}: isporuka je obrisana.`, () => { S.prijem = S.prijem.filter(p => p.id !== id); }); return vratiSe(); }
    const sta = f.s.value.trim().replace(/\s+/g, ' '), kol = broj(f.k.value), jm = cjm(f.j.value), d = f.dan.value; if (!sta) { f.s.focus(); return greska('Upiši šta je stiglo.'); } if (!kol) { f.k.focus(); return greska('Upiši količinu, na primjer 7,5.'); } if (!jm) { f.j.focus(); return greska('Upiši mjeru, na primjer m³ ili t.'); } if (!ISO.test(d) || d > danasIso()) { f.dan.focus(); return greska('Izaberi dan, najkasnije današnji.'); }
    if (zakljucanDan(id && x.dan, d)) return;
    const y = { id: id || noviId(), dan: d, sta, kol, jm, firma: f.f.value.trim(), broj: f.b.value.trim(), slika: x.slika || '' }; izmjena(() => { S.prijem = (S.prijem || []).filter(p => p.id !== y.id).concat(y); });
    if (b === 'cam' || b === 'gal') { formaPrijem(y.id); return uzmiSliku({ sta: 'pr', ref: y.id }, b === 'cam'); } vratiSe();
  }); if (!id) dlg.querySelector('input').focus();
}

/* ---- PDF ---- */
const ucitajSliku = id => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `racun/${id}.jpg`; });
async function dnevnikPdf(k, dani, ime) {
  const m = mj(k), y = +k.slice(0, 4), q = k.slice(5) - 1, blokovi = []; toast('Pravim PDF…');
  for (const d of dani) {
    const i = danK(k, d), sl = (await Promise.all(((m.dnevnikSlike || {})[d] || []).map(ucitajSliku))).filter(Boolean), v = vrijemeDana(k, d), t = (m.dnevnik || {})[d], ur = (S.kolicine || []).filter(x => x.dan === i), pr = (S.prijem || []).filter(x => x.dan === i);
    blokovi.push({ v: 'h', t: `${d}. ${MJ[q].toLowerCase()} ${y}., ${DAN[new Date(y, q, d).getDay()]}` }, { v: 'p', t: `Na poslu: ${naDanu(d, k)}${v ? `. Vrijeme: ${v}` : ''}` }, { v: 'p', t: t || 'Nije upisano šta se radilo.' });
    if (ur.length) blokovi.push({ v: 'h2', t: 'Urađene količine' }, ...ur.map((x, n) => ({ v: 'red', br: `${n + 1}.`, t: x.opis, kol: kolicina(x.kol), jm: x.jm }))); if (pr.length) blokovi.push({ v: 'h2', t: 'Primljen materijal' }, ...pr.map((x, n) => ({ v: 'red', br: `${n + 1}.`, t: x.sta, s: [x.firma, x.broj && `otpremnica ${x.broj}`].filter(Boolean).join(', '), kol: kolicina(x.kol), jm: x.jm })));
    if (sl.length) blokovi.push({ v: 'sl', slike: sl });
  }
  await izdajPdf({ ...zaglavljePdf('Dnevnik radova'), blokovi }, ime);
}

/* ---- Dnevnik za štampu: A4, za svaki dan poseban list (lice i naličje), s mjestom za ovjeru. S.obrazac: podaci o objektu i licima.
   Sastavljen je po Zakonu o uređenju prostora i građenju RS: dnevnik vodi izvođač (čl. 117. i 139), nadzorni organ ga potpisuje i u njega upisuje primjedbe (čl. 119).
   Zakon ne opisuje izgled lista, a eventualni pravilnik nije nađen, pa ovo nije zvanični obrazac. ---- */
const OBRAZAC = [['objekat', 'Objekat', 'npr. put, dionica od – do'], ['investitor', 'Investitor', ''], ['izvodjac', 'Izvođač', 'naziv firme i sjedište'], ['ugovor', 'Ugovor o građenju', 'broj i datum'], ['dozvola', 'Građevinska dozvola', 'broj, datum i organ'], ['odgovorno', 'Odgovorno lice za građenje', 'ime i prezime'], ['licenca', 'Broj licence odgovornog lica', ''], ['nadzor', 'Nadzorni organ', 'ime i prezime ili firma'], ['licencan', 'Broj licence nadzornog organa', '']];
const obrazac = () => { if (jeObjekat(S.obrazac)) return S.obrazac; const nadji = r => { const x = osnovni().find(p => r.test(p[0])); return x ? x[1] : ''; }; return { objekat: naslovTrase(), investitor: nadji(/investitor|naručilac/i), izvodjac: nadji(/izvođač/i), ugovor: nadji(/ugovor/i), dozvola: nadji(/dozvol/i), nadzor: nadji(/nadzor/i) }; };
function formaStampa() {
  const k = mk(), n = daniDnevnika(k).length, danas = k === mk(T.y, T.m) && daniDnevnika(k).includes(T.d);
  otvori(`<div class="f"><div><h2>Dnevnik za štampu</h2><p>A4, za svaki dan jedan list: naprijed podaci i radovi, pozadi količine, materijal, slike, primjedbe nadzora i mjesto za potpise i pečat.</p></div><button class="pri num" data-a="dnlist">${naziv(k)}., ${rijec(n + 1, 'list', 'lista', 'listova')} s naslovnim</button>${danas ? `<button data-a="dnlist" data-v="${T.d}">Samo današnji list</button>` : ''}<div class="row"><button data-a="dnobrazac">Podaci na obrascu</button><button data-a="mojpotpis">Moj potpis${potpisImg() ? ' ✓' : ''}</button></div>${Object.keys(S.listovi || {}).length ? '<button data-a="potpisi">Potpisivanje listova</button>' : ''}<p class="m">Listovi imaju redni broj kroz cijelo gradilište. U štampaču izaberi: dvostrano, okretanje po dužoj ivici, stvarna veličina. Po zakonu RS dnevnik vodi izvođač, a potpisuje ga nadzor. Ovo nije zvanični obrazac, pa prije upotrebe pitaj nadzornog organa da li mu odgovara.</p><button data-a="zatvori">Zatvori</button></div>`);
}
function formaObrazac(knj) {
  const o = obrazac();
  otvori(`<form novalidate><div><h2>Podaci na obrascu</h2><p class="m">Štampaju se na svakom listu. Ako nešto ostaviš prazno, ostaje crta da se upiše rukom.</p></div>${OBRAZAC.map(([id, n, p]) => `<label>${n}<input name="${id}" maxlength="140" autocomplete="off" value="${esc(o[id] || '')}"${p ? ` placeholder="${p}"` : ''}></label>`).join('')}${Object.keys(S.listovi || {}).length ? '' : `<div class="dvije"><label>Broj prvog lista<input name="prvi" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(o.prvi || '1')}"></label><label>Vodi se od<input type="date" name="od" value="${esc(o.od || '')}" max="${danasIso()}"></label></div><p class="m">Ako si dio dnevnika već vodio na papiru, upiši sljedeći broj lista i dan od kojeg ga nastavljaš ovdje.</p>`}<p class="bad" role="alert"></p><div class="row"><button type="button" data-a="${knj ? 'zatvori' : 'dnstampa'}">Nazad</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const prvi = f.prvi ? f.prvi.value.trim() : o.prvi || '', od = f.od ? f.od.value : o.od || ''; if (prvi && !/^[1-9]\d{0,3}$/.test(prvi)) { f.prvi.focus(); return greska('Broj lista upiši kao cijeli broj, na primjer 1.'); }
    izmjena(() => { S.obrazac = Object.fromEntries(OBRAZAC.map(([id]) => [id, f[id].value.trim().replace(/\s+/g, ' ')])); if (prvi > 1) S.obrazac.prvi = prvi; if (ISO.test(od)) S.obrazac.od = od; }); if (knj) { zatvori(); toast('Podaci su sačuvani.'); } else formaStampa();
  });
}

/* ---- Ko je radio na kojem poslu, i koliko je koji posao koštao ---- */
const poslovi = () => (S.poslovi || []).filter(p => !p.arhiva).sort(poImenu), posao = id => (S.poslovi || []).find(p => p.id === id) || { ime: 'Obrisan posao' };
function zadnjiPosao(id, k, d) { const svi = Object.entries(S.mjeseci).filter(([x]) => x <= k).sort((a, b) => a[0] < b[0] ? 1 : -1).slice(0, 2); for (const [x, m] of svi) { const l = Object.keys(m.posao || {}).map(Number).filter(n => (x < k || n <= d) && id in m.posao[n]).sort((a, b) => b - a); if (l.length) return m.posao[l[0]][id]; } return ''; }
function dugmePosao() { return ljudiDan(cur.d) && !neradni(cur.d) ? `<button data-a="kosta">Ko radi na kojem poslu${Object.keys((mj().posao || {})[cur.d] || {}).length ? ' ✓' : ''}</button>` : ''; }
function formaPosao() {
  const k = mk(), d = cur.d, tu = spisak().filter(r => r.id in (mj().dani[d] || {})), ima = (mj().posao || {})[d] || {}, l = poslovi(), op = v => `<option value="">Nije izabrano</option>${l.map(p => opcija(v, p.id, p.ime)).join('')}`, ako = id => id in ima ? ima[id] : zadnjiPosao(id, k, d);
  otvori(`<form novalidate><div><h2>Ko radi na kojem poslu</h2><p class="m">${danNaziv(d)}. Ponuđeno je isto kao zadnji put.</p></div><div class="novip"><label>Novi posao<input name="n" maxlength="60" autocomplete="off" autocapitalize="sentences" placeholder="npr. potporni zid"></label><button value="n">Dodaj posao</button></div>
    ${l.length ? `<label>Svima isto<select id="svi">${op('')}</select></label><div>${tu.map(r => `<label class="lp"><span>${esc(r.ime)}</span><select name="p_${r.id}">${op(ako(r.id))}</select></label>`).join('')}</div>` : ''}<p class="bad" role="alert"></p>${l.length ? '<button class="pri" value="s">Sačuvaj</button><details><summary>Obriši posao sa spiska</summary><div>' + l.map(p => `<button value="x${p.id}">${esc(p.ime)}</button>`).join('') + '</div></details>' : ''}<button type="button" data-a="zatvori">Zatvori</button></form>`, (f, b) => {
    const uzmi = () => { const o = {}; for (const r of tu) { const e = f['p_' + r.id]; if (e && e.value) o[r.id] = e.value; } return o; }, pisi = o => { const m = mjW(k); m.posao = m.posao || {}; if (Object.keys(o).length) m.posao[d] = o; else delete m.posao[d]; };
    if (b[0] === 'x') { const id = b.slice(1); izmjena(() => { posao(id).arhiva = true; }); return formaPosao(); }
    if (b !== 's' && (b === 'n' || !l.length || f.n.value.trim())) { const ime = f.n.value.trim().replace(/\s+/g, ' '); if (!ime) { f.n.focus(); return greska('Upiši naziv posla.'); } izmjena(() => { if (l.length) pisi(uzmi()); const s = (S.poslovi || []).find(p => p.ime.toLowerCase() === ime.toLowerCase()); if (s) delete s.arhiva; else S.poslovi = (S.poslovi || []).concat({ id: noviId(), ime }); }); return formaPosao(); }
    zatvori(); izmjena(() => pisi(uzmi())); toast('Sačuvano.');
  });
  const s = $('#svi'); if (s) s.onchange = () => { if (s.value) dlg.querySelectorAll('[name^=p_]').forEach(e => { e.value = s.value; }); };
}
/* Zarada svakog radnika u mjesecu dijeli se po danima prema satima (fiksna plata isto tako, a ako sati nema, po danima) */
function poPoslovima(k = mk()) {
  const m = mj(k), o = new Map(), dodaj = (id, h, n) => { const x = o.get(id) || o.set(id, { id, sati: 0, novac: 0 }).get(id); x.sati += h; x.novac += n; };
  for (const r of obracun(k)) {
    const l = Object.entries(m.dani).filter(([, x]) => r.id in x).map(([d, x]) => [d, x[r.id] || 0]), uk = l.reduce((s, x) => s + x[1], 0), zar = r.zar || 0; if (!l.length) { if (zar) dodaj('', 0, zar); continue; }
    for (const [d, h] of l) dodaj((m.posao || {})[d] && m.posao[d][r.id] || '', h, zar * (uk ? h / uk : 1 / l.length));
  }
  return [...o.values()].map(x => ({ ...x, sati: r2(x.sati), novac: r2(x.novac), ime: x.id ? posao(x.id).ime : 'Nije raspoređeno' })).filter(x => x.sati || x.novac).sort((a, b) => !a.id - !b.id || b.novac - a.novac);
}
function dioPoslovi(k = mk()) {
  if (!Object.keys(mj(k).posao || {}).length) return ''; const l = poPoslovima(k), V = esc(S.valuta);
  return `<div class="sec num"><h2>Rad po vrsti posla</h2>${l.map(x => `<div class="li prog"><span class="g">${esc(x.ime)}<small>${fmt(x.sati)} h</small></span><b>${iznos(x.novac)} ${V}</b></div>`).join('')}<p class="m">Zarada radnika podijeljena po satima na svakom poslu, bez materijala i goriva.</p></div>`;
}

const DNEVNIK_A = {
  evnazad() { vratiSe(); }, dnuslikaj(b) { uzmiSliku({ sta: 'dn', k: b.dataset.k, dan: +b.dataset.d }, !!b.dataset.v); }, dnvrijeme(b) { izDnevnika(b); formaVrijeme(b.dataset.k, +b.dataset.d); },
  dnslika(b) { izDnevnika(b); const { k, d, id } = b.dataset; otvori(`<div class="f"><h2>${danNaziv(+d)}</h2><img class="rac" src="racun/${id}.jpg" alt="Slika radova">${N && N.share ? `<button data-a="dnpodijeli" data-id="${id}">Pošalji sliku</button>` : ''}<button data-a="dnobrisi" data-k="${k}" data-d="${d}" data-id="${id}">Obriši sliku</button><button class="pri dno" data-a="evnazad">Nazad</button></div>`); },
  dnpodijeli(b) { drugaApp().share(`content://app.gradiliste.sati.slike/${b.dataset.id}.jpg`, 'image/jpeg'); },
  dnobrisi(b) { const { k, d, id } = b.dataset; saVracanjem('Slika je obrisana iz dnevnika.', () => { const s = mjW(k).dnevnikSlike; s[d] = s[d].filter(x => x !== id); if (!s[d].length) delete s[d]; }); vratiSe(); },
  kolicinaE(b) { const { id, v, br, mjere } = b.dataset, l = br && listoviKnjige().find(([, o]) => o.br === +br), s = l && stavkaK(l[0]); izDnevnika(b); formaKolicina(id ? S.kolicine.find(x => x.id === id) : { dan: v || danasIso(), ...(s ? { opis: s.opis, jm: s.jm, ...(s.faza ? { faza: s.faza } : {}) } : {}) }, !!mjere); },
  prijemE(b) { izDnevnika(b); formaPrijem(b.dataset.id, b.dataset.v); }, prijemMj(b) { prijemK = b.dataset.v; render(); }, kosta() { formaPosao(); },
  dnstampa() { sacuvajDanas(); if (dlg.open) zavrsi(); formaStampa(); }, dnobrazac() { formaObrazac(); }, dnlist(b) { const d = +b.dataset.v || 0; zatvori(); return stampaj(mk(), d); },
  dnlistdan() { const d = +dlg.querySelector('.dne').dan.value; zavrsi(); zatvori(); return stampaj(mk(), d); },
  dnpdf() { sacuvajDanas(); const k = mk(), m = mj(k), l = Array.from({ length: dana() }, (_, i) => i + 1).filter(d => (m.dnevnik || {})[d] || (m.dnevnikSlike || {})[d]); return dnevnikPdf(k, l, `Dnevnik radova ${naziv(k)}`); },
  dnpdfdan() { const f = dlg.querySelector('.dne'), d = f ? +f.dan.value : cur.d; if (f) { zavrsi(); zatvori(); } else sacuvajDanas(); return dnevnikPdf(mk(), [d], `Dnevnik radova ${d}.${cur.m + 1}.${cur.y}`); },
  kolicinePdf() { const st = stavkeZbir(); izdajPdf({ ...zaglavljePdf('Urađene količine'), blokovi: [...uradjeno()].map(([k, n], i) => { const s = st.get(k), x = S.kolicine.find(y => sifraQ(y) === k); return { v: 'red', br: `${i + 1}.`, t: x.opis, s: [x.faza, s ? `predmjer ${kolicina(s.kol)} ${s.jm}, ${n > s.kol ? 'više za' : 'ostalo'} ${kolicina(Math.abs(s.kol - n))} ${s.jm}` : ''].filter(Boolean).join(', '), kol: kolicina(n), jm: x.jm }; }) }, 'Urađene količine'); },
  prijemPdf() { const l = prijemM(), k = prijemK || mk(T.y, T.m); izdajPdf({ ...zaglavljePdf(`Prijem materijala, ${naziv(k).toLowerCase()}.`), blokovi: prijemPoFirmi(l).flatMap(([f, x]) => [{ v: 'h', t: f }, ...[...l].reverse().filter(p => (p.firma || 'Bez dobavljača') === f).map((p, i) => ({ v: 'red', br: `${i + 1}.`, t: p.sta, s: `${dmy(p.dan)}${p.broj ? `, otpremnica ${p.broj}` : ''}`, kol: kolicina(p.kol), jm: p.jm })), ...[...x.values()].map(z => ({ v: 'uk', t: `Ukupno ${z.sta}`, kol: `${kolicina(z.kol)} ${z.jm}` }))]) }, `Prijem materijala ${naziv(k)}`); }
};
