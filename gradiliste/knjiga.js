'use strict';
/* Građevinska knjiga: za svaku stavku poseban list s mjerama, zbirom i ovjerom. Učitava se poslije listovi.js, a prije app.js. Cijena nema.
   Upisi su isti oni iz dnevnika (S.kolicine, vidi dnevnik.js); ovdje dobijaju i: gdje: mjesto, slika: skica ili fotografija, mj: mjere
     {od, do: stacionaža u metrima, n: broj komada, a: dužina, b: širina, c: visina, p: površina presjeka, g: masa po metru ili komadu}.
   S.knjiga: {[faza|opis|jm]: {br: redni broj lista, st: kad je prvi put štampan, ov: {'2027-01': {kol: ovjerena količina, dan: kad je ovjerena}}}}.
   Zakon o uređenju prostora i građenju RS (čl. 139) traži knjigu kad je cijena po jedinici mjere, a izgled lista ne opisuje, pa ovo nije zvanični obrazac. */

/* ---- Mjere i račun ---- */
const r3 = n => Math.round(+(n * 1000).toPrecision(14)) / 1000, f3 = n => { const [a, b] = String(r3(n)).split('.'); return a.replace(/\B(?=(\d{3})+$)/g, '.') + (b ? ',' + b : ''); };
/* Do tri decimale; 1.250,5 i 0,617 su ispravni, a 1.250 bez zareza nije jasno */
const mjera3 = s => { s = String(s).replace(/\s/g, ''); if (/^[1-9]\d{0,2}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, ''); return /^\d{1,7}([.,]\d{1,3})?$/.test(s) && !/^[1-9]\d{0,2}\.\d{3}$/.test(s) ? +s.replace(',', '.') : null; };
const stacT = m => { const c = Math.round(m * 100), km = Math.floor(c / 100000), o = c - km * 100000, d = o % 100; return `${km}+${String(Math.floor(o / 100)).padStart(3, '0')}${d ? ',' + p2(d) : ''}`; };
const stacB = s => { const m = /^(\d{1,3})\+(\d{3})([.,]\d{1,2})?$/.exec(String(s).replace(/\s/g, '')); return m ? +m[1] * 1000 + +m[2] + (m[3] ? +m[3].replace(',', '.') : 0) : null; };
const POLJA_M = { a: 'Dužina (m)', b: 'Širina (m)', c: 'Visina (m)', p: 'ili površina presjeka (m²)', g: 'Masa (kg)' };
const poljaM = jm => ({ 'm³': ['a', 'b', 'c', 'p'], 'm²': ['a', 'b'], m: ['a'], km: ['a'], kg: ['a', 'g'], t: ['a', 'g'] })[jm] || [];
/* {kol, t: račun kao tekst} ili {fali: šta još treba}; null ako mjera za račun nema */
function racunMjera(mj, jm) {
  const m = mj || {}, P = poljaM(jm), ima = P.filter(k => m[k] > 0), duz = m.a > 0 ? m.a : P.includes('a') && m.od != null && m.do != null ? r3(Math.abs(m.do - m.od)) : 0;
  if (!ima.length && !(m.n > 0) && !(['m', 'km'].includes(jm) && duz)) return null;
  let l;
  if (jm === 'm³') { if (m.p > 0 && (m.b > 0 || m.c > 0)) return { fali: 'Upiši ili širinu i visinu, ili površinu presjeka, ne oboje.' }; l = m.p > 0 ? [duz, m.p] : [duz, m.b, m.c]; if (l.some(x => !(x > 0))) return { fali: 'Za m³ treba dužina, širina i visina, ili dužina i površina presjeka.' }; }
  else if (jm === 'm²') { l = [duz, m.b]; if (l.some(x => !(x > 0))) return { fali: 'Za m² treba dužina i širina.' }; }
  else if (jm === 'm' || jm === 'km') { l = [duz]; if (!duz) return { fali: 'Upiši dužinu ili stacionažu od i do.' }; }
  else if (jm === 'kg' || jm === 't') { if (!(m.g > 0)) return { fali: 'Upiši masu po metru ili po komadu.' }; l = m.a > 0 ? [m.a, m.g] : [m.g]; }
  else l = [];
  const sve = [...(m.n > 0 ? [m.n] : []), ...l], dij = jm === 'km' || jm === 't' ? 1000 : 1, kol = r2(sve.reduce((x, y) => x * y, 1) / dij);
  return kol > 0 ? { kol, t: `${sve.map(f3).join(' × ')}${dij > 1 ? ' : 1.000' : ''} = ${kolicina(kol)} ${jm}` } : { fali: 'Količina je premala, provjeri mjere.' };
}
const opisMjesta = x => { const m = x.mj || {}; return [m.od != null && m.do != null ? `km ${stacT(m.od)} – ${stacT(m.do)}` : m.od != null ? `km ${stacT(m.od)}` : '', x.gdje].filter(Boolean).join(', '); };
const racunUpisa = x => { const r = racunMjera(x.mj, x.jm); return r && !r.fali && r.kol === x.kol ? r.t : ''; };
/* Komadi i paušal ne traže dimenzije, samo mjesto */
const bezMjera = x => poljaM(x.jm).length ? !racunUpisa(x) : !opisMjesta(x);

/* Dio forme za količinu (formaKolicina u dnevnik.js) */
function mjereHtml(x, otvoreno) {
  const m = x.mj || {}, br = (k, n) => `<label data-mj="${k}">${n}<input name="m_${k}" inputmode="decimal" maxlength="12" autocomplete="off" value="${m[k] ? f3(m[k]).replace(/\.(?=\d{3})/g, '') : ''}"></label>`, st = (k, n) => `<label>${n}<input name="m_${k}" inputmode="tel" maxlength="12" autocomplete="off" value="${m[k] != null ? stacT(m[k]) : ''}" placeholder="npr. 4+560"></label>`;
  return `<details class="mjere"${otvoreno || x.mj || x.gdje || x.slika ? ' open' : ''}><summary>Mjere za građevinsku knjigu</summary><div class="f"><label>Mjesto ili oznaka<input name="gdje" maxlength="80" autocomplete="off" autocapitalize="sentences" value="${esc(x.gdje || '')}" placeholder="npr. potporni zid 3, kampada 2"></label>
    <div class="dvije">${st('od', 'Stacionaža od')}${st('do', 'do')}</div><div class="dvije">${br('a', POLJA_M.a)}${br('b', POLJA_M.b)}${br('c', POLJA_M.c)}${br('p', POLJA_M.p)}${br('g', POLJA_M.g)}${br('n', 'Broj komada')}</div><p class="num racm" id="racm" role="status"></p><button type="button" id="izpr" hidden></button>
    ${x.slika ? `<img class="rac" src="racun/${x.slika}.jpg" alt="Skica ili slika mjerenja">` : ''}${N && N.photo ? `<div class="row"><button value="gal">Iz galerije</button><button value="cam">${x.slika ? 'Uslikaj ponovo' : 'Uslikaj skicu'}</button></div>` : ''}${x.slika ? '<button value="bezsl">Ukloni sliku</button>' : ''}</div></details>`;
}
/* Čita mjere iz forme: {mj, gdje} ili {polje, t} ako nešto nije dobro upisano */
function citajMjere(f, jm) {
  const mj = {}, P = poljaM(jm);
  for (const k of ['od', 'do']) { const t = f['m_' + k].value.trim(); if (!t) continue; const v = stacB(t); if (v == null) return { polje: f['m_' + k], t: 'Stacionažu upiši ovako: 4+560 ili 4+560,50.' }; mj[k] = v; }
  if (mj.do != null && mj.od == null) return { polje: f.m_od, t: 'Upiši i početnu stacionažu.' };
  for (const k of ['a', 'b', 'c', 'p', 'g', 'n']) { const t = f['m_' + k].value.trim(); if (!t || (k !== 'n' && !P.includes(k))) continue; const v = mjera3(t); if (!(v > 0)) return { polje: f['m_' + k], t: 'Mjeru upiši kao broj, na primjer 2,45.' }; mj[k] = v; }
  return { mj: Object.keys(mj).length ? mj : null, gdje: f.gdje.value.trim().replace(/\s+/g, ' ') };
}
/* Polja prema jedinici mjere i račun dok se kuca; kad račun postoji, količina se ne upisuje rukom */
function pratiMjere(f) {
  const osvjezi = () => {
    const jm = cjm(f.j.value), P = poljaM(jm); for (const e of f.querySelectorAll('[data-mj]')) e.hidden = e.dataset.mj !== 'n' && !P.includes(e.dataset.mj);
    f.querySelector('[data-mj=g]').firstChild.textContent = f.m_a.value.trim() ? 'Masa (kg po metru)' : 'Masa (kg po komadu)'; f.querySelector('[data-mj=b]').firstChild.textContent = jm === 'm²' ? 'Širina ili visina (m)' : POLJA_M.b;
    const c = citajMjere(f, jm), r = c.polje ? { fali: c.t } : racunMjera(c.mj, jm); $('#racm').textContent = r ? r.fali || r.t : ''; $('#racm').className = `num racm${r && !r.fali ? ' ima' : ''}`; f.k.readOnly = !!(r && !r.fali); if (r && !r.fali) f.k.value = kolicina(r.kol).replace(/\./g, '');
    const o = f.o.value.trim(), pz = c.polje || jm !== 'm³' ? null : [...stavkeZbir()].filter(([, x]) => x.opis === o && x.jm === jm).map(([s]) => presjekZaFormu(s, c)).find(Boolean), e = $('#izpr'); e.hidden = !pz || (c.mj && c.mj.p === pz.p && c.mj.a === pz.a && !(c.mj.n > 1));
    if (pz) { e.innerHTML = `Uzmi mjere iz projekta<small>PZ ${pz.zid}, kampade ${nizT(pz.k)}: ${f3(pz.a)} m × ${f3(pz.p)} m²</small>`; e.onclick = () => { f.m_a.value = f3(pz.a); f.m_p.value = f3(pz.p); f.m_b.value = f.m_c.value = f.m_n.value = ''; osvjezi(); }; }
  };
  f.addEventListener('input', osvjezi); f.addEventListener('mjere', osvjezi); osvjezi();
}

/* ---- Stavke iz predmjera na kojima se radilo tog dana ----
   U mjesecu: stavke: {'27': [faza|opis|jm]}. Po riječima iz teksta dnevnika prepozna se vrsta radova, a iz nje se ponude stavke; označava ih čovjek.
   [naziv, riječi u tekstu (bez kvačica), vrste iz predmjer.js, i samo stavke s ovim riječima] */
const VRSTE_RADA = [
  ['Betonski radovi', /beton|salov|salun|oplat|kampad|vibrir|\bskel/, ['beton', 'oplata']], ['Armatura', /armiranj|armirac|armatur|armira(li|mo|ju|n)\b|zeljez|\bmrez/, ['armatura']],
  ['Zemljani radovi', /iskop|kopan|kopal|kopamo|otkop|nasip|zatrpav|zasip|humus|planiranj|planum|utovar|odvoz|deponij|stepenic/, ['zemljani']], ['Nasip, tampon i kamen', /nasip|tampon|sljun|kamen|drobljen|tucanik|bankin|berm|filter/, ['kamen']],
  ['Šipovi', /\bsip(ov|ev)|busenj|busi(mo|li)|busac|\bpilot/, ['sipovi']], ['Asfalt', /asfalt|bitumen|habaj/, ['asfalt']], ['Cijevi, šahtovi i propusti', /cijev|drenaz|saht|sahov|propust/, ['cijevi', 'betcijevi']], ['Rigoli i ivičnjaci', /rigol|ivicnja|kanalet|kanal/, ['rigoli']],
  ['Hidroizolacija', /izolacij|geotekstil|premaz/, ['izolacija']], ['Ograda i oprema puta', /ograd|smjerokaz/, ['ograda']], ['Signalizacija', /signaliz|\bznak|oznak|markir/, ['znakovi', 'oznake']], ['Elektro radovi', /kabl|kabal|rasvjet|elektr|svjetilj|uzemlj/, ['elektro']],
  ['Oprema mosta', /lezaj|dilatac|prednapr|nosac/, ['most']], ['Pripremni i završni radovi', /iskolc|geodet|snimanj|obiljez|izmjest|rusen|uklanj|ciscenj|ispitiv/, ['radovi']]
];
const prepoznaj = t => { const g = golo(t || ''); if (NERADNI.test(t || '')) return []; const l = VRSTE_RADA.map(v => [v, g.search(v[1])]).filter(r => r[1] >= 0).sort((a, b) => a[1] - b[1]).map(r => r[0]); return l.length || !/potporn|temelj|\bzid/.test(g) ? l : [VRSTE_RADA[0]]; }; // redom kako piše u tekstu
const stavkeDana = (k, d) => (mj(k).stavke || {})[d] || [], imeStavke = s => { const x = stavkaK(s); return `${[x.faza, x.broj && `poz. ${x.broj}`].filter(Boolean).join(', ')}: ${skrati(x.opis)}`.replace(/^: /, ''); };
/* Označene, a za taj dan još bez količine */
const bezKolicine = (k, d) => stavkeDana(k, d).filter(s => !(S.kolicine || []).some(q => q.dan === danK(k, d) && sifraQ(q) === s));
function dioStavke(k, d) {
  if (!stavkeSve().length || neradni(d, k)) return ''; const l = bezKolicine(k, d), v = prepoznaj((mj(k).dnevnik || {})[d]), D = `data-k="${k}" data-d="${d}"`;
  return `${l.map(s => { const x = stavkaK(s); return `<button type="button" class="who li" data-a="stavkaKol" ${D} data-i="${stavkeDana(k, d).indexOf(s)}"><span class="g"><small>${esc(x.faza || 'Stavka')}${x.broj ? `, poz. ${esc(x.broj)}` : ''}</small>${esc(skrati(x.opis, 90))}</span><b>Upiši ${esc(x.jm)}</b></button>`; }).join('')}<button type="button" data-a="stavkeE" ${D}>${stavkeDana(k, d).length ? 'Promijeni stavke iz predmjera' : 'Označi stavke iz predmjera'}${v.length && !stavkeDana(k, d).length ? `<small>Prepoznato: ${esc(v.map(x => x[0].toLowerCase()).join(', '))}</small>` : ''}</button>`;
}
/* Dok se kuca mijenja se samo ovaj dio, da polje ne izgubi fokus */
const osvjeziStavke = () => document.querySelectorAll('.dnp').forEach(e => { const p = e.querySelector('.pst'); if (p) p.innerHTML = dioStavke(e.dataset.k, +e.dataset.d); });
/* Stavke po redu: one na kojima se nedavno radilo, pa one koje imaju više istih riječi kao tekst; rjeđa riječ vrijedi više */
function ponudaStavki(tekst, k, d) {
  const sve = [...stavkeZbir()].map(([s, x]) => ({ s, x, g: new Set(golo(`${x.opis} ${x.odj}`).split(/[^a-z0-9]+/).filter(r => r.length > 3).map(r => r.slice(0, 5))) })), g = golo(tekst).replace(/\b(faz\w*) ([123])(a?)\b/g, (_, f, n, a) => `${f} ${'i'.repeat(+n)}${a}`).replace(/zatrpava/g, 'zatrpavanje zasipanje zatrpava'), rij = [...new Set(g.split(/[^a-z0-9]+/).filter(r => r.length > 3).map(r => r.slice(0, 5)))], tez = new Map(rij.map(r => { const n = sve.filter(y => y.g.has(r)).length; return [r, n ? Math.log(1 + sve.length / n) : 0]; }));
  const dan = danK(k, d), od = new Date(+k.slice(0, 4), k.slice(5) - 1, d - 14), odI = iso(od.getFullYear(), od.getMonth(), od.getDate()), skoro = new Set((S.kolicine || []).filter(q => q.dan >= odI && q.dan <= dan).map(sifraQ)); for (const [m, o] of Object.entries(S.mjeseci)) for (const i in o.stavke || {}) { const q = danK(m, +i); if (q >= odI && q < dan) o.stavke[i].forEach(s => skoro.add(s)); }
  const faza = (/\bfaz\w* (i{1,3}a?)\b/.exec(g) || [])[1], most = /\bmost/.test(g), bod = y => rij.reduce((a, r) => a + (y.g.has(r) ? tez.get(r) : 0), 0) + (skoro.has(y.s) ? 6 : 0) + (faza && golo(y.x.faza) === `faza ${faza}` ? 4 : 0) + (/^most/i.test(y.x.faza) ? (most ? 4 : -3) : 0);
  return prepoznaj(tekst).map(v => ({ naziv: v[0], l: sve.filter(y => v[2].includes(y.x.kat)).map(y => ({ ...y, b: bod(y) })).sort((a, b) => b.b - a.b) })).filter(v => v.l.length);
}
function formaStavke(k, d) {
  const t = (mj(k).dnevnik || {})[d] || '', izb = new Set(stavkeDana(k, d)), gr = ponudaStavki(t, k, d), z = stavkeZbir(), sve = [...z].map(([s, x]) => ({ s, x, g: golo(`${x.faza || ''} ${x.broj} ${x.opis}`) })), vise = new Set();
  const red = ({ s, x }) => `<label class="kvc"><input type="checkbox" data-s="${esc(s)}"${izb.has(s) ? ' checked' : ''}><span><span class="opi">${esc(skrati(x.opis))}</span><small>${[x.faza, x.broj && `poz. ${x.broj}`, x.jm].filter(Boolean).map(esc).join(', ')}</small>${x.opis.length > 110 ? '<button type="button" class="cio" aria-expanded="false">Cijeli opis</button>' : ''}</span></label>`;
  otvori(`<form novalidate class="stv"><div><h2 tabindex="-1" autofocus>Na kojim stavkama se radilo</h2>${t ? `<p class="op m">${esc(skrati(t, 160))}</p>` : '<p class="m">Kad upišeš šta se radilo, ovdje se stavke ponude same.</p>'}</div><label>Nađi drugu stavku<input name="q" type="search" autocomplete="off" autocapitalize="none" placeholder="npr. zid, oplata ili iskop"></label><div id="stl"></div><p class="num" id="stn" role="status"></p><button class="pri">Sačuvaj</button>${NAZAD}</form>`, () => {
    izmjena(() => { const m = mjW(k); m.stavke = m.stavke || {}; if (izb.size) m.stavke[d] = [...izb]; else delete m.stavke[d]; if (!Object.keys(m.stavke).length) delete m.stavke; urediBrojeve(); }); vratiSe();
  });
  const f = dlg.querySelector('form'), crtaj = () => {
    const w = golo(f.q.value).split(/\s+/).filter(Boolean), nad = w.join('').length > 1 ? sve.filter(y => w.every(r => y.g.includes(r))) : null, oz = [...izb].map(s => ({ s, x: stavkaK(s) }));
    $('#stl').innerHTML = nad ? (nad.length ? nad.slice(0, 30).map(red).join('') + (nad.length > 30 ? `<p class="m">Još ${nad.length - 30}. Upiši još koju riječ.</p>` : '') : '<p>Nema takve stavke. Probaj drugu riječ.</p>') : `${oz.length ? `<h3>Označeno</h3>${oz.map(red).join('')}` : ''}${gr.map((v, i) => { const l = v.l.filter(y => !izb.has(y.s)), n = vise.has(i) ? l.length : 4; return l.length ? `<h3>${v.naziv}</h3>${l.slice(0, n).map(red).join('')}${l.length > n ? `<button type="button" data-vise="${i}">Prikaži sve (${l.length})</button>` : ''}` : ''; }).join('')}${!gr.length && t ? '<p class="m">U tekstu nije prepoznata vrsta radova. Nađi stavku preko polja iznad.</p>' : ''}`;
    $('#stn').textContent = izb.size ? `Označeno: ${rijec(izb.size, 'stavka', 'stavke', 'stavki')}` : '';
  };
  f.q.oninput = crtaj; $('#stl').onclick = e => { const c = e.target.closest('.cio'); if (c) { e.preventDefault(); const o = c.textContent !== 'Skrati', x = stavkaK(c.closest('.kvc').querySelector('input').dataset.s); c.parentElement.querySelector('.opi').textContent = o ? x.opis : skrati(x.opis); c.textContent = o ? 'Skrati' : 'Cijeli opis'; c.setAttribute('aria-expanded', o); return; } const b = e.target.closest('[data-vise]'); if (b) { vise.add(+b.dataset.vise); crtaj(); } };
  $('#stl').onchange = e => { const s = e.target.dataset.s; if (e.target.checked) izb.add(s); else izb.delete(s); $('#stn').textContent = izb.size ? `Označeno: ${rijec(izb.size, 'stavka', 'stavke', 'stavki')}` : ''; }; crtaj();
}
/* Rađeno, a količina ni tada ni kasnije nije upisana */
const cekaKolicinu = () => Object.entries(S.mjeseci).flatMap(([k, m]) => Object.entries(m.stavke || {}).flatMap(([d, l]) => l.map(s => ({ dan: danK(k, +d), s })))).filter(x => !(S.kolicine || []).some(q => q.dan >= x.dan && sifraQ(q) === x.s)).sort((a, b) => a.dan < b.dan ? 1 : a.dan > b.dan ? -1 : 0);

/* Količina i stacionaža napisane u tekstu dnevnika, da se ponude. Samo ako je za tu jedinicu u tekstu tačno jedan broj. */
function izTeksta(t, jm) {
  const J = { 'm³': 'm ?(?:3|³)|kubik\\S*', 'm²': 'm ?(?:2|²)|kvadrat\\S*', m: "m'?|metar\\S*", km: 'km', kg: 'kg|kilogram\\S*', t: 't|tona|tone', kom: 'kom\\S*' }[jm], o = {}; if (!t) return o;
  if (J) { const l = [...t.matchAll(new RegExp(`(?<![\\d.,+/xX×*])(?<![xX×*] )(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)\\s*(?:${J})(?![\\p{L}\\d²³/])`, 'giu'))]; const n = l.length === 1 ? broj(l[0][1]) : null; if (n) o.kol = n; }
  const s = [...t.matchAll(/(?<!\d)\d{1,3}\+\d{3}(?:[.,]\d{1,2})?(?!\d)/g)].map(m => stacB(m[0])); if (s.length === 2 && s[0] !== s[1]) o.mj = { od: s[0], do: s[1] }; else if (s.length === 1) o.mj = { od: s[0] };
  return o;
}

/* ---- Listovi, zbir i ovjera ---- */
const knjiga = () => S.knjiga || {};
/* Svaka stavka s upisom, ili označena u dnevniku, ima svoj list. Dok list nije štampan ni ovjeren, broj mu se može pomjeriti, da nema praznina. */
function urediBrojeve(x = S) {
  const radi = Object.entries(x.mjeseci).flatMap(([k, m]) => Object.entries(m.stavke || {}).flatMap(([d, l]) => l.map(s => [danK(k, +d), s]))), u = new Set([...(x.kolicine || []).map(q => [q.dan, sifraQ(q)]), ...radi].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).map(r => r[1])); const s = x.knjiga || {}, stalan = o => o && (o.st || Object.keys(o.ov || {}).length), nova = {};
  for (const k in s) if (stalan(s[k])) nova[k] = s[k]; let n = Math.max(0, ...Object.values(nova).map(o => o.br));
  for (const k of [...u].filter(k => !nova[k]).sort((a, b) => ((s[a] || {}).br || 1e9) - ((s[b] || {}).br || 1e9))) nova[k] = { ...(s[k] || {}), br: ++n };
  if (Object.keys(nova).length) x.knjiga = nova; else delete x.knjiga;
}
const upisiStavke = k => (S.kolicine || []).filter(x => sifraQ(x) === k).sort((a, b) => a.dan < b.dan ? -1 : a.dan > b.dan ? 1 : 0), zbirQ = l => r2(l.reduce((s, x) => s + x.kol, 0));
/* ranije, u mjesecu i ukupno, izvedeno i ovjereno, na kraju mjeseca k */
function zbirStavke(s, k) {
  const l = upisiStavke(s), ov = Object.entries((knjiga()[s] || {}).ov || {}), r = zbirQ(l.filter(x => x.dan.slice(0, 7) < k)), m = zbirQ(l.filter(x => x.dan.slice(0, 7) === k)), zo = f => r2(ov.filter(([x]) => f(x)).reduce((a, [, o]) => a + o.kol, 0)), oR = zo(x => x < k), oM = ((knjiga()[s] || {}).ov || {})[k];
  return { r, m, u: r2(r + m), oR, oM: oM ? oM.kol : null, oDan: oM ? oM.dan : '', oU: r2(oR + (oM ? oM.kol : 0)) };
}
const stavkaK = s => { const [faza, ...o] = s.split('|'), jm = o.pop(), p = stavkeZbir().get(s); return { faza, opis: o.join('|'), jm, kol: p ? p.kol : null, ug: p ? p.ug : null, broj: p ? p.broj : '' }; };
const listoviKnjige = () => Object.entries(knjiga()).sort((a, b) => a[1].br - b[1].br);
let knjK = '';
const knjM = () => knjK || mk(T.y, T.m), malo = k => `${naziv(k).toLowerCase()}.`, skrati = (t, n = 110) => t.length <= n ? t : `${t.slice(0, Math.round(n * 0.6)).replace(/\s+\S*$/, '')} … ${t.slice(-Math.round(n * 0.35)).replace(/^\S*\s+/, '')}`; // i kraj opisa, jer se slične stavke tu razlikuju
const izborMjeseca = () => { const k = knjM(), sus = n => { const d = new Date(+k.slice(0, 4), k.slice(5) - 1 + n, 1); return mk(d.getFullYear(), d.getMonth()); }; return `<div class="red3"><button data-a="knjMj" data-v="${sus(-1)}" aria-label="Prethodni mjesec">‹</button><b>${naziv(k)}.</b><button data-a="knjMj" data-v="${sus(1)}" aria-label="Sljedeći mjesec"${k < mk(T.y, T.m) ? '' : ' disabled'}>›</button></div>`; };
const prekoOvjere = z => z.oU > z.u ? `<p class="bad">Ovjereno je više nego što je upisano. Provjeri upise ili ovjeru.</p>` : '';
function ostaloOd(s, u) { if (s.kol == null) return 'Nije u predmjeru.'; const o = r2(s.kol - u); return o < 0 ? `<span class="bad">Više od predmjera za ${kolJ(-o, s.jm)}.</span>` : `Ostalo ${kolJ(o, s.jm)} od ${kolJ(s.kol, s.jm)}.`; }

/* Kartica: svi listovi u izabranom mjesecu i ono čemu fale mjere */
function vKnjiga() {
  const cek = cekaKolicinu(), k = knjM(), l = listoviKnjige(), z = new Map(l.map(([s]) => [s, zbirStavke(s, k)])), um = l.filter(([s]) => z.get(s).m || cek.some(c => c.s === s && c.dan.slice(0, 7) === k)), fali = (S.kolicine || []).filter(bezMjera).sort((a, b) => a.dan < b.dan ? 1 : -1), ov = l.filter(([s]) => z.get(s).oM != null || z.get(s).u > z.get(s).oR);
  return `<div class="sec">${objasni('knj', '<h2>Listovi knjige</h2>', 'Svaka stavka ima svoj list. Ono što upišeš u dnevniku dođe samo: označiš stavku i list se otvori, a ovdje dopuniš količine i mjere.', !l.length)}${l.length ? izborMjeseca() : ''}${um.length ? `<button data-a="knjStampa">Knjiga za štampu (A4)</button>` : l.length ? '<p class="m">U ovom mjesecu nema označenih stavki ni količina.</p>' : ''}${ov.length ? '<button data-a="knjOvjera">Upiši šta je nadzor ovjerio</button>' : ''}<button class="pri" data-a="kolicinaE" data-mjere="1">Upiši urađeno</button></div>
    ${cek.length ? `<div class="sec num"><h2>Rađeno, a nema količine (${cek.length})</h2>${cek.slice(0, 20).map(x => `<button class="who li" data-a="stavkaKol" data-dan="${x.dan}" data-s="${esc(x.s)}"><span class="g">${esc(skrati(stavkaK(x.s).opis, 70))}<small>${dmy(x.dan)}</small></span><b>Upiši</b></button>`).join('')}</div>` : ''}
    ${fali.length ? `<div class="sec num"><h2>Fale mjere (${fali.length})</h2>${fali.slice(0, 30).map(x => `<button class="who li" data-a="kolicinaE" data-mjere="1" data-id="${x.id}"><span class="g">${esc(skrati(x.opis, 70))}<small>${dmy(x.dan)}</small></span><b>${kolJ(x.kol, x.jm)}</b></button>`).join('')}${fali.length > 30 ? `<p class="m">I još ${fali.length - 30}.</p>` : ''}</div>` : ''}
    ${l.map(([s, o]) => { const x = stavkaK(s), y = z.get(s); return `<button class="sec kat knl num" data-a="infoIdi" data-v="knj-${o.br}" data-f="knj${o.br}"><small>List ${o.br}${x.faza ? `, ${esc(x.faza)}` : ''}${x.broj ? `, poz. ${esc(x.broj)}` : ''}</small><h2>${esc(skrati(x.opis))}</h2><span>Ovaj mjesec: <b>${kolJ(y.m, x.jm)}</b></span><span>Ukupno: <b>${kolJ(y.u, x.jm)}</b></span>${x.kol ? `<span class="traka"><i style="width:${Math.min(100, y.u / x.kol * 100)}%"></i></span>` : ''}<span class="m">${ostaloOd(x, y.u)}${y.oU ? ` Ovjereno ${kolJ(y.oU, x.jm)}.` : ''}</span>${y.oU > y.u ? '<span class="bad">Ovjereno je više nego što je upisano.</span>' : ''}</button>`; }).join('')}
    ${l.length ? '<button data-a="kolicinePdf">Kratak pregled svih količina (PDF)</button>' : ''}`;
}
/* Jedan list */
function vKnjigaList(br) {
  const e = listoviKnjige().find(([, o]) => o.br === +br); if (!e) return '<div class="sec"><p>Ovaj list više ne postoji.</p></div>';
  const [s, o] = e, x = stavkaK(s), k = knjM(), z = zbirStavke(s, k), l = upisiStavke(s).filter(y => y.dan.slice(0, 7) === k), cek = cekaKolicinu().filter(c => c.s === s && c.dan.slice(0, 7) === k).reverse(), red = (n, v, j) => `<div class="li prog"><span class="g">${n}</span>${j ? `<b>${v}</b>` : v}</div>`;
  return `<div class="sec num"><p class="m">${[x.faza, x.broj && `poz. ${x.broj}`].filter(Boolean).map(esc).join(', ') || 'Nije u predmjeru'}</p><p class="op">${esc(x.opis)}</p>${x.kol != null ? `<dl>${[...(x.ug !== x.kol ? [['U predmjeru', `${kolicina(x.ug)} ${x.jm}`], ['Po projektu', `${kolicina(x.kol)} ${x.jm}`]] : [['Ugovoreno', `${kolicina(x.kol)} ${x.jm}`]])].map(redP).join('')}</dl>` : ''}</div>
    <div class="sec num">${izborMjeseca()}${red('Izvedeno ranije', kolJ(z.r, x.jm))}${red('Izvedeno ovaj mjesec', kolJ(z.m, x.jm))}${red('Ukupno izvedeno', kolJ(z.u, x.jm), 1)}<p class="m">${ostaloOd(x, z.u)}</p>${red(`Ovjereno ovaj mjesec${z.oDan ? `<small>${dmy(z.oDan)}</small>` : ''}`, z.oM == null ? '–' : kolJ(z.oM, x.jm))}${red('Ukupno ovjereno', kolJ(z.oU, x.jm), 1)}${prekoOvjere(z)}</div>
    <div class="sec num"><h2>Mjere, ${malo(k)}</h2>${l.length ? l.map(y => `<button class="who li" data-a="kolicinaE" data-mjere="1" data-id="${y.id}"><span class="g">${dmy(y.dan)}${opisMjesta(y) ? ` ${esc(opisMjesta(y))}` : ''}<small>${racunUpisa(y) ? esc(racunUpisa(y)) : bezMjera(y) ? 'Dodirni da upišeš mjere' : 'Upisano bez računa'}</small></span><b>${kolJ(y.kol, y.jm)}</b>${y.slika ? `<img class="mala" src="racun/${y.slika}.jpg" alt="" loading="lazy">` : ''}</button>`).join('') : cek.length ? '' : '<p class="m">U ovom mjesecu nema upisa.</p>'}${cek.map(c => `<button class="who li" data-a="stavkaKol" data-dan="${c.dan}" data-s="${esc(s)}"><span class="g">${dmy(c.dan)}<small>Rađeno, a količina nije upisana</small></span><b>Upiši</b></button>`).join('')}</div>
    ${l.length && skiceHtml(s, k) ? `<div class="sec num"><h2>Crteži</h2><p class="m">Crtaju se sami iz projekta i iz upisanih mjera, i idu na list za štampu.</p>${skiceHtml(s, k)}</div>` : ''}
    <div class="sec">${z.m || cek.length ? `<button data-a="knjStampa" data-br="${o.br}">List za štampu (A4)</button>` : ''}${z.oM != null || z.u > z.oR ? `<button data-a="knjOvjera" data-br="${o.br}">Upiši ovjeru</button>` : ''}<button class="pri" data-a="kolicinaE" data-mjere="1" data-br="${o.br}">Dodaj mjerenje</button></div>`;
}
/* Ovjera je odvojena od izvedenog: nadzor može priznati i manje */
function formaOvjera(br) {
  const k = knjM(), l = listoviKnjige().filter(([, o]) => !br || o.br === +br).map(([s, o]) => ({ s, o, x: stavkaK(s), z: zbirStavke(s, k) })).filter(q => q.z.oM != null || q.z.u > q.z.oR);
  const prvi = `${k}-01`, zadnji = [danasIso(), ...Object.values(knjiga()).map(o => ((o.ov || {})[k] || {}).dan).filter(Boolean)].sort().pop(), ranije = l.map(q => q.z.oDan).filter(Boolean).sort().pop();
  otvori(`<form novalidate class="ovj"><div><h2>Ovjera za ${malo(k)}</h2><p class="m">Ponuđeno je sve što je izvedeno, a nije ovjereno. Ako je nadzor priznao manje, ispravi. Ako stavka nije ovjerena, obriši broj.</p></div>${l.map((q, i) => `<label class="num"><span>List ${q.o.br}: ${esc(skrati(q.x.opis, 70))}<small>neovjereno ${kolJ(r2(q.z.u - q.z.oR), q.x.jm)}</small></span><input name="q${i}" inputmode="decimal" maxlength="14" autocomplete="off" aria-label="List ${q.o.br}, ovjereno" value="${kolicina(q.z.oM ?? r2(q.z.u - q.z.oR)).replace(/\./g, '')}"></label>`).join('')}
    <label>Ovjereno dana<input type="date" name="dan" value="${ranije || danasIso()}" min="${prvi}" max="${zadnji}"></label><p class="bad" role="alert"></p><button class="pri">Sačuvaj ovjeru</button><button type="button" data-a="zatvori">Zatvori</button></form>`, f => {
    const v = []; for (const [i, q] of l.entries()) { const e = f['q' + i], t = e.value.trim(); if (!t) { v.push(null); continue; } const n = broj(t); if (n == null) { e.focus(); return greska('Količinu upiši kao broj, na primjer 45,5.'); } if (r2(q.z.oR + n) > q.z.u) { e.focus(); return greska(`List ${q.o.br}: ne može se ovjeriti više nego što je izvedeno (${kolicina(r2(q.z.u - q.z.oR))} ${q.x.jm}).`); } v.push(n); }
    const dan = f.dan.value; if (!ISO.test(dan) || dan < prvi || dan > danasIso()) { f.dan.focus(); return greska('Dan ovjere ne može biti prije tog mjeseca ni poslije danas.'); }
    zatvori(); saVracanjem('Ovjera je sačuvana.', () => { l.forEach((q, i) => { const o = S.knjiga[q.s]; if (v[i]) (o.ov = o.ov || {})[k] = { kol: v[i], dan }; else if (o.ov) { delete o.ov[k]; if (!Object.keys(o.ov).length) delete o.ov; } }); });
  });
}

/* ---- Štampa: naslovna sa zbirom i za svaku stavku list s mjerama iz tog mjeseca ---- */
function knjigaZaStampu(k, br) {
  const cek = s => cekaKolicinu().filter(c => c.s === s && c.dan.slice(0, 7) === k).map(c => ({ dan: c.dan, prazno: true }));
  return listoviKnjige().filter(([s, o]) => (!br || o.br === +br) && (zbirStavke(s, k).m || cek(s).length)).map(([s, o]) => {
    const x = stavkaK(s), z = zbirStavke(s, k), q = n => `${kolicina(n)} ${x.jm}`, ost = x.kol == null ? null : r2(x.kol - z.u), slike = upisiStavke(s).filter(y => y.dan.slice(0, 7) === k && y.slika);
    return { br: o.br, s, datum: malo(k), dan: '', poz: x.broj, faza: x.faza, opis: x.opis, jm: x.jm, ugovoreno: x.ug == null ? 'nije u predmjeru' : q(x.ug), projekat: x.kol != null && x.ug !== x.kol ? q(x.kol) : '',
      redovi: [...upisiStavke(s).filter(y => y.dan.slice(0, 7) === k), ...cek(s)].sort((a, b) => a.dan < b.dan ? -1 : a.dan > b.dan ? 1 : 0).map((y, i) => [String(i + 1), dmy(y.dan), ((jeList(y.dan) || {}).br || '') + '', y.prazno ? '' : opisMjesta(y), y.prazno ? '' : racunUpisa(y).replace(/ = .*/, ''), y.prazno ? '' : kolicina(y.kol)]),
      zbir: [['Izvedeno ranije', q(z.r)], ['Izvedeno u ovom mjesecu', q(z.m)], ['Ukupno izvedeno', q(z.u)], [ost == null ? 'Ostalo' : ost < 0 ? 'Više od predmjera' : 'Ostalo', ost == null ? '' : q(Math.abs(ost))]], ovjera: [['Ovjereno ranije', q(z.oR)], ['Ovjereno u ovom mjesecu', z.oM == null ? '' : q(z.oM)], ['Ukupno ovjereno', z.oM == null ? '' : q(z.oU)], ['Dan ovjere', z.oDan ? dmy(z.oDan) : '']],
      pregled: [String(o.br), skrati(x.opis, 90), x.jm, x.ug == null ? '–' : kolicina(x.ug), kolicina(z.r), kolicina(z.m), kolicina(z.u), z.oU ? kolicina(z.oU) : ''], crtezi: crteziStavke(s, k), slike: async () => (await Promise.all(slike.map(async y => ({ s: await ucitajSliku(y.slika), t: [dmy(y.dan), opisMjesta(y)].filter(Boolean).join(' ') })))).filter(y => y.s) };
  });
}
async function stampajKnjigu(br, ipak) {
  const k = knjM(), l = knjigaZaStampu(k, br); if (!l.length) return toast('U ovom mjesecu nema označenih stavki ni količina.');
  const fm = (S.kolicine || []).filter(y => y.dan.slice(0, 7) === k && l.some(x => x.s === sifraQ(y)) && bezMjera(y)).length, fk = cekaKolicinu().filter(c => c.dan.slice(0, 7) === k && l.some(x => x.s === c.s)).length, o = obrazac(), po = faliNaObrascu().filter(n => n !== 'Građevinska dozvola');
  if (!ipak && (fm || fk || po.length)) return otvori(`<div class="f"><div><h2>Prije štampe</h2>${fk ? `<p>Bez količine: <b>${rijec(fk, 'dan', 'dana', 'dana')}</b>. Na listu ostaje prazno da se upiše rukom.</p>` : ''}${fm ? `<p>Bez mjera: <b>${rijec(fm, 'upis', 'upisa', 'upisa')}</b>. Na listu će biti samo količina.</p>` : ''}${po.length ? `<p>Na obrascu fali:</p><ul class="tac">${po.map(n => `<li>${n}</li>`).join('')}</ul><p class="m">Na tim mjestima ostaje crta da se upiše rukom.</p>` : ''}</div>${po.length ? '<button data-a="knjObrazac">Upiši podatke</button>' : ''}<button class="pri" data-a="knjStampa" data-ipak="1" data-br="${br || ''}">Štampaj ovako</button><button data-a="zatvori">Zatvori</button></div>`);
  const ok = await izdajPdf({ naslov: 'Građevinska knjiga', a4: { knjiga: true, mjesec: malo(k), naslovna: !br, polja: OBRAZAC.map(([id, n]) => [n, o[id] || '']), o: Object.fromEntries(OBRAZAC.map(([id]) => [id, o[id] || ''])), listovi: l } }, br ? `Građevinska knjiga list ${br}, ${naziv(k)}` : `Građevinska knjiga ${naziv(k)}`);
  if (ok) izmjena(() => { for (const x of l) if (S.knjiga[x.s] && !S.knjiga[x.s].st) S.knjiga[x.s].st = danasIso(); });
}

/* Učitani podaci: ono što nije ispravno se izbaci */
function urediKnjigu(x) {
  const br = n => Number.isFinite(n) && n > 0;
  for (const q of x.kolicine || []) {
    if (q.mj != null) { if (!jeObjekat(q.mj)) delete q.mj; else { for (const k in q.mj) if (!(['od', 'do'].includes(k) ? Number.isFinite(q.mj[k]) && q.mj[k] >= 0 : 'nabcpg'.includes(k) && br(q.mj[k]))) delete q.mj[k]; if (!Object.keys(q.mj).length) delete q.mj; } }
    if (typeof q.gdje !== 'string') delete q.gdje; if (!(typeof q.slika === 'string' && /^\w+$/.test(q.slika))) delete q.slika;
  }
  if (!jeObjekat(x.knjiga)) delete x.knjiga; else { const brojevi = new Set(); for (const k in x.knjiga) {
    const o = x.knjiga[k]; if (!jeObjekat(o) || !(Number.isInteger(o.br) && o.br > 0) || brojevi.has(o.br) || k.split('|').length < 3) { delete x.knjiga[k]; continue; } brojevi.add(o.br); if (o.st && !praviDan(o.st)) delete o.st;
    if (o.ov) { if (!jeObjekat(o.ov)) delete o.ov; else for (const m in o.ov) if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m) || !jeObjekat(o.ov[m]) || !br(o.ov[m].kol) || !praviDan(o.ov[m].dan)) delete o.ov[m]; }
  } }
  for (const m of Object.values(x.mjeseci)) if ('stavke' in m) { if (!jeObjekat(m.stavke)) delete m.stavke; else for (const d in m.stavke) if (!Array.isArray(m.stavke[d]) || !m.stavke[d].length || !m.stavke[d].every(s => typeof s === 'string' && s.split('|').length > 2)) delete m.stavke[d]; }
  urediBrojeve(x);
}
const KNJIGA_A = {
  stavkeE(b) { izDnevnika(b); formaStavke(b.dataset.k, +b.dataset.d); },
  stavkaKol(b) {
    const { k, d, i, s } = b.dataset, dan = b.dataset.dan || danK(k, +d); izDnevnika(b); const x = stavkaK(s || stavkeDana(k, +d)[i]), [q, n] = rastavi(dan), t = (mj(q).dnevnik || {})[n], p = izTeksta(t, x.jm), jedna = stavkeDana(q, n).filter(y => stavkaK(y).jm === x.jm).length < 2; if (!jedna) delete p.kol;
    formaKolicina({ dan: (jeList(dan) || {}).pot ? danasIso() : dan, opis: x.opis, jm: x.jm, ...(x.faza ? { faza: x.faza } : {}), ...p }, true, p.kol || p.mj ? 'Ponuđeno je ono što piše u dnevniku. Provjeri prije čuvanja.' : '');
  },
  knjMj(b) { knjK = b.dataset.v; render(); }, knjOvjera(b) { formaOvjera(b.dataset.br); }, knjObrazac() { formaObrazac(true); },
  knjStampa(b) { const { br, ipak } = b.dataset; if (dlg.open) zatvori(); return stampajKnjigu(br, ipak); }
};
