'use strict';
/* Gorivo: čovjek koji sipa upisuje ko je koliko nasuo. Upisi sami odlaze u karticu Gorivo u Gradilištu, preko besplatne baze (Veza.java), a dok telefoni
   nisu povezani šalju se kao fajl preko Vibera.
   Podaci: { v, uredjaj, veza: { url, tajna } iz pozivnice, spisak: { vrijeme, radnici: [{id, ime}], vozila: [{id, ime, auto: true za auta}], ostali: [{id, ime}] } ili null, dodato: [{id, ime, v}] imena kojih nema na spisku,
     upisi: [{ id, dan: '2026-12-28', ko, v, ime, litara (0: upisani su samo sati), stanje: radni sati mašine ili kilometri auta, ako su upisani, poslano, t: vrijeme slanja koje još nije potvrđeno, kad: isto to vrijeme kad ga baza potvrdi, islo: bio je u nekom slanju, stari: ime telefona koji ga je poslao, kad to nije ovaj, obrisano }],
     ceka: [id] poslano na Viber, a još nije potvrđeno, poslano: kad je zadnji put sve poslano, stiglo: vrijeme zadnjeg slanja koje je baza primila, vrijeme: oznaka zadnjeg slanja, uvijek raste, telefon: na kojem su telefonu ovi podaci }
   ko je id radnika ili vozila iz Gradilišta, v: 1 = vozilo, 2 = ostali. Ime stoji i uz upis, pa ostaje i kad novi spisak tu osobu više nema. */
const N = window.Native || null, KEY = 'gorivo', $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
const MJ = ['januar', 'februar', 'mart', 'april', 'maj', 'juni', 'juli', 'august', 'septembar', 'oktobar', 'novembar', 'decembar'];
const DAN = ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota'];
const VB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.4 0C9.473.028 5.333.344 3.02 2.467 1.302 4.187.696 6.7.633 9.817.57 12.933.488 18.776 6.12 20.36h.003l-.004 2.416s-.037.977.61 1.177c.777.242 1.234-.5 1.98-1.302.407-.44.972-1.084 1.397-1.58 3.85.326 6.812-.416 7.15-.525.776-.252 5.176-.816 5.892-6.657.74-6.02-.36-9.83-2.34-11.546-.596-.55-3.006-2.3-8.375-2.323 0 0-.395-.025-1.037-.017zm.058 1.693c.545-.004.88.017.88.017 4.542.02 6.717 1.388 7.222 1.846 1.675 1.435 2.53 4.868 1.906 9.897v.002c-.604 4.878-4.174 5.184-4.832 5.395-.28.09-2.882.737-6.153.524 0 0-2.436 2.94-3.197 3.704-.12.12-.26.167-.352.144-.13-.033-.166-.188-.165-.414l.02-4.018c-4.762-1.32-4.485-6.292-4.43-8.895.054-2.604.543-4.738 1.996-6.173 1.96-1.773 5.474-2.018 7.11-2.03zm.38 2.602c-.167 0-.303.135-.304.302 0 .167.133.303.3.305 1.624.01 2.946.537 4.028 1.592 1.073 1.046 1.62 2.468 1.633 4.334.002.167.14.3.307.3.166-.002.3-.138.3-.304-.014-1.984-.618-3.596-1.816-4.764-1.19-1.16-2.692-1.753-4.447-1.765zm-3.96.695c-.19-.032-.4.005-.616.117l-.01.002c-.43.247-.816.562-1.146.932-.002.004-.006.004-.008.008-.267.323-.42.638-.46.948-.008.046-.01.093-.007.14 0 .136.022.27.065.4l.013.01c.135.48.473 1.276 1.205 2.604.42.768.903 1.5 1.446 2.186.27.344.56.673.87.984l.132.132c.31.308.64.6.984.87.686.543 1.418 1.027 2.186 1.447 1.328.733 2.126 1.07 2.604 1.206l.01.014c.13.042.265.064.402.063.046.002.092 0 .138-.008.31-.036.627-.19.948-.46.004 0 .003-.002.008-.005.37-.33.683-.72.93-1.148l.003-.01c.225-.432.15-.842-.18-1.12-.004 0-.698-.58-1.037-.83-.36-.255-.73-.492-1.113-.71-.51-.285-1.032-.106-1.248.174l-.447.564c-.23.283-.657.246-.657.246-3.12-.796-3.955-3.955-3.955-3.955s-.037-.426.248-.656l.563-.448c.277-.215.456-.737.17-1.248-.217-.383-.454-.756-.71-1.115-.25-.34-.826-1.033-.83-1.035-.137-.165-.31-.265-.502-.297zm4.49.88c-.158.002-.29.124-.3.282-.01.167.115.312.282.324 1.16.085 2.017.466 2.645 1.15.63.688.93 1.524.906 2.57-.002.168.13.306.3.31.166.003.305-.13.31-.297.025-1.175-.334-2.193-1.067-2.994-.74-.81-1.777-1.253-3.05-1.346h-.024zm.463 1.63c-.16.002-.29.127-.3.287-.008.167.12.31.288.32.523.028.875.175 1.113.422.24.245.388.62.416 1.164.01.167.15.295.318.287.167-.008.295-.15.287-.317-.03-.644-.215-1.178-.58-1.557-.367-.378-.893-.574-1.52-.607h-.018z"/></svg>';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), p2 = n => String(n).padStart(2, '0');
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100, fmt = n => String(r2(n)).replace('.', ',');
/* 45,5 i 45.5 su ispravni */
const broj = s => { s = String(s).replace(/\s/g, '').replace(',', '.'); return /^\d+(\.\d{1,2})?$/.test(s) ? r2(+s) : null; };
const rijec = (n, jedan, dva, pet) => { const a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? jedan : a > 1 && a < 5 && (b < 12 || b > 14) ? dva : pet); };
const upisa = n => rijec(n, 'upis', 'upisa', 'upisa');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, izIso = s => new Date(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8)), dmy = s => `${+s.slice(8)}.${+s.slice(5, 7)}.${s.slice(0, 4)}.`;
const noviId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const CIR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'd', е: 'e', ж: 'z', з: 'z', и: 'i', ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'c', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'c', џ: 'dz', ш: 's' };
/* Za traženje: bez kvačica, ćirilice i velikih slova */
const prosto = t => [...String(t).toLowerCase()].map(c => CIR[c] || c).join('').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/dj/g, 'd');

/* ---- Podaci ---- */
const ID = /^\w{1,40}$/, ISO = /^\d{4}-\d\d-\d\d$/;
const imena = l => Array.isArray(l) && l.every(x => x && ID.test(x.id) && typeof x.ime === 'string' && x.ime.trim());
const prazno = () => ({ v: 1, uredjaj: 'g' + noviId(), veza: null, spisak: null, dodato: [], upisi: [], ceka: [], poslano: 0, stiglo: 0, vrijeme: 0 });
/* Pozivnica: adresa baze i tajna. Druge adrese osim Googleove baze se ne primaju. */
const BAZA = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)?\.(firebaseio\.com|firebasedatabase\.app)$/, vezaOk = v => !!v && BAZA.test(v.url) && /^[0-9a-f]{32}$/.test(v.tajna);
const valid = d => !!d && d.v === 1 && ID.test(d.uredjaj) && (!d.spisak || (imena(d.spisak.radnici) && imena(d.spisak.vozila) && (!d.spisak.ostali || imena(d.spisak.ostali)))) && imena(d.dodato) && Array.isArray(d.ceka) && Number.isFinite(d.vrijeme)
  && Array.isArray(d.upisi) && d.upisi.every(u => u && ID.test(u.id) && ISO.test(u.dan) && ID.test(u.ko) && typeof u.ime === 'string' && Number.isFinite(u.litara) && (u.stanje == null || Number.isFinite(u.stanje)));
let S = prazno(), losi = false;
try { const t = N ? N.load() : localStorage.getItem(KEY); if (t) { const d = JSON.parse(t); if (valid(d)) { S = Object.assign(prazno(), d); if (!vezaOk(S.veza)) S.veza = null; } else losi = true; } } catch (e) { losi = true; }
/* Promijenjen upis se šalje ponovo, i kad je promijenjen dok se čeka potvrda da je poslan */
const mijenjano = u => { u.poslano = false; delete u.t; delete u.stari; S.ceka = S.ceka.filter(x => x !== u.id); };
{ const d = new Date(), g = iso(new Date(d.getFullYear() - 1, d.getMonth(), 1)); S.upisi = S.upisi.filter(u => !u.poslano || u.dan >= g); } // starije od godinu dana je davno upisano u Gradilište
/* Podaci preneseni na novi telefon: on dobija svoje ime, da dva telefona jedan drugom ne prepisuju slanja. Ono što je već poslano ne šalje ponovo, jer ga je
   onaj prvi poslije možda ispravio. */
function novoIme() { for (const u of S.upisi) if (u.poslano && !u.stari) u.stari = S.uredjaj; S.uredjaj = 'g' + noviId(); }
{ const t = N && N.telefon && N.telefon(); if (t && t !== S.telefon) { if (S.telefon) novoIme(); S.telefon = t; } }
const nove = () => S.upisi.filter(u => !u.poslano), povezan = () => !!(S.veza && N && N.vezaSalji);
/* Uz podatke ide koliko upisa još nije poslano, po tome Android podsjeća; negativan broj: poslano na Viber, a nije potvrđeno */
let nijeSacuvano = false;
function save() {
  if (losi) return false;
  let ok; const t = JSON.stringify(S), n = nove(), k = n.length;
  try { if (N) ok = N.save(t, k && n.every(u => S.ceka.includes(u.id)) ? -k : k); else { localStorage.setItem(KEY, t); ok = true; } } catch (e) { ok = false; }
  nijeSacuvano = !ok; if (!ok) toast('Nije sačuvano. Provjeri ima li mjesta na telefonu.');
  return ok;
}
/* Svaka izmjena se odmah i pošalje, ako su telefoni povezani */
function izmjena(f, txt, nazad) {
  $('#toast').hidden = true; f(); const ok = save(); if (ok && txt) toast(txt, nazad); posaljiVezom(); render(); return ok;
}

/* ---- Ekran ---- */
let danas = iso(new Date()), dan = danas, trazi = '', sve = false, tt, nacrtano, dodir = Date.now();
document.addEventListener('pointerdown', () => { dodir = Date.now(); }, true);
/* Drugi dodir na isto mjesto odmah poslije prvog ne važi, jer bi pritisnuo ono što se tek pojavilo ispod prsta (npr. „Ispravi“, pa „Obriši upis“).
   Strelice za dan i polja primaju svaki dodir. e.detail je 0 kad je pritisnuta tipka, a ne ekran. */
let zt = -1e4, zx = 0, zy = 0;
document.addEventListener('click', e => {
  if (!e.detail) return;
  const drugi = e.timeStamp - zt < 600 && Math.hypot(e.clientX - zx, e.clientY - zy) < 48 && !e.target.closest('[data-a=pomak],label,input');
  zt = e.timeStamp; zx = e.clientX; zy = e.clientY;
  if (drugi) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
/* Upis s datumom koji još nije došao (sat na telefonu je bio pogrešan) vidi se uz današnje, da se može ispraviti */
const zaDan = d => S.upisi.filter(u => (u.dan === d || (d === danas && u.dan > d)) && !u.obrisano), zbir = l => r2(l.reduce((s, u) => s + u.litara, 0));
/* Koliko je nasuto i šta piše na satu mašine ili auta */
const jed = ko => ((S.spisak && S.spisak.vozila || []).find(x => x.id === ko) || {}).auto ? 'km' : 'h', hiljade = n => fmt(n).replace(/\B(?=(\d{3})+(?!\d))(?<!,\d*)/g, '.'), stanjeT = u => `${hiljade(u.stanje)} ${jed(u.ko)}`, sta = u => [u.litara ? `${fmt(u.litara)} l` : '', u.stanje == null ? '' : stanjeT(u)].filter(Boolean).join(', ');
const poImenu = (a, b) => a.ime.localeCompare(b.ime, 'hr');
const lista = v => [...(S.spisak && S.spisak[['radnici', 'vozila', 'ostali'][v]] || []), ...S.dodato.filter(x => (x.v || 0) === v)].sort(poImenu);
const kad = t => { const d = new Date(t); return `${iso(d) === danas ? 'danas' : dmy(iso(d))} u ${d.getHours()}:${p2(d.getMinutes())}`; };
const imaNaSpisku = s => `${rijec(s.radnici.length, 'radnik', 'radnika', 'radnika')}, ${rijec(s.vozila.length, 'vozilo', 'vozila', 'vozila')}${s.ostali && s.ostali.length ? `, ostali: ${s.ostali.length}` : ''}`;
function toast(txt, nazad) {
  const el = $('#toast'); clearTimeout(tt); el.hidden = false; el.innerHTML = `<span>${esc(txt)}</span>${nazad ? '<button>Vrati</button>' : ''}`;
  if (nazad) el.querySelector('button').onclick = () => { mir(); izmjena(nazad); };
  tt = setTimeout(() => { el.hidden = true; }, 6000);
}
/* Drugi dodir zaredom ne smije pogoditi ono što se upravo pojavilo ispod prsta */
let mt; const mir = (ms = 350) => { document.body.classList.add('mir'); clearTimeout(mt); mt = setTimeout(() => document.body.classList.remove('mir'), ms); };
const ikona = d => `<svg class="ik" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const KAMION = ikona('<path d="M2 6h12v11H2zM14 10h4l4 4v3h-8"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/>'), KAP = ikona('<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/>');
const GRUPE = [['Radnici', 'Radnici'], ['Vozila i mašine', 'Vozila'], ['Ostali', 'Ostali']];
let vrsta = -1; // koja se grupa gleda, -1 = sve
/* Red s imenom: znak, ime i koliko je tog dana već nasuto */
function red(x, v, danasnji, znak = true) {
  const n = zbir(danasnji.filter(u => u.ko === x.id)), slova = x.ime.split(/\s+/).map(y => (y.match(/[\p{L}\p{N}]/u) || [''])[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  return `<button class="who num" data-a="sipaj" data-v="${v}" data-id="${esc(x.id)}">${znak ? v ? `<span class="av">${v === 1 ? KAMION : KAP}</span>` : `<span class="av" aria-hidden="true" data-s="${esc(slova)}"></span>` : ''}<span class="g">${esc(x.ime)}</span>${n ? `<b>${fmt(n)} l</b>` : ''}</button>`;
}
/* Kome je u zadnjih mjesec dana najčešće sipano, da se u dugom spisku ne traži */
function cesti() {
  const od = iso(new Date(izIso(danas).getTime() - 30 * 864e5)), n = new Map(); for (const u of S.upisi) if (!u.obrisano && u.dan >= od) n.set(u.ko, (n.get(u.ko) || 0) + 1);
  const svi = [0, 1, 2].flatMap(v => lista(v).map(x => [x, v])); if (svi.length < 9) return [];
  return svi.filter(([x]) => n.get(x.id) > 1).sort(([a], [b]) => n.get(b.id) - n.get(a.id) || poImenu(a, b)).slice(0, 4);
}
function vCesto() {
  const l = trazi.trim() || vrsta >= 0 ? [] : cesti(), d = zaDan(dan);
  return l.length > 1 ? `<div class="sec"><h2>Najčešće</h2><div>${l.map(([x, v]) => red(x, v, d, false)).join('')}</div></div>` : '';
}
function vIzbor() {
  const ima = [0, 1, 2].filter(v => lista(v).length); if (ima.length < 2) return '';
  return `<div class="izb" role="group" aria-label="Koga prikazati">${[-1, ...ima].map(v => `<button data-a="grupa" data-v="${v}" aria-pressed="${v === vrsta}">${v < 0 ? 'Svi' : GRUPE[v][1]}</button>`).join('')}</div>`;
}
/* Sve ispod polja za traženje */
const crtajSpisak = () => { if (vrsta >= 0 && !lista(vrsta).length) vrsta = -1; $('#izb').innerHTML = vIzbor(); $('#cesto').innerHTML = vCesto(); $('#lista').innerHTML = vSpisak(); };
function vNasuto() {
  const l = zaDan(dan), ceka = l.some(u => !u.poslano);
  return `<div class="sec"><button class="who num" data-a="sve" aria-expanded="${sve && !!l.length}"${l.length ? '' : ' disabled'}><span class="g">Nasuto ${dan === danas ? 'danas' : dmy(dan).slice(0, -5)}<small>${l.length ? upisa(l.length) : 'još ništa'}</small></span>${l.length ? `${ikona(ceka ? '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' : '<path d="M4 13l5 5L20 6"/>').replace('class="ik"', `class="ik st${ceka ? ' ceka' : ''}"`)}<b>${fmt(zbir(l))} l</b><i>${sve ? 'Sakrij' : 'Pogledaj'}</i>` : ''}</button>${sve && l.length ? `<div>${l.map(u =>
    `<div class="li"><button class="who num" data-a="uredi" data-id="${u.id}"><span class="g">${esc(u.ime)}${u.dan > danas ? `<small>datum ${dmy(u.dan)}, dodirni i ispravi</small>` : ''}${u.poslano ? '' : '<small>nije poslano</small>'}${u.litara && u.stanje != null ? `<small>${stanjeT(u)}</small>` : ''}</span><b>${u.litara ? `${fmt(u.litara)} l` : stanjeT(u)}</b></button></div>`).join('')}</div>` : ''}</div>`;
}
function vSpisak() {
  const w = prosto(trazi).split(/\s+/).filter(Boolean), danasnji = zaDan(dan), blok = v => {
    if (vrsta >= 0 && v !== vrsta) return '';
    const l = lista(v).filter(x => w.every(y => prosto(x.ime).includes(y))); if (!l.length) return '';
    return `<div class="sec"><h2>${GRUPE[v][0]}<small class="num">${l.length}</small></h2><div>${l.map(x => `<div class="li">${red(x, v, danasnji)}</div>`).join('')}</div></div>`;
  };
  return blok(0) + blok(1) + blok(2) || `<div class="sec"><p>Na spisku nema „${esc(trazi.trim())}“.</p></div>`;
}
/* Kako se telefon povezuje i odakle je spisak imena */
function vPovezano() {
  const zal = N && N.zalijepi ? 1 : 0, od = S.spisak ? `Spisak od ${dmy(iso(new Date(S.spisak.vrijeme)))}: ${imaNaSpisku(S.spisak)}.` : '';
  if (povezan()) return `<div class="sec"><details><summary><span class="dobro">Povezano s Gradilištem ✓</span></summary><div class="f"><p class="m num">Telefon je povezan s aplikacijom Градилиште. ${od ? `${od} Novi stiže sam.` : 'Spisak imena stiže sam, čim bude interneta.'}</p><button data-a="zalijepi">Zalijepi novu pozivnicu</button></div></details></div>`;
  return `<div class="sec">${zal ? `<h2>Poveži se s Gradilištem</h2><p>Pozivnicu ti na Viber šalje onaj ko vodi gradilište. Dugo dodirni tu poruku, izaberi „Kopiraj“, pa se vrati ovdje. Spisak imena onda stiže sam, a tvoji upisi se sami šalju.</p><button class="${S.spisak ? '' : 'pri'}" data-a="zalijepi">Zalijepi pozivnicu</button>` : ''}
    <p class="m num">${od || 'Ako si na Viberu dobio spisak imena kao fajl, dodirni ga i izaberi Гориво, ili ga učitaj ovdje.'}</p><button data-a="ucitaj">${S.spisak ? 'Učitaj novi spisak' : 'Učitaj spisak iz fajla'}</button></div>`;
}
function vDolje() {
  if (nijeSacuvano) return '<p class="bad">Nije sačuvano, jer na telefonu nema mjesta. Ne zatvaraj aplikaciju, nego oslobodi mjesto i vrati se ovdje.</p>';
  const n = nove().length, ima = S.spisak || S.dodato.length, viber = `<button class="vb" data-a="posalji">${VB}Pošalji na Viber (${n})</button>`;
  const uputa = ima ? '<p class="m">Dodirni ime i upiši koliko si litara nasuo. Za mašinu možeš upisati i radne sate.</p>' : '';
  if (povezan()) return !n ? S.upisi.length ? '<p class="dobro">Sve je poslano ✓</p>' : uputa
    : salje ? '<p class="m">Šaljem…</p>' : kodVeze ? `${viber}<p class="m num">Slanje preko interneta ne radi (greška ${kodVeze}). Upisi su sačuvani. Javi to onome ko vodi gradilište.</p>` : `<p class="m num">Nema interneta. Nije poslano: ${upisa(n)}. Čim ga bude, poslaće se samo.</p>`;
  return n ? `${viber}<p class="m">Nije poslano: ${upisa(n)}</p>`
    : S.poslano ? `<button data-a="posalji">${VB.replace('<svg', '<svg style="width:1.3em;height:1.3em;fill:#7360f2;vertical-align:-.28em;margin-right:.45em"')}Pošalji ponovo</button><p class="m num">Sve je poslano ${kad(S.poslano)}</p>` : uputa;
}
function render() {
  nacrtano = danas; document.documentElement.style.setProperty('--sl', parseFloat(getComputedStyle(document.body).fontSize) / 17 || 1); // koliko telefon uvećava slova; 17px je veličina iz index.html
  const d = izIso(dan), stari = dan !== danas;
  $('#top').className = stari ? 'stari' : '';
  $('#top').innerHTML = `<div class="w"><button data-a="pomak" data-v="-1" aria-label="Prethodni dan">‹</button><div class="t"><h1>${d.getDate()}. ${MJ[d.getMonth()]} ${d.getFullYear()}.</h1><span>${stari ? '' : 'danas, '}${DAN[d.getDay()]}</span></div><button data-a="pomak" data-v="1" aria-label="Sljedeći dan"${stari ? '' : ' disabled'}>›</button></div>`;
  if (losi) {
    app.innerHTML = '<div class="note"><p><b>Sačuvani podaci se ne mogu pročitati.</b> Ono što je već poslano nije izgubljeno. Počni ispočetka, pa ponovo zalijepi pozivnicu s Vibera ili učitaj spisak imena.</p><button class="pri" data-a="ispocetka">Počni ispočetka</button></div>'; $('#dolje').innerHTML = ''; return;
  }
  /* Polje za traženje se ne crta ponovo, da se tastatura ne zatvori kad nešto stigne dok se kuca */
  if (S.spisak || S.dodato.length) {
    if (!$('#trazi')) app.innerHTML = '<div id="nasuto"></div><label>Kome sipaš?<input id="trazi" type="search" autocomplete="off" placeholder="Traži ime ili vozilo"></label><div id="izb"></div><div id="cesto"></div><div id="lista"></div><button data-a="dodaj">Dodaj ime kojeg nema na spisku</button><div id="ostalo"></div>';
    if ($('#trazi').value !== trazi) $('#trazi').value = trazi;
    $('#nasuto').innerHTML = `${stari ? `<div class="note"><p>Upisuješ za ${DAN[d.getDay()].replace(/a$/, 'u')}, ${dmy(dan)}</p><button data-a="nadanas">Vrati na danas</button></div>` : ''}${vNasuto()}`; crtajSpisak();
    $('#ostalo').innerHTML = vPovezano() + autor();
  } else app.innerHTML = `${vPovezano()}<div class="sec"><p class="m">Možeš početi i bez spiska.</p><button data-a="dodaj">Upiši ime sam</button></div>${autor()}`;
  $('#dolje').innerHTML = vDolje();
}
const autor = () => self.AUTOR ? `<p class="autor">${esc(self.AUTOR)}</p>` : '';

/* ---- Prozori ---- */
function otvori(html, submit) {
  dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); mir(); dlg.scrollTop = 0;
  const f = dlg.querySelector('form'); if (f) f.onsubmit = e => { e.preventDefault(); submit(f); };
}
let spisakCeka = null, prekid = false; // novi spisak i poruka da je veza prekinuta, stigli dok je neki prozor bio otvoren
const zatvori = () => { if (!dlg.open) return; dlg.close(); mir(); if (prekid) setTimeout(javiPrekid); if (spisakCeka) { const d = spisakCeka; spisakCeka = null; primiSpisak(d); } else if (nacrtano !== danas) render(); };
const greska = t => { const e = dlg.querySelector('.bad'); e.textContent = t; if (t) e.scrollIntoView({ block: 'nearest' }); };
const obavijest = (naslov, t) => otvori(`<div class="f"><h2>${naslov}</h2><p>${t}</p><button class="pri" data-a="zatvori">U redu</button></div>`);
const POLJE = v => `<label>Litara<input class="veliko num" name="l" inputmode="decimal" autocomplete="off" maxlength="8" value="${v}" placeholder="0"></label>`, BAD = '<p class="bad" role="alert"></p>';
/* Zadnje što je za vozilo upisano na ovom telefonu, a za upis koji se ispravlja samo ono iz ranijih dana */
const zadnje = (ko, dan, bez) => S.upisi.filter(u => u.ko === ko && !u.obrisano && u.stanje != null && (bez ? u.id !== bez && u.dan < dan : u.dan <= dan)).sort((a, b) => a.dan < b.dan ? -1 : a.dan > b.dan ? 1 : a.stanje - b.stanje).pop();
function poljeStanja(ko, dan, v, bez) {
  const z = zadnje(ko, dan, bez);
  return `<label>${jed(ko) === 'km' ? 'Kilometri na satu auta' : 'Radni sati mašine'}<input class="num" name="s" inputmode="decimal" autocomplete="off" maxlength="12" value="${v}" placeholder="ako ih znaš"></label>${z ? `<p class="m num">Zadnje: ${stanjeT(z)}, ${dmy(z.dan)}</p>` : ''}`;
}
/* undefined: nije upisano, null: greška */
function sati(f, ko, dan, bez) {
  if (!f.s || !f.s.value.trim()) return undefined;
  const n = broj(f.s.value.replace(/\.(?=\d{3}(\D|$))/g, '')), z = zadnje(ko, dan, bez); if (n == null || n >= 1e7) { f.s.focus(); greska(`Upiši ${jed(ko) === 'km' ? 'kilometre' : 'sate'} kao broj, na primjer 4250.`); return null; }
  if (z && n < z.stanje && f.dataset.da !== String(n)) { f.dataset.da = n; greska(`Zadnji put je bilo ${stanjeT(z)}, a ovo je manje. Ako je ipak tačno, dodirni dugme još jednom.`); return null; }
  return n;
}
function litre(f) {
  const l = broj(f.l.value); if (!l) { f.l.focus(); greska('Upiši litre kao broj, na primjer 45,5.'); return null; }
  if (l > 2000) { f.l.focus(); greska('Provjeri broj litara, ovo je previše.'); return null; }
  return l;
}
const kratko = d => d === danas ? '' : `, ${dmy(d).slice(0, -6)}`;
/* Litre na jedan dodir: prvo koliko je ta osoba ili vozilo zadnji put sipalo, pa okrugle količine */
function brzo(ko) {
  const l = [...new Set([...S.upisi.filter(u => u.ko === ko && !u.obrisano && u.litara).reverse().map(u => u.litara), 20, 30, 50, 100])].slice(0, 4);
  return `<div class="brzo num" role="group" aria-label="Brzi izbor litara">${l.map(n => `<button type="button" data-a="litre" data-l="${n}">${fmt(n)}</button>`).join('')}</div>`;
}
function formaSipaj(x, v) {
  const d0 = dan, bilo = zaDan(d0).filter(u => u.ko === x.id); // dan kad je prozor otvoren važi i ako u međuvremenu prođe ponoć
  otvori(`<form novalidate><div><h2>${esc(x.ime)}</h2><p class="m num${d0 === danas ? '' : ' zut'}">${d0 === danas ? 'Danas' : `Upisuješ za ${dmy(d0)}`}${bilo.length ? `, već upisano: ${bilo.map(sta).join(' + ')}` : ''}</p></div>${POLJE('')}${brzo(x.id)}${v === 1 ? poljeStanja(x.id, d0, '') : ''}${BAD}
    <button class="pri">Upiši</button>${bilo.map(u => `<button type="button" data-a="uredi" data-id="${u.id}">Ispravi ${sta(u)}</button>`).join('')}${S.dodato.includes(x) && !S.upisi.some(u => u.ko === x.id && !u.obrisano) ? `<button type="button" data-a="obrisiime" data-id="${x.id}">Obriši ime sa spiska</button>` : ''}<button type="button" data-a="zatvori">Zatvori</button></form>`, f => {
    const n = sati(f, x.id, d0); if (n === null) return; const l = n != null && !f.l.value.trim() ? 0 : litre(f); if (l == null) return; zatvori();
    const sad = [0, 1, 2].flatMap(w => lista(w).map(y => [y, w])), z = sad.find(([y]) => y.id === x.id) || sad.find(([y]) => prosto(y.ime) === prosto(x.ime)); if (z) [x, v] = z; // ime je možda upravo stiglo na spisak
    trazi = ''; vrsta = -1; const id = noviId(); izmjena(() => S.upisi.push({ id, dan: d0, ko: x.id, v, ime: x.ime, litara: l, ...(n == null ? {} : { stanje: n }), poslano: false }), `Upisano: ${x.ime}, ${sta({ ko: x.id, litara: l, stanje: n })}${kratko(d0)}.`, () => ukloni(id)); scrollTo(0, 0);
  });
  dlg.querySelector('[name=l]').focus();
}
/* Upis koji je već nekud otišao ostaje označen kao obrisan, da se obriše i u Gradilištu */
function ukloni(id) {
  const u = S.upisi.find(x => x.id === id); if (!u) return;
  if (u.islo) { u.obrisano = true; mijenjano(u); } else S.upisi = S.upisi.filter(x => x !== u);
}
function formaUredi(u) {
  const dani = [...Array(8)].map((_, i) => { const d = izIso(danas); d.setDate(d.getDate() - i); return iso(d); }); if (!dani.includes(u.dan)) dani.push(u.dan);
  otvori(`<form novalidate><h2>${esc(u.ime)}</h2>${u.litara ? POLJE(fmt(u.litara)) : ''}${u.v === 1 ? poljeStanja(u.ko, u.dan, u.stanje == null ? '' : fmt(u.stanje), u.id) : ''}<label>Dan<select name="d">${dani.map(d => `<option value="${d}"${d === u.dan ? ' selected' : ''}>${d === danas ? 'danas' : DAN[izIso(d).getDay()]}, ${dmy(d)}</option>`).join('')}</select></label>${BAD}
    <button class="pri">Sačuvaj</button><button type="button" data-a="obrisi" data-id="${u.id}">Obriši upis</button><button type="button" data-a="zatvori">Zatvori</button></form>`, f => {
    const d = f.d.value, n = sati(f, u.ko, d, u.id), bio = { litara: u.litara, dan: u.dan, stanje: u.stanje }; if (n === null) return; const l = u.litara ? litre(f) : 0; if (l == null) return;
    if (!l && n == null) { f.s.focus(); return greska('Upiši broj ili obriši upis.'); } zatvori(); if (l === u.litara && d === u.dan && n === u.stanje) return;
    const stavi = x => { const y = S.upisi.find(z => z.id === u.id); if (y) { Object.assign(y, x); mijenjano(y); } };
    izmjena(() => stavi({ litara: l, dan: d, stanje: n }), `Ispravljeno: ${u.ime}, ${sta({ ko: u.ko, litara: l, stanje: n })}${d === bio.dan ? '' : `, ${dmy(d).slice(0, -6)}`}.`, () => stavi(bio));
  });
}
function formaDodaj() {
  otvori(`<form novalidate><h2>Novo ime</h2><label>Ime i prezime ili vozilo<input name="i" maxlength="60" autocomplete="off" autocapitalize="words" value="${esc(trazi.trim())}"></label>
    <fieldset class="tip"><legend>To je</legend><label><input type="radio" name="v" value="0" checked>Radnik</label><label><input type="radio" name="v" value="1">Vozilo ili mašina</label><label><input type="radio" name="v" value="2">Ostali</label></fieldset><p class="bad" role="alert"></p>
    <button class="pri">Dodaj</button><button type="button" data-a="zatvori">Zatvori</button></form>`, f => {
    const ime = f.i.value.trim().replace(/\s+/g, ' '), v = +f.v.value; if (!/[\p{L}\p{N}]/u.test(ime)) { f.i.focus(); return greska('Upiši ime slovima.'); }
    let x = [...lista(0), ...lista(1), ...lista(2)].find(y => prosto(y.ime) === prosto(ime)); trazi = '';
    if (!x) { x = { id: 'x' + noviId(), ime, v }; izmjena(() => S.dodato.push(x)); } else render();
    formaSipaj(x, [1, 2].find(w => lista(w).some(y => y.id === x.id)) || 0);
  });
}

/* ---- Spisak imena iz Gradilišta, iz baze ili iz fajla ---- */
self.stiglo = t => {
  if (losi) return toast('Prvo dodirni „Počni ispočetka“, pa ponovo spisak u Viberu.');
  let d = null; try { d = JSON.parse(t); } catch (e) { /* javlja se ispod */ }
  if (d && d.gradiliste === 'gorivo') return obavijest('Ovo je fajl s gorivom', 'Njega otvara aplikacija Градилиште, a ovdje treba spisak imena.');
  if (!ispravanSpisak(d)) return obavijest('Ovo nije spisak imena', 'Zamoli da ti ponovo pošalju spisak iz aplikacije Градилиште, kartica Gorivo.');
  if (dlg.open && dlg.querySelector('form')) { spisakCeka = d; return; }
  zatvori(); primiSpisak(d);
};
const potpisSpiska = d => JSON.stringify([d.radnici, d.vozila, d.ostali || []]);
const ispravanSpisak = d => !!d && d.gradiliste === 'spisak' && imena(d.radnici) && imena(d.vozila);
function primiSpisak(d) {
  const ost = x => Array.isArray(d.ostali) && d.ostali.includes(x.id); // ostali stižu uz vozila, a ovdje su posebno
  const cist = l => l.map(x => ({ id: x.id, ime: x.ime.trim().slice(0, 80), ...(x.auto === true ? { auto: true } : {}) })), s = { vrijeme: Number.isFinite(d.vrijeme) ? d.vrijeme : Date.now(), radnici: cist(d.radnici), vozila: cist(d.vozila.filter(x => !ost(x))), ostali: cist(d.vozila.filter(ost)) };
  izmjena(() => {
    S.spisak = s;
    /* Ime koje je bilo dopisano rukom, a sada je na spisku, preuzima id sa spiska. Upis je i dalje isti, pa se ne šalje ponovo. */
    for (const [l, v] of [[s.radnici, 0], [s.vozila, 1], [s.ostali, 2]]) for (const x of l) for (const y of S.dodato.filter(z => prosto(z.ime) === prosto(x.ime))) {
      for (const u of S.upisi) if (u.ko === y.id) { u.ko = x.id; u.v = v; u.ime = x.ime; }
      S.dodato = S.dodato.filter(z => z !== y);
    }
    S.izvor = potpisSpiska(d);
  }, `Spisak imena: ${imaNaSpisku(s)}.`);
}

/* ---- Slanje. Uvijek ide sve od dana „od“ (prvi dan prošlog mjeseca, ili raniji ako je nešto starije poslano tek u zadnjih mjesec dana), pa se ništa ne izgubi ni ako jedno slanje ne stigne;
   Gradilište iste upise prepozna po id-u, a po vremenu zna šta je novije. Zato vrijeme raste i kad se sat na telefonu vrati nazad. Uz upis koji je već stigao ide i vrijeme tog slanja (kad). ---- */
function fajl() {
  const d = izIso(danas), l = S.upisi.filter(u => !u.stari), od = [iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)), ...l.filter(u => !u.poslano || Date.now() - u.kad < 31 * 864e5).map(u => u.dan)].sort()[0];
  return { gradiliste: 'gorivo', v: 1, uredjaj: S.uredjaj, vrijeme: Math.max(Date.now(), S.vrijeme + 1), od, stanja: l.filter(u => u.dan >= od && u.v === 1 && u.stanje != null && !u.obrisano).map(u => ({ id: u.id, dan: u.dan, ko: u.ko, ime: u.ime, stanje: u.stanje })), upisi: l.filter(u => u.dan >= od && u.litara).map(u => ({ id: u.id, dan: u.dan, ...(u.obrisano ? { obrisano: true } : { ko: u.ko, v: u.v || 0, ime: u.ime, litara: u.litara }), ...(u.poslano && u.kad ? { kad: u.kad } : {}) })) };
}
function potvrda() {
  if (!S.ceka.length || dlg.open || losi) return;
  otvori(`<div class="f"><h2>Jesi li poslao fajl na Viberu?</h2><p>Ako nisi, upisi ostaju ovdje i možeš ih poslati kasnije.</p><button class="pri" data-a="jesam">Da, poslano je</button><button data-a="nisam">Nije poslano</button></div>`);
}

/* ---- Veza: upisi sami idu u bazu iz koje ih čita Gradilište, a odatle stiže spisak imena. Kad nema interneta, Android ih pošalje čim ga opet bude (Slanje.java). ---- */
let kodVeze = 0, salje = false; // kodVeze: odgovor baze na zadnje neuspjelo slanje, 0 = nema interneta
function posaljiVezom(ponovo) {
  if (losi || !povezan() || !(ponovo || nove().some(u => !u.t))) return;
  const f = fajl(); S.vrijeme = f.vrijeme; for (const u of nove()) { u.t = f.vrijeme; u.islo = true; }
  if (!save()) return; salje = true; N.vezaSalji(S.uredjaj, String(f.vrijeme), JSON.stringify(f));
}
const osvjeziDolje = () => { if (!losi) { $('#dolje').innerHTML = vDolje(); if ($('#nasuto') && sve) $('#nasuto .sec').outerHTML = vNasuto(); } };
/* Baza je primila sve do vremena t */
function primljeno(t) {
  if (!(t > S.stiglo)) return;
  S.stiglo = S.poslano = t; for (const u of S.upisi) if (u.t && u.t <= t) { u.poslano = true; u.kad = u.t; delete u.t; }
  save();
}
self.vezaPoslano = (kod, t) => {
  if (losi || !S.veza) return; if (kod === 200) primljeno(+t); else kodVeze = kod;
  if (kod === 200) kodVeze = 0;
  if (kod !== 200 || !nove().length) salje = false;
  osvjeziDolje();
};
/* Spisak imena iz baze i v = vrijeme zadnjeg slanja s ovog telefona koje je u njoj. Starije od potvrđenog: baza je ispražnjena, pa se šalje ponovo.
   Novije od svega što je ovdje poslano: ovdje je vraćena starija kopija podataka, pa i tada treba novo ime. tajna: veza za koju je odgovor; ako je u međuvremenu zalijepljena nova pozivnica, ne važi. */
self.vezaSpisak = (kod, t, v, tajna) => {
  if (losi || !S.veza || tajna !== S.veza.tajna || kod !== 200) return;
  let d = null; try { d = t ? JSON.parse(t) : null; } catch (e) { /* nije spisak */ }
  if (d && d.gradiliste === 'kraj') {
    /* U poruci piše šta je Gradilište zadnje primilo s kojeg telefona. Ono što je poslano poslije toga nije stiglo nikome, pa opet čeka. */
    for (const u of S.upisi) { delete u.t; if (u.kad > ((d.zadnji || {})[u.stari || S.uredjaj] || 0)) { u.poslano = false; delete u.stari; } }
    S.veza = null; N.vezaPostavi('', ''); save(); render(); prekid = true; javiPrekid(); return;
  }
  if (+v > S.vrijeme) novoIme(); else if (+v >= S.stiglo) v = null;
  if (v != null) { S.stiglo = 0; posaljiVezom(true); }
  if (ispravanSpisak(d) && !(S.spisak && potpisSpiska(d) === S.izvor) && !(dlg.open && dlg.querySelector('form')) && $('#toast').hidden) { primiSpisak(d); mir(); } // inače pri sljedećoj provjeri
};
function javiPrekid() {
  if (!prekid || (dlg.open && dlg.querySelector('form'))) return;
  prekid = false; obavijest('Veza je prekinuta', 'Prekinuo ju je onaj ko vodi gradilište. Tvoji upisi su ostali ovdje. Zatraži novu pozivnicu ili gorivo šalji preko Vibera.');
}
function veza() {
  if (losi || !povezan()) return;
  N.vezaPostavi(S.veza.url, S.veza.tajna); primljeno(+N.vezaPrimljeno()); if (nove().length) posaljiVezom(true); osvjeziDolje(); N.vezaSpisak(S.uredjaj);
}
/* Tekst kopiran iz poruke na Viberu. Iza GORIVO= su adresa baze i tajna, svaki znak kao dvije heksadecimalne cifre, da ih Viber ne bi pretvorio u link ili ukošen tekst. */
self.zalijepljeno = t => {
  if (losi) return; const m = String(t).match(/GORIVO=((?:[0-9a-f]{2}){60,300})/i), [url, tajna] = m ? m[1].replace(/../g, x => String.fromCharCode(parseInt(x, 16))).split('|') : [], v = { url, tajna };
  if (!vezaOk(v)) return obavijest('Ovo nije pozivnica', 'U Viberu dugo dodirni poruku s pozivnicom, izaberi „Kopiraj“, vrati se ovdje i ponovo dodirni „Zalijepi pozivnicu“.');
  const ista = S.veza && S.veza.url === v.url && S.veza.tajna === v.tajna;
  if (!ista) { S.veza = v; S.stiglo = 0; delete S.izvor; kodVeze = 0; N.vezaPostavi(v.url, v.tajna); posaljiVezom(true); }
  render(); N.vezaSpisak(S.uredjaj); obavijest(ista ? 'Telefon je već povezan' : 'Telefon je povezan', 'Od sada samo upisuj litre. U Gradilište stižu same, čim telefon ima internet.');
};

/* ---- Radnje ---- */
const A = {
  zatvori,
  pomak(b) { const d = izIso(dan); d.setDate(d.getDate() + +b.dataset.v); if (iso(d) <= danas) { dan = iso(d); sve = false; render(); scrollTo(0, 0); } },
  grupa(b) { vrsta = +b.dataset.v; if (trazi) { trazi = ''; $('#trazi').value = ''; } crtajSpisak(); },
  litre(b) { const f = b.form; f.l.value = fmt(+b.dataset.l); greska(''); },
  nadanas() { dan = danas; sve = false; render(); scrollTo(0, 0); },
  sve() { sve = !sve; $('#nasuto .sec').outerHTML = vNasuto(); },
  sipaj(b) { const x = lista(+b.dataset.v).find(y => y.id === b.dataset.id); if (x) formaSipaj(x, +b.dataset.v); },
  uredi(b) { const u = S.upisi.find(x => x.id === b.dataset.id); if (u) formaUredi(u); },
  obrisi(b) { const u = S.upisi.find(x => x.id === b.dataset.id); zatvori(); izmjena(() => ukloni(u.id), `Obrisano: ${u.ime}, ${sta(u)}.`, () => { const y = S.upisi.find(x => x.id === u.id); if (y) { delete y.obrisano; mijenjano(y); } else S.upisi.push(u); }); },
  obrisiime(b) { const x = S.dodato.find(y => y.id === b.dataset.id); zatvori(); izmjena(() => { S.dodato = S.dodato.filter(y => y !== x); }, `Obrisano sa spiska: ${x.ime}.`, () => S.dodato.push(x)); },
  ispocetka() { otvori('<div class="f"><h2>Početi ispočetka?</h2><p>Upisi koji nisu poslani se brišu.</p><div class="row"><button data-a="zatvori">Odustani</button><button class="pri" data-a="obrisisve">Počni</button></div></div>'); },
  obrisisve() { zatvori(); losi = false; izmjena(() => { S = prazno(); }); },
  dodaj: formaDodaj,
  ucitaj() { if (N && N.pick) N.pick(); },
  zalijepi() { N.zalijepi(); },
  posalji() {
    mir(1500); const f = fajl(), d = izIso(danas); izmjena(() => { S.vrijeme = f.vrijeme; S.ceka = S.upisi.map(u => u.id); for (const u of S.upisi) u.islo = true; });
    if (N && N.posalji) N.posalji(`Gorivo-${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}.json`, JSON.stringify(f));
  },
  jesam() { zatvori(); const c = new Set(S.ceka); izmjena(() => { for (const u of S.upisi) if (c.has(u.id)) { if (!u.poslano) delete u.kad; u.poslano = true; delete u.t; } S.ceka = []; S.poslano = Date.now(); }, 'Poslano. Hvala!'); },
  nisam() { zatvori(); izmjena(() => { S.ceka = []; }); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b); });
document.addEventListener('input', e => { if (e.target.id === 'trazi') { trazi = e.target.value; if (trazi.trim()) vrsta = -1; crtajSpisak(); } });
dlg.addEventListener('click', e => { const r = dlg.getBoundingClientRect(); if (e.target === dlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) zatvori(); });
/* Novi dan ili povratak u aplikaciju. Drugi dan ostaje dok se na njemu radi, a poslije deset minuta mirovanja ili u ponoć opet je današnji. */
function noviDan() {
  const d = iso(new Date()), nov = d !== danas; if (nov && (dan === danas || dan > d)) dan = d; danas = d;
  if (!dlg.open && (nov || (dan !== danas && Math.abs(Date.now() - dodir) > 600000))) { dan = danas; sve = false; render(); }
}
self.osvjezi = () => { noviDan(); if (nijeSacuvano && save()) osvjeziDolje(); veza(); potvrda(); };
self.nijePoslano = () => { zatvori(); izmjena(() => { S.ceka = []; }); toast('Fajl nije poslan. Provjeri da li je Viber na ovom telefonu.'); };
self.nazad = () => { if (dlg.open) { zatvori(); return true; } if (trazi || vrsta >= 0) { trazi = ''; vrsta = -1; render(); return true; } if (dan !== danas) { A.nadanas(); return true; } return false; };
document.addEventListener('visibilitychange', () => { if (!document.hidden) self.osvjezi(); });
self.addEventListener('online', veza);
/* Kad se otvori tastatura, polje za traženje ide pod zaglavlje, da se ispod njega vide nađena imena */
let visina = innerHeight;
self.addEventListener('resize', () => { if (innerHeight < visina && document.activeElement.id === 'trazi') $('#trazi').closest('label').scrollIntoView(); visina = innerHeight; });
setInterval(() => { if (!document.hidden) noviDan(); }, 60000);
setInterval(() => { if (!document.hidden) veza(); }, 300000);
render(); veza();
/* Poruka na dnu stoji iznad donjeg reda, koliko god on bio visok */
new ResizeObserver(() => document.documentElement.style.setProperty('--traka', `${$('footer').offsetHeight}px`)).observe($('footer'));
