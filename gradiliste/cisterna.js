'use strict';
/* ---- Gorivo u cisterni: svaka 3 dana se upiše izmjereno stanje, a između mjerenja se količina procjenjuje. Učitava se prije app.js.
   S.cisterna: [{id, dan:'2027-01-20', min: minut u danu, l, d: koliko je tog dana već bilo nasuto kad je izmjereno}, a dovezeno gorivo {id, dan, min, l, plus:true}].
   S.cisKome: {dir:{ime,tel}, voz:{ime,tel}} direktor i ko dovozi; početna imena su iz build.sh (NABAVKA). S.cisPoruceno: dan kad je označeno da je gorivo poručeno.
   S.cisPlan: {b: zadnji upis, mj: kad treba opet mjeriti, 5000|4000|3000: '2027-01-22T13:40' kad se očekuje da padne na toliko, cuti: do kojeg dana se ne podsjeća}; iz njega Podsjetnik.java zna šta da javi. ---- */
const PRAGOVI = [5000, 4000, 3000], CIS_DANA = 3, LIT = n => `${kolicina(Math.round(n))}\u00a0l`, OKO = n => LIT(Math.round(n / 10) * 10);
const ZOVI = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>';
const cisTacka = () => ({ dan: danasIso(), min: minuta() });
const cisRed = () => (S.cisterna || []).map((x, i) => ({ ...x, i })).sort((a, b) => a.dan < b.dan ? -1 : a.dan > b.dan ? 1 : a.min - b.min || a.i - b.i);
const nasutoDana = dan => r2(((S.mjeseci[dan.slice(0, 7)] || {}).gorivo || []).filter(g => g.dan === +dan.slice(8)).reduce((z, g) => z + g.litara, 0));
/* Da li se tog dana troši gorivo: prošli dan ako je neko bio na poslu ili je nasuto, a za naredne svaki osim nedjelje, neradnog dana i odmora */
function cisRadni(dan) {
  const k = dan.slice(0, 7), d = +dan.slice(8), m = S.mjeseci[k] || {}, ljudi = Object.keys((m.dani || {})[d] || {}).length; if (ljudi || nasutoDana(dan)) return 1; if (dan < danasIso() || (m.neradni || {})[d]) return 0;
  return new Date(dan + 'T12:00').getDay() === 0 || (S.odmor && S.odmor.od <= dan && dan <= S.odmor.do) ? 0 : 1;
}
const udioDana = min => Math.max(0, Math.min(1, (min - 420) / 600)); // radi se od 7 do 17 h
/* Koliko je radnih dana između dva trenutka */
function cisDana(a, b) { let z = 0; for (let d = a.dan; d <= b.dan; d = pomjeri(d, 1)) z += cisRadni(d) * ((d === b.dan ? udioDana(b.min) : 1) - (d === a.dan ? udioDana(a.min) : 0)); return Math.max(0, z); }
/* Litara na radni dan: iz zadnja četiri razmaka između mjerenja, a dok ih nema iz goriva koje je nasuto u zadnje dvije sedmice */
function cisStopa(l) {
  const mjer = l.filter(x => !x.plus).slice(-5); let uk = 0, dana = 0;
  for (let i = 1; i < mjer.length; i++) { const a = mjer[i - 1], b = mjer[i], t = a.l + l.slice(l.indexOf(a), l.indexOf(b)).reduce((z, x) => z + (x.plus ? x.l : 0), 0) - b.l, n = cisDana(a, b); if (t >= 0 && n >= .5) { uk += t; dana += n; } }
  if (dana) return { l: uk / dana, mjereno: true };
  const d = danasIso(); for (let i = 1; i <= 14; i++) { const x = pomjeri(d, -i), n = nasutoDana(x); uk += n; dana += cisRadni(x); } return { l: dana ? uk / dana : 0, mjereno: false };
}
function cisStanje() {
  const l = cisRed(), m = l.filter(x => !x.plus).pop(); if (!m) return null;
  const poslije = l.slice(l.indexOf(m) + 1), sad = cisTacka(), stopa = cisStopa(l); let nasuto = Math.max(0, nasutoDana(m.dan) - (m.d || 0)); for (let d = pomjeri(m.dan, 1); d <= sad.dan; d = pomjeri(d, 1)) nasuto += nasutoDana(d);
  const ima = Math.max(0, m.l + poslije.reduce((z, x) => z + x.l, 0) - Math.max(nasuto, stopa.l * cisDana(m, sad))), prag = PRAGOVI.filter(p => ima <= p).pop() || 0;
  return { m, ima, stopa, prag, b: (poslije[poslije.length - 1] || m).id, mjeri: pomjeri(m.dan, CIS_DANA) <= sad.dan, naDan: n => { const d = pomjeri(sad.dan, n); return { dan: d, l: Math.max(0, ima - stopa.l * cisDana(sad, { dan: d, min: 1020 })) }; } };
}
/* Kad će pasti na p litara: {dan, min}, ili null ako se ne vidi u naredna dva mjeseca */
function cisKad(s, p) {
  if (s.ima <= p) return { dan: '2000-01-01', min: 0 }; if (!(s.stopa.l > 0)) return null; let fali = (s.ima - p) / s.stopa.l; const sad = cisTacka();
  for (let i = 0; i < 60; i++) { const dan = pomjeri(sad.dan, i), od = i ? 0 : udioDana(sad.min), n = cisRadni(dan) * (1 - od); if (n && fali <= n + 1e-9) return { dan, min: Math.min(1020, Math.ceil(420 + (od + fali) * 600)) }; fali -= n; } return null;
}
/* Poziva se pri svakom čuvanju */
function planCisterne() {
  const s = cisStanje(); if (!s) { delete S.cisPlan; delete S.cisPoruceno; return; } const o = { b: s.b, mj: pomjeri(s.m.dan, CIS_DANA) };
  for (const p of PRAGOVI) { const k = cisKad(s, p); if (k) o[p] = `${k.dan}T${p2(Math.floor(k.min / 60))}:${p2(k.min % 60)}`; } if (S.cisPoruceno) o.cuti = pomjeri(S.cisPoruceno, 2); S.cisPlan = o;
}
const cisCuti = () => !!S.cisPoruceno && danasIso() < pomjeri(S.cisPoruceno, 2);
function obavCisterna(nova, min, dat) {
  const s = min >= 480 && cisStanje(); if (!s) return;
  if (s.prag && !cisCuti()) nova(`cis:${s.b}:${s.prag}${s.prag === 3000 ? `:${dat}:${Math.floor(Math.min(min, 960) / 120)}` : ''}`, `Gorivo u cisterni: ${s.prag === 3000 ? 'poruči, ima ga oko' : 'oko'} ${OKO(s.ima)}`, 'Dodirni da javiš direktoru i poručiš gorivo.', self.otvoriCisternu);
  if (s.mjeri) nova(`cismj:${s.m.id}:${dat}`, 'Izmjeri gorivo u cisterni', `Zadnji put je izmjereno ${dmy(s.m.dan)}`, self.otvoriMjerenje);
}
function vCisterna() {
  if (JAVNA || mk() !== mk(T.y, T.m)) return ''; const s = cisStanje(), nas = objasni('cis', '<h2>Gorivo u cisterni</h2>', 'Svaka 3 dana upiši izmjereno stanje. Između mjerenja se količina računa iz dosadašnje potrošnje i iz upisanog sipanja. Obavještenje stiže kad padne na 5.000 i na 4.000 l, a od 3.000 l svaka 2 sata od 8 do 16 h, dok ne označiš da je poručeno ili ne upišeš da je gorivo stiglo.');
  if (!s) return `<div class="sec">${nas}<p class="m">Upiši koliko goriva sada ima, pa aplikacija prati potrošnju i javlja kad treba poručiti.</p><button class="pri" data-a="cisstanje">Upiši stanje cisterne</button></div>`;
  const k = cisKad(s, 3000), l = cisRed().reverse(), kad = d => d === danasIso() ? 'Danas do 17 h' : /\d/.test(kadPada(d)) ? kadPada(d) : `${kadPada(d)}, ${+d.slice(8)}.${+d.slice(5, 7)}.`;
  return `<div class="sec">${nas}<p class="num cisn"><b class="${s.prag === 3000 ? 'bad' : ''}">${OKO(s.ima)}</b><small>izmjereno ${LIT(s.m.l)}, ${dmy(s.m.dan)} u ${satMin(s.m.min)}</small></p>${s.mjeri ? '<p class="bad">Prošla su 3 dana, izmjeri ponovo.</p>' : ''}
    ${s.stopa.l ? `<table class="num"><thead><tr><td></td><th scope="col">Ostaće oko</th></tr></thead><tbody>${[0, 1, 2, 3].map(n => s.naDan(n)).map(x => `<tr><th scope="row">${kad(x.dan)}</th><td class="${x.l <= 3000 ? 'bad' : ''}">${OKO(x.l)}</td></tr>`).join('')}</tbody></table><p class="m num">Troši se oko ${OKO(s.stopa.l)} na radni dan${s.stopa.mjereno ? ', po mjerenjima' : ', po upisanom sipanju'}.${s.ima > 3000 && k ? ` Na 3.000 l pada ${dmy(k.dan)}` : ''}</p>` : '<p class="m">Procjena za naredna 3 dana počinje kad se upiše sipanje ili drugo mjerenje.</p>'}
    ${cisCuti() ? `<p class="num">Poručeno ${dmy(S.cisPoruceno)}</p>` : ''}<button class="${s.prag ? 'pri' : ''}" data-a="cisporuci">Poruči gorivo</button><div class="row"><button${s.mjeri && !s.prag ? ' class="pri"' : ''} data-a="cisstanje">Upiši stanje</button><button data-a="cisstanje" data-v="plus">Stiglo gorivo</button></div>
    ${sklDugme('cisl', `<span class="g">Svi upisi (${l.length})</span>`)}${skl('cisl', l.map(x => `<button class="who li num" data-a="cisupis" data-id="${x.id}" data-f="ci${x.id}"><span class="g">${x.plus ? 'Stiglo' : 'Izmjereno'}<small>${dmy(x.dan)} u ${satMin(x.min)}</small></span><b>${x.plus ? '+' : ''}${LIT(x.l)}</b></button>`).join(''))}</div>`;
}
function formaCisterna(plus, id) {
  const x = id && S.cisterna.find(y => y.id === id), t = x || cisTacka(); if (x) plus = !!x.plus;
  otvori(`<form novalidate class="cisf" data-plus="${plus ? 1 : ''}"><div><h2>${plus ? 'Stiglo gorivo' : 'Stanje cisterne'}</h2><p class="m">${plus ? 'Upiši koliko je dovezeno. Dodaje se na ono što je bilo u cisterni.' : 'Upiši koliko litara je sada u cisterni.'}</p></div><label>Litara<input name="l" inputmode="decimal" autocomplete="off" maxlength="9" value="${x ? kolicina(x.l) : ''}" placeholder="npr. ${plus ? '8.000' : '6.500'}"></label>
    <div class="dvije"><label>Dan<input type="date" name="d" value="${t.dan}" max="${danasIso()}"></label><label>Vrijeme<input type="time" name="v" value="${p2(Math.floor(t.min / 60))}:${p2(t.min % 60)}"></label></div><p class="bad" role="alert"></p><button class="pri">Sačuvaj</button><div class="row">${x ? '<button value="x">Obriši</button>' : ''}<button type="button" data-a="zatvori">Zatvori</button></div></form>`, (f, b) => {
    if (b === 'x') { zatvori(); return saVracanjem('Upis je obrisan.', () => { S.cisterna = S.cisterna.filter(y => y.id !== id); if (!S.cisterna.length) delete S.cisterna; }); }
    const l = brojStanja(f.l.value.trim() === '0' && !plus ? '0' : f.l.value) ?? (/^0+$/.test(f.l.value.trim()) && !plus ? 0 : null), dan = f.d.value, min = uMin(f.v.value), s = cisStanje(), sad = cisTacka();
    if (l == null || l > 200000) { f.l.focus(); return greska('Upiši litre kao broj, na primjer 6500.'); } if (!praviDan(dan) || dan > sad.dan) { f.d.focus(); return greska('Izaberi dan, najkasnije današnji.'); } if (!(min >= 0) || (dan === sad.dan && min > sad.min)) { f.v.focus(); return greska('Izaberi vrijeme koje je prošlo.'); }
    if (!x && !plus && s && dan === sad.dan && l > s.ima + 300 && f.dataset.da !== String(l)) { f.dataset.da = l; return greska(`To je više nego što je ostalo (oko ${OKO(s.ima)}). Ako je dovezeno gorivo, upiši ga preko „Stiglo gorivo“. Ako je broj tačan, dodirni Sačuvaj još jednom.`); }
    const isti = x && x.dan === dan, y = { id: id || noviId(), dan, min, l, ...(plus ? { plus: true } : { d: isti && x.d != null ? x.d : dan === sad.dan ? nasutoDana(dan) : r2(nasutoDana(dan) * udioDana(min)) }) };
    izmjena(() => { S.cisterna = (S.cisterna || []).filter(z => z.id !== y.id).concat(y); if (plus && !x) delete S.cisPoruceno; }); zvuk('da'); zatvori(); const n = cisStanje(); if (n) toast(`U cisterni je oko ${OKO(n.ima)}.`);
  }); if (!x) dlg.querySelector('[name=l]').focus();
}
/* ---- Poručivanje: direktoru da se zna, a onome ko dovozi da doveze ---- */
const cisLjudi = () => { const p = self.NABAVKA || [], tel = ime => { const r = [registrator(), ...platioci()].find(x => x.ime === ime && x.tel); return r ? r.tel : ''; }, k = S.cisKome || {}; return Object.fromEntries([['dir', 0], ['voz', 1]].map(([v, i]) => [v, k[v] || { ime: p[i] || '', tel: p[i] ? tel(p[i]) : '' }])); };
let cisTreba = '';
function cisTekst(ko) {
  const s = cisStanje(), ima = s ? `U cisterni na gradilištu je još oko ${kolicina(Math.round(s.ima / 50) * 50)} litara goriva. ` : '', n = brojStanja(cisTreba), t = n ? ` ${kolicina(n)} litara` : '';
  return ko === 'dir' ? `Zdravo! ${ima}Poručiću${t || ' novo gorivo'}${t ? ' goriva' : ''}.` : `Zdravo! ${ima}${n ? `Treba nam${t} goriva.` : 'Treba nam gorivo.'} Kad možeš dovesti? Hvala!`;
}
function formaCisPoruci() {
  const s = cisStanje(), o = cisLjudi(), y = dlg.open && dlg.querySelector('.cisp') ? dlg.scrollTop : 0;
  const dio = (k, naslov) => `<div class="sec"><h3>${naslov}</h3><p><b>${esc(o[k].ime) || 'Nije upisano ko'}</b>${o[k].tel ? `<br><span class="num">${esc(o[k].tel)}</span>` : ''}</p><p class="note" data-tekst="${k}">${esc(cisTekst(k))}</p>${N && N.viberTo ? `<button class="vb" data-a="cisjavi" data-v="${k}">${VB}Pošalji na Viber</button>` : ''}${N && N.dial ? `<button data-a="ciszovi" data-v="${k}"><span class="zvk">${ZOVI}</span>Pozovi</button>` : ''}</div>`;
  otvori(`<div class="f cisp"><div><h2>Poruči gorivo</h2>${s ? `<p class="num">U cisterni je oko <b>${OKO(s.ima)}</b>.</p>` : ''}</div><label>Koliko da dovezu (litara), nije obavezno<input id="cistreba" inputmode="decimal" autocomplete="off" maxlength="9" value="${esc(cisTreba)}" placeholder="npr. 8.000"></label>${dio('dir', 'Direktor')}${dio('voz', 'Dovozi gorivo')}<button data-a="ciskome">Promijeni ime ili broj</button>
    ${cisCuti() ? `<p class="num">Označeno je da je poručeno ${dmy(S.cisPoruceno)}</p><button data-a="cisporuceno">Ipak nije poručeno</button>` : '<button class="pri" data-a="cisporuceno">Poručeno je, ne podsjećaj me</button><p class="m">Ako gorivo ne stigne za 2 dana, podsjetnici se vraćaju.</p>'}<button class="dno" data-a="zatvori">Zatvori</button></div>`); dlg.scrollTop = y;
  $('#cistreba').oninput = e => { cisTreba = e.target.value.trim(); dlg.querySelectorAll('[data-tekst]').forEach(x => { x.textContent = cisTekst(x.dataset.tekst); }); };
}
function formaCisKome(poruka) {
  const o = cisLjudi();
  otvori(`<form class="plt" novalidate><h2>Kome javljam za gorivo</h2>${['dir', 'voz'].map((k, i) => `<fieldset class="nk"><legend>${i ? 'Dovozi gorivo' : 'Direktor'}</legend>${poljaKontakta(i, o[k].ime, o[k].tel)}</fieldset>`).join('')}<p class="bad" role="alert"></p><div class="row"><button type="button" data-a="cisporuci">Nazad</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const n = [0, 1].map(i => ({ ime: cistoIme(f['ime' + i].value), tel: f['tel' + i].value.trim() })); for (const i of [0, 1]) if (n[i].tel && !TEL.test(n[i].tel)) { f['tel' + i].focus(); return greska('Upiši broj telefona, na primjer 065 123 456.'); }
    izmjena(() => { S.cisKome = { dir: n[0], voz: n[1] }; }); formaCisPoruci();
  }); if (poruka) greska(poruka);
}
/* Broj se prvi put sam nađe u imeniku */
function saBrojem(k, radi) {
  const o = cisLjudi()[k]; if (o.tel) return radi(o.tel); if (!o.ime || !N.contacts) return formaCisKome('Upiši ime i broj telefona.');
  trazimBroj = svi => { const l = svi ? izImenika(o.ime, svi.map(x => ({ ...x, r: rijeci(x.ime) }))).filter(x => x.tacno) : []; if (l.length !== 1) return formaCisKome(`Broj za ${o.ime} nije sigurno nađen. Upiši ga ili ga izaberi iz imenika.`); izmjena(() => { S.cisKome = { ...cisLjudi(), [k]: { ime: o.ime, tel: l[0].broj } }; }); if (dlg.open && dlg.querySelector('.cisp')) formaCisPoruci(); radi(l[0].broj); };
  drugaApp().contacts();
}
self.otvoriCisternu = () => cimMoze(() => { izObavjestenja('gorivo'); if (cisStanje()) formaCisPoruci(); }, '.cisp');
self.otvoriMjerenje = () => cimMoze(() => { izObavjestenja('gorivo'); formaCisterna(); }, '.cisf');
function urediCisternu(x) {
  const o = jeObjekat, kon = k => o(k) && typeof k.ime === 'string' && typeof k.tel === 'string' && (!k.tel || TEL.test(k.tel));
  if ('cisterna' in x) { x.cisterna = (Array.isArray(x.cisterna) ? x.cisterna : []).filter(c => o(c) && /^\w+$/.test(c.id) && praviDan(c.dan) && Number.isInteger(c.min) && c.min >= 0 && c.min < 1440 && Number.isFinite(c.l) && c.l >= 0 && (c.d == null || Number.isFinite(c.d))); if (!x.cisterna.length) delete x.cisterna; }
  if (x.cisKome && !(o(x.cisKome) && ['dir', 'voz'].every(k => kon(x.cisKome[k])))) delete x.cisKome; if (x.cisPoruceno && !praviDan(x.cisPoruceno)) delete x.cisPoruceno; if (x.cisPlan && !o(x.cisPlan)) delete x.cisPlan;
}
const CISTERNA_A = {
  cisstanje(b) { formaCisterna(b.dataset.v === 'plus'); }, cisupis(b) { formaCisterna(false, b.dataset.id); }, cisporuci() { formaCisPoruci(); }, ciskome() { formaCisKome(); },
  cisjavi(b) { const k = b.dataset.v; saBrojem(k, tel => drugaApp().viberTo(medju(tel), cisTekst(k))); }, ciszovi(b) { saBrojem(b.dataset.v, tel => drugaApp().dial(cifre(tel))); },
  cisporuceno() { izmjena(() => { if (cisCuti()) delete S.cisPoruceno; else S.cisPoruceno = danasIso(); }); if (cisCuti()) { zatvori(); toast('Poručeno. Kad stigne, upiši preko „Stiglo gorivo“.'); } else formaCisPoruci(); }
};
