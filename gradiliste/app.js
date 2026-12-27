'use strict';
/* Podaci: radnici = baza; mjeseci['2026-12'] = {spisak:{id:satnica|null}, dani:{'27':{id:sati|null}}, banka:{id:iznos}, fiksno:{id:plata},
     troskovi:[{id, dan, opis, iznos, slika}], zaduzenja:[{id, dan, opis, iznos}],
     obroci:{'27':{ljudi, uk, posni, javljeno}}, dnevnik:{'27':tekst}, gorivo:[{id, dan, radnik, litara}]}; slika je ime fajla racuni/<slika>.jpg na telefonu
   Radnik na fiksnoj plati ima fiksno i bankaF u bazi; u mjesecu mu je plata u fiksno, a sati ne utiču na zaradu.
   Blagajna = sva zaduženja - svi troškovi do kraja mjeseca; nema veze sa satima i zaradama.
   redovni: [{od:'2026-12', iznos}] = stalni iznos koji se u kartici Keš dodaje na plate, važi od tog mjeseca dok se ne upiše novi iznos.
   vozila: {id, naziv, vrsta:'masina'|'auto', reg (registruje se), tablica, istek:'2027-03-15'}; radnik ima vozilo (id) ili mjesto (tekst).
   kvarovi: {id, vozilo, dan:'2026-12-27', opis, popravljeno:'' ili datum}; otvoren kvar se vidi i u narednim mjesecima.
   avansi: {id, radnik, iznos, broj, rata, uzet:'2026-12', od:'2026-12', izmjene:{'2027-01':iznos}}; otplata se uvijek računa iz mjeseci.
   Radnik koji je u dani[d] bio je na poslu; null znači da mu sati još nisu upisani. */
const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg'), KEY = 'radni-sati';
const MJ = ['Januar', 'Februar', 'Mart', 'April', 'Maj', 'Juni', 'Juli', 'August', 'Septembar', 'Oktobar', 'Novembar', 'Decembar'];
const DAN = ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota'];
const SATI = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const p2 = n => String(n).padStart(2, '0');
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const fmt = n => String(r2(n)).replace('.', ',');
const money = n => { const [a, b] = r2(n).toFixed(2).split('.'); return a.replace(/\B(?=(\d{3})+$)/g, '.') + ',' + b; };
/* Satnica: jedna decimala (12,5); ranije upisane sa dvije se ne zaokružuju */
const fsat = n => fmt(n) + (Number.isInteger(r2(n)) ? ',0' : '');
/* 1.250,50 i 1250.5 su ispravni; 1,000 nije jasno pa se odbija */
const broj = s => {
  s = String(s).replace(/\s/g, ''); if (/^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(s)) s = s.replace(/\./g, '');
  s = s.replace(',', '.'); return /^\d+(\.\d{1,2})?$/.test(s) ? r2(+s) : null;
};
const rijec = (n, jedan, dva, pet) => { const a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? jedan : a > 1 && a < 5 && (b < 12 || b > 14) ? dva : pet); };
const radnika = n => rijec(n, 'radnik', 'radnika', 'radnika');

const prazno = () => ({ v: 2, radnici: [], mjeseci: {}, avansi: [], redovni: [], vozila: [], kvarovi: [], valuta: 'KM', potpis: 'Kneževič', slika: '' });
const ISO = /^\d{4}-\d\d-\d\d$/;
const valid = d => d && [...(d.vozila || []), ...(d.kvarovi || [])].every(x => x && /^\w+$/.test(x.id)) && (d.kvarovi || []).every(q => ISO.test(q.dan) && typeof q.opis === 'string' && (!q.popravljeno || ISO.test(q.popravljeno)))
  && (d.vozila || []).every(v => typeof v.naziv === 'string' && (!v.istek || ISO.test(v.istek))) && Array.isArray(d.radnici) && d.mjeseci && typeof d.mjeseci === 'object' && d.radnici.every(r => r && typeof r.id === 'string' && typeof r.ime === 'string')
  && Object.entries(d.mjeseci).every(([k, m]) => /^\d{4}-\d\d$/.test(k) && m && m.spisak && m.dani
    && Object.values(m.dnevnik || {}).every(x => typeof x === 'string')
    && Array.isArray(m.gorivo || []) && (m.gorivo || []).every(g => g && /^\w+$/.test(g.id) && typeof g.radnik === 'string' && typeof g.litara === 'number' && g.dan > 0)
    && [m.troskovi || [], m.zaduzenja || []].every(l => Array.isArray(l) && l.every(t => t && /^\w+$/.test(t.id) && typeof t.iznos === 'number' && t.dan > 0 && /^\w*$/.test(t.slika || ''))));
/* Verzija 1 je imala € kao početnu valutu; satnice su u KM */
const ucitaj = d => { const x = Object.assign(prazno(), d); if (x.v < 2) { x.v = 2; x.valuta = 'KM'; } if (!Array.isArray(x.avansi)) x.avansi = []; for (const p of ['redovni', 'vozila', 'kvarovi']) if (!Array.isArray(x[p])) x[p] = []; return x; };
const N = self.Native;
let S = prazno(), losi = false;
try {
  const t = N ? N.load() : localStorage.getItem(KEY);
  if (t) { const d = JSON.parse(t); if (valid(d)) S = ucitaj(d); else losi = true; }
} catch (e) { losi = true; }
function save() {
  let ok; const t = JSON.stringify(S);
  try { if (N) ok = N.save(t); else { localStorage.setItem(KEY, t); ok = true; } } catch (e) { ok = false; }
  if (!ok) toast('Podaci nisu sačuvani. Provjeri ima li mjesta na telefonu.');
  return ok;
}

const danas = () => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() }; };
let T = danas(), cur = { ...T }, tab = 'dan';
const noviId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const mk = (y = cur.y, m = cur.m) => `${y}-${p2(m + 1)}`;
const naziv = k => `${MJ[k.slice(5) - 1]} ${k.slice(0, 4)}`;
const dana = (y = cur.y, m = cur.m) => new Date(y, m + 1, 0).getDate();
const isT = () => cur.y === T.y && cur.m === T.m && cur.d === T.d;
const mj = (k = mk()) => S.mjeseci[k] || { spisak: {}, dani: {} };
const mjW = (k = mk()) => S.mjeseci[k] || (S.mjeseci[k] = { spisak: {}, dani: {} });
const radnik = id => S.radnici.find(r => r.id === id) || { id, ime: '(nepoznat)', satnica: null };
const troskovi = (k = mk()) => [...(mj(k).troskovi || [])].sort((a, b) => a.dan - b.dan);
const zbirT = l => r2(l.reduce((s, t) => s + t.iznos, 0));
const zaduzenja = (k = mk()) => [...(mj(k).zaduzenja || [])].sort((a, b) => a.dan - b.dan);
function blagajna(k = mk()) {
  const prije = r2(Object.keys(S.mjeseci).filter(m => m < k).reduce((s, m) => s + zbirT(zaduzenja(m)) - zbirT(troskovi(m)), 0));
  const zad = zbirT(zaduzenja(k)), tr = zbirT(troskovi(k));
  return { ima: Object.keys(S.mjeseci).some(m => m <= k && zaduzenja(m).length), prije, zad, tr, ost: r2(prije + zad - tr) };
}
const iso = (y, m, d) => `${y}-${p2(m + 1)}-${p2(d)}`, dmy = s => `${+s.slice(8)}.${+s.slice(5, 7)}.${s.slice(0, 4)}.`;
const vozilo = id => S.vozila.find(v => v.id === id) || { id, naziv: '(nepoznato)', vrsta: 'masina' };
const mjesto = r => r.vozilo ? vozilo(r.vozilo).naziv : r.mjesto || '';
const poNazivu = (a, b) => a.naziv.localeCompare(b.naziv, 'hr');
const vozila = vrsta => S.vozila.filter(v => !v.arhiva && (!vrsta || v.vrsta === vrsta)).sort(poNazivu);
const poImenu = (a, b) => a.ime.localeCompare(b.ime, 'hr');
const spisak = (k = mk()) => Object.keys(mj(k).spisak).map(id => ({ ...radnik(id), satnica: mj(k).spisak[id], fiksno: (mj(k).fiksno || {})[id] })).sort(poImenu);
/* Stavlja radnika u mjesec sa satnicom ili fiksnom platom iz baze */
function uMjesec(m, id, satnica = null) {
  const r = radnik(id); m.spisak[id] = r.fiksno != null ? null : r.satnica ?? satnica;
  if (r.fiksno != null) { (m.fiksno = m.fiksno || {})[id] = r.fiksno; (m.banka = m.banka || {})[id] = r.bankaF || 0; }
}
const prosli = () => Object.keys(S.mjeseci).filter(k => k < mk() && Object.keys(S.mjeseci[k].spisak).some(id => !radnik(id).arhiva)).sort().pop();
function zbir(id, k = mk()) {
  let sati = 0, dan = 0, fali = 0;
  for (const d of Object.values(mj(k).dani)) if (id in d) { if (d[id] == null) fali++; else { sati += d[id]; dan++; } }
  return { sati: r2(sati), dan, fali };
}

let tt;
function toast(txt, undo) {
  const el = $('#toast'); clearTimeout(tt); el.hidden = false;
  el.innerHTML = `<span>${esc(txt)}</span>${undo ? '<button>Vrati</button>' : ''}`;
  if (undo) el.querySelector('button').onclick = () => { S = JSON.parse(undo); save(); el.hidden = true; render(); };
  tt = setTimeout(() => { el.hidden = true; }, 6000);
}
/* Izmjena koja briše nešto: uvijek se može vratiti */
function saVracanjem(txt, f) { const prije = JSON.stringify(S); f(); if (save()) toast(txt, prije); render(); }
function izmjena(f) { $('#toast').hidden = true; f(); save(); render(); }

function render() {
  const fokus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.f : null;
  const poDanu = tab === 'dan', dt = new Date(cur.y, cur.m, cur.d);
  $('#top').innerHTML = `<div class="w">${tab === 'vise' || tab === 'vozila' ? `<h1 class="t">${tab === 'vise' ? 'Više' : 'Vozila i mašine'}</h1>` : `<button data-a="pomak" data-v="-1" data-f="p-" aria-label="${poDanu ? 'Prethodni dan' : 'Prethodni mjesec'}">‹</button>
    <div class="t">${poDanu ? `<h1>${cur.d}. ${MJ[cur.m].toLowerCase()} ${cur.y}.</h1><span>${isT() ? 'danas, ' : ''}${DAN[dt.getDay()]}</span>` : `<h1>${naziv(mk())}.</h1><span>${{ spisak: 'spisak radnika', mjesec: 'pregled mjeseca', troskovi: 'troškovi', kes: 'keš za preuzimanje', dnevnik: 'dnevnik radova', gorivo: 'gorivo', kvarovi: 'kvarovi' }[tab]}</span>`}</div>
    <button data-a="pomak" data-v="1" data-f="p+" aria-label="${poDanu ? 'Sljedeći dan' : 'Sljedeći mjesec'}">›</button>`}</div>`;
  $('#nav').innerHTML = [['dan', 'Dan'], ['spisak', 'Radnici'], ['dnevnik', 'Dnevnik'], ['gorivo', 'Gorivo'], ['vozila', 'Vozila'], ['kvarovi', 'Kvarovi'], ['troskovi', 'Troškovi'], ['mjesec', 'Mjesec'], ['kes', 'Keš'], ['vise', 'Više']]
    .map(([k, t]) => `<button data-a="tab" data-v="${k}" data-f="t${k}" class="${tab === k ? 'on' : ''}"${tab === k ? ' aria-current="page"' : ''}>${t}</button>`).join('');
  app.innerHTML = { dan: vDan, spisak: vSpisak, troskovi: vTroskovi, mjesec: vMjesec, kes: vKes, dnevnik: vDnevnik, gorivo: vGorivo, vozila: vVozila, kvarovi: vKvarovi, vise: vVise }[tab]() +
    `<div class="sig">${S.slika ? `<img src="${esc(S.slika)}" alt="Potpis: ${esc(S.potpis)}">` : `<b>${esc(S.potpis)}</b>`}</div>`;
  if (fokus) { const e = document.querySelector(`[data-f="${CSS.escape(fokus)}"]`); if (e) e.focus({ preventScroll: true }); }
}

function prenos() {
  /* Nudi se samo dok mjesec nije započet, da ne vrati radnike koji su namjerno uklonjeni */
  const p = prosli(); if (!p || mj().preneseno || Object.keys(mj().dani).length) return '';
  const n = Object.keys(S.mjeseci[p].spisak).filter(id => !radnik(id).arhiva && !(id in mj().spisak)).length;
  return n ? `<div class="note"><p><b>${naziv(p)}.</b> je imao spisak radnika. Prebaci ga u ${MJ[cur.m].toLowerCase()}, pa dodaj ili ukloni koga treba.</p>
    <button class="pri" data-a="prenesi">Prebaci spisak (${radnika(n)})</button></div>` : '';
}
function vDan() {
  const sp = spisak(), d = mj().dani[cur.d] || {};
  if (!sp.length) return `<div class="sec"><h2>Za ${MJ[cur.m].toLowerCase()} još nema spiska radnika</h2>${prenos() || '<p>Prvo upiši radnike i njihovu satnicu. Poslije ovdje svaki dan označavaš ko je na poslu i koliko je radio.</p>'}
    <button class="${prosli() ? '' : 'pri'}" data-a="tab" data-v="spisak">Otvori spisak radnika</button></div>${danT()}`;
  const tu = sp.filter(r => r.id in d), fali = tu.filter(r => d[r.id] == null && r.fiksno == null).length, uk = tu.reduce((s, r) => s + (d[r.id] || 0), 0);
  return `<div class="sec"><div class="sum num"><div><b>${tu.length}</b> od ${sp.length} na poslu</div><div><b>${fmt(uk)}</b> sati</div></div>
    <div class="row">${tu.length < sp.length ? '<button data-a="svi">Označi sve</button>' : ''}${fali ? `<button class="pri" data-a="svima10">Upiši 10 sati${fali === tu.length && fali === sp.length ? ' svima' : ` za preostale (${fali})`}</button>` : ''}${isT() ? '' : '<button data-a="danas">Idi na danas</button>'}</div>${dugmeObroci()}</div>
    <div>${sp.map(r => {
      const on = r.id in d, h = d[r.id], dr = h != null && !SATI.includes(h);
      return `<div class="li"><button class="who" role="checkbox" aria-checked="${on}" data-a="tu" data-id="${r.id}" data-f="w${r.id}"><span class="box"></span><span class="g">${esc(r.ime)}${(x => x ? `<small>${x}</small>` : '')([esc(mjesto(r)), on && h == null ? r.fiksno == null ? 'izaberi broj sati' : 'fiksna plata, sati nisu obavezni' : ''].filter(Boolean).join('<br>'))}</span>${h != null ? `<b class="num">${fmt(h)} h</b>` : ''}</button>
      ${on ? `<div class="hrs num" role="group" aria-label="Sati: ${esc(r.ime)}">${SATI.map(x => `<button data-a="sati" data-id="${r.id}" data-v="${x}" data-f="h${r.id}-${x}" class="${h === x ? 'on' : ''}" aria-pressed="${h === x}">${x}</button>`).join('')}<button data-a="drugo" data-id="${r.id}" data-f="d${r.id}" class="${dr ? 'on' : ''}" aria-label="Drugi broj sati">${dr ? fmt(h) : '…'}</button></div>` : ''}</div>`;
    }).join('')}</div>${danT()}`;
}
/* Obroci: po jedan za svakog na poslu i 1 više (do 10 ljudi) ili 2 više. Isto pravilo ima Podsjetnik.java. */
const dodatak = n => n ? n > 10 ? 2 : 1 : 0;
function obrok(dan, k = mk()) {
  const ljudi = Object.keys(mj(k).dani[dan] || {}).length, z = (mj(k).obroci || {})[dan];
  return { ljudi, z, posni: z ? z.posni : 0, uk: z ? Math.max(0, z.uk + ljudi - z.ljudi) : ljudi + dodatak(ljudi), svjez: !!z && z.ljudi === ljudi };
}
/* Za PDF: upisani broj, a za dane bez upisa računato po broju ljudi */
function obrociMjeseca(k = mk()) {
  const y = +k.slice(0, 4), m = k.slice(5) - 1, kraj = k < mk(T.y, T.m) ? 31 : k > mk(T.y, T.m) ? 0 : T.d;
  return Array.from({ length: dana(y, m) }, (_, i) => ({ dan: i + 1, ...obrok(i + 1, k) })).map(o => ({ ...o, uk: o.z ? o.z.uk : o.dan <= kraj ? o.uk : 0 })).filter(o => o.uk);
}
function dugmeObroci() {
  const o = obrok(cur.d), dt = new Date(cur.y, cur.m, cur.d); if ((!o.ljudi && !o.z) || dt > new Date(T.y, T.m, T.d)) return '';
  return `<button data-a="obroci">${!isT() ? `Obroci: ${o.z ? o.z.uk : o.uk}` : o.svjez && o.z.javljeno ? `Obroci javljeni: ${o.uk}` : `Javi broj obroka na Viber (${o.uk})`}</button>`;
}
function formaObroci() {
  const o = obrok(cur.d), dan = cur.d, dat = `${cur.d}.${cur.m + 1}.${cur.y}.`, salje = isT() && N && N.viber;
  const polje = (n, t, v) => `<div class="kor"><label for="k-${n}">${t}</label><div><button type="button" data-k="${n}" data-d="-1" aria-label="${t}: manje">−</button><input id="k-${n}" name="${n}" inputmode="numeric" autocomplete="off" value="${esc(v)}"><button type="button" data-k="${n}" data-d="1" aria-label="${t}: više">+</button></div></div>`;
  otvori(`<form novalidate><div><h2>Obroci, ${dat}</h2><p class="m">${o.ljudi} na poslu${o.uk > o.ljudi ? `, i ${o.uk - o.ljudi} više za one koji jedu više` : ''}</p></div>
    ${polje('uk', 'Ukupno obroka', o.uk)}${polje('posni', 'Od toga posnih', o.posni)}<p class="bad" role="alert"></p>
    ${salje ? '<button class="pri" value="v">Otvori Viber</button>' : ''}<div class="row"><button type="button" data-a="zatvori">Zatvori</button><button value="s"${salje ? '' : ' class="pri"'}>${salje ? 'Sačuvaj bez slanja' : 'Sačuvaj'}</button></div></form>`, () => {});
  const f = dlg.querySelector('form'), br = e => /^\d{1,3}$/.test(e.value.trim()) ? +e.value : null;
  f.onclick = e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const i = f[b.dataset.k]; i.value = Math.min(999, Math.max(0, (br(i) || 0) + +b.dataset.d)); greska('');
  };
  f.onsubmit = e => {
    e.preventDefault(); const uk = br(f.uk), posni = br(f.posni), v = (e.submitter ? e.submitter.value : 's') === 'v';
    if (uk == null) { f.uk.focus(); return greska('Upiši broj obroka.'); }
    if (posni == null || posni > uk) { f.posni.focus(); return greska('Posnih ne može biti više nego ukupno.'); }
    izmjena(() => { const m = mjW(); (m.obroci = m.obroci || {})[dan] = { ljudi: o.ljudi, uk, posni, javljeno: v || !!(o.svjez && o.z.javljeno && o.z.uk === uk && o.z.posni === posni) }; });
    zatvori(); if (v) N.viber(`Broj obroka za danas, ${dat}: ${uk}${posni ? `, od toga posnih: ${posni}` : ''}`);
  };
}
function danT() {
  const l = troskovi().filter(t => t.dan === cur.d);
  return `<div class="sec"><p class="num">Troškovi ovog dana: <b>${money(zbirT(l))} ${esc(S.valuta)}</b>${blagajna().ima ? `<br>Ostalo u blagajni: <b>${money(blagajna().ost)} ${esc(S.valuta)}</b>` : ''}</p><button data-a="novitrosak">Dodaj trošak</button></div>`;
}
function vTroskovi() {
  const l = troskovi(), z = zaduzenja(), V = esc(S.valuta), b = blagajna(), dani = [...new Set([...l, ...z].map(t => t.dan))].sort((x, y) => x - y);
  return `<div class="sec"><dl class="uk num">${b.ima ? `${b.prije ? `<dt>Preneseno iz ranijih mjeseci</dt><dd>${money(b.prije)} ${V}</dd>` : ''}<dt>Zaduženi novac</dt><dd>${money(b.zad)} ${V}</dd><dt>Troškovi</dt><dd>${money(b.tr)} ${V}</dd>
      <dt><b>Ostalo u blagajni</b></dt><dd><b${b.ost < 0 ? ' class="bad"' : ''}>${money(b.ost)} ${V}</b></dd>` : `<dt><b>Ukupno troškovi</b></dt><dd><b>${money(b.tr)} ${V}</b></dd>`}</dl>
    ${b.ima && b.ost < 0 ? '<p class="bad">Potrošeno je više nego što je zaduženo.</p>' : ''}
    <div class="row"><button class="pri" data-a="novitrosak">Dodaj trošak</button><button data-a="novozad">Zaduži novac</button></div>${dani.length ? '<button data-a="excel">Preuzmi Excel tabelu</button>' : `<p class="m">Za ${MJ[cur.m].toLowerCase()} još nema troškova. „Zaduži novac“ je za keš koji dobiješ na ruke; od njega se troškovi odbijaju. Uz svaki trošak možeš uslikati račun.</p>`}</div>
    ${dani.map(d => { const x = l.filter(t => t.dan === d); return `<div class="dt num"><b>${d}. ${MJ[cur.m].toLowerCase()}, ${DAN[new Date(cur.y, cur.m, d).getDay()]}</b>${x.length ? `<span>${money(zbirT(x))} ${V}</span>` : ''}</div>
      ${z.filter(t => t.dan === d).map(t => `<div class="li"><button class="who num" data-a="zad" data-id="${t.id}" data-f="z${t.id}"><span class="g">Zaduženo${t.opis ? `<small>${esc(t.opis)}</small>` : ''}</span><b>+${money(t.iznos)} ${V}</b></button></div>`).join('')}
      ${x.map(t => `<div class="li duo"><button class="who num" data-a="trosak" data-id="${t.id}" data-f="t${t.id}"><span class="g">${esc(t.opis || 'Bez opisa')}</span><b>${money(t.iznos)} ${V}</b></button>${t.slika ? `<button class="sl" data-a="racun" data-id="${t.id}" aria-label="Pogledaj račun: ${esc(t.opis || 'Bez opisa')}"><img src="racun/${t.slika}.jpg" alt="" loading="lazy"></button>` : ''}</div>`).join('')}`; }).join('')}`;
}
function vSpisak() {
  const m = mj(), sp = S.radnici.filter(r => !r.arhiva || r.id in m.spisak).sort(poImenu), n = Object.keys(m.spisak).length;
  const sat = r => { const x = r.id in m.spisak ? (m.fiksno || {})[r.id] : r.fiksno; if (x != null) return `fiksna plata ${money(x)} ${esc(S.valuta)}`; const s = r.id in m.spisak ? m.spisak[r.id] : r.satnica; return s == null ? '<span class="bad">satnica nije upisana</span>' : `${fsat(s)} ${esc(S.valuta)} na sat`; };
  const dug = r => { const d = avansi(r.id).dug; return d ? `<br>duguje avans ${money(d)} ${esc(S.valuta)}` : ''; };
  return `<div class="sec">${prenos()}<div><h2>${sp.length ? `${radnika(n)} u spisku` : 'Upiši prvog radnika'}</h2><p class="m">${sp.length ? `Kvačica znači da radnik radi u mjesecu ${MJ[cur.m].toLowerCase()}.` : 'Radnik ostaje u bazi i za naredne mjesece.'}</p></div>
    <button class="pri" data-a="novi">Dodaj radnika</button></div>
    <div>${sp.map(r => `<div class="li duo"><button class="who" role="checkbox" aria-checked="${r.id in m.spisak}" data-a="uspisku" data-id="${r.id}" data-f="s${r.id}"><span class="box"></span><span class="g">${esc(r.ime)}<small class="num">${mjesto(r) ? `<b>${esc(mjesto(r))}</b><br>` : ''}${sat(r)}${dug(r)}</small></span></button><button class="ed" data-a="uredi" data-id="${r.id}" aria-label="Izmijeni: ${esc(r.ime)}">Izmijeni</button></div>`).join('')}</div>`;
}
/* Zarada i banka za mjesec; banka je undefined dok se ne upiše */
function zarada(id, k) {
  const z = zbir(id, k), f = (mj(k).fiksno || {})[id], zar = f ?? r2(z.sati * (mj(k).spisak[id] || 0));
  if (f != null) { z.dan += z.fali; z.fali = 0; } // sati su im samo evidencija
  return { ...z, zar, banka: (mj(k).banka || {})[id] };
}
/* Otplata avansa zaključno s mjesecom k. Rata se odbija samo u mjesecima u kojima je radnik u spisku
   i najviše onoliko koliko ima zarade poslije banke; ostatak duga prelazi u naredne mjesece do nule. */
function avansi(id, k = mk()) {
  const l = S.avansi.filter(a => a.radnik === id && a.uzet <= k).map(a => ({ a, dug: a.iznos, rata: 0, plan: 0, otplata: [] }));
  if (l.length) for (const m of Object.keys(S.mjeseci).filter(m => m <= k && id in S.mjeseci[m].spisak).sort()) {
    const z = zarada(id, m); let ima = Math.max(0, r2(z.zar - (z.banka || 0)));
    for (const x of l) {
      if (x.a.od > m || !x.dug) continue;
      const plan = Math.min(x.a.izmjene[m] ?? x.a.rata, x.dug), rata = Math.min(plan, ima);
      ima = r2(ima - rata); x.dug = r2(x.dug - rata);
      if (rata) x.otplata.push([m, rata]);
      if (m === k) { x.plan = plan; x.rata = rata; }
    }
  }
  const zb = p => r2(l.reduce((s, x) => s + x[p], 0));
  return { l, rata: zb('rata'), dug: zb('dug') };
}
const obracun = (k = mk()) => spisak(k).map(r => {
  const z = zarada(r.id, k), { rata, dug } = avansi(r.id, k);
  return { ...r, ...z, rata, dug, ost: r2(z.zar - (z.banka || 0) - rata) };
});
function vMjesec() {
  const z = obracun(), V = esc(S.valuta), sum = p => r2(z.reduce((s, r) => s + (r[p] || 0), 0));
  if (!z.length) return `<div class="sec"><h2>Nema podataka za ovaj mjesec</h2><p>Kad upišeš spisak radnika i sate, ovdje vidiš zbir i preuzimaš Excel tabelu.</p><button data-a="tab" data-v="spisak">Otvori spisak radnika</button></div>`;
  const ob = obrociMjeseca().reduce((s, o) => s + o.uk, 0);
  const fali = sum('fali'), bez = z.filter(r => r.satnica == null && r.fiksno == null).length, bb = z.filter(r => r.banka == null).length;
  return `<div class="sec"><dl class="uk num"><dt>Ukupno sati</dt><dd>${fmt(sum('sati'))}</dd><dt>Zarađeno</dt><dd>${money(sum('zar'))} ${V}</dd><dt>Na banku</dt><dd>${money(sum('banka'))} ${V}</dd>${sum('rata') || sum('dug') ? `<dt>Rate avansa</dt><dd>${money(sum('rata'))} ${V}</dd>` : ''}<dt><b>Ostaje za isplatu</b></dt><dd><b>${money(sum('ost'))} ${V}</b></dd></dl>
    ${fali ? `<p class="bad">Na ${rijec(fali, 'mjestu', 'mjesta', 'mjesta')} radnik je označen na poslu, a sati nisu upisani. U tabeli tu stoji znak „?“.</p>` : ''}${bez ? `<p class="bad">Bez satnice: ${radnika(bez)}.</p>` : ''}${bb ? `<p class="m">Iznos za banku nije upisan: ${radnika(bb)}.</p>` : ''}
    <button class="pri" data-a="pdf">Preuzmi PDF za isplatu</button><button data-a="excel">Preuzmi Excel tabelu</button>${ob ? `<button data-a="pdfobroci">Preuzmi PDF obroka (${ob})</button>` : ''}</div>
    <div>${z.map(r => `<div class="li"><button class="who num" data-a="kalendar" data-id="${r.id}" data-f="k${r.id}"><span class="g">${esc(r.ime)}<small>${rijec(r.dan, 'dan', 'dana', 'dana')}${r.fiksno != null ? `, fiksna plata ${money(r.fiksno)} ${V}` : r.satnica == null ? ', <span class="bad">nema satnice</span>' : `, ${fsat(r.satnica)} ${V} na sat = ${money(r.zar)} ${V}`}${r.fali ? ` <span class="bad">fale sati: ${r.fali}</span>` : ''}</small></span><b>${r.fiksno != null && !r.sati ? 'fiksno' : `${fmt(r.sati)} h`}</b></button>
      <div class="bk num"><div><button data-a="banka" data-id="${r.id}" data-f="b${r.id}" aria-label="Na banku: ${esc(r.ime)}">${r.banka == null ? 'Upiši za banku' : `Na banku: ${money(r.banka)} ${V}`}</button><button data-a="avans" data-id="${r.id}" data-f="a${r.id}" aria-label="Avans: ${esc(r.ime)}">${r.rata ? `Rata avansa: ${money(r.rata)} ${V}` : 'Avans'}</button></div><span${r.ost < 0 ? ' class="bad"' : ''}>${r.ost < 0 ? 'Na banku je više od zarade' : r.fiksno != null ? 'Ostaje u kešu' : 'Ostaje'}<b>${money(r.ost)} ${V}</b>${r.dug ? `<small>još duguje avans<br>${money(r.dug)} ${V}</small>` : ''}</span></div></div>`).join('')}</div>`;
}
const danNaziv = d => `${d}. ${MJ[cur.m].toLowerCase()}, ${DAN[new Date(cur.y, cur.m, d).getDay()]}`;
const ljudiDan = (d, k = mk()) => Object.keys(mj(k).dani[d] || {}).length;
function vDnevnik() {
  const t = mj().dnevnik || {}, kraj = mk() < mk(T.y, T.m) ? 31 : mk() > mk(T.y, T.m) ? 0 : T.d;
  const l = Array.from({ length: dana() }, (_, i) => i + 1).filter(d => t[d] || (d <= kraj && ljudiDan(d))), ima = Object.keys(t).length;
  return `<div class="sec"><button class="pri" data-a="dnevnik" data-v="${cur.d}">Upiši šta se radilo</button>${ima ? '<button data-a="xdnevnik">Preuzmi Excel tabelu</button>' : '<p class="m">Svaki dan opiši radove svojim riječima. Broj radnika se dodaje sam, iz kartice Dan.</p>'}</div>
    <div>${l.map(d => `<div class="li"><button class="who" data-a="dnevnik" data-v="${d}" data-f="n${d}"><span class="g">${danNaziv(d)}<small class="num">${radnika(ljudiDan(d))}</small><span class="op${t[d] ? '' : ' m'}">${t[d] ? esc(t[d]) : 'Nije upisano šta se radilo.'}</span></span></button></div>`).join('')}</div>`;
}
/* Zbir goriva po radniku; vrijedi i za radnika koji je u međuvremenu skinut iz spiska */
function gorivo(k = mk()) {
  const l = [...(mj(k).gorivo || [])].sort((a, b) => a.dan - b.dan), ids = [...new Set(l.map(g => g.radnik))], zb = x => r2(x.reduce((s, g) => s + g.litara, 0));
  return { l, uk: zb(l), po: ids.map(id => { const x = l.filter(g => g.radnik === id); return { id, ime: radnik(id).ime, puta: x.length, litara: zb(x), l: x }; }).sort(poImenu) };
}
function vGorivo() {
  const g = gorivo(), dani = [...new Set(g.l.map(x => x.dan))];
  if (!spisak().length && !g.l.length) return `<div class="sec"><h2>Za ${MJ[cur.m].toLowerCase()} još nema spiska radnika</h2><p>Prvo dodaj radnike, pa ovdje upisuješ ko je koliko goriva nasuo.</p><button class="pri" data-a="tab" data-v="spisak">Otvori spisak radnika</button></div>`;
  return `<div class="sec"><dl class="uk num"><dt><b>Ukupno goriva</b></dt><dd><b>${fmt(g.uk)} l</b></dd></dl><button class="pri" data-a="novogorivo">Upiši gorivo</button>
    ${g.l.length ? '<div class="row"><button data-a="pdfgorivo">Preuzmi PDF</button><button data-a="xgorivo">Preuzmi Excel</button></div>' : ''}</div>
    ${g.l.length ? `<h2>Po radniku</h2><table class="num"><tbody>${g.po.map(p => `<tr><th scope="row">${esc(p.ime)}</th><td>${fmt(p.litara)} l</td></tr>`).join('')}</tbody></table>` : ''}
    ${dani.map(d => { const x = g.l.filter(y => y.dan === d); return `<div class="dt num"><b>${danNaziv(d)}</b><span>${fmt(x.reduce((s, y) => s + y.litara, 0))} l</span></div>
      ${x.map(y => `<div class="li"><button class="who num" data-a="gorivo" data-id="${y.id}" data-f="g${y.id}"><span class="g">${esc(radnik(y.radnik).ime)}</span><b>${fmt(y.litara)} l</b></button></div>`).join('')}`; }).join('')}`;
}
/* Registracija: {tekst, hitno} */
function registracija(v) {
  if (!v.reg || !v.istek) return null;
  const d = Math.round((Date.UTC(v.istek.slice(0, 4), v.istek.slice(5, 7) - 1, v.istek.slice(8)) - Date.UTC(T.y, T.m, T.d)) / 864e5);
  return { hitno: d <= 30, tekst: `registracija ${d < 0 ? 'istekla' : 'do'} ${dmy(v.istek)}${d < 0 ? '' : d === 0 ? ' (danas)' : ` (još ${rijec(d, 'dan', 'dana', 'dana')})`}` };
}
function vVozila() {
  const red = v => {
    const g = registracija(v), q = S.kvarovi.filter(x => x.vozilo === v.id && !x.popravljeno).length, ko = S.radnici.filter(r => !r.arhiva && r.vozilo === v.id).sort(poImenu).map(r => esc(r.ime)).join(', ');
    return `<div class="li"><button class="who num" data-a="vozilo" data-id="${v.id}" data-f="v${v.id}"><span class="g">${esc(v.naziv)}<small>${[v.reg && v.tablica ? esc(v.tablica) : '', g ? `<span class="${g.hitno ? 'bad' : ''}">${g.tekst}</span>` : '', ko ? `radi: ${ko}` : '', q ? `<span class="bad">u kvaru: ${q}</span>` : ''].filter(Boolean).join('<br>')}</small></span></button><div class="row kv pr"><button data-a="posada" data-id="${v.id}" data-f="o${v.id}" aria-label="${ko ? 'Promijeni radnika' : 'Dodijeli radnika'}: ${esc(v.naziv)}">${ko ? 'Promijeni radnika' : 'Dodijeli radnika'}</button>${g && g.hitno ? `<button data-a="produzi" data-id="${v.id}">Registracija je produžena</button>` : ''}</div></div>`;
  }, m = vozila('masina'), a = vozila('auto');
  return `<div class="sec"><button class="pri" data-a="novovozilo">Dodaj mašinu ili auto</button>${m.length || a.length ? '' : '<p class="m">Upiši radne mašine i auta. Za auta možeš pratiti registraciju, a mašinu izabrati kao radno mjesto radnika i uz nju upisivati kvarove.</p>'}</div>
    ${a.some(v => v.reg) ? '<p class="m">Podsjetnik za registraciju stiže 30, 25, 15 i 7 dana prije isteka, a zatim svaki dan dok ne označiš da je produžena.</p>' : ''}
    ${m.length ? `<h2>Radne mašine</h2><div class="gr">${m.map(red).join('')}</div>` : ''}${a.length ? `<h2>Auta</h2><div class="gr">${a.map(red).join('')}</div>` : ''}`;
}
/* Kvarovi iz ovog mjeseca i raniji koji na početku mjeseca još nisu bili popravljeni */
const kvarovi = (k = mk()) => S.kvarovi.filter(q => q.dan.slice(0, 7) <= k && (q.dan.slice(0, 7) === k || !q.popravljeno || q.popravljeno.slice(0, 7) >= k)).sort((a, b) => a.dan < b.dan ? -1 : a.dan > b.dan ? 1 : 0);
function vKvarovi() {
  if (!S.vozila.length) return '<div class="sec"><h2>Još nema upisanih mašina</h2><p>Prvo upiši mašine i auta, pa ovdje vodiš šta je u kvaru, a šta je popravljeno.</p><button class="pri" data-a="tab" data-v="vozila">Otvori vozila i mašine</button></div>';
  const l = kvarovi(), o = l.filter(q => !q.popravljeno), p = l.filter(q => q.popravljeno);
  const red = q => `<div class="li${q.popravljeno ? ' gotov' : ''}"><button class="who" role="checkbox" aria-checked="${!!q.popravljeno}" aria-label="Popravljeno: ${esc(vozilo(q.vozilo).naziv)}, ${esc(q.opis)}" data-a="popravljeno" data-id="${q.id}" data-f="q${q.id}"><span class="box"></span><span class="g"><s>${esc(vozilo(q.vozilo).naziv)}</s><span class="op"><s>${esc(q.opis)}</s></span><small class="num">od ${dmy(q.dan)}${q.popravljeno ? `, popravljeno ${dmy(q.popravljeno)}` : ''}</small></span></button>
    <div class="row kv">${N && N.viber && !q.popravljeno ? `<button data-a="kvarviber" data-id="${q.id}">Pošalji na Viber</button>` : ''}<button data-a="kvar" data-id="${q.id}">Izmijeni</button></div></div>`;
  return `<div class="sec"><button class="pri" data-a="novikvar">Upiši kvar</button>${l.length ? '<div class="row"><button data-a="pdfkvar">Preuzmi PDF</button><button data-a="xkvar">Preuzmi Excel</button></div><p class="m">Kvačicom označi šta je popravljeno. Nepopravljeno se prenosi u sljedeći mjesec.</p>' : `<p class="m">Za ${MJ[cur.m].toLowerCase()} nema upisanih kvarova.</p>`}</div>
    ${o.length ? `<h2>U kvaru (${o.length})</h2><div class="gr">${o.map(red).join('')}</div>` : ''}${p.length ? `<h2>Popravljeno (${p.length})</h2><div class="gr">${p.map(red).join('')}</div>` : ''}`;
}
const REDOVNI = 2000, KURS = 1.95583; // KM za 1 € (zakonski fiksan kurs)
const redovni = (k = mk()) => { const l = S.redovni.filter(x => x.od <= k).sort((a, b) => a.od < b.od ? -1 : 1); return l.length ? l[l.length - 1].iznos : REDOVNI; };
function kes(k = mk()) {
  const o = obracun(k), red = redovni(k), plate = r2(o.reduce((s, r) => s + Math.max(0, r.ost), red)), tr = zbirT(troskovi(k));
  return { o, plate, red, tr, uk: r2(plate + tr) };
}
function vKes() {
  const x = kes(), V = S.valuta, euro = V === '€', km = V === 'KM' || V === 'BAM', dva = euro || km;
  const A1 = n => money(euro ? n * KURS : n), E = n => money(euro ? n : n / KURS), v1 = euro ? 'KM' : esc(V);
  const red = (t, n, kl = '') => `<tr class="${kl}"><th scope="row">${t}</th><td>${A1(n)}</td>${dva ? `<td>${E(n)}</td>` : ''}</tr>`;
  const fali = x.o.reduce((s, r) => s + r.fali, 0), bez = x.o.filter(r => r.satnica == null && r.fiksno == null).length, minus = x.o.filter(r => r.ost < 0).length;
  return `<div class="sec"><div class="kes num"><p>Ukupno keša za preuzeti</p><b>${A1(x.uk)} ${v1}</b>${dva ? `<b>${E(x.uk)} EUR</b>` : ''}</div>
    <table class="num"><thead><tr><td></td><th scope="col">${v1}</th>${dva ? '<th scope="col">EUR</th>' : ''}</tr></thead><tbody>
      ${red('Plate u kešu', x.plate)}${red('Troškovi', x.tr)}${red('Ukupno', x.uk, 'jak')}</tbody></table>
    ${fali || bez ? `<p class="bad">Iznos za plate još nije potpun: ${[fali ? `na ${rijec(fali, 'mjestu', 'mjesta', 'mjesta')} nisu upisani sati` : '', bez ? `bez satnice ${radnika(bez)}` : ''].filter(Boolean).join(', ')}.</p>` : ''}
    ${minus ? `<p class="m">Na banku je više od zarade: ${radnika(minus)}. Njihov minus ne umanjuje keš za ostale.</p>` : ''}
    <p class="m">Plate su poslije odbijanja banke i avansa.${dva ? ' Kurs: 1 EUR = 1,95583 KM.' : ''}</p></div>`;
}
function podsjetnici(st) {
  return `<div class="sec"><h2>Podsjetnici</h2><p><b>8:00</b> upiši ko je na poslu<br><b>8:15</b> broj obroka: dodirni, označi posne i otvori Viber<br><b>8:30</b> još jednom, ako obroci dotad nisu javljeni<br><b>9:00</b> registracija auta: 30, 25, 15 i 7 dana prije isteka, zatim svaki dan dok je ne produžiš<br><b>17:20</b> upiši sate, ako nekome fale</p>
    ${st === 'zabranjeno' ? '<p class="bad">Android ne dozvoljava obavještenja za ovu aplikaciju.</p><button class="pri" data-a="dozvoli">Dozvoli obavještenja</button>' : ''}
    <button class="who" role="checkbox" aria-checked="${st !== 'ne'}" data-a="podsjetnik" data-f="podsjetnik"><span class="box"></span><span class="g">Šalji podsjetnike svaki dan</span></button>
    ${st === 'da' ? '<button data-a="proba">Pošalji probno obavještenje</button>' : ''}</div>`;
}
/* Poziva Android: povratak u aplikaciju i dodir na podsjetnik */
self.osvjezi = () => { if (tab === 'vise' && !dlg.open && document.activeElement.tagName !== 'INPUT') render(); };
self.otvoriDan = () => { if (dlg.open) return; T = danas(); cur = { ...T }; tab = 'dan'; render(); scrollTo(0, 0); };
self.otvoriObroke = () => { zatvori(); self.otvoriDan(); if (obrok(cur.d).ljudi) formaObroci(); };
function vVise() {
  return `<div class="sec"><h2>Potpis</h2><p class="m">Potpis stoji na dnu svakog ekrana.</p><label>Ime u potpisu<input id="potpis" maxlength="40" value="${esc(S.potpis)}" autocomplete="off"></label>
    <div class="row"><button data-a="crtaj">${S.slika ? 'Potpiši se ponovo' : 'Potpiši se prstom'}</button>${S.slika ? '<button data-a="bezslike">Ukloni crtani potpis</button>' : ''}</div></div>
    <div class="sec"><h2>Valuta satnice</h2><label>Valuta<select id="valuta">${['KM', 'BAM', '€', 'RSD', 'CHF', '$'].map(v => `<option${v === S.valuta ? ' selected' : ''}>${v}</option>`).join('')}</select></label></div>
    ${N && N.reminders ? podsjetnici(N.reminders()) : ''}
    <div class="sec"><h2>Početno stanje plata</h2><p class="num">Plate u kartici Keš svaki mjesec kreću od <b>${money(redovni(mk(T.y, T.m)))} ${esc(S.valuta)}</b>, a na to se dodaju plate radnika u kešu.</p><button data-a="redovni">Promijeni početno stanje</button></div>
    <div class="sec"><h2>Rezervna kopija</h2><p>Svi podaci i slike računa su samo na ovom telefonu. Povremeno sačuvaj kopiju i pošalji je sebi, da ih ne izgubiš ako promijeniš telefon ili obrišeš aplikaciju.</p>
    <div class="row"><button class="pri" data-a="kopija">Sačuvaj kopiju</button><button data-a="vratikopiju">Učitaj kopiju</button></div></div>`;
}

/* ---- Prozori ---- */
function otvori(html, submit) {
  dlg.innerHTML = html; if (!dlg.open) dlg.showModal();
  const f = dlg.querySelector('form'); if (f) f.onsubmit = e => { e.preventDefault(); submit(f); };
}
let naZatvaranje = null;
const zavrsi = () => { const f = naZatvaranje; naZatvaranje = null; if (f) f(); };
const zatvori = () => { if (dlg.open) dlg.close(); zavrsi(); };
dlg.addEventListener('click', e => { if (e.target === dlg) zatvori(); });
const greska = t => { dlg.querySelector('.bad').textContent = t; };

function formaRadnik(id, dodan, tip) {
  const m = mj(), r = id ? radnik(id) : { ime: '', satnica: null }, u = id && id in m.spisak, V = esc(S.valuta);
  const s = u ? m.spisak[id] : r.satnica, fi = u ? (m.fiksno || {})[id] : r.fiksno, bf = u ? (m.banka || {})[id] : r.bankaF, fik = fi != null || tip === 'f';
  otvori(`<form novalidate><h2>${id ? 'Izmijeni radnika' : 'Novi radnik'}</h2>${dodan ? `<p class="m" role="status">Dodano: ${esc(dodan)}. Možeš odmah upisati sljedećeg.</p>` : ''}
    <label>Ime i prezime<input name="ime" maxlength="80" value="${esc(r.ime)}" autocomplete="off" autocapitalize="words"></label>
    <label>Radno mjesto<select name="rm"><option value="">Nije upisano</option>${S.vozila.filter(v => !v.arhiva || v.id === r.vozilo).sort(poNazivu).map(v => `<option value="${v.id}"${v.id === r.vozilo ? ' selected' : ''}>${esc(v.naziv)}</option>`).join('')}<option value="+"${!r.vozilo && r.mjesto ? ' selected' : ''}>Drugo, upiši</option></select></label>
    <label id="rmt">Naziv radnog mjesta<input name="rmt" maxlength="60" autocomplete="off" value="${esc(r.vozilo ? '' : r.mjesto || '')}" placeholder="npr. zidar"></label>
    <fieldset class="tip"><legend>Kako je plaćen</legend><label><input type="radio" name="tip" value="s"${fik ? '' : ' checked'}>Po satu</label><label><input type="radio" name="tip" value="f"${fik ? ' checked' : ''}>Fiksna plata</label></fieldset>
    <label data-t="s">Satnica (${V})<input name="sat" inputmode="decimal" value="${s == null ? '' : fsat(s)}" autocomplete="off" placeholder="npr. 12,5"></label>
    <label data-t="f">Mjesečna plata (${V})<input name="plata" inputmode="decimal" value="${fi == null ? '' : fmt(fi)}" autocomplete="off" placeholder="npr. 2500"></label>
    <label data-t="f">Od toga na banku (${V})<input name="nab" inputmode="decimal" value="${fi == null || bf == null ? '' : fmt(bf)}" autocomplete="off" placeholder="npr. 1000"></label>
    <p data-t="f" class="num" id="kes" role="status"></p>
    ${id ? `<p class="m">Izmjena važi za ${u ? `cijeli ${MJ[cur.m].toLowerCase()} ${cur.y}` : 'mjesece u koje ga tek dodaš'}. Raniji mjeseci ostaju kako jesu.</p>` : ''}<p class="bad" role="alert"></p>
    <button class="pri">${id ? 'Sačuvaj' : 'Dodaj'}</button><div class="row">${id ? `<button type="button" data-a="brisi" data-id="${id}">Obriši iz baze</button>` : ''}<button type="button" data-a="zatvori">${dodan ? 'Gotovo' : 'Zatvori'}</button></div></form>`, f => {
    const ime = f.ime.value.trim().replace(/\s+/g, ' '), fx = f.tip.value === 'f', t = f.sat.value.trim(), sat = !fx && t ? broj(t) : null;
    const plata = fx ? broj(f.plata.value) : null, nab = fx ? f.nab.value.trim() ? broj(f.nab.value) : 0 : null;
    if (!ime) { f.ime.focus(); return greska('Upiši ime radnika.'); }
    if (!fx && t && (sat == null || (sat !== s && r2(sat * 10) % 1))) { f.sat.focus(); return greska('Satnica mora biti broj s jednom decimalom, na primjer 12,5.'); }
    if (fx && !plata) { f.plata.focus(); return greska('Upiši mjesečnu platu, na primjer 2500.'); }
    if (fx && nab == null) { f.nab.focus(); return greska('Upiši iznos za banku kao broj, na primjer 1000.'); }
    if (fx && nab > plata) { f.nab.focus(); return greska('Na banku ne može ići više od plate.'); }
    const isti = S.radnici.find(x => x.id !== id && x.ime.toLowerCase() === ime.toLowerCase());
    if (isti && (id || !isti.arhiva)) { f.ime.focus(); return greska('Radnik s tim imenom već postoji u bazi.'); }
    izmjena(() => {
      let x = id ? radnik(id) : isti;
      if (!x) S.radnici.push(x = { id: noviId() });
      x.ime = ime; delete x.arhiva;
      delete x.vozilo; delete x.mjesto;
      if (f.rm.value === '+') x.mjesto = f.rmt.value.trim(); else if (f.rm.value) x.vozilo = f.rm.value;
      const kasnije = Object.keys(S.mjeseci).some(k => k > mk() && x.id in S.mjeseci[k].spisak);
      if (!u || !kasnije) { x.satnica = sat; if (fx) { x.fiksno = plata; x.bankaF = nab; } else { delete x.fiksno; delete x.bankaF; } }
      if (id && !u) return;
      const M = mjW(); M.spisak[x.id] = sat;
      if (fx) { (M.fiksno = M.fiksno || {})[x.id] = plata; (M.banka = M.banka || {})[x.id] = nab; }
      else if (M.fiksno && x.id in M.fiksno) { delete M.fiksno[x.id]; if (M.banka) delete M.banka[x.id]; }
    });
    if (id) zatvori(); else formaRadnik(null, ime, f.tip.value);
  });
  const f = dlg.querySelector('form'), osvjezi = () => {
    f.querySelectorAll('[data-t]').forEach(e => { e.hidden = e.dataset.t !== f.tip.value; });
    $('#rmt').hidden = f.rm.value !== '+';
    const p = broj(f.plata.value), n = f.nab.value.trim() ? broj(f.nab.value) : 0;
    $('#kes').innerHTML = p && n != null && n <= p ? `U kešu: <b>${money(p - n)} ${V}</b>` : '';
  };
  f.oninput = () => { greska(''); osvjezi(); }; osvjezi();
  if (!id) f.ime.focus();
}
function formaSati(id) {
  const h = mj().dani[cur.d][id];
  otvori(`<form novalidate><h2>${esc(radnik(id).ime)}</h2><label>Broj sati<input name="h" inputmode="decimal" autocomplete="off" value="${h == null ? '' : fmt(h)}" placeholder="npr. 8 ili 9,5"></label><p class="bad" role="alert"></p><div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Upiši</button></div></form>`, f => {
    const v = broj(f.h.value); if (v == null || v <= 0 || v > 24) { f.h.focus(); return greska('Upiši broj sati do 24, na primjer 9,5.'); }
    izmjena(() => { mj().dani[cur.d][id] = v; }); zatvori();
  });
  dlg.querySelector('input').select();
}
function formaBanka(id) {
  const r = obracun().find(x => x.id === id), V = esc(S.valuta);
  const pk = Object.keys(S.mjeseci).filter(k => k < mk() && (S.mjeseci[k].banka || {})[id] != null).sort().pop(), pr = pk && S.mjeseci[pk].banka[id];
  otvori(`<form novalidate><div><h2>${esc(r.ime)}</h2><p class="num">Zarađeno za ${MJ[cur.m].toLowerCase()}: ${money(r.zar)} ${V}</p></div>
    <label>Liježe na banku (${V})<input name="b" inputmode="decimal" autocomplete="off" value="${r.banka == null ? '' : fmt(r.banka)}" placeholder="npr. 1000"></label>
    ${pk ? `<button type="button" id="isto">Kao ${MJ[pk.slice(5) - 1].toLowerCase()}: ${money(pr)} ${V}</button>` : ''}
    <p class="m">Oduzima se od zarade samo za ovaj mjesec. Ako ništa ne ide na banku, upiši 0.</p><p class="bad" role="alert"></p>
    <div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const t = f.b.value.trim(), v = broj(t);
    if (t && v == null) { f.b.focus(); return greska('Upiši iznos kao broj, na primjer 1000 ili 950,50.'); }
    izmjena(() => { const m = mjW(); m.banka = m.banka || {}; if (t) m.banka[id] = v; else delete m.banka[id]; }); zatvori();
  });
  const i = dlg.querySelector('input'); i.select();
  if (pk) $('#isto').onclick = () => { i.value = fmt(pr); i.focus(); };
}
/* Opis se čuva sam dok se piše, da se dug tekst ne izgubi */
function formaDnevnik(dan) {
  const k = mk();
  otvori(`<form novalidate><h2>Dnevnik radova</h2><label>Dan${izborDana(dan)}</label><p class="num" id="lj"></p><label>Šta se radilo<textarea name="t" rows="8" maxlength="4000" autocapitalize="sentences"></textarea></label><p class="m">Tekst se čuva sam dok pišeš.</p><button class="pri">Gotovo</button></form>`, () => zatvori());
  const f = dlg.querySelector('form'); let z;
  const cuvaj = () => {
    clearTimeout(z); const v = f.t.value.trim(), d = mj(k).dnevnik || {}; if (v === (d[dan] || '')) return;
    const m = mjW(k); m.dnevnik = m.dnevnik || {}; if (v) m.dnevnik[dan] = v; else delete m.dnevnik[dan]; save();
  };
  const ucitajDan = () => { f.t.value = (mj(k).dnevnik || {})[dan] || ''; $('#lj').textContent = `Na poslu: ${radnika(ljudiDan(dan, k))}`; };
  f.t.oninput = () => { clearTimeout(z); z = setTimeout(cuvaj, 400); };
  f.dan.onchange = () => { cuvaj(); dan = +f.dan.value; ucitajDan(); };
  naZatvaranje = () => { cuvaj(); render(); };
  ucitajDan(); f.t.focus();
}
function formaGorivo(g, dodano) {
  const novo = !g.id, sp = spisak(); if (g.radnik && !sp.some(r => r.id === g.radnik)) sp.push(radnik(g.radnik));
  otvori(`<form novalidate><h2>${novo ? 'Upiši gorivo' : 'Izmijeni gorivo'}</h2>${dodano ? `<p class="m" role="status">Upisano: ${esc(dodano)}. Možeš odmah upisati sljedećeg.</p>` : ''}<label>Dan${izborDana(g.dan)}</label>
    <label>Radnik<select name="r"><option value="">Izaberi radnika</option>${sp.map(r => `<option value="${esc(r.id)}"${r.id === g.radnik ? ' selected' : ''}>${esc(r.ime)}</option>`).join('')}</select></label>
    <label>Litara<input name="l" inputmode="decimal" autocomplete="off" value="${novo ? '' : fmt(g.litara)}" placeholder="npr. 45,5"></label><p class="bad" role="alert"></p>
    <button class="pri">${novo ? 'Upiši' : 'Sačuvaj'}</button><div class="row">${novo ? '' : `<button type="button" data-a="brisigorivo" data-id="${g.id}">Obriši upis</button>`}<button type="button" data-a="zatvori">${dodano ? 'Gotovo' : 'Zatvori'}</button></div></form>`, f => {
    const litara = broj(f.l.value);
    if (!f.r.value) { f.r.focus(); return greska('Izaberi radnika.'); }
    if (!litara) { f.l.focus(); return greska('Upiši litre kao broj, na primjer 45,5.'); }
    const x = { id: g.id || noviId(), dan: +f.dan.value, radnik: f.r.value, litara };
    izmjena(() => { const m = mjW(); m.gorivo = (m.gorivo || []).filter(y => y.id !== x.id).concat(x); });
    if (novo) formaGorivo({ dan: x.dan }, `${radnik(x.radnik).ime}, ${fmt(litara)} l`); else zatvori();
  });
}
function formaVozilo(id) {
  const v = id ? vozilo(id) : { naziv: '', vrsta: 'masina', reg: true };
  otvori(`<form novalidate><h2>${id ? 'Izmijeni vozilo' : 'Nova mašina ili auto'}</h2><label>Naziv<input name="naziv" maxlength="60" autocomplete="off" value="${esc(v.naziv)}" placeholder="npr. Bager CAT 320"></label>
    <fieldset class="tip"><legend>Vrsta</legend><label><input type="radio" name="vrsta" value="masina"${v.vrsta === 'auto' ? '' : ' checked'}>Radna mašina</label><label><input type="radio" name="vrsta" value="auto"${v.vrsta === 'auto' ? ' checked' : ''}>Auto</label></fieldset>
    <fieldset class="tip" data-v="auto"><legend>Da li se registruje?</legend><label><input type="radio" name="reg" value="da"${v.reg === false ? '' : ' checked'}>Da</label><label><input type="radio" name="reg" value="ne"${v.reg === false ? ' checked' : ''}>Ne</label></fieldset>
    <label data-v="reg">Registarske tablice<input name="tablica" maxlength="20" autocomplete="off" autocapitalize="characters" value="${esc(v.tablica || '')}"></label>
    <label data-v="reg">Registracija ističe<input name="istek" type="date" value="${esc(v.istek || '')}"></label><p class="bad" role="alert"></p>
    <button class="pri">${id ? 'Sačuvaj' : 'Dodaj'}</button><div class="row">${id ? `<button type="button" data-a="brisivozilo" data-id="${id}">Obriši</button>` : ''}<button type="button" data-a="zatvori">Zatvori</button></div></form>`, f => {
    const naziv = f.naziv.value.trim().replace(/\s+/g, ' '), auto = f.vrsta.value === 'auto', reg = auto && f.reg.value === 'da';
    if (!naziv) { f.naziv.focus(); return greska('Upiši naziv.'); }
    if (S.vozila.some(x => x.id !== id && !x.arhiva && x.naziv.toLowerCase() === naziv.toLowerCase())) { f.naziv.focus(); return greska('Vozilo s tim nazivom već postoji.'); }
    if (reg && !ISO.test(f.istek.value)) { f.istek.focus(); return greska('Izaberi datum isteka registracije.'); }
    izmjena(() => { const x = { id: id || noviId(), naziv, vrsta: auto ? 'auto' : 'masina', reg, tablica: reg ? f.tablica.value.trim() : '', istek: reg ? f.istek.value : '' }; S.vozila = S.vozila.filter(y => y.id !== x.id).concat(x); });
    zatvori();
  });
  const f = dlg.querySelector('form'), osvjezi = () => { const a = f.vrsta.value === 'auto'; f.querySelectorAll('[data-v]').forEach(e => { e.hidden = !a || (e.dataset.v === 'reg' && f.reg.value !== 'da'); }); };
  f.oninput = () => { greska(''); osvjezi(); }; osvjezi(); if (!id) f.naziv.focus();
}
/* Ko radi na mašini: dodir odmah povezuje; radnik može biti samo na jednoj */
function formaPosada(id) {
  const l = S.radnici.filter(r => !r.arhiva).sort(poImenu), y = dlg.open ? dlg.scrollTop : 0;
  otvori(`<div class="f"><div><h2>${esc(vozilo(id).naziv)}</h2><p class="m">${l.length ? 'Označi ko radi na ovome. Čuva se odmah.' : 'Još nema radnika. Dodaj ih u kartici Radnici.'}</p></div>
    <div>${l.map(r => { const m = mjesto(r); return `<div class="li"><button class="who" role="checkbox" aria-checked="${r.vozilo === id}" data-a="povezi" data-id="${r.id}" data-v="${id}" data-f="u${r.id}"><span class="box"></span><span class="g">${esc(r.ime)}${m && r.vozilo !== id ? `<small>sada: ${esc(m)}</small>` : ''}</span></button></div>`; }).join('')}</div><button class="pri dno" data-a="zatvori">Gotovo</button></div>`);
  dlg.scrollTop = y;
}
function formaProduzi(id) {
  const v = vozilo(id), novi = `${+v.istek.slice(0, 4) + 1}${v.istek.slice(4).replace('-02-29', '-02-28')}`;
  otvori(`<form novalidate><div><h2>Registracija produžena</h2><p class="num">${esc(v.naziv)}${v.tablica ? `, ${esc(v.tablica)}` : ''}<br>Dosadašnji istek: ${dmy(v.istek)}</p></div><label>Novi datum isteka<input name="istek" type="date" value="${novi}"></label><p class="bad" role="alert"></p>
    <div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    if (!ISO.test(f.istek.value) || f.istek.value <= v.istek) { f.istek.focus(); return greska('Novi datum mora biti poslije dosadašnjeg isteka.'); }
    const d = f.istek.value; zatvori(); saVracanjem(`${v.naziv}: registracija do ${dmy(d)}`, () => { vozilo(id).istek = d; });
  });
}
self.otvoriVozilo = id => {
  zatvori(); tab = 'vozila'; render(); scrollTo(0, 0);
  const v = S.vozila.find(x => x.id === id && !x.arhiva); if (v && v.reg && v.istek) formaProduzi(id);
};
const kvarPoruka = q => { const v = vozilo(q.vozilo); return `KVAR, ${dmy(q.dan)}\n${v.vrsta === 'auto' ? 'Vozilo' : 'Mašina'}: ${v.naziv}\nKvar: ${q.opis}`; };
function formaKvar(q) {
  const novi = !q.id, op = (t, l) => l.length ? `<optgroup label="${t}">${l.map(v => `<option value="${v.id}"${v.id === q.vozilo ? ' selected' : ''}>${esc(v.naziv)}</option>`).join('')}</optgroup>` : '', v0 = q.vozilo && vozilo(q.vozilo).arhiva ? [vozilo(q.vozilo)] : [];
  otvori(`<form novalidate><h2>${novi ? 'Upiši kvar' : 'Izmijeni kvar'}</h2><label>Mašina<select name="v"><option value="">Izaberi</option>${op('Obrisano', v0)}${op('Radne mašine', vozila('masina'))}${op('Auta', vozila('auto'))}</select></label>
    <label>Dan kvara<input name="dan" type="date" value="${q.dan}"></label><label>Šta je u kvaru<textarea name="opis" rows="4" maxlength="1000" autocapitalize="sentences" placeholder="npr. puklo hidraulično crijevo">${esc(q.opis || '')}</textarea></label><p class="bad" role="alert"></p>
    ${N && N.viber ? '<button class="pri" value="v">Sačuvaj i otvori Viber</button>' : ''}<button value="s">Sačuvaj</button><div class="row">${novi ? '' : `<button type="button" data-a="brisikvar" data-id="${q.id}">Obriši kvar</button>`}<button type="button" data-a="zatvori">Zatvori</button></div></form>`, () => {});
  const f = dlg.querySelector('form');
  f.onsubmit = e => {
    e.preventDefault(); const opis = f.opis.value.trim();
    if (!f.v.value) { f.v.focus(); return greska('Izaberi mašinu.'); }
    if (!ISO.test(f.dan.value)) { f.dan.focus(); return greska('Izaberi dan kvara.'); }
    if (!opis) { f.opis.focus(); return greska('Upiši šta je u kvaru.'); }
    const x = { id: q.id || noviId(), vozilo: f.v.value, dan: f.dan.value, opis, popravljeno: q.popravljeno || '' };
    izmjena(() => { S.kvarovi = S.kvarovi.filter(y => y.id !== x.id).concat(x); }); zatvori();
    if (e.submitter && e.submitter.value === 'v') N.viber(kvarPoruka(x));
  };
}
const izborDana = dan => `<select name="dan">${Array.from({ length: dana() }, (_, i) => `<option value="${i + 1}"${i + 1 === dan ? ' selected' : ''}>${i + 1}. ${MJ[cur.m].toLowerCase()}, ${DAN[new Date(cur.y, cur.m, i + 1).getDay()]}</option>`).join('')}</select>`;
function formaZad(t) {
  const novo = !t.id;
  otvori(`<form novalidate><div><h2>${novo ? 'Zaduži novac' : 'Izmijeni zaduženje'}</h2><p class="m">Keš koji je dat za troškove. Ne ulazi u zarade radnika.</p></div>
    <label>Dan${izborDana(t.dan)}</label>
    <label>Iznos (${esc(S.valuta)})<input name="iznos" inputmode="decimal" autocomplete="off" value="${novo ? '' : fmt(t.iznos)}" placeholder="npr. 2000"></label>
    <label>Napomena (ne mora)<input name="opis" maxlength="120" autocomplete="off" value="${esc(t.opis || '')}" placeholder="npr. od koga"></label><p class="bad" role="alert"></p>
    <button class="pri">${novo ? 'Zaduži' : 'Sačuvaj'}</button><div class="row">${novo ? '' : `<button type="button" data-a="brisizad" data-id="${t.id}">Obriši zaduženje</button>`}<button type="button" data-a="zatvori">Zatvori</button></div></form>`, f => {
    const iznos = broj(f.iznos.value);
    if (!iznos) { f.iznos.focus(); return greska('Upiši iznos kao broj, na primjer 2000.'); }
    const x = { id: t.id || noviId(), dan: +f.dan.value, opis: f.opis.value.trim(), iznos };
    izmjena(() => { const m = mjW(); m.zaduzenja = (m.zaduzenja || []).filter(y => y.id !== x.id).concat(x); }); zatvori();
  });
}
/* Skica se čuva prije otvaranja kamere, jer Android tada zna ugasiti aplikaciju */
let forma = null;
function formaTrosak(t) {
  const novi = !t.id, V = esc(S.valuta);
  otvori(`<form novalidate><h2>${novi ? 'Novi trošak' : 'Izmijeni trošak'}</h2>
    <label>Dan${izborDana(t.dan)}</label>
    <label>Šta je plaćeno<input name="opis" maxlength="120" autocomplete="off" value="${esc(t.opis || '')}" placeholder="npr. gorivo"></label>
    <label>Iznos (${V})<input name="iznos" inputmode="decimal" autocomplete="off" value="${esc(t.iznos == null ? '' : typeof t.iznos === 'number' ? fmt(t.iznos) : t.iznos)}" placeholder="npr. 45,50"></label>
    <div id="slika" class="f"></div><p class="bad" role="alert"></p>
    <button class="pri">${novi ? 'Dodaj' : 'Sačuvaj'}</button><div class="row">${novi ? '' : `<button type="button" data-a="brisitrosak" data-id="${t.id}">Obriši trošak</button>`}<button type="button" data-a="zatvori">Zatvori</button></div></form>`, f => {
    const iznos = broj(f.iznos.value);
    if (!iznos) { f.iznos.focus(); return greska('Upiši iznos kao broj, na primjer 45,50.'); }
    const x = { id: t.id || noviId(), dan: +f.dan.value, opis: f.opis.value.trim(), iznos, slika: forma.slika };
    izmjena(() => { delete S.nacrt; const m = mjW(); m.troskovi = (m.troskovi || []).filter(y => y.id !== x.id).concat(x); });
    zatvori();
  });
  const f = dlg.querySelector('form'), moja = forma = { slika: t.slika || '', prikazi() {
    $('#slika').innerHTML = (moja.slika ? `<img class="rac" src="racun/${moja.slika}.jpg" alt="Slika računa">` : '') + (N && N.photo ? `<div class="row"><button type="button" id="cam">${moja.slika ? 'Uslikaj ponovo' : 'Uslikaj račun'}</button><button type="button" id="gal">Iz galerije</button>${moja.slika ? '<button type="button" id="bez">Ukloni sliku</button>' : ''}</div>` : '');
    const uzmi = kamera => () => {
      S.nacrt = { k: mk(), t: { id: t.id, dan: +f.dan.value, opis: f.opis.value, iznos: f.iznos.value, slika: moja.slika } }; save();
      greska(''); N.photo(noviId(), kamera);
    };
    if ($('#cam')) { $('#cam').onclick = uzmi(true); $('#gal').onclick = uzmi(false); }
    if ($('#bez')) $('#bez').onclick = () => { moja.slika = ''; moja.prikazi(); };
  } };
  forma.prikazi();
}
/* Android javlja da je slika računa spremna */
self.uslikano = (id, ok) => {
  if (!dlg.open || !$('#slika') || !forma) return;
  if (!ok) return greska('Slika nije sačuvana. Pokušaj ponovo.');
  forma.slika = id; forma.prikazi(); $('#slika').scrollIntoView({ block: 'nearest' });
};
dlg.addEventListener('close', () => { zavrsi(); if (S.nacrt) { delete S.nacrt; save(); } });
function racun(id) {
  const t = troskovi().find(x => x.id === id);
  otvori(`<div class="f"><div><h2>${esc(t.opis || 'Bez opisa')}</h2><p class="num">${t.dan}. ${MJ[cur.m].toLowerCase()}, ${money(t.iznos)} ${esc(S.valuta)}</p></div><img class="rac" src="racun/${t.slika}.jpg" alt="Slika računa"><div class="row"><button data-a="zatvori">Zatvori</button><button class="pri" id="salji">Pošalji sliku</button></div></div>`);
  $('#salji').onclick = () => N.share(`content://app.gradiliste.sati.slike/${t.slika}.jpg`, 'image/jpeg');
}
const rate = n => rijec(n, 'rata', 'rate', 'rata');
const uMj = k => naziv(k).toLowerCase() + '.';
function pregledAvansa(id) {
  const { l } = avansi(id), V = esc(S.valuta); if (!l.length) return formaAvans(id);
  otvori(`<div class="f"><h2>Avans: ${esc(radnik(id).ime)}</h2>${l.map(x => `<div class="av num"><p><b>${money(x.a.iznos)} ${V}</b>, ${rate(x.a.broj)} po ${money(x.a.rata)} ${V}</p>
    <dl class="uk"><dt>Uzet</dt><dd>${uMj(x.a.uzet)}</dd>${x.otplata.map(([m, i]) => `<dt>Odbijeno, ${uMj(m)}</dt><dd>${money(i)}</dd>`).join('')}<dt><b>Još duguje</b></dt><dd><b>${money(x.dug)} ${V}</b></dd></dl>
    ${x.a.od > mk() ? `<p class="m">Prva rata se odbija: ${uMj(x.a.od)}</p>` : x.rata < x.plan ? `<p class="m">Rata za ovaj mjesec je ${money(x.plan)} ${V}, ali se odbija samo koliko ima zarade poslije banke. Ostatak prelazi u naredni mjesec.</p>` : ''}
    <div class="row">${x.a.od <= mk() && id in mj().spisak && (x.dug || x.rata) ? `<button data-a="rata" data-id="${id}" data-v="${x.a.id}">Promijeni ratu</button>` : ''}<button data-a="brisiavans" data-id="${id}" data-v="${x.a.id}">Obriši avans</button></div></div>`).join('')}
    <div class="row"><button data-a="zatvori">Zatvori</button><button class="pri" data-a="noviavans" data-id="${id}">Novi avans</button></div></div>`);
}
function formaAvans(id) {
  const V = esc(S.valuta), iduci = mk(cur.m === 11 ? cur.y + 1 : cur.y, (cur.m + 1) % 12);
  otvori(`<form novalidate><div><h2>Novi avans</h2><p>${esc(radnik(id).ime)}, uzet: ${uMj(mk())}</p></div>
    <label>Iznos avansa (${V})<input name="iz" inputmode="decimal" autocomplete="off" placeholder="npr. 1000"></label>
    <label>Broj rata<input name="br" inputmode="numeric" autocomplete="off" placeholder="npr. 2"></label>
    <label>Prva rata se odbija od plate za<select name="od">${[mk(), iduci].map(k => `<option value="${k}">${uMj(k)}</option>`).join('')}</select></label>
    <p class="num" id="plan" role="status"></p><p class="bad" role="alert"></p><div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Dodaj avans</button></div></form>`, f => {
    const p = plan(); if (!p.iz) { f.iz.focus(); return greska('Upiši iznos avansa, na primjer 1000.'); }
    if (!p.br) { f.br.focus(); return greska('Upiši broj rata od 1 do 60.'); }
    izmjena(() => { S.avansi.push({ id: noviId(), radnik: id, iznos: p.iz, broj: p.br, rata: p.rata, uzet: mk(), od: f.od.value, izmjene: {} }); });
    pregledAvansa(id);
  });
  const f = dlg.querySelector('form');
  /* Rata se zaokružuje naviše na fening, pa je zadnja za toliko manja */
  const plan = () => { const iz = broj(f.iz.value), n = +f.br.value, br = Number.isInteger(n) && n > 0 && n <= 60 ? n : 0; return { iz, br, rata: iz && br ? Math.ceil(r2(iz * 100) / br - 1e-6) / 100 : 0 }; };
  f.oninput = () => { greska(''); const p = plan(); $('#plan').innerHTML = p.rata ? `Svaki mjesec se odbija <b>${money(p.rata)} ${V}</b>, dok avans ne bude 0.` : ''; };
  f.iz.focus();
}
function formaRata(id, av) {
  const x = avansi(id).l.find(x => x.a.id === av), V = esc(S.valuta), max = r2(x.dug + x.rata);
  otvori(`<form novalidate><div><h2>Rata, ${uMj(mk())}</h2><p class="num">${esc(radnik(id).ime)}, redovna rata ${money(x.a.rata)} ${V}</p></div>
    <label>Odbij ovaj mjesec (${V})<input name="b" inputmode="decimal" autocomplete="off" value="${fmt(x.plan)}"></label><p class="m">Upiši 0 da se ovaj mjesec ništa ne odbije. Prazno polje vraća redovnu ratu.</p><p class="bad" role="alert"></p>
    <div class="row"><button type="button" data-a="avans" data-id="${id}">Nazad</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const t = f.b.value.trim(), v = broj(t);
    if (t && (v == null || v > max)) { f.b.focus(); return greska(v == null ? 'Upiši iznos kao broj, na primjer 300.' : `Rata ne može biti veća od duga (${money(max)} ${S.valuta}).`); }
    izmjena(() => { if (t) x.a.izmjene[mk()] = v; else delete x.a.izmjene[mk()]; }); pregledAvansa(id);
  });
  dlg.querySelector('input').select();
}
function formaRedovni() {
  const od = mk(T.y, T.m);
  otvori(`<form novalidate><h2>Početno stanje plata</h2><label>Iznos svaki mjesec (${esc(S.valuta)})<input name="b" inputmode="decimal" autocomplete="off" value="${fmt(redovni(od))}"></label>
    <p class="m">Važi za ${uMj(od)} i mjesece poslije njega. Raniji mjeseci ostaju kako jesu. Upiši 0 ako ne treba početno stanje.</p><p class="bad" role="alert"></p><div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const v = broj(f.b.value); if (v == null) { f.b.focus(); return greska('Upiši iznos kao broj, na primjer 2000.'); }
    izmjena(() => { S.redovni = S.redovni.filter(x => x.od < od).concat({ od, iznos: v }); }); zatvori();
  });
  dlg.querySelector('input').select();
}
function kalendar(id) {
  const m = mj(), prvi = (new Date(cur.y, cur.m, 1).getDay() + 6) % 7, z = zarada(id, mk());
  otvori(`<div class="f"><div><h2>${esc(radnik(id).ime)}</h2><p class="num">${fmt(z.sati)} sati, ${rijec(z.dan, 'dan', 'dana', 'dana')}. Dodirni dan da ga izmijeniš.</p></div>
    <div class="cal num">${['po', 'ut', 'sr', 'če', 'pe', 'su', 'ne'].map(x => `<small>${x}</small>`).join('')}${'<i></i>'.repeat(prvi)}${Array.from({ length: dana() }, (_, i) => { const d = m.dani[i + 1], on = d && id in d; return `<button data-a="idi" data-v="${i + 1}" class="${on ? 'on' : ''}"><small>${i + 1}</small>${on ? d[id] == null ? id in (m.fiksno || {}) ? '✓' : '?' : fmt(d[id]) : '–'}</button>`; }).join('')}</div>
    <button data-a="zatvori">Zatvori</button></div>`);
}
function crtaj() {
  otvori(`<div class="f"><h2>Potpiši se prstom</h2><canvas></canvas><p class="bad" role="alert"></p><div class="row"><button data-a="zatvori">Odustani</button><button id="cist">Obriši</button><button class="pri" id="uzmi">Sačuvaj</button></div></div>`);
  const c = dlg.querySelector('canvas'), r = c.getBoundingClientRect(), k = 2; c.width = r.width * k; c.height = r.height * k;
  const x = c.getContext('2d'); x.scale(k, k); x.lineWidth = 3; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#1b1d1f';
  let zadnja = null, b = null; const tacka = e => { const q = c.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; };
  const crta = e => { if (!zadnja) return; const p = tacka(e); x.beginPath(); x.moveTo(...zadnja); x.lineTo(...p); x.stroke(); zadnja = p;
    b = b ? [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])] : [...p, ...p]; };
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); zadnja = tacka(e); crta(e); };
  c.onpointermove = crta; c.onpointerup = c.onpointercancel = () => { zadnja = null; };
  $('#cist').onclick = () => { x.clearRect(0, 0, c.width, c.height); b = null; };
  $('#uzmi').onclick = () => {
    if (!b) return greska('Prvo se potpiši u bijelo polje.');
    const o = document.createElement('canvas'), X = Math.max(0, b[0] - 6), Y = Math.max(0, b[1] - 6), W = b[2] - X + 6, H = b[3] - Y + 6;
    o.width = W * k; o.height = H * k; o.getContext('2d').drawImage(c, X * k, Y * k, W * k, H * k, 0, 0, W * k, H * k);
    izmjena(() => { S.slika = o.toDataURL('image/png'); }); zatvori();
  };
}

/* ---- Excel i kopije ---- */
function excel(k = mk()) {
  const y = +k.slice(0, 4), m = k.slice(5) - 1, n = dana(y, m), sp = obracun(k), s = XLSX.ST, C = XLSX.col, c = (v, st, f) => ({ v, s: st, f });
  const vik = d => [0, 6].includes(new Date(y, m, d).getDay()), D = Array.from({ length: n }, (_, i) => i + 1), d1 = C(4), d2 = C(3 + n), cS = C(5 + n), H = 4, L = H + sp.length;
  const cZ = C(6 + n), cB = C(7 + n), cA = C(8 + n), sum = p => r2(sp.reduce((a, r) => a + (r[p] || 0), 0));
  const tr = troskovi(k), listovi = [];
  const rows = [[c(`Radni sati, ${naziv(k).toLowerCase()}.`, s.title)], [c(`Broj radnika: ${sp.length}`, s.sub)], [],
    [c('R. br.', s.head), c('Ime i prezime', s.headL), c(`Satnica (${S.valuta})`, s.head), ...D.map(d => c(d, vik(d) ? s.headW : s.head)), c('Radnih dana', s.head), c('Ukupno sati', s.head), c(`Zarađeno (${S.valuta})`, s.head), c(`Na banku (${S.valuta})`, s.head), c(`Rata avansa (${S.valuta})`, s.head), c(`Ostaje za isplatu (${S.valuta})`, s.head), c(`Još duguje avans (${S.valuta})`, s.head)]];
  sp.forEach((r, i) => {
    const R = H + 1 + i;
    rows.push([c(i + 1, s.num), c(r.ime, s.text), r.fiksno != null ? c('fiksno', s.num) : c(r.satnica, s.rate), ...D.map(d => { const x = mj(k).dani[d]; return c(x && r.id in x ? x[r.id] ?? (r.fiksno != null ? 'x' : '?') : null, vik(d) ? s.numW : s.num); }),
      c(r.dan, s.num, `${r.fiksno != null ? 'COUNTA' : 'COUNT'}(${d1}${R}:${d2}${R})`), c(r.sati, s.sum, `SUM(${d1}${R}:${d2}${R})`), c(r.zar, s.money, r.fiksno != null ? null : `ROUND(C${R}*${cS}${R},2)`), c(r.banka, s.money), c(r.rata || null, s.money), c(r.ost, s.sumM, `${cZ}${R}-${cB}${R}-${cA}${R}`), c(r.dug || null, s.money)]);
  });
  const zb = i => `SUM(${C(i)}${H + 1}:${C(i)}${L})`;
  rows.push([c(null, s.sumL), c('UKUPNO', s.sumL), c(null, s.sumL), ...D.map(d => c(r2(sp.reduce((a, r) => a + ((mj(k).dani[d] || {})[r.id] || 0), 0)), s.sum, zb(3 + d))), c(sum('dan'), s.sum, zb(4 + n)), c(sum('sati'), s.sum, zb(5 + n)), c(sum('zar'), s.sumM, zb(6 + n)), c(sum('banka'), s.sumM, zb(7 + n)), c(sum('rata'), s.sumM, zb(8 + n)), c(sum('ost'), s.sumM, zb(9 + n)), c(sum('dug'), s.sumM, zb(10 + n))]);
  const b = blagajna(k), zd = zaduzenja(k), red = (t, zad) => ({ dan: t.dan, r: [c(Date.UTC(y, m, t.dan) / 864e5 + 25569, s.date), c(t.opis || (zad ? 'Zaduženi novac' : 'Bez opisa'), s.text), c(zad ? t.iznos : null, s.money), c(zad ? null : t.iznos, s.money), c(zad ? null : t.slika ? 'da' : 'ne', s.num)] });
  if (tr.length || zd.length || b.ima) {
    const st = [...zd.map(t => red(t, true)), ...tr.map(t => red(t, false))].sort((p, q) => p.dan - q.dan).map(x => x.r);
    if (b.prije && b.ima) st.unshift([c(null, s.num), c('Preneseno iz ranijih mjeseci', s.text), c(b.prije, s.money), c(null, s.money), c(null, s.num)]);
    const TL = 4 + st.length, pz = b.ima ? r2(b.prije + b.zad) : 0;
    listovi.push({ name: 'Troškovi i blagajna', freeze: 'A5', portrait: true, cols: [14, 44, 17, 17, 16], rows: [[c(`Troškovi i blagajna, ${naziv(k).toLowerCase()}.`, s.title)], [c(`Broj troškova: ${tr.length}`, s.sub)], [],
      [c('Datum', s.head), c('Opis', s.headL), c(`Zaduženo (${S.valuta})`, s.head), c(`Trošak (${S.valuta})`, s.head), c('Račun uslikan', s.head)], ...st,
      [c('UKUPNO', s.sumL), c(null, s.sumL), c(pz, s.sumM, st.length ? `SUM(C5:C${TL})` : '0'), c(b.tr, s.sumM, st.length ? `SUM(D5:D${TL})` : '0'), c(null, s.sumL)],
      ...(b.ima ? [[], [c(null), c('Ostalo u blagajni', s.sumL), c(b.ost, s.sumM, `C${TL + 1}-D${TL + 1}`)]] : [])] });
  }
  if (sp.length) listovi.unshift({ rows, name: naziv(k), freeze: 'D5', cols: [7, Math.max(24, Math.min(40, Math.max(...sp.map(r => r.ime.length)) + 3)), 13, ...D.map(() => 5), 13, 13, 15, 15, 17, 24, 24] });
  return XLSX.build(listovi);
}
const datumX = (k, d) => Date.UTC(k.slice(0, 4), k.slice(5) - 1, d) / 864e5 + 25569;
function dnevnikX(k = mk()) {
  const s = XLSX.ST, c = (v, st) => ({ v, s: st }), t = mj(k).dnevnik || {}, y = +k.slice(0, 4), m = k.slice(5) - 1;
  const rows = [[c(`Dnevnik radova, ${naziv(k).toLowerCase()}.`, s.title)], [], [c('Datum', s.head), c('Dan', s.headL), c('Broj radnika', s.head), c('Šta se radilo', s.headL)]];
  for (let d = 1; d <= dana(y, m); d++) {
    const x = [c(datumX(k, d), s.date), c(DAN[new Date(y, m, d).getDay()], s.text), c(ljudiDan(d, k) || null, s.num), c(t[d] || null, s.wrap)];
    x.ht = 18 * (t[d] || '').split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 72)), 0); rows.push(x);
  }
  return XLSX.build([{ rows, name: 'Dnevnik radova', freeze: 'A4', portrait: true, cols: [13, 14, 14, 80] }]);
}
function gorivoX(k = mk()) {
  const s = XLSX.ST, C = XLSX.col, c = (v, st, f) => ({ v, s: st, f }), g = gorivo(k), n = dana(+k.slice(0, 4), k.slice(5) - 1), D = Array.from({ length: n }, (_, i) => i + 1), L = 3 + g.po.length, dz = l => l.length ? r2(l.reduce((a, x) => a + x.litara, 0)) : null;
  const rows = [[c(`Gorivo u litrima, ${naziv(k).toLowerCase()}.`, s.title)], [], [c('Radnik', s.headL), c('Ukupno litara', s.head), ...D.map(d => c(d, s.head))],
    ...g.po.map((p, i) => [c(p.ime, s.text), c(p.litara, s.sum, `SUM(C${4 + i}:${C(n + 2)}${4 + i})`), ...D.map(d => c(dz(p.l.filter(x => x.dan === d)), s.num))]),
    [c('UKUPNO', s.sumL), c(g.uk, s.sum, `SUM(B4:B${L})`), ...D.map((d, i) => c(dz(g.l.filter(x => x.dan === d)) || 0, s.sum, `SUM(${C(i + 3)}4:${C(i + 3)}${L})`))]];
  return XLSX.build([{ rows, name: 'Gorivo', freeze: 'C4', cols: [Math.max(24, Math.min(40, Math.max(...g.po.map(p => p.ime.length)) + 3)), 15, ...D.map(() => 6.5)] }]);
}
const kvaroviPoVozilu = k => kvarovi(k).map(q => ({ ...q, naziv: vozilo(q.vozilo).naziv })).sort(poNazivu);
function kvarX(k = mk()) {
  const s = XLSX.ST, c = (v, st) => ({ v, s: st }), dx = d => datumX(d.slice(0, 7), +d.slice(8)), l = kvaroviPoVozilu(k), o = l.filter(q => !q.popravljeno).length;
  const rows = [[c(`Kvarovi, ${naziv(k).toLowerCase()}.`, s.title)], [c(`Ukupno: ${l.length}, popravljeno: ${l.length - o}, još u kvaru: ${o}`, s.sub)], [], [c('Mašina', s.headL), c('Dan kvara', s.head), c('Kvar', s.headL), c('Stanje', s.head), c('Popravljeno', s.head)]];
  for (const q of l) {
    const x = [c(q.naziv, s.text), c(dx(q.dan), s.date), c(q.opis, s.wrap), c(q.popravljeno ? 'popravljeno' : 'u kvaru', q.popravljeno ? s.num : s.sum), c(q.popravljeno ? dx(q.popravljeno) : null, s.date)];
    x.ht = 18 * q.opis.split('\n').reduce((n, t) => n + Math.max(1, Math.ceil(t.length / 54)), 0); rows.push(x);
  }
  return XLSX.build([{ rows, name: 'Kvarovi', freeze: 'A5', portrait: true, cols: [28, 13, 60, 14, 14] }]);
}
const PM = 'application/pdf';
const XM = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function preuzmi(ime, bytes, mime) {
  if (N) { let b = ''; for (let i = 0; i < bytes.length; i += 8192) b += String.fromCharCode(...bytes.subarray(i, i + 8192)); return N.saveFile(ime, mime, btoa(b)); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: mime })); a.download = ime; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4); toast(`Preuzeto: ${ime}`);
}
/* Android javlja da je fajl sačuvan */
self.sacuvano = (ok, ime, uri, mime) => {
  if (!ok) return toast(ime ? 'Fajl nije sačuvan. Pokušaj ponovo.' : 'Čuvanje je prekinuto.');
  otvori(`<div class="f"><h2>Sačuvano</h2><p style="overflow-wrap:anywhere"><b>${esc(ime)}</b><br>Fajl je na telefonu${/downloads/.test(uri) ? ', u folderu Preuzimanja (Download)' : ''}.</p><button class="pri" id="salji">Pošalji (Viber, mejl…)</button>${mime === XM || mime === PM ? `<button id="vidi">${mime === PM ? 'Otvori PDF' : 'Otvori tabelu'}</button>` : ''}<button data-a="zatvori">Zatvori</button></div>`);
  $('#salji').onclick = () => N.share(uri, mime);
  if ($('#vidi')) $('#vidi').onclick = () => { if (!N.open(uri, mime)) dlg.querySelector('p').innerHTML = `<span class="bad">${mime === PM ? 'Na telefonu nema aplikacije za PDF. Instaliraj Google Drive ili Adobe Reader.' : 'Na telefonu nema aplikacije za Excel tabele. Instaliraj Microsoft Excel ili Google tabele, ili je pošalji na računar.'}</span>`; };
};
self.ucitano = t => {
  let d; try { d = JSON.parse(t); } catch (e) { /* nije JSON */ }
  if (!valid(d)) return toast('Ovo nije kopija iz ove aplikacije.');
  otvori(`<div class="f"><h2>Učitati kopiju?</h2><p>U kopiji: ${radnika(d.radnici.filter(r => !r.arhiva).length)}, ${rijec(Object.keys(d.mjeseci).length, 'mjesec', 'mjeseca', 'mjeseci')}. Zamijeniće sve što je sada u aplikaciji.</p><div class="row"><button data-a="zatvori">Odustani</button><button class="pri" id="da">Učitaj</button></div></div>`);
  $('#da').onclick = () => { zatvori(); saVracanjem('Kopija je učitana.', () => { S = ucitaj(d); if (!/^data:image\/png;base64,[\w+/=]+$/.test(S.slika)) S.slika = ''; }); };
};

/* ---- Radnje ---- */
const A = {
  tab(b) { tab = b.dataset.v; render(); scrollTo(0, 0); },
  pomak(b) {
    const v = +b.dataset.v, x = tab === 'dan' ? new Date(cur.y, cur.m, cur.d + v) : new Date(cur.y, cur.m + v, 1);
    cur = { y: x.getFullYear(), m: x.getMonth(), d: x.getDate() };
    if (tab !== 'dan' && cur.y === T.y && cur.m === T.m) cur.d = T.d;
    render();
  },
  danas() { cur = { ...T }; render(); },
  idi(b) { cur.d = +b.dataset.v; tab = 'dan'; zatvori(); render(); scrollTo(0, 0); },
  zatvori,
  prenesi() { izmjena(() => { const p = S.mjeseci[prosli()].spisak, m = mjW(); m.preneseno = true; for (const id in p) if (!radnik(id).arhiva && !(id in m.spisak)) uMjesec(m, id, p[id]); }); toast(`Spisak je prebačen u ${MJ[cur.m].toLowerCase()}.`); },
  tu(b) {
    const id = b.dataset.id, d = mj().dani[cur.d];
    if (!d || !(id in d)) return izmjena(() => { const m = mjW(); (m.dani[cur.d] = m.dani[cur.d] || {})[id] = null; });
    if (d[id] == null) return izmjena(() => { delete d[id]; });
    saVracanjem(`${radnik(id).ime}: skinut sa posla za ovaj dan.`, () => { delete d[id]; });
  },
  sati(b) { izmjena(() => { mj().dani[cur.d][b.dataset.id] = +b.dataset.v; }); },
  banka(b) { formaBanka(b.dataset.id); },
  avans(b) { pregledAvansa(b.dataset.id); },
  noviavans(b) { formaAvans(b.dataset.id); },
  rata(b) { formaRata(b.dataset.id, b.dataset.v); },
  brisiavans(b) { zatvori(); saVracanjem(`${radnik(b.dataset.id).ime}: avans je obrisan iz svih mjeseci.`, () => { S.avansi = S.avansi.filter(a => a.id !== b.dataset.v); }); },
  novitrosak() { formaTrosak({ dan: cur.d }); },
  trosak(b) { formaTrosak(troskovi().find(t => t.id === b.dataset.id)); },
  novovozilo() { formaVozilo(); },
  vozilo(b) { formaVozilo(b.dataset.id); },
  brisivozilo(b) { zatvori(); saVracanjem(`${vozilo(b.dataset.id).naziv}: obrisano iz registra. Upisani kvarovi ostaju.`, () => { vozilo(b.dataset.id).arhiva = true; for (const r of S.radnici) if (r.vozilo === b.dataset.id) delete r.vozilo; }); },
  posada(b) { formaPosada(b.dataset.id); },
  povezi(b) {
    const { id, v } = b.dataset;
    izmjena(() => { const r = radnik(id), bio = r.vozilo === v; delete r.vozilo; if (!bio) { r.vozilo = v; delete r.mjesto; } });
    formaPosada(v); const e = dlg.querySelector(`[data-id="${CSS.escape(id)}"]`); if (e) e.focus({ preventScroll: true });
  },
  produzi(b) { formaProduzi(b.dataset.id); },
  novikvar() { formaKvar({ dan: iso(cur.y, cur.m, cur.d) }); },
  kvar(b) { formaKvar(S.kvarovi.find(q => q.id === b.dataset.id)); },
  brisikvar(b) { zatvori(); saVracanjem('Kvar je obrisan.', () => { S.kvarovi = S.kvarovi.filter(q => q.id !== b.dataset.id); }); },
  popravljeno(b) { izmjena(() => { const q = S.kvarovi.find(x => x.id === b.dataset.id), d = iso(T.y, T.m, T.d); q.popravljeno = q.popravljeno ? '' : d < q.dan ? q.dan : d; }); },
  kvarviber(b) { N.viber(kvarPoruka(S.kvarovi.find(q => q.id === b.dataset.id))); },
  xkvar() { preuzmi(`Drvo-Export-kvarovi-${mk()}.xlsx`, kvarX(), XM); },
  async pdfkvar(b) {
    const k = mk(), l = kvaroviPoVozilu(k), o = l.filter(q => !q.popravljeno).length; b.disabled = true;
    try {
      preuzmi(`Drvo-Export-kvarovi-${k}.pdf`, await PDF.build({ naslov: 'Kvarovi', podnaslov: `${naziv(k)}., popravljeno ${l.length - o}, u kvaru ${o}`,
        stavke: l.map(q => ({ ime: q.naziv, tekst: q.opis, stanje: q.popravljeno ? `od ${dmy(q.dan)}, popravljeno ${dmy(q.popravljeno)}` : `od ${dmy(q.dan)}, još u kvaru`, ok: !!q.popravljeno })) }), PM);
    } catch (e) { toast('PDF nije napravljen. Pokušaj ponovo.'); }
    b.disabled = false;
  },
  dnevnik(b) { formaDnevnik(+b.dataset.v); },
  xdnevnik() { preuzmi(`Drvo-Export-dnevnik-${mk()}.xlsx`, dnevnikX(), XM); },
  novogorivo() { formaGorivo({ dan: cur.d }); },
  gorivo(b) { formaGorivo(mj().gorivo.find(g => g.id === b.dataset.id)); },
  brisigorivo(b) { zatvori(); saVracanjem('Upis goriva je obrisan.', () => { const m = mjW(); m.gorivo = m.gorivo.filter(g => g.id !== b.dataset.id); }); },
  xgorivo() { preuzmi(`Drvo-Export-gorivo-${mk()}.xlsx`, gorivoX(), XM); },
  async pdfgorivo(b) {
    const k = mk(), g = gorivo(k); b.disabled = true;
    try {
      preuzmi(`Drvo-Export-gorivo-${k}.pdf`, await PDF.build({ naslov: 'Potrošnja goriva', podnaslov: `${naziv(k)}., ${radnika(g.po.length)}`, glave: ['Radnik', 'Sipanja', 'Litara'], sati: String(g.l.length), iznos: fmt(g.uk),
        redovi: g.po.map(p => ({ ime: p.ime, sati: String(p.puta), iznos: fmt(p.litara) })) }), PM);
    } catch (e) { toast('PDF nije napravljen. Pokušaj ponovo.'); }
    b.disabled = false;
  },
  obroci() { formaObroci(); },
  async pdfobroci(b) {
    const k = mk(), l = obrociMjeseca(k), zb = f => String(l.reduce((s, o) => s + f(o), 0)); b.disabled = true;
    try {
      preuzmi(`Drvo-Export-obroci-${k}.pdf`, await PDF.build({ naslov: 'Poručeni obroci', podnaslov: `${naziv(k)}., ${rijec(l.length, 'dan', 'dana', 'dana')}`, glave: ['Dan', 'Obroka', 'Od toga posnih'], poStrani: 31, red: 34, jak: true,
        sati: zb(o => o.uk), iznos: zb(o => o.posni), napomena: l.some(o => !o.z) ? '* po broju ljudi, nije upisano u aplikaciji' : '',
        redovi: l.map(o => ({ ime: `${o.dan}.${+k.slice(5)}. ${DAN[new Date(k.slice(0, 4), k.slice(5) - 1, o.dan).getDay()]}`, sati: (o.z ? '' : '* ') + o.uk, iznos: String(o.posni) })) }), PM);
    } catch (e) { toast('PDF nije napravljen. Pokušaj ponovo.'); }
    b.disabled = false;
  },
  podsjetnik() { N.setReminders(N.reminders() === 'ne'); render(); },
  dozvoli() { N.notificationSettings(); },
  proba() { N.testReminder(); toast('Poslano. Pogledaj obavještenja na vrhu telefona.'); },
  redovni() { formaRedovni(); },
  novozad() { formaZad({ dan: cur.d }); },
  zad(b) { formaZad(zaduzenja().find(t => t.id === b.dataset.id)); },
  brisizad(b) { zatvori(); saVracanjem('Zaduženje je obrisano.', () => { const m = mjW(); m.zaduzenja = m.zaduzenja.filter(t => t.id !== b.dataset.id); }); },
  racun(b) { racun(b.dataset.id); },
  brisitrosak(b) { zatvori(); saVracanjem('Trošak je obrisan.', () => { const m = mjW(); m.troskovi = m.troskovi.filter(t => t.id !== b.dataset.id); }); },
  drugo(b) { formaSati(b.dataset.id); },
  svi() { izmjena(() => { const m = mjW(), d = m.dani[cur.d] = m.dani[cur.d] || {}; for (const id in m.spisak) if (!(id in d)) d[id] = null; }); },
  svima10() { izmjena(() => { const d = mj().dani[cur.d]; for (const id in d) if (d[id] == null && !(id in (mj().fiksno || {}))) d[id] = 10; }); },
  novi() { formaRadnik(); },
  uredi(b) { formaRadnik(b.dataset.id); },
  uspisku(b) {
    const id = b.dataset.id, m = mjW();
    if (!(id in m.spisak)) return izmjena(() => { uMjesec(m, id); });
    const z = zbir(id);
    saVracanjem(`${radnik(id).ime}: uklonjen iz ovog mjeseca${z.sati ? `, zajedno sa ${fmt(z.sati)} h` : ''}.`, () => { delete m.spisak[id]; for (const d in m.dani) delete m.dani[d][id]; if (m.banka) delete m.banka[id]; if (m.fiksno) delete m.fiksno[id]; for (const a of S.avansi) if (a.radnik === id) delete a.izmjene[mk()]; });
  },
  brisi(b) {
    const id = b.dataset.id, z = zbir(id), dug = avansi(id).dug, ima = z.sati || z.fali || (mj().banka || {})[id] != null || id in (mj().fiksno || {}); zatvori();
    saVracanjem(`${radnik(id).ime}: obrisan iz baze.${ima ? ' U ovom mjesecu ostaje dok mu ne skineš kvačicu.' : ''}${dug ? ` Duguje avans ${money(dug)} ${S.valuta}.` : ''}`, () => { radnik(id).arhiva = true; if (!ima && S.mjeseci[mk()]) delete mj().spisak[id]; });
  },
  kalendar(b) { kalendar(b.dataset.id); },
  async pdf(b) {
    const k = mk(), l = obracun(k), zb = p => r2(l.reduce((s, r) => s + (r[p] || 0), 0)); b.disabled = true;
    try {
      preuzmi(`Drvo-Export-isplata-${k}.pdf`, await PDF.build({ naslov: 'Isplata radnika', glave: ['Ime i prezime', 'Sati', `Za isplatu (${S.valuta})`], podnaslov: `${naziv(k)}., ${radnika(l.length)}`, sati: fmt(zb('sati')), iznos: money(zb('ost')),
        redovi: l.map(r => ({ ime: r.ime, sati: r.fiksno != null && !r.sati ? '–' : fmt(r.sati), iznos: r.satnica == null && r.fiksno == null ? 'nema satnice' : money(r.ost), minus: r.ost < 0 || (r.satnica == null && r.fiksno == null) })) }), PM);
    } catch (e) { toast('PDF nije napravljen. Pokušaj ponovo.'); }
    b.disabled = false;
  },
  excel() { preuzmi(`Drvo-Export-${mk()}.xlsx`, excel(), XM); },
  crtaj, bezslike() { saVracanjem('Crtani potpis je uklonjen.', () => { S.slika = ''; }); },
  kopija() {
    const ime = `Drvo-Export-kopija-${T.y}-${p2(T.m + 1)}-${p2(T.d)}`;
    if (N && N.backup) { if (save()) N.backup(ime + '.zip'); return; }
    preuzmi(ime + '.json', new TextEncoder().encode(JSON.stringify(S)), 'application/json');
  },
  vratikopiju() {
    if (N) return N.pick();
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => i.files[0].text().then(self.ucitano); i.click();
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b); });
document.addEventListener('change', e => {
  if (e.target.id === 'potpis') izmjena(() => { S.potpis = e.target.value.trim(); });
  if (e.target.id === 'valuta') izmjena(() => { S.valuta = e.target.value; });
});
/* Aplikacija ostavljena otvorena preko noći prelazi na novi dan */
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const bio = isT(), n = danas(); if (n.d === T.d && n.m === T.m && n.y === T.y) return;
  T = n; if (bio && !dlg.open) { cur = { ...T }; render(); }
});
self.nazad = () => { if (dlg.open) { zatvori(); return true; } if (tab !== 'dan') { tab = 'dan'; render(); return true; } return false; };
const nacrt = S.nacrt; if (nacrt && /^\d{4}-\d\d$/.test(nacrt.k)) { cur = { y: +nacrt.k.slice(0, 4), m: nacrt.k.slice(5) - 1, d: 1 }; if (mk() === mk(T.y, T.m)) cur.d = T.d; tab = 'troskovi'; }
render();
if (tab === 'troskovi') formaTrosak(nacrt.t);
/* Slike koje više ničemu ne pripadaju Android briše tek poslije 30 dana */
if (N && N.cleanPhotos && !losi) N.cleanPhotos([...Object.values(S.mjeseci).flatMap(m => m.troskovi || []), nacrt ? nacrt.t : {}].map(t => t.slika).filter(Boolean).join(','));
if (losi) toast('Sačuvani podaci se ne mogu pročitati. Učitaj rezervnu kopiju (Više).');
