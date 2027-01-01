'use strict';
/* Podaci (jedan JSON, u aplikaciji fajl na telefonu, u pregledniku localStorage). Iznosi su cijeli brojevi u fenigima/centima.
   { v:1, valuta, tipovi:[{id, ime, ik, b, limit, arh}], troskovi:[{id, d:'2026-12-28', t:id tipa, i, n:napomena, k:vrijeme unosa, f:id fiksnog troška, r:otisak PDF računa}],
     od:{'2026-12':iznos koji važi od tog mjeseca nadalje}, samo:{'2026-12':iznos samo za taj mjesec}, jutro:{on, u:'08:00'}, sat:{on, od:8, do:22} podsjetnik na puni sat, skriveno, rodj:[{ime, d:'MM-DD' ili '', o:odnos iz ODNOSI}],
     fix:[{id, ime, i, dan:1-31, t:id tipa, od:'2027-01' prvi mjesec, do:zadnji upisani mjesec ili ''}], kor:{'2026-12':ispravka raspoloživog, može biti i minus}, plan:zadnji usklađen mjesec ili ''}
   Raspoloživo u mjesecu = iznos za mjesec + neutrošeno iz prethodnog + kor. Prekoračenje se ne prenosi. */
const N = self.Native || null;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ik = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IKONE[n] || IKONE.shapes}</svg>`;
/* Redoslijed je izabran da susjedne boje razlikuju i daltonisti; ne miješati */
const BOJE = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
const BIME = ['plava', 'narandžasta', 'tirkizna', 'žuta', 'roza', 'zelena', 'ljubičasta', 'crvena'];
const MJ = ['Januar', 'Februar', 'Mart', 'April', 'Maj', 'Juni', 'Juli', 'Avgust', 'Septembar', 'Oktobar', 'Novembar', 'Decembar'];
const MJG = ['januara', 'februara', 'marta', 'aprila', 'maja', 'juna', 'jula', 'avgusta', 'septembra', 'oktobra', 'novembra', 'decembra'];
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
const jeMj = k => typeof k === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(k);
const jeDatum = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(datum(s)) === s;
/* Datumi se upisuju u podešavanjima, u kodu ih nema. Podaci iz verzije 1.0 nemaju rodj, pa se ovdje dopune. */
const ODNOSI = { ja: 'Ja', zena: 'Žena', brat: 'Brat', otac: 'Otac', majka: 'Majka', punica: 'Punica', punac: 'Punac', surjak: 'Šurjak', drugo: 'Drugo' };
const odnosPo = ime => /^(moj|ja)$/i.test(ime) ? 'ja' : (Object.entries(ODNOSI).find(([, n]) => ime.toLowerCase().startsWith(n.toLowerCase()) && n !== 'Ja') || ['drugo'])[0];
const TIP_FIX = { id: 'fix', ime: 'Fiksni troškovi', ik: 'landmark', b: 6, limit: 0 }, TIP_TEL = { id: 'tel', ime: 'Mobilni telefon', ik: 'smartphone', b: 2, limit: 0 };
const tipTel = s => s.tipovi.find(t => !t.arh && (t.id === 'tel' || t.ik === 'smartphone' || /telefon|mobitel|mobiln/i.test(t.ime)));
const vratiTip = (s, t) => { const x = s.tipovi.find(q => q.id === t.id); if (x) delete x.arh; else s.tipovi.push({ ...t }); return t.id; };
const dopuni = s => {
  if (!s.fix) { s.fix = []; vratiTip(s, TIP_FIX); if (!tipTel(s)) vratiTip(s, TIP_TEL); } if (!s.kor) s.kor = {}; if (!s.plan) s.plan = '';
   if (!s.sat) s.sat = { on: true, od: 8, do: 22 }; /* isto i u Racun.java */ if (!s.rodj) s.rodj = ['Moj', 'Žena', 'Brat', 'Otac', 'Majka', 'Punica', 'Punac', 'Šurjak 1', 'Šurjak 2'].map(ime => ({ ime, d: '' })); for (const r of s.rodj) if (!r.o) r.o = odnosPo(r.ime); return s; }; // verzija 1.1 nema o
/* Oštećen ili tuđ fajl ne smije zamijeniti dobre podatke */
function ispravno(s) {
  try {
    const iz = o => o && typeof o === 'object' && Object.entries(o).every(([k, v]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(k) && broj(v));
    const ids = new Set(s.tipovi.map(t => t.id));
    return s.v === 1 && VALUTE.includes(s.valuta) && iz(s.od) && iz(s.samo) && typeof s.jutro.on === 'boolean' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s.jutro.u)
      && (s.sat === undefined || (typeof s.sat.on === 'boolean' && [s.sat.od, s.sat.do].every(h => broj(h) && h < 24)))
      && (s.fix === undefined || s.fix.every(f => /^\w+$/.test(f.id) && typeof f.ime === 'string' && f.ime && broj(f.i) && f.i > 0 && broj(f.dan) && f.dan > 0 && f.dan < 32 && ids.has(f.t) && jeMj(f.od) && (f.do === '' || jeMj(f.do))))
      && (s.kor === undefined || Object.entries(s.kor).every(([k, v]) => jeMj(k) && Number.isSafeInteger(v))) && (!s.plan || jeMj(s.plan))
      && ids.size === s.tipovi.length && s.tipovi.every(t => /^\w+$/.test(t.id) && typeof t.ime === 'string' && t.ime && IKONE[t.ik] && BOJE[t.b] && broj(t.limit))
      && (s.rodj === undefined || s.rodj.every(r => typeof r.ime === 'string' && r.ime && (r.o === undefined || Object.hasOwn(ODNOSI, r.o)) && (r.d === '' || jeDatum('2024-' + r.d))))
      && s.troskovi.every(t => /^\w+$/.test(t.id) && jeDatum(t.d) && ids.has(t.t) && broj(t.i) && t.i > 0 && typeof t.n === 'string');
  } catch { return false; }
}

let S, losi = '';
{
  let t = null;
  try { t = N ? N.load() : localStorage.getItem('troskovi'); } catch { losi = 'x'; }
  if (t) { try { S = JSON.parse(t); } catch { S = null; } if (!ispravno(S)) { losi = t; S = null; } }
  S = dopuni(S || pocetno());
}
let mj = danas().slice(0, 7), tab = 'dom', izabran = null, godina = false, dost = false /* raspoloživi iznos otkriven otiskom */, otkljucano = false, poslije = null, ceka = false, vani = false, forma = null;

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
const mjeseciG = g => Array.from({ length: 12 }, (_, i) => `${g}-${dd(i + 1)}`).filter(k => k <= danas().slice(0, 7));
/* Ono što se na ekranu smije vidjeti: bez otiska se ne zna ni iznos ni ostatak */
const vidljivo = k => dost ? raspol(k) : null;
/* Iznos unesen za mjesec, bez prenesenog */
function novac(k) {
  if (k in S.samo) return S.samo[k];
  const l = Object.keys(S.od).filter(x => x <= k).sort(); return l.length ? S.od[l[l.length - 1]] : null;
}
/* Po mjesecima od prvog s iznosom do k: { pren, ras, ost }. Neutrošeno prelazi u sljedeći mjesec. */
function stanje(k) {
  const pot = {}; for (const t of S.troskovi) { const m = t.d.slice(0, 7); pot[m] = (pot[m] || 0) + t.i; }
  const l = {}; let pren = 0, m = [...Object.keys(S.od), ...Object.keys(S.samo), ...Object.keys(S.kor)].sort()[0];
  for (; m && m <= k; m = mjPomak(m, 1)) {
    const n = novac(m), ima = n !== null || pren || m in S.kor, ras = (n || 0) + pren + (S.kor[m] || 0), ost = ras - (pot[m] || 0);
    if (ima) l[m] = { pren, ras, ost }; pren = ima ? Math.max(0, ost) : 0;
  }
  return l;
}
/* Novac na raspolaganju; za godinu potrošeno + ono što je ostalo na kraju zadnjeg mjeseca */
function raspol(k) {
  if (k.length === 7) { const x = stanje(k)[k]; return x ? x.ras : null; }
  const z = mjeseciG(k).pop(), x = z && stanje(z)[z]; return x ? zbir(uMj(k)) + x.ost : null;
}
/* ---- Fiksni troškovi: sami se upišu kad dođe njihov dan (isto i u Racun.java, za obavještenje) ---- */
const fixDatum = (f, k) => `${k}-${dd(Math.min(f.dan, new Date(+k.slice(0, 4), +k.slice(5), 0).getDate()))}`;
function upisiFix() {
  const T = danas(), kraj = T.slice(0, 7); let n = 0;
  for (const f of S.fix) for (let k = f.do && f.do >= f.od ? mjPomak(f.do, 1) : f.od; k <= kraj && fixDatum(f, k) <= T; k = mjPomak(k, 1)) {
    S.troskovi.push({ id: `${f.id}x${k.replace('-', '')}`, d: fixDatum(f, k), t: f.t, i: f.i, n: f.ime, k: Date.now(), f: f.id }); f.do = k; n++;
  }
  return n;
}
/* Fiksni koji ovog mjeseca tek dolaze */
const cekaFix = k => k === danas().slice(0, 7) ? zbir(S.fix.filter(f => f.od <= k && f.do < k)) : 0;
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
  let l = poTipu(k); const n = vidljivo(k), pot = zbir(uMj(k));
  if (l.length > 8) { // najmanji se spajaju, da se dijelovi mogu razlikovati
    const mali = new Set([...l].sort((a, b) => b.i - a.i).slice(7).map(x => x.t.id));
    l = [...l.filter(x => !mali.has(x.t.id)), { id: 'mali', ime: 'Ostali tipovi', boja: '#7a839f', i: zbir(l.filter(x => mali.has(x.t.id))) }];
  }
  l = l.map(x => x.t ? { id: x.t.id, ime: x.t.ime, boja: BOJE[x.t.b], i: x.i } : x);
  if (n !== null && n > pot) l.push({ id: 'ostatak', ime: 'Ostalo novca', boja: '#39425f', i: n - pot });
  return l;
}
function krug(k) {
  const l = dijelovi(k), uk = zbir(l), n = vidljivo(k), pot = zbir(uMj(k)), R = 84, O = 2 * Math.PI * R;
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
  const l = poTipu(k).sort((a, b) => b.i - a.i), pot = zbir(uMj(k)), n = vidljivo(k), osn = Math.max(n || 0, pot);
  return `<div class="leg">${l.map(({ t, i }) => `<button class="red" data-a="tipl" data-v="${t.id}">${znak(t)}<span class="g"><b>${esc(t.ime)}</b>${t.limit && k.length > 4 ? `<span class="m${i > t.limit ? ' los' : ''}">${i > t.limit ? `preko limita za ${km(i - t.limit)}` : `limit ${km(t.limit)}`}</span><span class="tr${i > t.limit ? ' p' : ''}" style="--b:${BOJE[t.b]}"><i style="width:${Math.min(100, i / t.limit * 100)}%"></i></span>` : ''}</span><span class="d"><b>${km(i)}</b><span class="m">${post(i, osn)}</span></span></button>`).join('')}
  ${n !== null && n >= pot ? `<div class="red"><span class="zn ost">${ik('wallet')}</span><span class="g"><b>Ostalo novca</b></span><span class="d"><b>${km(n - pot)}</b><span class="m">${n ? post(n - pot, n) : ''}</span></span></div>` : ''}</div>`;
};

/* ---- Dani: godina, godišnje doba, rođendani ---- */
const razmak = (a, b) => Math.round((datum(b) - datum(a)) / 864e5);
const nDana = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'dan' : 'dana'}`;
/* Početak godišnjeg doba q (0 proljeće … 3 zima) po Meeusu, tačno na oko minutu, za godine 2000-3000 */
function pocetakDoba(y, q) {
  const Y = (y - 2000) / 1000, c = [[2451623.80984, 365242.37404, .05169, -.00411, -.00057], [2451716.56767, 365241.62603, .00325, .00888, -.0003], [2451810.21715, 365242.01767, -.11575, .00337, .00078], [2451900.05952, 365242.74049, -.06223, -.00823, .00032]][q];
  const j = c.reduce((a, x, i) => a + x * Y ** i, 0), t = (j - 2451545) / 36525, cos = g => Math.cos(g * Math.PI / 180), W = 35999.373 * t - 2.47;
  const s = [485, 324.96, 1934.136, 203, 337.23, 32964.467, 199, 342.08, 20.186, 182, 27.85, 445267.112, 156, 73.14, 45036.886, 136, 171.52, 22518.443, 77, 222.54, 65928.934, 74, 296.72, 3034.906, 70, 243.58, 9037.513, 58, 119.81, 33718.147, 52, 297.17, 150.678, 50, 21.02, 2281.226, 45, 247.54, 29929.562, 44, 325.15, 31555.956, 29, 60.93, 4443.417, 18, 155.12, 67555.328, 17, 288.79, 4562.452, 16, 198.04, 62894.029, 14, 199.76, 31436.921, 12, 95.39, 14577.848, 12, 287.11, 31931.756, 12, 320.81, 34777.259, 9, 227.73, 1222.114, 8, 15.45, 16859.074];
  let z = 0; for (let i = 0; i < s.length; i += 3) z += s[i] * cos(s[i + 1] + s[i + 2] * t);
  return new Date((j + .00001 * z / (1 + .0334 * cos(W) + .0007 * cos(2 * W)) - 2440587.5) * 864e5 - 69000);
}
function doba(T) {
  const y = +T.slice(0, 4), l = [[y - 1, 3], [y, 0], [y, 1], [y, 2], [y, 3], [y + 1, 0]].map(([g, q]) => [iso(pocetakDoba(g, q)), q]), i = l.findIndex(x => x[0] > T);
  return { ime: ['Proljeće', 'Ljeto', 'Jesen', 'Zima'][l[i - 1][1]], jos: razmak(T, l[i][0]) };
}
/* Prvi sljedeći rođendan; 29. februar se u običnoj godini slavi 28. */
function doRodj(T, md) {
  for (let y = +T.slice(0, 4); ; y++) { const d = `${y}-${md}`, x = jeDatum(d) ? d : `${y}-02-28`; if (x >= T) return razmak(T, x); }
}
/* ---- Čestitka ---- */
const POZDRAV = { zena: 'Ljubavi moja', brat: 'Brate', otac: 'Dragi tata', majka: 'Draga mama', punica: 'Draga punice', punac: 'Dragi punče', surjak: 'Šurjače' };
/* Bez „ti“ i „Vi“ i bez roda, da odgovara svakome; za ženu su posebne */
const ZELJE = ['Puno zdravlja, sreće i radosti, i da svaki dan bude lijep kao današnji!', 'Neka nova godina života donese zdravlje, mir i mnogo razloga za osmijeh.', 'Od srca želim dobro zdravlje, dug život i da se sve želje ostvare!', 'Sve najbolje, mnogo veselja i lijepih trenutaka sa dragim ljudima. Živjeli!'];
const ZELJE_Z = ['Hvala ti za svaki dan koji dijelimo. Želim ti zdravlje, sreću i sve što poželiš. Volim te! ❤️', 'S tobom je svaki dan ljepši. Neka ti se ostvare sve želje. Volim te! ❤️', 'Ti si najbolje što mi se desilo. Neka ova godina bude tvoja najljepša do sada. Volim te! ❤️'];
function cestitka(r, i) { const l = r.o === 'zena' ? ZELJE_Z : ZELJE; return `${POZDRAV[r.o] ? `${POZDRAV[r.o]}, s` : 'S'}rećan rođendan! 🎂 ${l[i % l.length]}`; }
const slavljenici = T => S.rodj.map((r, x) => ({ r, x })).filter(q => q.r.d && doRodj(T, q.r.d) === 0);
const vSlavlje = T => slavljenici(T).map(({ r, x }) => r.o === 'ja' ? '<section class="kar sla"><span class="zn" style="--b:var(--pl)">' + ik('gift') + '</span><b>Srećan ti rođendan!</b></section>'
  : `<section class="kar sla"><span class="zn" style="--b:var(--pl)">${ik('gift')}</span><span class="g"><b>${esc(r.ime)}</b><span class="m">rođendan je danas</span></span><button class="sec" data-a="cest" data-v="${x}">Čestitaj</button></section>`).join('');
function fCestitka() {
  const f = forma;
  otvori(`${glava(`Čestitka: ${f.ime}`)}<textarea class="t" id="ctxt" rows="6" aria-label="Tekst čestitke">${esc(f.txt)}</textarea><button class="sec" data-a="drugac">Druga čestitka</button>
  <div class="dvo"><button class="sec vb" data-a="salji" data-v="viber">Viber</button><button class="sec wa" data-a="salji" data-v="whatsapp">WhatsApp</button></div><p class="m">Otvori se izbor razgovora s upisanom porukom. Ništa se ne šalje dok ti ne potvrdiš.</p>`);
  $('#ctxt').oninput = e => { f.txt = e.target.value; };
}

function vDani(T) {
  const y = T.slice(0, 4), g = doba(T), r = S.rodj.filter(x => x.d).map(x => ({ ime: x.ime, n: doRodj(T, x.d) })).sort((a, b) => a.n - b.n);
  return `<section class="dni"><p>${razmak(y + '-01-01', T) + 1}. dan u godini, još ${nDana(razmak(T, y + '-12-31'))} do kraja</p><p>${g.ime} traje još ${nDana(g.jos)}</p>
  ${r.length ? `<p class="ro"><span>Dana do rođendana:</span> ${r.map(x => `<span>${esc(x.ime)} <b>${x.n || 'danas'}</b></span>`).join(' ')}</p>` : `<button data-a="tab" data-v="pod">Unesi datume rođendana</button>`}</section>`;
}

function vDom() {
  const l = uMj(mj).sort(poredak), pot = zbir(l), ima = raspol(mj) !== null, n = vidljivo(mj), T = danas(), ovaj = mj === T.slice(0, 7), ost = n === null ? null : n - pot;
  const zad = new Date(+mj.slice(0, 4), +mj.slice(5), 0).getDate(), jos = zad - datum(T).getDate() + 1, dan = d => zbir(S.troskovi.filter(t => t.d === d));
  const dani = [...new Set(l.map(t => t.d))];
  const danasPot = dan(T), danasS = zbir(S.troskovi.filter(t => t.d === T && !t.f && !t.r)), ceka = cekaFix(mj), dnevno = Math.max(0, Math.floor((ost + danasS - ceka) / jos) - danasS); // kirija, rate i račun za telefon nisu dnevna potrošnja
  const pren = n === null ? 0 : stanje(mj)[mj].pren;
  return `${vrh()}
  ${vSlavlje(T)}${vPlan()}<section class="sal"><span>${ost === null ? 'Potrošeno' : ost < 0 ? 'Prekoračeno' : 'Ostalo novca'}</span><b class="n${ost < 0 ? ' los' : ''}">${kmV(ost === null ? pot : Math.abs(ost))}</b>
  ${ost !== null ? `<span class="tr${ost < 0 ? ' p' : ''}"><i style="width:${n ? Math.min(100, pot / n * 100) : pot ? 100 : 0}%"></i></span><span>Potrošeno ${km(pot)} od ${km(n)}</span>${pren ? `<span class="m">Preneseno iz prošlog mjeseca ${km(pren)}</span>` : ''}${ceka ? `<span class="m">Za fiksne troškove još čeka ${km(ceka)}</span>` : ''}` : ''}
  ${ima ? `<button class="sec ot" data-a="dost">${ik(dost ? 'eye-off' : 'fingerprint')}${dost ? 'Sakrij raspoloživo' : 'Prikaži raspoloživo'}</button>` : `<button class="sec ot" data-a="tab" data-v="pod">Unesi mjesečni iznos</button>`}</section>
  ${ovaj ? `<section class="tri${ost === null ? ' dva' : ''}"><div class="kar"><span>Danas</span><b>${kmV(danasPot)}</b></div><div class="kar"><span>Juče</span><b>${kmV(dan(pomak(T, -1)))}</b></div>${ost === null ? '' : `<div class="kar"><span>Još danas</span><b>${kmV(dnevno)}</b></div>`}</section>` : ''}${vDani(T)}
  ${l.length ? `<section class="kar gr">${krug(mj)}<button class="sec" data-a="tab" data-v="ana">Troškovi po tipu</button></section>` : ''}
  ${l.length ? dani.map(d => { const x = l.filter(t => t.d === d); return `<div class="dn"><span>${danIme(d)}</span><b>${km(zbir(x))}</b></div><section class="kar dan">${x.map(t => redTr(t)).join('')}</section>`; }).join('')
    : `<section class="kar praz"><span class="zn" style="--b:var(--pl)">${ik('wallet')}</span><h2>Još nema troškova</h2><p class="m">Dodirni plavi plus, upiši iznos i izaberi tip.</p></section>`}`;
}

const biracG = () => `<div class="mj"><button class="krug" data-a="gd" data-v="-1" aria-label="Prethodna godina">${ik('chevron-left')}</button><b>${mj.slice(0, 4)}. godina</b><button class="krug" data-a="gd" data-v="1" aria-label="Sljedeća godina"${mj.slice(0, 4) >= danas().slice(0, 4) ? ' disabled' : ''}>${ik('chevron-right')}</button></div>`;
const per = () => godina ? mj.slice(0, 4) : mj;
function vAna() {
  const k = per(), pot = zbir(uMj(k)), oko = `<button class="krug" data-a="oko" aria-label="${S.skriveno ? 'Prikaži iznose' : 'Sakrij iznose'}">${ik(S.skriveno ? 'eye-off' : 'eye')}</button>`;
  let dole;
  if (godina) {
    const l = mjeseciG(k).map(m => ({ m, i: zbir(uMj(m)), n: vidljivo(m) })), max = Math.max(...l.map(x => x.i), 1), sa = l.filter(x => x.i);
    dole = `<section class="kar"><h2>Po mjesecima</h2>${sa.length ? `<p class="m">U prosjeku ${km(Math.round(pot / sa.length))} mjesečno</p>` : ''}<div class="leg">${l.map(x => `<button class="red mr" data-a="umj" data-v="${x.m}"><span class="g"><b>${MJ[x.m.slice(5) - 1]}</b><span class="tr"><i style="width:${x.i / max * 100}%"></i></span></span><span class="d"><b>${km(x.i)}</b>${x.n === null ? '' : `<span class="m${x.n < x.i ? ' los' : ''}">${x.n < x.i ? 'preko' : 'ostalo'} ${km(Math.abs(x.n - x.i))}</span>`}</span></button>`).join('')}</div></section>`;
  } else {
    const ms = [-5, -4, -3, -2, -1, 0].map(i => mjPomak(mj, i)), z = ms.map(m => zbir(uMj(m))), max = Math.max(...z, 1);
    dole = `<section class="kar" style="display:grid;gap:12px"><h2>Zadnjih 6 mjeseci${S.skriveno ? '' : `, ${S.valuta}`}</h2><div class="stup">${ms.map((m, i) => `<button data-a="kmj" data-v="${m}" class="${m === mj ? 'on' : ''}" aria-label="${mjIme(m)} ${km(z[i])}"><i style="height:${(z[i] / max * 100).toFixed(1)}%"></i><span>${S.skriveno ? zvj : z[i] ? kratko(z[i]) : '0'}</span>${MJ[m.slice(5) - 1].slice(0, 3)}</button>`).join('')}</div></section>`;
  }
  return `<div class="pils" role="group" aria-label="Period"><button data-a="god" data-v="" class="${godina ? '' : 'on'}">Mjesec</button><button data-a="god" data-v="1" class="${godina ? 'on' : ''}">Godina</button></div>
  <div class="vrh">${godina ? biracG() : birac()}${oko}</div>
  <section class="kar gr">${krug(k)}<p class="m">Potrošeno ${km(pot)}</p>${raspol(k) === null ? '' : `<button class="sec ot" data-a="dost">${ik(dost ? 'eye-off' : 'fingerprint')}${dost ? 'Sakrij raspoloživo' : 'Prikaži raspoloživo'}</button>`}${legenda(k)}</section>
  ${dole}<button class="sec" data-a="izvoz">Sačuvaj ${godina ? k + '. godinu' : MJ[k.slice(5) - 1].toLowerCase()} u Excel</button>`;
}

/* ---- Excel: mjesec ili godina kao poseban fajl ---- */
function excel(k) {
  const s = XLSX.ST, c = (v, st, f) => ({ v, s: st, f }), kn = n => n / 100, g = k.length === 4, l = uMj(k).sort((a, b) => -poredak(a, b)), tp = poTipu(k), pot = zbir(l), st = stanje(g ? mjeseciG(k).pop() : k), V = S.valuta;
  const ser = d => Math.round((Date.UTC(+d.slice(0, 4), d.slice(5, 7) - 1, +d.slice(8)) - Date.UTC(1899, 11, 30)) / 864e5), ime = g ? `${k}. godina` : mjIme(k), listovi = [];
  if (g) {
    const ms = mjeseciG(k), z = 4 + ms.length, zb = (i, v) => c(kn(v), s.sumM, `SUM(${XLSX.col(i)}5:${XLSX.col(i)}${z})`), saN = ms.filter(m => novac(m) !== null);
    listovi.push({ name: 'Po mjesecima', freeze: 'B5', cols: [16, 15, 17, 15, 15, 15, ...tp.map(x => Math.max(13, x.t.ime.length + 3))], rows: [[c(`Troškovi, ${ime}`, s.title)], [c(`Iznosi u ${V}`, s.sub)], [],
      [c('Mjesec', s.headL), c('Potrošeno', s.head), c('Mjesečni iznos', s.head), c('Preneseno', s.head), c('Ispravka', s.head), c('Ostalo', s.head), ...tp.map(x => c(x.t.ime, s.head))],
      ...ms.map(m => { const i = zbir(uMj(m)), mn = novac(m), po = new Map(poTipu(m).map(x => [x.t.id, x.i])); return [c(MJ[m.slice(5) - 1], s.text), c(kn(i), s.money), c(mn === null ? '' : kn(mn), s.money), ...(x => [c(x ? kn(x.pren) : '', s.money), c(S.kor[m] ? kn(S.kor[m]) : '', s.money), c(x ? kn(x.ost) : '', s.money)])(st[m]), ...tp.map(x => c(kn(po.get(x.t.id) || 0), s.money))]; }),
      [c('Ukupno', s.sumL), zb(2, pot), zb(3, saN.reduce((a, m) => a + novac(m), 0)), c('', s.sumM), c('', s.sumM), c('', s.sumM), ...tp.map((x, i) => zb(7 + i, x.i))]] });
  } else listovi.push({ name: 'Po tipu', freeze: 'A5', portrait: true, cols: [32, 16, 16], rows: [[c(`Troškovi, ${ime}`, s.title)], [c(`Iznosi u ${V}`, s.sub)], [], [c('Tip', s.headL), c('Potrošeno', s.head), c('Limit', s.head)],
    ...[...tp].sort((a, b) => b.i - a.i).map(x => [c(x.t.ime, s.text), c(kn(x.i), s.money), c(x.t.limit ? kn(x.t.limit) : '', s.money)]), [c('Ukupno potrošeno', s.sumL), c(kn(pot), s.sumM, `SUM(B5:B${4 + tp.length})`)],
    ...(!st[k] ? [] : [[c('Mjesečni iznos', s.text), c(kn(novac(k) || 0), s.money)], [c('Preneseno iz prošlog mjeseca', s.text), c(kn(st[k].pren), s.money)], [c('Ispravka', s.text), c(kn(S.kor[k] || 0), s.money)], [c('Ostalo', s.sumL), c(kn(st[k].ost), s.sumM, `SUM(B${6 + tp.length}:B${8 + tp.length})-B${5 + tp.length}`)]])] });
  listovi.push({ name: 'Svi troškovi', freeze: 'A5', portrait: true, cols: [14, 24, 14, 44], rows: [[c(`Svi troškovi, ${ime}`, s.title)], [c(`Iznosi u ${V}`, s.sub)], [], [c('Datum', s.head), c('Tip', s.headL), c('Iznos', s.head), c('Napomena', s.headL)],
    ...l.map(t => [c(ser(t.d), s.date), c(tip(t.t).ime, s.text), c(kn(t.i), s.money), c(t.n, s.wrap)]), [c('Ukupno', s.sumL), c('', s.sumL), c(kn(pot), s.sumM, `SUM(C5:C${4 + l.length})`)]] });
  return XLSX.build(listovi);
}

function kopija() { try { return JSON.parse(N.backupInfo()); } catch { return { ima: false }; } }
function vPod() {
  if (!otkljucano) return `<h1>Podešavanja</h1><section class="kar praz" style="margin-top:12vh"><span class="zn" style="--b:var(--pl);width:76px;height:76px">${ik('fingerprint').replace('class="i"', 'class="i" style="width:38px;height:38px"')}</span><h2>Zaključano</h2><p class="m">Potvrdi otiskom prsta ili licem da mijenjaš iznos i tipove troškova.</p><button class="pri" data-a="otk">Otključaj</button></section>`;
  const k = danas().slice(0, 7), n = novac(k), z = N ? kopija() : { ima: false };
  return `<h1>Podešavanja</h1>
  <section class="kar"><button class="red" data-a="iznos"><span class="zn" style="--b:var(--pl)">${ik('wallet')}</span><span class="g"><b>Mjesečni iznos</b><span class="m">${k in S.samo ? `samo za ${MJ[k.slice(5) - 1].toLowerCase()}` : 'novac koji dodaješ svaki mjesec'}</span></span><span class="d"><b>${n === null ? 'Unesi' : `${cifre(n)} ${S.valuta}`}</b></span></button>
  <button class="red" data-a="plan"><span class="zn" style="--b:var(--pl)">${ik('calendar')}</span><span class="g"><b>Uskladi novac</b><span class="m">ono što ostane prelazi u sljedeći mjesec</span></span><span class="m">${ik('chevron-right')}</span></button>
  <div class="red"><span class="g"><b>Valuta</b></span><span class="pils" role="group" aria-label="Valuta">${VALUTE.map(v => `<button class="${v === S.valuta ? 'on' : ''}" data-a="val" data-v="${v}">${v}</button>`).join('')}</span></div></section>
  <div class="vrh" style="margin-top:8px"><h2>Fiksni troškovi</h2><button class="sec" data-a="fixn">Dodaj</button></div>
  <section class="kar dan">${S.fix.length ? S.fix.map(f => `<button class="red" data-a="fixu" data-v="${f.id}">${znak(tip(f.t))}<span class="g"><b>${esc(f.ime)}</b><span class="m">${f.dan}. u mjesecu${f.od > k ? `, od ${mjIme(f.od).toLowerCase()}` : ''}</span></span><span class="d"><b>${cifre(f.i)} ${S.valuta}</b></span></button>`).join('') + `<div class="red"><span class="g m">Ukupno mjesečno</span><span class="d"><b>${cifre(zbir(S.fix))} ${S.valuta}</b></span></div>`
    : ['Kirija', 'Rata kredita'].map(i => `<button class="red" data-a="fixn" data-v="${i}"><span class="g"><b>${i}</b></span><span class="m">Upiši iznos</span><span class="m">${ik('chevron-right')}</span></button>`).join('')}</section>
  <div class="vrh" style="margin-top:8px"><h2>Tipovi troškova</h2><button class="sec" data-a="tipn">Dodaj tip</button></div>
  <section class="kar dan">${S.tipovi.filter(t => !t.arh).map(t => `<button class="red" data-a="tipu" data-v="${t.id}">${znak(t)}<span class="g"><b>${esc(t.ime)}</b>${t.limit ? `<span class="m">limit ${cifre(t.limit)} ${S.valuta} mjesečno</span>` : ''}</span><span class="m">${ik('chevron-right')}</span></button>`).join('') || '<p class="m" style="padding:16px 0">Nema tipova. Dodaj prvi.</p>'}</section>
  <div class="vrh" style="margin-top:8px"><h2>Rođendani</h2><button class="sec" data-a="rodn">Dodaj osobu</button></div>
  <section class="kar dan">${S.rodj.map((r, i) => `<button class="red" data-a="rodu" data-v="${i}"><span class="g"><b>${esc(r.ime)}</b></span><span class="m">${r.d ? `${+r.d.slice(3)}. ${+r.d.slice(0, 2)}.` : 'Upiši datum'}</span><span class="m">${ik('chevron-right')}</span></button>`).join('')}</section>
  <h2 style="margin-top:8px">Obavještenja</h2>
  <section class="kar"><button class="red" role="switch" aria-checked="${S.jutro.on}" data-a="jutro"><span class="zn" style="--b:var(--pl)">${ik('bell')}</span><span class="g"><b>Potrošeno juče</b><span class="m">ukupno i po tipu, svako jutro</span></span><span class="prek"></span></button>
  ${S.jutro.on ? `<label class="red"><span class="g"><b>Vrijeme</b></span><input type="time" id="vrijeme" value="${S.jutro.u}"></label>` : ''}
  <button class="red" role="switch" aria-checked="${S.sat.on}" data-a="sat"><span class="zn" style="--b:var(--pl)">${ik('pencil')}</span><span class="g"><b>Unesi potrošnju</b><span class="m">na svaki puni sat, nestane za 10 minuta</span></span><span class="prek"></span></button>
  ${S.sat.on ? `<div class="red"><span class="g"><b>Od – do</b></span>${['od', 'do'].map(q => `<select id="sat${q}" aria-label="${q === 'od' ? 'Prvo obavještenje' : 'Zadnje obavještenje'}">${Array.from({ length: 24 }, (_, h) => `<option value="${h}"${h === S.sat[q] ? ' selected' : ''}>${dd(h)}:00</option>`).join('')}</select>`).join('')}</div>` : ''}
  ${N && !N.notifOk() ? `<div class="red"><span class="g los">Telefon blokira obavještenja ove aplikacije.</span><button class="sec" data-a="dozv">Dozvoli</button></div>` : N && (S.jutro.on || S.sat.on) ? `<div class="red"><span class="g m">Pogledaj kako izgleda</span><button class="sec" data-a="proba">Pošalji probno</button></div>` : ''}</section>
  ${N ? `<h2 style="margin-top:8px">Kopija podataka</h2>
  <section class="kar"><div class="red"><span class="zn" style="--b:var(--pl)">${ik('cloud-upload')}</span><span class="g"><b>Google Drive</b><span class="m${z.greska ? ' los' : ''}">${!z.ima ? 'Jednom izaberi mjesto, dalje se čuva samo.' : z.greska ? 'Zadnja kopija nije uspjela. Izaberi fajl ponovo.' : z.zadnja ? `Zadnja kopija ${new Date(z.zadnja).toLocaleString('hr', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}` : 'Čuvam prvu kopiju…'}</span></span></div>
  <div class="dvo" style="padding:4px 0 10px"><button class="sec" data-a="kop">${z.ima ? 'Drugo mjesto' : 'Uključi kopiju'}</button><button class="sec" data-a="vrati">Vrati iz kopije</button></div>${z.ima ? '<button class="sec opa" data-a="kopoff" style="width:100%">Isključi kopiju</button>' : ''}</section>` : ''}`;
}

function crtaj() {
  const T = [['dom', 'Početna', 'house'], ['ana', 'Pregled', 'chart-pie'], ['pod', 'Podešavanja', 'settings']];
  $('#nav').innerHTML = `<div><nav class="pil">${T.map(([v, t, i]) => `<button data-a="tab" data-v="${v}" class="${v === tab ? 'on' : ''}"${v === tab ? ' aria-current="page"' : ''}>${ik(i)}${t}</button>`).join('')}</nav><button class="plus" data-a="dodaj" aria-label="Dodaj trošak">${ik('plus')}</button></div>`;
  $('#app').innerHTML = (losi ? '<section class="kar los">Sačuvani podaci se ne mogu pročitati. Ništa nije obrisano. U podešavanjima izaberi „Vrati iz kopije“.</section>' : '') + { dom: vDom, ana: vAna, pod: vPod }[tab]();
  for (const q of ['od', 'do']) { const e = $('#sat' + q); if (e) e.onchange = () => { if (izmjena(() => { S.sat[q] = +e.value; })) toast(`Obavještenja stižu od ${dd(S.sat.od)}:00 do ${dd(S.sat.do)}:00.`); }; }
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

/* Izabrani tip mora biti vidljiv i kad je u donjem redu */
function naTip(y) { const e = $('.tip'), o = e && e.querySelector('.on'); if (e) e.scrollTop = y >= 0 ? y : o ? o.offsetTop - e.offsetTop - (e.clientHeight - o.offsetHeight) / 2 : 0; }
function fTrosak() {
  const f = forma, T = danas(), J = pomak(T, -1), dr = f.d !== T && f.d !== J, l = S.tipovi.filter(t => !t.arh || t.id === f.t), y = $('.tip') ? $('.tip').scrollTop : -1;
  otvori(`${glava(f.id ? 'Izmijeni trošak' : 'Novi trošak', f.id ? `<button class="krug opa" data-a="brisi" aria-label="Obriši trošak">${ik('trash-2')}</button>` : N ? `<button class="sec pdf" data-a="pdf" aria-label="Račun iz PDF-a">${ik('file-text')}PDF</button>` : '')}${iznosHtml()}
  ${l.length ? `<div class="tip" role="group" aria-label="Tip troška">${l.map(t => `<button data-a="ftip" data-v="${t.id}" class="${t.id === f.t ? 'on' : ''}" aria-pressed="${t.id === f.t}">${znak(t)}${esc(t.ime)}</button>`).join('')}</div>` : '<p class="m">Nema tipova. Dodaj ih u podešavanjima.</p>'}
  <div class="pils"><button data-a="fdan" data-v="${T}" class="${f.d === T ? 'on' : ''}">Danas</button><button data-a="fdan" data-v="${J}" class="${f.d === J ? 'on' : ''}">Juče</button><label class="${dr ? 'on' : ''}">${dr ? danIme(f.d) : 'Drugi dan'}<input type="date" id="fdatum" max="${T}" value="${f.d}" aria-label="Datum"></label></div>
  <input class="t" id="fnap" maxlength="80" placeholder="Napomena (nije obavezno)" value="${esc(f.n)}" autocomplete="off">
  ${tastatura()}<button class="pri" data-a="snimi">Sačuvaj</button>`);
  naTip(y);
  $('#fnap').oninput = e => { f.n = e.target.value; };
  $('#fnap').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  $('#fdatum').onclick = e => { try { e.target.showPicker(); } catch { /* otvara se sam */ } };
  $('#fdatum').onchange = e => { if (jeDatum(e.target.value) && e.target.value <= danas()) { f.d = e.target.value; fTrosak(); } };
}
function fIznos() {
  const f = forma, ime = MJ[f.k.slice(5) - 1].toLowerCase();
  otvori(`${glava('Mjesečni iznos')}<div class="mj" style="justify-content:space-between"><button class="krug" data-a="fmj" data-v="-1" aria-label="Prethodni mjesec">${ik('chevron-left')}</button><b>${mjIme(f.k)}</b><button class="krug" data-a="fmj" data-v="1" aria-label="Sljedeći mjesec">${ik('chevron-right')}</button></div>${iznosHtml()}<div class="pils"><button data-a="fsamo" data-v="" class="${f.samo ? '' : 'on'}">Od ovog mjeseca dalje</button><button data-a="fsamo" data-v="1" class="${f.samo ? 'on' : ''}">Samo ${ime}</button></div>${tastatura()}<button class="pri" data-a="snimiizn">Sačuvaj</button>`);
}
const fIznosZa = k => { const n = novac(k); forma = { k, i: n ? uTekst(n) : '', samo: k in S.samo }; fIznos(); };
const uDan = s => { const m = /^(\d{1,2})\D+(\d{1,2})\D*$/.exec(s.trim()), d = m && `${dd(+m[2])}-${dd(+m[1])}`; return d && jeDatum('2024-' + d) ? d : null; };
function fRodj() {
  const f = forma;
  otvori(`${glava('Rođendan', f.x !== null ? `<button class="krug opa" data-a="brisirodj" aria-label="Obriši osobu">${ik('trash-2')}</button>` : '')}
  <label class="p">Ime<input class="t" id="rime" maxlength="20" value="${esc(f.ime)}" placeholder="npr. Žena" autocomplete="off"></label>
  <label class="p">Dan i mjesec<input class="t" id="rdat" inputmode="decimal" maxlength="7" value="${esc(f.d)}" placeholder="npr. 15.4." autocomplete="off"></label>
  <div class="pils" role="group" aria-label="Ko ti je">${Object.entries(ODNOSI).map(([o, n]) => `<button data-a="rodo" data-v="${o}" class="${o === f.o ? 'on' : ''}" aria-pressed="${o === f.o}">${n}</button>`).join('')}</div><button class="pri" data-a="snimirodj">Sačuvaj</button>`);
  $('#rime').oninput = e => { f.ime = e.target.value; }; $('#rdat').oninput = e => { f.d = e.target.value; };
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

/* ---- Kraj mjeseca: koliko je ostalo i koliko se dodaje za sljedeći ---- */
/* Nudi se zadnjih 5 dana za sljedeći mjesec i prvih 5 za tekući, dok se ne uskladi (isto i u Racun.java) */
function planMj() {
  const T = danas(), k = T.slice(0, 7), c = pomak(T, 5).slice(0, 7) > k ? mjPomak(k, 1) : +T.slice(8) <= 5 ? k : '', p = c && mjPomak(c, -1);
  return c && S.plan < c && raspol(p) !== null ? c : '';
}
const vPlan = () => { const k = planMj(); return k ? `<section class="kar sla"><span class="zn" style="--b:var(--pl)">${ik('wallet')}</span><span class="g"><b>Novac za ${MJ[k.slice(5) - 1].toLowerCase()}</b><span class="m">koliko prenosiš i koliko dodaješ</span></span><button class="sec" data-a="plan">Uskladi</button></section>` : ''; };
function otvoriPlan(k) {
  const p = mjPomak(k, -1), x = stanje(p)[p], ceka = cekaFix(p), cist = (x ? x.ost : 0) - ceka;
  forma = { plan: true, k, ceka, cist, red: novac(k) || 0, ost: uTekst(Math.max(0, cist)), dod: uTekst(novac(k) || 0), sta: 'dod', nov: true }; forma.i = forma.dod; fPlan();
}
function fPlan() {
  const f = forma, p = MJG[mjPomak(f.k, -1).slice(5) - 1], m = MJ[f.k.slice(5) - 1].toLowerCase(); f[f.sta] = f.i;
  const o = uFen(f.ost || '0'), d = uFen(f.dod || '0'), fali = Math.max(0, f.red - o), polje = (v, ime, n) => `<button class="red polje${f.sta === v ? ' on' : ''}" data-a="pbir" data-v="${v}" aria-pressed="${f.sta === v}"><span class="g"><b>${ime}</b></span><span class="d"><b>${prikaz(n)} ${S.valuta}</b></span></button>`;
  const brzo = [[fali, fali ? `Dopuni do ${cifre(f.red).replace(',00', '')}` : ''], [f.red, 'Cijeli'], [0, 'Ništa']].filter(q => q[1]);
  otvori(`${glava(`Novac za ${m}`)}${polje('ost', `Ostaje iz ${p}`, f.ost)}${polje('dod', 'Dodajem', f.dod)}
  <div class="vrh uk"><span>Ukupno za ${m}</span><b>${cifre(o + d)} ${S.valuta}</b></div>
  <div class="pils">${brzo.map(([n, t]) => `<button data-a="pbrzo" data-v="${n}" class="${d === n ? 'on' : ''}">${t}</button>`).join('')}</div>
  ${f.ceka ? `<p class="m">Od ostatka su već odbijeni fiksni troškovi koji tek dolaze: ${cifre(f.ceka)} ${S.valuta}.</p>` : ''}${tastatura()}<button class="pri" data-a="snimiplan">Sačuvaj</button>`);
}
function fFix() {
  const y = $('.tip') ? $('.tip').scrollTop : -1, f = forma, l = S.tipovi.filter(t => !t.arh || t.id === f.t), T = danas(), prosao = f.x === null && +f.dan >= 1 && fixDatum({ dan: +f.dan }, T.slice(0, 7)) <= T;
  otvori(`${glava(f.x ? 'Izmijeni fiksni trošak' : 'Fiksni trošak', f.x ? `<button class="krug opa" data-a="brisifix" aria-label="Obriši fiksni trošak">${ik('trash-2')}</button>` : '')}
  <label class="p">Naziv<input class="t" id="xime" maxlength="30" value="${esc(f.ime)}" placeholder="npr. Kirija" autocomplete="off"></label>
  <div class="dvo"><label class="p">Iznos u ${S.valuta}<input class="t" id="xiz" inputmode="decimal" value="${esc(f.iz)}" placeholder="npr. 500" autocomplete="off"></label><label class="p">Dan u mjesecu<input class="t" id="xdan" inputmode="numeric" maxlength="2" value="${esc(f.dan)}" autocomplete="off"></label></div>
  <div class="tip" role="group" aria-label="Tip troška">${l.map(t => `<button data-a="fixt" data-v="${t.id}" class="${t.id === f.t ? 'on' : ''}" aria-pressed="${t.id === f.t}">${znak(t)}${esc(t.ime)}</button>`).join('')}</div>
  <div id="xvec"${prosao ? '' : ' hidden'}><p class="m" style="margin-bottom:8px">Za ${MJ[T.slice(5, 7) - 1].toLowerCase()} je taj dan već došao:</p><div class="pils"><button data-a="fixv" data-v="" class="${f.vec ? '' : 'on'}">Upiši i za ovaj mjesec</button><button data-a="fixv" data-v="1" class="${f.vec ? 'on' : ''}">Već sam upisao</button></div></div>
  <p class="m">${f.x ? 'Novi iznos važi za sljedeća upisivanja. Već upisani trošak mijenjaš na početnom ekranu.' : 'Svakog mjeseca se na taj dan sam upiše kao trošak.'}</p><button class="pri" data-a="snimifix">Sačuvaj</button>`);
  naTip(y);
  for (const [q, n] of [['#xime', 'ime'], ['#xiz', 'iz']]) $(q).oninput = e => { f[n] = e.target.value; };
  $('#xdan').oninput = e => { f.dan = e.target.value; const d = +f.dan; $('#xvec').hidden = !(f.x === null && d >= 1 && fixDatum({ dan: d }, T.slice(0, 7)) <= T); if ($('#xvec').hidden) f.vec = false; };
}

/* ---- Račun iz PDF-a: telefonski se upiše sam kad je iznos siguran, ostalo otvori popunjen unos ---- */
function upisiRacun(x) {
  if (losi) return toast('Podaci nisu učitani, pa se ništa ne mijenja.');
  const isti = S.troskovi.find(t => t.r === x.id), T = danas(), nap = [x.op, x.mjesec && MJ[x.mjesec.slice(5) - 1].toLowerCase()].filter(Boolean).join(', ');
  if (isti) return zatvori(), toast(`Ovaj račun je već upisan: ${danIme(isti.d).toLowerCase()}, ${km(isti.i)}.`);
  const tel = tipTel(S);
  if (x.siguran) {
    const id = uid(); mj = T.slice(0, 7); tab = 'dom'; zakljucajAko('dom'); zatvori();
    if (!izmjena(() => S.troskovi.push({ id, d: T, t: tel ? tel.id : vratiTip(S, TIP_TEL), i: x.i, n: nap, k: Date.now(), r: x.id }))) return;
    return otvori(`${glava('Račun je upisan')}<div class="praz" style="padding:10px 0">${znak(tipTel(S))}<div class="izn">${cifre(x.i)} <small>${S.valuta}</small></div><p class="m">${esc(tipTel(S).ime)}${nap ? ` · ${esc(nap)}` : ''} · danas</p></div><div class="dvo"><button class="sec" data-a="uredi" data-v="${id}">Ispravi</button><button class="pri" data-a="zatvori">U redu</button></div>`);
  }
  forma = { i: x.i ? uTekst(x.i) : '', t: x.op && tel ? tel.id : '', d: T, n: nap, r: x.id }; fTrosak();
  toast(x.prazan ? 'PDF je slika bez teksta. Upiši iznos.' : x.dug ? `Za uplatu piše ${cifre(x.dug)}, s ranijim dugom. Popunjen je samo ovaj račun, provjeri i sačuvaj.` : x.tudja ? `Račun nije u valuti ${S.valuta}. Upiši iznos.` : !x.i ? 'Iznos nije pronađen. Upiši ga.' : !x.op ? 'Ne izgleda kao račun za telefon. Provjeri iznos i izaberi tip.' : 'Provjeri iznos pa sačuvaj.');
}
self.stiglaFaktura = async () => {
  const e = $('#poz'); if (e) e.remove(); toast('Čitam račun…');
  try {
    const o = await fetch('faktura.pdf', { cache: 'no-store' }); if (!o.ok) throw 0;
    upisiRacun(await FAKTURA.citaj(new Uint8Array(await o.arrayBuffer()), S.valuta));
  } catch { forma = { i: '', t: '', d: danas(), n: '' }; fTrosak(); toast('Ovaj PDF se ne može pročitati. Upiši iznos.'); }
};

/* Zaključavanje: podešavanja se otvaraju tek kad telefon potvrdi vlasnika, i ponovo se zaključaju čim se izađe iz njih */
function trazi(f) { if (ceka) return; poslije = f; if (!N) return self.otkljucaj('da'); ceka = true; N.unlock(); }
const otvoriPod = () => trazi(() => { otkljucano = tab === 'pod'; });
self.otkljucaj = r => {
  const f = poslije; ceka = false; poslije = null;
  if (r === 'da' && f) f();
  if (r === 'nema') toast('Na telefonu prvo uključi zaključavanje ekrana i otisak prsta.');
  crtaj();
};
function zakljucaj() { otkljucano = false; if (tab === 'pod') zatvori(); }

const A = {
  tab(v) { if (v === tab && v === 'ana') return scrollTo(0, 0); if (v === tab && v === 'dom') mj = danas().slice(0, 7); zakljucajAko(v); tab = v; izabran = null; crtaj(); scrollTo(0, 0); if (v === 'pod' && !otkljucano) otvoriPod(); },
  otk: otvoriPod,
  dost() { izabran = null; if (dost) { dost = false; crtaj(); } else trazi(() => { dost = true; }); },
  god(v) { godina = !!v; izabran = null; crtaj(); }, umj(v) { godina = false; izabran = null; mj = v; crtaj(); scrollTo(0, 0); },
  gd(v) { const T = danas().slice(0, 7), k = mjPomak(mj, v * 12); if (k.slice(0, 4) > T.slice(0, 4)) return; mj = k > T ? T : k; izabran = null; crtaj(); },
  izvoz() { // u fajlu je i ostatak novca, pa traži otisak
    const k = per(); if (!uMj(k).length) return toast('Nema troškova za čuvanje.');
    trazi(() => { if (!N) return; let b = '', z = excel(k); for (let i = 0; i < z.length; i += 8192) b += String.fromCharCode(...z.subarray(i, i + 8192)); vani = true; N.saveFile(`Troskovi-${k}.xlsx`, btoa(b)); });
  },
  mj(v) { const k = mjPomak(mj, +v); if (k > danas().slice(0, 7)) return; mj = k; izabran = null; crtaj(); },
  kmj(v) { mj = v; izabran = null; crtaj(); },
  oko() { izmjena(() => { S.skriveno = !S.skriveno; }); },
  seg(v) { izabran = izabran === v ? null : v; crtaj(); },
  dodaj() { forma = { i: '', t: '', d: danas(), n: '' }; fTrosak(); },
  uredi(v) { const t = S.troskovi.find(x => x.id === v); forma = { id: v, i: uTekst(t.i), t: t.t, d: t.d, n: t.n }; fTrosak(); },
  tipl(v) { const l = uMj(per()).filter(t => t.t === v).sort(poredak); otvori(`${glava(tip(v).ime)}<p class="m">${godina ? per() + '. godina,' : mjIme(mj)} ukupno ${km(zbir(l))}</p><div>${l.map(t => redTr(t, true)).join('')}</div>`); },
  zatvori,
  tas(v) {
    const f = forma; let s = f.nov ? '' : f.i; if (v === 'x' && f.nov) s = f.i; f.nov = false;
    if (v === 'x') s = s.slice(0, -1);
    else if (v === ',') { if (!s.includes(',')) s = (s || '0') + ','; }
    else if (s.includes(',') ? s.split(',')[1].length < 2 : s.length < 7) s = (s === '0' ? '' : s) + v;
    f.i = s; if (f.plan) return fPlan(); $('#izn').outerHTML = iznosHtml();
  },
  ftip(v) { forma.t = v; fTrosak(); }, fdan(v) { forma.d = v; fTrosak(); }, fsamo(v) { forma.samo = !!v; fIznos(); },
  snimi() {
    const f = forma, i = uFen(f.i); if (!i) return toast('Upiši iznos.'); if (!f.t) return toast('Izaberi tip troška.');
    const nov = { k: Date.now(), ...(f.id && S.troskovi.find(x => x.id === f.id)), ...(f.r && { r: f.r }), id: f.id || uid(), d: f.d, t: f.t, i, n: f.n.trim() };
    mj = f.d.slice(0, 7); zatvori(); izmjena(() => { S.troskovi = S.troskovi.filter(x => x.id !== nov.id).concat(nov); }, `${tip(f.t).ime}: ${km(i)} sačuvano.`);
  },
  brisi() { const id = forma.id; zatvori(); izmjena(() => { S.troskovi = S.troskovi.filter(x => x.id !== id); }, 'Trošak je obrisan.', true); },
  /* ---- podešavanja ---- */
  iznos() { fIznosZa(danas().slice(0, 7)); }, fmj(v) { fIznosZa(mjPomak(forma.k, +v)); },
  rodn() { forma = { x: null, ime: '', d: '', o: 'drugo' }; fRodj(); }, rodo(v) { forma.o = v; fRodj(); },
  cest(v) { const r = S.rodj[v]; forma = { x: +v, i: +danas().slice(0, 4), ime: r.ime }; forma.txt = cestitka(r, forma.i); fCestitka(); },
  drugac() { forma.txt = cestitka(S.rodj[forma.x], ++forma.i); fCestitka(); },
  salji(v) { const t = forma.txt.trim(); if (!t) return toast('Upiši poruku.'); if (N) N.send(v, t); },
  rodu(v) { const r = S.rodj[v]; forma = { x: +v, ime: r.ime, d: r.d ? `${+r.d.slice(3)}.${+r.d.slice(0, 2)}.` : '', o: r.o }; fRodj(); },
  snimirodj() {
    const f = forma, ime = f.ime.trim(), d = f.d.trim() ? uDan(f.d) : ''; if (!ime) return toast('Upiši ime.'); if (d === null) return toast('Upiši dan i mjesec, npr. 15.4.');
    zatvori(); izmjena(() => { if (f.x === null) S.rodj.push({ ime, d, o: f.o }); else S.rodj[f.x] = { ime, d, o: f.o }; }, 'Rođendan je sačuvan.');
  },
  brisirodj() { const x = forma.x; zatvori(); izmjena(() => { S.rodj.splice(x, 1); }, 'Osoba je obrisana.', true); },
  snimiizn() { const f = forma, i = uFen(f.i || '0'), k = f.k; zatvori(); izmjena(() => { if (f.samo) S.samo[k] = i; else { delete S.samo[k]; S.od[k] = i; } }, `Iznos za ${mjIme(k).toLowerCase()} je sačuvan.`); },
  pdf() { vani = true; N.pickPdf(); },
  plan() { const k = planMj() || mjPomak(danas().slice(0, 7), 1); trazi(() => otvoriPlan(k)); },
  pbir(v) { const f = forma; f[f.sta] = f.i; f.sta = v; f.i = f[v]; f.nov = true; fPlan(); },
  pbrzo(v) { const f = forma; f[f.sta] = f.i; f.dod = v ? uTekst(+v) : '0'; f.sta = 'dod'; f.i = f.dod; f.nov = true; fPlan(); },
  snimiplan() {
    const f = forma, k = f.k, p = mjPomak(k, -1), o = uFen(f.ost || '0'), d = uFen(f.dod || '0');
    zatvori(); izmjena(() => {
      if (o !== Math.max(0, f.cist)) { S.kor[p] = (S.kor[p] || 0) + o - f.cist; if (!S.kor[p]) delete S.kor[p]; }
      if (d !== novac(k)) { S.samo[k] = d; } S.plan = k;
    }, `Novac za ${MJ[k.slice(5) - 1].toLowerCase()} je usklađen.`);
  },
  fixn(v) { const t = S.tipovi.find(q => q.id === 'fix' && !q.arh) || S.tipovi.find(q => !q.arh); forma = { x: null, ime: v || '', iz: '', dan: '1', t: t ? t.id : 'fix', vec: false }; fFix(); },
  fixu(v) { const f = S.fix.find(q => q.id === v); forma = { x: v, ime: f.ime, iz: uTekst(f.i), dan: String(f.dan), t: f.t }; fFix(); },
  fixt(v) { forma.t = v; fFix(); }, fixv(v) { forma.vec = !!v; fFix(); },
  snimifix() {
    const f = forma, ime = f.ime.trim(), i = uFen(f.iz), dan = /^\d{1,2}$/.test(f.dan.trim()) ? +f.dan : 0, k = danas().slice(0, 7);
    if (!ime) return toast('Upiši naziv, npr. Kirija.'); if (!i) return toast('Upiši iznos.'); if (dan < 1 || dan > 31) return toast('Dan mora biti od 1 do 31.');
    zatvori(); izmjena(() => {
      if (!S.tipovi.some(t => t.id === f.t)) vratiTip(S, TIP_FIX);
      if (f.x) Object.assign(S.fix.find(q => q.id === f.x), { ime, i, dan, t: f.t }); else S.fix.push({ id: 'f' + uid(), ime, i, dan, t: f.t, od: f.vec ? mjPomak(k, 1) : k, do: '' });
      upisiFix();
    }, `${ime}: ${cifre(i)} ${S.valuta} svaki mjesec.`);
  },
  brisifix() { const x = forma.x; zatvori(); izmjena(() => { S.fix = S.fix.filter(f => f.id !== x); }, 'Više se ne upisuje. Stari unosi ostaju.', true); },
  val(v) { izmjena(() => { S.valuta = v; }); },
  sat() { izmjena(() => { S.sat.on = !S.sat.on; }); },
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
  brisitip() { const id = forma.id; zatvori(); izmjena(() => { if (S.troskovi.some(t => t.t === id) || S.fix.some(f => f.t === id)) tip(id).arh = true; else S.tipovi = S.tipovi.filter(t => t.id !== id); }, 'Tip je obrisan.', true); },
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
self.naIzlaz = () => { otisao = Date.now(); if (!vani && !ceka) { const c = dost || tab === 'pod'; dost = false; if (forma && forma.plan) zatvori(); zakljucaj(); if (tab === 'pod') tab = 'dom'; if (c) crtaj(); } };
self.naPovratak = () => {
  vani = false; const T = danas();
  if (T !== zadnjiDan) { if (mj === zadnjiDan.slice(0, 7)) mj = T.slice(0, 7); zadnjiDan = T; }
  if (!losi && upisiFix()) sacuvaj();
  if ($('#list').hidden) crtaj();
  if (otisao && Date.now() - otisao > 600000 && $('#list').hidden) pozdrav();
};
/* Dodir na obavještenje „Unesi potrošnju“: odmah tastatura za iznos, a započet unos ostaje */
self.otvoriUnos = () => { const e = $('#poz'); if (e) e.remove(); if ($('#list').hidden || !forma) A.dodaj(); };
self.osvjezi = () => { if ($('#list').hidden) crtaj(); };
self.javi = t => { crtaj(); toast(t); };
self.vraceno = t => {
  let x; try { x = JSON.parse(t); } catch { x = null; }
  if (!ispravno(x)) return toast('Ovaj fajl nije kopija iz ove aplikacije.');
  otvori(`${glava('Vratiti podatke iz kopije?')}<p>U kopiji: troškova ${x.troskovi.length}, tipova ${x.tipovi.filter(q => !q.arh).length}. Zamijeniće sve što je sada u aplikaciji (troškova ${S.troskovi.length}).</p><button class="pri" id="dav">Vrati iz kopije</button>`);
  $('#dav').onclick = () => { const bio = losi; losi = ''; zatvori(); if (!izmjena(() => { S = dopuni(x); upisiFix(); }, 'Podaci su vraćeni.', !bio)) losi = bio; };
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
if (!losi && (upisiFix() || prvi)) sacuvaj(); // obavještenje računa iz sačuvanog fajla
crtaj(); if (N) pozdrav();
