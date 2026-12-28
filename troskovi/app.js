'use strict';
/* Podaci (jedan JSON, u aplikaciji fajl na telefonu, u pregledniku localStorage). Iznosi su cijeli brojevi u fenigima/centima.
   { v:1, valuta, tipovi:[{id, ime, ik, b, limit, arh}], troskovi:[{id, d:'2026-12-28', t:id tipa, i, n:napomena, k:vrijeme unosa}],
     od:{'2026-12':iznos koji važi od tog mjeseca nadalje}, samo:{'2026-12':iznos samo za taj mjesec}, jutro:{on, u:'08:00'}, skriveno } */
const N = self.Native || null;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ik = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IKONE[n] || IKONE.shapes}</svg>`;
/* Redoslijed je izabran da susjedne boje razlikuju i daltonisti; ne miješati */
const BOJE = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
const BIME = ['plava', 'narandžasta', 'tirkizna', 'žuta', 'roza', 'zelena', 'ljubičasta', 'crvena'];
const MJ = ['Januar', 'Februar', 'Mart', 'April', 'Maj', 'Juni', 'Juli', 'Avgust', 'Septembar', 'Oktobar', 'Novembar', 'Decembar'];
const DAN = ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota'];
const VALUTE = ['KM', '€', 'RSD'];

const dd = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;
const datum = s => new Date(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10));
const danas = () => iso(new Date());
const pomak = (s, n) => { const d = datum(s); d.setDate(d.getDate() + n); return iso(d); };
const mjPomak = (k, n) => iso(new Date(+k.slice(0, 4), k.slice(5) - 1 + n, 1)).slice(0, 7);
const mjIme = k => `${MJ[k.slice(5) - 1]} ${k.slice(0, 4)}.`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const pocetno = () => ({
  v: 1, valuta: 'KM', od: {}, samo: {}, jutro: { on: true, u: '08:00' }, skriveno: false, troskovi: [],
  tipovi: [['Hrana', 'shopping-cart'], ['Gorivo', 'fuel'], ['Računi', 'receipt-text'], ['Izlasci', 'beer'], ['Odjeća', 'shirt'], ['Zdravlje', 'heart-pulse'], ['Kuća', 'house'], ['Razno', 'shapes']]
    .map(([ime, i], n) => ({ id: 't' + (n + 1), ime, ik: i, b: n, limit: 0 }))
});
const broj = x => Number.isSafeInteger(x) && x >= 0;
const jeDatum = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(datum(s)) === s;
/* Oštećen ili tuđ fajl ne smije zamijeniti dobre podatke */
function ispravno(s) {
  try {
    const iz = o => o && typeof o === 'object' && Object.entries(o).every(([k, v]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(k) && broj(v));
    const ids = new Set(s.tipovi.map(t => t.id));
    return s.v === 1 && VALUTE.includes(s.valuta) && iz(s.od) && iz(s.samo) && typeof s.jutro.on === 'boolean' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s.jutro.u)
      && ids.size === s.tipovi.length && s.tipovi.every(t => /^\w+$/.test(t.id) && typeof t.ime === 'string' && t.ime && IKONE[t.ik] && BOJE[t.b] && broj(t.limit))
      && s.troskovi.every(t => /^\w+$/.test(t.id) && jeDatum(t.d) && ids.has(t.t) && broj(t.i) && t.i > 0 && typeof t.n === 'string');
  } catch { return false; }
}

let S, losi = '';
{
  let t = null;
  try { t = N ? N.load() : localStorage.getItem('troskovi'); } catch { losi = 'x'; }
  if (t) { try { S = JSON.parse(t); } catch { S = null; } if (!ispravno(S)) { losi = t; S = null; } }
  S = S || pocetno();
}
let mj = danas().slice(0, 7), tab = 'dom', izabran = null, otkljucano = false, ceka = false, vani = false, forma = null;

function sacuvaj() {
  if (losi) return toast('Podaci nisu učitani, pa se ništa ne mijenja.'), false;
  let ok = true; const t = JSON.stringify(S);
  try { if (N) ok = N.save(t); else localStorage.setItem('troskovi', t); } catch { ok = false; }
  if (!ok) toast('Nije sačuvano. Provjeri ima li na telefonu mjesta.');
  return ok;
}
/* Promjena koja se ne može sačuvati se poništava, da ekran ne pokazuje ono čega nema */
function izmjena(f, poruka, vrati) {
  const prije = JSON.stringify(S); f();
  if (!sacuvaj()) { S = JSON.parse(prije); crtaj(); return false; }
  crtaj(); if (poruka) toast(poruka, vrati ? prije : null); return true;
}

/* ---- Računanje ---- */
const tip = id => S.tipovi.find(t => t.id === id);
const zbir = l => l.reduce((a, t) => a + t.i, 0);
const uMj = k => S.troskovi.filter(t => t.d.startsWith(k));
function novac(k) {
  if (k in S.samo) return S.samo[k];
  const l = Object.keys(S.od).filter(x => x <= k).sort(); return l.length ? S.od[l[l.length - 1]] : null;
}
const cifre = n => { const a = Math.abs(n), c = String(Math.floor(a / 100)).replace(/\B(?=(\d{3})+$)/g, '.'); return `${n < 0 ? '−' : ''}${c},${dd(a % 100)}`; };
const kratko = n => cifre(Math.round(n / 100) * 100).slice(0, -3);
const zvj = '••••';
const km = n => S.skriveno ? zvj : `${cifre(n)} ${S.valuta}`;
const kmV = n => S.skriveno ? zvj : `${cifre(n)} <small>${S.valuta}</small>`;
const uFen = s => { const m = /^(\d{1,7})(?:[.,](\d{0,2}))?$/.exec(String(s).trim().replace(/\.(?=\d{3}(\D|$))/g, '')); return m ? +m[1] * 100 + +((m[2] || '') + '00').slice(0, 2) : null; };
const post = (a, b) => { const p = a / b * 100; return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`; };
/* Po tipu, u stalnom redoslijedu iz podešavanja */
function poTipu(k) {
  const m = new Map(); for (const t of uMj(k)) m.set(t.t, (m.get(t.t) || 0) + t.i);
  return S.tipovi.filter(t => m.has(t.id)).map(t => ({ t, i: m.get(t.id) }));
}

/* ---- Kružni prikaz ---- */
function dijelovi(k) {
  let l = poTipu(k); const n = novac(k), pot = zbir(uMj(k));
  if (l.length > 8) { // najmanji se spajaju, da se dijelovi mogu razlikovati
    const mali = new Set([...l].sort((a, b) => b.i - a.i).slice(7).map(x => x.t.id));
    l = [...l.filter(x => !mali.has(x.t.id)), { id: 'mali', ime: 'Ostali tipovi', boja: '#7a839f', i: zbir(l.filter(x => mali.has(x.t.id))) }];
  }
  l = l.map(x => x.t ? { id: x.t.id, ime: x.t.ime, boja: BOJE[x.t.b], i: x.i } : x);
  if (n !== null && n > pot) l.push({ id: 'ostatak', ime: 'Ostalo novca', boja: '#39425f', i: n - pot });
  return l;
}
function krug(k) {
  const l = dijelovi(k), uk = zbir(l), n = novac(k), pot = zbir(uMj(k)), R = 84, O = 2 * Math.PI * R;
  let a = 0, s = '';
  for (const x of l) {
    const d = x.i / uk * O, raz = l.length > 1 ? Math.min(3, d * .5) : 0;
    s += `<circle class="seg" data-a="seg" data-v="${x.id}" cx="100" cy="100" r="${R}" fill="none" stroke="${x.boja}" stroke-width="${izabran === x.id ? 32 : 26}" stroke-dasharray="${(d - raz).toFixed(2)} ${(O - d + raz).toFixed(2)}" stroke-dashoffset="${(-a - raz / 2).toFixed(2)}" transform="rotate(-90 100 100)" opacity="${izabran && izabran !== x.id ? .35 : 1}"/>`;
    a += d;
  }
  if (!l.length) s = `<circle cx="100" cy="100" r="${R}" fill="none" stroke="#39425f" stroke-width="26"/>`;
  const z = l.find(x => x.id === izabran);
  const sr = z ? [z.ime, km(z.i), post(z.i, uk)] : n === null ? ['Potrošeno', km(pot), ''] : n >= pot ? ['Ostalo novca', km(n - pot), n ? post(n - pot, n) : ''] : ['Prekoračeno', km(pot - n), ''];
  const opis = l.map(x => `${x.ime} ${post(x.i, uk)}`).join(', ') || 'Nema troškova';
  return `<div class="kol"><svg viewBox="0 0 200 200" role="img" aria-label="${esc(S.skriveno ? 'Odnos troškova' : opis)}">${s}</svg><div class="sr"><span>${esc(sr[0])}</span><b>${esc(sr[1]).replace(/ (\S+)$/, ' <small>$1</small>')}</b><span>${sr[2]}</span></div></div>`;
}

/* ---- Ekrani ---- */
const znak = t => `<span class="zn" style="--b:${BOJE[t.b]}">${ik(t.ik)}</span>`;
const birac = () => `<div class="mj"><button class="krug" data-a="mj" data-v="-1" aria-label="Prethodni mjesec">${ik('chevron-left')}</button><b>${mjIme(mj)}</b><button class="krug" data-a="mj" data-v="1" aria-label="Sljedeći mjesec"${mj >= danas().slice(0, 7) ? ' disabled' : ''}>${ik('chevron-right')}</button></div>`;
const vrh = () => `<div class="vrh">${birac()}<button class="krug" data-a="oko" aria-label="${S.skriveno ? 'Prikaži iznose' : 'Sakrij iznose'}">${ik(S.skriveno ? 'eye-off' : 'eye')}</button></div>`;
const redTr = (t, sDanom) => { const x = tip(t.t); return `<button class="red" data-a="uredi" data-v="${t.id}">${znak(x)}<span class="g"><b>${esc(x.ime)}</b>${t.n || sDanom ? `<span class="m">${esc([sDanom && danIme(t.d), t.n].filter(Boolean).join(' · '))}</span>` : ''}</span><span class="d"><b>${S.skriveno ? zvj : '−' + km(t.i)}</b></span></button>`; };
const danIme = d => { const n = danas(), x = datum(d); return d === n ? 'Danas' : d === pomak(n, -1) ? 'Juče' : `${DAN[x.getDay()]}, ${x.getDate()}. ${x.getMonth() + 1}.`.replace(/^./, c => c.toUpperCase()); };
const poredak = (a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : (b.k || 0) - (a.k || 0);
const legenda = k => {
  const l = poTipu(k).sort((a, b) => b.i - a.i), pot = zbir(uMj(k)), n = novac(k), osn = Math.max(n || 0, pot);
  return `<div class="leg">${l.map(({ t, i }) => `<button class="red" data-a="tipl" data-v="${t.id}">${znak(t)}<span class="g"><b>${esc(t.ime)}</b>${t.limit ? `<span class="m${i > t.limit ? ' los' : ''}">${i > t.limit ? `preko limita za ${km(i - t.limit)}` : `limit ${km(t.limit)}`}</span><span class="tr${i > t.limit ? ' p' : ''}" style="--b:${BOJE[t.b]}"><i style="width:${Math.min(100, i / t.limit * 100)}%"></i></span>` : ''}</span><span class="d"><b>${km(i)}</b><span class="m">${post(i, osn)}</span></span></button>`).join('')}
  ${n !== null && n >= pot ? `<div class="red"><span class="zn ost">${ik('wallet')}</span><span class="g"><b>Ostalo novca</b></span><span class="d"><b>${km(n - pot)}</b><span class="m">${n ? post(n - pot, n) : ''}</span></span></div>` : ''}</div>`;
};

function vDom() {
  const l = uMj(mj).sort(poredak), pot = zbir(l), n = novac(mj), T = danas(), ovaj = mj === T.slice(0, 7), ost = n === null ? null : n - pot;
  const zad = new Date(+mj.slice(0, 4), +mj.slice(5), 0).getDate(), jos = zad - datum(T).getDate() + 1, dan = d => zbir(S.troskovi.filter(t => t.d === d));
  const dani = [...new Set(l.map(t => t.d))];
  const danasPot = dan(T), dnevno = Math.max(0, Math.floor((ost + danasPot) / jos) - danasPot);
  return `${vrh()}
  <section class="sal"><span>${ost === null ? 'Potrošeno' : ost < 0 ? 'Prekoračeno' : 'Ostalo novca'}</span><b class="n${ost < 0 ? ' los' : ''}">${kmV(ost === null ? pot : Math.abs(ost))}</b>
  ${ost === null ? `<button class="sec" data-a="tab" data-v="pod" style="margin-top:10px">Unesi mjesečni iznos</button>` : `<span class="tr${ost < 0 ? ' p' : ''}"><i style="width:${n ? Math.min(100, pot / n * 100) : pot ? 100 : 0}%"></i></span><span>Potrošeno ${km(pot)} od ${km(n)}</span>`}</section>
  ${ovaj ? `<section class="tri"><div class="kar"><span>Danas</span><b>${kmV(danasPot)}</b></div><div class="kar"><span>Juče</span><b>${kmV(dan(pomak(T, -1)))}</b></div><div class="kar"><span>${ost === null ? 'Ovaj mjesec' : 'Još danas'}</span><b>${kmV(ost === null ? pot : dnevno)}</b></div></section>` : ''}
  ${l.length ? `<section class="kar gr">${krug(mj)}<button class="sec" data-a="tab" data-v="ana">Troškovi po tipu</button></section>` : ''}
  ${l.length ? dani.map(d => { const x = l.filter(t => t.d === d); return `<div class="dn"><span>${danIme(d)}</span><b>${km(zbir(x))}</b></div><section class="kar dan">${x.map(t => redTr(t)).join('')}</section>`; }).join('')
    : `<section class="kar praz"><span class="zn" style="--b:var(--pl)">${ik('wallet')}</span><h2>Još nema troškova</h2><p class="m">Dodirni plavi plus, upiši iznos i izaberi tip.</p></section>`}`;
}

function vAna() {
  const l = uMj(mj), ms = [-5, -4, -3, -2, -1, 0].map(i => mjPomak(mj, i)), z = ms.map(k => zbir(uMj(k))), max = Math.max(...z, 1);
  return `${vrh()}<h1>Troškovi po tipu</h1>
  <section class="kar gr">${krug(mj)}<p class="m">Potrošeno ${km(zbir(l))}</p>${legenda(mj)}</section>
  <section class="kar" style="display:grid;gap:12px"><h2>Potrošeno po mjesecima${S.skriveno ? '' : `, ${S.valuta}`}</h2><div class="stup">${ms.map((k, i) => `<button data-a="kmj" data-v="${k}" class="${k === mj ? 'on' : ''}" aria-label="${mjIme(k)} ${km(z[i])}"><i style="height:${(z[i] / max * 100).toFixed(1)}%"></i><span>${S.skriveno ? zvj : z[i] ? kratko(z[i]) : '0'}</span>${MJ[k.slice(5) - 1].slice(0, 3)}</button>`).join('')}</div></section>`;
}

function kopija() { try { return JSON.parse(N.backupInfo()); } catch { return { ima: false }; } }
function vPod() {
  if (!otkljucano) return `<h1>Podešavanja</h1><section class="kar praz" style="margin-top:12vh"><span class="zn" style="--b:var(--pl);width:76px;height:76px">${ik('fingerprint').replace('class="i"', 'class="i" style="width:38px;height:38px"')}</span><h2>Zaključano</h2><p class="m">Potvrdi otiskom prsta ili licem da mijenjaš iznos i tipove troškova.</p><button class="pri" data-a="otk">Otključaj</button></section>`;
  const k = danas().slice(0, 7), n = novac(k), z = N ? kopija() : { ima: false };
  return `<h1>Podešavanja</h1>
  <section class="kar"><button class="red" data-a="iznos"><span class="zn" style="--b:var(--pl)">${ik('wallet')}</span><span class="g"><b>Mjesečni iznos</b><span class="m">${k in S.samo ? `samo za ${MJ[k.slice(5) - 1].toLowerCase()}` : 'novac koji imaš za mjesec'}</span></span><span class="d"><b>${n === null ? 'Unesi' : `${cifre(n)} ${S.valuta}`}</b></span></button>
  <div class="red"><span class="g"><b>Valuta</b></span><span class="pils" role="group" aria-label="Valuta">${VALUTE.map(v => `<button class="${v === S.valuta ? 'on' : ''}" data-a="val" data-v="${v}">${v}</button>`).join('')}</span></div></section>
  <div class="vrh" style="margin-top:8px"><h2>Tipovi troškova</h2><button class="sec" data-a="tipn">Dodaj tip</button></div>
  <section class="kar dan">${S.tipovi.filter(t => !t.arh).map(t => `<button class="red" data-a="tipu" data-v="${t.id}">${znak(t)}<span class="g"><b>${esc(t.ime)}</b>${t.limit ? `<span class="m">limit ${cifre(t.limit)} ${S.valuta} mjesečno</span>` : ''}</span><span class="m">${ik('chevron-right')}</span></button>`).join('') || '<p class="m" style="padding:16px 0">Nema tipova. Dodaj prvi.</p>'}</section>
  <h2 style="margin-top:8px">Jutarnje obavještenje</h2>
  <section class="kar"><button class="red" role="switch" aria-checked="${S.jutro.on}" data-a="jutro"><span class="zn" style="--b:var(--pl)">${ik('bell')}</span><span class="g"><b>Potrošeno juče</b><span class="m">ukupno i po tipu, svako jutro</span></span><span class="prek"></span></button>
  ${S.jutro.on ? `<label class="red"><span class="g"><b>Vrijeme</b></span><input type="time" id="vrijeme" value="${S.jutro.u}"></label>` : ''}
  ${N && !N.notifOk() ? `<div class="red"><span class="g los">Telefon blokira obavještenja ove aplikacije.</span><button class="sec" data-a="dozv">Dozvoli</button></div>` : N && S.jutro.on ? `<div class="red"><span class="g m">Pogledaj kako izgleda</span><button class="sec" data-a="proba">Pošalji probno</button></div>` : ''}</section>
  ${N ? `<h2 style="margin-top:8px">Kopija podataka</h2>
  <section class="kar"><div class="red"><span class="zn" style="--b:var(--pl)">${ik('cloud-upload')}</span><span class="g"><b>Google Drive</b><span class="m${z.greska ? ' los' : ''}">${!z.ima ? 'Jednom izaberi mjesto, dalje se čuva samo.' : z.greska ? 'Zadnja kopija nije uspjela. Izaberi fajl ponovo.' : z.zadnja ? `Zadnja kopija ${new Date(z.zadnja).toLocaleString('hr', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}` : 'Čuvam prvu kopiju…'}</span></span></div>
  <div class="dvo" style="padding:4px 0 10px"><button class="sec" data-a="kop">${z.ima ? 'Drugo mjesto' : 'Uključi kopiju'}</button><button class="sec" data-a="vrati">Vrati iz kopije</button></div>${z.ima ? '<button class="sec opa" data-a="kopoff" style="width:100%">Isključi kopiju</button>' : ''}</section>` : ''}`;
}

function crtaj() {
  const T = [['dom', 'Početna', 'house'], ['ana', 'Pregled', 'chart-pie'], ['pod', 'Podešavanja', 'settings']];
  $('#nav').innerHTML = `<div><nav class="pil">${T.map(([v, t, i]) => `<button data-a="tab" data-v="${v}" class="${v === tab ? 'on' : ''}"${v === tab ? ' aria-current="page"' : ''}>${ik(i)}${t}</button>`).join('')}</nav><button class="plus" data-a="dodaj" aria-label="Dodaj trošak">${ik('plus')}</button></div>`;
  $('#app').innerHTML = (losi ? '<section class="kar los">Sačuvani podaci se ne mogu pročitati. Ništa nije obrisano. U podešavanjima izaberi „Vrati iz kopije“.</section>' : '') + { dom: vDom, ana: vAna, pod: vPod }[tab]();
  const v = $('#vrijeme'); if (v) v.onchange = () => { if (v.value) izmjena(() => { S.jutro.u = v.value; }, `Obavještenje stiže u ${v.value}.`); };
}

let tt;
function toast(txt, prije) {
  const e = $('#toast'); clearTimeout(tt); e.hidden = false; e.innerHTML = `<span>${esc(txt)}</span>${prije ? '<button>Vrati</button>' : ''}`;
  if (prije) e.querySelector('button').onclick = () => { e.hidden = true; S = JSON.parse(prije); sacuvaj(); crtaj(); };
  tt = setTimeout(() => { e.hidden = true; }, 5000);
}

/* ---- Prozori ---- */
const glava = (t, dugme = '') => `<div class="vrh"><h2>${esc(t)}</h2><span class="dvo">${dugme}<button class="krug" data-a="zatvori" aria-label="Zatvori">${ik('x')}</button></span></div>`;
function otvori(h) { const L = $('#list'), nov = L.hidden; L.hidden = false; L.innerHTML = `<div role="dialog" aria-modal="true"${nov ? '' : ' style="animation:none"'}>${h}</div>`; $('#toast').hidden = true; }
function zatvori() { $('#list').hidden = true; $('#list').innerHTML = ''; forma = null; }
const tastatura = () => `<div class="tas">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'x'].map(c => `<button data-a="tas" data-v="${c}"${c === 'x' ? ' aria-label="Obriši cifru"' : ''}>${c === 'x' ? ik('delete') : c}</button>`).join('')}</div>`;
const prikaz = s => { const [c, f] = (s || '0').split(','); return c.replace(/\B(?=(\d{3})+$)/g, '.') + (f === undefined ? '' : ',' + f); };
const iznosHtml = () => `<div class="izn${uFen(forma.i) ? '' : ' nula'}" id="izn" aria-live="polite">${prikaz(forma.i)} <small>${S.valuta}</small></div>`;
const uTekst = n => n % 100 ? cifre(n).replace(/\./g, '') : String(n / 100);

function fTrosak() {
  const f = forma, T = danas(), J = pomak(T, -1), dr = f.d !== T && f.d !== J, l = S.tipovi.filter(t => !t.arh || t.id === f.t), y = $('.tip') ? $('.tip').scrollTop : 0;
  otvori(`${glava(f.id ? 'Izmijeni trošak' : 'Novi trošak', f.id ? `<button class="krug opa" data-a="brisi" aria-label="Obriši trošak">${ik('trash-2')}</button>` : '')}${iznosHtml()}
  ${l.length ? `<div class="tip" role="group" aria-label="Tip troška">${l.map(t => `<button data-a="ftip" data-v="${t.id}" class="${t.id === f.t ? 'on' : ''}" aria-pressed="${t.id === f.t}">${znak(t)}${esc(t.ime)}</button>`).join('')}</div>` : '<p class="m">Nema tipova. Dodaj ih u podešavanjima.</p>'}
  <div class="pils"><button data-a="fdan" data-v="${T}" class="${f.d === T ? 'on' : ''}">Danas</button><button data-a="fdan" data-v="${J}" class="${f.d === J ? 'on' : ''}">Juče</button><label class="${dr ? 'on' : ''}">${dr ? danIme(f.d) : 'Drugi dan'}<input type="date" id="fdatum" max="${T}" value="${f.d}" aria-label="Datum"></label></div>
  <input class="t" id="fnap" maxlength="80" placeholder="Napomena (nije obavezno)" value="${esc(f.n)}" autocomplete="off">
  ${tastatura()}<button class="pri" data-a="snimi">Sačuvaj</button>`);
  $('.tip') && ($('.tip').scrollTop = y);
  $('#fnap').oninput = e => { f.n = e.target.value; };
  $('#fnap').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  $('#fdatum').onclick = e => { try { e.target.showPicker(); } catch { /* otvara se sam */ } };
  $('#fdatum').onchange = e => { if (jeDatum(e.target.value) && e.target.value <= danas()) { f.d = e.target.value; fTrosak(); } };
}
function fIznos() {
  const f = forma, k = danas().slice(0, 7), ime = MJ[k.slice(5) - 1].toLowerCase();
  otvori(`${glava('Mjesečni iznos')}${iznosHtml()}<div class="pils"><button data-a="fsamo" data-v="" class="${f.samo ? '' : 'on'}">Od sada, svaki mjesec</button><button data-a="fsamo" data-v="1" class="${f.samo ? 'on' : ''}">Samo ${ime}</button></div>${tastatura()}<button class="pri" data-a="snimiizn">Sačuvaj</button>`);
}
function fTip() {
  const f = forma, ima = f.id && S.troskovi.some(t => t.t === f.id);
  otvori(`${glava(f.id ? 'Izmijeni tip' : 'Novi tip troška', f.id ? `<button class="krug opa" data-a="brisitip" aria-label="Obriši tip">${ik('trash-2')}</button>` : '')}
  <label class="p">Naziv<input class="t" id="time" maxlength="24" value="${esc(f.ime)}" placeholder="npr. Gorivo" autocomplete="off"></label>
  <label class="p">Mjesečni limit u ${S.valuta} (nije obavezno)<input class="t" id="tlim" inputmode="decimal" value="${esc(f.lim)}" placeholder="bez limita" autocomplete="off"></label>
  <div class="bir bo" role="group" aria-label="Boja">${BOJE.map((b, i) => `<button data-a="tb" data-v="${i}" class="${i === f.b ? 'on' : ''}" aria-pressed="${i === f.b}" aria-label="${BIME[i]}" style="background:${b}"></button>`).join('')}</div>
  <div class="bir" role="group" aria-label="Ikona">${IK_TIP.map(i => `<button data-a="ti" data-v="${i}" class="${i === f.ik ? 'on' : ''}" aria-pressed="${i === f.ik}" aria-label="${i}"${i === f.ik ? ` style="background:${BOJE[f.b]}"` : ''}>${ik(i)}</button>`).join('')}</div>
  <button class="pri" data-a="snimitip">Sačuvaj</button>${ima ? '<p class="m">Ako obrišeš tip, već upisani troškovi ostaju.</p>' : ''}`);
  $('#time').oninput = e => { f.ime = e.target.value; }; $('#tlim').oninput = e => { f.lim = e.target.value; };
}

/* Zaključavanje: podešavanja se otvaraju tek kad telefon potvrdi vlasnika, i ponovo se zaključaju čim se izađe iz njih */
function trazi() { if (ceka) return; if (!N) { otkljucano = true; return crtaj(); } ceka = true; N.unlock(); }
self.otkljucaj = r => {
  ceka = false; otkljucano = r === 'da' && tab === 'pod';
  if (r === 'nema') toast('Na telefonu prvo uključi zaključavanje ekrana i otisak prsta.');
  crtaj();
};
function zakljucaj() { otkljucano = false; if (tab === 'pod') zatvori(); }

const A = {
  tab(v) { if (v === tab && v !== 'pod') return scrollTo(0, 0); zakljucajAko(v); tab = v; izabran = null; crtaj(); scrollTo(0, 0); if (v === 'pod' && !otkljucano) trazi(); },
  otk: trazi,
  mj(v) { const k = mjPomak(mj, +v); if (k > danas().slice(0, 7)) return; mj = k; izabran = null; crtaj(); },
  kmj(v) { mj = v; izabran = null; crtaj(); },
  oko() { izmjena(() => { S.skriveno = !S.skriveno; }); },
  seg(v) { izabran = izabran === v ? null : v; crtaj(); },
  dodaj() { forma = { i: '', t: '', d: danas(), n: '' }; fTrosak(); },
  uredi(v) { const t = S.troskovi.find(x => x.id === v); forma = { id: v, i: uTekst(t.i), t: t.t, d: t.d, n: t.n }; fTrosak(); },
  tipl(v) { const l = uMj(mj).filter(t => t.t === v).sort(poredak); otvori(`${glava(tip(v).ime)}<p class="m">${mjIme(mj)} ukupno ${km(zbir(l))}</p><div>${l.map(t => redTr(t, true)).join('')}</div>`); },
  zatvori,
  tas(v) {
    const f = forma; let s = f.i;
    if (v === 'x') s = s.slice(0, -1);
    else if (v === ',') { if (!s.includes(',')) s = (s || '0') + ','; }
    else if (s.includes(',') ? s.split(',')[1].length < 2 : s.length < 7) s = (s === '0' ? '' : s) + v;
    f.i = s; $('#izn').outerHTML = iznosHtml();
  },
  ftip(v) { forma.t = v; fTrosak(); }, fdan(v) { forma.d = v; fTrosak(); }, fsamo(v) { forma.samo = !!v; fIznos(); },
  snimi() {
    const f = forma, i = uFen(f.i); if (!i) return toast('Upiši iznos.'); if (!f.t) return toast('Izaberi tip troška.');
    const nov = { id: f.id || uid(), d: f.d, t: f.t, i, n: f.n.trim(), k: f.id ? S.troskovi.find(x => x.id === f.id).k : Date.now() };
    mj = f.d.slice(0, 7); zatvori(); izmjena(() => { S.troskovi = S.troskovi.filter(x => x.id !== nov.id).concat(nov); }, `${tip(f.t).ime}: ${km(i)} sačuvano.`);
  },
  brisi() { const id = forma.id; zatvori(); izmjena(() => { S.troskovi = S.troskovi.filter(x => x.id !== id); }, 'Trošak je obrisan.', true); },
  /* ---- podešavanja ---- */
  iznos() { const k = danas().slice(0, 7), n = novac(k); forma = { i: n ? uTekst(n) : '', samo: k in S.samo }; fIznos(); },
  snimiizn() { const f = forma, i = uFen(f.i || '0'), k = danas().slice(0, 7); zatvori(); izmjena(() => { if (f.samo) S.samo[k] = i; else { delete S.samo[k]; S.od[k] = i; } }, 'Mjesečni iznos je sačuvan.'); },
  val(v) { izmjena(() => { S.valuta = v; }); },
  jutro() { izmjena(() => { S.jutro.on = !S.jutro.on; }); },
  tipn() { const br = BOJE.map((_, i) => S.tipovi.filter(t => !t.arh && t.b === i).length); forma = { ime: '', ik: 'shapes', b: br.indexOf(Math.min(...br)), lim: '' }; fTip(); },
  tipu(v) { const t = tip(v); forma = { id: v, ime: t.ime, ik: t.ik, b: t.b, lim: t.limit ? uTekst(t.limit) : '' }; fTip(); },
  tb(v) { forma.b = +v; fTip(); }, ti(v) { forma.ik = v; fTip(); },
  snimitip() {
    const f = forma, ime = f.ime.trim(), limit = f.lim.trim() ? uFen(f.lim) : 0;
    if (!ime) return toast('Upiši naziv.'); if (limit === null) return toast('Limit mora biti broj, npr. 300.');
    if (S.tipovi.some(t => !t.arh && t.id !== f.id && t.ime.toLowerCase() === ime.toLowerCase())) return toast('Taj tip već postoji.');
    zatvori(); izmjena(() => { const x = { ime, ik: f.ik, b: f.b, limit }; if (f.id) Object.assign(tip(f.id), x); else S.tipovi.push({ id: 't' + uid(), ...x }); }, 'Tip je sačuvan.');
  },
  brisitip() { const id = forma.id; zatvori(); izmjena(() => { if (S.troskovi.some(t => t.t === id)) tip(id).arh = true; else S.tipovi = S.tipovi.filter(t => t.id !== id); }, 'Tip je obrisan.', true); },
  dozv() { vani = true; N.notifSettings(); }, proba() { N.notifTest(); },
  kop() { vani = true; N.backupPick(); }, vrati() { vani = true; N.restorePick(); }, kopoff() { N.backupOff(); crtaj(); toast('Kopija je isključena. Fajl na Driveu ostaje.'); }
};
function zakljucajAko(v) { if (v !== 'pod') otkljucano = false; }
document.addEventListener('click', e => {
  if (e.target.id === 'list') return zatvori();
  const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a](b.dataset.v);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') zatvori(); });

/* ---- Pozivi iz Androida ---- */
self.nazad = () => { if (!$('#list').hidden) { zatvori(); return true; } if (tab !== 'dom') { A.tab('dom'); return true; } return false; };
let otisao = 0, zadnjiDan = danas();
self.naIzlaz = () => { otisao = Date.now(); if (!vani && !ceka) { zakljucaj(); if (tab === 'pod') { tab = 'dom'; crtaj(); } } };
self.naPovratak = () => {
  vani = false; const T = danas();
  if (T !== zadnjiDan) { if (mj === zadnjiDan.slice(0, 7)) mj = T.slice(0, 7); zadnjiDan = T; }
  if ($('#list').hidden) crtaj();
  if (otisao && Date.now() - otisao > 600000 && $('#list').hidden) pozdrav();
};
self.osvjezi = () => { if ($('#list').hidden) crtaj(); };
self.javi = t => { crtaj(); toast(t); };
self.vraceno = t => {
  let x; try { x = JSON.parse(t); } catch { x = null; }
  if (!ispravno(x)) return toast('Ovaj fajl nije kopija iz ove aplikacije.');
  otvori(`${glava('Vratiti podatke iz kopije?')}<p>U kopiji: troškova ${x.troskovi.length}, tipova ${x.tipovi.filter(q => !q.arh).length}. Zamijeniće sve što je sada u aplikaciji (troškova ${S.troskovi.length}).</p><button class="pri" id="dav">Vrati iz kopije</button>`);
  $('#dav').onclick = () => { const bio = losi; losi = ''; zatvori(); if (!izmjena(() => { S = x; }, 'Podaci su vraćeni.', !bio)) losi = bio; };
};

function pozdrav() {
  const s = $('#poz'); if (s) s.remove();
  const e = document.createElement('div'), O = 2 * Math.PI * 40; e.id = 'poz'; e.setAttribute('aria-hidden', 'true');
  let a = 0; const l = [['#fff', .42], [BOJE[0], .24], [BOJE[2], .2], [BOJE[3], .14]].map(([b, p]) => { const h = `<circle cx="50" cy="50" r="40" stroke="${b}" style="--d:${(p * O - 4).toFixed(1)}" stroke-dashoffset="${(-a).toFixed(1)}"/>`; a += p * O; return h; }).join('');
  e.innerHTML = `<div class="k"><svg viewBox="0 0 100 100">${l}</svg></div><b><i>Трошкови</i></b><p>est. 2026 by <em>Knežević</em></p>`;
  e.onclick = () => e.remove(); e.onanimationend = x => { if (x.target === e) e.remove(); }; document.body.append(e);
}
let prvi = false;
try { prvi = !(N ? N.load() : localStorage.getItem('troskovi')); } catch { /* javlja se kroz losi */ }
if (prvi && !losi) sacuvaj(); // obavještenje računa iz sačuvanog fajla
crtaj(); if (N) pozdrav();
