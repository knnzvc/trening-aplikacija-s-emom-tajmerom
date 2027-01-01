'use strict';
/* Narudžbe betona i betonara. Učitava se prije app.js. Rukovalac na betonari ima aplikaciju Бетонара (folder betonara/): dobija narudžbe, a odgovori i
   poslati mikseri stižu ovamo sami, istim putem kao gorivo (Veza.java), ali s posebnom tajnom.
   S.beton: {veza: {url, tajna, radi}, nar: [{id, dan, sat: '08:00', klasa, rec: id iz recepti.js ili '', kol (m³), gdje, nap, izm: broj izmjene, otkazano}],
     st: {telefon: {t: vrijeme slanja, l: [{id, izm, vidjeno, stanje: 'da'|'ne'|'', razlog, kad, gotovo, mik: [{id, kol, mikser, broj, t, obrisano}]}]}},
     up: {idMiksera: potpis} šta je od isporuka upisano u prijem materijala, dog: [{k, nar, naslov, tekst, t}] zadnja javljanja, poslato: vrijeme zadnje objave} */
const beton = () => S.beton || { nar: [], st: {}, up: {}, dog: [], poslato: 0 }, betonW = () => S.beton = S.beton || beton();
const betonVeza = () => !losi && N && N.betonUzmi && beton().veza || null, SATN = /^([01]\d|2[0-3]):[0-5]\d$/, satB = s => s.replace(/^0/, '');
const narB = id => beton().nar.find(n => n.id === id);
const ispravanOdgovor = x => jeObjekat(x) && ID.test(x.id) && Number.isInteger(x.izm) && Array.isArray(x.mik) && x.mik.length <= 200 && x.mik.every(m => m && ID.test(m.id) && Number.isFinite(m.kol) && m.kol > 0 && m.kol <= 50 && Number.isFinite(m.t) && ['mikser', 'broj'].every(p => m[p] == null || (typeof m[p] === 'string' && m[p].length <= 60)));
const ispravnaBetonara = d => jeObjekat(d) && d.gradiliste === 'betonara' && typeof d.uredjaj === 'string' && ID.test(d.uredjaj) && Number.isFinite(d.vrijeme) && Array.isArray(d.st) && d.st.length <= 2000 && d.st.every(ispravanOdgovor);
/* Zove ga ucitaj() u app.js; što nije ispravno kreće ispočetka */
function urediBeton(x) {
  if (!('beton' in x)) return; const b = x.beton; if (!jeObjekat(b)) { delete x.beton; return; }
  b.nar = (Array.isArray(b.nar) ? b.nar : []).filter(n => jeObjekat(n) && ID.test(n.id) && ISO.test(n.dan) && SATN.test(n.sat) && typeof n.klasa === 'string' && n.kol > 0 && Number.isFinite(n.kol) && Number.isInteger(n.izm)).map(n => ({ ...n, gdje: String(n.gdje || ''), nap: String(n.nap || ''), rec: String(n.rec || '') }));
  for (const k of ['st', 'up']) if (!jeObjekat(b[k])) b[k] = {}; if (!Array.isArray(b.dog)) b.dog = []; b.dog = b.dog.filter(o => o && typeof o.k === 'string' && typeof o.naslov === 'string' && typeof o.tekst === 'string' && Number.isFinite(o.t));
  for (const t in b.st) if (!(ID.test(t) && jeObjekat(b.st[t]) && Number.isFinite(b.st[t].t) && Array.isArray(b.st[t].l) && b.st[t].l.every(ispravanOdgovor))) delete b.st[t];
  if (!vezaOk(b.veza)) delete b.veza; if (!Number.isFinite(b.poslato)) b.poslato = 0;
}
/* Šta je betonara odgovorila na narudžbu, zbirno sa svih njenih telefona. Odgovor na raniju verziju narudžbe ne važi, a poslati mikseri važe uvijek. */
function odgovor(n) {
  const l = Object.values(beton().st).sort((a, b) => a.t - b.t).flatMap(s => s.l.filter(x => x.id === n.id)), sad = l.filter(x => x.izm >= n.izm), m = new Map(); for (const x of l) for (const y of x.mik) m.set(y.id, { ...y, obrisano: y.obrisano || (m.get(y.id) || {}).obrisano });
  const mik = [...m.values()].filter(y => !y.obrisano).sort((a, b) => a.t - b.t), odg = sad.filter(x => x.stanje).sort((a, b) => (a.kad || 0) - (b.kad || 0)).pop(), pos = r2(mik.reduce((s, y) => s + y.kol, 0));
  return { vidjeno: sad.length > 0, stanje: odg ? odg.stanje : '', razlog: odg && odg.stanje === 'ne' ? String(odg.razlog || '').slice(0, 200) : '', mik, pos, gotovo: pos >= n.kol || sad.some(x => x.gotovo) };
}
/* Nova narudžba ili izmjena je otišla u bazu tek kad je objava prošla */
const jeOtislo = n => !betonVeza() || (n.kad || 0) <= beton().poslato;
function stanjeB(n) {
  const o = odgovor(n); if (n.otkazano) return ['x', o.pos ? `Otkazano, poslato ${fmt(o.pos)} m³` : 'Otkazano'];
  if (o.gotovo) return ['da', o.pos < n.kol ? `Završeno, poslato ${fmt(o.pos)} od ${fmt(n.kol)} m³` : 'Isporučeno ✓']; if (o.stanje === 'ne') return ['ne', `Betonara ne može${o.razlog ? `: ${o.razlog}` : ''}`];
  if (o.pos) return ['da', `Poslato ${fmt(o.pos)} od ${fmt(n.kol)} m³`]; if (o.stanje === 'da') return ['da', 'Prihvaćeno ✓']; if (o.vidjeno) return ['', 'Pregledano, čeka se odgovor'];
  return !betonVeza() ? ['', 'Javi na Viber'] : jeOtislo(n) ? ['ceka', 'Još nije pregledano'] : ['ceka', 'Nije poslano, čeka internet'];
}
const poVremenuB = (a, b) => (a.dan + a.sat < b.dan + b.sat ? -1 : 1), kadB = n => `${n.dan === danasIso() ? 'danas' : n.dan === pomjeri(danasIso(), 1) ? 'sutra' : `${DAN[new Date(+n.dan.slice(0, 4), n.dan.slice(5, 7) - 1, +n.dan.slice(8)).getDay()]}, ${+n.dan.slice(8)}.${+n.dan.slice(5, 7)}.`} u ${satB(n.sat)}`;

/* ---- Slanje betonari: narudžbe od prije dvije sedmice pa nadalje, svaka sa svojom recepturom ---- */
let betObjavljeno = '', betCekaT = 0, betKod = null, betPitao = 0, betPristiglo = [], betPrekidam = false;
function zaBetonaru() {
  const od = pomjeri(danasIso(), -14);
  return { gradiliste: 'beton', v: 1, nar: [...beton().nar].filter(n => n.dan >= od).sort(poVremenuB).map(({ id, dan, sat, klasa, rec, kol, gdje, nap, izm, otkazano }) => {
    const r = rec && recept(rec); return { id, dan, sat, klasa, kol, gdje, nap, izm, ...(otkazano ? { otkazano: true } : {}), rec: r ? { za: r.za, izl: r.izl, kons: r.kons, wc: r.wc, mase: RECEPTI.mase(r).map(x => [x.ime, x.kol, x.jm]), nap: [...r.nap, RECEPTI.VLAGA, RECEPTI.UPOZ] } : null };
  }) };
}
function objaviBeton() {
  const v = betonVeza(); if (!v || betPrekidam) return; const x = zaBetonaru(), t = JSON.stringify([v.url, v.tajna, x]); if (t === betObjavljeno) return;
  betObjavljeno = t; betCekaT = Date.now(); N.betonObjavi(v.url, v.tajna, JSON.stringify({ ...x, vrijeme: betCekaT }));
}
self.betonObjavljeno = kod => {
  betKod = kod; if (!betonVeza()) return; if (kod !== 200) betObjavljeno = ''; else { const prije = beton().nar.some(n => !jeOtislo(n)); S.beton.poslato = Math.max(S.beton.poslato, betCekaT); save(); if (!prije) return; }
  if (tab === 'info' && infoPod === 'bet' && !dlg.open) crtajMirno();
};
function pratiBeton() {
  primiBeton(); const v = betonVeza(); if (!v) return; objaviBeton(); if (betPristiglo.length || Date.now() - betPitao < 30000) return; betPitao = Date.now();
  N.betonUzmi(v.url, v.tajna, JSON.stringify(Object.fromEntries(Object.entries(beton().st).map(([t, x]) => [t, x.t]))));
}
self.betonStiglo = (kod, t) => {
  if (!betonVeza()) return; betKod = kod;
  if (kod === 200) for (const [tel, x] of Object.entries(JSON.parse(t))) { let d = null; try { d = JSON.parse(x.tekst); } catch (e) { /* novija verzija */ } if (ispravnaBetonara(d) && d.uredjaj === tel) { d.tajna = betonVeza().tajna; betPristiglo.push(d); } }
  primiBeton();
};
/* Odgovori se upisuju čim nije otvoren prozor, kao i gorivo */
function primiBeton() {
  if (losi || !betPristiglo.length || dlg.open || (!$('#toast').hidden && $('#toast button')) || !betonVeza()) return;
  const l = betPristiglo.filter(d => d.tajna === betonVeza().tajna); betPristiglo = []; if (!l.length) return; const b = betonW(), prije = new Map(b.nar.map(n => [n.id, odgovor(n)]));
  for (const d of l) if (!(b.st[d.uredjaj] && b.st[d.uredjaj].t >= d.vrijeme)) { const ima = new Set(d.st.map(x => x.id)); b.st[d.uredjaj] = { t: d.vrijeme, l: [...((b.st[d.uredjaj] || {}).l || []).filter(x => !ima.has(x.id) && narB(x.id)), ...d.st.filter(x => narB(x.id))] }; } // starije narudžbe više nisu na njegovom spisku
  b.veza.radi = true; const nova = b.nar.flatMap(n => dogadjaji(n, prije.get(n.id), odgovor(n))), sat = Date.now() - 864e5; b.dog = [...b.dog.filter(o => o.t > sat), ...nova].slice(-60); uPrijem();
  if (!save()) return; if (nova.length && N.betonIn) N.betonIn(JSON.stringify(nova.slice(-6).map(({ k, naslov, tekst }) => ({ id: k, naslov, tekst })))); if (nova.length) toast(nova[nova.length - 1].naslov);
  if (tab === 'info' && ['bet', 'pri'].includes(infoPod)) crtajMirno(); else osvjeziZvonce();
}
function dogadjaji(n, a, b) {
  const l = [], opis = `${n.klasa}, ${fmt(n.kol)} m³, ${kadB(n)}`, dog = (sta, naslov, tekst) => l.push({ k: `${n.id}-${n.izm}-${sta}`, nar: n.id, naslov, tekst, t: Date.now() }), bili = new Set(a.mik.map(m => m.id)), sad = new Set(b.mik.map(m => m.id));
  if (b.stanje === 'ne' && (a.stanje !== 'ne' || a.razlog !== b.razlog)) dog('ne', `Betonara ne može: ${n.klasa}`, `${b.razlog ? `${b.razlog}. ` : ''}${opis}`);
  const novi = b.mik.filter(m => !bili.has(m.id)); let zb = r2(b.pos - novi.reduce((s, m) => s + m.kol, 0));
  for (const m of novi) { zb = r2(zb + m.kol); dog(m.id, `Mikser je krenuo: ${n.klasa}, ${fmt(m.kol)} m³`, [m.mikser, m.broj && `otpremnica ${m.broj}`, `ukupno ${fmt(zb)} od ${fmt(n.kol)} m³`, n.gdje].filter(Boolean).join(', ')); }
  for (const m of a.mik) if (!sad.has(m.id)) dog(`x${m.id}`, `Mikser je poništen: ${n.klasa}, ${fmt(m.kol)} m³`, `Ukupno poslato ${fmt(b.pos)} od ${fmt(n.kol)} m³.`);
  if (!novi.length && b.stanje === 'da' && a.stanje !== 'da') dog('da', `Betonara je prihvatila: ${n.klasa}`, opis); else if (b.vidjeno && !a.vidjeno && !b.stanje) dog('vid', `Betonara je pregledala narudžbu: ${n.klasa}`, opis);
  if (b.gotovo && !a.gotovo && b.pos < n.kol) dog('kraj', `Isporuka je završena: ${n.klasa}`, `Poslato ${fmt(b.pos)} od ${fmt(n.kol)} m³.`);
  return l;
}
/* Poslati mikseri idu sami u prijem materijala. Šta je ovdje ispravljeno ili obrisano rukom, i dan potpisan u dnevniku, ne dira se. */
function uPrijem() {
  const b = betonW(), pot = p => [p.dan, p.sta, p.kol, p.broj].join('|'), pr = S.prijem || [], star = pomjeri(danasIso(), -120); for (const id in b.up) if (b.up[id] < star) delete b.up[id];
  const mik = new Map(Object.values(b.st).flatMap(s => s.l).flatMap(x => x.mik.map(m => [m.id, [narB(x.id), m]]))), ziv = new Map(b.nar.flatMap(n => odgovor(n).mik.map(m => [m.id, m])));
  for (const [id, [n]] of mik) {
    if (!n) continue; const m = ziv.get(id), pid = `b${id}`.slice(0, 40), ima = pr.find(p => p.id === pid), netaknut = ima && b.up[id] === pot(ima), d = m && new Date(m.t), dan = d ? iso(d.getFullYear(), d.getMonth(), d.getDate()) : ''; if ((ima && !netaknut) || (!ima && id in b.up)) continue;
    if ((m && potpisanDan(dan)) || (ima && potpisanDan(ima.dan))) continue; if (!m) { if (ima) { pr.splice(pr.indexOf(ima), 1); delete b.up[id]; } continue; }
    const y = { ...(ima || { slika: '' }), id: pid, dan, sta: `beton ${n.klasa}`, kol: r2(m.kol), jm: 'm³', firma: (ima || {}).firma || 'Betonara', broj: String(m.broj || '').slice(0, 40) }; if (ima) Object.assign(ima, y); else pr.push(y); b.up[id] = pot(y);
  }
  if (pr.length) S.prijem = pr;
}
const potpisanDan = d => !!(jeList(d) || {}).pot;
/* Za zvonce: javljanja iz zadnjeg dana, i narudžba za danas ili sutra koju betonara još nije otvorila */
function obavBeton(nova) {
  const b = beton(), dat = danasIso(), idi = id => () => self.otvoriBeton(id);
  for (const o of [...b.dog].reverse()) if (Date.now() - o.t < 864e5 && narB(o.nar)) nova(`beton:${o.k}`, esc(o.naslov), esc(o.tekst), idi(o.nar));
  if (betonVeza()) for (const n of b.nar) if (!n.otkazano && n.dan >= dat && n.dan <= pomjeri(dat, 1) && !odgovor(n).vidjeno && !odgovor(n).pos && Date.now() - (n.kad || 0) > 36e5) nova(`betonceka:${n.id}-${n.izm}`, `Betonara još nije pregledala: ${esc(n.klasa)}`, `${fmt(n.kol)} m³, ${kadB(n)}. Dodirni, pa nazovi ili pošalji i na Viber.`, idi(n.id));
}
self.otvoriBeton = id => cimMoze(() => { izObavjestenja('info'); infoPod = 'bet'; render(); scrollTo(0, 0); const n = narB(id); if (n) prikaziNar(n); });

/* ---- Ekran ---- */
const redB = n => { const [v, t] = stanjeB(n), o = odgovor(n); return `<button class="who li num nb${v ? ` nb-${v}` : ''}" data-a="bNar" data-id="${n.id}" data-f="nb${n.id}"><span class="g"><b>${esc(n.klasa)}</b><small>${kadB(n)}${n.gdje ? `<br>${esc(n.gdje)}` : ''}</small><span class="nbs">${esc(t)}</span>${o.pos && !o.gotovo ? `<span class="traka"><i style="width:${Math.min(100, o.pos / n.kol * 100)}%"></i></span>` : ''}</span><b>${fmt(n.kol)}\u00a0m³</b></button>`; };
let betStare = false;
function vBeton() {
  const b = beton(), v = betonVeza(), dat = danasIso(), l = [...b.nar].sort(poVremenuB), ide = l.filter(n => n.dan >= dat), st = l.filter(n => n.dan < dat).reverse(), kvar = v && betKod && betKod !== 200 && betKod > 1;
  return `${kvar ? `<div class="note"><p>Baza sada ne prima i ne šalje podatke (greška ${betKod}), pa narudžbe ne stižu na betonaru. Do tada ih šalji na Viber.</p></div>` : ''}<div class="sec"><button class="pri" data-a="bNova">Naruči beton</button>${v || ide.length ? '' : '<p class="m">Upiši klasu, količinu, vrijeme i mjesto. Narudžba stiže rukovaocu na betonari, a tebi javi kad je pregleda, prihvati i pošalje mikser.</p>'}</div>
    ${ide.length ? `<div class="sec"><h2>Naručeno</h2><div>${ide.map(redB).join('')}</div></div>` : v ? '<p class="m">Nema otvorenih narudžbi.</p>' : ''}
    ${st.length ? `<div class="sec"><button class="who" data-a="bStare" aria-expanded="${betStare}"><span class="g"><b>Ranije narudžbe</b></span><u>${betStare ? 'Sakrij' : `Pogledaj (${st.length})`}</u></button>${betStare ? `<div>${st.slice(0, 60).map(redB).join('')}</div>` : ''}</div>` : ''}${vBetonara()}`;
}
function vBetonara() {
  if (!N || !N.betonUzmi) return ''; const v = betonVeza(), t = Math.max(0, ...Object.values(beton().st).map(x => x.t));
  if (v) return `<div class="sec"><h2>Telefon na betonari</h2><p class="num">${v.radi && t ? `<b class="dobro">Povezano ✓</b> Zadnji put se javio ${kadJe(t)}.` : 'Čeka se da rukovalac zalijepi pozivnicu u aplikaciju Бетонара.'}${betKod === 0 ? ' Sada nema interneta.' : ''}</p>${N.viber ? `<button class="vb" data-a="bPozivnica">${VB}Pošalji pozivnicu na Viber</button>` : ''}<button data-a="bPrekini">Prekini vezu</button></div>`;
  return `<div class="sec"><h2>Poveži betonaru</h2>${sipac().veza || sipac().baza ? '<p>Koristi se ista baza kao za gorivo, pa ne moraš ništa ponovo praviti. Rukovalac ne vidi gorivo, a čovjek koji sipa ne vidi narudžbe.</p><button class="pri" data-a="bPovezi">Poveži betonaru</button>' : '<p>Prvo jednom napravi bazu, isto kao za gorivo s drugog telefona.</p><button class="pri" data-a="vezatel">Napravi bazu</button>'}<p class="m">Narudžbe možeš slati i bez povezivanja, na Viber.</p></div>`;
}
const pozivnicaB = v => `Poveži aplikaciju Бетонара s gradilištem:\n1. Dugo dodirni ovu poruku i izaberi „Kopiraj“.\n2. Otvori aplikaciju Бетонара i dodirni „Zalijepi pozivnicu“.\nNarudžbe betona poslije stižu same.\n\nBETON=${[...`${v.url}|${v.tajna}`].map(c => p2(c.charCodeAt(0).toString(16))).join('')}`;
const formaPozivnicaB = () => otvori(`<div class="f"><h2>Još poveži telefon na betonari</h2><p>1. Na telefon rukovaoca instaliraj aplikaciju Бетонара.<br>2. Pošalji mu pozivnicu. U njoj piše šta da dodirne.</p><p class="m">Pozivnicu šalji samo njemu. Ko je ima, može vidjeti narudžbe i odgovarati na njih.</p>${N.viber ? `<button class="pri vb" data-a="bPozivnica">${VB}Pošalji pozivnicu na Viber</button>` : ''}<button data-a="zatvori">Kasnije</button></div>`);
const porukaB = n => [n.otkazano ? 'OTKAZANA narudžba betona' : 'Narudžba betona', '', `Klasa: ${n.klasa}`, `Količina: ${fmt(n.kol)} m³`, `Kada: ${DAN[new Date(+n.dan.slice(0, 4), n.dan.slice(5, 7) - 1, +n.dan.slice(8)).getDay()]}, ${dmy(n.dan)} u ${satB(n.sat)}`, n.gdje && `Gdje: ${n.gdje}`, n.nap && `Napomena: ${n.nap}`].filter((x, i) => x || i === 1).join('\n');
function prikaziNar(n) {
  const o = odgovor(n), [v, t] = stanjeB(n);
  otvori(`<div class="f" data-nb="${n.id}"><div><p class="m num">${kadB(n)}</p><h2>${esc(n.klasa)}, ${fmt(n.kol)}&nbsp;m³</h2></div><p class="nb${v ? ` nb-${v}` : ''}"><span class="nbs">${esc(t)}</span></p>${n.gdje ? `<p><small class="m">Gdje se ugrađuje</small><br>${esc(n.gdje)}</p>` : ''}${n.nap ? `<p class="op"><small class="m">Napomena</small><br>${esc(n.nap)}</p>` : ''}
    ${o.mik.length ? `<div>${o.mik.map((m, i) => `<div class="li prog num"><span class="g">${i + 1}. ${m.mikser ? esc(m.mikser) : 'mikser'}<small>krenuo ${kadJe(m.t)}${m.broj ? `, otpremnica ${esc(m.broj)}` : ''}</small></span><b>${fmt(m.kol)}&nbsp;m³</b></div>`).join('')}<p class="m">Svaki mikser je upisan i u Prijem materijala.</p></div>` : ''}
    ${N && N.viber ? `<button class="vb" data-a="bViber" data-id="${n.id}">${VB}Pošalji i na Viber</button>` : ''}${N && N.whatsapp ? `<button class="vb wa" data-a="bWa" data-id="${n.id}">${WA}Pošalji na WhatsApp</button>` : ''}${n.otkazano || o.gotovo ? '' : `<div class="row"><button data-a="bIzmijeni" data-id="${n.id}">Izmijeni</button><button data-a="bOtkazi" data-id="${n.id}">Otkaži</button></div>`}<button data-a="bPonovi" data-id="${n.id}">Naruči isto ponovo</button><button class="dno" data-a="zatvori">Zatvori</button></div>`);
}
function formaBeton(n, kao) {
  const x = n || kao || {}, sj = pomjeri(danasIso(), 1), mjesta = [...new Set([...beton().nar].reverse().map(y => y.gdje).filter(Boolean))].slice(0, 30), druga = (n || kao) && !x.rec;
  otvori(`<form novalidate class="bet"><h2>${n ? 'Izmijeni narudžbu' : 'Naruči beton'}</h2><label>Klasa betona<select name="r"><option value="">Izaberi</option>${RECEPTI.L.map(r => opcija(x.rec || '', r.id, r.naziv)).join('')}<option value="+"${druga ? ' selected' : ''}>Druga klasa…</option></select></label><p class="m" id="brz"></p><label data-druga hidden>Koja klasa<input name="dk" maxlength="60" autocomplete="off" value="${druga ? esc(x.klasa) : ''}" placeholder="npr. C25/30, zrno 8 mm"></label>
    <label>Količina (m³)<input name="k" inputmode="decimal" autocomplete="off" maxlength="8" value="${x.kol ? fmt(x.kol) : ''}" placeholder="npr. 45"></label><div class="dvije"><label>Dan<input type="date" name="d" value="${n ? n.dan : sj}" min="${danasIso()}"></label><label>U koliko sati<input type="time" name="s" value="${x.sat || '08:00'}"></label></div>
    <label>Gdje se ugrađuje<input name="g" maxlength="120" autocomplete="off" autocapitalize="sentences" list="lgb" value="${esc(x.gdje || '')}" placeholder="npr. potporni zid, kampada 3"></label><datalist id="lgb">${mjesta.map(v => `<option value="${esc(v)}">`).join('')}</datalist><label>Napomena<textarea name="n" rows="2" maxlength="300" autocapitalize="sentences" placeholder="npr. treba pumpa, razmak između miksera 30 min">${esc(x.nap || '')}</textarea></label><p class="bad" role="alert"></p>
    <button class="pri">${n ? 'Sačuvaj i javi betonari' : 'Naruči'}</button><button type="button" data-a="zatvori">Odustani</button></form>`, f => {
    const r = f.r.value && f.r.value !== '+' ? recept(f.r.value) : null, klasa = r ? r.naziv : f.dk.value.trim().replace(/\s+/g, ' '), kol = broj(f.k.value), d = f.d.value, s = f.s.value.slice(0, 5);
    if (!f.r.value) { f.r.focus(); return greska('Izaberi klasu betona.'); } if (!klasa) { f.dk.focus(); return greska('Upiši koja klasa betona treba.'); } if (!kol || kol > 5000) { f.k.focus(); return greska('Upiši količinu u m³, na primjer 45.'); }
    if (!ISO.test(d) || d < danasIso()) { f.d.focus(); return greska('Izaberi dan, najranije današnji.'); } if (!SATN.test(s)) { f.s.focus(); return greska('Upiši vrijeme.'); }
    const y = { dan: d, sat: s, klasa, rec: r ? r.id : '', kol, gdje: f.g.value.trim().replace(/\s+/g, ' '), nap: f.n.value.trim() }; if (n && Object.keys(y).every(k => y[k] === n[k])) return zatvori(); zatvori(); let z = n && narB(n.id);
    izmjena(() => { const b = betonW(), dno = pomjeri(danasIso(), -400); b.nar = b.nar.filter(q => q.dan >= dno); if (z) Object.assign(z, y, { izm: z.izm + 1, kad: Date.now() }); else b.nar.push(z = { id: noviId(), ...y, izm: 1, kad: Date.now() }); }); pratiBeton(); if (betonVeza()) toast(n ? 'Izmjena ide na betonaru.' : 'Narudžba ide na betonaru.'); else prikaziNar(z);
  });
  const f = dlg.querySelector('form'), osv = () => { const r = f.r.value && f.r.value !== '+' ? recept(f.r.value) : null; f.querySelector('[data-druga]').hidden = f.r.value !== '+'; $('#brz').textContent = r ? r.za : ''; }; f.r.onchange = osv; osv();
}
self.betonPrekinuta = kod => {
  betPrekidam = false; betObjavljeno = ''; if (dlg.open && dlg.querySelector('[data-a=bPrekiniDa]')) zatvori(); if (!betonVeza()) return;
  if (kod !== 200 && kod !== 404) return toast(`${kod ? `Baza ne prima podatke (greška ${kod})` : 'Nema interneta'}, pa veza nije prekinuta. Pokušaj ponovo.`);
  izmjena(() => { delete S.beton.veza; S.beton.poslato = 0; }); betKod = null; toast('Veza s betonarom je prekinuta. Narudžbe ostaju.');
};
const BETON_A = {
  bNova() { formaBeton(); }, bNar(b) { const n = narB(b.dataset.id); if (n) prikaziNar(n); }, bStare() { betStare = !betStare; render(); }, bIzmijeni(b) { formaBeton(narB(b.dataset.id)); }, bPonovi(b) { formaBeton(null, narB(b.dataset.id)); },
  bOtkazi(b) { const n = narB(b.dataset.id); otvori(`<div class="f"><h2>Otkazati beton?</h2><p class="num">${esc(n.klasa)}, ${fmt(n.kol)}&nbsp;m³, ${kadB(n)}</p><button class="pri" data-a="bOtkaziDa" data-id="${n.id}">Da, otkaži</button><button data-a="bNar" data-id="${n.id}">Nazad</button></div>`); },
  bOtkaziDa(b) { const n = narB(b.dataset.id); zatvori(); izmjena(() => Object.assign(n, { otkazano: true, izm: n.izm + 1, kad: Date.now() })); pratiBeton(); if (betonVeza()) toast('Narudžba je otkazana, javlja se betonari.'); else prikaziNar(n); },
  bViber(b) { drugaApp().viber(porukaB(narB(b.dataset.id))); }, bWa(b) { if (!drugaApp().whatsapp(porukaB(narB(b.dataset.id)))) toast('WhatsApp nije instaliran na ovom telefonu.'); },
  bPovezi() { const url = (sipac().veza || {}).url || sipac().baza; izmjena(() => { const b = betonW(); b.veza = { url, tajna: novaTajna() }; b.poslato = 0; }); betObjavljeno = ''; betPitao = 0; pratiBeton(); formaPozivnicaB(); },
  bPozivnica() { zatvori(); betObjavljeno = ''; objaviBeton(); drugaApp().viber(pozivnicaB(betonVeza())); },
  bPrekini() { otvori('<div class="f"><h2>Prekinuti vezu s betonarom?</h2><p>Nove narudžbe više neće stizati rukovaocu. Ono što je upisano ostaje.</p><button class="pri" data-a="bPrekiniDa">Prekini vezu</button><button data-a="zatvori">Odustani</button></div>'); },
  bPrekiniDa(b) { const v = betonVeza(); betPrekidam = b.disabled = true; b.textContent = 'Prekidam…'; N.betonPrekini(v.url, v.tajna, '{"gradiliste":"kraj"}'); },
  dnizvjestaj(b) { // dnevni izvještaj jednim dodirom: tekst se slaže iz dnevnika
    const { k, d, v } = b.dataset; izDnevnika(b); const t = izvjestaj(k, +d); if (natrag) vratiSe(); if (!t) return toast('Za ovaj dan još nema ničega za izvještaj. Prvo upiši šta se radilo.');
    if (v === 'viber') drugaApp().viber(t); else if (!drugaApp().whatsapp(t)) toast('WhatsApp nije instaliran na ovom telefonu.');
  }
};

/* ---- Dnevni izvještaj za Viber: ono što je za taj dan upisano u dnevnik; bez ijednog iznosa ---- */
function izvjestaj(k, d) {
  const i = danK(k, d), m = mj(k), ljudi = Object.keys(m.dani[d] || {}), t = ((m.dnevnik || {})[d] || '').trim(), q = new Map(), pr = new Map(), p = poljaDana(k, d), red = (mapa, kl, ime, kol, jm) => { const x = mapa.get(kl) || mapa.set(kl, { ime, kol: 0, jm }).get(kl); x.kol = r2(x.kol + kol); };
  for (const x of S.kolicine || []) if (x.dan === i) red(q, sifraQ(x), skrati(x.opis, 90), x.kol, x.jm); for (const x of S.prijem || []) if (x.dan === i) red(pr, [x.sta.toLowerCase(), x.jm, x.firma].join('|'), `${x.sta}${x.firma ? ` (${x.firma})` : ''}`, x.kol, x.jm);
  if (!t && !ljudi.length && !q.size && !pr.size) return ''; const masine = new Set(ljudi.map(id => radnik(id).vozilo).filter(Boolean).map(id => S.vozila.find(v => v.id === id && v.vrsta !== 'auto')).filter(Boolean).map(v => v.naziv)), vr = vrijemeDana(k, d), lista = x => [...x.values()].map(y => `- ${y.ime}: ${kolicina(y.kol)} ${y.jm}`);
  const sutra = pomjeri(i, 1), bet = beton().nar.filter(n => n.dan === sutra && !n.otkazano).sort(poVremenuB);
  return [`Dnevni izvještaj, ${dmy(i)}`, naslovTrase() || null, '', vr ? `Vrijeme: ${vr}` : null, `Na poslu: ${radnika(ljudi.length)}`, p.od ? `Radno vrijeme: ${p.od}–${p.do}` : null, opisZastoja(p) ? `Zastoj: ${opisZastoja(p)}` : null, masine.size ? `Mašine: ${[...masine].join(', ')}` : null,
    ...(t ? ['', 'Radovi:', t] : []), ...(q.size ? ['', 'Urađeno:', ...lista(q)] : []), ...(pr.size ? ['', 'Primljen materijal:', ...lista(pr)] : []), ...(bet.length ? ['', 'Beton naručen za sutra:', ...bet.map(n => `- ${n.klasa}, ${fmt(n.kol)} m³ u ${satB(n.sat)}${n.gdje ? `, ${n.gdje}` : ''}`)] : [])].filter(x => typeof x === 'string').join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
const dioIzvjestaj = (k, d) => N && (N.viber || N.whatsapp) ? `<div><small class="m">Dnevni izvještaj</small><div class="row">${N.viber ? `<button type="button" class="vb" data-a="dnizvjestaj" data-v="viber" data-k="${k}" data-d="${d}">${VB}Viber</button>` : ''}${N.whatsapp ? `<button type="button" class="vb wa" data-a="dnizvjestaj" data-v="whatsapp" data-k="${k}" data-d="${d}">${WA}WhatsApp</button>` : ''}</div></div>` : '';
