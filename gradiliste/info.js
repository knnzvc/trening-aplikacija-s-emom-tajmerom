'use strict';
/* Kartica Info: podaci o trasi, procenat završenosti, materijali iz predmjera i zahtjevi za ponudu u PDF-u.
   Podaci o ugovorenom poslu nisu u repozitoriju: ugrađuju se pri pravljenju APK-a (podaci.js, vidi android/build.sh), a mogu se i učitati iz Excela.
   Učitava se prije app.js; ono što je tamo (S, izmjena, otvori…) koristi se tek kad se kartica otvori. */
const INFO_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke="none" d="M12 1.5a10.5 10.5 0 1 0 0 21a10.5 10.5 0 1 0 0-21ZM12 3.7a8.3 8.3 0 1 1 0 16.6a8.3 8.3 0 1 1 0-16.6ZM10.7 10.3h2.6v7h-2.6ZM12 6.2a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3Z"/></svg>';
/* Spomenik na Tjentištu, dva krila od lomljenih ploča: svaka strana obrisa je jedna ploča prema sredini krila. */
const krilo = (t, c) => t.map((p, i) => { const q = t[(i + 1) % t.length]; return `<path fill="${['#ffffff', '#dfe5e1', '#f1f4f1', '#c3ccc6', '#e9eeea', '#aeb9b2'][(i * 5 + 1) % 6]}" d="M${p}L${q}L${c}Z"/>`; }).join('');
const SPOMENIK = `<svg viewBox="0 0 200 150"><g class="k1">${krilo([[91, 146], [56, 146], [43, 122], [50, 111], [25, 95], [32, 81], [9, 64], [21, 53], [5, 35], [29, 36], [32, 20], [49, 27], [59, 9], [71, 21], [84, 14], [79, 38], [89, 54], [82, 74], [92, 94], [86, 117]], [63, 78])}</g><g class="k2">${krilo([[109, 146], [146, 146], [156, 124], [149, 113], [174, 99], [167, 84], [191, 69], [180, 56], [196, 40], [172, 38], [171, 20], [153, 26], [145, 5], [131, 17], [117, 9], [121, 34], [111, 51], [119, 72], [108, 92], [115, 118]], [139, 76])}</g></svg>`;
const PUTEVI = '<svg viewBox="0 0 105 88"><path fill="#cc3333" d="M50 0H105C79 13 80 75 57 88H0C27 75 29 11 50 0Z"/><path fill="#330066" d="M60 0H92C70 13 66 76 44 88H14C36 76 41 9 60 0Z"/><path fill="none" stroke="#fff" stroke-width="3.5" stroke-dasharray="8.5 5" d="M77 1C62 9 49 79 28 87"/></svg>';

const POD = () => self.PODACI || null;
let infoPod = null, fazaM = '', matKes = null;
const kolicina = n => { const [a, b] = (Math.round(n * 100) / 100).toFixed(2).split('.'); return a.replace(/\B(?=(\d{3})+$)/g, '.') + (b === '00' ? '' : ',' + b.replace(/0$/, '')); };
const stac = m => `${Math.floor(m / 1000)}+${(m % 1000).toFixed(0).padStart(3, '0')}`;
const km = m => kolicina(m / 1000);

/* ---- podaci ---- */
const infoOk = {
  trasa: t => jeObjekat(t) && ['faze', 'kontakt'].every(k => t[k] == null || jeObjekat(t[k])) && Object.values(t.faze || {}).every(p => Number.isFinite(p) && p >= 0 && p <= 100) && Object.values(t.kontakt || {}).every(x => typeof x === 'string')
    && (t.podaci == null || (Array.isArray(t.podaci) && t.podaci.every(r => Array.isArray(r) && r.length === 2 && r.every(x => typeof x === 'string')))) && ['napomena', 'naslov'].every(k => t[k] == null || typeof t[k] === 'string'),
  predmjer: p => jeObjekat(p) && typeof p.ime === 'string' && typeof p.dan === 'string' && Array.isArray(p.stavke) && p.stavke.every(s => jeObjekat(s) && ['list', 'faza', 'opis', 'jm', 'odj'].every(k => typeof s[k] === 'string') && Number.isFinite(s.kol) && s.k == null && s.g == null)
};
const trasa = () => S.trasa || {}, trasaZaUpis = () => (S.trasa = S.trasa || {});
const osnovni = () => trasa().podaci || (POD() ? POD().trasa.osnovno : []);
const zaUpisPodatke = () => (trasaZaUpis().podaci = trasa().podaci || osnovni().map(r => [...r]));
const naslovTrase = () => trasa().naslov || (POD() ? POD().trasa.naslov : '');
const fazeTrase = () => (POD() ? POD().trasa.faze : [{ id: 'sve', naziv: 'Cijelo gradilište' }]);
const pctFaze = id => (trasa().faze || {})[id] || 0;
function ukupnoPct() { const f = fazeTrase(), d = x => (x.do == null ? 1 : x.do - x.od); return f.reduce((a, x) => a + d(x) * pctFaze(x.id), 0) / f.reduce((a, x) => a + d(x), 0); }
/* Učitani Excel zamjenjuje predmjer; most čije su količine uzete iz projekta (oznaka k) ostaje */
const stavkeSve = () => { const u = POD() ? POD().stavke : []; return S.predmjer ? [...S.predmjer.stavke, ...u.filter(s => s.k)] : u; };
function materijali() {
  const kljuc = `${S.predmjer ? S.predmjer.dan + S.predmjer.ime + S.predmjer.stavke.length : ''}|${fazaM}`;
  if (!matKes || matKes.kljuc !== kljuc) { const sve = stavkeSve(); matKes = { kljuc, faze: PREDMJER.faze(sve), l: PREDMJER.materijali(fazaM ? sve.filter(s => s.faza === fazaM) : sve) }; }
  return matKes;
}
const armature = () => (POD() ? POD().armatura.filter(a => !fazaM || a.faza === fazaM) : []);
const zbirKg = l => l.reduce((n, r) => n + r[2], 0);
const zbirTekst = g => g.zbir.map(z => `${kolicina(z.kol)}\u00a0${z.jm}`).join(' + ') + (g.tona ? ` (oko ${kolicina(g.tona)}\u00a0t)` : '');
/* Šta piše uz materijal: na ekranu i u zahtjevu za ponudu */
const UZ = {
  armatura: ['Rebraste šipke i zavarene mreže za potporne zidove, propuste i mostove.', 'Navedite da li nudite i sječenje i savijanje po nacrtima, i dostavite ateste.'],
  beton: ['Gotov beton po klasama. Uz svaku stavku piše gdje se ugrađuje.', 'Navedite udaljenost betonare, prevoz mikserom, cijenu pumpe i dostavite dokaz o kvalitetu za svaku klasu betona.'],
  sipovi: ['Bušeni šipovi za mostove, za izvođača: bušenje, armaturni koševi, betoniranje i obrada glave. Beton i armatura su ovdje navedeni da ponuda bude potpuna, a stoje i u karticama Beton i Armatura.', 'Ponudu dajte po metru dužnom šipa, posebno sa vašim i posebno sa našim betonom i armaturom. Navedite garnituru kojom bušite, dnevni učinak, cijenu dolaska i odlaska opreme, ispitivanje šipova i kad možete početi.'],
  betcijevi: ['Prefabrikovane betonske cijevi za propuste ispod puta.', 'Navedite dužinu jedne cijevi, nosivost, način spajanja i cijenu istovara.'],
  cijevi: ['Drenažne, PVC i PEHD cijevi, šahtovi i poklopci.', 'Navedite proizvođača, klasu krutosti i dužinu cijevi, i cijenu spojnica i zaptivki.'],
  rigoli: ['Betonski elementi za odvodnju uz put i ivičnjaci.', 'Navedite klasu betona, dimenzije i težinu komada i cijenu istovara.'],
  asfalt: ['Nosivi i habajući sloj kolovoza. Težina u tonama je okvirna, računata sa 2,4 t po m³.', 'Navedite cijenu po m² i po toni, udaljenost asfaltne baze i da li je ugradnja uključena.'],
  kamen: ['Kameni materijal za kolovoz, nasipe, bankine i filter. Količine su u zbijenom stanju, osim gdje piše drugačije.', 'Navedite kamenolom, cijenu po m³ i po toni, prevoz i dostavite nalaz o ispitivanju materijala.'],
  izolacija: ['Hidroizolacija mostova i zidova, geotekstil i zaptivne mase.', 'Navedite proizvođača i dostavite tehničke listove.'],
  ograda: ['Odbojne ograde sa završnim elementima, ograde na mostu i smjerokazi.', 'Navedite proizvođača, dostavite certifikat za klasu zadržavanja i cijenu montaže.'],
  znakovi: ['Saobraćajni znakovi sa stubovima.', 'Navedite klasu folije, garanciju i cijenu montaže.'],
  oznake: ['Uzdužne i poprečne oznake na kolovozu.', 'Navedite vrstu boje, količinu po m² i da li je izvođenje uključeno.'],
  elektro: ['Kablovi, stubovi, svjetiljke i ormari za javnu rasvjetu.', 'Navedite proizvođača i tip opreme i dostavite tehničke listove.'],
  most: ['Oprema i elementi za mostove: užad, kotve, ležajevi, dilatacije.', 'Navedite proizvođača, rok izrade i dostavite certifikate i tehničke listove.'],
  radovi: ['Radovi za koje se ne nabavlja materijal: iskopi, iskolčenje, oplate, skele, ispitivanja.', 'Navedite jediničnu cijenu, rok i opremu kojom radite.']
};

/* ---- ekrani ---- */
function linijaTrase() {
  const f = fazeTrase(); if (f[0].do == null) return '';
  const L = f[f.length - 1].do; return `<div class="put" role="img" aria-label="Trasa po fazama">${f.map(x => `<i style="flex:${Math.max(x.do - x.od, L * .06)}"><u style="width:${pctFaze(x.id)}%"></u></i>`).join('')}</div><div class="gdje"><span>Tjentište</span><span>Foča</span></div>`;
}
const redP = ([a, b]) => `<div class="po2"><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`;
const objekti = () => (POD() ? POD().trasa.objekti.map(([n, l]) => `<div class="sec"><h2>${esc(n)}</h2><ul class="tac">${l.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('') : '');
function vInfo() {
  if (infoPod) return infoPod === 'mat' ? vMaterijali() : vMaterijal(infoPod);
  const p = POD(), f = fazeTrase(), L = p ? f[f.length - 1].do : 0, uk = ukupnoPct(), t = trasa(), ima = stavkeSve().length;
  return `<div class="sec inf"><div class="zg">${SPOMENIK}</div><h2>${esc(naslovTrase() || 'Podaci o gradilištu')}</h2>${p ? `<p>${esc(p.trasa.kratko)}</p><p class="velik num"><b>${km(L)}</b> km ukupno</p>` : ''}${linijaTrase()}
      <div class="proc"><b class="num">${kolicina(Math.round(uk * 10) / 10)}\u00a0%</b> završeno<div class="traka"><i style="width:${uk}%"></i></div></div><div class="row"><button class="pri" data-a="infoCitanje">Pokaži za čitanje</button><button data-a="infoNaslov">Promijeni naziv</button></div></div>
    <div class="sec"><h2>Završenost</h2><p class="m">Dodirni fazu i upiši koliko je urađeno.${p ? ' Ukupan procenat se računa po dužini faza.' : ''}</p>${f.map(x => `<button class="who li" data-a="infoPct" data-id="${esc(x.id)}" data-f="pct${esc(x.id)}"><span class="g">${esc(p ? x.id : x.naziv)}${p ? `<small>${esc(x.naziv)}, ${km(x.do - x.od)} km<br>km ${stac(x.od)} – ${stac(x.do)}</small>` : ''}<span class="traka"><i style="width:${pctFaze(x.id)}%"></i></span></span><b class="num">${kolicina(pctFaze(x.id))}\u00a0%</b></button>`).join('')}</div>
    <div class="sec"><h2>Materijali i ponude</h2><p>${ima ? 'Količine i opisi iz predmjera, po materijalima. Za svaki materijal se pravi poseban PDF za traženje ponude.' : 'Učitaj predmjer u Excelu, pa će se ovdje pojaviti količine po materijalima.'}</p>${ima ? '<button class="pri" data-a="infoIdi" data-v="mat">Otvori materijale</button>' : ''}</div>
    <div class="sec"><h2>Osnovni podaci</h2><p class="m">Dodirni podatak da ga promijeniš.</p>${osnovni().map((r, i) => `<button class="who li" data-a="infoPodatak" data-i="${i}" data-f="pod${i}"><span class="g"><small>${esc(r[0])}</small>${esc(r[1])}</span></button>`).join('')}<button data-a="infoPodatak" data-i="-1">Dodaj podatak</button></div>
    ${objekti()}${p ? `<div class="sec"><details><summary>Potporni zidovi (${p.trasa.zidovi.length})</summary><div class="f">${tabZidova()}</div></details></div>` : ''}
    <div class="sec"><h2>Moja napomena</h2><p class="op">${t.napomena ? esc(t.napomena) : '<span class="m">Još nema napomene.</span>'}</p><button data-a="infoNapomena">${t.napomena ? 'Promijeni' : 'Upiši napomenu'}</button></div>
    <div class="sec"><h2>Predmjer iz Excela</h2><p>${S.predmjer ? `Učitan je „${esc(S.predmjer.ime)}“, ${esc(S.predmjer.dan)}, ${rijec(S.predmjer.stavke.length, 'stavka', 'stavke', 'stavki')}.` : p ? `Ugrađen je predmjer za ovaj put, ${rijec(ima, 'stavka', 'stavke', 'stavki')}.` : 'Nijedan predmjer nije učitan.'}</p><p class="m">Kad dobiješ novi predmjer (.xlsx), učitaj ga i aplikacija sama razvrsta količine i opise. Sve se čita na telefonu, fajl se nigdje ne šalje. Cijene se ne čitaju.</p>${!N || N.pickExcel ? '<button data-a="infoExcel">Učitaj Excel</button>' : ''}${S.predmjer ? `<button data-a="infoVrati">${p ? 'Vrati ugrađeni predmjer' : 'Ukloni učitani predmjer'}</button>` : ''}</div>`;
}
const tabZidova = () => `<table class="num"><thead><tr><th scope="col" style="text-align:left">Zid</th><th scope="col">Vrsta</th><th scope="col">Dužina</th></tr></thead>${POD().trasa.zidovi.map(z => `<tr><th scope="row">${esc(z[0])}<small class="m" style="display:block;font-weight:400">${z.length > 4 ? `km ${stac(z[4])} – ${stac(z[5])}` : esc(z[3])}</small></th><td>${esc(z[1])}</td><td>${kolicina(z[2])} m</td></tr>`).join('')}</table>`;
const izborFaze = () => `<label>Faza<select id="infoFaza">${['', ...materijali().faze].map(f => `<option value="${esc(f)}"${f === fazaM ? ' selected' : ''}>${esc(f || 'Sve faze zajedno')}</option>`).join('')}</select></label>`;
const glavniZbir = m => m.kat === 'radovi' ? '' : m.kat === 'sipovi' ? sipovi().map(s => `<span>${esc(s.naziv)}: <b class="num">${kolicina(s.uk[s.sipke ? 3 : 1])}\u00a0m</b></span>`).join('') : m.grupe.slice(0, 40).map(g => `<span>${esc(g.naziv || m.naziv)}: <b class="num">${zbirTekst(g)}</b></span>`).slice(0, 4).join('');
function kontakt() { const k = trasa().kontakt || {}, a = String(self.AUTOR || '').replace(/^Napravio\s+/i, '').split(','); return { ime: k.ime ?? (a[0] || S.potpis).trim(), tel: k.tel ?? (a[1] || '').trim(), mejl: k.mejl || '', firma: k.firma ?? (POD() ? POD().trasa.kontakt.firma : ''), mjesto: k.mjesto ?? (POD() ? POD().trasa.kontakt.mjesto : '') }; }
function vMaterijali() {
  const { l } = materijali(), k = kontakt();
  return `<div class="sec">${izborFaze()}</div>${l.map(m => `<button class="sec kat" data-a="infoIdi" data-v="${m.kat}" data-f="kat${m.kat}"><h2>${esc(m.naziv)}</h2><small>${esc(m.opis)}</small>${glavniZbir(m)}${!['radovi', 'sipovi'].includes(m.kat) && m.grupe.length > 4 ? `<small>i još ${m.grupe.length - 4}</small>` : ''}</button>`).join('')}
    <div class="sec"><h2>Kontakt u zahtjevu za ponudu</h2><p>${[k.firma, k.ime, k.tel, k.mejl, k.mjesto].filter(Boolean).map(esc).join('<br>')}</p><button data-a="infoKontakt">Promijeni</button></div>`;
}
const DUGO = 170;
function karticaStavke(s, vise) {
  const f = Object.entries(s.faze), kr = s.opis.length > DUGO ? s.opis.slice(0, s.opis.lastIndexOf(' ', DUGO)) + '…' : s.opis;
  return `<div class="li sta">${s.opis.length > DUGO ? `<details class="opd"><summary><span><span class="kr">${esc(kr)}</span><span class="pu">${esc(s.opis)}</span></span></summary></details>` : `<p>${esc(s.opis)}</p>`}<p class="num kolc"><b>${kolicina(s.kol)}\u00a0${esc(s.jm)}</b>${vise && f.length > 1 ? `<small class="m">${f.map(([a, b]) => `${esc(a)}: ${kolicina(b)}`).join('<br>')}</small>` : vise ? `<small class="m">${esc(f[0][0])}</small>` : ''}</p></div>`;
}
const tabSipki = l => `<table class="num"><thead><tr><th scope="col" style="text-align:left">Prečnik</th><th scope="col">Dužina</th><th scope="col">Težina</th></tr></thead>${l.map(r => `<tr><th scope="row">Ø${r[0]}</th><td>${kolicina(r[1])} m</td><td>${kolicina(r[2])} kg</td></tr>`).join('')}<tr class="jak"><th scope="row">Ukupno</th><td></td><td>${kolicina(zbirKg(l))} kg</td></tr></table>`;
const tabPoz = l => `<table class="num poz"><thead><tr><th scope="col" style="text-align:left">Ozn.</th><th scope="col">Ø</th><th scope="col">Dužina</th><th scope="col">Kom</th><th scope="col">Ukupno</th></tr></thead>${l.map(r => `<tr><th scope="row">${esc(r[0])}</th><td>${r[1]}</td><td>${r[2].toFixed(2).replace('.', ',')}</td><td>${r[3]}</td><td>${kolicina(r[4])}</td></tr>`).join('')}</table>`;
const mrezaTekst = a => a.mreza ? `Mreže Q-257, tabla 600 x 215 cm: ${a.mreza[0]} kom, cijele table ${kolicina(a.mreza[1])} kg, ugrađeno ${kolicina(a.mreza[2])} kg.` : '';
function vArmatura() {
  const l = armature(); if (!l.length) return '';
  return `<h2>Armatura po prečnicima</h2><p class="m">Iz nacrta i specifikacija armature. Ovo je razrada količina odozgo, ne dodaje se na njih.</p>${l.map(a => `<div class="sec"><h2>${esc(a.naziv)}</h2><p class="m">Izvor: ${esc(a.izvor)}</p>${tabSipki(a.sipke)}${a.mreza ? `<p>${mrezaTekst(a)}</p>` : ''}${a.dijelovi.length ? `<details><summary>Po dijelovima (${a.dijelovi.length})</summary><div class="f">${a.dijelovi.map(d => `<h3>${esc(d.ime)}${d.tip ? `, ${esc(d.tip)}` : ''}</h3>${d.poz ? tabPoz(d.poz) : tabSipki(d.sipke)}`).join('')}</div></details>` : ''}</div>`).join('')}<button data-a="infoArmPdf">Specifikacija armature (PDF)</button>`;
}
/* Raspored šipova: iz projekta mosta (podaci.js) i iz predmjera, po stubovima */
function sipovi() {
  const l = [], p = POD() && POD().sipovi, sir = x => x.reduce((a, r) => a.map((n, i) => (i ? n + r[i] : n)), ['Ukupno', ...Array(x[0].length - 1).fill(0)]);
  if (p && (!fazaM || fazaM === p.faza)) { const u = sir(p.redovi); u[2] = ''; l.push({ naziv: p.naziv, tekst: p.tekst, glave: ['Mjesto', 'Kom', 'Jedan (m)', 'Ukupno (m)', 'Čelik (kg)'], redovi: p.redovi, uk: u, sipke: p.sipke }); }
  for (const f of PREDMJER.sipoviPo(stavkeSve())) if (!fazaM || fazaM === f.faza) l.push({ naziv: `Po stubovima, ${f.faza}`, tekst: 'Prečnik i broj šipova po stubu nisu upisani u predmjeru.', glave: ['Stub', 'Bušenje (m)', 'Beton (m³)', 'Armatura (kg)'], redovi: f.redovi.map(r => [`Pilot ${r[0]}`, ...r.slice(1)]), uk: sir(f.redovi) });
  return l;
}
const celija = c => (typeof c === 'number' ? kolicina(c) : c);
const vSipovi = () => sipovi().map(s => `<div class="sec"><h2>${esc(s.naziv)}</h2><p class="m">${esc(s.tekst)}</p><div class="sir"><table class="num poz"><thead><tr>${s.glave.map((g, i) => `<th scope="col"${i ? '' : ' style="text-align:left"'}>${esc(g).replace(' (', '<br>(')}</th>`).join('')}</tr></thead>${[...s.redovi, s.uk].map((r, i) => `<tr${i === s.redovi.length ? ' class="jak"' : ''}>${r.map((c, j) => (j ? `<td>${celija(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join('')}</tr>`).join('')}</table></div>${s.sipke ? `<h3>Armatura šipova po prečnicima</h3>${tabSipki(s.sipke)}` : ''}</div>`).join('');
function vMaterijal(k) {
  const m = materijali().l.find(x => x.kat === k), nap = POD() && !S.predmjer && POD().napomene[k] || [];
  if (!m) return `<div class="sec">${izborFaze()}</div><p>U ovoj fazi nema ovog materijala.</p>`;
  return `<div class="sec"><p>${UZ[k][0]}</p>${nap.map(t => `<p class="m">${esc(t)}</p>`).join('')}${izborFaze()}<button class="pri" data-a="infoPonuda" data-v="${k}">Zahtjev za ponudu (PDF)</button></div>${m.grupe.map(g => `<div class="sec"><h2>${esc(g.naziv || m.naziv)}</h2><p class="num zb"><b>${k === 'radovi' || k === 'sipovi' ? rijec(g.stavke.length, 'stavka', 'stavke', 'stavki') : zbirTekst(g)}</b></p>${g.stavke.map(s => karticaStavke(s, !fazaM)).join('')}</div>`).join('')}${k === 'armatura' ? vArmatura() : k === 'sipovi' ? vSipovi() : ''}`;
}
function infoNaslov() { const m = infoPod && infoPod !== 'mat' ? materijali().l.find(x => x.kat === infoPod) : null; return !infoPod ? ['Info', 'podaci o trasi'] : infoPod === 'mat' ? ['Materijali', fazaM || 'sve faze'] : [m ? m.naziv : 'Materijal', fazaM || 'sve faze']; }
const infoNazad = () => { if (!infoPod) return false; infoPod = infoPod === 'mat' ? null : 'mat'; render(); scrollTo(0, 0); return true; };

/* ---- PDF ---- */
function zaglavljePdf(naslov) { return { naslov, podnaslov: naslovTrase(), datum: `${T.d}.${T.m + 1}.${T.y}.` }; }
const sipkePdf = l => ({ v: 'tab', glave: ['Prečnik', 'Dužina (m)', 'Težina (kg)'], redovi: l.map(r => [`Ø${r[0]}`, kolicina(r[1]), kolicina(r[2])]), uk: ['Ukupno', '', kolicina(zbirKg(l))] });
function zahtjev(k) {
  const m = materijali().l.find(x => x.kat === k), c = kontakt(), d = [];
  d.push({ v: 'p', t: `Poštovani, molimo vas za ponudu za ${naslovTrase() ? `gradilište „${naslovTrase()}“` : 'naše gradilište'}${fazaM ? `, ${fazaM}` : ''}, prema količinama i opisima ispod.` }, { v: 'p', t: `U ponudi navedite jediničnu cijenu bez PDV-a, rok isporuke, prevoz do gradilišta, uslove plaćanja i do kada ponuda važi. ${UZ[k][1]}` });
  if (c.mjesto) d.push({ v: 'p', t: `Mjesto isporuke: ${c.mjesto}.` });
  let br = 0; for (const g of m.grupe) {
    d.push({ v: 'h', t: g.naziv || m.naziv });
    for (const s of g.stavke) d.push({ v: 'red', br: `${++br}.`, t: s.opis, s: fazaM ? '' : Object.entries(s.faze).map(([a, b]) => `${a}: ${kolicina(b)}`).join(';  '), kol: kolicina(s.kol), jm: s.jm });
    if (g.stavke.length > 1 && !['radovi', 'elektro', 'sipovi'].includes(k)) d.push({ v: 'uk', t: 'Ukupno', kol: g.zbir.map(z => `${kolicina(z.kol)} ${z.jm}`).join(' + ') }); if (g.tona) d.push({ v: 'p', t: `Okvirna težina: ${kolicina(g.tona)} t.` });
  }
  if (k === 'sipovi') for (const s of sipovi()) { d.push({ v: 'h', t: s.naziv }, { v: 'p', t: s.tekst }, { v: 'tab', glave: s.glave, redovi: s.redovi.map(r => r.map(celija)), uk: s.uk.map(celija) }); if (s.sipke) d.push({ v: 'h2', t: 'Armatura šipova po prečnicima' }, sipkePdf(s.sipke)); }
  if (k === 'armatura') for (const a of armature()) { d.push({ v: 'h', t: `Po prečnicima: ${a.naziv}` }, sipkePdf(a.sipke)); if (a.mreza) d.push({ v: 'p', t: mrezaTekst(a) }); }
  if (k === 'armatura' && armature().length) d.push({ v: 'p', t: 'Pregled po prečnicima je iz nacrta armature i razrada je gornjih količina, ne dodaje se na njih.' });
  d.push({ v: 'p', t: 'Količine su iz predmjera radova. Obračun je po stvarno isporučenim količinama.' }, { v: 'h', t: 'Kontakt' }, { v: 'p', t: [c.firma, c.ime, c.tel, c.mejl].filter(Boolean).join('\n') });
  return { ...zaglavljePdf(`Zahtjev za ponudu: ${m.naziv}`), blokovi: d };
}
function specifikacija() {
  const d = [{ v: 'p', t: 'Količine iz nacrta i specifikacija armature, po prečnicima i po dijelovima objekta.' }];
  for (const a of armature()) {
    d.push({ v: 'h', t: a.naziv }, sipkePdf(a.sipke)); if (a.mreza) d.push({ v: 'p', t: mrezaTekst(a) });
    for (const x of a.dijelovi) d.push({ v: 'h2', t: `${a.dijelovi.length > 1 && a.faza !== 'Faza I' && a.faza !== 'Faza II' ? a.naziv + ': ' : ''}${x.ime}${x.tip ? `, ${x.tip}` : ''}` }, x.poz ? { v: 'tab', glave: ['Oznaka', 'Ø (mm)', 'Dužina (m)', 'Komada', 'Ukupno (m)'], redovi: x.poz.map(r => [r[0], r[1], r[2].toFixed(2).replace('.', ','), r[3], kolicina(r[4])]) } : sipkePdf(x.sipke));
  }
  return { ...zaglavljePdf('Specifikacija armature'), blokovi: d };
}
const imeFajla = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'dj').replace(/Đ/g, 'Dj').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '');
let praviPdf = false;
async function izdajPdf(d, ime) { if (praviPdf) return; praviPdf = true; toast('Pravim PDF…'); try { preuzmi(`${imeFajla(ime)}${fazaM ? '-' + imeFajla(fazaM) : ''}.pdf`, await PDF.build(d), PM); } catch (e) { toast('PDF nije napravljen. Pokušaj ponovo.'); } praviPdf = false; }

/* ---- Excel ---- */
self.stigaoExcel = async (ime, b64) => {
  if (!b64) return toast('Fajl nije učitan. Veći je od 20 MB ili se ne može otvoriti.'); toast('Čitam predmjer…');
  let l; try { l = PREDMJER.stavke(await PREDMJER.citaj(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer)); } catch (e) { return toast('Ovo nije Excel fajl .xlsx. Stari .xls otvori u Excelu i sačuvaj kao .xlsx.'); }
  if (!l.length) return toast('U fajlu nema stavki. Tabela treba da ima kolone za opis, jedinicu mjere i količinu.');
  const m = PREDMJER.materijali(l), dalje = () => {
    otvori(`<div class="f"><h2>Učitati ovaj predmjer?</h2><p style="overflow-wrap:anywhere"><b>${esc(ime)}</b></p><p>Pročitano: ${rijec(l.length, 'stavka', 'stavke', 'stavki')}, ${PREDMJER.faze(l).map(esc).join(', ')}.</p><ul class="tac">${m.map(x => `<li>${esc(x.naziv)}: ${x.n}</li>`).join('')}</ul><p class="m">Uporedi nekoliko količina s Excelom prije nego pošalješ zahtjev za ponudu.${POD() ? ' Količine za most Sutjeska i armatura po prečnicima ostaju iz projekta.' : ''}</p><div class="row dno"><button data-a="zatvori">Odustani</button><button class="pri" id="da">Učitaj</button></div></div>`);
    $('#da').onclick = () => { zatvori(); fazaM = ''; saVracanjem('Predmjer je učitan.', () => { S.predmjer = { ime: String(ime).slice(0, 120), dan: `${T.d}.${T.m + 1}.${T.y}.`, stavke: l }; }); tab = 'info'; infoPod = 'mat'; render(); scrollTo(0, 0); };
  }; $('#toast').hidden = true; cimMoze(dalje);
};

const INFO_A = {
  infoIdi(b) { infoPod = b.dataset.v; render(); scrollTo(0, 0); }, infoNazad() { infoNazad(); },
  infoPct(b) {
    const id = b.dataset.id, x = fazeTrase().find(f => f.id === id);
    otvori(`<form><h2>${esc(POD() ? `${x.id}: ${x.naziv}` : x.naziv)}</h2><label>Završeno, %<input name="p" inputmode="decimal" value="${kolicina(pctFaze(id))}" autocomplete="off"></label><input type="range" name="r" min="0" max="100" step="1" value="${pctFaze(id)}" aria-label="Završeno, procenat"><p class="bad"></p><div class="row dno"><button type="button" data-a="zatvori">Odustani</button><button class="pri">Sačuvaj</button></div></form>`, f => {
      const n = +f.p.value.trim().replace('%', '').replace(',', '.'); if (!f.p.value.trim() || !(n >= 0 && n <= 100)) return greska('Upiši broj od 0 do 100.');
      zatvori(); izmjena(() => { const t = trasaZaUpis(); (t.faze = t.faze || {})[id] = Math.round(n * 10) / 10; });
    }); const f = dlg.querySelector('form'); f.r.oninput = () => { f.p.value = f.r.value; }; f.p.oninput = () => { f.r.value = f.p.value.replace(',', '.') || 0; };
  },
  infoPodatak(b) {
    const i = +b.dataset.i, r = i < 0 ? ['', ''] : osnovni()[i];
    otvori(`<form><h2>${i < 0 ? 'Novi podatak' : 'Promijeni podatak'}</h2><label>Naziv<input name="n" maxlength="60" value="${esc(r[0])}" placeholder="npr. Rok završetka" autocomplete="off"></label><label>Podatak<textarea name="v" rows="3" maxlength="600">${esc(r[1])}</textarea></label><p class="bad"></p>${i < 0 ? '' : '<button type="submit" value="brisi" class="bri">Obriši podatak</button>'}<div class="row dno"><button type="button" data-a="zatvori">Odustani</button><button class="pri">Sačuvaj</button></div></form>`, (f, v) => {
      if (v === 'brisi') { zatvori(); return saVracanjem(`Obrisano: ${r[0]}.`, () => zaUpisPodatke().splice(i, 1)); }
      const a = [f.n.value.trim(), f.v.value.trim()]; if (!a[0] || !a[1]) return greska('Upiši naziv i podatak.');
      zatvori(); izmjena(() => { const l = zaUpisPodatke(); if (i < 0) l.push(a); else l[i] = a; });
    });
  },
  infoNaslov() { otvori(`<form><h2>Naziv puta ili gradilišta</h2><label>Naziv<textarea name="v" rows="3" maxlength="120">${esc(naslovTrase())}</textarea></label><p class="m">Isti naziv stoji i u zahtjevima za ponudu.</p><div class="row dno"><button type="button" data-a="zatvori">Odustani</button><button class="pri">Sačuvaj</button></div></form>`, f => { const v = f.v.value.replace(/\s+/g, ' ').trim(); zatvori(); izmjena(() => { trasaZaUpis().naslov = v; }); }); },
  infoNapomena() { otvori(`<form><h2>Moja napomena</h2><label>Tekst<textarea name="v" rows="7" maxlength="3000">${esc(trasa().napomena || '')}</textarea></label><p class="m">Vidi se i u „Pokaži za čitanje“.</p><div class="row dno"><button type="button" data-a="zatvori">Odustani</button><button class="pri">Sačuvaj</button></div></form>`, f => { const v = f.v.value.trim(); zatvori(); izmjena(() => { trasaZaUpis().napomena = v; }); }); },
  infoKontakt() {
    const k = kontakt(), P = [['firma', 'Firma'], ['ime', 'Ime i prezime'], ['tel', 'Telefon'], ['mejl', 'Mejl'], ['mjesto', 'Mjesto isporuke']];
    otvori(`<form><h2>Kontakt u zahtjevu za ponudu</h2>${P.map(([p, n]) => `<label>${n}<input name="${p}" maxlength="120" value="${esc(k[p])}" autocomplete="off"${p === 'tel' ? ' inputmode="tel"' : p === 'mejl' ? ' inputmode="email"' : ''}></label>`).join('')}<div class="row dno"><button type="button" data-a="zatvori">Odustani</button><button class="pri">Sačuvaj</button></div></form>`, f => { const o = Object.fromEntries(P.map(([p]) => [p, f[p].value.trim()])); zatvori(); izmjena(() => { trasaZaUpis().kontakt = o; }); });
  },
  /* Samo za čitanje, preko cijelog ekrana: bez dugmadi koja vode u ostatak aplikacije */
  infoCitanje() {
    const p = POD(), f = fazeTrase(), uk = ukupnoPct();
    otvori(`<div class="f cita"><h2>${esc(naslovTrase() || 'Podaci o gradilištu')}</h2>${p ? p.trasa.tekst.map(t => `<p>${esc(t)}</p>`).join('') + `<p class="velik num"><b>${km(f[f.length - 1].do)}</b> km ukupno</p>` : ''}${linijaTrase()}<p>Završeno je oko <b class="num">${kolicina(Math.round(uk))}\u00a0%</b> posla.</p>${p ? `<h3>Faze</h3><dl>${f.map(x => redP([`${x.id}, ${km(x.do - x.od)} km`, `${x.naziv}, završeno ${kolicina(pctFaze(x.id))} %`])).join('')}</dl>` : ''}${osnovni().length ? `<h3>Osnovni podaci</h3><dl>${osnovni().map(redP).join('')}</dl>` : ''}${p ? p.trasa.objekti.map(([n, l]) => `<h3>${esc(n)}</h3><ul class="tac">${l.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`).join('') : ''}${trasa().napomena ? `<h3>Napomena</h3><p class="op">${esc(trasa().napomena)}</p>` : ''}<div class="row dno"><button class="pri" data-a="zatvori">Zatvori</button></div></div>`);
  },
  infoPonuda(b) { const m = materijali().l.find(x => x.kat === b.dataset.v); izdajPdf(zahtjev(b.dataset.v), `Ponuda ${m.naziv}`); },
  infoArmPdf() { izdajPdf(specifikacija(), 'Specifikacija armature'); },
  infoExcel() {
    if (N) return drugaApp().pickExcel();
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.xlsx'; i.onchange = async () => { const b = new Uint8Array(await i.files[0].arrayBuffer()); let t = ''; for (let j = 0; j < b.length; j += 8192) t += String.fromCharCode(...b.subarray(j, j + 8192)); self.stigaoExcel(i.files[0].name, btoa(t)); }; i.click();
  },
  infoVrati() { fazaM = ''; saVracanjem(POD() ? 'Vraćen je ugrađeni predmjer.' : 'Predmjer je uklonjen.', () => { delete S.predmjer; }); }
};
document.addEventListener('change', e => { if (e.target.id === 'infoFaza') { fazaM = e.target.value; render(); } });
