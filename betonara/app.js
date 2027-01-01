'use strict';
/* Betonara: rukovalac vidi koji beton, koliko, kad i gdje treba, i javlja šta je uradio. Narudžbe stižu iz kartice puta u Gradilištu, a odgovori se tamo
   vraćaju sami, preko iste besplatne baze kao gorivo (Veza.java), ali s posebnom tajnom.
   Podaci: { v, uredjaj, telefon, veza: { url, tajna } iz pozivnice, narT: vrijeme spiska narudžbi,
     nar: [{ id, dan: '2027-01-05', sat: '08:00', klasa, kol u m³, gdje, nap, izm: broj izmjene, otkazano, rec: okvirna receptura za 1 m³ ili null }],
     st: { idNarudžbe: { izm: koja je izmjena pogledana, vidjeno: vrijeme, stanje: 'da' | 'ne' | '', razlog, kad, gotovo, mik: [{ id, kol, mikser, broj: otpremnice, t: vrijeme polaska, obrisano }] } },
     vrijeme: oznaka zadnjeg slanja, uvijek raste, stiglo: zadnje slanje koje je baza primila } */
const N = window.Native || null, KEY = 'betonara', $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
const DAN = ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota'], MJ = ['januar', 'februar', 'mart', 'april', 'maj', 'juni', 'juli', 'august', 'septembar', 'oktobar', 'novembar', 'decembar'];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), p2 = n => String(n).padStart(2, '0');
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100, fmt = n => String(r2(n)).replace('.', ','), m3 = n => `${fmt(n)}\u00a0m³`;
const broj = s => { s = String(s).replace(/\s/g, '').replace(',', '.'); return /^\d+(\.\d{1,2})?$/.test(s) ? r2(+s) : null; };
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, izIso = s => new Date(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8)), dmy = s => `${+s.slice(8)}.${+s.slice(5, 7)}.${s.slice(0, 4)}.`;
const pomjeri = (s, n) => { const d = izIso(s); d.setDate(d.getDate() + n); return iso(d); };
const noviId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const sat = t => { const d = new Date(t); return `${d.getHours()}:${p2(d.getMinutes())}`; }, satN = s => s.replace(/^0/, '');

/* ---- Podaci ---- */
const ID = /^\w{1,40}$/, ISO = /^\d{4}-\d\d-\d\d$/, jeObjekat = o => !!o && typeof o === 'object' && !Array.isArray(o);
const BAZA = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)?\.(firebaseio\.com|firebasedatabase\.app)$/, vezaOk = v => !!v && BAZA.test(v.url) && /^[0-9a-f]{32}$/.test(v.tajna);
const narOk = n => jeObjekat(n) && ID.test(n.id) && ISO.test(n.dan) && /^\d\d:\d\d$/.test(n.sat) && typeof n.klasa === 'string' && n.kol > 0 && Number.isFinite(n.kol) && Number.isInteger(n.izm) && ['gdje', 'nap'].every(k => typeof n[k] === 'string')
  && (!n.rec || (Array.isArray(n.rec.mase) && n.rec.mase.every(x => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[1])) && Array.isArray(n.rec.nap)));
const stOk = x => jeObjekat(x) && Number.isInteger(x.izm) && Array.isArray(x.mik) && x.mik.every(m => m && ID.test(m.id) && m.kol > 0 && Number.isFinite(m.t));
const prazno = () => ({ v: 1, uredjaj: 'b' + noviId(), telefon: '', veza: null, narT: 0, nar: [], st: {}, vrijeme: 0, stiglo: 0 });
const valid = d => jeObjekat(d) && d.v === 1 && ID.test(d.uredjaj) && Array.isArray(d.nar) && d.nar.every(narOk) && jeObjekat(d.st) && Object.values(d.st).every(stOk) && Number.isFinite(d.vrijeme);
let S = prazno(), losi = false, nijeSacuvano = false;
try { const t = N ? N.load() : localStorage.getItem(KEY); if (t) { const d = JSON.parse(t); if (valid(d)) { S = Object.assign(prazno(), d); if (!vezaOk(S.veza)) S.veza = null; } else losi = true; } } catch (e) { losi = true; }
{ const t = N && N.telefon && N.telefon(); if (t && t !== S.telefon) { if (S.telefon) S.uredjaj = 'b' + noviId(); S.telefon = t; } } // podaci preneseni na novi telefon: on šalje pod svojim imenom
const povezan = () => !!(S.veza && N && N.vezaSalji);
function save() {
  if (losi) return false; let ok; const t = JSON.stringify(S);
  try { if (N) ok = N.save(t); else { localStorage.setItem(KEY, t); ok = true; } } catch (e) { ok = false; }
  nijeSacuvano = !ok; if (!ok) toast('Nije sačuvano. Provjeri ima li mjesta na telefonu.'); return ok;
}
const nar = id => S.nar.find(n => n.id === id), stW = n => S.st[n.id] = S.st[n.id] || { izm: 0, vidjeno: 0, stanje: '', razlog: '', kad: 0, gotovo: false, mik: [] };
const mikseri = n => ((S.st[n.id] || {}).mik || []).filter(m => !m.obrisano).sort((a, b) => a.t - b.t), poslato = n => r2(mikseri(n).reduce((s, m) => s + m.kol, 0));
/* nova: još nije pogledana, ili je poslije toga izmijenjena */
function stanje(n) {
  const x = S.st[n.id], p = poslato(n); if (!x || x.izm < n.izm) return n.otkazano ? 'otkazana' : x ? 'izmijenjena' : 'nova';
  return n.otkazano ? 'otkazanaV' : x.gotovo || p >= n.kol ? 'gotovo' : x.stanje === 'ne' ? 'ne' : p ? 'ide' : x.stanje === 'da' ? 'da' : 'vidjeno';
}
const OPIS = { nova: 'Nova narudžba', izmijenjena: 'Izmijenjena, pogledaj ponovo', otkazana: 'Otkazana', otkazanaV: 'Otkazana', gotovo: 'Završeno ✓', ne: 'Javljeno: ne može', ide: 'U toku', da: 'Prihvaćeno ✓', vidjeno: 'Čeka tvoj odgovor' };
const ceka = s => ['nova', 'izmijenjena', 'otkazana'].includes(s);

/* ---- Slanje odgovora: uvijek ide sve za narudžbe koje su još na spisku, pa se ništa ne izgubi ni ako jedno slanje ne stigne ---- */
let kodVeze = 0, salje = false;
function posalji() {
  if (losi || !povezan()) return; const t = S.vrijeme = Math.max(Date.now(), S.vrijeme + 1);
  const st = S.nar.filter(n => S.st[n.id]).map(n => { const { izm, vidjeno, stanje, razlog, kad, gotovo, mik } = S.st[n.id]; return { id: n.id, izm, vidjeno, stanje, razlog, kad, gotovo: !!gotovo, mik }; });
  if (!save()) return; salje = true; N.vezaSalji(S.uredjaj, String(t), JSON.stringify({ gradiliste: 'betonara', v: 1, uredjaj: S.uredjaj, vrijeme: t, st }));
}
function izmjena(f, txt, nazad) { $('#toast').hidden = true; f(); const ok = save(); if (ok && txt) toast(txt, nazad); posalji(); render(); return ok; }
const nijePoslano = () => S.vrijeme > S.stiglo;
self.vezaPoslano = (kod, t) => { if (losi || !S.veza) return; kodVeze = kod === 200 ? 0 : kod; salje = false; if (kod === 200 && +t > S.stiglo) { S.stiglo = +t; save(); } osvjeziDolje(); };
/* Narudžbe iz baze i v = vrijeme zadnjeg slanja s ovog telefona koje je u njoj; starije od potvrđenog znači da je baza ispražnjena */
self.vezaSpisak = (kod, t, v, tajna) => {
  if (losi || !S.veza || tajna !== S.veza.tajna) return; if (kod !== 200) { mreza = kod; return osvjeziDolje(); } mreza = 200;
  let d = null; try { d = t ? JSON.parse(t) : null; } catch (e) { /* nije spisak */ }
  if (d && d.gradiliste === 'kraj') { S.veza = null; S.stiglo = S.vrijeme; N.vezaPostavi('', ''); save(); zatvori(); render(); return obavijest('Veza je prekinuta', 'Prekinuo ju je onaj ko vodi gradilište. Za nove narudžbe zatraži novu pozivnicu.'); }
  if (+v > S.vrijeme) S.vrijeme = +v; if (+v < S.stiglo) { S.stiglo = 0; posalji(); }
  if (d && d.gradiliste === 'beton' && Array.isArray(d.nar) && d.nar.every(narOk)) {
    const bilo = JSON.stringify(S.nar); S.nar = d.nar; S.narT = d.vrijeme || Date.now();
    if (JSON.stringify(S.nar) !== bilo) {
      const od = pomjeri(iso(new Date()), -40); for (const id in S.st) if (!nar(id) && !(S.st[id].vidjeno > izIso(od).getTime())) delete S.st[id];
      save(); const o = dlg.open && dlg.querySelector('[data-nar]'); render(); if (o && !dlg.querySelector('form')) { const n = nar(o.dataset.nar); if (n && JSON.stringify(n) !== o.dataset.sad) zatvori(); } const k = S.nar.filter(n => ceka(stanje(n))).length; if (k && !dlg.open) toast(`Za pregled: ${k}`);
    }
  }
  osvjeziDolje();
};
let mreza = 200;
function veza() {
  if (losi || !povezan()) return; N.vezaPostavi(S.veza.url, S.veza.tajna); const p = +N.vezaPrimljeno(); if (p > S.stiglo) { S.stiglo = p; save(); }
  if (nijePoslano() && !salje) posalji(); N.vezaSpisak(S.uredjaj);
}
/* Iza BETON= su adresa baze i tajna, svaki znak kao dvije heksadecimalne cifre */
self.zalijepljeno = t => {
  if (losi) return; const m = String(t).match(/BETON=((?:[0-9a-f]{2}){60,300})/i), [url, tajna] = m ? m[1].replace(/../g, x => String.fromCharCode(parseInt(x, 16))).split('|') : [], v = { url, tajna };
  if (!vezaOk(v)) return obavijest('Ovo nije pozivnica', 'U Viberu dugo dodirni poruku s pozivnicom, izaberi „Kopiraj“, vrati se ovdje i ponovo dodirni „Zalijepi pozivnicu“.');
  const ista = S.veza && S.veza.url === v.url && S.veza.tajna === v.tajna; if (!ista) { S.veza = v; S.stiglo = 0; S.nar = []; kodVeze = 0; N.vezaPostavi(v.url, v.tajna); posalji(); }
  render(); N.vezaSpisak(S.uredjaj); obavijest(ista ? 'Telefon je već povezan' : 'Telefon je povezan', 'Narudžbe od sada stižu same, a telefon javi svaku novu. Ostavi uključen internet i dozvoli obavještenja.');
};

/* ---- Ekran ---- */
let danas = iso(new Date()), tt, mt, starije = false;
const mir = (ms = 350) => { document.body.classList.add('mir'); clearTimeout(mt); mt = setTimeout(() => document.body.classList.remove('mir'), ms); };
function toast(txt, nazad) {
  const el = $('#toast'); clearTimeout(tt); el.hidden = false; el.innerHTML = `<span>${esc(txt)}</span>${nazad ? '<button>Vrati</button>' : ''}`;
  if (nazad) el.querySelector('button').onclick = () => { mir(); izmjena(nazad); }; tt = setTimeout(() => { el.hidden = true; }, 6000);
}
const kadDan = d => d === danas ? 'Danas' : d === pomjeri(danas, 1) ? 'Sutra' : d === pomjeri(danas, -1) ? 'Juče' : `${DAN[izIso(d).getDay()][0].toUpperCase()}${DAN[izIso(d).getDay()].slice(1)}, ${+d.slice(8)}.${+d.slice(5, 7)}.`;
const traka = n => { const p = poslato(n); return p ? `<span class="traka" role="img" aria-label="Poslato ${fmt(p)} od ${fmt(n.kol)} m³"><i style="width:${Math.min(100, p / n.kol * 100)}%"></i></span>` : ''; };
function kartica(n) {
  const s = stanje(n), p = poslato(n);
  return `<button class="nar s-${s}" data-a="otvori" data-id="${n.id}"><span class="vr num">${satN(n.sat)}</span><span class="g"><b>${esc(n.klasa)}</b>${n.gdje ? `<small>${esc(n.gdje)}</small>` : ''}<span class="st">${OPIS[s]}${p && s !== 'gotovo' ? `, poslato ${m3(p)}` : ''}</span>${traka(n)}</span><b class="kol num">${m3(n.kol)}</b></button>`;
}
const poVremenu = (a, b) => (a.dan + a.sat < b.dan + b.sat ? -1 : 1);
function render() {
  const d = izIso(danas), l = [...S.nar].sort(poVremenu), novo = l.filter(n => ceka(stanje(n)));
  $('#top').innerHTML = `<div class="w"><div class="t"><h1>${d.getDate()}. ${MJ[d.getMonth()]} ${d.getFullYear()}.</h1><span>${DAN[d.getDay()]}</span></div></div>`;
  if (losi) { app.innerHTML = '<div class="note"><p><b>Sačuvani podaci se ne mogu pročitati.</b> Počni ispočetka, pa ponovo zalijepi pozivnicu s Vibera.</p><button class="pri" data-a="ispocetka">Počni ispočetka</button></div>'; $('#dolje').innerHTML = ''; return; }
  const zavrsena = n => ['gotovo', 'otkazanaV', 'ne'].includes(stanje(n)), ost = l.filter(n => !novo.includes(n)), ide = ost.filter(n => !zavrsena(n) || n.dan >= danas), stare = ost.filter(n => !ide.includes(n)).reverse(), dani = [...new Set(ide.map(n => n.dan))];
  app.innerHTML = `${povezan() ? '' : vPovezi()}${novo.length ? `<div class="sec novo"><h2>Za pregled <small class="num">${novo.length}</small></h2><div class="red">${novo.map(n => `<p class="m num">${kadDan(n.dan)}</p>${kartica(n)}`).join('')}</div></div>` : ''}
    ${dani.map(x => { const q = ide.filter(n => n.dan === x), uk = r2(q.filter(n => !['ne', 'otkazanaV'].includes(stanje(n))).reduce((a, n) => a + n.kol, 0)); return `<div class="sec"><h2>${kadDan(x)}${uk ? `<small class="num">ukupno ${m3(uk)}</small>` : ''}</h2><div class="red">${q.map(kartica).join('')}</div></div>`; }).join('')}
    ${!l.length && povezan() ? '<div class="sec"><h2>Nema narudžbi</h2><p>Kad s gradilišta naruče beton, pojaviće se ovdje, a telefon će javiti.</p></div>' : ''}
    ${stare.length ? `<div class="sec"><button class="who" data-a="starije" aria-expanded="${starije}"><span class="g">Ranije narudžbe</span><i>${starije ? 'Sakrij' : `Pogledaj (${stare.length})`}</i></button>${starije ? `<div class="red">${stare.map(n => `<p class="m num">${kadDan(n.dan)}</p>${kartica(n)}`).join('')}</div>` : ''}</div>` : ''}
    ${povezan() ? '<div class="sec"><details><summary><span class="dobro">Povezano s gradilištem ✓</span></summary><div class="f"><p class="m">Narudžbe stižu same. Kad aplikacija nije otvorena, telefon ih provjerava otprilike svakih 15 minuta.</p><button data-a="zalijepi">Zalijepi novu pozivnicu</button></div></details></div>' : ''}${self.AUTOR ? `<p class="autor">${esc(self.AUTOR)}</p>` : ''}`;
  osvjeziDolje();
}
const vPovezi = () => `<div class="sec"><h2>Poveži se s gradilištem</h2><p>Pozivnicu ti na Viber šalje onaj ko vodi gradilište. Dugo dodirni tu poruku, izaberi „Kopiraj“, pa se vrati ovdje.</p>${N && N.zalijepi ? '<button class="pri" data-a="zalijepi">Zalijepi pozivnicu</button>' : ''}</div>`;
function osvjeziDolje() {
  const e = $('#dolje'); if (losi) return;
  e.innerHTML = nijeSacuvano ? '<p class="bad">Nije sačuvano, jer na telefonu nema mjesta. Oslobodi mjesto i vrati se ovdje.</p>' : !povezan() ? '<p class="m">Telefon još nije povezan.</p>'
    : nijePoslano() && !salje ? `<p class="bad num">${kodVeze ? `Slanje ne radi (greška ${kodVeze}). Javi to na gradilište.` : 'Nema interneta. Tvoj odgovor će se poslati sam čim ga bude.'}</p>` : salje ? '<p class="m">Šaljem…</p>' : mreza !== 200 ? '<p class="bad">Nema interneta, pa nove narudžbe ne stižu.</p>' : `<p class="dobro num">Sve je poslano ✓</p>`;
}

/* ---- Prozori ---- */
const zatvori = () => { if (!dlg.open) return; dlg.close(); mir(); };
function otvori(html, submit) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); mir(); dlg.scrollTop = 0; const f = dlg.querySelector('form'); if (f) f.onsubmit = e => { e.preventDefault(); submit(f); }; }
const greska = t => { const e = dlg.querySelector('.bad'); e.textContent = t; if (t) e.scrollIntoView({ block: 'nearest' }); };
const obavijest = (naslov, t) => otvori(`<div class="f"><h2>${naslov}</h2><p>${t}</p><button class="pri" data-a="zatvori">U redu</button></div>`);
const mjera = (n, jm) => `${fmt(n >= 100 ? Math.round(n) : n)}\u00a0${esc(jm || '')}`;
function receptura(n) {
  const r = n.rec; if (!r) return ''; const v = Math.min(9, n.kol);
  return `<details><summary>Okvirna receptura</summary><div class="f">${[['Ugradnja', r.za], ['Klasa izloženosti', r.izl], ['Konzistencija', r.kons], ['Voda/cement', r.wc && `najviše ${fmt(r.wc)}`]].filter(x => x[1]).map(([a, b]) => `<p class="num"><small class="m">${a}</small><br>${esc(b)}</p>`).join('')}
    <table class="num"><thead><tr><th>Materijal</th><th>1 m³</th><th>${m3(v)}</th></tr></thead>${r.mase.map(([i, k, jm]) => `<tr><th scope="row">${esc(i)}</th><td>${mjera(k, jm)}</td><td>${mjera(k * v, jm)}</td></tr>`).join('')}</table>${r.nap.map(t => `<p class="m">${esc(t)}</p>`).join('')}</div></details>`;
}
/* Otvaranje narudžbe je „pregledano“: to se odmah javlja na gradilište */
function prikazi(id) {
  const n = nar(id); if (!n) return zatvori(); const s0 = stanje(n), x = stW(n);
  if (x.izm < n.izm) { izmjena(() => { const bilo = x.izm; x.izm = n.izm; x.vidjeno = Date.now(); if (bilo) { x.stanje = ''; x.razlog = ''; x.gotovo = false; } }); if (N && N.pregledano) N.pregledano(n.id, n.izm); }
  const s = stanje(n), p = poslato(n), l = mikseri(n), ost = r2(n.kol - p), po = b => `<button class="pri" data-a="${b[0]}" data-id="${id}">${b[1]}</button>`;
  otvori(`<div class="f" data-nar="${id}"><div><p class="m num">${kadDan(n.dan)} u ${satN(n.sat)}${kadDan(n.dan).includes(',') ? '' : `, ${dmy(n.dan)}`}</p><h2 class="kl">${esc(n.klasa)}</h2><p class="velika num">${m3(n.kol)}</p></div>
    ${s0 === 'izmijenjena' ? '<p class="bad">Narudžba je izmijenjena. Pogledaj količinu, vrijeme i mjesto, pa ponovo odgovori.</p>' : ''}${n.otkazano ? '<p class="bad">Ova narudžba je otkazana. Ne šalji beton.</p>' : ''}
    ${n.gdje ? `<p><small class="m">Gdje se ugrađuje</small><br>${esc(n.gdje)}</p>` : ''}${n.nap ? `<p class="op"><small class="m">Napomena</small><br>${esc(n.nap)}</p>` : ''}${x.stanje === 'ne' ? `<p class="bad">Javljeno da ne može${x.razlog ? `: ${esc(x.razlog)}` : ''}</p>` : ''}
    ${l.length ? `<div><h3 class="num">Poslato ${m3(p)}${ost > 0 ? `, ostalo ${m3(ost)}` : ''}</h3>${traka(n)}${l.map((m, i) => `<button class="who li num" data-a="mikser" data-id="${id}" data-m="${m.id}"><span class="g">${i + 1}. ${m.mikser ? esc(m.mikser) : 'mikser'}<small>krenuo u ${sat(m.t)}${m.broj ? `, otpremnica ${esc(m.broj)}` : ''}</small></span><b>${m3(m.kol)}</b></button>`).join('')}</div>` : ''}
    ${n.otkazano ? '' : s === 'gotovo' ? `${x.gotovo && ost > 0 ? `<p class="dobro">Isporuka je završena.</p>` : ''}<button data-a="mikser" data-id="${id}">Pošalji još jedan mikser</button>` : `${s === 'vidjeno' || s === 'ne' ? po(['prihvati', 'Prihvatam']) : po(['mikser', 'Pošalji mikser'])}${s === 'vidjeno' ? `<button data-a="nemoze" data-id="${id}">Ne mogu</button>` : s === 'da' ? `<button data-a="nemoze" data-id="${id}">Ipak ne mogu</button>` : ''}${s === 'ide' ? `<button data-a="gotovo" data-id="${id}">Završi isporuku</button>` : ''}`}
    ${receptura(n)}<button data-a="zatvori">Zatvori</button></div>`);
  dlg.querySelector('[data-nar]').dataset.sad = JSON.stringify(n);
}
function formaMikser(id, mid) {
  const n = nar(id), x = n && stW(n), m = mid && x.mik.find(y => y.id === mid); if (!n) return; const ost = Math.max(0, r2(n.kol - poslato(n))), svi = Object.values(S.st).flatMap(y => y.mik).sort((a, b) => b.t - a.t), imena = [...new Set(svi.map(y => y.mikser).filter(Boolean))].slice(0, 6), pr = (svi[0] || {}).kol, brze = [...new Set([ost && ost < 9 ? ost : 0, pr, 6, 7, 8, 9].filter(v => v > 0 && v <= 12))].slice(0, 5);
  otvori(`<form novalidate><div><h2>${m ? 'Ispravi mikser' : 'Pošalji mikser'}</h2><p class="m num">${esc(n.klasa)}${ost ? `, ostalo ${m3(ost)}` : ''}</p></div><label>Koliko m³<input class="veliko num" name="k" inputmode="decimal" autocomplete="off" maxlength="6" value="${m ? fmt(m.kol) : ''}" placeholder="0"></label><div class="brzo num" role="group" aria-label="Brzi izbor količine">${brze.map(v => `<button type="button" data-a="stavi" data-p="k" data-v="${fmt(v)}">${fmt(v)}</button>`).join('')}</div>
    <label>Mikser<input name="m" maxlength="40" autocomplete="off" value="${m ? esc(m.mikser) : ''}" placeholder="tablice ili vozač"></label>${imena.length ? `<div class="brzo">${imena.map(v => `<button type="button" data-a="stavi" data-p="m" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div>` : ''}<label>Broj otpremnice<input name="o" maxlength="40" autocomplete="off" value="${m ? esc(m.broj) : ''}" placeholder="može i kasnije"></label><p class="bad" role="alert"></p>
    <button class="pri">${m ? 'Sačuvaj' : 'Mikser je krenuo'}</button>${m ? `<button type="button" data-a="brisimikser" data-id="${id}" data-m="${mid}">Poništi ovaj mikser</button>` : ''}<button type="button" data-a="otvori" data-id="${id}">Nazad</button></form>`, f => {
    const k = broj(f.k.value); if (!k) { f.k.focus(); return greska('Upiši količinu kao broj, na primjer 7,5.'); } if (k > 15) { f.k.focus(); return greska('Provjeri količinu, ovo je previše za jedan mikser.'); }
    const y = { kol: k, mikser: f.m.value.trim().replace(/\s+/g, ' '), broj: f.o.value.trim() }, novi = noviId();
    izmjena(() => { if (m) Object.assign(m, y); else { x.mik.push({ id: novi, ...y, t: Date.now() }); x.stanje = 'da'; x.kad = x.kad || Date.now(); } }, m ? 'Ispravljeno.' : `Javljeno na gradilište: ${fmt(k)} m³.`, m ? null : () => { const z = x.mik.find(q => q.id === novi); if (z) z.obrisano = true; if (dlg.open) zatvori(); }); prikazi(id);
  });
}
const RAZLOZI = ['Nema termina', 'Kvar na betonari', 'Nema dovoljno materijala', 'Može kasnije istog dana'];
function formaNe(id) {
  const n = nar(id); otvori(`<form novalidate><div><h2>Ne mogu isporučiti</h2><p class="m num">${esc(n.klasa)}, ${m3(n.kol)}</p></div><div class="brzo">${RAZLOZI.map(v => `<button type="button" data-a="stavi" data-p="r" data-v="${v}">${v}</button>`).join('')}</div><label>Razlog<textarea name="r" rows="2" maxlength="200" autocapitalize="sentences"></textarea></label><p class="bad" role="alert"></p><button class="pri">Javi na gradilište</button><button type="button" data-a="otvori" data-id="${id}">Nazad</button></form>`, f => {
    const r = f.r.value.trim().replace(/\s+/g, ' '); if (!r) { f.r.focus(); return greska('Upiši ili izaberi razlog.'); } zatvori(); izmjena(() => Object.assign(stW(n), { stanje: 'ne', razlog: r, kad: Date.now() }), 'Javljeno na gradilište.');
  });
}

/* ---- Radnje ---- */
const A = {
  zatvori, otvori(b) { prikazi(b.dataset.id); }, starije() { starije = !starije; render(); }, zalijepi() { N.zalijepi(); },
  prihvati(b) { const n = nar(b.dataset.id); izmjena(() => Object.assign(stW(n), { stanje: 'da', razlog: '', kad: Date.now() }), 'Prihvaćeno, javljeno na gradilište.'); prikazi(n.id); }, nemoze(b) { formaNe(b.dataset.id); },
  mikser(b) { formaMikser(b.dataset.id, b.dataset.m); }, stavi(b) { b.form[b.dataset.p].value = b.dataset.v; greska(''); },
  brisimikser(b) { const n = nar(b.dataset.id), m = stW(n).mik.find(x => x.id === b.dataset.m); izmjena(() => { m.obrisano = true; }, 'Mikser je poništen.', () => { delete m.obrisano; if (dlg.open) zatvori(); }); prikazi(n.id); },
  gotovo(b) { const n = nar(b.dataset.id); zatvori(); izmjena(() => { stW(n).gotovo = true; }, 'Isporuka je završena.', () => { stW(n).gotovo = false; }); },
  ispocetka() { losi = false; izmjena(() => { S = prazno(); }); }
};
let zt = -1e4, zx = 0, zy = 0; // dvostruki dodir ne smije pogoditi ono što se tek pojavilo ispod prsta
document.addEventListener('click', e => { if (!e.detail) return; const drugi = e.timeStamp - zt < 600 && Math.hypot(e.clientX - zx, e.clientY - zy) < 48 && !e.target.closest('label,input,textarea'); zt = e.timeStamp; zx = e.clientX; zy = e.clientY; if (drugi) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b); });
dlg.addEventListener('click', e => { const r = dlg.getBoundingClientRect(); if (e.target === dlg && !dlg.querySelector('form') && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) zatvori(); });
function noviDan() { const d = iso(new Date()); if (d !== danas) { danas = d; render(); } }
self.osvjezi = () => { noviDan(); if (nijeSacuvano) save(); veza(); };
self.nazad = () => { if (dlg.open) { zatvori(); return true; } return false; };
document.addEventListener('visibilitychange', () => { if (!document.hidden) self.osvjezi(); }); self.addEventListener('online', veza);
setInterval(() => { if (!document.hidden) { noviDan(); veza(); } }, 30000);
render(); veza();
new ResizeObserver(() => document.documentElement.style.setProperty('--traka', `${$('footer').offsetHeight}px`)).observe($('footer'));
