'use strict';
/* Podaci: radnici = baza; mjeseci['2026-12'] = {spisak:{id:satnica|null}, dani:{'27':{id:sati|null}}, banka:{id:iznos, u novi mjesec se prepiše iz prethodnog}, fiksno:{id:plata},
     troskovi:[{id, dan, opis, iznos, slika}], zaduzenja:[{id, dan, opis, iznos}],
     obroci (doručak):{'27':{ljudi, uk, posni, restoran (samo ako ga ima), javljeno}}, vecere:{isto kao obroci}, poruka:{id radnika ili 'svi':true, kome je otvoren Viber s porukom za sate}, potvrda:{id radnika: sati, koliko ih je bilo kad je radnik potvrdio; ako se sati promijene, potvrda ne važi}, zakljucano:true (sati zaključani otiskom), otkljucano:'2027-01-08' (dan za koji je otključan mjesec koji se inače zaključa sam),
     placeno:'2027-01-21' (kad su plate za taj mjesec isplaćene), bonus:{id radnika: iznos, dodaje se na isplatu}, najbolji:{id radnika:true, kome je otvoren Viber ili WhatsApp s čestitkom}, dnevnik:{'27':tekst}, dnevnikGotov:{'27':true} (za taj dan je dodirnuto Gotovo, pa se tekst mijenja tek na Izmijeni), gorivo:[{id, dan, radnik, litara, vozilo}] (kad je sipano u vozilo ili mašinu, vozilo je njihov id, a radnik ''; za ostale je umjesto toga ostali: id iz spiska ostali [{id, ime, arhiva}]: ljudi i firme koji nisu radnici, a sipaju)}; slika je ime fajla racuni/<slika>.jpg na telefonu
   Radnik na fiksnoj plati ima fiksno i bankaF u bazi; u mjesecu mu je plata u fiksno, a sati ne utiču na zaradu.
   Blagajna = sva zaduženja - svi troškovi do kraja mjeseca; nema veze sa satima i zaradama.
   pranja: [0, 1, 3] u mjesecu = štiklirane kućice, svaka je jedno pranje vozila; pranje: [{od:'2026-12', iznos}] = cijena jednog, važi od tog mjeseca, a prva i za ranije.
   tamno: true = tamna tema. vidjeno: {ključ obavještenja: kad je prvi put pogledano na zvoncetu (ms), 0 = obrisano}.
   sipac (gorivo s drugog telefona, aplikacija u folderu gorivo/): {veza: {url, tajna, radi: true kad je otuda već nešto stiglo} dok su telefoni povezani, baza: zadnja adresa baze,
     spisak: dan kad mu je zadnji put poslan fajl sa imenima, ids: [ko je bio u njemu], ko: {ime kojeg nema na spisku: 'r:id' ili 'v:id'}, ne: {id njegovog upisa kojeg ovdje nema, jer je obrisan ili odbijen: potpis},
     zadnji: {id telefona: {dan od kojeg je u slanju sve: vrijeme tog slanja}}, ceka: {id telefona: [njegovi upisi koji čekaju odgovor korisnika ili svoj datum, uz t = vrijeme slanja]}};
   njegov upis u gorivo ima tel (id telefona), s (potpis kakav je stigao, npr. '2026-12-27|45.5', ili 'x' = on ga je obrisao, a ovdje je ostavljen) i svoj: true ako je ovdje prvo upisan rukom.
   redovni: [{od:'2026-12', iznos}] = stalni iznos koji se u kartici Keš dodaje na plate, važi od tog mjeseca dok se ne upiše novi iznos.
   vozila: {id, naziv, vrsta:'masina'|'auto', reg (registruje se), tablica, istek:'2027-03-15'}; radnik ima vozilo (id) i mjesto (tekst), nezavisno jedno od drugog.
   mjesta i gradovi: spisak radnih mjesta i mjesta odakle su radnici (tekstovi); uređuju se u kartici Podešavanja (zupčanik). Radnik ima i odakle (tekst), preporuka (tekst, ako je prešao iz spiska ko traži posao) i spava:true ako noći na gradilištu, i tel (broj telefona).
   Radnik ima i htz: {odijelo, cipele (veličine, tekstovi), zaduzio: true ili false, datum: '2026-12-28' kad je zadužio ili ''} = HTZ oprema; nema ga dok se ne upiše.
   traze: {id, ime, tel, mjesto, odakle, preporuka} = ljudi koji traže posao; osim imena sve može nedostajati. Kad se neko primi, prelazi u radnici.
   kvarovi: {id, vozilo, dan:'2026-12-27', opis, popravljeno:'' ili datum, javljeno: kad je zadnji put poslan na Viber, ako jeste}; otvoren kvar se vidi i u narednim mjesecima.
   mjesta:{'27':{id:kod}} u mjesecu = gdje je radnik bio tog dana; kod je 'v:<id vozila>', 't:<tekst>' ili ''. Upisuje se kad se označi na poslu.
   trPonisteno: iznos u mjesecu = toliko troškova iz ranijih mjeseci je poništeno, pa se više ne računa u keš.
   obrokF:{'27':{id:true}} u mjesecu = ko je na fiksnoj plati taj dan jede; oni nisu u šihterici, nego se samo dodaju na obroke.
   korekcija:{id:±sati} u mjesecu = razlika koja se dodaje na zbir sati po danima.
   neradni:{'27':{prije:{id:sati}, kisa}} u mjesecu = neradni dan (upisan u dnevnik): niko nije na poslu dok se ne označi dežurni; prije = šta je bilo upisano, da se može poništiti.
   kisa:{'27':true} u mjesecu = kišni dan, prisutnima se upisuje po 1 sat.
   zadaci (TO DO): {id, tekst, dan:'2026-12-27' kad je upisan, uradjeno:'' ili datum, kad: vrijeme završetka u ms}; nezavršen se sam prenosi u naredne dane, završen se briše poslije 24 h.
   avansi: {id, radnik, iznos, broj, rata, uzet:'2026-12', od:'2026-12', izmjene:{'2027-01':iznos}}; otplata se uvijek računa iz mjeseci.
   gradilista: [{od:'2026-12', naziv, x, y (tačka na karti u hiljaditim dijelovima stepena; nema ih ako mjesto nije na karti), l100 (litara na 100 km), duz (dužina gradilišta u km, dodaje se na svaki dolazak i svaki odlazak; bez nje je DUZ), km:{mjesto: s karte, ili null ako ga nema}, ruc:{mjesto: upisano rukom}}]
     = lokacija gradilišta, važi od tog mjeseca; prva važi i za ranije. naKarti: {mjesto:{x, y, opis, sam (izabrao korisnik)}} = koje je to mjesto na karti.
   gorivoJavljeno i gorivoPitanje: {id radnika: litara} u mjesecu = za koliko litara je stiglo obavještenje i otvoren Viber s pitanjem.
   Radnik koji je u dani[d] bio je na poslu; null znači da mu sati još nisu upisani. */
const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg'), KEY = 'radni-sati';
const MJ = ['Januar', 'Februar', 'Mart', 'April', 'Maj', 'Juni', 'Juli', 'August', 'Septembar', 'Oktobar', 'Novembar', 'Decembar'];
const DAN = ['nedjelja', 'ponedjeljak', 'utorak', 'srijeda', 'četvrtak', 'petak', 'subota'];
const SATI = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/* Uz marku mašine ili vozila ide njen znak (znakovi.js). znakV je za naziv vozila: tu se marka prepoznaje i po modelu (Golf, Actros),
   a znak() za običan tekst, gdje bi se riječi kao „master“ i „partner“ lako pogrešno shvatile. Ako je ime već na znaku, riječ se
   ne ponavlja, ali ostaje za čitač ekrana. U padajućim menijima, PDF-u i Excelu je samo tekst. */
/* Slova s kvačicama važe i bez njih (Micubiši = Micubisi) */
const GOLO = { č: 'c', ć: 'c', š: 's', ž: 'z', đ: 'd', ë: 'e', é: 'e', ö: 'o', ü: 'u' };
const obje = w => w.replace(/\[.*?]|[čćšžđëéöü]/gi, c => c[1] ? c : `[${c}${GOLO[c.toLowerCase()]}]`);
const SLOVA = 'a-zčćšžđëéöü';
/* Svaka marka je jedna grupa u istom izrazu, pa se po broju grupe odmah zna koja je. Zato u znakovi.js nema drugih grupa. */
const izraz = (l, tekst, kraj) => ({ l, re: new RegExp(`(?<![${SLOVA}\\d])(?:${l.map(m => `(${obje(tekst(m))})`).join('|')})${kraj}`, 'gi') });
const MARKA = MARKE.map(([id, naziv, rijeci, modeli, uTekstu, z, ime]) => ({ id, naziv, rijeci, modeli, uTekstu, z, ime }));
/* U nazivu vozila broj smije biti i spojen (CAT320, Golf7), a u običnom tekstu ne */
const SPOJENO = `(?![${SLOVA}]|(?<=\\d)\\d)`, IME_V = izraz(MARKA, m => m.rijeci, SPOJENO), MODEL = izraz(MARKA.filter(m => m.modeli), m => m.modeli, SPOJENO);
const IME_T = izraz(MARKA.filter(m => m.uTekstu), m => m.uTekstu === 1 ? m.rijeci : m.uTekstu, `(?![${SLOVA}\\d])`);
/* Ćirilica se čita kao latinica bez kvačica (Голф = Golf); mjesto[i] je položaj u izvornom tekstu, jer su љ, њ i џ po dva slova */
const CIR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'd', е: 'e', ж: 'z', з: 'z', и: 'i', ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm', н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'c', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'c', џ: 'dz', ш: 's' };
function nadjiMarke(s, { re, l }) {
  if (self.JAVNA) return [];
  const mjesto = []; let t = ''; s = String(s);
  for (let i = 0; i < s.length; i++) for (const c of CIR[s[i].toLowerCase()] || s[i]) { t += c; mjesto.push(i); }
  mjesto.push(s.length);
  return [...t.matchAll(re)].map(n => ({ m: l[n.findIndex((x, i) => i && x != null) - 1], od: mjesto[n.index], kraj: mjesto[n.index + n[0].length] }));
}
/* rijec stoji uz znak; ako je prazna, crta se samo znak */
function crtajZnak(m, rijec) {
  const z = m.z.crtez ? m.z : { sir: m.z, pise: m.ime, crtez: `<img src="marke/${m.id}.webp" alt="">` }, uz = rijec && !z.pise;
  return `<span class="zk${m.z.crtez ? '' : ' na'}" style="${m.z.crtez ? `background:${z.poz};` : ''}width:${z.sir}em">${z.crtez}${uz ? '' : `<span>${esc(rijec || m.naziv)}</span>`}</span>${uz ? ` ${esc(rijec)}` : ''}`;
}
function znak(s, gdje = IME_T) {
  let o = '', i = 0; s = String(s);
  for (const { m, od, kraj } of nadjiMarke(s, gdje)) { o += esc(s.slice(i, od)) + crtajZnak(m, s.slice(od, kraj)); i = kraj; }
  return o + esc(s.slice(i));
}
/* Marka u nazivu vozila: prvo po imenu, a ako ga nema, po modelu */
const markaV = s => { const p = nadjiMarke(s, IME_V)[0] || nadjiMarke(s, MODEL)[0]; return p ? p.m : null; };
/* Znak po modelu ide ispred naziva, osim kad je prepoznata baš riječ s njega (Jeep, što je kod nas i svaki terenac) */
function znakV(s) {
  s = String(s);
  const p = !nadjiMarke(s, IME_V).length && nadjiMarke(s, MODEL)[0]; if (!p) return znak(s, IME_V);
  const rijec = s.slice(p.od, p.kraj);
  return rijec.toLowerCase() === p.m.naziv.toLowerCase() ? esc(s.slice(0, p.od)) + crtajZnak(p.m, rijec) + esc(s.slice(p.kraj)) : `${crtajZnak(p.m)} ${esc(s)}`;
}
const p2 = n => String(n).padStart(2, '0');
/* toPrecision briše grešku računara: 10,5 h × 12,35 = 129,675, a u memoriji je 129,67499… i dalo bi 129,67 umjesto 129,68 kao u Excelu */
const r2 = n => (Math.sign(n) * Math.round(+(Math.abs(n) * 100).toPrecision(14)) || 0) / 100;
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

/* Kad se karta dopuni, broj se poveća, pa se kilometri izračunaju ponovo; oni upisani rukom ostaju */
const KARTA_V = 4;
/* Izdanje za Play Store (android/play.sh): bez znakova proizvođača, imenika, veze s drugim telefonom i ličnih podešavanja */
const JAVNA = !!self.JAVNA;
const prazno = () => ({ v: 2, tamno: true, antracit: true, karta: KARTA_V, radnici: [], mjeseci: {}, avansi: [], redovni: [], vozila: [], ostali: (self.OSTALI || ['Ostalo']).map((ime, i) => ({ id: `ost${i + 1}`, ime })), kvarovi: [], zadaci: [], mjesta: [], gradovi: [], traze: [], gradilista: [], naKarti: {}, pranje: [], vidjeno: {}, valuta: 'KM', potpis: JAVNA ? '' : 'Kneževič', pozdrav: 'Dobar dan!', slika: '' });
const ISO = /^\d{4}-\d\d-\d\d$/, ID = /^[a-z0-9]\w{0,39}$/i;
const svoje = (o, k) => Object.prototype.hasOwnProperty.call(o, k), jeObjekat = o => !!o && typeof o === 'object' && !Array.isArray(o);
/* Adresa baze i tajna kojom je zaključano sve u njoj; druge adrese osim Googleove baze se ne primaju */
const BAZA = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)?\.(firebaseio\.com|firebasedatabase\.app)$/, vezaOk = v => !!v && BAZA.test(v.url) && /^[0-9a-f]{32}$/.test(v.tajna);
/* Jedan upis iz aplikacije Гориво */
const praviDan = t => { const d = ISO.test(t) && new Date(t); return !!d && !isNaN(d) && d.toISOString().slice(0, 10) === t; };
const ispravanUpis = u => !!u && typeof u.id === 'string' && ID.test(u.id) && praviDan(u.dan)
  && (u.obrisano === true || (typeof u.ko === 'string' && typeof u.ime === 'string' && !!u.ime.trim() && u.ime.length <= 100 && Number.isFinite(u.litara) && r2(u.litara) > 0 && u.litara <= 5000));
const praznoS = () => ({ spisak: '', ids: [], ko: {}, ne: {}, zadnji: {}, ceka: {} });
/* Što nije ispravno kreće ispočetka: upisi koji su čekali ponovo stižu sa sljedećim slanjem */
function urediSipca(p) {
  const x = { ...praznoS(), ...p }; if (typeof x.spisak !== 'string') x.spisak = ''; if (!Array.isArray(x.ids)) x.ids = []; if (!vezaOk(x.veza)) delete x.veza; if (!BAZA.test(x.baza)) delete x.baza;
  for (const k of ['ko', 'ne', 'zadnji', 'ceka']) if (!jeObjekat(x[k])) x[k] = {};
  for (const t in { ...x.zadnji, ...x.ceka }) if ((svoje(x.zadnji, t) && !(jeObjekat(x.zadnji[t]) && Object.values(x.zadnji[t]).every(Number.isFinite))) || (svoje(x.ceka, t) && !(Array.isArray(x.ceka[t]) && x.ceka[t].every(u => ispravanUpis(u) && Number.isFinite(u.t))))) { delete x.zadnji[t]; delete x.ceka[t]; }
  return x;
}
const brojevi = o => o && typeof o === 'object' && Object.values(o).every(x => x === null || Number.isFinite(x));
const faktOk = f => jeObjekat(f) && /^\w+$/.test(f.id) && typeof f.firma === 'string' && ISO.test(f.dan) && (f.iznos == null || Number.isFinite(f.iznos)) && Array.isArray(f.slike) && f.slike.every(s => /^\w+$/.test(s)) && ['placeno', 'podsjeceno', 'javljeno'].every(p => !f[p] || ISO.test(f[p])) && (f.uplate == null || (Array.isArray(f.uplate) && f.uplate.every(u => jeObjekat(u) && ISO.test(u.dan) && u.iznos > 0 && Number.isFinite(u.iznos)))) && ['datum', 'rok'].every(p => !f[p] || ISO.test(f[p])) && (f.poslano == null || (jeObjekat(f.poslano) && Object.values(f.poslano).every(x => ISO.test(x))));
const valid = d => d && (d.pranje == null || (Array.isArray(d.pranje) && d.pranje.every(p => p && /^\d{4}-\d\d$/.test(p.od) && p.iznos >= 0 && Number.isFinite(p.iznos)))) && (d.gradilista == null || Array.isArray(d.gradilista)) && (d.gradilista || []).every(g => g && /^\d{4}-\d\d$/.test(g.od) && typeof g.naziv === 'string' && g.l100 > 0 && (g.duz == null || (Number.isFinite(g.duz) && g.duz >= 0)) && brojevi(g.km) && brojevi(g.ruc) && (g.x == null || (Number.isFinite(g.x) && Number.isFinite(g.y)))) && Object.values(d.naKarti || {}).every(m => m && Number.isFinite(m.x) && Number.isFinite(m.y) && typeof m.opis === 'string') && (d.traze == null || Array.isArray(d.traze)) && (d.traze || []).every(t => t && typeof t.id === 'string' && /^\w+$/.test(t.id) && typeof t.ime === 'string' && ['tel', 'mjesto', 'odakle', 'preporuka'].every(p => t[p] == null || typeof t[p] === 'string')) && [d.mjesta, d.gradovi].every(l => l == null || (Array.isArray(l) && l.every(x => typeof x === 'string'))) && (d.zadaci || []).every(z => z && /^\w+$/.test(z.id) && typeof z.tekst === 'string' && ISO.test(z.dan) && (!z.uradjeno || ISO.test(z.uradjeno)) && (z.kad == null || Number.isFinite(z.kad))) && [...(d.vozila || []), ...(d.kvarovi || [])].every(x => x && /^\w+$/.test(x.id)) && (d.kvarovi || []).every(q => ISO.test(q.dan) && typeof q.opis === 'string' && (!q.popravljeno || ISO.test(q.popravljeno)))
  && (d.vozila || []).every(v => typeof v.naziv === 'string' && (!v.istek || ISO.test(v.istek))) && Array.isArray(d.radnici) && d.mjeseci && typeof d.mjeseci === 'object' && d.radnici.every(r => r && typeof r.id === 'string' && typeof r.ime === 'string')
  && Object.entries(d.mjeseci).every(([k, m]) => /^\d{4}-\d\d$/.test(k) && m && m.spisak && m.dani
    && Object.values(m.dnevnik || {}).every(x => typeof x === 'string') && Object.values(m.neradni || {}).every(x => jeObjekat(x) && jeObjekat(x.prije) && Object.values(x.prije).every(h => h == null || Number.isFinite(h))) && Object.values(m.mjesta || {}).every(d => d && Object.values(d).every(x => typeof x === 'string')) && Object.values(m.korekcija || {}).every(x => typeof x === 'number') && Object.values(m.bonus || {}).every(x => Number.isFinite(x) && x >= 0) && Object.values(m.putnici || {}).every(p => p && typeof p.odakle === 'string') && Object.values(m.selidbe || {}).every(l => Array.isArray(l) && l.every(p => p && p.do > 0 && typeof p.odakle === 'string'))
    && (m.trPonisteno == null || (Number.isFinite(m.trPonisteno) && m.trPonisteno >= 0)) && Array.isArray(m.gorivo || []) && (m.gorivo || []).every(g => g && /^\w+$/.test(g.id) && typeof g.radnik === 'string' && (g.vozilo == null || typeof g.vozilo === 'string') && (g.ostali == null || typeof g.ostali === 'string') && typeof g.litara === 'number' && g.dan > 0)
    && (m.pranja == null || (Array.isArray(m.pranja) && m.pranja.every(i => Number.isInteger(i) && i >= 0 && i < 1000)))
    && [m.troskovi || [], m.zaduzenja || []].every(l => Array.isArray(l) && l.every(t => t && /^\w+$/.test(t.id) && typeof t.iznos === 'number' && t.dan > 0 && /^\w*$/.test(t.slika || ''))));
const htzOk = h => jeObjekat(h) && typeof h.odijelo === 'string' && typeof h.cipele === 'string' && (h.zaduzio === true ? praviDan(h.datum) : h.zaduzio === false && !h.datum);
/* U ključu obavještenja je nekad više stavki (pitanja o gorivu, radnici za novu HTZ opremu, dani bez sati), pa se za svaku posebno pamti kad je pogledana */
const dijelovi = k => { const v = ['stiglo:', 'htz:', 'fale:'].find(p => k.startsWith(p)); return v ? k.slice(v.length).split(',').map(x => v + x) : [k]; };
/* Do verzije 6.1 se pamtilo samo šta je pogledano, bez vremena */
const urediVidjeno = v => Object.fromEntries((Array.isArray(v) ? v.filter(k => typeof k === 'string').flatMap(k => dijelovi(k)).map(k => [k, Date.now()]) : Object.entries(jeObjekat(v) ? v : {})).filter(([, t]) => Number.isFinite(t)));
/* Verzija 1 je imala € kao početnu valutu; satnice su u KM */
/* antracit: od 10.4 je tamna tema osnovna i za stare podatke; ko je poslije isključi, ostaje mu svijetla */
const ucitaj = d => { const x = Object.assign(prazno(), d); if (!d.antracit) x.tamno = true; for (const k in infoOk) if (k in x && !infoOk[k](x[k])) delete x[k]; if (x.v < 2) { x.v = 2; x.valuta = 'KM'; } if (!Array.isArray(x.avansi)) x.avansi = []; for (const p of ['redovni', 'vozila', 'kvarovi', 'zadaci', 'gradovi', 'traze', 'gradilista', 'pranje']) if (!Array.isArray(x[p])) x[p] = []; x.ostali = Array.isArray(x.ostali) ? x.ostali.filter(o => o && typeof o.id === 'string' && ID.test(o.id) && typeof o.ime === 'string' && o.ime.trim()) : prazno().ostali; x.fakture = (Array.isArray(x.fakture) ? x.fakture : []).filter(faktOk); x.firme = (Array.isArray(x.firme) ? x.firme : []).filter(o => jeObjekat(o) && typeof o.ime === 'string' && o.ime.trim()); if (x.platioci && !(Array.isArray(x.platioci) && x.platioci.every(o => jeObjekat(o) && typeof o.ime === 'string'))) delete x.platioci; if (x.gps) x.gps = jeObjekat(x.gps) ? Object.fromEntries(Object.entries(x.gps).filter(([d, g]) => ISO.test(d) && jeObjekat(g) && g.km >= 0 && Number.isFinite(g.km) && g.rupa >= 0)) : {}; x.vidjeno = urediVidjeno(x.vidjeno); for (const r of x.radnici) if ('htz' in r && !htzOk(r.htz)) delete r.htz; if (!jeObjekat(x.naKarti)) x.naKarti = {}; if (jeObjekat(x.sipac)) x.sipac = urediSipca(x.sipac); else delete x.sipac; if (d.karta !== KARTA_V) { x.karta = KARTA_V; for (const g of x.gradilista) g.km = {}; for (const t in x.naKarti) if (!x.naKarti[t].sam) delete x.naKarti[t]; } for (const m of Object.values(x.mjeseci)) for (const p of ['putnici', 'selidbe', 'gorivoJavljeno', 'gorivoPitanje']) if (p in m && !jeObjekat(m[p])) delete m[p]; if (typeof x.pozdrav !== 'string') x.pozdrav = ''; if (!Array.isArray(d.mjesta)) x.mjesta = [...new Set((Array.isArray(x.radnici) ? x.radnici : []).map(r => r && r.mjesto).filter(Boolean))]; urediEvidenciju(x); urediListove(x); urediKnjigu(x), urediObracune(x); return x; };
const N = self.Native;
/* Poziv koji otvara drugu aplikaciju; povratak iz nje nije novo otvaranje */
let vani = 0; const drugaApp = () => { vani = Date.now(); return N; };
let S = prazno(), losi = false;
try {
  const t = N ? N.load() : localStorage.getItem(KEY);
  if (t) { const d = JSON.parse(t); if (valid(d)) S = ucitaj(d); else losi = true; }
} catch (e) { losi = true; }
/* Troškovi i radni sati svih mjeseci (bez „na poslu, sati još nisu upisani“): kad se promijene, uključena automatska kopija se pravi odmah */
const zaKopiju = () => JSON.stringify([S.fakture || [], S.stanja, S.kolicine, S.prijem, (S.beton || {}).nar, S.vozila.map(v => [v.servisi, v.dijelovi])].concat(Object.entries(S.mjeseci).map(([k, m]) => [k, m.troskovi, m.korekcija, m.bonus, m.posao, m.dnevnikSlike, Object.entries(m.dani).flatMap(([d, x]) => Object.entries(x).filter(r => r[1] != null).map(r => [d, ...r]))])));
let uKopiji = zaKopiju();
function save() {
  if (S.cisterna || S.cisPlan) try { planCisterne(); } catch (e) { /* podaci se svakako čuvaju */ }
  let ok; const t = JSON.stringify(S);
  try { if (N) ok = N.save(t); else { localStorage.setItem(KEY, t); ok = true; } } catch (e) { ok = false; }
  if (!ok) toast('Podaci nisu sačuvani. Provjeri ima li mjesta na telefonu.'); else { const z = zaKopiju(); if (z !== uKopiji) { uKopiji = z; if (N && N.autoSoon) N.autoSoon(); } pratiGorivo(); }
  return ok;
}

const danas = () => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() }; };
let doba = '', T = danas(), cur = { ...T }, tab = 'pocetna', grupa = '';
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
/* Ono što važi za mjesec: zadnje upisano do tada, a za mjesece prije prvog upisa prvo */
const vazi = (l, k) => { const s = [...l].sort((a, b) => a.od < b.od ? -1 : 1); return s.filter(x => x.od <= k).pop() || s[0]; };
const pranje = (k = mk()) => { const l = mj(k).pranja || [], c = vazi(S.pranje, k); return { l, n: l.length, cijena: c ? c.iznos : null, iznos: c ? r2(l.length * c.iznos) : 0 }; };
const sviTroskovi = (k = mk()) => r2(zbirT(troskovi(k)) + pranje(k).iznos);
const zaduzenja = (k = mk()) => [...(mj(k).zaduzenja || [])].sort((a, b) => a.dan - b.dan);
function blagajna(k = mk()) {
  const prije = Object.keys(S.mjeseci).filter(m => m <= k).sort().reduce((s, m) => {
    s = r2(s + Math.min(mj(m).trPonisteno || 0, Math.max(0, -s))); // poništeni troškovi su podmireni
    return m < k ? r2(s + zbirT(zaduzenja(m)) - sviTroskovi(m)) : s;
  }, 0);
  const zad = zbirT(zaduzenja(k)), tr = sviTroskovi(k);
  return { ima: Object.keys(S.mjeseci).some(m => m <= k && zaduzenja(m).length), prije, zad, tr, ost: r2(prije + zad - tr) };
}
/* Troškovi koji ulaze u keš: svi raniji dok se ne ponište i tekući, sve dok ih ne pokrije zaduženi novac. Računa se od januara 2027; svi prije toga ulaze cijeli.
   prije: ostalo iz ranijih mjeseci (manje od 0 = višak zaduženog), pokriveno: koliko je plaćeno zaduženim novcem, uk: koliko treba preuzeti */
const TR_OD = '2027-01', mjPrije = k => { const d = new Date(+k.slice(0, 4), k.slice(5) - 2, 1); return mk(d.getFullYear(), d.getMonth()); };
function trZaKes(k) {
  const tr = sviTroskovi(k); if (k < TR_OD) return { prije: 0, tr, zad: 0, pokriveno: 0, uk: tr };
  let prije = 0;
  if (k === TR_OD) prije = r2(Object.keys(S.mjeseci).filter(m => m < k).reduce((s, m) => s + sviTroskovi(m), 0)); else { const p = trZaKes(mjPrije(k)); prije = p.uk || r2(p.prije + p.tr - p.zad); }
  if (prije > 0) prije = Math.max(0, r2(prije - (mj(k).trPonisteno || 0)));
  const zad = zbirT(zaduzenja(k)), svi = r2(Math.max(0, prije) + tr), pokriveno = Math.min(svi, r2(zad + Math.max(0, -prije)));
  return { prije, tr, zad, pokriveno, uk: r2(svi - pokriveno) };
}
const raniji = prije => prije > sviTroskovi(mjPrije(mk())) ? 'Troškovi unazad' : 'Troškovi prošli mjesec';
const iso = (y, m, d) => `${y}-${p2(m + 1)}-${p2(d)}`, dmy = s => `${+s.slice(8)}.${+s.slice(5, 7)}.${s.slice(0, 4)}.`;
/* Ostali koji sipaju, a nisu radnici ni vozila */
const ostalo = id => S.ostali.find(o => o.id === id) || { id, ime: '(nepoznato)' }, ostali = () => S.ostali.filter(o => !o.arhiva);
const vozilo = id => S.vozila.find(v => v.id === id) || { id, naziv: '(nepoznato)', vrsta: 'masina' };
/* Gdje radnik radi, u jednom tekstu po danu: '', 't:mjesto', 'v:vozilo' ili 'v:vozilo|mjesto' (id vozila je bez znaka |) */
const spoji = (v, t) => v ? `v:${v}${t ? '|' + t : ''}` : t ? 't:' + t : '';
const raz = x => { if (!x) return { v: '', t: '' }; if (x[0] === 't') return { v: '', t: x.slice(2) }; const i = x.indexOf('|'); return i < 0 ? { v: x.slice(2), t: '' } : { v: x.slice(2, i), t: x.slice(i + 1) }; };
const kod = r => spoji(r.vozilo, r.mjesto);
/* Za ekran: vozilo se prepoznaje i po modelu, a radno mjesto je običan tekst (Lamela A1 nije Audi) */
const mjestoZnak = x => { const { v, t } = raz(x); return [t && znak(t), v && znakV(vozilo(v).naziv)].filter(Boolean).join(', '); };
const kodDana = (id, d = cur.d, k = mk()) => ((mj(k).mjesta || {})[d] || {})[id];
function upisiMjesto(m, d, id, x = kod(radnik(id))) { m.mjesta = m.mjesta || {}; (m.mjesta[d] = m.mjesta[d] || {})[id] = x; }
/* Radnik dolazi na posao: pamti se i gdje tog dana radi */
function naPosao(m, d, id) { (m.dani[d] = m.dani[d] || {})[id] = (m.kisa || {})[d] ? 1 : null; upisiMjesto(m, d, id); }
function saPosla(m, d, id) { delete m.dani[d][id]; if (m.mjesta && m.mjesta[d]) delete m.mjesta[d][id]; }
/* Promjena stalnog mjesta važi i za današnji dan, ako je radnik danas na poslu */
const SPISKOVI = {
  mjesta: { polje: 'mjesto', naslov: 'Radna mjesta', novo: 'Novo radno mjesto', npr: 'npr. zidar', izmijeni: 'Izmijeni radno mjesto', bez: 'Bez radnog mjesta', opis: 'Upiši ih ovdje, pa ih u kartici Radnici izaberi pored imena. Mašina se bira posebno, ispod radnog mjesta.' },
  gradovi: { polje: 'odakle', naslov: 'Odakle su radnici', novo: 'Novo mjesto', npr: 'npr. Doboj', izmijeni: 'Izmijeni mjesto', bez: 'Bez upisanog mjesta', opis: 'Upiši gradove i mjesta, pa ih u kartici Radnici izaberi pod „Odakle su i ko spava“.' }
};
const mjesta = (sp = 'mjesta') => [...S[sp]].sort((a, b) => a.localeCompare(b, 'hr'));
const uSpisku = (t, sp = 'mjesta') => S[sp].find(x => x.toLowerCase() === t.toLowerCase());
function novoMjesto(t, sp = 'mjesta') { const ima = uSpisku(t, sp); if (!ima) S[sp].push(t); return ima || t; }
/* Kad se radnik preseli ili počne spavati na gradilištu, to važi od danas; raniji dani ovog mjeseca računaju se po starom (mjesec.selidbe).
   Prazno odakle u zapisu znači da do tada nije bilo upisano, pa se računa prvo mjesto poslije njega. */
function odDanas(r, f) {
  const bio = { do: T.d - 1, odakle: r.odakle || '', spava: !!r.spava }; f();
  const m = S.mjeseci[mk(T.y, T.m)], isto = x => x.odakle === (r.odakle || '') && x.spava === !!r.spava; if (!m || isto(bio)) return;
  const l = [...((m.selidbe || {})[r.id] || [])], od = l.length ? l[l.length - 1].do : 0;
  if (S.gradilista.length && bio.do > od) l.push(bio);
  while (l.length && isto(l[l.length - 1])) l.pop();
  m.selidbe = { ...m.selidbe, [r.id]: l }; if (!l.length) delete m.selidbe[r.id];
}
/* Zapisi koji utiču na račun: s upisanim mjestom i bar jednim danom na poslu u tom dijelu mjeseca */
function ranije(id, k = mk(T.y, T.m)) {
  const m = mj(k), dani = daniTu(id, k); let od = 0;
  return ((m.selidbe || {})[id] || []).filter(s => s.odakle).filter(s => { const x = od; od = s.do; return dani.some(d => d > x && d <= s.do); });
}
/* p: {v}, {t} i/ili {o} (odakle); prazan tekst briše */
function dodijeli(id, p) {
  const r = radnik(id), prije = raz(kod(r));
  if ('v' in p) { if (p.v) r.vozilo = p.v; else delete r.vozilo; }
  if ('o' in p) odDanas(r, () => { if (p.o) r.odakle = p.o; else delete r.odakle; });
  if ('t' in p) { if (p.t) r.mjesto = p.t; else delete r.mjesto; }
  const k = mk(T.y, T.m), sad = raz(kod(r)), nova = ['v', 't'].filter(q => sad[q] !== prije[q]); if (!nova.length || !(id in (mj(k).dani[T.d] || {}))) return;
  const x = raz(kodDana(id, T.d, k) ?? kod(r)); for (const q of nova) x[q] = sad[q]; // šta je upisano samo za danas, ostaje
  upisiMjesto(mjW(k), T.d, id, spoji(x.v, x.t));
}
const opcija = (x, k, t) => `<option value="${esc(k)}"${k === x ? ' selected' : ''}>${esc(t)}</option>`;
function opcijeMjesta(t, prazna, sp = 'mjesta', nema = '<option disabled>Upiši ih u kartici sa zupčanikom</option>') {
  const m = mjesta(sp); if (t && !m.includes(t)) m.unshift(t);
  return opcija(t || '', '', prazna) + (m.map(x => opcija(t, x, x)).join('') || nema);
}
function opcijeMasina(v, prazna) {
  return opcija(v || '', '', prazna) + (S.vozila.filter(x => !x.arhiva || x.id === v).sort(poNazivu).map(x => opcija(v, x.id, x.naziv)).join('') || '<option disabled>Upiši ih u kartici Vozila</option>');
}
/* Sati se nude od 17:00 (ili ranije, ako je podsjetnik za sate raniji), a za ranije dane uvijek; kišni dan od 8:15 do 9:30 */
const neradni = (d, k = mk()) => (mj(k).neradni || {})[d];
const NERADNI = /^\s*((danas|данас|(je|je bio|bio je|bio|је)|ponedjeljak|utorak|srijeda|četvrtak|petak|subota|nedjelja|praznik)[\s,.:–-]+)*(neradni|neradan|нерадни|нерадан)\s+(dan|дан)/i;
/* Kad u dnevniku nastane „Neradni dan“, svima je taj dan 0 sati; kad se taj tekst obriše, vrati se ono što je bilo. Poziva se poslije upisa teksta, bez crtanja ekrana, jer se možda još piše. */
function neradniPoTekstu(k, d, staro, novo) {
  const bio = NERADNI.test(staro || ''), jest = NERADNI.test(novo || ''); if (!jest && (mj(k).neradniNe || {})[d]) { delete mjW(k).neradniNe[d]; save(); } if (bio && !jest) crtajDnp(); if (bio === jest || jest === !!neradni(d, k)) return;
  if (zakljucan(k)) { if (jest) toast('Sati za taj mjesec su zaključani, pa nisu mijenjani.'); return; }
  if (jest && ljudiDan(d, k)) return crtajDnp(); // ima upisanih radnika: prvo se pita, vidi cekaNeradni()
  const prije = JSON.stringify(S); if (jest) uNeradni(k, d); else izNeradnog(k, d);
  if (save()) toast(jest ? 'Neradni dan: svima je upisano 0 sati.' : 'Više nije neradni dan. Sati su vraćeni kako su bili.', prije);
}
function uNeradni(k, d) {
  const m = mjW(k); (m.neradni = m.neradni || {})[d] = { prije: m.dani[d] || {}, ...((m.kisa || {})[d] ? { kisa: true } : {}) }; delete m.dani[d]; if (m.kisa) delete m.kisa[d];
}
function izNeradnog(k, d) {
  const m = mjW(k), n = m.neradni[d], l = { ...n.prije, ...(m.dani[d] || {}) }; delete m.neradni[d]; for (const id in l) if (!(id in m.spisak)) delete l[id];
  if (Object.keys(l).length) m.dani[d] = l; if (n.kisa) (m.kisa = m.kisa || {})[d] = true;
}
const minuta = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const nudiSate = () => !!neradni(cur.d) || mk() + p2(cur.d) < mk(T.y, T.m) + p2(T.d) || (isT() && minuta() >= Math.min(1020, kadObav('sati')));
const nudiKisu = () => !neradni(cur.d) && isT() && minuta() >= 495 && minuta() <= 570;
const poNazivu = (a, b) => a.naziv.localeCompare(b.naziv, 'hr');
const vozila = vrsta => S.vozila.filter(v => !v.arhiva && (!vrsta || v.vrsta === vrsta)).sort(poNazivu);
const poImenu = (a, b) => a.ime.localeCompare(b.ime, 'hr');
const spisak = (k = mk()) => Object.keys(mj(k).spisak).map(id => ({ ...radnik(id), satnica: mj(k).spisak[id], fiksno: (mj(k).fiksno || {})[id] })).sort(poImenu);
/* U šihterici su samo radnici na satnici; ko je na fiksnoj plati vidi se samo na danima na kojima je već označen */
const uSihterici = (d, k = mk()) => spisak(k).filter(r => r.fiksno == null || r.id in d);
const naFiksnoj = (d, k = mk()) => spisak(k).filter(r => r.fiksno != null && !(r.id in d));
/* Ko tog dana jede: svi na poslu i oni na fiksnoj plati koji su dodani na obroke. Isto pravilo ima Podsjetnik.java. */
function jedu(dan, k = mk()) { const m = mj(k), d = m.dani[dan] || {}; return [...Object.keys(d), ...Object.keys((m.obrokF || {})[dan] || {}).filter(id => !(id in d) && id in (m.fiksno || {}))]; }
/* Dani kad je neko bio na gradilištu, za put i gorivo. Ko je na fiksnoj plati ne označava se, pa se podrazumijeva da je tu kad radi i ekipa,
   ali tek poslije zadnjeg dana na kojem je ranije bio označen, da se stari računi ne mijenjaju. */
function daniTu(id, k = mk()) {
  const m = mj(k), l = new Set([...Object.keys(m.dani), ...Object.keys(m.obrokF || {})].filter(d => jedu(d, k).includes(id)));
  if (id in (m.fiksno || {})) {
    const do_ = Object.keys(S.mjeseci).flatMap(q => Object.keys(S.mjeseci[q].dani).filter(d => id in S.mjeseci[q].dani[d]).map(d => danK(q, d))).sort().pop() || '';
    for (const d in m.dani) if (danK(k, d) > do_ && !neradni(d, k) && Object.keys(m.dani[d]).some(x => !(x in m.fiksno))) l.add(d);
  }
  return [...l];
}
/* Stavlja radnika u mjesec sa satnicom ili fiksnom platom iz baze */
function uMjesec(m, id, satnica = null) {
  const r = radnik(id); m.spisak[id] = r.fiksno != null ? null : r.satnica ?? satnica;
  if (r.fiksno != null) { (m.fiksno = m.fiksno || {})[id] = r.fiksno; (m.banka = m.banka || {})[id] = r.bankaF || 0; }
  else nosiBanku(id);
}
/* Iznos za banku se prenosi: novi mjesec ga dobije iz zadnjeg ranijeg u kojem je radnik bio na spisku */
function ranijaBanka(id, k = mk()) { const p = Object.keys(S.mjeseci).filter(x => x < k && id in S.mjeseci[x].spisak).sort().pop(); return p && !(id in (S.mjeseci[p].fiksno || {})) ? (S.mjeseci[p].banka || {})[id] : undefined; }
function nosiBanku(id, k = mk()) {
  const m = mjW(k), v = ranijaBanka(id, k); if (v == null || id in (m.fiksno || {}) || (m.banka || {})[id] != null) return;
  (m.banka = m.banka || {})[id] = v;
}
/* Upis ili ispravka ide i u kasnije mjesece koji su već započeti, do prvog u kojem je iznos drugačiji */
function upisiBanku(id, v, k = mk()) {
  const f = id in (mj(k).fiksno || {}), staro = (mj(k).banka || {})[id], l = Object.keys(S.mjeseci).filter(x => x > k && id in S.mjeseci[x].spisak).sort();
  const stavi = m => { m.banka = m.banka || {}; if (v == null) delete m.banka[id]; else m.banka[id] = v; };
  stavi(mjW(k));
  for (const x of l) { const m = S.mjeseci[x]; if (f !== id in (m.fiksno || {}) || (m.banka || {})[id] !== staro || zakljucan(x) || m.placeno) return; stavi(m); }
  const r = S.radnici.find(x => x.id === id); if (f && r && r.fiksno != null && v != null) r.bankaF = v; // odavde ga uzima svaki naredni mjesec
}
const prosli = () => Object.keys(S.mjeseci).filter(k => k < mk() && Object.keys(S.mjeseci[k].spisak).some(id => !radnik(id).arhiva)).sort().pop();
function zbir(id, k = mk()) {
  let sati = 0, dan = 0, fali = 0;
  for (const d of Object.values(mj(k).dani)) if (id in d) { if (d[id] == null) fali++; else { sati += d[id]; dan++; } }
  const kor = (mj(k).korekcija || {})[id] || 0;
  return { sati: Math.max(0, r2(sati + kor)), dnevno: r2(sati), kor, dan, fali };
}

/* Pozdrav pri otvaranju, 2,4 s: iscrta se šljem, riječi izrone jedna po jedna, pa se sve podigne kao zavjesa (vidi index.html). Ne smeta dodirima. */
function pozdrav() {
  const t = S.pozdrav.trim(), staro = $('#pozdrav'); if (staro) staro.remove(); document.documentElement.classList.remove('otvara'); if (!t) return;
  const e = document.createElement('div'); e.id = 'pozdrav'; e.setAttribute('aria-hidden', 'true'); 
  e.innerHTML = `<div class="sr"><div class="zn"><img src="ikona.svg" alt=""></div><strong>GRADILO</strong><b>${t.split(/\s+/).map((r, i) => `<span><i style="animation-delay:${Math.round(450 + Math.min(i, 6) * 80)}ms">${esc(r)}</i></span>`).join(' ')}</b><hr><span class="slog">Tvoje gradilište. Pod kontrolom.</span></div><p>est. 2026 by ${potpisImg() ? `<img src="${potpisImg()}" alt="">` : '<em>Knežević</em>'}</p>`;
  e.onanimationend = x => { if (x.target === e) { e.remove(); document.documentElement.classList.remove('otvara'); } }; document.body.append(e); document.documentElement.classList.add('otvara');
}
let tt;
function toast(txt, undo) {
  const el = $('#toast'); clearTimeout(tt); el.hidden = false; el.className = '';
  el.innerHTML = `<span>${esc(txt)}</span>${undo ? '<button>Vrati</button>' : ''}`;
  if (undo) mirno(el.querySelector('button')); // drugi dodir na „Sačuvaj“ ne smije pogoditi „Vrati“
  if (undo) el.querySelector('button').onclick = () => { S = JSON.parse(undo); el.hidden = true; save(); render(); };
  tt = setTimeout(() => { el.hidden = true; }, 6000);
}
/* Izmjena koja briše nešto: uvijek se može vratiti */
function saVracanjem(txt, f) { const prije = JSON.stringify(S); f(); if (save()) toast(txt, prije); render(); }
function izmjena(f) { $('#toast').hidden = true; f(); const ok = save(); render(); return ok; }

const ZUPC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.07 4.55L10.46 1.71L13.54 1.71L13.93 4.55L15.91 5.37L18.19 3.64L20.36 5.81L18.63 8.09L19.45 10.07L22.29 10.46L22.29 13.54L19.45 13.93L18.63 15.91L20.36 18.19L18.19 20.36L15.91 18.63L13.93 19.45L13.54 22.29L10.46 22.29L10.07 19.45L8.09 18.63L5.81 20.36L3.64 18.19L5.37 15.91L4.55 13.93L1.71 13.54L1.71 10.46L4.55 10.07L5.37 8.09L3.64 5.81L5.81 3.64L8.09 5.37ZM12 8.1a3.9 3.9 0 1 0 0 7.8a3.9 3.9 0 1 0 0-7.8Z"/></svg>';
/* Tamna tema: boje su u index.html, a Android po njoj boji pozadinu i svoje menije */
let tamnoSad = null;
function tema() {
  if (tamnoSad === !!S.tamno) return;
  document.documentElement.classList.toggle('tamno', tamnoSad = !!S.tamno); if (N && N.theme) N.theme(tamnoSad);
}
/* Kartica s današnjim danom na dnu ekrana */
/* Cjeline aplikacije: s početnog ekrana se ulazi u cjelinu, a na dnu su samo njene kartice. Mjesec pripada i šihterici i novcu. */
const GRUPE = { sihterica: ['spisak', 'dan', 'mjesec', 'dnevnik'], novac: ['kes', 'troskovi', 'fakture', 'mjesec'], masine: ['gorivo', 'vozila', 'kvarovi'] };
const NAZIVI = { spisak: 'Radnici', mjesec: 'Mjesec', dnevnik: 'Dnevnik', kes: 'Keš', troskovi: 'Troškovi', fakture: 'Fakture', gorivo: 'Gorivo', vozila: 'Vozila', kvarovi: 'Kvarovi' };
const ikona = d => `<svg class="ik" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, IK = {
  fakture: '<path d="M6 3h8.5L19 7.5V21H6ZM14.5 3v4.5H19M9 12.5h7M9 16.5h4"/>',
  posta: '<path d="M2.5 6.5h11.5v10H2.5ZM14 9.5h4l3.5 3.5v3.5H14Z"/><circle cx="7" cy="17.5" r="2"/><circle cx="17.5" cy="17.5" r="2"/>',
  pocetna: '<path d="M3.5 11.5 12 4l8.5 7.5M6 10v10h4.5v-5.5h3V20H18V10"/>',
  spisak: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 2.8-6.5 6.5-6.5s6.5 2.5 6.5 6.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.2c2.2.9 3.5 3 3.5 5.8"/>',
  mjesec: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 2.8V6.5M16 2.8V6.5M8 14h2.5M13.5 14H16M8 17.2h2.5"/>',
  dnevnik: '<path d="M6 3.5h12.5v17H6a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM8 3.5v17M11.5 8.5h4M11.5 12h4"/>',
  kes: '<rect x="2.5" y="6" width="19" height="12.5" rx="2"/><circle cx="12" cy="12.2" r="2.8"/><path d="M6 12.2h.1M17.9 12.2h.1"/>',
  troskovi: '<path d="M5 3.5 7.3 5l2.4-1.5L12 5l2.3-1.5L16.7 5 19 3.5v17L16.7 19l-2.4 1.5L12 19l-2.3 1.5L7.3 19 5 20.5ZM8.5 9.5h7M8.5 13.5h7"/>',
  gorivo: '<path d="M4 20.5v-15a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15M2.5 20.5h13M6.8 6.5h4.4v4H6.8ZM14 12h1.5a1.5 1.5 0 0 1 1.5 1.5V16a1.7 1.7 0 0 0 3.4 0V9l-3-3"/>',
  vozila: '<path d="M2.5 16.5V6.5h11v10M13.5 9.5h4l4 3.7v3.3h-2M2.5 16.5H5M9 16.5h6"/><circle cx="7" cy="17" r="2"/><circle cx="17.2" cy="17" r="2"/>',
  kvarovi: '<path d="M20.5 7.2a5 5 0 0 1-6.7 5.5L7 19.5A1.8 1.8 0 0 1 4.5 17l6.8-6.8a5 5 0 0 1 5.5-6.7l-2.6 2.8.5 3 3 .5Z"/>',
  info: '<path d="M8 3.5 3.5 20.5M16 3.5l4.5 17M12 4v3M12 10.5v3M12 17v3.5"/>',
  todo: '<path d="m3.5 6.5 1.8 1.8L8.5 5M3.5 16l1.8 1.8 3.2-3.3M12 7h8.5M12 16.5h8.5"/>',
  mat: '<path d="M3.5 20.5v-6h7.5v6ZM13 20.5v-6h7.5v6ZM8.2 12.5v-6h7.6v6Z"/>',
  rad: '<path d="M5 17a7 7 0 0 1 14 0M3 17h18v3H3ZM10 10.3V6.5h4v3.8"/>',
  rec: '<path d="M9.5 3.5h5M10.5 3.5V9L5 18.5a1.4 1.4 0 0 0 1.2 2h11.6a1.4 1.4 0 0 0 1.2-2L13.5 9V3.5M7.8 14.5h8.4"/>'
};
/* Početni ekran: iznosi se ovdje nikad ne pišu */
/* Prognoza padavina za Tjentište sa Yr-a (Vrijeme.java preuzima). Starija od jednog dana se ne prikazuje. */
const prognoza = () => { try { const p = JSON.parse(N.weather()); return { kad: p.kad, dani: Date.now() - p.kad < 864e5 ? p.dani.filter(d => praviDan(d.dan) && d.dan >= danasIso()) : [] }; } catch (e) { return { kad: 0, dani: [] }; } };
const jako = d => d.kisa >= 50 || d.snijeg >= 30 ? 2 : d.kisa >= 20 || d.snijeg >= 10 ? 1 : 0; // isto je u Vrijeme.nivo
const kadPada = s => { const t = danas(), u = new Date(t.y, t.m, t.d + 1), x = new Date(s + 'T12:00'); return s === danasIso() ? 'Danas' : s === iso(u.getFullYear(), u.getMonth(), u.getDate()) ? 'Sutra' : `${DAN[x.getDay()][0].toUpperCase() + DAN[x.getDay()].slice(1)} ${x.getDate()}.${x.getMonth() + 1}.`; };
const kolikoPada = d => [d.kisa >= 5 || d.snijeg < 1 ? `kiša oko ${d.kisa} mm` : '', d.snijeg >= 1 ? `snijeg oko ${d.snijeg} cm` : ''].filter(Boolean).join(', ');
const padavine = () => prognoza().dani.filter(jako);
function redPadavina() { // natpis koji kruži; drugi primjerak teksta ide odmah iza prvog, pa nema praznine
  const l = padavine(); if (!l.length) return ''; const t = `Tjentište, najavljene velike padavine. ${l.map(d => `${kadPada(d.dan)}: ${kolikoPada(d)}`).join(' · ')}`;
  return `<button class="kruz num" data-a="prognoza" data-f="pprog" aria-label="${esc(t)}"><span aria-hidden="true" style="animation-duration:${Math.round(t.length / 6)}s"><i>${esc(t)}</i><i>${esc(t)}</i></span></button>`;
}
function stigloVrijeme() { zapisiVrijeme(); if (tab === 'pocetna' && !dlg.open) render(); else osvjeziZvonce(); }
self.otvoriPrognozu = () => cimMoze(() => formaPrognoza());
function formaPrognoza() {
  const p = prognoza();
  otvori(`<div class="f"><h2>Padavine na Tjentištu</h2>${p.dani.length ? `<div>${p.dani.map(d => `<div class="li prog num${jako(d) ? ' jako' : ''}"><span>${kadPada(d.dan)}</span><b>${d.kisa < 1 && d.snijeg < 1 ? 'bez padavina' : kolikoPada(d)}</b></div>`).join('')}</div><p class="m num">Velika količina: od 20 mm kiše ili 10 cm snijega za dan. Prognoza sa Yr-a (MET Norway), preuzeta ${kadJe(p.kad)}.</p>` : '<p>Prognoza još nije stigla. Uključi internet, pa ponovo otvori aplikaciju.</p>'}<button class="pri" data-a="zatvori" autofocus>Zatvori</button></div>`);
}
/* Pozivi od 7 do 17 h, na vrhu početnog ekrana (Pozivi.java); za vrijeme odmora se ne prikazuju */
function redPoziva() {
  if (!N || !N.calls || naOdmoru()) return ''; let p; try { p = JSON.parse(N.calls()); } catch (e) { return ''; }
  if (p.dozvola === false) return '<button class="kmt poz" data-a="pozivi" data-f="ppoz">Broj poziva od 7 do 17 h: dozvoli pristup</button>';
  return p.dozvola ? `<button class="poz bp num" data-a="listapoziva" data-f="ppoz"><span>Pozivi danas, 7–17 h</span> <b>${p.primljeni + p.upuceni + p.propusteni}</b><small>Primljeni ${p.primljeni} · Upućeni ${p.upuceni} · <u>Propušteni <b>${p.propusteni}</b></u></small></button>` : '';
}
function stigliPozivi() { if (tab === 'pocetna') render(); }
function vPocetna() {
  const d = mj().dani[T.d] || {}, sp = uSihterici(d), tu = sp.filter(x => x.id in d), bez = tu.filter(x => d[x.id] == null && x.fiksno == null).length, kv = S.kvarovi.filter(q => !q.popravljeno).length, z = otvoreni().length, pct = ukupnoPct();
  const p = (v, g, kl, znak, ime, opis) => `<button class="plo ${kl}" data-a="tab" data-v="${v}" data-g="${g}" data-f="p${v}"><span class="kr">${znak}</span><span class="g"><b>${ime}</b><small>${opis}</small></span></button>`;
  /* Najčešće je najniže i desno, da se dohvati palcem desne ruke: Šihterica na dnu, a TO DO iznad nje */
  return `${naOdmoru() ? `<button class="kmt odm num" data-a="odmor" data-f="podmor">Kolektivni odmor do ${dmy(S.odmor.do)}</button>` : ''}${redPadavina()}${redPoziva()}${redPaznje()}<div class="ploce">${p('info', '', '', ikona(IK.info), esc(PUT()), pct ? `${kolicina(Math.round(pct * 10) / 10)}\u00a0% završeno` : 'Trasa, materijali i radovi')}${p('gorivo', 'masine', '', ikona(IK.vozila), 'Mašine i gorivo', kv ? `U kvaru: ${kv}` : 'Vozila, gorivo i kvarovi')}
    ${p('kes', 'novac', '', ikona(IK.kes), 'Novac', otvoreneFakture().length ? `Neplaćene fakture: ${otvoreneFakture().length}` : 'Keš, troškovi i mjesečni pregled')}${p('todo', '', `ztd ${zaostalih() ? 'kasni' : z ? 'ima' : 'cisto'}`, `<i class="rubz" aria-hidden="true"></i>${ikona(IK.todo)}`, 'TO DO', z ? `Nezavršeno: ${z}${zaostalih() ? `, od\u00a0ranije:\u00a0${zaostalih()}` : ''}` : 'Nema otvorenih zadataka')}
    ${p('dan', 'sihterica', 'sir2', CEKIC, 'Šihterica', !sp.length ? 'Radnici, sati i dnevnik' : !tu.length ? neradni(T.d) ? 'Danas je neradni dan' : 'Označi ko je danas na poslu' : `Danas na poslu: <b class="nap">${tu.length}</b> od ${sp.length}${nudiSate() && bez ? `<br>Još bez sati: ${radnika(bez)}` : ''}`)}</div>${redKm()}`;
}
/* ---- Fakture saradnika: slika ili PDF (svaka strana postane slika) ide onima koji plaćaju, svaka 3 dana ih podsjeti dok se ne označi da je plaćena, pa se to javi firmi.
   fakture: [{id, firma: ime, broj, iznos ili null, dan: kad je upisana, slike:[...], poslano:{redni broj platioca: datum}, podsjeceno:'', placeno:'', javljeno:'',
             datum i rok: s fakture, uplate:[{dan, iznos}]: djelimične uplate, provjeri: true dok korisnik ne potvrdi ono što je pročitano sa slike}]
   firme: [{ime, kontakt, tel}]. platioci: [{ime, tel}]; početna imena su iz build.sh (PLATIOCI). ---- */
const firma = f => (S.firme || []).find(x => x.ime === f.firma) || { ime: f.firma, kontakt: '', tel: '' };
const platioci = () => S.platioci || (self.PLATIOCI || []).map(ime => ({ ime, tel: registrator().ime === ime ? registrator().tel : '' }));
const otvoreneFakture = () => (S.fakture || []).filter(f => !f.placeno);
const faktura = id => (S.fakture || []).find(f => f.id === id);
const zadnjeSlanje = f => [f.dan, f.podsjeceno || '', ...Object.values(f.poslano || {})].sort().pop();
const poslata = f => Object.keys(f.poslano || {}).length > 0;
const nazivFakture = f => `${f.firma}${f.broj ? `, br. ${f.broj}` : ''}`;
const uplaceno = f => r2(zbirT(f.uplate || []));
const ostaloDuga = f => f.placeno || f.iznos == null ? 0 : r2(Math.max(0, f.iznos - uplaceno(f)));
const iznosPoruke = f => f.iznos && !f.provjeri ? `, ${money(ostaloDuga(f) || f.iznos)} ${S.valuta}` : ''; // nepotvrđen iznos ne ide u poruku
/* Dug po firmama: [{ime, dug, n: neplaćenih, bez: neplaćenih bez iznosa}], najveći prvi */
function dugovi() { const m = new Map(); for (const f of S.fakture || []) { const x = m.get(f.firma) || { ime: f.firma, dug: 0, n: 0, bez: 0 }; x.dug = r2(x.dug + ostaloDuga(f)); if (!f.placeno) { x.n++; if (f.iznos == null) x.bez++; } m.set(f.firma, x); } return [...m.values()].sort((a, b) => b.dug - a.dug || a.ime.localeCompare(b.ime)); }
/* Kartica firme: fakture i uplate po datumu, s dugom poslije svake stavke */
function stavkeFirme(ime) {
  const l = (S.fakture || []).filter(f => f.firma === ime && f.iznos != null).flatMap(f => { const o = r2(f.iznos - uplaceno(f)); return [{ dan: f.datum || f.dan, red: 0, opis: `Faktura${f.broj ? ` ${f.broj}` : ''}`, fak: f.iznos, upl: 0 }, ...(f.uplate || []).map(u => ({ dan: u.dan, red: 1, opis: `Uplata${f.broj ? ` za ${f.broj}` : ''}`, fak: 0, upl: u.iznos })), ...(f.placeno && o > 0 ? [{ dan: f.placeno, red: 1, opis: `Uplata${f.broj ? ` za ${f.broj}` : ''}`, fak: 0, upl: o }] : [])]; }).sort((a, b) => a.dan < b.dan ? -1 : a.dan > b.dan ? 1 : a.red - b.red);
  let s = 0; for (const x of l) x.dug = s = r2(s + x.fak - x.upl); return l;
}
/* Isto pravilo ima fakture() u Podsjetnik.java */
function cekaFaktura(f) { if (f.placeno) return null; const od = zadnjeSlanje(f), d = -doDana(od), n = poslata(f) ? 3 : 1; return d >= n ? { k: `fak:${f.id}:${od}:${Math.floor(d / n)}`, dana: -doDana(f.dan) } : null; }
const porukaPlatiti = f => `Zdravo! Šaljem fakturu za plaćanje: ${nazivFakture(f)}${iznosPoruke(f)}${f.rok && !f.provjeri ? `, rok ${dmy(f.rok)}` : '.'} Javi mi kad bude plaćena. Hvala!`;
const porukaPodsjeti = f => { const d = Object.values(f.poslano || {}).sort()[0]; return `Zdravo! Da li je plaćena faktura ${nazivFakture(f)}${iznosPoruke(f)}${d ? `, poslana ${dmy(d)}` : ''}? Javi mi kad bude, da obavijestim firmu. Hvala!`; };
const porukaFirmi = f => `Poštovani, obavještavam Vas da je faktura${f.broj ? ` br. ${f.broj}` : ` primljena ${dmy(f.dan)}`} plaćena ${dmy(f.placeno)} Hvala na saradnji!`;
/* Troškovi imaju dva dijela: u kešu i žiralno (fakture) */
const vrstaTroska = () => `<div class="dvije">${[['troskovi', 'U kešu'], ['fakture', 'Žiralno']].map(([v, t]) => `<button data-a="tab" data-v="${v}" data-f="vt${v}" class="${tab === v ? 'on' : ''}" aria-pressed="${tab === v}">${t}</button>`).join('')}</div>`;
function vFakture() {
  const o = otvoreneFakture().sort((a, b) => a.dan < b.dan ? -1 : 1), p = (S.fakture || []).filter(f => f.placeno && f.placeno.slice(0, 7) === mk()).sort((a, b) => a.placeno < b.placeno ? 1 : -1), pl = platioci(), V = esc(S.valuta), dug = dugovi().filter(x => x.n);
  const red = f => `<div class="li"><button class="who num" data-a="faktura" data-id="${f.id}" data-f="fk${f.id}"><span class="g"><b>${esc(f.firma)}</b><small>${[f.broj ? `br. ${esc(f.broj)}` : '', f.datum && !f.provjeri ? `od ${dmy(f.datum)}` : `upisana ${dmy(f.dan)}`, !f.placeno && f.rok && !f.provjeri ? `<span${f.rok < danasIso() ? ' class="bad"' : ''}>rok ${dmy(f.rok)}</span>` : '', !f.placeno && uplaceno(f) ? `uplaćeno ${iznos(uplaceno(f))} ${V}` : '', f.provjeri ? '<span class="bad">provjeri pročitano</span>' : '', f.placeno ? `plaćena ${dmy(f.placeno)}${f.javljeno ? ', javljeno firmi' : ''}` : poslata(f) ? `poslana: ${pl.filter((_, i) => (f.poslano || {})[i]).map(x => esc(x.ime)).join(', ')}` : '<span class="bad">još nije poslana</span>'].filter(Boolean).join('<br>')}</small></span>${f.iznos ? `<b>${iznos(f.placeno ? f.iznos : ostaloDuga(f))} ${V}</b>` : ''}</button>
    <div class="row kv">${f.placeno ? (f.javljeno ? '' : `<button data-a="fakfirmi" data-id="${f.id}">Javi firmi</button>`) : `<button class="vb" data-a="faktura" data-id="${f.id}">${VB}${poslata(f) ? 'Podsjeti ili pošalji' : 'Pošalji na plaćanje'}</button><button data-a="fakplacena" data-id="${f.id}" aria-label="Plaćena je: ${esc(nazivFakture(f))}">Plaćena je</button>`}</div></div>`;
  return `${vrstaTroska()}<div class="sec">${objasni('fak', '<h2>Fakture saradnika</h2>', `Uslikaj fakturu, izaberi sliku ili PDF. ${N && N.pdfPages ? 'Kad ti faktura stigne na Viber ili mail, ili je otvoriš u PDF čitaču, dodirni „Podijeli“ i izaberi GRADILO. ' : ''}Tada se sama upiše, a iznos, broj i rok se pročitaju s nje. Podsjetnik stiže svaki dan dok je ne pošalješ, a poslije toga svaka 3 dana dok ne označiš da je plaćena.`, !(S.fakture || []).length)}${(S.fakture || []).length ? `<dl class="uk num"><dt><b>Ukupan dug</b></dt><dd><b>${iznos(r2(dug.reduce((z, x) => z + x.dug, 0)))} ${V}</b></dd></dl>${dug.some(x => x.bez) ? `<p class="bad">Bez upisanog iznosa: ${dug.reduce((z, x) => z + x.bez, 0)}</p>` : ''}` : ''}<button class="pri" data-a="novafaktura">Dodaj fakturu</button>${(S.fakture || []).length ? '<button data-a="dugovi">Dug po firmama</button>' : ''}<button data-a="platioci">Kome šaljem na plaćanje</button></div>
    ${o.length ? `<h2>Neplaćene (${o.length})</h2><div class="gr">${o.map(red).join('')}</div>` : '<p class="m">Nema neplaćenih faktura.</p>'}${p.length ? `<h2>Plaćene u ${MJ_U[cur.m]} (${p.length})</h2><div class="gr">${p.map(red).join('')}</div>` : ''}`;
}
const MJ_U = ['januaru', 'februaru', 'martu', 'aprilu', 'maju', 'junu', 'julu', 'avgustu', 'septembru', 'oktobru', 'novembru', 'decembru'];
const dugmadSlike = () => `<div class="row"><button type="button" data-a="fakslika" data-v="kamera">Uslikaj</button><button type="button" data-a="fakslika" data-v="galerija">Iz galerije</button></div>${N && N.pdfPages ? '<button type="button" data-a="fakslika" data-v="pdf">Izaberi PDF</button>' : ''}`;
/* x: {id ako se mijenja, firma, broj, iznos, kontakt, tel, slike}; upisano se čuva prije kamere (S.fakNacrt), jer Android tada zna ugasiti aplikaciju */
function formaFaktura(x) {
  const nova = !x.id, V = esc(S.valuta), slike = [...(x.slike || [])];
  otvori(`<form class="fkt" novalidate><h2>${nova ? 'Nova faktura' : 'Izmijeni fakturu'}</h2><div class="fks">${slike.map((s, i) => `<div><img class="rac" src="racun/${s}.jpg" alt="Strana ${i + 1}"><button type="button" data-a="faknemoj" data-v="${i}">Ukloni stranu ${i + 1}</button></div>`).join('')}</div>${slike.length ? `<p class="cit" role="status">${x.provjeri ? 'Popunjeno je sa slike fakture. Provjeri, posebno iznos.' : ''}</p><p class="m">Dodaj još jednu stranu:</p>` : ''}${dugmadSlike()}
    <label>Firma<input name="firma" placeholder="${esc(x.naziv || 'može i kasnije')}" maxlength="80" autocomplete="off" autocapitalize="words" list="firme" value="${esc(x.firma || '')}"></label><datalist id="firme">${(S.firme || []).map(o => `<option value="${esc(o.ime)}">`).join('')}</datalist>
    <label>Broj fakture<input name="broj" maxlength="40" autocomplete="off" value="${esc(x.broj || '')}"></label><div class="row"><label>Datum fakture<input name="datum" type="date" value="${esc(x.datum || '')}"></label><label>Rok plaćanja<input name="rok" type="date" value="${esc(x.rok || '')}"></label></div><label>Iznos s PDV-om (${V})<input name="iznos" inputmode="decimal" autocomplete="off" value="${esc(x.iznos == null ? '' : typeof x.iznos === 'number' ? fmt(x.iznos) : x.iznos)}" placeholder="može i bez iznosa"></label>
    <fieldset class="nk"><legend>Kontakt osoba u firmi</legend>${poljaKontakta('', x.kontakt, x.tel)}</fieldset><p class="bad" role="alert"></p>
    <button class="pri">${nova ? 'Sačuvaj i pošalji na plaćanje' : 'Sačuvaj'}</button><div class="row">${nova ? '' : `<button type="button" data-a="brisifakturu" data-id="${x.id}">Obriši fakturu</button>`}<button type="button" data-a="zatvori">Zatvori</button></div></form>`, f => {
    const ime = f.firma.value.trim().replace(/\s+/g, ' '), tel = f.tel.value.trim(), iz = f.iznos.value.trim() ? broj(f.iznos.value) : null;
    if (!fakSad.slike.length) return greska('Dodaj sliku ili PDF fakture.');
    if (f.iznos.value.trim() && !iz) { f.iznos.focus(); return greska('Upiši iznos kao broj, na primjer 1200,50.'); } if (tel && !TEL.test(tel)) { f.tel.focus(); return greska('Upiši broj telefona, na primjer 065 123 456.'); }
    const y = { ...(x.id ? faktura(x.id) : { id: noviId(), dan: danasIso(), poslano: {} }), firma: ime || x.naziv || `Faktura od ${dmy(danasIso())}`, broj: f.broj.value.trim(), iznos: iz, datum: f.datum.value, rok: f.rok.value, slike: fakSad.slike }; delete y.provjeri; const ista = istaFaktura(y); if (ista && f.dataset.ista !== ista.id) { f.dataset.ista = ista.id; return greska(`Ova faktura izgleda već upisana: ${opisIste(ista)} Ako je ipak druga, dodirni još jednom „${nova ? 'Sačuvaj i pošalji na plaćanje' : 'Sačuvaj'}“.`.replace(/&amp;/g, '&')); }
    if (iz && y.uplate && uplaceno(y) > iz) { f.iznos.focus(); return greska('Iznos je manji od onoga što je već uplaćeno.'); }
    izmjena(() => { delete S.fakNacrt; S.fakture = (S.fakture || []).filter(q => q.id !== y.id).concat(y); if (ime) S.firme = (S.firme || []).filter(q => q.ime !== ime).concat({ ime, kontakt: f.ime.value.trim(), tel }).sort(poImenu); }); zatvori(); tab = 'fakture'; render(); formaSaljiFakturu(y.id);
  });
  const f = dlg.querySelector('form'); fakSad = { x, slike };
  f.firma.oninput = () => { const o = (S.firme || []).find(q => q.ime.toLowerCase() === f.firma.value.trim().toLowerCase()); if (o) { f.firma.value = o.ime; if (!f.ime.value) f.ime.value = o.kontakt || ''; if (!f.tel.value) f.tel.value = o.tel || ''; } };
}
let fakSad = null;
const fakUpisano = () => { const f = dlg.open && dlg.querySelector('form.fkt'); return f ? { id: fakSad.x.id, naziv: fakSad.x.naziv, firma: f.firma.value, broj: f.broj.value, iznos: f.iznos.value, datum: f.datum.value, rok: f.rok.value, kontakt: f.ime.value, tel: f.tel.value, slike: fakSad.slike } : null; };
/* Stigle su slike strana: iz kamere, galerije, PDF-a ili podijeljene iz Vibera */
self.stiglaFaktura = (ids, ok, ime = '', podijeljena = false) => {
  const naziv = /^\d*$|^(img|image|photo|slika)?[-_\d ]*$/i.test(ime.replace(/\.\w{2,4}$/, '')) ? '' : ime.replace(/\.\w{2,4}$/, '').replace(/_+/g, ' ').trim().slice(0, 80);
  vani = 0; if (!ok || !ids.length) return dlg.open && dlg.querySelector('form.fkt') ? greska('Fajl se ne može otvoriti. Pokušaj ponovo ili uslikaj fakturu.') : toast('Faktura se ne može otvoriti. Pokušaj ponovo ili je uslikaj.');
  if (podijeljena) { // iz PDF čitača, Vibera ili maila: upiše se odmah, a ostalo se može dopisati i kasnije
    const id = noviId(); izmjena(() => { S.fakture = (S.fakture || []).concat({ id, dan: danasIso(), poslano: {}, firma: naziv || `Faktura od ${dmy(danasIso())}`, broj: '', iznos: null, slike: ids }); }); procitajSamo(id);
    return cimMoze(() => { izObavjestenja('fakture'); formaSaljiFakturu(id); toast('Faktura je upisana.'); });
  }
  const dodaj = () => { const x = fakUpisano() || S.fakNacrt || {}; if (tab !== 'fakture') { tab = 'fakture'; grupa = 'novac'; cur = { ...T }; render(); } formaFaktura({ ...x, naziv: x.naziv || naziv, slike: [...(x.slike || []), ...ids] }); S.fakNacrt = fakUpisano(); save(); procitajUObrazac(); };
  if (dlg.open && dlg.querySelector('form.fkt,.fkn')) dodaj(); else cimMoze(dodaj);
};
/* Čitanje sa slike popunjava samo ono što je prazno */
const citajFakturu = slike => Faktura.citaj(slike, (S.firme || []).map(x => x.ime), self.FIRMA || '');
async function procitajSamo(id) {
  let r; try { r = await citajFakturu(faktura(id).slike); } catch (e) { return; }
  const f = faktura(id); if (!f || f.broj || f.iznos != null || !(r.iznos || r.broj || r.firma)) return;
  const prije = dlg.open && dlg.querySelector(`.fsl[data-id="${id}"]`);
  izmjena(() => { Object.assign(f, { broj: r.broj, iznos: r.iznos, datum: r.datum, rok: r.rok, provjeri: true }); if (r.firma) f.firma = r.firma; }); if (prije) formaSaljiFakturu(id);
}
async function procitajUObrazac() {
  const f = dlg.querySelector('form.fkt'), c = f && f.querySelector('.cit'); if (!c || f.iznos.value.trim()) return; c.textContent = 'Čitam fakturu…'; let r;
  try { r = await citajFakturu(fakSad.slike); } catch (e) { if (f.isConnected) c.textContent = ''; return; } if (!f.isConnected) return;
  let n = 0; for (const [p, v] of [['firma', r.firma], ['broj', r.broj], ['datum', r.datum], ['rok', r.rok], ['iznos', r.iznos ? money(r.iznos) : '']]) if (v && !f[p].value.trim()) { f[p].value = v; n++; } if (f.firma.value) f.firma.oninput();
  c.textContent = r.eur ? 'Iznos na fakturi je u eurima, pa ga upiši sam.' : n ? `Popunjeno je sa slike fakture. ${r.iznos ? 'Provjeri, posebno iznos.' : 'Iznos nije sigurno pročitan, pa ga upiši.'}` : 'Podaci se ne mogu pročitati sa slike, pa ih upiši.'; S.fakNacrt = fakUpisano(); save();
}
function formaDugovi() {
  const l = dugovi(), V = esc(S.valuta);
  otvori(`<div class="f mjk"><div><h2>Dug po firmama</h2><p class="num">Ukupno: <b>${iznos(r2(l.reduce((z, x) => z + x.dug, 0)))} ${V}</b></p></div><div class="gr">${l.map((x, i) => `<div class="li"><button class="who num" data-a="karticafirme" data-v="${i}"><span class="g"><b>${esc(x.ime)}</b><small>${x.n ? rijec(x.n, 'neplaćena faktura', 'neplaćene fakture', 'neplaćenih faktura') : 'sve plaćeno'}${x.bez ? `, bez iznosa: ${x.bez}` : ''}</small></span><b>${iznos(x.dug)} ${V}</b></button></div>`).join('')}</div><button class="pri dno" data-a="zatvori">Zatvori</button></div>`);
}
function formaKarticaFirme(ime) {
  const l = stavkeFirme(ime), z = p => r2(l.reduce((a, x) => a + x[p], 0)), V = esc(S.valuta), bez = (S.fakture || []).filter(f => f.firma === ime && f.iznos == null).length;
  otvori(`<div class="f mjk kfi"><div><h2>${esc(ime)}</h2><p class="m">Iznosi su u ${V}</p></div>${l.length ? `<div class="num">${l.map(x => `<div class="kst"><span>${dmy(x.dan)}</span><span>${esc(x.opis)}</span><b>${x.upl ? '−' : ''}${iznos(x.upl || x.fak)}</b><small>dug poslije: ${iznos(x.dug)}</small></div>`).join('')}</div>` : '<p class="m">Nema faktura s upisanim iznosom.</p>'}${bez ? `<p class="bad">Bez upisanog iznosa: ${bez}</p>` : ''}
    <dl class="uk num"><dt>Fakturisano</dt><dd>${iznos(z('fak'))}</dd><dt>Plaćeno</dt><dd>${iznos(z('upl'))}</dd><dt><b>Dug</b></dt><dd><b>${iznos(r2(z('fak') - z('upl')))}</b></dd></dl><div class="row dno"><button data-a="dugovi">Nazad</button><button class="pri" data-a="zatvori">Zatvori</button></div></div>`);
}
function formaUplata(id) {
  const f = faktura(id), V = esc(S.valuta);
  otvori(`<form class="upl" novalidate><div><h2>Djelimična uplata</h2><p class="num">${esc(nazivFakture(f))}<br>Ostalo duga: <b>${money(ostaloDuga(f))} ${V}</b></p></div>${(f.uplate || []).length ? `<div class="num">${f.uplate.map((u, i) => `<div class="kst"><span>${dmy(u.dan)}</span><span></span><b>${money(u.iznos)}</b><button type="button" data-a="brisiuplatu" data-id="${id}" data-v="${i}" aria-label="Obriši uplatu od ${dmy(u.dan)}">Obriši</button></div>`).join('')}</div>` : ''}<label>Uplaćeno (${V})<input name="iznos" inputmode="decimal" autocomplete="off"></label><label>Datum uplate<input name="dan" type="date" max="${danasIso()}" value="${danasIso()}"></label><p class="bad" role="alert"></p><div class="row"><button type="button" data-a="faktura" data-id="${id}">Nazad</button><button class="pri">Sačuvaj</button></div></form>`, q => {
    const n = broj(q.iznos.value), o = ostaloDuga(f); if (!n) { q.iznos.focus(); return greska('Upiši iznos kao broj, na primjer 500.'); } if (n > o) { q.iznos.focus(); return greska(`Uplata je veća od duga. Ostalo je ${money(o)} ${S.valuta}.`); } if (!ISO.test(q.dan.value) || q.dan.value > danasIso()) { q.dan.focus(); return greska('Izaberi datum uplate.'); }
    izmjena(() => { f.uplate = (f.uplate || []).concat({ dan: q.dan.value, iznos: n }).sort((a, b) => a.dan < b.dan ? -1 : 1); if (!ostaloDuga(f)) f.placeno = q.dan.value; }); if (f.placeno) { zvuk('da'); formaJaviFirmi(id); } else formaSaljiFakturu(id);
  });
}
/* Ime i broj s dugmetom za imenik; r: dodatak imenu polja kad ih je više */
const poljaKontakta = (r, ime, tel) => `<label>Ime i prezime<input name="ime${r}" maxlength="60" autocomplete="off" autocapitalize="words" value="${esc(ime || '')}"></label><label>Broj telefona<input name="tel${r}" type="tel" maxlength="30" autocomplete="off" value="${esc(tel || '')}"></label><label data-nk="${r}" hidden>Nađeno u imeniku<select></select></label>${N && N.contacts && !JAVNA ? `<button type="button" data-a="nadjibroj" data-v="${r}">Nađi broj u imeniku</button>` : ''}`;
let trazimBroj = null; // šta uraditi s imenikom kad stigne
function slicni(ime, svi) {
  const w = rijeci(ime), l = izImenika(ime, svi.map(k => ({ ...k, r: rijeci(k.ime) }))); if (l.length || !w.length) return l;
  return svi.filter(k => { const q = rijeci(k.ime); return TEL.test(k.broj) && w.every(x => q.some(y => y.startsWith(x))); }).slice(0, 30).map(k => ({ ime: k.ime, broj: k.broj }));
}
function formaPlatioci(poslije) {
  const l = platioci();
  otvori(`<form class="plt" novalidate><div><h2>Kome šaljem na plaćanje</h2><p class="m">Broj je potreban da podsjetnik otvori pravi razgovor.</p></div>${[0, 1].map(i => `<fieldset class="nk"><legend>${i + 1}. osoba</legend>${poljaKontakta(i, (l[i] || {}).ime, (l[i] || {}).tel)}</fieldset>`).join('')}<p class="bad" role="alert"></p><div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const n = [0, 1].map(i => ({ ime: cistoIme(f['ime' + i].value), tel: f['tel' + i].value.trim() })); if (!n[0].ime) { f.ime0.focus(); return greska('Upiši bar jedno ime.'); }
    for (const i of [0, 1]) if (n[i].tel && !TEL.test(n[i].tel)) { f['tel' + i].focus(); return greska('Upiši broj telefona, na primjer 065 123 456.'); }
    izmjena(() => { S.platioci = n.filter(x => x.ime); }); zatvori(); if (poslije) poslije();
  });
}
function formaSaljiFakturu(id) {
  const f = faktura(id); if (!f) return; const pl = platioci(), p = poslata(f), y = dlg.open && dlg.querySelector('.fsl') ? dlg.scrollTop : 0;
  otvori(`<div class="f fsl" data-id="${id}"><div><h2>${esc(f.firma)}</h2><p class="m num">${[f.broj && `br. ${esc(f.broj)}`, f.iznos && `${iznos(f.iznos)} ${esc(S.valuta)}`, uplaceno(f) && !f.placeno && `ostalo duga ${iznos(ostaloDuga(f))} ${esc(S.valuta)}`, `upisana ${dmy(f.dan)}`, f.rok && !f.provjeri && `rok ${dmy(f.rok)}`, rijec(f.slike.length, 'strana', 'strane', 'strana')].filter(Boolean).join(', ')}</p></div>
    ${!f.placeno && istaFaktura(f) ? `<div class="note"><p class="num"><b>Pazi, možda je ista faktura već upisana:</b> ${opisIste(istaFaktura(f))}</p><button data-a="faktura" data-id="${istaFaktura(f).id}">Pogledaj tu fakturu</button></div>` : ''}${f.provjeri ? `<div class="note"><p>Podaci su pročitani sa slike. Dok ih ne potvrdiš, iznos i rok ne idu u poruku.</p><button data-a="fakizmijeni" data-id="${id}">Provjeri podatke</button></div>` : ''}${pl.length ? '' : '<p class="note">Prvo upiši kome šalješ fakture na plaćanje.</p>'}${pl.map((o, i) => { const d = (f.poslano || {})[i]; return `<div class="nk"><b>${esc(o.ime)}</b><p class="m num">${d ? `Poslana ${dmy(d)} ✓` : 'Još nije poslana'}</p>${f.placeno ? '' : `${d ? `<button class="pri vb" data-a="fakpodsjeti" data-id="${id}" data-v="${i}" aria-label="Podsjeti na Viberu: ${esc(o.ime)}">${VB}Podsjeti na Viberu</button>` : ''}<button class="vb${d ? '' : ' pri'}" data-a="faksalji" data-id="${id}" data-v="${i}" aria-label="Pošalji sliku na Viber: ${esc(o.ime)}">${VB}${d ? 'Pošalji sliku ponovo' : 'Pošalji sliku na Viber'}</button>`}</div>`; }).join('')}
    ${f.placeno ? `<p>Plaćena ${dmy(f.placeno)}</p>` : `<p class="m">U Viberu izaberi osobu i potvrdi. Tekst poruke je kopiran, pa ga možeš zalijepiti uz sliku.${f.podsjeceno ? `<br>Zadnji podsjetnik: ${dmy(f.podsjeceno)}` : ''}</p><button data-a="fakplacena" data-id="${id}">Plaćena je</button>${f.iznos ? `<button data-a="uplata" data-id="${id}">Djelimična uplata</button>` : ''}`}${f.placeno ? `<button data-a="fakfirmi" data-id="${id}">Javi firmi da je plaćena</button><button data-a="faknijeplacena" data-id="${id}">Ipak nije plaćena</button>` : ''}
    <div class="row"><button data-a="fakpogledaj" data-id="${id}">Pogledaj</button><button data-a="fakizmijeni" data-id="${id}">Izmijeni</button></div><button data-a="platioci" data-id="${id}">Kome šaljem na plaćanje</button><button class="dno" data-a="zatvori">Zatvori</button></div>`); dlg.scrollTop = y;
}
function formaJaviFirmi(id) {
  const f = faktura(id), o = firma(f);
  otvori(`<form class="jfi" novalidate><div><h2>Javi firmi da je plaćeno</h2><p class="m">${esc(f.firma)}${o.kontakt ? `, ${esc(o.kontakt)}` : ''}${o.tel ? `, <span class="num">${esc(o.tel)}</span>` : '. Broj nije upisan, pa u Viberu sam izaberi osobu.'}</p></div><label>Poruka<textarea name="t" rows="6" maxlength="1000" autocapitalize="sentences">${esc(porukaFirmi(f))}</textarea></label><p class="bad" role="alert"></p>
    <button class="pri vb" value="v">${VB}Pošalji na Viber</button>${N && N.whatsapp ? `<button class="vb wa" value="w">${WA}Pošalji na WhatsApp</button>` : ''}<button type="button" data-a="zatvori">Kasnije</button></form>`, (q, d) => {
    const t = q.t.value.trim(); if (!t) { q.t.focus(); return greska('Upiši poruku.'); } if (!N || !N.viber) return;
    if (d === 'w') { if (!(o.tel ? drugaApp().whatsappTo(medju(o.tel), t) : drugaApp().whatsapp(t))) { vani = 0; return greska('WhatsApp nije instaliran na ovom telefonu.'); } } else if (o.tel) drugaApp().viberTo(medju(o.tel), t); else drugaApp().viber(t);
    izmjena(() => { faktura(id).javljeno = danasIso(); }); zatvori();
  });
}
self.otvoriFakturu = id => cimMoze(() => { izObavjestenja('fakture'); if (faktura(id)) formaSaljiFakturu(id); });
/* ---- Moja kilometraža: za svaki dan kad je korisnik na poslu. Putanja: {dom: km od kuće do restorana, krug: km do kraja gradilišta, ture: koliko puta dnevno, jednom: [{ime, km, po}] = jednom sedmično, a s po:true samo kad se označi}.
   Početna je iz build.sh (RUTA), izmijenjena je S.ruta. ja: id radnika koji je korisnik. voznje: {'2026-12-29':[0,1]} = tog dana je išao na tu sedmičnu vožnju.
   Sedmična vožnja koja nije označena računa se u svaku sedmicu u kojoj je radio, a u dan tek kad se označi. ---- */
const ruta = () => { const p = JAVNA ? null : self.RUTA || null, s = S.ruta; return s && Array.isArray(s.jednom) ? { ...s, jednom: [...s.jednom, ...(p ? p.jednom.slice(s.jednom.length) : [])] } : p; }; // nova putovanja iz build.sh dodaju se na kraj
const jaSam = () => { const r = S.radnici.find(x => x.id === S.ja); if (r) return r; const a = rijeci(self.AUTOR || ''); return S.radnici.find(x => { const w = rijeci(x.ime); return !x.arhiva && w.length > 1 && w.every(q => a.includes(q)); }) || null; };
const pomjeri = (d, n) => { const x = new Date(+d.slice(0, 4), d.slice(5, 7) - 1, +d.slice(8) + n); return iso(x.getFullYear(), x.getMonth(), x.getDate()); };
const ponedjeljak = d => pomjeri(d, -((new Date(+d.slice(0, 4), d.slice(5, 7) - 1, +d.slice(8)).getDay() + 6) % 7));
/* Mjerenje lokacijom (Voznja.java): S.gps čuva završene dane {dan: {km, rupa: minuta bez mjerenja od 5 do 21 h}}, a današnji se čita uživo */
const gpsStanje = () => { try { return N && N.gps && !JAVNA ? JSON.parse(N.gps()) : null; } catch (e) { return null; } };
let gpsDanas = null;
function citajGps() {
  const g = gpsStanje(), d = danasIso(); gpsDanas = g && g.dani && g.dani[d] || null; if (!g || !g.dani) return g;
  let novo = false; for (const x in g.dani) if (x < d) { const a = (S.gps || {})[x], b = g.dani[x]; if (!a || a.km !== b.km || a.rupa !== b.rupa) { (S.gps = S.gps || {})[x] = b; novo = true; } } if (novo) save(); return g;
}
/* Dan je izmjeren ako lokacija nije radila najviše sat vremena; inače se računa iz putanje, osim kad je i tako izmjereno više */
const izmjeren = (d, racun) => { const g = d === danasIso() ? gpsDanas : (S.gps || {})[d]; return g && (g.rupa <= 60 || g.km > racun) ? g.km : null; };
/* [{d: dan, km, sed: km sedmičnih vožnji koje nisu označene ni za jedan dan}] */
function vozio() {
  const r = jaSam(), p = ruta(); if (!r || !p) return [];
  const izmj = r.fiksno == null ? [] : [...Object.keys(S.gps || {}), danasIso()].filter(d => izmjeren(d, 0) >= 1); // ko je na fiksnoj plati nije u šihterici, pa važe i dani s izmjerenim putem
  const l = [...new Set([...Object.keys(S.mjeseci).flatMap(k => daniTu(r.id, k).map(d => `${k}-${String(d).padStart(2, '0')}`)), ...izmj])].filter(d => d <= danasIso()).sort(), radio = new Set(l), sed = {};
  const spava = d => { const k = d.slice(0, 7), n = +d.slice(8); return !!([...ranije(r.id, k), { ...putnik(r.id, k), do: 31 }].find(s => n <= s.do) || {}).spava; };
  const v = l.map(d => {
    const j = pomjeri(d, -1), oz = ((S.voznje || {})[d] || []).filter(i => p.jednom[i]), w = ponedjeljak(d); (sed[w] = sed[w] || { prvi: d, oz: new Set() }); oz.forEach(i => sed[w].oz.add(i));
    const km = (spava(d) && radio.has(j) && spava(j) ? 0 : 2 * p.dom) + 2 * p.krug * p.ture + oz.reduce((z, i) => z + 2 * p.jednom[i].km, 0), g = izmjeren(d, km); if (g != null) sed[w].mj = true; // izmjerena vožnja je već u zbiru
    return { d, w, sed: 0, mj: g != null, km: g != null ? g : km };
  });
  for (const x of v) if (sed[x.w].prvi === x.d && !sed[x.w].mj) x.sed = p.jednom.reduce((z, q, i) => z + (q.po || sed[x.w].oz.has(i) ? 0 : 2 * q.km), 0);
  return v;
}
const zbirKm = f => vozio().filter(f).reduce((z, x) => z + x.km + x.sed, 0);
const KM = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.') + '\u00a0km';
function kilometraza() {
  citajGps(); const d = danasIso(), w = ponedjeljak(d), v = vozio(), z = f => v.filter(f).reduce((a, x) => a + x.km + x.sed, 0), sad = v.find(x => x.d === d);
  return { danas: sad ? sad.km : null, mjeri: !!(sad && sad.mj), sedmica: z(x => x.w === w), mjesec: z(x => x.d.slice(0, 7) === d.slice(0, 7)), godina: z(x => x.d.slice(0, 4) === d.slice(0, 4)) };
}
function redKm() {
  if (!ruta() || !S.radnici.length) return ''; if (!jaSam()) return '<button class="kmt" data-a="km" data-f="pkm">Moja kilometraža: izaberi sebe</button>';
  const k = kilometraza(); return `<button class="kmt num" data-a="km" data-f="pkm" aria-label="Moja kilometraža"><span>Danas <b>${k.danas == null ? '–' : KM(k.danas)}</b></span><span>Sedmica <b>${KM(k.sedmica)}</b></span><span>Mjesec <b>${KM(k.mjesec)}</b></span><span>Godina <b>${KM(k.godina)}</b></span></button>`;
}
function gpsDio(k, vise) {
  const g = gpsStanje(); if (!g || !('ukljuceno' in g)) return ''; const da = g.ukljuceno && g.dozvola;
  return `<div class="${vise ? 'sec' : 'nk'}">${vise ? '<h2>Kilometraža lokacijom</h2>' : '<b>Precizno mjerenje lokacijom</b>'}<p class="m">${!da ? 'Telefon sam mjeri koliko si prešao. Dok je ovo isključeno, kilometri se računaju iz putanje.' : !g.lokacija ? k.mjeri ? 'Lokacija je sada ugašena. Uključi je kad kreneš autom.' : 'Lokacija na telefonu je isključena, pa se kilometri računaju iz putanje.' : !g.radi ? 'Uključeno, mjerenje kreće za koji trenutak.' : k.danas == null ? 'Mjeri se. U zbir ulaze samo dani kad si označen da si na poslu.' : k.mjeri ? 'Mjeri se. „Danas“ je ono što si do sada prešao.' : 'Mjeri se, ali danas lokacija nije radila cijeli dan, pa se današnji kilometri računaju iz putanje.'}</p>${da && g.bluetooth ? `<label>Moj auto na Bluetoothu<select data-gpsauto>${opcija(g.auto, '', g.uredjaji.length ? 'Nije izabran' : 'Nema uparenih uređaja')}${g.uredjaji.map(x => opcija(g.auto, x.adresa, x.ime)).join('')}</select></label><p class="m">Kad se telefon spoji na auto, a lokacija je ugašena, stiže obavještenje da je uključiš. Dok nisi u autu, lokacija može biti ugašena.</p>` : da ? '<p class="note">Da bi stiglo obavještenje kad se spojiš na auto, dozvoli „Uređaji u blizini“.</p><button type="button" data-a="gpspostavke" data-v="1">Dozvoli Bluetooth</button>' : ''}${da && !g.uvijek ? '<p class="note">Da mjeri i poslije gašenja telefona, u dozvolama za lokaciju izaberi „Dozvoli uvijek“.</p><button type="button" data-a="gpspostavke" data-v="1">Otvori dozvole</button>' : ''}${da && !g.lokacija ? '<button type="button" class="pri" data-a="gpspostavke">Uključi lokaciju na telefonu</button>' : ''}<button type="button" data-a="gps" data-v="${da ? '' : '1'}">${da ? 'Isključi mjerenje' : 'Uključi mjerenje'}</button></div>`;
}
document.addEventListener('change', e => { if (e.target.name === 'stkad') izmjena(() => { if (e.target.value === '7') S.stanjaKad = '7'; else delete S.stanjaKad; }); });
document.addEventListener('change', e => { if (e.target.matches('[data-gpsauto]')) { N.gpsCar(e.target.value); toast(e.target.value ? 'Auto je izabran.' : 'Auto nije izabran.'); } });
self.stiglaLokacija = ok => { if ((tab === 'pocetna' || tab === 'vise') && !dlg.open) { render(); if (!ok) toast('Lokacija nije dozvoljena. Dozvoli je u postavkama telefona.'); } if (dlg.open && dlg.querySelector('.kmf')) { const y = dlg.scrollTop; if (!dlg.querySelector('details').open) formaKm(); dlg.scrollTop = y; if (!ok) greska('Lokacija nije dozvoljena. Dozvoli je u postavkama telefona, pa pokušaj ponovo.'); } };
function formaKm() {
  const p = ruta(), r = jaSam(), k = kilometraza(), d = danasIso(), oz = (S.voznje || {})[d] || [];
  otvori(`<form class="kmf" novalidate><div><h2>Moja kilometraža</h2>${r ? `<p class="m">Računa se za svaki dan kad je na poslu: <b>${esc(r.ime)}</b></p>` : ''}</div>
    ${r ? `<table class="num"><tbody>${[['Danas', k.danas], ['Ova sedmica', k.sedmica], [`${MJ[T.m]}`, k.mjesec], [`${T.y}. godina`, k.godina]].map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b == null ? 'nisi na poslu' : KM(b)}</td></tr>`).join('')}</tbody></table>
    ${k.danas == null || k.mjeri ? '' : `<div><h3>Putovanja danas</h3><div class="rds">${p.jednom.map((q, i) => `<div class="rd"><button type="button" class="who" role="checkbox" aria-checked="${oz.includes(i)}" data-a="voznja" data-v="${i}" data-f="vz${i}"><span class="box"></span><span class="g">${esc(q.ime)}<small class="num">${KM(2 * q.km)} tamo i nazad</small></span></button></div>`).join('')}</div></div>`}<p class="m">${p.jednom.some(q => !q.po) ? `${p.jednom.filter(q => !q.po).map(q => esc(q.ime)).join(' i ')}: i kad ne označiš, računa se jednom u svaku sedmicu u kojoj si radio.` : ''}${p.jednom.some(q => q.po) ? ' Ostalo se računa samo kad označiš.' : ''}</p>${gpsDio(k)}` : ''}
    <details${r ? '' : ' open'}><summary>Putanja i dužine</summary><div class="kmp"><label>Ja sam<select name="ja"><option value="">Izaberi sebe</option>${S.radnici.filter(x => !x.arhiva || (r && x.id === r.id)).sort(poImenu).map(x => opcija(r ? r.id : '', x.id, x.ime)).join('')}</select></label>
    <label>Od kuće do restorana, km<input name="dom" inputmode="decimal" autocomplete="off" value="${fmt(p.dom)}"></label><label>Od restorana do kraja gradilišta, km<input name="krug" inputmode="decimal" autocomplete="off" value="${fmt(p.krug)}"></label><label>Koliko puta dnevno na gradilište<input name="ture" inputmode="numeric" autocomplete="off" value="${p.ture}"></label>
    ${p.jednom.map((q, i) => `<label>${esc(q.ime)}, ${q.po ? 'kad označiš' : 'jednom sedmično'}, km<input name="j${i}" inputmode="decimal" autocomplete="off" value="${fmt(q.km)}"></label>`).join('')}<p class="m">Sve dužine su u jednom pravcu. Izmjena važi i za ranije dane.</p></div></details>
    <p class="bad" role="alert"></p><div class="row dno"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const n = {}; for (const x of ['dom', 'krug', 'ture', ...p.jednom.map((_, i) => 'j' + i)]) { n[x] = f[x].value.trim() === '' ? NaN : broj(f[x].value); if (!(n[x] >= 0 && n[x] <= 2000)) { f.querySelector('details').open = true; f[x].focus(); return greska('Upiši broj kilometara, na primjer 93.'); } }
    if (!Number.isInteger(n.ture) || n.ture > 20) { f.querySelector('details').open = true; f.ture.focus(); return greska('Upiši koliko puta dnevno, na primjer 2.'); }
    if (!f.ja.value) { f.querySelector('details').open = true; f.ja.focus(); return greska('Izaberi sebe na spisku.'); }
    izmjena(() => { S.ja = f.ja.value; S.ruta = { dom: n.dom, krug: n.krug, ture: n.ture, jednom: p.jednom.map((q, i) => ({ ...q, km: n['j' + i] })) }; }); zatvori();
  });
}
/* Brza pošta: otvara brojčanik s brojem, a adresa firme stoji na ekranu da se pročita dok se razgovara. Početna adresa je iz build.sh (FIRMA). */
const POSTA = '1331', adresaPoste = () => S.posta == null ? self.FIRMA || '' : S.posta;
function formaPosta(id) {
  const a = adresaPoste();
  otvori(`<form class="pos" novalidate><div><h2>Brza pošta EuroExpress</h2><p>Pozovi ${POSTA} i reci da dođu po pošiljku.</p></div><label>Šalje se na adresu<textarea name="a" rows="3" maxlength="300" autocapitalize="words">${esc(a)}</textarea></label>
    ${N && N.dial ? `<button class="pri">Pozovi ${POSTA}</button>` : ''}<button type="button" data-a="produzi" data-id="${id}">Nazad</button></form>`, () => { cuvaj(); drugaApp().dial(POSTA); });
  const f = dlg.querySelector('form'), cuvaj = () => { const t = f.a.value.trim(); if (t !== adresaPoste()) { S.posta = t; save(); } };
  naZatvaranje = cuvaj; f.a.onchange = cuvaj;
}
/* Kartice na dnu: Početna i kartice cjeline, a izvan cjelina prečice na druge cjeline */
function dnoKartice() {
  const k = (a, v, t, ik, on, kl = '', g = '') => `<button data-a="${a}" data-v="${v}" data-f="t${v}"${g ? ` data-g="${g}"` : ''} class="${kl}${on ? ' on' : ''}"${on ? ' aria-current="page"' : ''}>${ik ? ikona(IK[ik]) : ''}<span>${t}</span></button>`, doma = k('tab', 'pocetna', 'Početna', 'pocetna');
  if (tab === 'info' && stavkeSve().length) return doma + k('infoIdi', '', esc(PUT()), 'info', !['mat', 'rad', 'rec'].includes(infoDio())) + k('infoIdi', 'mat', 'Materijali', 'mat', infoDio() === 'mat') + k('infoIdi', 'rad', 'Radovi', 'rad', infoDio() === 'rad') + k('infoIdi', 'rec', 'Beton', 'rec', infoDio() === 'rec');
  if (!GRUPE[grupa]) return doma + k('tab', 'dan', 'Šihterica', 'spisak', false, '', 'sihterica') + k('tab', 'kes', 'Novac', 'kes', false, '', 'novac') + k('tab', 'info', esc(PUT()), 'info', tab === 'info') + k('tab', 'gorivo', 'Mašine', 'vozila', false, '', 'masine');
  return doma + GRUPE[grupa].filter(v => v !== 'fakture').map(v => v === 'dan' ? `<button data-a="tab" data-v="dan" data-f="tdan" aria-label="${DANAS()}" class="dn${tab === v ? ' on' : ''}"${tab === v ? ' aria-current="page"' : ''}>${DANAS().split(' ').map(x => `<span>${x}</span>`).join('')}</button>` : k('tab', v, NAZIVI[v], v, tab === v || (v === 'troskovi' && tab === 'fakture'))).join('');
}
const DANAS = () => { const d = DAN[new Date(T.y, T.m, T.d).getDay()]; return `${d[0].toUpperCase()}${d.slice(1)}, ${T.d}.${T.m + 1}.`; };
/* Karta u pozadini: svaki ekran gleda svoj dio terena, pa se pri prelasku vidi kako klizi */
const KUDA = { pocetna: [0, 0], dan: [-15, -12], spisak: [-5, -17], mjesec: [9, -15], dnevnik: [17, -8], kes: [16, 9], troskovi: [7, 16], fakture: [0, 10], gorivo: [-10, 16], vozila: [-17, 6], kvarovi: [-16, -3], todo: [12, 2], info: [-8, 5], vise: [4, -7] };
function karta() { const [x, y] = KUDA[tab] || [0, 0], k = infoPod ? [...infoPod].reduce((a, c) => a + c.charCodeAt(0), 0) % 5 * 5 - 10 : 0, d = document.documentElement.style; d.setProperty('--px', `${x + k * .8}vw`); d.setProperty('--py', `${y - k}vh`); }
function render() { crtajEkran(); crtajSkice(); }
function crtajEkran() {
  sacuvajDanas(); if (tab !== 'spisak') nadjiR = '';
  tema(); document.documentElement.style.setProperty('--sl', parseFloat(getComputedStyle(document.body).fontSize) / 17 || 1); // koliko telefon uvećava slova; 17px je veličina iz index.html
  if (tab !== 'info') infoPod = null;
  const fokus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.f : null;
  const poDanu = tab === 'dan', dt = new Date(cur.y, cur.m, cur.d);
  if (tab === 'pocetna') cur = { ...T };
  if (!(GRUPE[grupa] || []).includes(tab)) grupa = Object.keys(GRUPE).find(g => GRUPE[g].includes(tab)) || '';
  const novac = grupa === 'novac'; if (uNovcu && !novac) vidi = false; uNovcu = novac; // Mjesec je i u Šihterici: tamo je otvoren, a iznosi su sakriveni
  document.body.className = tab === 'pocetna' ? 'poc' : ''; karta();
  $('#top').className = poDanu ? 'zuto' : '';
  $('#top').innerHTML = `<div class="w">${tab === 'pocetna' ? `<button class="zup" data-a="tab" data-v="vise" data-f="pvise" aria-label="Podešavanja">${ZUPC}</button><div class="t"><h1 class="logo"><img src="ikona.svg" alt="">GRADILO</h1><span>${DANAS()}${T.y}.</span></div>` : tab === 'info' ? `${infoPod ? '<button data-a="infoNazad" data-f="p-" aria-label="Nazad">‹</button>' : '<i></i>'}<div class="t"><h1>${esc(infoNaslov()[0])}</h1><span>${esc(infoNaslov()[1])}</span></div>` : tab === 'vise' ? '<i></i><h1 class="t">Podešavanja</h1>' : tab === 'todo' ? `<i></i><div class="t"><h1>TO DO</h1><span>${DAN[new Date(T.y, T.m, T.d).getDay()]}, ${T.d}.${T.m + 1}.${T.y}.</span></div>` : `<button data-a="pomak" data-v="-1" data-f="p-" aria-label="${poDanu ? 'Prethodni dan' : 'Prethodni mjesec'}">‹</button>
    <div class="t">${poDanu ? `<h1>${cur.d}. ${MJ[cur.m].toLowerCase()} ${cur.y}.</h1><span>${isT() ? 'danas, ' : ''}${DAN[dt.getDay()]}</span>` : `<h1>${naziv(mk())}.</h1><span>${{ spisak: traze ? 'ko traži posao' : 'spisak radnika', mjesec: 'pregled mjeseca', troskovi: 'troškovi', fakture: 'žiralno, fakture saradnika', kes: 'keš za preuzimanje', dnevnik: 'dnevnik radova', gorivo: 'gorivo', kvarovi: 'kvarovi', vozila: 'vozila i mašine' }[tab]}</span>`}</div>
    <button data-a="pomak" data-v="1" data-f="p+" aria-label="${poDanu ? 'Sljedeći dan' : 'Sljedeći mjesec'}">›</button>`}${zvonce()}</div>`;
  if (poDanu) doba = kojeDoba();
  $('#nav').innerHTML = tab === 'pocetna' ? '' : dnoKartice();
  if (tab === 'pocetna') pocetnaSad = vPocetna();
  app.innerHTML = (novac && !vidi ? vNovacZakljucan : { pocetna: vPocetna, dan: vDan, todo: vZadaci, spisak: vSpisak, troskovi: () => vrstaTroska() + vTroskovi(), fakture: vFakture, mjesec: vMjesec, kes: vKes, dnevnik: vDnevnik, gorivo: vGorivo, vozila: vVozila, kvarovi: vKvarovi, info: vInfo, vise: vVise }[tab])() +
    (!['pocetna', 'vise'].includes(tab) || (!S.slika && !S.potpis && !self.AUTOR) ? '' : `<div class="sig">${S.slika ? `<img src="${esc(S.slika)}" alt="Potpis: ${esc(S.potpis)}">` : `<b>${esc(S.potpis)}</b>`}${self.AUTOR ? `<small class="autor">${esc(self.AUTOR)}</small>` : ''}</div>`);
  { const g = app.querySelector('.pri:not(.vb)'); if (g) g.classList.add('glavno'); } // jedina žuta: prva i glavna akcija na ekranu
  const gl = app.querySelector('.sir2,.pri:not(.dno)'); if (gl) gl.classList.add('glavno'); filterR(); // stalni odsjaj ima samo glavno dugme ekrana
  if (self.crtajKorak) crtajKorak(); if (self.crtajLenjir) { crtajLenjir(); crtajKompas(); } if (self.uklopiPocetnu) uklopiPocetnu();
  if (fokus) { const e = document.querySelector(`[data-f="${CSS.escape(fokus)}"]`); if (e) { e.focus({ preventScroll: true }); if (/^text/.test(e.type)) e.setSelectionRange(e.value.length, e.value.length); } }
}

/* Svi iznosi su sakriveni do otiska ili šifre, i ponovo kad aplikacija ode s ekrana.
   Na ekranu se iznos ispisuje samo kroz iznos/iznosC/iznosS, a radnje iz ZAKLJUCANO traže otključavanje. */
let vidi = false, uNovcu = false, pocetnaSad = '';
const TACKE = '•••', iznos = n => vidi ? money(n) : TACKE, iznosC = n => vidi ? cijeli(n) : TACKE, iznosS = n => vidi ? fsat(n) : TACKE;
/* Sklopivi dijelovi ekrana: šta je korisnik otvorio ili zatvorio pamti se dok je aplikacija otvorena. Sadržaj je uvijek u stranici, samo sakriven. */
const vodiZadnji = {}, rasklop = new Map(), jeOtv = (k, od = false) => rasklop.has(k) ? rasklop.get(k) : od;
const skl = (k, html, od = false, kl = '') => `<div class="skl ${kl}" id="sk-${k}"${jeOtv(k, od) ? '' : ' hidden'}>${html}</div>`;
const sklDugme = (k, html, od = false, kl = 'who') => `<button class="${kl} skd" data-a="sklop" data-k="${k}" data-f="sk${k}" aria-expanded="${jeOtv(k, od)}">${html}</button>`;
/* Naslov sa znakom „i“; objašnjenje se vidi tek na dodir */
const objasni = (k, naslov, tekst, od = false) => `<div class="obj"><div class="obn">${naslov}<button class="obi" data-a="sklop" data-k="i-${k}" data-f="ski${k}" aria-expanded="${jeOtv(`i-${k}`, od)}" aria-label="Objašnjenje"><i>i</i></button></div>${skl(`i-${k}`, `<p class="m">${tekst}</p>`, od)}</div>`;
/* Ekipa s prošlog radnog dana: [dan, ko je od njih na spisku a danas još nije označen] */
function zadnjaEkipa() {
  const m = mj(), sad = m.dani[cur.d] || {}; let i = iso(cur.y, cur.m, cur.d);
  for (let n = 0; n < 14; n++) { i = pomjeri(i, -1); const s = (S.mjeseci[i.slice(0, 7)] || { dani: {} }), d = Object.keys(s.dani[+i.slice(8)] || {}).filter(id => !(id in (m.fiksno || {}))); if (d.length && !(s.neradni || {})[+i.slice(8)]) return [i, d.filter(id => id in m.spisak && !(id in sad))]; }
  return ['', []];
}
const dugmeIznosi = () => `<button data-a="${vidi ? 'sakrij' : 'prikazi'}" data-f="iznosi">${vidi ? 'Sakrij iznose' : 'Prikaži iznose'}</button>`;
function otkljucaj(gotovo, sta) {
  if (vidi) return gotovo();
  potvrdi({ opis: sta || 'Prikaz iznosa', naslov: sta ? `Otključaj karticu ${sta}` : 'Prikaži iznose', tekst: '', dugme: sta ? 'Otključaj' : 'Prikaži', iliSifra: true, gotovo() { vidi = true; render(); gotovo(); } });
}
/* Cijela cjelina Novac otključava se jednom, na ulazu, i ostaje otključana dok se iz nje ne izađe. Ovo se vidi kad se u nju dođe preko obavještenja. */
const vNovacZakljucan = () => '<div class="sec"><h2>Novac je zaključan</h2><p class="m">Otključaj ga otiskom prsta ili šifrom. Ostaje otključan dok ne izađeš.</p><button class="pri veliko spusti" data-a="novac">Otključaj</button></div>';
function zakljucaj() {
  if (!vidi) return;
  vidi = false; if (dlg.open && !dlg.querySelector('form') && dlg.querySelector('.av,.rac,.mjk,.naj,.kvt')) zatvori(); // prozori s iznosom u kojima nema unosa
  if (tab !== 'todo') render();
}
function prenos() {
  /* Nudi se samo dok mjesec nije započet, da ne vrati radnike koji su namjerno uklonjeni */
  const p = prosli(); if (!p || mj().preneseno || Object.keys(mj().dani).length) return '';
  const n = Object.keys(S.mjeseci[p].spisak).filter(id => !radnik(id).arhiva && !(id in mj().spisak)).length;
  return n ? `<div class="note"><p><b>${naziv(p)}.</b> je imao spisak radnika. Prebaci ga u ${MJ[cur.m].toLowerCase()}, pa dodaj ili ukloni koga treba.</p>
    <button class="pri" data-a="prenesi">Prebaci spisak (${radnika(n)})</button></div>` : '';
}
/* Zelena slušalica: otvara telefon s već upisanim brojem */
const slusalica = r => r.tel && N && N.dial ? `<button class="zovi" data-a="zovi" data-id="${r.id}" data-f="z${r.id}" aria-label="Pozovi: ${esc(r.ime)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg></button>` : '';
function vDan() {
  const svi = spisak(), d = mj().dani[cur.d] || {}, sp = uSihterici(d);
  if (!svi.length) return `<div class="sec"><h2>Za ${MJ[cur.m].toLowerCase()} još nema spiska radnika</h2>${prenos() || '<p>Prvo upiši radnike i njihovu satnicu. Poslije ovdje svaki dan označavaš ko je na poslu i koliko je radio.</p>'}
    <button class="${prosli() ? '' : 'pri'}" data-a="tab" data-v="spisak">Otvori spisak radnika</button></div>${danT()}`;
  const m = mj(), sati = nudiSate(), kisa = (m.kisa || {})[cur.d], tu = sp.filter(r => r.id in d), van = sp.filter(r => !(r.id in d));
  const fali = tu.filter(r => d[r.id] == null && r.fiksno == null).length, uk = tu.reduce((x, r) => x + (d[r.id] || 0), 0);
  const [ekD, ek] = sati || neradni(cur.d) || tu.length ? ['', []] : zadnjaEkipa(), ekN = ekD && ekD === pomjeri(iso(cur.y, cur.m, cur.d), -1) && isT() ? 'juče' : ekD && `${+ekD.slice(8)}.${+ekD.slice(5, 7)}.`;
  const red = r => {
    const on = r.id in d, h = d[r.id], gdje = mjestoZnak(on ? kodDana(r.id) : kod(r));
    /* Bez kvačice: dodir na ime označava, a ko je na poslu ima zeleno ime i red */
    return `<div class="rd${on ? ' po' : ''}"><button class="who" role="checkbox" aria-checked="${on}" data-a="tu" data-id="${r.id}" data-f="w${r.id}"><span class="g">${esc(r.ime)}${on ? `&nbsp;${CEKIC}` : ''}${gdje ? `<small>${gdje}</small>` : ''}${on && !sati && h != null ? `<small class="num">${fmt(h)} h</small>` : ''}${!on && neradni(cur.d) ? '<small class="num">0 h</small>' : ''}</span></button>${slusalica(r)}
      ${!on ? '' : sati ? `<button class="h num${h == null ? '' : ' ima'}" data-a="unos" data-id="${r.id}" data-f="h${r.id}" aria-label="Sati: ${esc(r.ime)}">${h == null ? 'Sati' : `${fmt(h)} h`}</button>` : `<button class="h ma" data-a="mjesto" data-id="${r.id}" data-f="m${r.id}" aria-label="Mašina: ${esc(r.ime)}">Mašina</button>`}</div>`;
  };
  return `${brava()}${pitanjeNeradni(mk(), cur.d)}<div class="sec"><div class="sum num"><div><b>${tu.length}</b> od ${sp.length} na poslu</div>${uk ? `<div><b>${fmt(uk)}</b> sati</div>` : ''}</div>
    ${neradni(cur.d) ? `<div class="note"><p><b>Neradni dan.</b> Svima je upisano 0 sati. Ako je neko dežurni, dodirni njegovo ime, pa upiši sate.</p><button data-a="bezneradnog">Poništi neradni dan</button></div>` : kisa ? `<div class="note"><p><b>Kišni dan.</b> Radnicima na poslu upisan je po 1 sat.</p><button data-a="bezkise">Poništi kišni dan</button></div>` : nudiKisu() ? '<div class="note"><p><b>Pada kiša i ne može se raditi?</b> Svima koji su došli upiši po 1 sat.</p><button class="pri" data-a="kisa">Kišni dan</button></div>' : ''}
    ${sati && tu.length ? `<button class="pri veliko" data-a="unossvima">Unesi sate svima</button>${fali ? `<p class="m">Još bez sati: ${radnika(fali)}. Kome je drugačije, dodirni njegove sate.</p>` : ''}` : ''}
    ${ek.length ? `<button class="pri veliko" data-a="ekipa">Isti kao ${ekN} (${ek.length})</button><p class="m">Poslije samo dodirni ko je drugačije.</p>` : ''}${dugmePosao()}${sati && tu.length ? '' : `<button data-a="svi"${van.length ? '' : ' disabled'}>${van.length ? 'Označi sve' : 'Svi su označeni'}</button>`}
    ${isT() ? '' : '<button data-a="danas">Idi na danas</button>'}</div>
    ${sati && tu.length ? `<div class="rds">${tu.map(red).join('')}</div>${van.length ? `<h2>Nisu na poslu</h2><div class="rds">${van.map(red).join('')}</div>` : ''}` : `<div class="rds">${sp.map(red).join('')}</div>`}
    ${(o => o ? `<div class="sec">${o}</div>` : '')((naVeceri(cur.d).length ? `<p class="num">Na večeri i spavanju: <b>${naVeceri(cur.d).length}</b></p>` : '') + obrociFiksnih(d) + dugmeObroci() + dugmeObroci('vecere'))}${danT()}`;
}
/* Ljudi na fiksnoj plati: svaki dan se samo ponude za obroke */
function obrociFiksnih(d) {
  const l = naFiksnoj(d), on = (mj().obrokF || {})[cur.d] || {}; if (!l.length || new Date(cur.y, cur.m, cur.d) > new Date(T.y, T.m, T.d)) return '';
  return `<div><h2>Dodaj na obroke</h2><p class="m">Na fiksnoj plati su, pa nisu u šihterici. Dodirni ko ${isT() ? 'danas' : 'je tog dana'} ${isT() ? 'jede' : 'jeo'}.</p></div><div class="rds">${l.map(r => `<div class="rd ob${r.id in on ? ' po' : ''}"><button class="who" role="checkbox" aria-checked="${r.id in on}" data-a="obrokf" data-id="${r.id}" data-f="of${r.id}"><span class="box"></span><span class="g">${esc(r.ime)}<small>${r.spava ? 'doručak i večera' : 'doručak'}</small></span></button></div>`).join('')}</div>`;
}
/* Doručak („obroci“ u podacima): po jedan za svakog na poslu i 1 više (do 10 ljudi) ili 2 više. Isto pravilo ima Podsjetnik.java. */
const dodatak = n => n ? n > 10 ? 2 : 1 : 0;
/* Večera: samo oni koji spavaju na gradilištu i taj dan rade ili su dodani na obroke, bez dodatka */
const naVeceri = (dan, k = mk()) => jedu(dan, k).filter(id => radnik(id).spava);
function obrok(dan, k = mk(), vr = 'obroci') {
  const vec = vr === 'vecere', ljudi = vec ? naVeceri(dan, k).length : jedu(dan, k).length, z = (mj(k)[vr] || {})[dan];
  return { ljudi, z, posni: z ? z.posni : 0, restoran: (z && z.restoran) || 0, uk: z ? Math.max(0, z.uk + ljudi - z.ljudi) : ljudi + (vec ? 0 : dodatak(ljudi)), svjez: !!z && z.ljudi === ljudi };
}
/* Za PDF: upisani broj, a za dane bez upisa računato po broju ljudi */
function obrociMjeseca(k = mk()) {
  const y = +k.slice(0, 4), m = k.slice(5) - 1, kraj = k < mk(T.y, T.m) ? 31 : k > mk(T.y, T.m) ? 0 : T.d;
  return Array.from({ length: dana(y, m) }, (_, i) => ({ dan: i + 1, ...obrok(i + 1, k) })).map(o => ({ ...o, uk: o.z ? o.z.uk : o.dan <= kraj ? o.uk : 0 })).filter(o => o.uk);
}
/* Znak Vibera (simple-icons, CC0); ide u dugmad klase vb */
const WA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';
const VB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11.4 0C9.473.028 5.333.344 3.02 2.467 1.302 4.187.696 6.7.633 9.817.57 12.933.488 18.776 6.12 20.36h.003l-.004 2.416s-.037.977.61 1.177c.777.242 1.234-.5 1.98-1.302.407-.44.972-1.084 1.397-1.58 3.85.326 6.812-.416 7.15-.525.776-.252 5.176-.816 5.892-6.657.74-6.02-.36-9.83-2.34-11.546-.596-.55-3.006-2.3-8.375-2.323 0 0-.395-.025-1.037-.017zm.058 1.693c.545-.004.88.017.88.017 4.542.02 6.717 1.388 7.222 1.846 1.675 1.435 2.53 4.868 1.906 9.897v.002c-.604 4.878-4.174 5.184-4.832 5.395-.28.09-2.882.737-6.153.524 0 0-2.436 2.94-3.197 3.704-.12.12-.26.167-.352.144-.13-.033-.166-.188-.165-.414l.02-4.018c-4.762-1.32-4.485-6.292-4.43-8.895.054-2.604.543-4.738 1.996-6.173 1.96-1.773 5.474-2.018 7.11-2.03zm.38 2.602c-.167 0-.303.135-.304.302 0 .167.133.303.3.305 1.624.01 2.946.537 4.028 1.592 1.073 1.046 1.62 2.468 1.633 4.334.002.167.14.3.307.3.166-.002.3-.138.3-.304-.014-1.984-.618-3.596-1.816-4.764-1.19-1.16-2.692-1.753-4.447-1.765zm-3.96.695c-.19-.032-.4.005-.616.117l-.01.002c-.43.247-.816.562-1.146.932-.002.004-.006.004-.008.008-.267.323-.42.638-.46.948-.008.046-.01.093-.007.14 0 .136.022.27.065.4l.013.01c.135.48.473 1.276 1.205 2.604.42.768.903 1.5 1.446 2.186.27.344.56.673.87.984l.132.132c.31.308.64.6.984.87.686.543 1.418 1.027 2.186 1.447 1.328.733 2.126 1.07 2.604 1.206l.01.014c.13.042.265.064.402.063.046.002.092 0 .138-.008.31-.036.627-.19.948-.46.004 0 .003-.002.008-.005.37-.33.683-.72.93-1.148l.003-.01c.225-.432.15-.842-.18-1.12-.004 0-.698-.58-1.037-.83-.36-.255-.73-.492-1.113-.71-.51-.285-1.032-.106-1.248.174l-.447.564c-.23.283-.657.246-.657.246-3.12-.796-3.955-3.955-3.955-3.955s-.037-.426.248-.656l.563-.448c.277-.215.456-.737.17-1.248-.217-.383-.454-.756-.71-1.115-.25-.34-.826-1.033-.83-1.035-.137-.165-.31-.265-.502-.297zm4.49.88c-.158.002-.29.124-.3.282-.01.167.115.312.282.324 1.16.085 2.017.466 2.645 1.15.63.688.93 1.524.906 2.57-.002.168.13.306.3.31.166.003.305-.13.31-.297.025-1.175-.334-2.193-1.067-2.994-.74-.81-1.777-1.253-3.05-1.346h-.024zm.463 1.63c-.16.002-.29.127-.3.287-.008.167.12.31.288.32.523.028.875.175 1.113.422.24.245.388.62.416 1.164.01.167.15.295.318.287.167-.008.295-.15.287-.317-.03-.644-.215-1.178-.58-1.557-.367-.378-.893-.574-1.52-.607h-.018z"/></svg>';
const TEKST = {
  obroci: { ime: 'Doručci', javljeni: 'Doručci javljeni', javi: 'Javi broj doručaka na Viber', uk: 'Ukupno doručaka', poruka: 'Broj doručaka', prazno: 'Upiši broj doručaka.' },
  vecere: { ime: 'Večere', javljeni: 'Večere javljene', javi: 'Javi broj večera na Viber', uk: 'Ukupno večera', poruka: 'Broj večera', prazno: 'Upiši broj večera.' }
};
/* Ukršteni čekići, znak za rad kao na tahografu */
const CEKIC = (c => `<svg class="cek" viewBox="0 0 24 24" aria-hidden="true">${c}<g transform="matrix(-1 0 0 1 24 0)">${c}</g></svg>`)('<g transform="rotate(45 12 12)"><path d="M10.9 5h2.2v18h-2.2zM6.5 1.5h11v5h-11z"/></g>');
function dugmeObroci(vr = 'obroci') {
  const o = obrok(cur.d, mk(), vr), t = TEKST[vr], dt = new Date(cur.y, cur.m, cur.d); if ((!o.ljudi && !o.z) || dt > new Date(T.y, T.m, T.d)) return '';
  const salje = isT() && !(o.svjez && o.z.javljeno);
  return `<button${salje ? ' class="vb"' : ''} data-a="${vr}">${salje ? VB : ''}${!isT() ? `${t.ime}: ${o.z ? o.z.uk : o.uk}` : o.svjez && o.z.javljeno ? `${t.javljeni}: ${o.uk}` : `${t.javi} (${o.uk})`}</button>`;
}
function formaObroci(vr = 'obroci') {
  const o = obrok(cur.d, mk(), vr), t = TEKST[vr], dan = cur.d, dat = `${cur.d}.${cur.m + 1}.${cur.y}.`, salje = isT() && N && N.viber;
  const polje = (n, t, v) => `<div class="kor"><label for="k-${n}">${t}</label><div><button type="button" data-k="${n}" data-d="-1" aria-label="${t}: manje">−</button><input id="k-${n}" name="${n}" inputmode="numeric" autocomplete="off" value="${v || n === 'uk' ? esc(v) : ''}" placeholder="0"><button type="button" data-k="${n}" data-d="1" aria-label="${t}: više">+</button></div></div>`;
  otvori(`<form novalidate${isT() ? ` class="${vr}"` : ''}><div><h2>${t.ime}, ${dat}</h2><p class="m">${vr === 'vecere' ? `Rade i spavaju na gradilištu: ${o.ljudi}<br>${naVeceri(dan).map(radnik).sort(poImenu).map(r => esc(r.ime)).join(', ')}` : `${ljudiDan(dan)} na poslu${o.ljudi > ljudiDan(dan) ? ` i ${o.ljudi - ljudiDan(dan)} na fiksnoj plati` : ''}`}${vr === 'obroci' && o.uk > o.ljudi ? `, i ${o.uk - o.ljudi} više za one koji jedu više` : ''}</p></div>
    ${polje('uk', t.uk, o.uk)}${polje('posni', 'Od toga posnih', o.posni)}${polje('restoran', 'Od toga u restoranu', o.restoran)}<p class="bad" role="alert"></p>
    ${salje ? `<button class="pri vb" value="v">${VB}Otvori Viber</button>` : ''}<div class="row"><button type="button" data-a="zatvori">Zatvori</button><button value="s"${salje ? '' : ' class="pri"'}>${salje ? 'Sačuvaj bez slanja' : 'Sačuvaj'}</button></div></form>`, () => {});
  const f = dlg.querySelector('form'), br = e => /^\d{1,3}$/.test(e.value.trim()) ? +e.value : null, dio = e => e.value.trim() ? br(e) : 0;
  f.oninput = () => greska('');
  f.onclick = e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const i = f[b.dataset.k]; i.value = Math.min(999, Math.max(0, (br(i) || 0) + +b.dataset.d)); greska('');
  };
  f.onsubmit = e => {
    e.preventDefault(); const uk = br(f.uk), posni = dio(f.posni), restoran = dio(f.restoran), v = (e.submitter ? e.submitter.value : 's') === 'v';
    if (uk == null) { f.uk.focus(); return greska(t.prazno); }
    if (posni == null || posni > uk) { f.posni.focus(); return greska('Posnih ne može biti više nego ukupno.'); }
    if (restoran == null || restoran > uk) { f.restoran.focus(); return greska('U restoranu ne može biti više nego ukupno.'); }
    izmjena(() => { const m = mjW(); (m[vr] = m[vr] || {})[dan] = { ljudi: o.ljudi, uk, posni, ...(restoran ? { restoran } : {}), javljeno: v || !!(o.svjez && o.z.javljeno && o.z.uk === uk && o.posni === posni && o.restoran === restoran) }; });
    const od = [posni && `posnih: ${posni}`, restoran && `u restoranu: ${restoran}`].filter(Boolean).join(', ');
    zatvori(); if (v) drugaApp().viber(`${dat} ${t.poruka}: ${uk}${od && `, od toga ${od}`}`);
  };
}
function danT() {
  const l = troskovi().filter(t => t.dan === cur.d);
  return `<div class="sec"><p class="num">Troškovi ovog dana: <b>${iznos(zbirT(l))} ${esc(S.valuta)}</b>${blagajna().ima ? `<br>Ostalo u blagajni: <b>${iznos(blagajna().ost)} ${esc(S.valuta)}</b>` : ''}</p><div class="row"><button data-a="novitrosak">Dodaj trošak</button>${dugmeIznosi()}</div></div>`;
}
/* Svaka štiklirana kućica je jedno pranje; uvijek ostaje bar jedna prazna */
function vPranje() {
  const p = pranje(), V = esc(S.valuta), kom = Math.min(996, 6 * Math.ceil((Math.max(-1, ...p.l) + 2) / 6));
  return `<div class="sec"><div><h2>Pranje vozila</h2><p class="m">Štikliraj po jednu kućicu za svako pranje ovog mjeseca.</p></div>
    <div class="per">${Array.from({ length: kom }, (_, i) => `<button role="checkbox" aria-checked="${p.l.includes(i)}" data-a="pranje" data-v="${i}" data-f="pv${i}" aria-label="Pranje ${i + 1}"><span class="box"></span></button>`).join('')}</div>
    ${p.n ? p.cijena == null ? `<div class="note"><p>${rijec(p.n, 'pranje', 'pranja', 'pranja')}. Cijena nije upisana, pa se još ne računa u troškove.</p><button data-a="cijenapranja">Upiši cijenu jednog pranja</button></div>` : `<dl class="uk num"><dt>${rijec(p.n, 'pranje', 'pranja', 'pranja')} po ${iznos(p.cijena)} ${V}</dt><dd>${iznos(p.iznos)} ${V}</dd></dl>` : ''}</div>`;
}
/* Troškovi iz ranijih mjeseci koji su još u kešu; nude se samo u tekućem mjesecu */
function vProsliTroskovi() {
  const k = mk(); if (k !== mk(T.y, T.m)) return '';
  const t = trZaKes(k), ost = r2(t.prije - (t.zad || 0)), pon = mj().trPonisteno, V = esc(S.valuta);
  if (ost > 0) return `<div class="sec"><dl class="uk num"><dt><b>${raniji(t.prije)}</b></dt><dd><b>${iznos(ost)} ${V}</b></dd></dl><p class="m">Računaju se u keš dok ih ne poništiš ili ne zadužiš novac.</p><button data-a="ponistitroskove" data-f="ponistitroskove">Poništi</button></div>`;
  return pon ? `<div class="sec"><p class="num">Raniji troškovi su poništeni: ${iznos(pon)} ${V}</p><button data-a="vratitroskove" data-f="ponistitroskove">Vrati ih u keš</button></div>` : '';
}
function vTroskovi() {
  const l = troskovi(), pr = pranje(), z = zaduzenja(), V = esc(S.valuta), b = blagajna(), dani = [...new Set([...l, ...z].map(t => t.dan))].sort((x, y) => x - y);
  return `<div class="sec"><dl class="uk num">${b.ima ? `${b.prije ? `<dt>Preneseno iz ranijih mjeseci</dt><dd>${iznos(b.prije)} ${V}</dd>` : ''}<dt>Zaduženi novac</dt><dd>${iznos(b.zad)} ${V}</dd><dt>Troškovi</dt><dd>${iznos(b.tr)} ${V}</dd>
      <dt><b>Ostalo u blagajni</b></dt><dd><b${b.ost < 0 ? ' class="bad"' : ''}>${iznos(b.ost)} ${V}</b></dd>` : `<dt><b>Ukupno troškovi</b></dt><dd><b>${iznos(b.tr)} ${V}</b></dd>`}</dl>
    ${b.ima && b.ost < 0 ? '<p class="bad">Potrošeno je više nego što je zaduženo.</p>' : ''}
    <div class="row"><button class="pri" data-a="novitrosak">Dodaj trošak</button><button data-a="novozad">Zaduži novac</button></div></div>
    ${vProsliTroskovi()}${vPranje()}${dioPoslovi()}<div class="sec">${dani.length || pr.n ? '<button data-a="excel">Preuzmi Excel tabelu</button>' : `<p class="m">Za ${MJ[cur.m].toLowerCase()} još nema troškova. „Zaduži novac“ je za keš koji dobiješ na ruke; od njega se troškovi odbijaju. Uz svaki trošak možeš uslikati račun.</p>`}</div>${dani.map(d => { const x = l.filter(t => t.dan === d); return `<div class="dan"><div class="dt num"><b>${d}. ${MJ[cur.m].toLowerCase()}, ${DAN[new Date(cur.y, cur.m, d).getDay()]}</b>${x.length ? `<span>${iznos(zbirT(x))} ${V}</span>` : ''}</div>
      ${z.filter(t => t.dan === d).map(t => `<div class="li"><button class="who num" data-a="zad" data-id="${t.id}" data-f="z${t.id}"><span class="g">Zaduženo${t.opis ? `<small>${esc(t.opis)}</small>` : ''}</span><b>+${iznos(t.iznos)} ${V}</b></button></div>`).join('')}
      ${x.map(t => `<div class="li duo"><button class="who num" data-a="trosak" data-id="${t.id}" data-f="t${t.id}"><span class="g">${esc(t.opis || 'Bez opisa')}</span><b>${iznos(t.iznos)} ${V}</b></button>${t.slika ? `<button class="${vidi ? 'sl' : 'ed'}" data-a="racun" data-id="${t.id}" aria-label="Pogledaj račun: ${esc(t.opis || 'Bez opisa')}">${vidi ? `<img src="racun/${t.slika}.jpg" alt="" loading="lazy">` : 'Račun'}</button>` : ''}</div>`).join('')}</div>`; }).join('')}${l.length || pr.n ? '<div class="sve"><button data-a="brisisvetroskove">Obriši sve troškove</button></div>' : ''}`;
}
/* Kartica Radnici ima dvije: radnici i ljudi koji traže posao */
let traze = false;
const trazi = id => S.traze.find(t => t.id === id);
const dvijeKartice = () => `<div class="dvije">${[['', 'Radnici'], ['1', `Traže posao${S.traze.length ? ` (${S.traze.length})` : ''}`]].map(([v, t]) => `<button data-a="kojekartice" data-v="${v}" data-f="dk${v}" class="${traze === !!v ? 'on' : ''}" aria-pressed="${traze === !!v}">${t}</button>`).join('')}</div>`;
function vTraze() {
  const l = [...S.traze].sort(poImenu);
  return `<div class="sec">${dvijeKartice()}<p class="m">Ljudi koji bi željeli da rade. Ne računaju se nigdje dok ih ne primiš na posao.</p><button class="pri" data-a="novitrazi">Upiši ko traži posao</button></div>
    <div class="gr">${l.map(t => `<div class="li duo"><div class="who"><span class="g"><b>${esc(t.ime)}</b><small class="num">${[[t.mjesto && znak(t.mjesto), t.odakle && esc(t.odakle)].filter(Boolean).join(', '), t.tel && esc(t.tel), t.preporuka && `Preporuka: ${esc(t.preporuka)}`].filter(Boolean).join('<br>')}</small></span></div>${slusalica(t)}<button class="ed" data-a="urediT" data-id="${t.id}" data-f="tr${t.id}" aria-label="Izmijeni: ${esc(t.ime)}">Izmijeni</button></div>`).join('')}</div>`;
}
let nadjiR = ''; // šta je upisano u „Nađi radnika“
function filterR() {
  if (tab !== 'spisak') return; const w = golo(nadjiR).split(/\s+/).filter(Boolean); let n = 0;
  for (const e of app.querySelectorAll('.rad')) { e.hidden = !w.every(x => e.dataset.ime.includes(x)); if (!e.hidden) n++; } const p = $('#nemar'); if (p) p.hidden = !!n || !w.length;
}
function vSpisak() {
  if (traze) return vTraze();
  const m = mj(), sp = S.radnici.filter(r => !r.arhiva || r.id in m.spisak).sort(poImenu), n = Object.keys(m.spisak).length;
  const sat = r => { const x = r.id in m.spisak ? (m.fiksno || {})[r.id] : r.fiksno; if (x != null) return `fiksna plata ${iznos(x)} ${esc(S.valuta)}`; const s = r.id in m.spisak ? m.spisak[r.id] : r.satnica; return s == null ? '<span class="bad">satnica nije upisana</span>' : `${iznosS(s)} ${esc(S.valuta)} na sat`; };
  const dug = r => { const d = avansi(r.id).dug; return d ? `<br>duguje avans ${iznos(d)} ${esc(S.valuta)}` : ''; };
  return `<div class="sec">${dvijeKartice()}${prenos()}${sp.length ? objasni('sp', `<h2>${radnika(n)} u spisku</h2>`, `Kvačica znači da radnik radi u mjesecu ${MJ[cur.m].toLowerCase()}. Dodirni ime da vidiš satnicu i promijeniš radno mjesto, mašinu i HTZ opremu.`) : '<div><h2>Upiši prvog radnika</h2><p class="m">Radnik ostaje u bazi i za naredne mjesece.</p></div>'}
    <button class="pri" data-a="novi">Dodaj radnika</button>${zaHtz().length ? `<button data-a="porucihtz">Poruči novu HTZ opremu (${zaHtz().length})</button>` : ''}${sp.length ? `${sklDugme('rvise', '<span class="g">Još opcija</span>')}${skl('rvise', `<button data-a="spavanje">Odakle su i ko spava (${sp.filter(r => r.id in m.spisak && r.spava).length})</button>${N && N.contacts && !JAVNA ? '<button data-a="imenik">Poveži brojeve iz imenika</button>' : ''}${dugmeIznosi()}`, false, 'gr')}` : ''}${sp.length > 5 ? `<input type="search" id="nadjir" data-f="nadjir" autocomplete="off" autocapitalize="none" placeholder="Nađi radnika" aria-label="Nađi radnika" value="${esc(nadjiR)}">` : ''}</div>
    <p class="m" id="nemar" hidden>Nema radnika s tim imenom.</p><div class="gr">${sp.map(r => `<div class="li rad" data-ime="${esc(golo(r.ime))}"><div class="rad1"><button class="kvd" role="checkbox" aria-checked="${r.id in m.spisak}" data-a="uspisku" data-id="${r.id}" data-f="s${r.id}" aria-label="${esc(r.ime)}"><span class="box"></span></button>${sklDugme(`r-${r.id}`, `<span class="g">${esc(r.ime)}<small>${[(x => x == null)(r.id in m.spisak ? (m.fiksno || {})[r.id] ?? m.spisak[r.id] : r.fiksno ?? r.satnica) ? '<span class="bad">satnica nije upisana</span>' : '', mjestoZnak(kod(r))].filter(Boolean).join('<br>')}</small></span>`)}${slusalica(r)}</div>${skl(`r-${r.id}`, `<p class="m num">${sat(r)}${dug(r)}${r.odakle ? `<br>${esc(r.odakle)}` : ''}${r.spava ? '<br>spava na gradilištu' : ''}${r.tel ? `<br>${esc(r.tel)}` : ''}</p><div class="rk">${[['t', 'Radno mjesto', r.mjesto, opcijeMjesta(r.mjesto, 'Radno mjesto')], ['v', 'Mašina', r.vozilo, opcijeMasina(r.vozilo, 'Mašina')]].map(([p, n, x, o]) => `<label>${n}<select class="rms${x ? '' : ' m'}" data-p="${p}" data-id="${r.id}" data-f="r${p}${r.id}" aria-label="${n}: ${esc(r.ime)}">${o}</select></label>`).join('')}<button class="ed" data-a="uredi" data-id="${r.id}" aria-label="Izmijeni: ${esc(r.ime)}">Izmijeni podatke</button></div>${dugmeHtz(r)}`)}</div>`).join('')}</div>`;
}
/* Zarada i banka za mjesec; banka je undefined dok se ne upiše */
const KURS = 1.95583; // KM za 1 € (zakonski fiksan kurs)
/* Isplata po radniku ide na prvi veći cijeli broj, posebno u KM i posebno u EUR; zbirovi se računaju od zaokruženih. */
/* Ko je u mjesecu radio, ne može se skinuti sa spiska: ima sate, ili je na fiksnoj plati (sati mu nisu obavezni) i bio je na poslu */
function radio(id, k = mk()) { const z = zarada(id, k); return z.sati > 0 || z.dnevno > 0 || (z.dan > 0 && id in (mj(k).fiksno || {})); }
const gore = n => Math.ceil(r2(n)) + 0;
const cijeli = n => money(n).replace(/,00$/, '');
const uEuru = () => S.valuta === '€', dvije = () => ['KM', 'BAM', '€'].includes(S.valuta);
const druga = () => uEuru() ? 'KM' : 'EUR', prva = () => uEuru() ? 'EUR' : S.valuta;
const uDrugu = n => uEuru() ? n * KURS : n / KURS;
const isplata = n => ({ isp: gore(n), isp2: dvije() ? gore(uDrugu(n)) : 0 });
function zarada(id, k) {
  const z = zbir(id, k), f = (mj(k).fiksno || {})[id], zar = f ?? r2(z.sati * (mj(k).spisak[id] || 0));
  if (f != null) { z.dan += z.fali; z.fali = 0; } // sati su im samo evidencija
  return { ...z, zar, banka: (mj(k).banka || {})[id], bonus: (mj(k).bonus || {})[id] || 0 };
}
/* Otplata avansa zaključno s mjesecom k. Rata se odbija samo u mjesecima u kojima je radnik u spisku
   i najviše onoliko koliko ima zarade poslije banke; ostatak duga prelazi u naredne mjesece do nule. */
function avansi(id, k = mk()) {
  const l = S.avansi.filter(a => a.radnik === id && a.uzet <= k).map(a => ({ a, dug: a.iznos, rata: 0, plan: 0, otplata: [] }));
  if (l.length) for (const m of Object.keys(S.mjeseci).filter(m => m <= k && id in S.mjeseci[m].spisak).sort()) {
    const z = zarada(id, m), fz = zamrznut(m), fr = fz && (fz.red.find(r => r.id === id) || {}); let ima = Math.max(0, r2(z.zar + z.bonus - (z.banka || 0)));
    for (const x of l) {
      if (x.a.od > m || !x.dug) continue;
      const plan = fr ? Math.min((fr.rate || {})[x.a.id] || 0, x.dug) : Math.min(x.a.izmjene[m] ?? x.a.rata, x.dug), rata = fr ? plan : Math.min(plan, ima); // u isplaćenom mjesecu je odbijeno ono što je tada odbijeno
      ima = r2(ima - rata); x.dug = r2(x.dug - rata);
      if (rata) x.otplata.push([m, rata]);
      if (m === k) { x.plan = plan; x.rata = rata; }
    }
  }
  const zb = p => r2(l.reduce((s, x) => s + x[p], 0));
  return { l, rata: zb('rata'), dug: zb('dug') };
}
const obracun = (k = mk()) => { const z = zamrznut(k); return z ? z.red.map(r => ({ ...r })) : obracunSad(k); };
const obracunSad = (k = mk()) => spisak(k).map(r => {
  const z = zarada(r.id, k), { rata, dug } = avansi(r.id, k);
  const ost = r2(z.zar + z.bonus - (z.banka || 0) - rata);
  return { ...r, ...z, rata, dug, ost, prep: Math.max(0, -ost), ...isplata(Math.max(0, ost)) }; // prep: koliko je na banci iznad zarade
});
/* ---- Provjera i zaključavanje sati, i isplata plata. Prate se od decembra 2026; isto pravilo ima Podsjetnik.java. ---- */
const PRATI_OD = '2026-12', prosliMj = t => { const p = new Date(t.y, t.m - 1, 1); return mk(p.getFullYear(), p.getMonth()); };
/* Zaključan otiskom, ili sam poslije 5. dana sljedećeg mjeseca; takav se može otključati do kraja dana */
function zakljucan(k = mk()) {
  const m = S.mjeseci[k]; if (!m || !Object.keys(m.spisak).length) return false; if (m.zakljucano || zamrznut(k)) return true;
  const s = new Date(+k.slice(0, 4), +k.slice(5), 6), d = danasIso(); return d >= iso(s.getFullYear(), s.getMonth(), 6) && m.otkljucano !== d;
}
const zaProvjeru = k => spisak(k).map(r => ({ ...r, z: zbir(r.id, k) })).filter(r => r.z.sati > 0 || (r.z.fali && r.fiksno == null)), potvrdjen = (id, k) => (mj(k).potvrda || {})[id] === zbir(id, k).sati;
const nepotvrdjeni = k => zaProvjeru(k).filter(r => !potvrdjen(r.id, k));
const neplaceni = () => Object.keys(S.mjeseci).filter(k => k >= PRATI_OD && k < mk(T.y, T.m) && !S.mjeseci[k].placeno && Object.keys(S.mjeseci[k].spisak).some(id => radio(id, k))).sort();
const zaMj = k => `${MJ[k.slice(5) - 1].toLowerCase()}${+k.slice(0, 4) === T.y || k === prosliMj(T) ? '' : ` ${k.slice(0, 4)}.`}`;
const brava = () => zakljucan() ? `<div class="note"><p><b>${zamrznut(mk()) ? `Plate za ${zaMj(mk())} su isplaćene i obračun je zaključen.` : `Sati za ${zaMj(mk())} su zaključani.`}</b>${zamrznut(mk()) || mj().zakljucano || mk() < PRATI_OD || !nepotvrdjeni(mk()).length ? '' : ` Bez potvrde: ${radnika(nepotvrdjeni(mk()).length)}.`}</p>${zamrznut(mk()) ? '' : '<button data-a="otkljucajsate">Otključaj sate</button>'}</div>` : '';
function vecZakljucano(k = mk()) { if (zamrznut(k)) return isplacenMj(); otvori(`<div class="f"><h2>Sati za ${zaMj(k)} su zaključani</h2><p>Da bi ih mijenjao, prvo ih otključaj.</p><button class="pri" data-a="otkljucajsate">Otključaj sate</button><button data-a="zatvori">Zatvori</button></div>`); }
const predznak = n => (n > 0 ? '+' : '−') + fmt(Math.abs(n));
function vMjesec() {
  const z = obracun(), V = esc(S.valuta), sum = p => r2(z.reduce((s, r) => s + (r[p] || 0), 0));
  if (!z.length) return `<div class="sec"><h2>Nema podataka za ovaj mjesec</h2><p>Kad upišeš spisak radnika i sate, ovdje vidiš zbir i preuzimaš Excel tabelu.</p><button data-a="tab" data-v="spisak">Otvori spisak radnika</button></div>`;
  const tek = mk() === mk(T.y, T.m), np = nepotvrdjeni(mk()).length;
  const traje = mk() >= mk(T.y, T.m) && !krajMj(), fali = sum('fali'), bez = z.filter(r => r.satnica == null && r.fiksno == null).length, bb = z.filter(r => r.banka == null).length;
  return `${brava()}${dioRazlike()}<div class="sec"><dl class="uk num"><dt>Ukupno sati</dt><dd>${fmt(sum('sati'))}</dd><dt>Zarađeno</dt><dd>${iznos(sum('zar'))} ${V}</dd>${sum('bonus') ? `<dt>Bonusi</dt><dd>${iznos(sum('bonus'))} ${V}</dd>` : ''}<dt>Na banku</dt><dd>${iznos(sum('banka'))} ${V}</dd>${sum('rata') || sum('dug') ? `<dt>Rate avansa</dt><dd>${iznos(sum('rata'))} ${V}</dd>` : ''}<dt><b>Ostaje za isplatu</b></dt><dd><b>${iznosC(sum('isp'))} ${esc(prva())}</b>${dvije() ? `<br><b>${iznosC(sum('isp2'))} ${druga()}</b>` : ''}</dd></dl>${objasni('mj', '<span class="m">Kako se računa</span>', `Isplata svakom radniku je zaokružena na veći cijeli broj.${traje && z.some(r => r.ost < 0) ? ' Kome zarada još nije stigla do iznosa za banku, ostaje 0.' : ''}`)}
    ${fali ? `<button class="vodi bad" data-a="vodi" data-v="sati" data-f="vsati"><span>Na poslu, a sati nisu upisani (u tabeli stoji „?“):</span> <b>${rijec(fali, 'mjesto', 'mjesta', 'mjesta')}</b></button>` : ''}${bez ? `<button class="vodi bad" data-a="vodi" data-v="satnica" data-f="vsatnica"><span>Bez satnice:</span> <b>${radnika(bez)}</b></button>` : ''}${bb ? `<button class="vodi" data-a="vodi" data-v="banka" data-f="vbanka"><span>Iznos za banku nije upisan:</span> <b>${radnika(bb)}</b></button>` : ''}
    ${uNovcu ? '' : dugmeIznosi()}${zamrznut(mk()) ? '' : `<button data-a="bankaspisak">Učitaj spisak za banku</button>`}<button class="pri" data-a="preuzmiMj">Preuzmi ili pošalji</button>${zakljucan() || mk() > mk(T.y, T.m) || (tek && !krajMj()) ? '' : `<button data-a="poruka"${!tek && np ? ' class="pri"' : ''}>Provjera sati s radnicima${np ? '' : ' ✓'}</button>`}${najbolji().length ? '<button data-a="najbolji">Radnici mjeseca</button>' : ''}</div>
    <div class="gr">${z.map(r => { const ot = !!r.prep && !traje && !opisOdluke(r); return `<div class="li mjr">${sklDugme(`m-${r.id}`, `<span class="g">${esc(r.ime)}<small class="num">${r.fiksno != null && !r.sati ? 'fiksna plata' : `${fmt(r.sati)} h`}${r.fali ? ` <span class="bad">fale&nbsp;sati:&nbsp;${r.fali}</span>` : ''}${r.satnica == null && r.fiksno == null ? ' <span class="bad">nema satnice</span>' : ''}</small></span><b class="num">${iznosC(r.isp)} ${esc(prva())}</b>`, ot)}${skl(`m-${r.id}`, `<button class="who num" data-a="kalendar" data-id="${r.id}" data-f="k${r.id}"><span class="g">Sati po danima<small>${rijec(r.dan, 'dan', 'dana', 'dana')}${r.fiksno != null ? `, fiksna plata ${iznos(r.fiksno)} ${V}` : r.satnica == null ? ', <span class="bad">nema satnice</span>' : `, ${iznosS(r.satnica)} ${V} na sat = ${iznos(r.zar)} ${V}`}${r.fali ? ` <span class="bad">fale&nbsp;sati:&nbsp;${r.fali}</span>` : ''}</small></span><u>Pogledaj</u></button>
      <div class="bk num"><div><button data-a="banka" data-id="${r.id}" data-f="b${r.id}" aria-label="Na banku: ${esc(r.ime)}">${r.banka == null ? 'Upiši za banku' : `Na banku: ${iznos(r.banka)} ${V}`}</button><button data-a="avans" data-id="${r.id}" data-f="a${r.id}" aria-label="Avans: ${esc(r.ime)}">${r.rata ? `Rata avansa: ${iznos(r.rata)} ${V}` : 'Avans'}</button><button data-a="koriguj" data-id="${r.id}" data-f="o${r.id}" aria-label="Koriguj sate: ${esc(r.ime)}">${r.kor ? `Korekcija: ${predznak(r.kor)} h` : 'Koriguj sate'}</button>${(r.prep || odluka(r.id)) && !traje && !zamrznut(mk()) ? `<button class="${opisOdluke(r) ? '' : 'pri'}" data-a="preplata" data-id="${r.id}">${opisOdluke(r) ? 'Promijeni odluku' : 'Riješi preplatu'}</button>` : ''}${krajMj() ? `<button data-a="bonus" data-id="${r.id}" data-f="g${r.id}" aria-label="Bonus: ${esc(r.ime)}">${r.bonus ? `Bonus: ${iznos(r.bonus)} ${V}` : 'Bonus'}</button>` : r.bonus ? `<span class="bns">Bonus: ${iznos(r.bonus)} ${V}</span>` : ''}</div><span${r.prep && !traje ? ' class="bad"' : ''}>${r.prep ? traje ? 'Još nije zaradio za banku, fali' : 'Preplata na banci' : r.fiksno != null ? 'Ostaje u kešu' : 'Ostaje'}<b>${r.prep ? `${iznos(r.prep)} ${V}` : `${iznosC(r.isp)} ${esc(prva())}`}</b>${r.prep && !traje ? `<small>${opisOdluke(r) || 'nije riješeno'}</small>` : ''}${dvije() && !r.prep ? `<b>${iznosC(r.isp2)} ${druga()}</b>` : ''}${r.dug ? `<small>još duguje avans<br>${iznos(r.dug)} ${V}</small>` : ''}</span></div>`, ot)}</div>`; }).join('')}</div>`;
}
const danNaziv = d => `${d}. ${MJ[cur.m].toLowerCase()}, ${DAN[new Date(cur.y, cur.m, d).getDay()]}`;
const ljudiDan = (d, k = mk()) => Object.keys(mj(k).dani[d] || {}).length;
/* Današnji dan je na vrhu kartice i piše se odmah u nju; tekst se čuva sam, a najkasnije prije novog crtanja ekrana ili izlaska iz aplikacije */
let dnevnikZ = 0;
function sacuvajDanas() {
  const e = $('#danas'); if (!dnevnikZ || !e) return; clearTimeout(dnevnikZ); dnevnikZ = 0;
  const v = e.value.trim(), dan = +e.dataset.dan, k = e.dataset.k; if (v === ((mj(k).dnevnik || {})[dan] || '')) return;
  const m = mjW(k), staro = (m.dnevnik || {})[dan]; m.dnevnik = m.dnevnik || {}; if (v) m.dnevnik[dan] = v; else delete m.dnevnik[dan]; save(); neradniPoTekstu(k, dan, staro, v); osvjeziZvonce(); osvjeziStavke();
  const na = $('#nadan'); if (na) na.textContent = naDanu(dan);
}
/* Koliko je ljudi bilo na poslu i kakav je dan */
const naDanu = (d, k = mk()) => `${radnika(ljudiDan(d, k))}${neradni(d, k) ? ', neradni dan' : (mj(k).kisa || {})[d] ? ', kišni dan' : ''}`;
app.addEventListener('input', e => { if (e.target.id === 'danas') { clearTimeout(dnevnikZ); dnevnikZ = setTimeout(sacuvajDanas, 400); } });
function vDnevnik() {
  const isT0 = mk() === mk(T.y, T.m), ljudi = naDanu;
  const t = mj().dnevnik || {}, kraj = mk() < mk(T.y, T.m) ? 31 : mk() > mk(T.y, T.m) ? 0 : T.d;
  const l = Array.from({ length: dana() }, (_, i) => i + 1).filter(d => !(isT0 && d === T.d) && (t[d] || (mj().kisa || {})[d] || (mj().dnevnikSlike || {})[d] || (d <= kraj && ljudiDan(d)))).reverse(), ima = Object.keys(t).length;
  return `<div class="sec">${isT0 ? `<h2>Danas, ${danNaziv(T.d)}</h2><p class="m num">Na poslu: <span id="nadan">${ljudi(T.d)}</span></p>${potpisan(mk(), T.d) ? `<p class="op">${znak(jeList(danasIso()).sn.opis)}</p><p class="num">${opisLista(danasIso())}</p><button data-a="potpisan" data-v="${danasIso()}">Otvori potpisan dan</button>` : (mj().dnevnikGotov || {})[T.d] && t[T.d] ? `<p class="op">${znak(t[T.d])}</p><button data-a="izmijenidanas" data-f="danas">Izmijeni</button><p class="m">Za izmjenu dodirni dva puta.</p>` : `<label>Šta se radi<textarea id="danas" data-f="danas" data-dan="${T.d}" data-k="${mk()}" rows="5" maxlength="4000" autocapitalize="sentences">${esc(t[T.d] || '')}</textarea></label><button class="pri" data-a="gotovodanas">Gotovo</button><p class="m">Tekst se čuva sam dok pišeš.</p>`}${potpisan(mk(), T.d) ? '' : dnp(mk(), T.d)}${T.d > 1 ? `<button data-a="dnevnik" data-v="${T.d - 1}">Upiši za drugi dan</button>` : ''}` : `<button class="pri" data-a="dnevnik" data-v="${cur.d}">Upiši šta se radilo</button>`}${ima || Object.keys(mj().dnevnikSlike || {}).length || Object.keys(mj().dani).length ? '<button data-a="dnstampa">Dnevnik za štampu (A4)</button>' : ''}${ima || Object.keys(mj().dnevnikSlike || {}).length ? `<button data-a="dnpdf">PDF dnevnika za ${MJ[cur.m].toLowerCase()}</button>${isT0 && (t[T.d] || (mj().dnevnikSlike || {})[T.d]) ? '<button data-a="dnpdfdan">PDF samo za danas</button>' : ''}<button data-a="xdnevnik">Preuzmi Excel tabelu</button>` : '<p class="m">Svaki dan opiši radove svojim riječima. Broj radnika se dodaje sam, iz kartice s današnjim datumom.</p>'}</div>${isT0 && l.length ? '<h2>Raniji dani</h2>' : ''}
    <div class="gr">${l.map(d => `<div class="li"><button class="who" data-a="dnevnik" data-v="${d}" data-f="n${d}"><span class="g">${danNaziv(d)}<small class="num">${ljudi(d)}</small><span class="op${t[d] ? '' : ' m'}">${t[d] ? znak(t[d]) : 'Nije upisano šta se radilo.'}</span>${((mj().dnevnikSlike || {})[d] || []).length ? `<small class="num">${rijec(mj().dnevnikSlike[d].length, 'slika', 'slike', 'slika')}</small>` : ''}${jeList(danK(mk(), d)) ? `<small class="num">${opisLista(danK(mk(), d))}</small>` : ''}</span></button></div>`).join('')}</div>`;
}
/* Zbir goriva po radniku; vrijedi i za radnika koji je u međuvremenu skinut iz spiska */
function gorivo(k = mk()) {
  const l = [...(mj(k).gorivo || [])].sort((a, b) => a.dan - b.dan), zb = x => r2(x.reduce((s, g) => s + g.litara, 0));
  const grupe = (sve, cije, ime) => [...new Set(sve.map(cije))].map(id => { const x = sve.filter(g => cije(g) === id); return { id, ime: ime(id), puta: x.length, litara: zb(x), l: x }; }).sort(poImenu);
  const r = l.filter(g => !g.vozilo && !g.ostali), v = l.filter(g => g.vozilo), o = l.filter(g => g.ostali);
  return { l, uk: zb(l), po: grupe(r, g => g.radnik, id => radnik(id).ime), poUk: zb(r), voz: grupe(v, g => g.vozilo, id => vozilo(id).naziv), vozUk: zb(v), ost: grupe(o, g => g.ostali, id => ostalo(id).ime), ostUk: zb(o) };
}
const izVozila = n => rijec(n, 'vozilo', 'vozila', 'vozila');
function vGorivo() {
  const g = gorivo(), dani = [...new Set(g.l.map(x => x.dan))], q = pitanjaGoriva().length, pita = q ? `<div class="note"><p>S drugog telefona: ${cekaOdgovor(q)} tvoj odgovor.</p><button class="pri" data-a="stiglo">Odgovori</button></div>` : '';
  const kvar = povezano() && vezaKod && vezaKod !== 200 ? `<div class="note"><p>Baza sada ne prima i ne šalje podatke (greška ${vezaKod}), pa gorivo ne stiže samo.</p><button data-a="vezatel">Popravi vezu</button></div>` : '';
  if (!spisak().length && !g.l.length) return `${kvar}${pita}${vCisterna()}<div class="sec"><h2>Za ${MJ[cur.m].toLowerCase()} još nema spiska radnika</h2><p>Prvo dodaj radnike, pa ovdje upisuješ ko je koliko goriva nasuo.</p><button class="pri" data-a="tab" data-v="spisak">Otvori spisak radnika</button><button data-a="novogorivo">Upiši gorivo za vozilo ili ostale</button><button data-a="ostali">Spisak ostalih</button></div>${vSipac()}`;
  return `${kvar}${pita}${vCisterna()}<div class="sec"><dl class="uk num">${g.voz.length || g.ost.length ? `<dt>Radnici</dt><dd>${fmt(g.poUk)} l</dd>${g.voz.length ? `<dt>Vozila</dt><dd>${fmt(g.vozUk)} l</dd>` : ''}${g.ost.length ? `<dt>Ostali</dt><dd>${fmt(g.ostUk)} l</dd>` : ''}` : ''}<dt><b>Ukupno goriva</b></dt><dd><b>${fmt(g.uk)} l</b></dd></dl><button class="pri" data-a="novogorivo">Upiši gorivo</button>${spisak().length ? '' : '<button data-a="tab" data-v="spisak">Otvori spisak radnika</button>'}<button data-a="ostali">Spisak ostalih</button>
    ${g.l.length ? '<div class="row"><button data-a="pdfgorivo">Preuzmi PDF</button><button data-a="xgorivo">Preuzmi Excel</button></div>' : ''}</div>
    ${tabelaGoriva('Po vozilu', g.voz, znakV)}${tabelaGoriva('Ostali', g.ost, esc)}${gorivoPoRadniku(g)}${dani.length ? '<h2>Po danima</h2>' : ''}
    ${dani.map(d => { const x = g.l.filter(y => y.dan === d); return `<div class="dan"><div class="dt num"><b>${danNaziv(d)}</b><span>${fmt(x.reduce((s, y) => s + y.litara, 0))} l</span></div>
      ${x.map(y => `<div class="li"><button class="who num" data-a="gorivo" data-id="${y.id}" data-f="g${y.id}"><span class="g">${kakoPise(koJe(y))}</span><b>${fmt(y.litara)} l</b></button></div>`).join('')}</div>`; }).join('')}${vSipac()}`;
}
/* ---- Koliko goriva pripada kom radniku, po udaljenosti i danima na poslu ---- */
/* Za mjesec važi zadnja lokacija upisana do tada, a za mjesece prije prvog upisa prva */
const gradiliste = (k = mk(T.y, T.m)) => vazi(S.gradilista, k);
const DUZ = JAVNA ? 0 : 10, duzina = g => g.duz ?? DUZ;
const kmDo = (t, g) => t && g ? g.ruc[t] ?? g.km[t] ?? null : null;
/* Odakle je radnik i spava li na gradilištu. Kad mjesec prođe, to mu ostane zapamćeno, da kasnija selidba ne mijenja stare račune. */
function putnik(id, k = mk()) {
  const zap = j => (mj(j).putnici || {})[id]; if (zap(k)) return zap(k);
  if (k < mk(T.y, T.m)) for (const j of Object.keys(S.mjeseci).filter(j => j > k).sort()) { const x = ranije(id, j)[0] || zap(j); if (x) return x; } // tada nije bilo upisano: prvo koje je upisano poslije
  return radnik(id);
}
function zapamtiProsle() {
  for (const [k, m] of Object.entries(S.mjeseci)) if (!losi && k < mk(T.y, T.m) && !m.putnici && S.gradilista.some(g => g.od <= k))
    m.putnici = Object.fromEntries([...new Set([...Object.values(m.dani).flatMap(d => Object.keys(d)), ...Object.keys(m.fiksno || {}).filter(id => daniTu(id, k).length)])].map(radnik).filter(r => r.odakle).map(r => [r.id, { odakle: r.odakle, spava: !!r.spava }]));
}
/* Put od kuće do gradilišta i nazad za svaki dan na poslu; ko spava na gradilištu, ide kući jednom za svaki niz uzastopnih radnih dana.
   l: litara do sada, kraj: do kraja mjeseca, sa svim preostalim danima osim nedjelje, jer se rezervoar puni unaprijed. kuci: odlasci onih koji spavaju na gradilištu.
   prije: kako je bilo do nekog dana u mjesecu, ako se u međuvremenu promijenilo. */
function pripada(id, k = mk()) {
  const g = gradiliste(k), sad = putnik(id, k), km = kmDo(sad.odakle, g); if (km == null) return null;
  const st = [...ranije(id, k), { ...sad, do: 31 }].map(s => ({ ...s, km: kmDo(s.odakle, g) })), stanje = d => st.find(s => d <= s.do); if (st.some(s => s.km == null)) return null;
  const radio = daniTu(id, k).map(Number), y = +k.slice(0, 4), m = k.slice(5) - 1, ovaj = mk(T.y, T.m), jos = [];
  if (k >= ovaj) for (let d = k > ovaj ? 1 : T.d; d <= dana(y, m); d++) if (new Date(y, m, d).getDay() && !radio.includes(d)) jos.push(d);
  const put = l => l.sort((a, b) => a - b).reduce((z, d, i) => { const s = stanje(d), ide = !s.spava || l[i - 1] !== d - 1 || stanje(d - 1) !== s; return ide ? { km: z.km + 2 * (s.km + duzina(g)), kuci: z.kuci + !!s.spava } : z; }, { km: 0, kuci: 0 });
  const l = x => Math.round(x.km * g.l100 / 100), a = put([...radio]);
  return { km, dana: radio.length, kuci: a.kuci, l: l(a), kraj: l(put([...radio, ...jos])), prije: st.slice(0, -1) };
}
/* Radnici koji su nasuli više nego što im pripada do kraja mjeseca */
const previse = (k = mk()) => gorivo(k).po.map(p => { const x = pripada(p.id, k); return { ...p, ...x, k, vise: x ? Math.round(p.litara - x.kraj) : 0 }; }).filter(p => p.vise > 0);
const nepitani = k => previse(k).filter(p => !((mj(k).gorivoPitanje || {})[p.id] >= p.litara));
/* „do 15.12.: Tešanj 18 km, ide kući“ */
const bilo = (s, sad, m, km) => `do&nbsp;${s.do}.${m + 1}.: ${s.odakle === sad ? '' : `${esc(s.odakle)}${km == null ? '' : ` ${fmt(km)}&nbsp;km`}, `}${s.spava ? 'spava na gradilištu' : 'svaki dan ide kući'}`;
const tabelaGoriva = (naslov, l, ime) => l.length ? `<div class="sec"><h2>${naslov}</h2><table class="num"><tbody>${l.map(p => `<tr><th scope="row">${ime(p.ime)}</th><td>${fmt(p.litara)} l</td></tr>`).join('')}</tbody></table></div>` : '';
function gorivoPoRadniku(g) {
  const gr = gradiliste(mk()), tabela = tabelaGoriva('Po radniku', g.po, esc);
  if (!gr) return `<div class="note"><p>Upiši gdje je gradilište, pa će ovdje pisati koliko goriva otprilike pripada kom radniku.</p><button class="pri" data-a="lokacija">Upiši lokaciju gradilišta</button></div>${tabela}`;
  const vise = new Map(previse().map(p => [p.id, p])), litara = new Map(g.po.map(p => [p.id, p.litara])), radili = [...Object.values(mj().dani).flatMap(d => Object.keys(d)), ...Object.keys(mj().fiksno || {}).filter(id => daniTu(id).length)];
  const l = [...new Set([...radili, ...litara.keys()])].map(id => ({ ...radnik(id), ...putnik(id), p: pripada(id), l: litara.get(id) || 0, v: vise.get(id) })).sort((a, b) => !!b.v - !!a.v || poImenu(a, b));
  if (!l.length) return `<p class="m">Gradilište: ${esc(gr.naziv)}. Kad u kartici s današnjim datumom označiš ko je na poslu, ovdje će pisati koliko goriva kome pripada.</p>`;
  const bez = l.filter(r => !r.odakle && !r.arhiva && r.id in mj().spisak).length, bezKm = r => [r, ...ranije(r.id, mk())].map(s => s.odakle).find(t => kmDo(t, gr) == null), nema = [...new Set(l.filter(r => r.odakle && !r.p).map(bezKm))], pitan = mj().gorivoPitanje || {};
  const opis = r => r.p ? `${esc(r.odakle)} ${fmt(r.p.km)}${duzina(gr) ? `&nbsp;+&nbsp;${fmt(duzina(gr))}` : ''}&nbsp;km, ${rijec(r.p.dana, 'dan', 'dana', 'dana').replace(' ', '&nbsp;')} na poslu${r.spava ? `<br>spava na gradilištu${r.p.prije.length ? '' : `, odlazaka kući:&nbsp;${r.p.kuci}`}` : ''}${r.p.prije.map(s => `<br>${bilo(s, r.odakle, cur.m, s.km)}`).join('')}<br>${r.p.kraj > r.p.l ? `pripada do sada oko&nbsp;${r.p.l}&nbsp;l<br>za cijeli mjesec oko&nbsp;${r.p.kraj}&nbsp;l` : `pripada oko&nbsp;${r.p.l}&nbsp;l`}` : r.odakle ? `${esc(bezKm(r))}: kilometri nisu poznati` : 'nije upisano odakle je';
  return `<div class="sec"><h2>Po radniku</h2><p class="m num">Računa se put od kuće do gradilišta (${esc(gr.naziv)}) i nazad${duzina(gr) ? `, uz još ${fmt(duzina(gr))}&nbsp;km duž gradilišta u svakom pravcu` : ''}, ${fmt(gr.l100)}&nbsp;l na 100&nbsp;km, za svaki dan na poslu, a ko spava na gradilištu, za svaki odlazak kući.${N && N.fuelAlert && mk() === mk(T.y, T.m) ? ' Obavještenje stiže kad neko pređe količinu za cijeli mjesec.' : ''}${mj().putnici ? ' Odakle je ko i gdje spava uzima se kako je bilo upisano tog mjeseca.' : ''}</p>
    ${bez ? `<div class="note"><p>Bez upisanog mjesta: ${radnika(bez)}.</p><button data-a="spavanje">Upiši odakle su</button></div>` : ''}${nema.length ? `<div class="note"><p>Upiši koliko je do gradilišta:</p>${nema.map(t => `<button data-a="uredimjesto" data-sp="gradovi" data-k="${mk()}" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}</div>
    <div class="gr">${l.map(r => `<div class="li" data-id="${r.id}"><div class="who num"><span class="g"><b>${esc(r.ime)}</b><small>${opis(r)}</small></span><span class="nas"><small>nasuto</small><b>${fmt(r.l)}&nbsp;l</b></span></div>${r.v ? `<div class="pit num"><span class="bad">${r.v.vise}&nbsp;l više od predviđenog</span>${N && N.viber ? `<button class="ed vb" data-a="pitanje" data-id="${r.id}" data-f="pi${r.id}" aria-label="Pitaj na Viberu: ${esc(r.ime)}">${VB}${pitan[r.id] >= r.l ? 'Pitano ✓' : 'Pitaj'}</button>` : ''}</div>` : ''}</div>`).join('')}</div>`;
}
/* Ko je preko predviđenog, a nije pitan. Prošli mjesec se gleda od trećeg dana, kad su upisani i zadnji dani; prije toga samo ono što je već javljeno. */
const javljeno = p => (mj(p.k).gorivoJavljeno || {})[p.id];
function zaPitati() {
  const pr = new Date(T.y, T.m - 1, 1), k = mk(pr.getFullYear(), pr.getMonth()); if (!S.gradilista.length) return [];
  return [...(gradiliste(k).od <= k ? nepitani(k).filter(p => T.d > 2 || javljeno(p)) : []), ...nepitani(mk(T.y, T.m))];
}
/* Obavještenje čim neko pređe predviđenu količinu, za iste litre samo jednom. Kad se upis ispravi, tekst koji još stoji se tiho promijeni. */
let gorivoObav = null, racunaKm = false, nemaKarte = false;
function provjeriGorivo() {
  if (losi) return;
  const gledano = T; T = danas(); // skrivena aplikacija pamti dan kad je zadnji put gledana, a gorivo stiže i tada
  let mijenja = false; // manje litara poslije ispravke: novo prekoračenje se opet javlja
  for (const [k, m] of Object.entries(S.mjeseci)) for (const p of ['gorivoJavljeno', 'gorivoPitanje']) if (m[p]) {
    const lit = new Map(gorivo(k).po.map(x => [x.id, x.litara])); for (const id in m[p]) { const x = lit.get(id) || 0; if (x < m[p][id]) { mijenja = true; if (x) m[p][id] = x; else delete m[p][id]; } }
  }
  const l = zaPitati(), novi = l.filter(p => !(javljeno(p) >= p.litara)), ljudi = new Set(l.map(p => p.id)).size, za = p => `za ${MJ[p.k.slice(5) - 1].toLowerCase()} je predviđeno oko ${p.kraj} l`;
  const [n, t] = !l.length ? ['', ''] : l.length === 1 ? [`${l[0].ime}: ${fmt(l[0].litara)} l goriva`, `${za(l[0]).replace('z', 'Z')}. Dodirni ako želiš da pitaš na Viberu.`]
    : [ljudi === 1 ? `${l[0].ime}: više goriva od predviđenog` : `Više goriva od predviđenog: ${radnika(ljudi)}`, l.map(p => `${p.ime}: ${fmt(p.litara)} l, ${za(p)}`).join('\n')];
  if (novi.length || n + t !== gorivoObav) {
    const ok = !N || !N.fuelAlert || N.fuelAlert(n, t, !!novi.length); gorivoObav = n + t; // dok obavještenja nisu dozvoljena, ne broji se kao javljeno
    if (ok) for (const p of novi) { const m = mjW(p.k); (m.gorivoJavljeno = m.gorivoJavljeno || {})[p.id] = p.litara; mijenja = true; }
  }
  if (mijenja) save();
  T = gledano;
}
/* Dok se računaju kilometri za novu lokaciju, obavještenje koje stoji se ne dira; dopuniKm na kraju čuva, pa se provjera ponovi */
const pratiGorivo = () => { if (S.gradilista.length) dopuniKm(); if (!racunaKm) provjeriGorivo(); };
/* Kilometri s karte za mjesta koja ih još nemaju; karta se učitava samo tada */
const svaMjesta = () => [...new Set([...S.gradovi, ...[...S.radnici, ...Object.values(S.mjeseci).flatMap(m => [...Object.values(m.putnici || {}), ...Object.values(m.selidbe || {}).flat()])].map(r => r.odakle).filter(Boolean)])];
async function dopuniKm() {
  const fali = () => S.gradilista.flatMap(g => g.x == null ? [] : svaMjesta().filter(t => !(t in g.km)).map(t => [g, t])); if (losi || racunaKm || !fali().length) return;
  if (nemaKarte) return; racunaKm = true; nemaKarte = !await KARTA.ucitaj(); racunaKm = false;
  if (!nemaKarte) for (const [g, t] of fali()) {
    const tu = KARTA.blizu(g.x, g.y), sam = S.naKarti[t] && S.naKarti[t].sam, m = sam ? KARTA.blizu(S.naKarti[t].x, S.naKarti[t].y) : KARTA.nadji(t, tu)[0];
    g.km[t] = m ? KARTA.km(tu, m) : null;
    if (m && !sam && g === gradiliste()) S.naKarti[t] = { x: m.x, y: m.y, opis: KARTA.opis(m, t, tu) };
  }
  if (nemaKarte) provjeriGorivo(); else save(); const a = document.activeElement; if (['gorivo', 'vise'].includes(tab) && !(app.contains(a) && a.tagName === 'INPUT' && a.value)) render();
}
/* Zadaci završeni prije 24 h se brišu. Prije verzije 3.5 pamtio se samo dan, pa se računa od kraja tog dana. */
const krajZadatka = z => { const [y, m, d] = z.uradjeno.split('-'); return z.kad ?? +new Date(y, m - 1, +d + 1); };
function ocistiZadatke() {
  if (losi || dlg.open) return;
  const l = S.zadaci.filter(z => !z.uradjeno || Date.now() - krajZadatka(z) < 864e5); if (l.length === S.zadaci.length) return;
  S.zadaci = l; save(); if (tab === 'todo' && !$('#novizad').t.value.trim()) render();
}
const otvoreni = () => S.zadaci.filter(z => !z.uradjeno);
const zaostalih = () => otvoreni().filter(z => z.dan && z.dan < iso(T.y, T.m, T.d)).length; // upisani juče ili ranije
/* Nov zadatak ili mjesto koje se još kuca ostaje i kad se ekran ponovo nacrta, npr. poslije dodira na obavještenje */
const nedodato = {};
function vZadaci() {
  const danas = iso(T.y, T.m, T.d), o = otvoreni(), g = S.zadaci.filter(z => z.uradjeno).sort((a, b) => krajZadatka(b) - krajZadatka(a));
  const red = z => `<div class="rd zd${z.uradjeno ? ' gotov' : ' tu'}"><button class="who" role="checkbox" aria-checked="${!!z.uradjeno}" data-a="zavrsen" data-id="${z.id}" data-f="zz${z.id}"><span class="box"></span><span class="g"><s>${znak(z.tekst)}</s>${z.uradjeno ? z.uradjeno === danas ? '' : `<small>završeno ${dmy(z.uradjeno)}</small>` : z.dan < danas ? `<small>preneseno, od ${dmy(z.dan)}</small>` : ''}</span></button><button class="h ma" data-a="zadatak" data-id="${z.id}" data-f="zi${z.id}" aria-label="Izmijeni: ${esc(z.tekst)}">Izmijeni</button></div>`;
  return `<form class="sec" id="novizad" novalidate><label>Novi zadatak<span class="uz"><input name="t" maxlength="300" autocomplete="off" autocapitalize="sentences" placeholder="npr. naručiti armaturu" value="${esc(nedodato.novizad || '')}" data-f="nz"><button class="pri">Dodaj</button></span></label></form>
    ${objasni('todo', o.length ? `<h2>Nezavršeno (${o.length})</h2>` : `<span class="m">${g.length ? 'Sve je završeno.' : 'Nema nezavršenih zadataka.'}</span>`, `Dodirni krug kad je zadatak završen. Završeni se sami brišu poslije 24 sata, a nezavršeni prenose u sljedeći dan.${N && N.reminders ? ' Podsjetnik stiže na svaki puni sat, od 8:00 do 17:00.' : ''}`, !S.zadaci.length)}${o.length ? `<div class="rds">${o.map(red).join('')}</div>` : ''}
    ${g.length ? `<h2>Završeno (${g.length})</h2><div class="rds">${g.map(red).join('')}</div>` : ''}`;
}
/* Registracija: {tekst, hitno} */
const doDana = d => Math.round((Date.UTC(d.slice(0, 4), d.slice(5, 7) - 1, d.slice(8)) - Date.UTC(T.y, T.m, T.d)) / 864e5);
const poGodini = d => `${+d.slice(0, 4) + 1}${d.slice(4).replace('-02-29', '-02-28')}`;
/* HTZ oprema (radno odijelo i cipele) traje godinu dana od zaduženja, a nova se poručuje 10 dana prije toga. Računaju se radnici iz spiska za ovaj mjesec,
   a dok spisak nije napravljen iz zadnjeg. Isto pravilo ima htz() u Podsjetnik.java, koji tada šalje obavještenje. */
const HTZ_DANA = 10, zadnjiSpisak = () => Object.keys(S.mjeseci).filter(m => m <= mk(T.y, T.m) && Object.keys(S.mjeseci[m].spisak).length).sort().pop();
function htz(r) {
  if (!r.htz || !r.htz.zaduzio) return null;
  const rok = poGodini(r.htz.datum), dana = doDana(rok), k = zadnjiSpisak();
  return { rok, dana, poruci: dana <= HTZ_DANA && !r.arhiva && !!k && r.id in S.mjeseci[k].spisak };
}
const zaHtz = () => S.radnici.filter(r => (htz(r) || {}).poruci).sort(poImenu);
const velicine = ({ odijelo: o, cipele: c }) => [o && `odijelo ${o}`, c && `cipele ${c}`].filter(Boolean).join(', ') || 'veličine nisu upisane';
function dugmeHtz(r) {
  const x = htz(r), st = !r.htz ? 'nije upisano' : !x ? 'nije zadužio' : x.poruci ? 'poruči novu' : `zadužio ${dmy(r.htz.datum)}`;
  return `<button class="htz num" data-a="htz" data-id="${r.id}" data-f="h${r.id}" aria-label="HTZ OPREMA: ${esc(r.ime)}, ${st}">HTZ OPREMA<span${x && x.poruci ? ' class="bad"' : ''}>${st}</span></button>`;
}
function registracija(v) {
  if (!v.reg || !v.istek) return null;
  const d = doDana(v.istek);
  return { dana: d, nivo: d > 25 ? 30 : d > 15 ? 25 : d > 7 ? 15 : `dan${d}`, hitno: d <= 30, tekst: `registracija ${d < 0 ? 'istekla' : 'do'} ${dmy(v.istek)}${d < 0 ? '' : d === 0 ? ' (danas)' : ` (još ${rijec(d, 'dan', 'dana', 'dana')})`}` };
}
/* Ko je gdje bio: jedan zapis po radniku i danu, samo za dane kad je bio na poslu */
/* Prvo mašine po nazivu, pa radnici bez mašine po radnom mjestu */
const poMasini = (a, b) => !a.v - !b.v || poNazivu(a, b) || (a.v ? 0 : a.t.localeCompare(b.t, 'hr')) || poImenu(a, b);
function poMasinama(k = mk()) {
  const m = mj(k);
  return Object.keys(m.mjesta || {}).flatMap(d => Object.entries(m.mjesta[d]).filter(([id, x]) => x && id in (m.dani[d] || {})).map(([id, x]) => { const { v, t } = raz(x); return { dan: +d, id, v, t, naziv: v ? vozilo(v).naziv : '', ime: radnik(id).ime, sati: m.dani[d][id] }; }))
    .sort((a, b) => a.dan - b.dan || poMasini(a, b));
}
function pregledMasine(id) {
  const l = poMasinama().filter(x => x.v === id), dani = [...new Set(l.map(x => x.dan))];
  otvori(`<div class="f"><div><h2>${znakV(vozilo(id).naziv)}</h2><p class="m">${naziv(mk())}., ko je radio po danima</p></div>${dani.length ? `<table class="num"><tbody>${dani.map(d => `<tr><th scope="row">${danNaziv(d)}</th><td class="ko">${l.filter(x => x.dan === d).map(x => `${esc(x.ime)}${x.sati == null ? '' : `, ${fmt(x.sati)}&nbsp;h`}`).join('<br>')}</td></tr>`).join('')}</tbody></table>` : '<p>U ovom mjesecu još niko nije upisan. Upisuje se samo kad u kartici s današnjim datumom označiš radnika koji ovdje radi.</p>'}
    <button class="pri dno" data-a="zatvori">Zatvori</button></div>`);
}
function vVozila() {
  const red = v => {
    const g = registracija(v), q = S.kvarovi.filter(x => x.vozilo === v.id && !x.popravljeno).length, ko = S.radnici.filter(r => !r.arhiva && r.vozilo === v.id).sort(poImenu).map(r => esc(r.ime)).join(', ');
    return `<div class="li"><button class="who num" data-a="vozilo" data-id="${v.id}" data-f="v${v.id}"><span class="g">${znakV(v.naziv)}<small>${[opisStanja(v), v.reg && v.tablica ? esc(v.tablica) : '', g ? `<span class="${g.hitno ? 'bad' : ''}">${g.tekst}</span>` : '', ko ? `radi: ${ko}` : '', q ? `<span class="bad">u kvaru: ${q}</span>` : ''].filter(Boolean).join('<br>')}</small></span></button>${redSlika(v)}<div class="row kv pr"><button data-a="posada" data-id="${v.id}" data-f="o${v.id}" aria-label="${ko ? 'Promijeni radnika' : 'Dodijeli radnika'}: ${esc(v.naziv)}">${ko ? 'Promijeni radnika' : 'Dodijeli radnika'}</button><button data-a="podanima" data-id="${v.id}" data-f="z${v.id}" aria-label="Po danima: ${esc(v.naziv)}">Po danima</button>${dugmeMasina(v)}${dugmeSlika(v)}${g && g.hitno ? `<button data-a="produzi" data-id="${v.id}">Javi ili produži registraciju</button>` : ''}</div></div>`;
  }, m = vozila('masina'), a = vozila('auto'), ima = poMasinama().length;
  return `<div class="sec"><button class="pri" data-a="novovozilo">Dodaj mašinu ili auto</button>${m.length || a.length ? '' : '<p class="m">Upiši radne mašine i auta. Za auta možeš pratiti registraciju, a mašinu izabrati kao radno mjesto radnika i uz nju upisivati kvarove.</p>'}</div>
    ${dioStanja()}${ima ? `<div class="sec"><button data-a="xmasine">Preuzmi Excel: ko je bio na čemu</button><p class="m">Za ${MJ[cur.m].toLowerCase()}, po danima, sa satima.</p></div>` : ''}
    ${m.length ? `<h2>Radne mašine</h2><div class="gr">${m.map(red).join('')}</div>` : ''}${a.length ? `${a.some(v => v.reg) ? objasni('auta', '<h2>Auta</h2>', 'Podsjetnik za registraciju stiže 30, 25, 15 i 7 dana prije isteka, a zatim svaki dan dok ne označiš da je produžena.') : '<h2>Auta</h2>'}<div class="gr">${a.map(red).join('')}</div>` : ''}`;
}
/* Kvarovi iz ovog mjeseca i raniji koji na početku mjeseca još nisu bili popravljeni */
const kvarovi = (k = mk()) => S.kvarovi.filter(q => q.dan.slice(0, 7) <= k && (q.dan.slice(0, 7) === k || !q.popravljeno || q.popravljeno.slice(0, 7) >= k)).sort((a, b) => a.dan < b.dan ? -1 : a.dan > b.dan ? 1 : 0);
function vKvarovi() {
  if (!S.vozila.length) return '<div class="sec"><h2>Još nema upisanih mašina</h2><p>Prvo upiši mašine i auta, pa ovdje vodiš šta je u kvaru, a šta je popravljeno.</p><button class="pri" data-a="tab" data-v="vozila">Otvori vozila i mašine</button></div>';
  const l = kvarovi(), o = l.filter(q => !q.popravljeno), p = l.filter(q => q.popravljeno);
  const red = q => `<div class="li${q.popravljeno ? ' gotov' : ''}"><button class="who" role="checkbox" aria-checked="${!!q.popravljeno}" aria-label="Popravljeno: ${esc(vozilo(q.vozilo).naziv)}, ${esc(q.opis)}" data-a="popravljeno" data-id="${q.id}" data-f="q${q.id}"><span class="box"></span><span class="g"><s>${znakV(vozilo(q.vozilo).naziv)}</s><span class="op"><s>${znak(q.opis)}</s></span><small class="num">od ${dmy(q.dan)}${q.popravljeno ? `, popravljeno ${dmy(q.popravljeno)}` : ''}</small></span></button>
    <div class="row kv">${N && N.viber && !q.popravljeno ? `<button class="vb" data-a="kvarviber" data-id="${q.id}">${VB}Pošalji na Viber</button>` : ''}<button data-a="kvar" data-id="${q.id}">Izmijeni</button></div></div>`;
  return `<div class="sec"><button class="pri" data-a="novikvar">Upiši kvar</button>${l.length ? '<div class="row"><button data-a="pdfkvar">Preuzmi PDF</button><button data-a="xkvar">Preuzmi Excel</button></div>' : `<p class="m">Za ${MJ[cur.m].toLowerCase()} nema upisanih kvarova.</p>`}</div>
    ${o.length ? `${objasni('kv', `<h2>U kvaru (${o.length})</h2>`, 'Kvačicom označi šta je popravljeno. Nepopravljeno se prenosi u sljedeći mjesec.')}<div class="gr">${o.map(red).join('')}</div>` : ''}${p.length ? `<h2>Popravljeno (${p.length})</h2><div class="gr">${p.map(red).join('')}</div>` : ''}`;
}
const REDOVNI = JAVNA ? 0 : 2000;
const redovni = (k = mk()) => { const l = S.redovni.filter(x => x.od <= k).sort((a, b) => a.od < b.od ? -1 : 1); return l.length ? l[l.length - 1].iznos : REDOVNI; };
function kes(k = mk()) {
  const o = obracun(k), red = redovni(k), poc = isplata(red), tr = sviTroskovi(k), zb = p => r2(o.reduce((s, r) => s + Math.max(0, r[p]), poc[p]));
  const plate = zb('isp'), plate2 = zb('isp2'), tr2 = r2(uDrugu(tr));
  return { o, plate, red, tr, uk: r2(plate + tr), plate2, tr2, uk2: r2(plate2 + tr2) };
}
/* Šta se u kartici Keš prikazuje: u tekućem mjesecu su plate za ranije mjesece dok se ne označe kao isplaćene, a plate za tekući se ne računaju; troškovi su iz trZaKes(); u drugim mjesecima su samo troškovi tog mjeseca */
function kesZa(k = mk()) {
  const x = kes(k), cek = k === mk(T.y, T.m) ? neplaceni() : [], l = k >= mk(T.y, T.m) ? cek.map(m => ({ m, ...kes(m) })) : [{ m: '', ...x }], zb = p => l.reduce((s, y) => r2(s + y[p]), 0);
  const t = k === mk(T.y, T.m) ? trZaKes(k) : { prije: 0, tr: x.tr, pokriveno: 0, uk: x.tr }, red = (n, a) => [n, a, r2(uDrugu(a))];
  const tr = [...(t.prije > 0 ? [red(raniji(t.prije), t.prije)] : []), red(t.prije > 0 ? 'Troškovi ovaj mjesec' : 'Troškovi', t.tr), ...(t.pokriveno ? [red('Plaćeno zaduženim', -t.pokriveno)] : [])];
  return { l, cek, x, o: l.flatMap(y => y.o), tr, uk: r2(zb('plate') + t.uk), uk2: r2(zb('plate2') + uDrugu(t.uk)) };
}
const POMJ = '<button class="pomj" data-a="kespomj" data-f="kespomj" aria-label="Keš po mjesecima"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12a8.8 8.8 0 1 0 2.9-6.5L3.4 8.2M3.4 3.4v4.8h4.8M12.3 7.2v5.1l3.6 2.2"/></svg></button>';
function vKes() {
  const x = kesZa(), k = mk(), pl = mj().placeno, dva = dvije(), KM = (a, b) => money(uEuru() ? b : a), E = (a, b) => money(uEuru() ? a : b), v1 = uEuru() ? 'KM' : esc(S.valuta);
  const red = (t, a, b, kl = '') => `<tr class="${kl}"><th scope="row">${t}</th><td>${KM(a, b)}</td>${dva ? `<td>${E(a, b)}</td>` : ''}</tr>`;
  const fali = x.o.reduce((s, r) => s + r.fali, 0), bez = x.o.filter(r => r.satnica == null && r.fiksno == null).length, minus = x.o.filter(r => r.ost < 0).length;
  return `<div class="sec"><div class="kes num">${POMJ}${DUGME_KOV}<p>Ukupno keša za preuzeti</p><b>${KM(x.uk, x.uk2)} ${v1}</b>${dva ? `<b>${E(x.uk, x.uk2)} EUR</b>` : ''}</div>
    <table class="num"><thead><tr><td></td><th scope="col">${v1}</th>${dva ? '<th scope="col">EUR</th>' : ''}</tr></thead><tbody>
      ${x.l.map(y => red(y.m ? `Plate za ${zaMj(y.m)}` : JAVNA && y.red ? 'Plate i redovni troškovi' : 'Plate u kešu', y.plate, y.plate2)).join('')}${x.tr.map(y => red(...y)).join('')}${red('Ukupno', x.uk, x.uk2, 'jak')}</tbody></table>
    ${x.cek.map(m => `<button data-a="placeno" data-v="${m}">Plate za ${zaMj(m)} su isplaćene</button>`).join('')}${k >= mk(T.y, T.m) ? `${x.cek.length || k > mk(T.y, T.m) ? '' : '<p class="m">Nema neisplaćenih plata.</p>'}${k > mk(T.y, T.m) ? '' : `<button class="tekp num" data-a="tab" data-v="mjesec" data-g="novac" data-f="tekp"><span>Plate za ${zaMj(k)} do sada</span><b>${KM(x.x.plate, x.x.plate2)} ${v1}</b></button>`}` : ''}${k >= PRATI_OD && k < mk(T.y, T.m) && x.o.some(r => radio(r.id, k)) ? pl ? `<p class="num">Plate su isplaćene ${dmy(pl)}</p><button data-a="nijeplaceno" data-v="${k}">Ipak nisu isplaćene</button>` : `<button data-a="placeno" data-v="${k}">Plate za ${zaMj(k)} su isplaćene</button>` : ''}
    ${fali || bez ? `<p class="bad">Iznos za plate još nije potpun: ${[fali ? `na ${rijec(fali, 'mjestu', 'mjesta', 'mjesta')} nisu upisani sati` : '', bez ? `bez satnice ${radnika(bez)}` : ''].filter(Boolean).join(', ')}.</p>` : ''}
    ${k < mk(T.y, T.m) ? dioRazlike(k) : ''}${minus ? `<p class="m">Na banku je više od zarade: ${radnika(minus)}. To ne umanjuje keš za ostale.</p>` : ''}
    ${objasni('kes', '<span class="m">Šta ulazi u zbir</span>', `${k >= mk(T.y, T.m) ? `Plate za ${zaMj(k)} nisu u zbiru, ulaze tek kad mjesec prođe. ` : ''}Plate su sa bonusima, poslije odbijanja banke i avansa, za svakog radnika zaokružene na veći cijeli broj.${dva ? ' Kurs: 1 EUR = 1,95583 KM.' : ''}`)}<button class="pri" data-a="slikakes">Napravi sliku</button></div>`;
}
/* Keš po mjesecima: isti iznosi kao u kartici Keš, za mjesece do ovog u kojima je bilo radnika ili troškova */
const kesMjeseci = () => Object.keys(S.mjeseci).filter(k => k <= mk(T.y, T.m) && (Object.keys(S.mjeseci[k].spisak).length || sviTroskovi(k))).sort();
function formaKesMjeseci(god = String(T.y)) {
  const sve = kesMjeseci(), godine = [...new Set([...sve.map(k => k.slice(0, 4)), String(T.y)])].sort(), i = godine.indexOf(god), dva = dvije(), v1 = uEuru() ? 'KM' : esc(S.valuta);
  const l = sve.filter(k => k.startsWith(god)).map(k => { const x = kes(k), tek = k === mk(T.y, T.m), u = tek ? x.tr : x.uk, u2 = tek ? x.tr2 : x.uk2; return { k, a: uEuru() ? u2 : u, b: uEuru() ? u : u2 }; }).reverse(), zb = p => money(l.reduce((s, x) => r2(s + x[p]), 0));
  const strel = (j, z, t) => `<button type="button" data-a="kesgodina" data-v="${godine[j] || ''}" aria-label="${t}"${godine[j] ? '' : ' disabled'}>${z}</button>`;
  otvori(`<div class="f mjk"><div class="god">${strel(i - 1, '‹', 'Ranija godina')}<h2 class="num">${god}.</h2>${strel(i + 1, '›', 'Kasnija godina')}</div>
    <div class="kes num"><p>Ukupno keša u ${god}.</p><b>${zb('a')} ${v1}</b>${dva ? `<b>${zb('b')} EUR</b>` : ''}</div>
    ${l.length ? `<table class="num"><thead><tr><td></td><th scope="col">${v1}</th>${dva ? '<th scope="col">EUR</th>' : ''}</tr></thead><tbody>${l.map(x => `<tr><th scope="row">${MJ[x.k.slice(5) - 1]}${x.k === mk(T.y, T.m) ? '<small class="m"> samo troškovi</small>' : ''}</th><td>${money(x.a)}</td>${dva ? `<td>${money(x.b)}</td>` : ''}</tr>`).join('')}</tbody></table><p class="m">Plate u kešu se računaju u mjesecu za koji su zarađene, a troškovi kad su nastali.</p>` : '<p>U ovoj godini još nema podataka.</p>'}<button class="pri dno" data-a="zatvori">Zatvori</button></div>`);
}
/* Slika kartice Keš za slanje drugima. Iznos iz početnog stanja je i ovdje u platama, pa red to i kaže. */
async function slikaKes() {
  const x = kesZa(), dva = dvije(), KM = (a, b) => money(uEuru() ? b : a), E = (a, b) => money(uEuru() ? a : b), v1 = uEuru() ? 'KM' : S.valuta, vise = (x.l.length + x.tr.length - 2) * 105;
  const fali = x.o.some(r => r.fali || (r.satnica == null && r.fiksno == null)), F = 'Montserrat, Arimo, sans-serif', W = 1080, H = (fali ? 1010 : 940) + vise;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  await Promise.all(['600', '800'].map(d => document.fonts.load(`${d} 40px Montserrat`, 'Plaćš')));
  const t = (s, X, y, vel, boja, deb = 600, kraj = 'left', sir = W) => { g.fillStyle = boja; g.textAlign = kraj; do g.font = `${deb} ${vel}px ${F}`; while (g.measureText(s).width > sir && (vel -= 2) > 16); g.fillText(s, X, y); };
  g.fillStyle = '#e7ebef'; g.fillRect(0, 0, W, H); g.fillStyle = '#171e25'; g.fillRect(0, 0, W, 450);
  t(`Keš, ${MJ[cur.m].toLowerCase()} ${cur.y}.`, 60, 100, 48, '#fff', 800); t('Ukupno keša za preuzeti', 60, 200, 36, '#ccd5dd');
  t(`${KM(x.uk, x.uk2)} ${v1}`, 60, 305, 92, '#fff', 800, 'left', W - 120); if (dva) t(`${E(x.uk, x.uk2)} EUR`, 60, 390, 56, '#ccd5dd', 800, 'left', W - 120);
  t(v1, dva ? 770 : 1020, 520, 32, '#4a5967', 600, 'right'); if (dva) t('EUR', 1020, 520, 32, '#4a5967', 600, 'right');
  [...x.l.map(y => [`${y.red ? 'Plate i redovni troškovi' : 'Plate u kešu'}${y.m ? `, ${zaMj(y.m)}` : ''}`, y.plate, y.plate2]), ...x.tr, ['Ukupno', x.uk, x.uk2]].forEach(([n, a, b], i, svi) => {
    const y = 545 + i * 105, jak = i === svi.length - 1; g.fillStyle = jak ? '#2b3741' : '#fff'; g.fillRect(40, y, W - 80, 95); const boja = jak ? '#fff' : '#171e25', d = jak ? 800 : 600;
    t(n, 60, y + 61, 38, boja, d, 'left', dva ? 460 : 640); t(KM(a, b), dva ? 770 : 1020, y + 61, 38, boja, d, 'right', 235); if (dva) t(E(a, b), 1020, y + 61, 38, boja, d, 'right', 225);
  });
  t(`Stanje na dan ${T.d}.${T.m + 1}.${T.y}.`, 60, 905 + vise, 28, '#4a5967'); if (fali) t('Iznos za plate još nije potpun, nekim radnicima fale podaci.', 60, 965 + vise, 30, '#a3200d');
  preuzmi(`Kes-${mk()}.png`, Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]), z => z.charCodeAt(0)), PNG);
}
/* ---- Kolektivni godišnji odmor. S.odmor: {od, do}, oba dana uračunata. Dok traje, i na telefonu (Podsjetnik.odmor u Javi) i na zvoncetu stižu samo obavještenja o registraciji vozila. ---- */
const odmor = () => { const o = S.odmor; return o && praviDan(o.od) && praviDan(o.do) && o.do >= danasIso() ? o : null; }; // prošli se ne prikazuje
const naOdmoru = () => { const o = odmor(); return !!o && o.od <= danasIso(); };
function vOdmor() {
  const o = odmor(), sad = danasIso(), ist = o ? S.vozila.filter(v => v.reg && v.istek && v.istek >= sad && v.istek >= o.od && v.istek <= o.do) : [];
  return `<div class="sec"><h2>Kolektivni odmor</h2>${o ? `<p class="num"><b>${dmy(o.od)} – ${dmy(o.do)}</b><br>${o.od <= sad ? 'Traje. Stižu samo obavještenja o registraciji.' : 'Tada stižu samo obavještenja o registraciji.'} Poslije zadnjeg dana opet stižu sva.</p>${ist.length ? `<p class="bad num">Za to vrijeme ističe registracija: ${ist.map(v => `${esc(v.naziv)} (${dmy(v.istek)})`).join(', ')}</p>` : ''}
    <div class="row"><button data-a="odmor">Promijeni</button><button data-a="bezodmora">${o.od <= sad ? 'Prekini odmor' : 'Ukloni odmor'}</button></div>` : '<p>Upiši od kad do kad ne radite. U tom periodu stižu samo obavještenja o registraciji vozila.</p><button data-a="odmor">Upiši odmor</button>'}</div>`;
}
function formaOdmor() {
  const o = odmor(), sad = danasIso();
  otvori(`<form novalidate><div><h2>Kolektivni odmor</h2><p class="m">Oba dana su uključena. Podaci ostaju, a gorivo s drugog telefona i dalje stiže, samo bez obavještenja.</p></div>
    <label>Prvi dan odmora<input name="od" type="date" value="${o ? o.od : sad}"></label><label>Zadnji dan odmora<input name="do" type="date" min="${sad}" value="${o ? o.do : ''}"></label><p class="bad" role="alert"></p>
    ${o ? `<button type="button" data-a="bezodmora">${o.od <= sad ? 'Prekini odmor' : 'Ukloni odmor'}</button>` : ''}<div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const od = f.od.value, dok = f.do.value;
    if (!praviDan(od)) { f.od.focus(); return greska('Izaberi prvi dan odmora.'); }
    if (!praviDan(dok)) { f.do.focus(); return greska('Izaberi zadnji dan odmora.'); }
    if (dok < od) { f.do.focus(); return greska('Zadnji dan ne može biti prije prvog.'); }
    if (dok < danasIso()) { f.do.focus(); return greska('Taj period je već prošao.'); }
    izmjena(() => { S.odmor = { od, do: dok }; }); zatvori(); toast(od <= danasIso() ? `Do ${dmy(dok)} stižu samo obavještenja o registraciji.` : `Odmor je upisan: ${dmy(od)} – ${dmy(dok)}`);
  });
}
/* ---- Svako obavještenje se posebno uključuje i isključuje. S.obavNe: {dnevnik:true} = isključeno. Isključeno ne stiže na telefon (Podsjetnik.iskljuceno u Javi, isti ključevi), ne stoji na zvoncetu ni u „Zahtijeva pažnju“.
   [ključ, naziv, kad stiže, početak ključa na zvoncetu] ---- */
const VRSTE_OBAV = [
  ['Svaki dan', [['dan', 'Šihterica: ko je na poslu', '', ['dan']], ['dorucak', 'Broj doručaka', '', ['dorucak']], ['dnevnik', 'Dnevnik radova', '10:00, ako nije upisan', ['dnevnik']],
    ['vecera', 'Broj večera', '15:00, i u 15:30 ako nije javljen', ['vecera']], ['sati', 'Šihterica: upiši sate', '', ['sati', 'fale']], ['zadaci', 'TO DO', 'Svaki puni sat od 8:00 do 17:00, dok ima nezavršenih', ['zadaci']], ['pozivi', 'Broj poziva', '20:00, pozivi od 7 do 17 h', []]]],
  ['Mjesec i novac', [['poruka', 'Poruka radnicima za sate', 'Zadnji dan u mjesecu u 12:00', ['poruka']], ['provjera', 'Potvrda sati za prošli mjesec', 'Od 1. do 5. u mjesecu u 10:00, 14:00 i 17:00', ['provjera', 'zakljucaj']], ['naj', 'Radnici mjeseca', 'Kad su sati zaključani', ['naj']],
    ['plate', 'Isplata plata', '9:00 svaki dan od 15. u mjesecu, dok ih ne označiš', ['plate']], ['fak', 'Fakture', '9:00, svaka 3 dana dok se ne plate', ['fak']]]],
  ['Mašine i vozila', [['reg', 'Registracija vozila', '9:00, 30, 25, 15 i 7 dana prije isteka, pa svaki dan', ['reg']], ['masine', 'Radni sati, kilometri i servis', '9:00, kako je izabrano u kartici Vozila', ['stanja', 'servis', 'trosi']], ['kvar', 'Kvarovi', '9:00, kad kvar traje duže od 3 dana, pa svaka 3 dana', ['kvar']],
    ['sipanje', 'Nasuto gorivo', 'Čim stigne s drugog telefona', ['sipanje', 'stiglo']], ['cis', 'Gorivo u cisterni', 'Na 5.000 i 4.000 l, od 3.000 l svaka 2 sata od 8 do 16 h, a mjerenje svaka 3 dana u 9:00', ['cis', 'cismj']], ['gorivo', 'Previše goriva', 'Čim neko nasuje više nego što je predviđeno', ['gorivo']]]],
  ['Gradilište', [['beton', 'Betonara', 'Kad betonara pregleda, prihvati ili pošalje beton', ['beton', 'betonceka']], ['listovi', 'Dnevnik nije potpisan', '9:00, dok listovi čekaju potpis', ['listovi']], ['htz', 'HTZ oprema', '9:00, 10 dana prije nego što prođe godina', ['htz']],
    ['vrijeme', 'Velike padavine', 'Čim prognoza najavi 20 mm kiše ili 10 cm snijega', ['vrijeme']], ['praznik', 'Čestitke za praznike', 'Na dan praznika u 8:00, a uoči praznika u 16:00', ['praznik']]]],
  ['Ostalo', [['km', 'Pređeni kilometri', 'Ponedjeljkom i prvog u mjesecu, samo na zvoncetu', ['km', 'kmm']], ['auto', 'Uključi lokaciju u autu', 'Kad se telefon spoji na auto', []], ['kopija', 'Kopija na Google Drive', 'Ako tri dana ne uspijeva', ['kopija']]]]];
/* Vremena koja se mogu podesiti: [inače, najranije, najkasnije] u minutama. S.obavKad: {dan:'07:30'}; ista pravila ima minute() u Podsjetnik.java. Doručak se ponavlja 15 minuta poslije. */
const VREMENA = { dan: [480, 240, 660], dorucak: [495, 240, 660], sati: [1040, 720, 1380] }, uMin = t => /^\d\d:\d\d$/.test(t || '') ? +t.slice(0, 2) * 60 + +t.slice(3) : NaN, satMin = m => `${Math.floor(m / 60)}:${p2(m % 60)}`;
const kadObav = k => { const [x, od, dok] = VREMENA[k], m = uMin((S.obavKad || {})[k]); return m >= od && m <= dok ? m : x; };
const opisObav = (k, opis) => k === 'dan' ? (x => x ? `Ako nije upisano, ponovo u ${satMin(x)}` : 'Ako nije upisano')([0, 15].map(z => kadObav('dorucak') + z).find(z => z > kadObav('dan'))) : k === 'dorucak' ? `Ako nije javljen, ponovo u ${satMin(kadObav('dorucak') + 15)}` : k === 'sati' ? 'Ako nekome fale' : opis;
const vrijemeObav = k => VREMENA[k] ? `<label class="vro">Stiže u<input type="time" data-vrijeme="${k}" data-f="vr${k}" value="${satMin(kadObav(k)).padStart(5, '0')}" aria-label="Vrijeme: ${VRSTE_OBAV.flatMap(x => x[1]).find(x => x[0] === k)[1]}"></label>` : '';
document.addEventListener('change', e => {
  const k = e.target.dataset && e.target.dataset.vrijeme; if (!k) return; const [x, od, dok] = VREMENA[k], m = uMin(e.target.value);
  if (!(m >= od && m <= dok)) { render(); return toast(`Izaberi vrijeme od ${satMin(od)} do ${satMin(dok)}.`); }
  izmjena(() => { const o = S.obavKad = S.obavKad || {}; if (m === x) delete o[k]; else o[k] = e.target.value; if (!Object.keys(o).length) delete S.obavKad; }); toast(`Podsjetnik stiže u ${satMin(m)}.`);
});
const KLJUC_OBAV = Object.fromEntries(VRSTE_OBAV.flatMap(([, l]) => l.flatMap(([k, , , z]) => z.map(x => [x, k])))), obavIskljuceno = k => !!(S.obavNe || {})[KLJUC_OBAV[k.split(':')[0]]];
const prekidac = (on, naslov, opis, a) => `<button class="who prek" role="switch" aria-checked="${on}" ${a}><span class="g">${naslov}${opis ? `<small>${opis}</small>` : ''}</span><span class="pk"></span></button>`;
function podsjetnici(st) {
  const ne = S.obavNe || {}, n = VRSTE_OBAV.reduce((z, [, l]) => z + l.filter(x => ne[x[0]]).length, 0);
  return `<div class="sec">${objasni('obv', '<h2>Obavještenja</h2>', 'Isključeno obavještenje ne stiže na telefon i ne stoji na zvoncetu ni u „Zahtijeva pažnju“. Na zvoncetu obavještenje možeš i obrisati, a pogledano samo nestane poslije 4 sata.')}
    ${st === 'zabranjeno' ? '<p class="bad">Android ne dozvoljava obavještenja za ovu aplikaciju.</p><button class="pri" data-a="dozvoli">Dozvoli obavještenja</button>' : ''}
    ${prekidac(st !== 'ne', '<b>Sva obavještenja na telefonu</b>', st === 'ne' ? 'Isključeno: na telefon ne stiže ništa, a zvonce u aplikaciji i dalje radi.' : 'Ispod biraš svako posebno.', 'data-a="podsjetnik" data-f="podsjetnik"')}
    ${n ? `<button data-a="obavSve">Uključi sva pojedinačna (isključeno: ${n})</button>` : ''}</div>
    ${VRSTE_OBAV.map(([g, l]) => `<div class="sec obl"><h2>${g}</h2><div>${l.map(([k, naziv, opis]) => `<div class="obr">${prekidac(!ne[k], naziv, opisObav(k, opis), `data-a="obavVrsta" data-k="${k}" data-f="ov${k}"`)}${ne[k] ? '' : vrijemeObav(k)}</div>`).join('')}</div></div>`).join('')}
    ${N.weather || st === 'da' ? `<div class="sec">${N.weather ? '<button data-a="prognoza">Prognoza za Tjentište</button>' : ''}${st === 'da' ? '<button data-a="proba">Pošalji probno obavještenje</button>' : ''}</div>` : ''}`;
}
/* ---- Gorivo s drugog telefona. Čovjek koji sipa upisuje u aplikaciju Гориво (folder gorivo/), a ovdje upisi stižu sami, preko besplatne baze (Veza.java);
   može i bez nje, kao fajl s Vibera. U svakom slanju je sve s tog telefona od dana „od“ (prvi dan prošlog mjeseca), pa se po id-u i potpisu (dan i litre) vidi
   šta je novo. Upisuje se bez pitanja, osim onoga što aplikacija ne može znati: nepoznato ime, isti upis koji je ovdje već unesen rukom, i promjena
   ili brisanje nečega što je korisnik sam upisao, ispravio ili obrisao. To čeka u sipac.ceka dok ne odgovori. ---- */
const sipac = () => S.sipac || praznoS(), sipacW = () => S.sipac = S.sipac || praznoS();
const sipanja = n => rijec(n, 'sipanje', 'sipanja', 'sipanja');
const danasIso = () => { const t = danas(); return iso(t.y, t.m, t.d); };
const kadJe = t => { const d = new Date(t); return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}. u ${d.getHours()}:${p2(d.getMinutes())}`; };
function spisakZaSipaca() { // svi radnici iz baze, i oni koji ovog mjeseca nisu na spisku; samo imena, bez satnica i brojeva
  const k = zadnjiSpisak(), uSpisku = new Set(k ? spisak(k).map(r => r.id) : []);
  return { gradiliste: 'spisak', v: 1, radnici: S.radnici.filter(r => !r.arhiva || uSpisku.has(r.id)).sort(poImenu).map(r => ({ id: r.id, ime: r.ime })), vozila: [...vozila().map(v => ({ id: v.id, ime: v.naziv, ...(v.vrsta === 'auto' ? { auto: true } : {}) })), ...ostali().map(o => ({ id: o.id, ime: o.ime }))], ostali: ostali().map(o => o.id) }; // Гориво 1.0 ne zna za ostale, pa ih prikazuje uz vozila
}
const ispravnoGorivo = d => !!d && d.gradiliste === 'gorivo' && typeof d.uredjaj === 'string' && ID.test(d.uredjaj) && Number.isFinite(d.vrijeme) && ISO.test(d.od) && Array.isArray(d.upisi) && d.upisi.length <= 20000 && d.upisi.every(ispravanUpis);
const koJe = g => g.vozilo ? 'v:' + g.vozilo : g.ostali ? 'o:' + g.ostali : 'r:' + g.radnik, imeKo = x => x[0] === 'v' ? vozilo(x.slice(2)).naziv : (x[0] === 'o' ? ostalo : radnik)(x.slice(2)).ime, kakoPise = x => x[0] === 'v' ? znakV(imeKo(x)) : esc(imeKo(x));
/* Na koga se odnosi upis: po id-u sa spiska, zatim šta je već jednom izabrano za to ime, pa isto ime; '' = treba pitati */
function koJeSipao(u) {
  const ima = x => typeof x === 'string' && ({ v: S.vozila, o: S.ostali }[x[0]] || S.radnici).some(y => y.id === x.slice(2)), po = (S.ostali.some(o => o.id === u.ko) ? 'o:' : u.v ? 'v:' : 'r:') + u.ko, ime = u.ime.trim(), zap = svoje(sipac().ko, ime) && sipac().ko[ime], w = rijeci(ime).join(' ');
  if (ima(po)) return po; if (ima(zap)) return zap;
  const l = w ? [...S.radnici.filter(r => !r.arhiva && rijeci(r.ime).join(' ') === w).map(r => 'r:' + r.id), ...vozila().filter(v => rijeci(v.naziv).join(' ') === w).map(v => 'v:' + v.id), ...ostali().filter(o => rijeci(o.ime).join(' ') === w).map(o => 'o:' + o.id)] : [];
  return l.length === 1 ? l[0] : '';
}
/* Kakav je upis u kartici sada; ako je isti kao g.s, korisnik ga nije dirao otkad je stigao */
const potpisU = (k, g) => `${k}-${p2(g.dan)}|${g.litara}`;
/* Razvrstava upise s jednog telefona: dodaj, mijenjaj, brisi i isto idu sami, pita čeka odgovor, a kasnije ima datum koji još nije došao */
function razvrstaj(tel, l) {
  const tu = new Map(), rucno = new Map(), ne = sipac().ne, do_ = danasIso(), r = { dodaj: [], mijenjaj: [], brisi: [], isto: [], pita: [], kasnije: [] }, kljuc = (k, dan, ko, lit) => [k, dan, ko, lit].join('|');
  for (const k in S.mjeseci) for (const g of S.mjeseci[k].gorivo || []) {
    tu.set(g.id, { g, k }); if (g.tel === tel && g.s !== 'x' && !(g.svoj && l.some(u => u.id === g.id && u.obrisano))) continue; // ostavljen iako ga je on obrisao, ili upisan i ovdje rukom: ako ga upiše ponovo, to je možda isto sipanje
    const q = kljuc(k, g.dan, koJe(g), g.litara); rucno.set(q, [...(rucno.get(q) || []), g]);
  }
  for (const u of l) {
    const ima = tu.get(u.id), zna = ima ? ima.g.s : svoje(ne, u.id) ? ne[u.id] : '', netaknut = ima && zna === potpisU(ima.k, ima.g);
    if (u.obrisano) { if (ima && zna !== 'x') netaknut && !ima.g.svoj ? r.brisi.push({ u, ima }) : r.pita.push({ vrsta: 'brise', u, ima, ko: koJe(ima.g) }); continue; }
    const x = { u, ima, k: u.dan.slice(0, 7), dan: +u.dan.slice(8), litara: r2(u.litara) }; x.s = potpisU(x.k, x); if (zna === x.s) continue;
    if (u.dan > do_) { r.kasnije.push(u); continue; }
    x.ko = ima ? koJe(ima.g) : koJeSipao(u);
    if (ima) x.s === potpisU(ima.k, ima.g) ? r.isto.push(x) : netaknut ? r.mijenjaj.push(x) : r.pita.push({ vrsta: 'mijenja', ...x });
    else if (zna) r.pita.push({ vrsta: 'opet', ...x });
    else if (!x.ko) r.pita.push({ vrsta: 'ko', ...x });
    else { const g = (rucno.get(kljuc(x.k, x.dan, x.ko, x.litara)) || []).shift(); if (g) r.pita.push({ vrsta: 'isti', g, ...x }); else r.dodaj.push(x); }
  }
  return r;
}
const izbaci = (id, k) => { S.mjeseci[k].gorivo = S.mjeseci[k].gorivo.filter(g => g.id !== id); };
/* Isti upis s drugim danom ili litrama; ko je sipao ostaje kako piše ovdje */
function upisiS(tel, { u, ima, k, dan, litara, ko, s }) {
  if (ima) izbaci(u.id, ima.k); const m = mjW(k), g = ima ? ima.g : ko[0] === 'v' ? { radnik: '', vozilo: ko.slice(2) } : ko[0] === 'o' ? { radnik: '', ostali: ko.slice(2) } : { radnik: ko.slice(2) };
  (m.gorivo = m.gorivo || []).push({ ...g, id: u.id, dan, litara, s, tel });
}
/* Upisuje sve što može samo, a ostalo ostavlja u ceka. d = novo slanje, ili ništa kad treba samo ponovo pogledati ono što čeka */
function primiGorivo(d) {
  const p = sipacW(), r = { dodano: [], izmijenjeno: [], obrisano: 0, stanja: primiStanja(d) };
  if (d) {
    const z = svoje(p.zadnji, d.uredjaj) ? p.zadnji[d.uredjaj] : p.zadnji[d.uredjaj] = {}, bili = new Map((svoje(p.ceka, d.uredjaj) ? p.ceka[d.uredjaj] : []).map(u => [u.id, u])), znam = new Map(Object.entries(p.ne)), ciji = new Map();
    for (const k in S.mjeseci) for (const g of S.mjeseci[k].gorivo || []) { ciji.set(g.id, g.tel); if (g.s) znam.set(g.id, g.s); }
    /* Stariji fajl dodirnut poslije novijeg: ono što je noviji već rekao ne mijenja se */
    const novije = dan => Object.keys(z).some(od => od <= dan && z[od] > d.vrijeme);
    /* Ovakav upis je s tog telefona već stigao, a red je poslije promijenio drugi telefon na kojem su isti podaci: vrijedi ono što je novije */
    const staro = u => u.kad > 0 && ciji.get(u.id) !== d.uredjaj && Object.keys(z).some(od => od <= u.dan && z[od] >= u.kad);
    for (const u of d.upisi) { const c = bili.get(u.id), s = znam.get(u.id); if (!c && staro(u)) continue; if (!novije(u.dan) && !(c && c.t > d.vrijeme) && !(s && s !== 'x' && novije(s.slice(0, 10)))) bili.set(u.id, { ...u, t: d.vrijeme }); }
    p.ceka[d.uredjaj] = [...bili.values()];
    z[d.od] = Math.max(z[d.od] || 0, d.vrijeme); for (const a of Object.keys(z)) if (Object.keys(z).some(b => b < a && z[b] >= z[a])) delete z[a];
  }
  for (const tel of Object.keys(p.ceka)) {
    const x = razvrstaj(tel, p.ceka[tel]);
    for (const y of x.isto) y.ima.g.s = y.s;
    for (const y of x.brisi) izbaci(y.u.id, y.ima.k);
    for (const y of [...x.mijenjaj, ...x.dodaj]) upisiS(tel, y);
    r.dodano.push(...x.dodaj); r.izmijenjeno.push(...x.mijenjaj); r.obrisano += x.brisi.length;
    if (x.pita.length + x.kasnije.length) p.ceka[tel] = [...x.pita.map(y => y.u), ...x.kasnije]; else delete p.ceka[tel];
  }
  return r;
}
const pitanjaGoriva = () => Object.entries(sipac().ceka).flatMap(([tel, l]) => razvrstaj(tel, l).pita.map(q => ({ ...q, tel })));
const cekaOdgovor = n => rijec(n, 'sipanje čeka', 'sipanja čekaju', 'sipanja čeka');
const imaNovog = r => r.dodano.length + r.izmijenjeno.length + r.obrisano + (r.stanja || 0) > 0;
const staJeStiglo = r => [r.dodano.length && `${sipanja(r.dodano.length)}, ${fmt(r.dodano.reduce((s, x) => s + x.litara, 0))} l`, r.izmijenjeno.length && `izmijenjeno: ${r.izmijenjeno.length}`, r.obrisano && `obrisano: ${r.obrisano}`, r.stanja && `radni sati i kilometri: ${r.stanja}`].filter(Boolean).join(', ');
/* Kartica Gorivo na mjesecu zadnjeg upisa */
function naGorivo(r) {
  const k = [...(r.dodano.length ? r.dodano : r.izmijenjeno)].map(x => x.k).sort().pop() || mk();
  cur = k === mk(T.y, T.m) ? { ...T } : { y: +k.slice(0, 4), m: k.slice(5) - 1, d: 1 }; tab = 'gorivo';
}
function formaStiglo() {
  const l = pitanjaGoriva(); if (!l.length) return;
  const imena = [...new Set(l.filter(q => q.vrsta === 'ko').map(q => q.u.ime.trim()))], dn = (k, dan) => `${dan}.${+k.slice(5)}.`, bilo = q => q.vrsta === 'opet' ? 'ovdje nije upisano' : `ovdje piše: ${fmt(q.ima.g.litara)}&nbsp;l${dn(q.ima.k, q.ima.g.dan) === dn(q.k, q.dan) ? '' : `, ${dn(q.ima.k, q.ima.g.dan)}`}`;
  const kv = q => { const x = q.vrsta === 'brise' ? { k: q.ima.k, dan: q.ima.g.dan, litara: q.ima.g.litara } : q; return `<div class="li"><button type="button" class="who num" role="checkbox" aria-checked="${q.vrsta !== 'isti' && !(q.vrsta === 'brise' && q.ima.g.svoj)}" data-q="${l.indexOf(q)}"><span class="box"></span><span class="g">${q.ko ? kakoPise(q.ko) : esc(q.u.ime.trim())}<small>${dn(x.k, x.dan)}${['mijenja', 'opet'].includes(q.vrsta) ? `, ${bilo(q)}` : ''}</small></span><b>${fmt(x.litara)} l</b></button></div>`; };
  const dio = (naslov, t, vrste) => { const x = l.filter(q => vrste.includes(q.vrsta)); return x.length ? `<div><h3>${naslov}</h3><p class="m" style="padding-bottom:10px">${t}</p>${x.map(kv).join('')}</div>` : ''; };
  otvori(`<form class="stig" novalidate><div><h2>Gorivo: treba tvoj odgovor</h2><p class="m">Ostalo s drugog telefona je već upisano.</p></div>
    ${imena.map((ime, i) => { const x = l.filter(q => q.vrsta === 'ko' && q.u.ime.trim() === ime); return `<div class="kot"><label>${x[0].u.v ? 'Šta je' : 'Ko je'} „${esc(ime)}“?<select name="k${i}"><option value="">Preskoči za sada</option><optgroup label="Radnici">${S.radnici.filter(r => !r.arhiva).sort(poImenu).map(r => opcija('', 'r:' + r.id, r.ime)).join('')}</optgroup>${vozila().length ? `<optgroup label="Vozila i mašine">${vozila().map(v => opcija('', 'v:' + v.id, v.naziv)).join('')}</optgroup>` : ''}<optgroup label="Ostali">${ostali().map(o => opcija('', 'o:' + o.id, o.ime)).join('')}<option value="+">Dodaj „${esc(ime)}“ u ostale</option></optgroup><option value="-">Ne upisuj ovo</option></select></label><p class="m num">${x.map(q => `${dn(q.k, q.dan)}&nbsp;${fmt(q.litara)}&nbsp;l`).join(', ')}</p></div>`; }).join('')}${imena.length ? '<p class="m">Novog radnika dodaj u karticu Radnici, a novo vozilo u karticu Vozila, pod istim imenom, pa će se gorivo upisati samo.</p>' : ''}
    ${dio('Isto već imaš upisano', 'Označi samo ako je nasuto još jednom.', ['isti'])}${dio('Izmijenio je', 'Neoznačeno ostaje kako je kod tebe.', ['mijenja', 'opet'])}${dio('Obrisao je', 'Označeno se briše i ovdje.', ['brise'])}
    <div class="row dno"><button type="button" data-a="zatvori">Kasnije</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const izbor = new Map(imena.map((ime, i) => [ime, f.elements['k' + i].value])), da = new Set([...f.querySelectorAll('[data-q][aria-checked=true]')].map(b => +b.dataset.q)), vidio = new Set(l.map(q => q.vrsta + q.u.id)), prije = JSON.stringify(S), p = sipacW(); let r = { dodano: [], izmijenjeno: [], obrisano: 0 };
    for (const [ime, x] of izbor) if (x === '+') { const o = { id: noviId(), ime: ime.slice(0, 60) }; S.ostali.push(o); izbor.set(ime, 'o:' + o.id); }
    zatvori(); p.ko = { ...p.ko, ...Object.fromEntries([...izbor].filter(([, x]) => x && x !== '-')) };
    l.forEach((q, i) => {
      if (q.vrsta === 'ko') { if (izbor.get(q.u.ime.trim()) === '-') p.ne[q.u.id] = q.s; }
      else if (q.vrsta === 'isti') {
        if (da.has(i)) { upisiS(q.tel, q); r.dodano.push(q); }
        else { if (q.g.s) p.ne[q.g.id] = q.g.s; Object.assign(q.g, { id: q.u.id, s: q.s, tel: q.tel, svoj: true }); } // isto sipanje: od sada je to njegov upis, pa i njegove kasnije ispravke stižu
      } else if (q.vrsta === 'opet') { if (da.has(i)) delete p.ne[q.u.id]; else p.ne[q.u.id] = q.s; }
      else if (q.vrsta === 'mijenja') { if (da.has(i)) { upisiS(q.tel, q); r.izmijenjeno.push(q); } else if (q.ima.g.id === q.u.id) q.ima.g.s = q.s; else p.ne[q.u.id] = q.s; } // drugi slučaj: red je iznad postao sipanje s drugog telefona
      else if (da.has(i)) { izbaci(q.u.id, q.ima.k); r.obrisano++; } else q.ima.g.s = 'x';
    });
    const x = primiGorivo(); r = { dodano: [...r.dodano, ...x.dodano], izmijenjeno: [...r.izmijenjeno, ...x.izmijenjeno], obrisano: r.obrisano + x.obrisano, stanja: x.stanja || 0 };
    if (imaNovog(r)) naGorivo(r); if (save()) toast(imaNovog(r) ? `Gorivo: ${staJeStiglo(r)}.` : 'Sačuvano.', prije); render();
    if (pitanjaGoriva().some(q => !vidio.has(q.vrsta + q.u.id))) formaStiglo(); // npr. za tek izabrano ime isti upis već postoji
  });
  for (const b of dlg.querySelectorAll('[data-q]')) b.onclick = () => { b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'); b.form.dataset.dirano = 1; };
}
self.otvoriStiglo = () => cimMoze(() => { izObavjestenja('gorivo'); formaStiglo(); }, 'form.stig');
/* Kad se upisu s drugog telefona promijeni radnik, za to ime se više ne uzima ko je ranije izabran */
const zaboravi = ko => { const o = sipac().ko; for (const ime in o) if (o[ime] === ko) delete o[ime]; };
/* Fajl s Vibera */
let biraGorivo = false;
self.stigloGorivo = t => {
  const f = dlg.open && dlg.querySelector('form.stig'); biraGorivo = false; if (f && !f.dataset.dirano && ![...f.querySelectorAll('select')].some(e => e.value)) zatvori(); // pitanja na koja još nije odgovoreno
  cimMoze(() => pogledajGorivo(t));
};
function pogledajGorivo(t) {
  const bio = isT(), kaze = (naslov, x) => otvori(`<div class="f"><h2>${naslov}</h2>${x}<button class="pri" data-a="zatvori">U redu</button></div>`); izObav = performance.now(); T = danas(); if (bio && !isT()) { cur = { ...T }; render(); }
  let d = null; try { d = JSON.parse(t); } catch (e) { /* javlja se ispod */ }
  if (losi) return toast('Gorivo nije upisano, jer se podaci u aplikaciji ne mogu pročitati.');
  if (d && d.gradiliste === 'spisak') return kaze('Ovo je spisak imena', '<p>Njega otvara aplikacija Гориво na telefonu čovjeka koji sipa. Pošalji mu ga na Viber.</p>');
  if (!ispravnoGorivo(d)) return kaze('Ovo nije fajl s gorivom', '<p>Zamoli čovjeka koji sipa da ti ponovo pošalje gorivo iz svoje aplikacije.</p>');
  const prije = JSON.stringify(S), r = primiGorivo(d), q = pitanjaGoriva().length;
  if (imaNovog(r)) naGorivo(r); if (JSON.stringify(S) !== prije && save() && imaNovog(r)) toast(`Upisano: ${staJeStiglo(r)}.`, prije); render(); if (imaNovog(r)) scrollTo(0, 0);
  if (q) formaStiglo(); else if (!imaNovog(r)) kaze('Nema ništa novo', `<p>Sve iz ovog fajla je već kod tebe.</p>${zaKasnije()}`);
}
function zaKasnije() {
  const n = Object.values(sipac().ceka).flat().filter(u => !u.obrisano && u.dan > danasIso()).length;
  return n ? `<p class="m num">${rijec(n, 'sipanje ima', 'sipanja imaju', 'sipanja ima')} datum koji još nije došao, pa će se upisati tog dana. Ako je datum pogrešan, neka ga čovjek koji sipa ispravi na svom telefonu.</p>` : '';
}

/* ---- Veza s telefonom čovjeka koji sipa. Svaki korisnik ima svoju bazu na svom Google nalogu, a adresa i tajna su samo u ovoj aplikaciji i u pozivnici. ---- */
const PRAVILA = '{"rules":{"$k":{".read":"$k.length == 40",".write":"$k.length == 40"}}}'; // isto kao u Veza.java
let vezaKod = null, pitao = 0, objavljeno = '', pristiglo = [], necitko = {}, prekidam = false; // vezaKod: zadnji odgovor baze, 0 = nema interneta; necitko: {telefon: vrijeme} slanja koja ova verzija ne razumije
const povezano = () => !losi && N && N.vezaUzmi && sipac().veza || null;
/* Kad nešto stigne samo, ono što se gleda ostaje na istom mjestu na ekranu */
function crtajMirno() {
  const y = b => b.getBoundingClientRect().top, redovi = () => { const m = new Map(); for (const b of app.querySelectorAll('button,.li[data-id]')) { const k = [b.dataset.f, b.dataset.a, b.dataset.id].join(); m.set(k, m.has(k) ? null : b); } return m; }; // null: ima ih više istih
  const bio = scrollY ? [...redovi()].filter(([, b]) => b).map(([k, b]) => [k, y(b)]).sort(([, p], [, q]) => Math.abs(p - innerHeight / 2) - Math.abs(q - innerHeight / 2)).slice(0, 5) : [];
  render(); const z = redovi(), p = bio.filter(([k]) => z.get(k)).map(([k, v]) => y(z.get(k)) - v).sort((a, b) => a - b); if (p.length) scrollBy(0, p[p.length >> 1]); // srednji pomak: jedan red se možda baš premjestio
}
/* Svako sipanje koje samo stigne s drugog telefona ima svoje obavještenje, na telefonu i na zvoncetu. S.stigla: [{id, s, t}] iz zadnja 24 sata. */
const stigla = () => (Array.isArray(S.stigla) ? S.stigla : []).filter(x => x && typeof x.id === 'string' && Math.abs(Date.now() - x.t) < 864e5);
function opisSipanja(q, ime) {
  const [y, m] = q.k.split('-').map(Number), d = DAN[new Date(y, m - 1, q.dan).getDay()], ko = q.vozilo || q.ostali || q.radnik ? koJe(q) : q.ko, uk = ko ? (mj(q.k).gorivo || []).filter(g => koJe(g) === ko).reduce((s, g) => s + g.litara, 0) : 0;
  return { ime: ko ? imeKo(ko) : ime, tekst: `${fmt(q.litara)} l, ${d} ${q.dan}.${m}.${ko ? ` Ukupno za ${MJ[m - 1].toLowerCase()}: ${fmt(uk)} l.` : ' Dodirni i odgovori kome da se upiše.'}` };
}
function javiSipanja(r, pita) {
  if (!N || !N.fuelIn) return;
  const l = [...[...r.dodano, ...r.izmijenjeno].map(q => [q, r.izmijenjeno.includes(q) ? 'Ispravljeno gorivo' : 'Nasuto gorivo']), ...pita.filter(q => q.litara > 0).map(q => [q, 'Gorivo čeka tvoj odgovor'])].map(([q, sta]) => { const o = opisSipanja(q, q.u.ime.trim()); return { id: q.u.id, naslov: `${sta}: ${o.ime}`, tekst: o.tekst }; });
  /* Prvo povezivanje može donijeti cijeli mjesec odjednom */
  if (l.length) N.fuelIn(JSON.stringify(l.length > 10 ? [{ id: 'vise', naslov: `Stiglo gorivo: ${sipanja(l.length)}`, tekst: 'Dodirni i pogledaj u kartici Gorivo.' }] : l));
}
/* Slanja iz baze se upisuju čim nije otvoren prozor i dok se ne nudi „Vrati“, da se ništa ne promijeni usred posla */
function primiPristiglo() {
  if (losi || dlg.open || (!$('#toast').hidden && $('#toast button')) || !(pristiglo.length || Object.keys(sipac().ceka).length)) return;
  const cekalo = new Set(pitanjaGoriva().map(q => q.u.id + q.s)), l = pristiglo.length ? pristiglo : [undefined], r = l.map(d => primiGorivo(d)).reduce((a, b) => ({ dodano: [...a.dodano, ...b.dodano], izmijenjeno: [...a.izmijenjeno, ...b.izmijenjeno], obrisano: a.obrisano + b.obrisano, stanja: a.stanja + b.stanja })), bilo = pristiglo.length; pristiglo = [];
  if (!bilo && !imaNovog(r)) return; if (povezano() && l.some(d => d && d.tajna === povezano().tajna)) povezano().radi = true; // „Vrati“ je možda vratilo stanje od prije prvog slanja
  const stiglo = [...r.dodano, ...r.izmijenjeno], nova = new Set(stiglo.map(q => q.u.id)); if (stiglo.length) S.stigla = [...stigla().filter(x => !nova.has(x.id)), ...stiglo.map(q => ({ id: q.u.id, s: q.s, t: Date.now() }))].slice(-60);
  const ok = save(); if (ok) javiSipanja(r, pitanjaGoriva().filter(q => !cekalo.has(q.u.id + q.s)));
  if (ok && imaNovog(r)) toast(`Stiglo gorivo: ${staJeStiglo(r)}.`); if (tab === 'gorivo') crtajMirno(); else osvjeziZvonce();
}
/* Zadnje upisano slanje sa svakog telefona: {telefon: vrijeme} */
const zadnjaSlanja = () => Object.fromEntries(Object.entries(sipac().zadnji).map(([tel, z]) => [tel, Math.max(0, ...Object.values(z))]));
function pratiVezu() {
  primiPristiglo(); const v = povezano(); if (!v) return; objaviSpisak();
  if (pristiglo.length || Date.now() - pitao < 60000) return; pitao = Date.now();
  N.vezaUzmi(v.url, v.tajna, JSON.stringify({ ...zadnjaSlanja(), ...necitko }));
}
self.vezaStiglo = (kod, t) => {
  pitao = 0; if (!povezano()) return; const stanje = () => JSON.stringify([vezaKod, necitko, povezano().radi]), bilo = stanje(); vezaKod = kod;
  if (kod === 200) for (const [tel, x] of Object.entries(JSON.parse(t))) { let d = null; try { d = JSON.parse(x.tekst); } catch (e) { /* javlja se u kartici */ } if (ispravnoGorivo(d) && d.uredjaj === tel) { d.tajna = povezano().tajna; pristiglo.push(d); delete necitko[tel]; } else necitko[tel] = x.t; if (d) povezano().radi = true; }
  primiPristiglo(); if (stanje() !== bilo && tab === 'gorivo' && !dlg.open) crtajMirno();
};
/* Imena za drugi telefon idu u bazu kad se promijene, i jednom pri svakom pokretanju; dok se veza prekida ne, da ne prepišu poruku o tome */
function objaviSpisak() {
  const v = povezano(), x = v && spisakZaSipaca(), t = v && JSON.stringify([v.url, v.tajna, x]); if (!v || prekidam || t === objavljeno) return;
  objavljeno = t; N.vezaObjavi(v.url, v.tajna, JSON.stringify({ ...x, vrijeme: Date.now() }));
}
self.vezaObjavljeno = kod => { if (kod !== 200) objavljeno = ''; };
const novaTajna = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => p2(b.toString(16))).join('');
let tajnaCeka = '';
function formaVeza(nema) { // nema: upisana adresa na kojoj nema baze
  const p = sipac(), adr = nema || (p.veza ? p.veza.url : p.baza || ''), ima = adr && !nema; // baza već postoji, pa se ne nude koraci u kojima se pravi
  otvori(`<form class="veza" novalidate><div><h2>${p.veza ? 'Popravi vezu' : 'Poveži telefone'}</h2><p class="m">${ima ? 'Baza već postoji i njena adresa je upisana na dnu. Dodirni „Provjeri i poveži“, a korake radi samo ako javi grešku.' : 'Ovo se radi samo jednom. Baza je besplatna i nalazi se na tvom Google nalogu. Sve u njoj je zaključano, pa to mogu pročitati samo povezani telefoni.'}</p></div>
    <ol><li>${ima ? 'Otvori Firebase, dodirni svoj projekat, pa <b>Databases &amp; Storage</b> i <b>Realtime Database</b>.' : 'Otvori Firebase i prijavi se svojim Google nalogom.'}<button type="button" data-a="firebase">Otvori Firebase</button></li>
    ${ima ? '' : `<li>Dodirni <b>Create a project</b> (na novom nalogu može pisati <b>Get started</b>), upiši naziv „gradiliste“, a ako traži da prihvatiš uslove, označi <b>I accept the Firebase terms</b>. Zatim dodiruj <b>Continue</b> do kraja. Gemini i Google Analytics isključi.</li>
    <li>U meniju otvori <b>Databases &amp; Storage</b>, pa <b>Realtime Database</b>, i dodirni <b>Create Database</b>. Izaberi <b>Belgium (europe-west1)</b> i dodirni <b>Next</b>, zatim izaberi <b>Locked mode</b> i dodirni <b>Enable</b>.</li>`}
    <li>Otvori <b>Rules</b>, obriši sve što tu piše, zalijepi pravila i dodirni <b>Publish</b>.<button type="button" data-a="pravila">Kopiraj pravila</button></li>
    <li>Otvori <b>Data</b>, kopiraj adresu koja počinje sa https:// i zalijepi je ovdje.<label>Adresa baze<input name="u" type="url" inputmode="url" maxlength="300" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(adr)}" placeholder="https://"></label></li></ol><p class="bad" role="alert"></p>
    <button class="pri">Provjeri i poveži</button><button type="button" data-a="zatvori">Zatvori</button></form>`, f => {
    const u = f.u.value.trim(), b = f.querySelector('.pri'); if (!u) { f.u.focus(); return greska('Zalijepi adresu baze.'); }
    greska(''); b.disabled = true; b.textContent = 'Provjeravam…'; tajnaCeka = p.veza ? p.veza.tajna : novaTajna(); N.vezaProvjeri(u, tajnaCeka);
  });
}
self.vezaProvjera = (ishod, url) => {
  let f = dlg.open && dlg.querySelector('form.veza'), b = f && f.querySelector('.pri'); if (!f || !b.disabled) return;
  if (ishod === 'adresa') { formaVeza(f.u.value.trim()); f = dlg.querySelector('form.veza'); b = f.querySelector('.pri'); }
  if (ishod !== 'ok') {
    b.disabled = false; b.textContent = 'Provjeri i poveži';
    greska({ internet: 'Nema interneta. Uključi ga, pa pokušaj ponovo.', adresa: 'Na toj adresi nema baze. U Firebaseu otvori Realtime Database, pa Data, i kopiraj cijelu adresu koja počinje sa https://.',
      pravila: 'Baza je nađena, ali pravila još nisu upisana. Uradi korak s pravilima (Rules) i ne zaboravi na kraju dodirnuti Publish.', otvorena: 'Ovu bazu sada može čitati svako. Uradi korak s pravilima (Rules): obriši stara, zalijepi nova i dodirni Publish.' }[ishod] || `Baza je odgovorila greškom ${ishod}. Pokušaj ponovo malo kasnije.`);
    return b.scrollIntoView({ block: 'nearest' });
  }
  const bila = sipac().veza, ista = !!bila && bila.url === url, v = ista ? bila : { url, tajna: tajnaCeka }; zatvori(); vezaKod = 200; izmjena(() => { sipacW().veza = v; }); pratiVezu();
  if (ista) toast('Veza radi.'); else formaPozivnica();
};
function formaPozivnica() {
  otvori(`<div class="f"><h2>Baza je spremna</h2><p>Još poveži telefon čovjeka koji sipa:</p><p>1. Na njegov telefon instaliraj aplikaciju Гориво.<br>2. Pošalji mu pozivnicu. U njoj piše šta da dodirne.</p><p class="m">Pozivnicu šalji samo njemu. Ko je ima, može upisivati gorivo i vidjeti imena sa spiska.</p>
    <button class="pri vb" data-a="pozivnica">${VB}Pošalji pozivnicu na Viber</button><button data-a="zatvori">Kasnije</button></div>`);
}
const pozivnica = v => `Poveži aplikaciju Гориво s gradilištem:\n1. Dugo dodirni ovu poruku i izaberi „Kopiraj“.\n2. Otvori aplikaciju Гориво i dodirni „Zalijepi pozivnicu“. Ako to dugme ne vidiš, povuci ekran do dna.\nPoslije samo upisuj litre, a kod mene stižu same.\n\nGORIVO=${[...`${v.url}|${v.tajna}`].map(c => p2(c.charCodeAt(0).toString(16))).join('')}`;
self.vezaPrekinuta = kod => {
  prekidam = false; objavljeno = ''; if (dlg.open && dlg.querySelector('[data-a=prekini]')) zatvori(); if (!povezano()) return; // baza je možda primila prekid i kad kaže drugačije, pa se spisak objavljuje ponovo
  if (kod === 200 || kod === 404) return krajVeze(); // 404: baze više nema
  if (!kod || kod >= 500 || dlg.open) return toast(`${!kod ? 'Nema interneta' : kod >= 500 ? 'Baza sada ne odgovara' : `Baza ne prima podatke (greška ${kod})`}, pa veza nije prekinuta. Pokušaj ponovo.`);
  otvori(`<div class="f"><h2>Veza nije prekinuta</h2><p>Baza ne prima podatke (greška ${kod}), pa čovjek koji sipa ne bi saznao da je veza prekinuta. Prvo popravi vezu, pa je onda prekini.</p><p>Možeš je prekinuti i samo ovdje, ali mu tada sam javi da gorivo više ne stiže.</p><button class="pri" data-a="vezatel">Popravi vezu</button><button data-a="prekiniovdje">Prekini samo ovdje</button><button data-a="zatvori">Zatvori</button></div>`);
};
function krajVeze() {
  izmjena(() => { S.sipac.baza = S.sipac.veza.url; delete S.sipac.veza; }); vezaKod = null; toast('Veza je prekinuta. Upisano gorivo ostaje.');
}
function vSipac() {
  if (JAVNA) return '';
  if (!N || !N.sendFile) return '';
  const p = sipac(), z = spisakZaSipaca(), novih = [...z.radnici, ...z.vozila].filter(x => !p.ids.includes(x.id)).length, t = Math.max(0, ...Object.values(p.zadnji).flatMap(x => Object.values(x)));
  const radi = !(vezaKod && vezaKod !== 200), zadnje = `Zadnji put poslano ${kadJe(t)}.`;
  if (povezano()) return `<div class="sec"><h2>Gorivo s drugog telefona</h2>${Object.keys(necitko).length ? '<div class="note"><p>Stiglo je gorivo koje ova verzija ne može pročitati. Na oba telefona instaliraj zadnju verziju aplikacije.</p></div>' : ''}
    <p class="num">${p.veza.radi && t ? radi ? `<b class="dobro">Povezano ✓</b> Upisi stižu sami. ${zadnje}` : zadnje : p.veza.radi ? '' : 'Čeka se da čovjek koji sipa zalijepi pozivnicu u aplikaciju Гориво.'}${vezaKod === 0 ? ' Sada nema interneta, pa će novo stići čim ga bude.' : ''}</p>${zaKasnije()}
    <button class="vb" data-a="pozivnica">${VB}Pošalji pozivnicu na Viber</button><button data-a="prekinivezu">Prekini vezu</button></div>`;
  return `<div class="sec"><h2>Gorivo s drugog telefona</h2><p>Čovjek koji sipa upisuje litre u aplikaciju Гориво na svom telefonu, a ovdje se upisuju same.</p>${N.vezaUzmi ? '<button class="pri" data-a="vezatel">Poveži telefone</button>' : ''}
    <details${N.vezaUzmi && !p.spisak && !t ? '' : ' open'}><summary>Bez povezivanja, preko Vibera</summary><div class="f"><p class="m">Pošalji mu spisak imena, a on će tebi poslati fajl s gorivom. Dodirni taj fajl u Viberu i izaberi GRADILO.</p>
    ${p.spisak ? `<p class="num">Spisak imena si mu zadnji put slao ${dmy(p.spisak)}${novih ? ` Od tada: ${rijec(novih, 'novo ime', 'nova imena', 'novih imena')}, pošalji mu ga ponovo.` : ''}</p>` : ''}${zaKasnije()}
    <button class="vb" data-a="saljispisak">${VB}Pošalji mu spisak imena</button><button data-a="ucitajgorivo">Učitaj fajl s gorivom</button></div></details></div>`;
}
/* Zvonce gore desno: šta sada treba upisati ili javiti, po istim pravilima kao obavještenja na telefonu (Podsjetnik.java). Kad se to
   uradi, stavka sama nestane, a nestane i kad je korisnik obriše ili 4 h poslije nego što je pogleda (sakriveno()). Broj na zvoncetu su samo one koje još nisu
   pogledane, a ključ se mijenja kad ima nešto novo da se kaže. */
const ZVONO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a1.8 1.8 0 0 0-1.8 1.8v.5C7.4 5.1 5.5 7.6 5.5 10.6v4.4l-1.9 2.5a.7.7 0 0 0 .55 1.1h15.7a.7.7 0 0 0 .55-1.1L18.5 15v-4.4c0-3-1.9-5.5-4.7-6.3v-.5A1.8 1.8 0 0 0 12 2zM9.4 19.9a2.65 2.65 0 0 0 5.2 0z"/></svg>';
function obavjestenja() {
  const t = danas(), min = minuta(), k = mk(t.y, t.m), m = mj(k), dat = iso(t.y, t.m, t.d), l = [], ljudi = Object.keys(m.dani[t.d] || {}).length;
  const nova = (k, naslov, tekst, idi, jos) => l.push({ k, naslov, tekst, idi, jos }), nejavljeno = vr => { const o = obrok(t.d, k, vr); return o.ljudi && !(o.z && o.z.javljeno && o.svjez) ? o : null; };
  if (!ljudi && min >= kadObav('dan') && !neradni(t.d, k) && !(N && N.dayOff && N.dayOff())) nova(`dan:${dat}`, 'Upiši ko je danas na poslu', min < kadObav('dorucak') + 45 ? 'Poslije toga stiže broj doručaka za kuhinju.' : 'Još nije označen nijedan radnik.', self.otvoriDan, N && N.setDayOff ? '<button data-a="neradi">Danas se ne radi</button>' : '');
  const d = min >= kadObav('dorucak') && min < kadObav('dorucak') + 165 && nejavljeno('obroci'), v = min >= 900 && min < 1200 && nejavljeno('vecere');
  if (d) nova(`dorucak:${dat}:${d.ljudi}`, `Javi broj doručaka: ${d.uk}`, 'Upiši koliko je posnih i u restoranu, pa otvori Viber.', self.otvoriObroke);
  if (v) nova(`vecera:${dat}:${v.ljudi}`, `Javi broj večera: ${v.uk}`, 'Za one koji danas rade i spavaju na gradilištu.', self.otvoriVecere);
  if (ljudi && min >= 600 && !(m.dnevnik || {})[t.d]) nova(`dnevnik:${dat}`, 'Upiši u dnevnik šta se radi', 'Dodirni i opiši današnje radove.', self.otvoriDnevnik);
  /* Sati: za danas od izabranog vremena (17:20), a dani iz zadnje sedmice koji su ostali bez sati idu u jednu stavku; dodir otvara najstariji */
  const nemaSati = [...Array(8)].map((_, i) => { const x = new Date(t.y, t.m, t.d - i), c = { y: x.getFullYear(), m: x.getMonth(), d: x.getDate() }, M = mj(mk(c.y, c.m)), dan = M.dani[c.d] || {}; return { ...c, i, n: Object.keys(dan).filter(id => dan[id] == null && !(id in (M.fiksno || {}))).length }; }).filter(c => c.n && !zakljucan(mk(c.y, c.m)));
  const naDan = ({ y, m, d }) => () => { T = danas(); cur = { y, m, d }; tab = 'dan'; render(); scrollTo(0, 0); }, ranije = nemaSati.filter(c => c.i), prvi = ranije[ranije.length - 1];
  if (nemaSati.length > ranije.length && min >= kadObav('sati')) nova(`sati:${dat}`, 'Upiši sate za danas', `Bez upisanih sati: ${radnika(nemaSati[0].n)}.`, naDan(t));
  if (prvi) nova(`fale:${ranije.map(c => iso(c.y, c.m, c.d)).join()}`, `Fale sati za ${ranije.length > 1 ? rijec(ranije.length, 'dan', 'dana', 'dana') : prvi.i > 1 ? `${prvi.d}. ${MJ[prvi.m].toLowerCase()}` : 'juče'}`, ranije.length > 1 ? `${ranije.reverse().map(c => `${c.d}.${c.m + 1}.`).join(', ')} Dodir otvara prvi od njih.` : `Bez upisanih sati: ${radnika(prvi.n)}.`, naDan(prvi));
  if (t.d === dana(t.y, t.m) && min >= 720 && Object.keys(m.spisak).length && !m.poruka) nova(`poruka:${k}`, 'Pošalji radnicima poruku za sate', 'Zadnji je dan u mjesecu. Poruka je već napisana, šalješ je na Viber ili WhatsApp.', self.otvoriPoruku);
  const pz = praznik(t, min); if (pz && !(S.praznici || {})[pz.k]) nova(`praznik:${pz.k}`, `${pz.naziv}: pošalji čestitku`, 'Poruka je napisana. Dodirni i pošalji je u grupu na Viberu.', self.otvoriPraznik);
  /* Kilometri: ponedjeljkom za prošlu sedmicu, prvog u mjesecu za prošli mjesec */
  if (min >= 480 && ruta() && jaSam()) {
    const w = ponedjeljak(dat), pm = prosliMj(t), s = w === dat ? zbirKm(x => x.w === pomjeri(dat, -7)) : 0, m = t.d === 1 ? zbirKm(x => x.d.slice(0, 7) === pm) : 0;
    if (s) nova(`km:${dat}`, `Prošle sedmice si prešao ${KM(s)}`, 'Dodirni za dan, sedmicu, mjesec i godinu.', self.otvoriKm); if (m) nova(`kmm:${pm}`, `${naziv(pm)}.: prešao si ${KM(m)}`, 'Dodirni za dan, sedmicu, mjesec i godinu.', self.otvoriKm);
  }
  const pk = prosliMj(t), M1 = MJ[pk.slice(5) - 1].toLowerCase();
  if (pk >= PRATI_OD && t.d <= 5 && min >= 600 && !zakljucan(pk) && zaProvjeru(pk).length) { const n = nepotvrdjeni(pk).length; nova(n ? `provjera:${pk}:${dat}:${min < 840 ? 10 : min < 1020 ? 14 : 17}` : `zakljucaj:${pk}`, n ? `Potvrdi sate za ${M1}: ${radnika(n)}` : `Zaključaj sate za ${M1}`, n ? 'Pošalji poruku onima koji nisu odgovorili. Poslije 5. dana sati se sami zaključaju.' : 'Svi radnici su potvrdili sate. Dodirni i zaključaj ih otiskom prsta.', self.otvoriProvjeru); }
  const pad = padavine(); if (pad.length) nova(`vrijeme:${pad.map(d => d.dan + '-' + jako(d)).join('+')}`, 'Tjentište: najavljene velike padavine', pad.map(d => `${kadPada(d.dan)}: ${kolikoPada(d)}`).join('<br>'), formaPrognoza);
  const pl = neplaceni().filter(k => k < pk || t.d >= 15); if (pl.length && min >= 540) nova(`plate:${pl.join('+')}:${dat}`, `Isplati plate za ${pl.map(zaMj).join(', ')}`, 'Kad ih isplatiš, označi to u kartici Keš.', self.otvoriPlate);
  const nm = najMjesec(t, min), naj = nm ? najbolji(nm) : [];
  if (naj.some(x => !(mj(nm).najbolji || {})[x.id])) nova(`naj:${nm}:${naj.map(x => x.id).join('+')}`, 'Pošalji čestitku radnicima mjeseca', [['sati', 'Najviše sati'], ['zar', 'Najveća zarada']].map(([p, n]) => [n, naj.filter(x => x[p]).map(x => esc(x.ime)).join(', ')]).filter(x => x[1]).map(x => `${x[0]}: ${x[1]}`).join('<br>'), self.otvoriNajbolje);
  const q = pitanjaGoriva(); if (q.length) nova(`stiglo:${q.map(x => [x.vrsta, x.u.id, x.u.dan, x.u.litara].join('|')).join()}`, `Gorivo: ${cekaOdgovor(q.length)} odgovor`, 'Dodirni i odgovori, pa će se upisati u karticu Gorivo.', self.otvoriStiglo);
  for (const x of stigla().reverse()) for (const mjes in S.mjeseci) for (const g of S.mjeseci[mjes].gorivo || []) if (g.id === x.id && g.s === x.s) { const o = opisSipanja({ ...g, k: mjes }); nova(`sipanje:${g.id}:${x.s}`, `Nasuto gorivo: ${esc(o.ime)}`, esc(o.tekst), () => { cur = mjes === mk(T.y, T.m) ? { ...T } : { y: +mjes.slice(0, 4), m: mjes.slice(5) - 1, d: 1 }; tab = 'gorivo'; render(); scrollTo(0, 0); }); }
  for (const p of zaPitati()) nova(`gorivo:${p.k}:${p.id}:${p.litara}`, `Više goriva od predviđenog: ${esc(p.ime)}`, `Nasuto ${fmt(p.litara)}&nbsp;l, a za ${MJ[p.k.slice(5) - 1].toLowerCase()} je predviđeno oko&nbsp;${p.kraj}&nbsp;l.`, () => { cur = p.k === mk(T.y, T.m) ? { ...T } : { y: +p.k.slice(0, 4), m: p.k.slice(5) - 1, d: 1 }; tab = 'gorivo'; render(); scrollTo(0, 0); formaPitanje(p.id); });
  for (const a of vozila()) { const r = registracija(a); if (r && r.hitno) nova(`reg:${a.id}:${a.istek}:${r.nivo}`, `Registracija: ${znakV(a.naziv)}`, `${r.dana < 0 ? 'Istekla je' : `Ističe ${r.dana ? `za ${rijec(r.dana, 'dan', 'dana', 'dana')}` : 'danas'},`} ${dmy(a.istek)} Dodirni da pošalješ poruku ili upišeš novi datum.`, () => self.otvoriVozilo(a.id)); }
  obavBeton(nova); obavMasina(nova, min, dat); if (!JAVNA) obavCisterna(nova, min, dat);
  const ls = min >= 540 ? kasneListovi() : []; if (ls.length) nova(`listovi:${dat}`, `Dnevnik nije potpisan: ${rijec(ls.length, 'dan', 'dana', 'dana')}`, `${ls.slice(0, 4).map(dmy).join(', ')}${ls.length > 4 ? ` i još ${ls.length - 4}` : ''} Odštampaj listove i daj ih nadzoru na potpis.`, self.otvoriListove);
  for (const f of S.fakture || []) { const s = cekaFaktura(f); if (s) nova(s.k, `${poslata(f) ? 'Da li je plaćena faktura' : 'Pošalji fakturu na plaćanje'}: ${esc(f.firma)}`, `${f.broj ? `Br. ${esc(f.broj)}, upisana` : 'Upisana'} prije ${rijec(s.dana, 'dan', 'dana', 'dana')}. ${poslata(f) ? 'Dodirni i pošalji podsjetnik ili označi da je plaćena.' : 'Dodirni i pošalji je.'}`, () => self.otvoriFakturu(f.id)); }
  for (const q of S.kvarovi) { const s = stariKvar(q); if (s) nova(s.k, `Još u kvaru: ${znakV(vozilo(q.vozilo).naziv)}`, `${znak(q.opis.length > 80 ? `${q.opis.slice(0, 78)}…` : q.opis)}<br>Već ${rijec(s.dana, 'dan', 'dana', 'dana')}. Dodirni i ponovo pošalji na Viber ili obriši kvar.`, () => self.otvoriKvar(q.id)); }
  /* Jedna stavka za sve radnike kojima treba nova HTZ oprema; kad neko novi dođe na red, stari koji su već pogledani ili obrisani se ne vraćaju */
  const svi = zaHtz(), jos = svi.filter(r => !sakriveno(kljucHtz(r))), h = jos.length ? jos : svi;
  if (h.length) nova(`htz:${h.map(r => kljucHtz(r).slice(4)).join()}`, `Poruči novu HTZ opremu: ${h.length > 1 ? radnika(h.length) : esc(h[0].ime)}`, h.length > 1 ? h.slice(0, 5).map(r => `${esc(r.ime)}: ${esc(velicine(r.htz))}`).join('<br>') + (h.length > 5 ? `<br>i još ${h.length - 5}` : '') : (({ rok, dana }) => `${esc(velikoSlovo(velicine(h[0].htz)))}. Godina od zaduženja ${dana < 0 ? 'je istekla' : `ističe ${dana ? `za ${rijec(dana, 'dan', 'dana', 'dana')}` : 'danas'},`} ${dmy(rok)}`)(htz(h[0])), self.otvoriHtz);
  if (N && N.autoState && JSON.parse(N.autoState()).kasni) nova(`kopija:${dat}`, 'Kopija na Google Drive ne uspijeva', 'Izmjene već tri dana nisu sačuvane. Dodirni i pogledaj šta treba.', self.otvoriKopiju);
  const z = otvoreni(); if (z.length) nova(`zadaci:${dat}`, `TO DO, nezavršeno: ${z.length}`, z.slice(0, 3).map(x => znak(x.tekst.length > 80 ? `${x.tekst.slice(0, 78)}…` : x.tekst)).join('<br>') + (z.length > 3 ? `<br>i još ${z.length - 3}` : ''), self.otvoriZadatke);
  return l.filter(o => !obavIskljuceno(o.k));
}
const kljucHtz = r => `htz:${r.id}|${r.htz.datum}`, velikoSlovo = t => t[0].toUpperCase() + t.slice(1);
/* Kad je obavještenje prvi put pogledano: null = još nije, 0 = obrisano. Ako ih je u ključu više, novo je dok bar jedno nije viđeno. Kad se
   dio riješi, a ostanu već viđeni, to nije ništa novo. */
function kadVidjeno(k) {
  const v = S.vidjeno, t = dijelovi(k).map(x => v[x]);
  return t.every(Number.isFinite) ? Math.max(...t) : null;
}
/* Pogledano nestaje poslije 4 h, a obrisano odmah. Vrati se tek s novim ključem: novi dan, drugi broj ljudi, bliži istek registracije… */
const sakriveno = k => { const t = kadVidjeno(k); return t !== null && Math.abs(Date.now() - t) >= 4 * 36e5; };
const naZvoncetu = () => obavjestenja().filter(o => !sakriveno(o.k) && (o.k.startsWith('reg:') || !naOdmoru())); // registracija se javlja i na odmoru
const upisiVidjeno = (k, t) => { S.vidjeno = { ...S.vidjeno, ...Object.fromEntries(dijelovi(k).map(x => [x, t])) }; };
/* Obrisano na zvoncetu ne treba više da stoji ni među obavještenjima telefona; gorivo je tamo jedno za sve radnike, pa se skida tek sa zadnjim */
const skloni = l => { if (N && N.dismiss) for (const k of l) if (!k.startsWith('gorivo:') || !naZvoncetu().some(o => o.k.startsWith('gorivo:'))) N.dismiss(k); };
const zaSklanjanje = []; // dok je prozor otvoren, obrisano se može vratiti
const zvonce = (n = naZvoncetu().filter(o => kadVidjeno(o.k) === null).length) => `<button class="zv" data-a="obavjestenja" data-f="zv" data-n="${n}" aria-label="Obavještenja${n ? `, novih: ${n}` : ''}">${ZVONO}${n ? `<b class="num">${n > 9 ? '9+' : n}</b>` : ''}</button>`;
function osvjeziZvonce() {
  const e = $('#top .zv'), t = document.createElement('div'); if (!e) return; t.innerHTML = zvonce(); const novo = t.firstChild; if (novo.dataset.n === e.dataset.n) return;
  const f = document.activeElement === e; e.replaceWith(novo); if (f) novo.focus({ preventScroll: true });
}
const KANTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M9 3h6l1 2h4v2.2H4V5h4zM5.5 8.8h13l-.9 11a1.4 1.4 0 0 1-1.4 1.2H7.8a1.4 1.4 0 0 1-1.4-1.2zM9.3 11l.4 7.6h1.5l-.4-7.6zM13.2 11l-.4 7.6h1.5l.4-7.6z"/></svg>';
const redObav = o => `<div class="duo"><button class="who" data-a="obavijest" data-k="${esc(o.k)}"><span class="g">${kadVidjeno(o.k) === null ? '<b class="nov">novo</b>' : ''}<span class="nsl">${o.naslov}</span><small>${o.tekst}</small></span></button><button class="zovi bri" data-a="brisiobav" data-k="${esc(o.k)}" aria-label="Obriši ovo obavještenje">${KANTA}</button></div>${o.jos ? `<div class="row kv pr">${o.jos}</div>` : ''}`;
/* Obrisan red ostaje u prozoru dok se ne zatvori, da se može vratiti; dvostruki dodir na kantu ne smije odmah pogoditi „Vrati“ */
function redObavjestenja(li, html) {
  li.innerHTML = html; mirno(dlg); li.querySelector('.duo>:last-child').focus({ preventScroll: true });
  $('#svaobav').hidden = dlg.querySelectorAll('[data-a=brisiobav]').length < 2;
}
function formaObavjestenja() {
  const l = naZvoncetu(), st = N && N.reminders ? N.reminders() : 'da';
  otvori(`<div class="f obav"><div><div class="duo"><h2>Obavještenja</h2>${l.length ? `<button class="ed" data-a="brisiobavjestenja" id="svaobav"${l.length < 2 ? ' hidden' : ''}>Obriši sve</button>` : ''}</div>${l.length ? '<p class="m">Kad ih pogledaš, sama nestanu poslije 4 sata.</p>' : ''}</div>${l.length ? `<div>${l.map(o => `<div class="li">${redObav(o)}</div>`).join('')}</div>` : naOdmoru() ? `<p class="num">Kolektivni odmor traje do ${dmy(S.odmor.do)} Do tada stižu samo obavještenja o registraciji.</p>` : '<p>Nema ništa novo. Kad nešto treba upisati ili javiti, pisaće ovdje.</p>'}
    ${st === 'zabranjeno' ? '<div class="note"><p>Telefon ne dozvoljava obavještenja ove aplikacije, pa ih vidiš samo ovdje.</p><button data-a="dozvoli">Dozvoli obavještenja</button></div>' : ''}<button class="${l.length ? 'dno' : 'pri'}" data-a="zatvori" autofocus>Zatvori</button></div>`); pogledajRedove();
}
/* Pogledano je ono što se na ekranu zaista vidjelo; što je niže, tek kad se dođe do njega. Ključevi kojih više nema se zaborave. */
function pogledajRedove() {
  if (losi || document.hidden || !dlg.open || !dlg.querySelector('.obav')) return;
  const dno = dlg.querySelector('[data-a=zatvori]').getBoundingClientRect().top, sad = new Set([...dlg.querySelectorAll('[data-a=obavijest]')].filter(e => e.getBoundingClientRect().top + 30 < dno).flatMap(e => dijelovi(e.dataset.k)));
  const k = [...obavjestenja().map(o => o.k), ...zaHtz().map(kljucHtz)].flatMap(x => dijelovi(x));
  const novo = Object.fromEntries(k.filter(x => x in S.vidjeno || sad.has(x)).map(x => [x, S.vidjeno[x] ?? Date.now()]));
  if (Object.keys(novo).every(x => x in S.vidjeno) && Object.keys(S.vidjeno).every(x => x in novo)) return;
  S.vidjeno = novo; save(); osvjeziZvonce();
}
/* Poziva Android: povratak u aplikaciju i dodir na podsjetnik */
self.osvjezi = () => { pratiGorivo(); if (dlg.open && dlg.querySelector('.kmf')) self.stiglaLokacija(true); if (!document.hidden && dlg.open && dlg.querySelector('.obav') && !dlg.querySelector('[data-a=vratiobav]')) formaObavjestenja(); if (tab === 'vise' && !dlg.open && document.activeElement.tagName !== 'INPUT') render(); };
let izObav = false;
const izObavjestenja = t => { izObav = performance.now(); T = danas(); cur = { ...T }; tab = t; render(); scrollTo(0, 0); };
self.otvoriZadatke = () => cimMoze(() => izObavjestenja('todo'));
self.otvoriGorivo = () => {
  const f = dlg.open && dlg.querySelector('form.gor'); if (f && !f.l.value.trim()) zatvori(); // u prazan prozor za gorivo još ništa nije upisano
  const preko = () => { const l = zaPitati(), k = l.length ? l[l.length - 1].k : mk(T.y, T.m); return { k, id: l.filter(p => p.k === k).length === 1 ? l[l.length - 1].id : '' }; }, sad = preko().id;
  cimMoze(() => {
    izObavjestenja('gorivo'); const { k, id } = preko();
    if (k !== mk()) { cur = { y: +k.slice(0, 4), m: k.slice(5) - 1, d: 1 }; render(); }
    if (id) formaPitanje(id);
  }, sad && `[data-pitanje="${sad}"]`);
};
self.otvoriSipanje = () => cimMoze(() => { izObavjestenja('gorivo'); if (pitanjaGoriva().length) formaStiglo(); });
/* Dnevnik i poruka radnicima se ne gube zatvaranjem, pa se otvoren prozor samo zamijeni današnjim */
const umjesto = sta => { if (dlg.open && dlg.querySelector(sta)) zatvori(); };
self.otvoriHtz = () => cimMoze(() => { traze = false; izObavjestenja('spisak'); formaPoruciHtz(); }, '.htzf[data-novo]');
self.otvoriDnevnik = () => { umjesto('form.dne'); cimMoze(() => { izObavjestenja('dnevnik'); if ($('#danas')) formaDnevnik(T.d); }); };
self.otvoriDan = () => cimMoze(() => { T = danas(); cur = { ...T }; tab = 'dan'; render(); scrollTo(0, 0); });
self.otvoriVecere = () => cimMoze(() => { self.otvoriDan(); if (obrok(cur.d, mk(), 'vecere').ljudi) formaObroci('vecere'); }, 'form.vecere');
self.otvoriObroke = () => cimMoze(() => { self.otvoriDan(); if (obrok(cur.d).ljudi) formaObroci(); }, 'form.obroci');
let autoRadi = false;
function autoKopija() {
  const a = JSON.parse(N.autoState()), kad = a.zadnja && kadJe(a.zadnja);
  const gr = { fajl: 'Aplikacija više ne može do fajla na Driveu. Izaberi mjesto ponovo.', slanje: 'Zadnji pokušaj nije uspio. Provjeri internet i ima li mjesta na Driveu. Aplikacija će pokušati ponovo.', podaci: 'Kopija nije napravljena jer još nema upisanih radnika.' }[a.greska];
  return `<div class="sec" id="auto"><h2>Automatska kopija na Google Drive</h2>${!a.ima ? `<p>Jednom izaberi mjesto na svom Google Driveu, pa aplikacija sama osvježi kopiju svih podataka i slika računa: oko minut poslije unosa troška ili radnih sati, a ostale izmjene svaki dan poslije 18:00.</p><button class="pri" data-a="autoizaberi">Uključi automatsku kopiju</button>`
    : `<p class="num" role="status">${autoRadi ? 'Kopija se pravi…' : kad ? `Zadnja kopija: <b>${kad}</b>` : 'Još nema uspjele kopije.'}</p>${gr && !autoRadi ? `<p class="bad">${gr}</p>` : a.kasni ? '<p class="bad">Izmjene već tri dana nisu sačuvane na Driveu. Dodirni „Napravi kopiju sada“.</p>' : ''}${a.drive ? '' : '<p class="bad">Izabrano mjesto nije Google Drive. Ako je na ovom telefonu, kopija se gubi zajedno s njim.</p>'}
      <button data-a="autosad"${autoRadi ? ' disabled' : ''}>Napravi kopiju sada</button><div class="row"><button data-a="autoizaberi">Promijeni mjesto</button><button data-a="autoiskljuci">Isključi</button></div>`}</div>`;
}
self.autoGotovo = odmah => {
  autoRadi = false; self.osvjezi(); if (!odmah) return;
  const a = JSON.parse(N.autoState()); toast(a.greska ? 'Kopija nije uspjela. Pogledaj šta treba u kartici sa zupčanikom.' : a.drive ? 'Kopija je predata Google Driveu.' : 'Kopija je sačuvana.');
};
self.autoOdbijeno = () => otvori('<div class="f"><h2>Ovdje ne može automatski</h2><p>Izabrano mjesto ne dozvoljava aplikaciji da sama mijenja fajl. Izaberi Google Drive. Ako ni s njim ne radi, koristi dugme „Sačuvaj kopiju“.</p><button class="pri" data-a="zatvori">U redu</button></div>');
self.otvoriKopiju = () => cimMoze(() => { izObavjestenja('dan'); udjiUVise(() => { tab = 'vise'; rasklop.set('v-kopija', true); render(); const e = $('#auto'); if (e) e.scrollIntoView(); }); });
/* ---- Imenik telefona. Čita se samo na dodir, ostaje na telefonu, a čuvaju se samo izabrani brojevi. ---- */
const TEL = /^(?=(?:\D*\d){6})(?!(?:\D*\d){16})\+?[\d\s()\/.-]+$/;
/* Riječi imena bez kvačica, ćirilice i redoslijeda: Đurić Šefko = Sefko Djuric */
const rijeci = t => [...new Set([...t.toLowerCase()].map(c => CIR[c] || c).join('').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/dj/g, 'd').split(/[^a-z0-9]+/).filter(Boolean))].sort();
/* Samo cifre za biranje; +387 (0)65 123 456 = +38765123456 */
const cifre = t => (/^\s*(\+|00)/.test(t) ? t.replace(/\(0\)/, '') : t).replace(/[^\d+]/g, '');
const istiBroj = b => b.replace(/\D/g, '').slice(-8);
/* Brojevi za ime: {ime, broj, tacno}; tacno = iste riječi, inače su sve riječi radnika u kontaktu (npr. „Marko Jurić bager“) */
function izImenika(ime, imenik) {
  const w = rijeci(ime), vidjeno = new Set(), l = []; if (w.length < 2) return l;
  for (const k of imenik) if (w.every(x => k.r.includes(x))) l.push({ ime: k.ime, broj: k.broj, tacno: k.r.length === w.length });
  return l.sort((a, b) => b.tacno - a.tacno).filter(x => { const q = istiBroj(x.broj); return TEL.test(x.broj) && !vidjeno.has(q) && vidjeno.add(q); });
}
self.imenik = svi => {
  vani = 0; if (trazimBroj) { const f = trazimBroj; trazimBroj = null; return f(svi); } if (trazimReg) return nadjenReg(svi); if (dlg.open) return;
  if (!svi) return otvori('<div class="f"><h2>Imenik nije dozvoljen</h2><p>Da bih našao brojeve, dozvoli pristup kontaktima: postavke telefona, Aplikacije, GRADILO, Dozvole, Kontakti. Broj možeš upisati i sam, na „Izmijeni“ kod radnika.</p><button class="pri" data-a="zatvori">U redu</button></div>');
  const im = svi.map(k => ({ ...k, r: rijeci(k.ime) })), l = S.radnici.filter(r => !r.arhiva).sort(poImenu).map(r => ({ r, n: izImenika(r.ime, im) }));
  const red = ({ r, n }) => {
    const t = n.filter(x => x.tacno), sam = r.tel || (t.length === 1 ? t[0].broj : ''), op = r.tel && !n.some(x => x.broj === r.tel) ? [{ ime: 'Sadašnji broj', broj: r.tel }, ...n] : n;
    return `<label>${esc(r.ime)}${op.length ? `<select name="b" data-id="${r.id}">${opcija(sam, '', r.tel ? 'Bez broja' : 'Izaberi broj')}${op.map(x => opcija(sam, x.broj, `${x.broj}, ${x.ime}`)).join('')}</select>` : '<small class="m">Nije nađen u imeniku</small>'}</label>`;
  };
  const nadj = l.filter(x => x.n.length).length, bira = l.filter(({ r, n }) => !r.tel && n.length && n.filter(x => x.tacno).length !== 1).length;
  otvori(`<form novalidate class="imen"><div><h2>Brojevi iz imenika</h2><p>Nađeno: <b>${nadj}</b> od ${l.length}. Provjeri, pa dodirni „Sačuvaj“.</p>${bira ? `<p class="bad">Izaberi broj sam: ${radnika(bira)}. Ima više brojeva ili ime nije potpuno isto.</p>` : ''}${nadj < l.length ? '<p class="m">Ko nije nađen, u imeniku je pod drugim imenom. Njegov broj upiši na „Izmijeni“.</p>' : ''}</div>${l.map(red).join('')}
    <div class="row dno"><button type="button" data-a="zatvori">Odustani</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const iz = [...f.querySelectorAll('[data-id]')]; zatvori();
    saVracanjem(`S brojem telefona: ${radnika(iz.filter(e => e.value).length)}.`, () => { for (const e of iz) { const r = radnik(e.dataset.id); if (e.value) r.tel = e.value; else delete r.tel; } });
  });
};
self.nemaPoziva = () => { vani = 0; toast('Na ovom uređaju nema aplikacije za pozive.'); };
/* ---- Poruka radnicima da pošalju sate. Viber ne da drugim aplikacijama da same šalju, pa korisnik potvrđuje svako slanje. ---- */
const porukaSati = () => `Pošalji broj radnih sati za ${MJ[cur.m].toLowerCase()}`;
/* Viber traži međunarodni broj: 065/111-222 = +38765111222 */
const medju = t => { const b = cifre(t); return b[0] === '+' ? b : b.startsWith('00') ? '+' + b.slice(2) : b[0] === '0' ? '+387' + b.slice(1) : '+' + b; };
function formaPoruka() {
  const k = mk(), tek = mk(T.y, T.m), y = dlg.open && dlg.querySelector('.por') ? dlg.scrollTop : 0, p = mj().poruka || {}, l = zaProvjeru(k), ne = l.filter(r => !potvrdjen(r.id, k)), da = l.filter(r => potvrdjen(r.id, k)), mozeZ = l.length && (k < tek || (k === tek && T.d === dana()));
  const dug = (r, v, z, t) => `<button type="button" class="vb${v === 'whatsapp' ? ' wa' : ''}" data-a="porukajednom" data-id="${r.id}" data-v="${v}" data-f="p${v}${r.id}" aria-label="${t}: ${esc(r.ime)}">${z}${t}</button>`;
  if (zakljucan(k)) return vecZakljucano(k);
  otvori(`<form class="por" novalidate><div><h2>Provjera sati, ${MJ[cur.m].toLowerCase()}</h2><p class="num">Potvrđeno: <b>${da.length}</b> od ${l.length}</p></div>
    ${l.length ? '' : '<p>U ovom mjesecu još nema upisanih sati.</p>'}${ne.length ? `<p class="note">${porukaSati()}</p>${da.length || !(N && N.viber) ? '' : `<button type="button" class="pri vb" data-a="porukasvima">${VB}Pošalji u grupu ili više njih${p.svi ? ' ✓' : ''}</button>`}
    <p class="m">Kad radnik odgovori, uporedi broj. Ako je isti, dodirni „Potvrdi“, a ako nije, „Ispravi“.</p>
    <div class="gr">${ne.map(r => `<div class="li pro"><div class="who num"><span class="g">${esc(r.ime)}<small>${fmt(r.z.sati)} h, ${rijec(r.z.dan, 'dan', 'dana', 'dana')}${r.z.fali && r.fiksno == null ? ` <span class="bad">fale&nbsp;sati:&nbsp;${r.z.fali}</span>` : ''}${r.tel ? '' : '<br>Broj telefona nije upisan, kome šalješ biraš sam.'}${p[r.id] ? '<br>Poruka otvorena ✓' : ''}</small></span></div>
      ${N && N.viberTo ? `<div class="row">${dug(r, 'viber', VB, 'Viber')}${N.whatsappTo ? dug(r, 'whatsapp', WA, 'WhatsApp') : ''}</div>` : ''}<div class="row"><button type="button" data-a="ispravisate" data-id="${r.id}" data-f="i${r.id}" aria-label="Ispravi: ${esc(r.ime)}">Ispravi</button><button type="button" class="pri" data-a="potvrdisate" data-id="${r.id}" data-f="t${r.id}" aria-label="Potvrdi: ${esc(r.ime)}">Potvrdi</button></div></div>`).join('')}</div>${N && N.viberTo ? '<p class="m">Ako poruka nije već upisana u Viberu, dugo dodirni polje za pisanje i izaberi „Zalijepi“.</p>' : ''}` : l.length ? '<p>Svi sati su potvrđeni.</p>' : ''}
    ${da.length ? `<div><h3>Potvrđeno</h3>${da.map(r => `<div class="li duo"><div class="who num"><span class="g">${esc(r.ime)}<small>${fmt(r.z.sati)} h ✓</small></span></div><button type="button" class="ed" data-a="ponistipotvrdu" data-id="${r.id}" data-f="u${r.id}" aria-label="Poništi potvrdu: ${esc(r.ime)}">Poništi</button></div>`).join('')}</div>` : ''}
    ${mozeZ ? `<button type="button" class="${ne.length ? '' : 'pri'}" data-a="zakljucajsate">Zaključaj sate otiskom prsta</button><p class="m">Zaključani sati se ne mogu slučajno promijeniti. Poslije 5. dana sljedećeg mjeseca zaključaju se sami.</p>` : ''}<button type="button" class="dno" data-a="zatvori">Zatvori</button></form>`, () => {});
  dlg.scrollTop = y;
}
const porukaOtisla = id => { izmjena(() => { const m = mjW(); (m.poruka = m.poruka || {})[id] = true; }); formaPoruka(); };
self.nemaVibera = () => { vani = 0; toast('Viber nije instaliran na ovom telefonu.'); };
self.otvoriPoruku = () => { umjesto('form.por'); cimMoze(() => { izObavjestenja('mjesec'); if (Object.keys(mj().spisak).length) formaPoruka(); }); };
/* ---- Čestitke za praznike (pravoslavni kalendar): poruka za grupu na Viberu, u kad je red da stigne. Iste datume i sate ima praznik() u Podsjetnik.java. praznici: {'bozic-2027':true} = poslano ---- */
function vaskrs(g) { const a = g % 4, b = g % 7, c = g % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7, n = d + e + 114; return new Date(g, Math.floor(n / 31) - 1, n % 31 + 1 + 13); } // julijanski datum + 13 dana
const PRAZNICI = {
  novagodina: ['Nova godina', 16, g => new Date(g, 11, 31), g => `Срећна Нова ${g + 1}. година! 🎉🎄 Хвала свима на труду и поштеном раду у овој години. Нека нам нова донесе здравље, сигуран посао без повреда и добре путеве, а вашим породицама мир и радост. Живјели! 🥂`],
  badnjevece: ['Badnje veče', 16, g => new Date(g, 0, 6), () => 'Срећно Бадње вече! 🌿🔥 Нека бадњак унесе топлину, слогу и мир у сваки ваш дом. Хвала вам на поштеном раду. Проведите ово свето вече са својим породицама. 🙏'],
  bozic: ['Božić', 8, g => new Date(g, 0, 7), () => 'Мир Божији, Христос се роди! ☦️✨ Срећан Божић вама и вашим породицама. Нека нас Христос чува на путу и на послу и нека нам подари здравље, слогу и благослов у сваком добром дјелу. 🙏'],
  srpskanova: ['Srpska Nova godina', 16, g => new Date(g, 0, 13), () => 'Срећна Српска Нова година! 🎉🥂 Нека нам донесе здравље, слогу и довољно посла, а сваки радни дан нека се заврши сигурно и без повреда. Вама и вашим породицама свако добро. Живјели!'],
  bogojavljenje: ['Bogojavljenje', 8, g => new Date(g, 0, 19), () => 'Бог се јави! ☦️💧 Срећно Богојављење свима. Нека света богојављенска вода донесе здравље и благослов вама и вашим породицама, а нама на градилишту сигуран и успјешан рад. 🙏'],
  vaskrs: ['Vaskrs', 8, vaskrs, () => 'Христос васкрсе! ☦️🥚 Срећан Васкрс вама и вашим породицама. Нека нас радост Христовог васкрсења испуни вјером, надом и снагом, а наш заједнички рад нека прате здравље и Божији благослов. 🙏']
};
function praznik(t, min) { const id = Object.keys(PRAZNICI).find(id => { const p = PRAZNICI[id], d = p[2](t.y); return d.getMonth() === t.m && d.getDate() === t.d && min >= p[1] * 60; }); return id ? { id, k: `${id}-${t.y}`, naziv: PRAZNICI[id][0], tekst: PRAZNICI[id][3](t.y) } : null; }
function formaPraznik(p) {
  otvori(`<form class="pra" novalidate><h2>Čestitka: ${p.naziv}</h2><label>Poruka<textarea name="t" rows="9" maxlength="1000" autocapitalize="sentences">${esc(p.tekst)}</textarea></label><p class="bad" role="alert"></p>
    <button class="pri vb" value="v">${VB}Pošalji u grupu na Viberu</button>${N && N.whatsapp ? `<button class="vb wa" value="w">${WA}Pošalji na WhatsApp</button>` : ''}<p class="m">Možeš označiti i više grupa odjednom. Tekst slobodno prepravi.</p><button type="button" data-a="zatvori">Zatvori</button></form>`, (f, d) => {
    const t = f.t.value.trim(); if (!t) { f.t.focus(); return greska('Upiši poruku.'); } if (!N || !N.viber) return;
    if (d === 'w') { if (!drugaApp().whatsapp(t)) { vani = 0; return greska('WhatsApp nije instaliran na ovom telefonu.'); } } else drugaApp().viber(t);
    izmjena(() => { (S.praznici = S.praznici || {})[p.k] = true; }); zatvori();
  });
}
self.otvoriKm = () => cimMoze(formaKm, 'form.kmf');
self.otvoriPraznik = () => cimMoze(() => { const t = danas(), j = new Date(t.y, t.m, t.d - 1), p = praznik(t, minuta()) || praznik({ y: j.getFullYear(), m: j.getMonth(), d: j.getDate() }, 1440); if (p) formaPraznik(p); }, 'form.pra');
/* ---- Radnici mjeseca: ko ima najviše sati i ko najveću zaradu (prije banke i avansa); ako ih je više s istim brojem, svi. Isto pravilo ima najbolji() u Podsjetnik.java. ---- */
function najbolji(k = mk()) {
  const l = Object.keys(mj(k).spisak).filter(id => radio(id, k)).map(id => ({ id, ime: radnik(id).ime, z: zarada(id, k) })), max = p => Math.max(0, ...l.map(x => x.z[p])), s = max('sati'), n = max('zar');
  return l.map(x => ({ ...x, sati: s > 0 && x.z.sati === s, zar: n > 0 && x.z.zar === n })).filter(x => x.sati || x.zar).sort((a, b) => b.sati - a.sati || poImenu(a, b));
}
/* Javlja se tek kad su sati provjereni i zaključani: od 9:00, do 12. u sljedećem mjesecu */
function najMjesec(t, min) {
  const k = mk(t.y, t.m), p = prosliMj(t); return min < 540 ? '' : zakljucan(k) ? k : t.d <= 12 && zakljucan(p) ? p : '';
}
const najZa = x => x.sati && x.zar ? 'najviše radnih sati i najveća zarada' : x.sati ? 'najviše radnih sati' : 'najveća zarada';
const najTekst = x => `${x.ime}, čestitke! ${MJ[cur.m]} ${cur.y}: ${x.sati ? `najviše radnih sati (${fmt(x.z.sati)} h)` : ''}${x.sati && x.zar ? ' i ' : ''}${x.zar ? `najveća zarada (${money(x.z.zar)} ${S.valuta})` : ''}. Hvala na trudu i zalaganju!`;
/* Slika samo s njegovim podacima; zarada je na njoj samo ako je po njoj prvi */
function slikaNajboljeg(x) {
  const W = 1080, prvi = (new Date(cur.y, cur.m, 1).getDay() + 6) % 7, red = Math.ceil((prvi + dana()) / 7), T0 = 640, H = T0 + red * 112 + 150, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const t = (s, X, y, vel, boja, deb = 600, kraj = 'left', sir = W - 120) => { g.fillStyle = boja; g.textAlign = kraj; do g.font = `${deb} ${vel}px Montserrat, Arimo, sans-serif`; while (g.measureText(s).width > sir && (vel -= 2) > 16); g.fillText(s, X, y); };
  g.fillStyle = '#e7ebef'; g.fillRect(0, 0, W, H); g.fillStyle = '#171e25'; g.fillRect(0, 0, W, 520);
  t(`Radnik mjeseca, ${MJ[cur.m].toLowerCase()} ${cur.y}.`, 60, 95, 40, '#ccd5dd'); t(x.ime, 60, 190, 76, '#fff', 800); t(velikoSlovo(najZa(x)), 60, 260, 38, '#ccd5dd');
  const sati = `${fmt(x.z.sati)} h`, na = rijec(x.z.dan, 'dan', 'dana', 'dana') + ' na poslu';
  if (x.zar) { t(`${money(x.z.zar)} ${S.valuta}`, 60, 390, 96, '#fff', 800); t(x.z.sati ? `${sati}, ${na}` : na, 60, 465, 44, '#fff'); } else { t(sati, 60, 390, 110, '#fff', 800); t(na, 60, 465, 44, '#fff'); }
  const s = (W - 80) / 7; ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned'].forEach((d, i) => t(d, 40 + s * (i + .5), 600, 30, '#4a5967', 600, 'center'));
  for (let d = 1; d <= dana(); d++) {
    const i = prvi + d - 1, X = 40 + (i % 7) * s + 5, y = T0 + Math.floor(i / 7) * 112, dan = mj().dani[d] || {}, tu = x.id in dan; g.fillStyle = tu ? '#2b3741' : '#fff'; g.fillRect(X, y, s - 10, 102);
    t(`${d}.`, X + 10, y + 32, 24, tu ? '#e7ebef' : '#4a5967'); if (tu) t(dan[x.id] == null ? '✓' : `${fmt(dan[x.id])} h`, X + s / 2 - 5, y + 80, 40, '#fff', 800, 'center', s - 24);
  }
  t(`${x.z.kor ? `U zbiru je i korekcija ${predznak(x.z.kor)} h. ` : ''}Čestitamo i hvala na trudu!`, W / 2, H - 60, 38, '#171e25', 800, 'center'); return c.toDataURL('image/png');
}
async function formaNajbolji() {
  const y = dlg.open && dlg.querySelector('.naj') ? dlg.scrollTop : 0;
  await Promise.all(['600', '800'].map(d => document.fonts.load(`${d} 40px Montserrat`, 'Plaćš'))); if (!vidi) return; // otišlo se iz aplikacije dok se font učitavao
  const l = najbolji(), p = mj().najbolji || {}, fali = Object.keys(mj().spisak).filter(id => zarada(id, mk()).fali).length;
  otvori(`<div class="f naj"><div><h2>Radnici mjeseca</h2><p class="m">${MJ[cur.m]} ${cur.y}.${l.length ? ' Svako dobija sliku samo sa svojim podacima.' : ''}</p></div>${fali ? `<p class="bad">Fale sati: ${radnika(fali)}. Dok se ne upišu, redoslijed može biti pogrešan.</p>` : ''}
    ${l.map(x => `<div class="sec"><h3>${esc(x.ime)}</h3><p>${velikoSlovo(najZa(x))}${p[x.id] ? '<br><small class="m">Čestitka otvorena ✓</small>' : ''}</p><img src="${slikaNajboljeg(x)}" alt="${esc(najTekst(x))}">${N && N.sendPicture ? `<button class="vb" data-a="cestitka" data-id="${x.id}" data-v="viber">${VB}Pošalji na Viber</button><button class="vb wa" data-a="cestitka" data-id="${x.id}" data-v="whatsapp">${WA}Pošalji na WhatsApp</button>` : ''}</div>`).join('') || '<p>U ovom mjesecu još nema upisanih sati.</p>'}
    ${l.length ? '<p class="m">U Viberu ili WhatsAppu izaberi radnika. Ako uz sliku nema teksta, dugo dodirni polje za pisanje i izaberi „Zalijepi“.</p>' : ''}<p class="bad" role="alert"></p><button class="dno" data-a="zatvori">Zatvori</button></div>`);
  dlg.scrollTop = y;
}
/* Provjera sati za prošli mjesec, od prvog do petog; i podsjetnik za plate */
self.otvoriProvjeru = () => { umjesto('form.por'); cimMoze(() => { izObavjestenja('mjesec'); const k = prosliMj(T); cur = { y: +k.slice(0, 4), m: k.slice(5) - 1, d: 1 }; render(); formaPoruka(); }); };
self.otvoriPlate = () => cimMoze(() => izObavjestenja('kes'));
self.otvoriNajbolje = () => cimMoze(() => {
  izObavjestenja('mjesec'); const k = najMjesec(T, minuta()); if (k && k !== mk()) { cur = { y: +k.slice(0, 4), m: k.slice(5) - 1, d: 1 }; render(); }
  otkljucaj(formaNajbolji);
});
/* Odakle je ko i ko noći na gradilištu; čuva se odmah */
function formaSpavanje() {
  const l = S.radnici.filter(r => !r.arhiva && r.id in mj().spisak).sort(poImenu), y = dlg.open && dlg.querySelector('.spav') ? dlg.scrollTop : 0, sp = l.filter(r => r.spava).length;
  const po = mjesta('gradovi').map(g => [g, l.filter(r => r.odakle === g).length]).filter(x => x[1]).map(([g, n]) => `${esc(g)} ${n}`).join(', ');
  otvori(`<div class="f spav"><div><h2>Odakle su i ko spava</h2><p class="num">Spava na gradilištu: <b>${sp}</b> od ${l.length}${po ? `<br>${po}` : ''}</p><p class="m">${l.length ? 'Kvačica desno znači da radnik spava na gradilištu. Kad taj dan radi, računa se i za večeru.' : 'U ovom mjesecu još nema radnika u spisku.'}</p></div>
    <div class="rds">${l.map(r => `<div class="rd${r.spava ? ' tu' : ''}"><div class="g"><b>${esc(r.ime)}</b><select class="rms${r.odakle ? '' : ' m'}" data-p="o" data-id="${r.id}" aria-label="Odakle je: ${esc(r.ime)}">${opcijeMjesta(r.odakle, 'Odakle je', 'gradovi')}</select>${ranije(r.id).map(s => `<small class="m num">${bilo(s, r.odakle, T.m)}</small>`).join('')}${ranije(r.id).length ? `<button class="ed" data-a="cijelimjesec" data-id="${r.id}">Novo važi za cijeli mjesec</button>` : ''}</div><button class="kv" role="checkbox" aria-checked="${!!r.spava}" aria-label="Spava na gradilištu: ${esc(r.ime)}" data-a="spava" data-id="${r.id}"><span class="box"></span></button></div>`).join('')}</div>
    <button class="pri dno" data-a="zatvori">Gotovo</button></div>`);
  dlg.scrollTop = y;
}
function kmTekst(t) {
  const g = gradiliste(), k = kmDo(t, g), o = S.naKarti[t]; if (!g) return '';
  if (k == null) return g.x == null || t in g.km || nemaKarte ? '<span class="bad">upiši kilometre</span>' : 'računam kilometre…';
  return `${fmt(k)}&nbsp;km do gradilišta${g.ruc[t] == null && o && o.opis ? `<br>na karti: ${esc(o.opis)}` : ''}`;
}
function lokacijaVise() {
  const g = gradiliste();
  return `<div class="sec"><h2>Lokacija gradilišta</h2>${g ? `<p class="num"><b>${esc(g.naziv)}</b>${g.uz ? `, ${esc(g.uz)}` : ''}<br>Dužina gradilišta: ${fmt(duzina(g))} km<br>Potrošnja: ${fmt(g.l100)} l na 100 km</p>` : '<p>Po udaljenosti radnika od gradilišta se u kartici Gorivo računa koliko litara otprilike pripada kom radniku.</p>'}
    <button${g ? '' : ' class="pri"'} data-a="lokacija">${g ? 'Promijeni lokaciju ili potrošnju' : 'Upiši lokaciju gradilišta'}</button><p class="m">Karta puteva je u aplikaciji i radi bez interneta. © OpenStreetMap contributors, licenca ODbL: openstreetmap.org/copyright</p></div>`;
}
function spisakMjesta(sp) {
  const p = SPISKOVI[sp];
  return `<div class="sec"><h2>${p.naslov}</h2><p class="m">${p.opis}</p>
    <form id="novo-${sp}" data-sp="${sp}" class="f" novalidate><label>${p.novo}<span class="uz"><input name="t" maxlength="60" autocomplete="off" autocapitalize="sentences" placeholder="${p.npr}" value="${esc(nedodato['novo-' + sp] || '')}" data-f="nm${sp}"><button class="pri">Dodaj</button></span></label></form>
    ${S[sp].length ? `<div>${mjesta(sp).map(t => { const n = S.radnici.filter(r => !r.arhiva && r[p.polje] === t).length; return `<div class="li duo"><div class="who"><span class="g">${esc(t)}${n || sp === 'gradovi' ? `<small class="num">${[n && radnika(n), sp === 'gradovi' && kmTekst(t)].filter(Boolean).join(', ')}</small>` : ''}</span></div><button class="ed" data-a="uredimjesto" data-sp="${sp}" data-v="${esc(t)}" aria-label="Izmijeni: ${esc(t)}">Izmijeni</button></div>`; }).join('')}</div>` : ''}</div>`;
}
function formaRadnoMjesto(t, sp, k) {
  const p = SPISKOVI[sp], g = sp === 'gradovi' && gradiliste(k);
  otvori(`<form novalidate><h2>${p.izmijeni}</h2><label>Naziv<input name="t" maxlength="60" autocomplete="off" value="${esc(t)}"></label>
    ${g ? `<label hidden>Najbliži grad (ima više mjesta s tim nazivom)<select name="mj"></select></label><label>Kilometara do gradilišta (${esc(g.naziv)})<input name="km" inputmode="decimal" autocomplete="off" value="${kmDo(t, g) == null ? '' : fmt(kmDo(t, g))}" placeholder="npr. 25"></label><p class="m" id="okm"></p>` : ''}<p class="bad" role="alert"></p>
    <button class="pri">Sačuvaj</button><div class="row"><button type="button" data-a="brisimjesto" data-sp="${sp}" data-v="${esc(t)}">Obriši</button><button type="button" data-a="zatvori">Zatvori</button></div></form>`, f => {
    const n = f.t.value.trim().replace(/\s+/g, ' '), ima = uSpisku(n, sp);
    if (!n) { f.t.focus(); return greska('Upiši naziv.'); } if (ima && ima !== t) { f.t.focus(); return greska('To mjesto već postoji u spisku.'); }
    const km = g && f.km.value.trim(), ruc = km && km !== auto ? broj(km) : null; if (km && km !== auto && (ruc == null || ruc > 2000)) { f.km.focus(); return greska('Upiši kilometre kao broj, na primjer 25.'); }
    izmjena(() => { // novi naziv dobiju i radnici i ranije upisani dani
      S[sp] = S[sp].map(x => x === t ? n : x); for (const r of [...S.radnici, ...S.traze]) if (r[p.polje] === t) r[p.polje] = n;
      if (sp === 'mjesta') for (const m of Object.values(S.mjeseci)) for (const d of Object.values(m.mjesta || {})) for (const id in d) { const x = raz(d[id]); if (x.t === t) d[id] = spoji(x.v, n); }
      if (sp !== 'gradovi') return;
      for (const x of Object.values(S.mjeseci)) for (const r of [...Object.values(x.putnici || {}), ...Object.values(x.selidbe || {}).flat()]) if (r.odakle === t) r.odakle = n;
      const m = g && l[f.mj.value]; if (n !== t) { for (const x of S.gradilista) { if (t in x.ruc) x.ruc[n] = x.ruc[t]; delete x.ruc[t]; delete x.km[t]; } delete S.naKarti[t]; }
      if (m && dirano) { S.naKarti[n] = { x: m.x, y: m.y, opis: KARTA.opis(m, n, KARTA.blizu(g.x, g.y)), sam: true }; for (const x of S.gradilista) delete x.km[n]; }
      if (g) for (const x of S.gradilista) if (x.naziv === g.naziv && x.x === g.x && x.y === g.y) { delete x.ruc[n]; if (ruc != null) x.ruc[n] = ruc; }
    }); zatvori();
  });
  if (!g) return;
  /* auto: kilometri koje je upisala karta; drugačije u polju znači da ih je upisao korisnik */
  const f = dlg.querySelector('form'); let auto = t in g.ruc ? null : f.km.value, l = [], dirano = false, tu = null;
  const objasni = () => { const k = f.km.value.trim(), m = l[f.mj.value]; $('#okm').textContent = !k ? m ? 'Ako ostane prazno, uzimaju se kilometri s karte.' : 'Upiši koliko je kilometara do gradilišta, u jednom pravcu.' : k !== auto ? `Kilometri su upisani rukom, u jednom pravcu.${m ? ' Ako ih obrišeš, uzimaju se s karte.' : ''}` : m && m === tu ? 'Isto mjesto kao gradilište, pa se računaju 3 km u jednom pravcu. Ako znaš tačnije, upiši svoje.' : 'Kilometri su u jednom pravcu, s karte. Ako znaš tačnije, upiši svoje.'; };
  const upisi = m => { const k = m ? KARTA.km(KARTA.blizu(g.x, g.y), m) : null, sam = f.km.value.trim() !== (auto ?? ''); if (!sam || dirano) { auto = k == null ? '' : fmt(k); f.km.value = auto; } objasni(); };
  const ponudi = async () => {
    const naziv = f.t.value; if (g.x == null || !await KARTA.ucitaj() || !f.isConnected || f.t.value !== naziv) return;
    const o = S.naKarti[naziv.trim()]; tu = KARTA.blizu(g.x, g.y); l = KARTA.nadji(naziv, tu).slice(0, 12);
    const i = Math.max(0, o && o.sam ? l.findIndex(m => m.x === o.x && m.y === o.y) : 0);
    f.mj.innerHTML = l.map((m, j) => opcija(String(i), String(j), `${(KARTA.isto(m, naziv) && m.grad ? [m.grad, m.dr] : [m.naziv, m.grad, m.dr]).filter(Boolean).join(', ')} (${KARTA.km(tu, m) ?? '?'} km)`)).join(''); f.mj.parentNode.hidden = l.length < 2;
    if (naziv !== t) upisi(l[i]); else objasni();
  };
  f.t.oninput = () => { greska(''); dirano = false; ponudi(); }; f.mj.onchange = () => { dirano = true; upisi(l[f.mj.value]); }; f.km.oninput = () => { greska(''); objasni(); }; objasni(); if (!f.km.value) f.km.focus(); ponudi();
}
/* Lokacija se bira iz mjesta s karte, jer se po njoj računaju kilometri */
function formaLokacija() {
  const g = gradiliste(), sad = mk(T.y, T.m); let izb = g && g.x != null ? { naziv: g.naziv, x: g.x, y: g.y, uz: g.uz } : null, bezKarte = !!g && g.x == null, l = [];
  otvori(`<form novalidate class="lok"><div><h2>Lokacija gradilišta</h2><p class="m">Upiši mjesto i dodirni ga u spisku. Ako gradilište nije u naselju, izaberi najbliže.</p></div>
    <label>Mjesto<input name="q" maxlength="60" autocomplete="off" autocapitalize="words" value="${esc(g ? g.naziv : '')}" placeholder="npr. Doboj"></label><p class="bad" id="lokm" role="alert"></p><div class="izb" id="pon" aria-live="polite">${g && g.x != null ? `<p class="m">Izabrano: ${esc(g.naziv)}${g.uz ? `, ${esc(g.uz)}` : ''}</p>` : ''}</div>
    <label>Dužina gradilišta (km)<input name="d" inputmode="decimal" autocomplete="off" value="${fmt(g ? duzina(g) : DUZ)}"></label><p class="m">Dodaje se na put od kuće, i u dolasku i u odlasku. Ako ne treba, upiši 0.</p>
    <label>Potrošnja (litara na 100 km)<input name="p" inputmode="decimal" autocomplete="off" value="${fmt(g ? g.l100 : 7)}"></label>
    ${g && g.od < sad ? `<p class="m">Važi za ${uMj(sad)} i mjesece poslije njega. Raniji mjeseci ostaju kako jesu.</p>` : ''}<p class="bad" role="alert"></p>
    <button class="pri">Sačuvaj</button><div class="row">${g ? '<button type="button" data-a="bezlokacije">Ukloni lokaciju</button>' : ''}<button type="button" data-a="zatvori">Zatvori</button></div></form>`, f => {
    const q = f.q.value.trim().replace(/\s+/g, ' '), l100 = broj(f.p.value), duz = broj(f.d.value);
    if (!q) { f.q.focus(); return greska('Upiši mjesto.', $('#lokm')); }
    if (!izb && !bezKarte && l.length && KARTA.isto(l[0], q) && (l[0].v > 1 || l.length < 2 || !KARTA.isto(l[1], q))) izaberi(l[0]);
    if (!izb && !bezKarte) { f.q.focus(); return greska(l.length ? 'Dodirni svoje mjesto u spisku.' : 'Ovog mjesta nema na karti. Upiši najbliže koje znaš.', $('#lokm')); }
    if (duz == null || duz > 100) { f.d.focus(); return greska('Upiši dužinu gradilišta od 0 do 100 km, na primjer 10.'); }
    if (!l100 || l100 > 60) { f.p.focus(); return greska(l100 ? 'Upiši potrošnju do 60 litara, na primjer 7.' : 'Upiši potrošnju kao broj, na primjer 7.'); }
    zatvori();
    saVracanjem(`Gradilište: ${izb ? izb.naziv : q}.`, () => { // iste kilometre zadržava samo ako je mjesto isto
      const naziv = izb ? izb.naziv : q, { x, y } = izb || {}, st = vazi(S.gradilista.filter(g => g.naziv === naziv && g.x === x && g.y === y), sad);
      S.gradilista = S.gradilista.filter(x => x.od !== sad).concat({ od: sad, naziv, ...(izb ? { x: izb.x, y: izb.y, uz: izb.uz || '' } : {}), l100, duz, km: st ? { ...st.km } : {}, ruc: st ? { ...st.ruc } : {} });
    });
    if (N && N.allowNotify) N.allowNotify();
  });
  const f = dlg.querySelector('form'), pon = $('#pon');
  const izaberi = m => { izb = { naziv: m.naziv, x: m.x, y: m.y, uz: KARTA.uz(m) }; greska('', $('#lokm')); f.q.value = m.naziv; pon.innerHTML = `<p class="m">Izabrano: ${esc(m.naziv)}${KARTA.uz(m) ? `, ${esc(KARTA.uz(m))}` : ''}</p>`; greska(''); };
  const ponudi = async () => {
    const q = f.q.value, ima = await KARTA.ucitaj(); if (!f.isConnected || f.q.value !== q || izb) return;
    const sva = ima ? KARTA.trazi(q, 8) : []; l = sva.slice(0, 7); const kratko = q.trim().length < 2;
    pon.innerHTML = l.length ? l.map((m, i) => `<button type="button" class="who" data-i="${i}"><span class="g">${esc(m.naziv)}${KARTA.uz(m) ? `<small>${esc(KARTA.uz(m))}</small>` : ''}</span></button>`).join('') + (sva.length > 7 ? '<p class="m">Ima ih još. Upiši više slova ili dopiši grad, npr. Novo Selo Tešanj.</p>' : '') : kratko || bezKarte ? '' : `<p class="m">Nema na karti. Upiši najbliže mjesto koje znaš.</p><button type="button" data-i="-1">Ostavi ovako, kilometre upisujem sam</button>`;
  };
  f.q.oninput = () => { izb = null; bezKarte = false; greska(''); greska('', $('#lokm')); ponudi(); };
  pon.onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; if (b.dataset.i === '-1') { bezKarte = true; pon.innerHTML = '<p class="m">Kilometre upiši kod svakog mjesta, ispod „Odakle su radnici“.</p>'; greska('', $('#lokm')); } else izaberi(l[b.dataset.i]); };
  if (!g) f.q.focus(); KARTA.ucitaj();
}
/* Blago pitanje radniku koji je nasuo više od predviđenog; tekst se može izmijeniti prije slanja */
function formaPitanje(id) {
  const r = radnik(id), p = gorivo().po.find(x => x.id === id), x = pripada(id), M = MJ[cur.m].toLowerCase(); if (!p || !x) return;
  const l = Number.isInteger(p.litara) ? rijec(p.litara, 'litar', 'litra', 'litara') : `${fmt(p.litara)} litara`;
  otvori(`<form novalidate data-pitanje="${esc(id)}"><div><h2>Pitanje za radnika</h2><p class="num"><b>${esc(r.ime)}</b>: nasuto ${fmt(p.litara)}&nbsp;l, a predviđeno je oko&nbsp;${x.kraj}&nbsp;l za ${M}.</p></div>
    <label>Poruka<textarea name="t" rows="8" maxlength="1000" autocapitalize="sentences">Pozdrav! Vidim da ste nasuli ${l} goriva za ${mk() === mk(T.y, T.m) ? 'ovaj mjesec' : M}, a to je nešto više nego što je predviđeno za put do posla. Možete li mi objasniti? Ništa hitno, samo da uskladim evidenciju. Hvala!</textarea></label><p class="bad" role="alert"></p>
    <button class="pri vb" autofocus>${VB}Otvori Viber</button><button value="p">Već sam pitao</button><p class="m">${r.tel ? 'Ako poruka nije već upisana u Viberu, dugo dodirni polje za pisanje i izaberi „Zalijepi“.' : 'Broj telefona nije upisan, pa u Viberu izaberi kome šalješ.'}</p><button type="button" data-a="zatvori">Zatvori</button></form>`, (f, d) => {
    const t = f.t.value.trim(); if (!t && d !== 'p') { f.t.focus(); return greska('Upiši poruku.'); }
    zatvori(); izmjena(() => { const m = mjW(); (m.gorivoPitanje = m.gorivoPitanje || {})[id] = p.litara; }); if (d === 'p') return;
    if (r.tel) drugaApp().viberTo(medju(r.tel), t); else drugaApp().viber(t);
  });
}
/* Podešavanja: kopija je uvijek na vrhu, a ostalo je po grupama koje se otvaraju dodirom */
function vVise() {
  const gr = (k, ime, opis, html) => `<div class="sec vgr">${sklDugme(`v-${k}`, `<span class="g"><b>${ime}</b><small>${opis}</small></span>`)}</div>${skl(`v-${k}`, html, false, 'vsk')}`;
  return `<div class="sec">${objasni('kop', '<h2>Rezervna kopija</h2>', 'Svi podaci i slike računa su samo na ovom telefonu. Povremeno sačuvaj kopiju i pošalji je sebi, da ih ne izgubiš ako promijeniš telefon ili obrišeš aplikaciju.')}
    <div class="row"><button class="pri" data-a="kopija">Sačuvaj kopiju</button><button data-a="vratikopiju">Učitaj kopiju</button></div></div>
    ${(N && N.autoState) || (N && N.kopijaIma) ? gr('kopija', 'Automatska kopija i lozinka', 'Google Drive i zaključavanje kopije', `${N && N.autoState ? autoKopija() : ''}${N && N.kopijaIma ? vLozinka() : ''}`) : ''}
    ${gr('obav', 'Obavještenja i zvuk', 'Podsjetnici i zvučna potvrda', `${N && N.reminders ? podsjetnici(N.reminders()) : ''}<div class="sec"><h2>Zvuk</h2><button class="who" role="checkbox" aria-checked="${S.zvuk !== false}" data-a="zvuk" data-f="zvuk"><span class="box"></span><span class="g">Zvučna potvrda pri označavanju<small>Glasnoća je ista kao za muziku i video.</small></span></button></div>`)}
    ${gr('grad', 'Gradilište i radnici', 'Lokacija, mjesta, radna mjesta, odmor i kilometraža', `${vOdmor()}${lokacijaVise()}${spisakMjesta('gradovi')}${spisakMjesta('mjesta')}${ruta() && jaSam() ? gpsDio(kilometraza(), true) : ''}`)}
    ${gr('novac', 'Novac', JAVNA ? 'Valuta, redovni troškovi i cijena pranja' : 'Valuta, početno stanje plata i cijena pranja', `<div class="sec"><h2>${JAVNA ? 'Redovni mjesečni troškovi' : 'Početno stanje plata'}</h2><p class="num">${JAVNA ? 'Iznos koji se u kartici Keš svaki mjesec dodaje na plate:' : 'Plate u kartici Keš svaki mjesec kreću od'} <b>${money(redovni(mk(T.y, T.m)))} ${esc(S.valuta)}</b>${JAVNA ? '.' : ', a na to se dodaju plate radnika u kešu.'}</p><button data-a="redovni">${JAVNA ? 'Promijeni iznos' : 'Promijeni početno stanje'}</button></div><div class="sec"><h2>Pranje vozila</h2><p class="num">${vazi(S.pranje, mk(T.y, T.m)) ? `Cijena jednog pranja: <b>${money(vazi(S.pranje, mk(T.y, T.m)).iznos)} ${esc(S.valuta)}</b>` : 'Cijena jednog pranja nije upisana.'}</p><p class="m">Broj pranja se štiklira u kartici Troškovi.</p><button data-a="cijenapranja">${S.pranje.length ? 'Promijeni cijenu' : 'Upiši cijenu'}</button></div><div class="sec"><h2>Valuta satnice</h2><label>Valuta<select id="valuta">${['KM', 'BAM', '€', 'RSD', 'CHF', '$'].map(v => `<option${v === S.valuta ? ' selected' : ''}>${v}</option>`).join('')}</select></label></div>`)}
    ${gr('izgled', 'Izgled i potpis', 'Tamna tema, pozdrav i potpis', `<div class="sec"><h2>Izgled</h2><button class="who" role="checkbox" aria-checked="${!!S.tamno}" data-a="tamno" data-f="tamno"><span class="box"></span><span class="g">Tamna tema<small>Tamna pozadina i svijetla slova u cijeloj aplikaciji.</small></span></button>${prekidac(!S.bezKoraka, 'Sljedeći korak na vrhu ekrana', 'Dugme pogađa šta je sljedeće na redu i vodi te tamo.', 'data-a="koraci" data-f="koraci"')}${prekidac(!S.bezLenjira, 'Lenjir na početnom ekranu', 'Milimetri uz lijevu ivicu.', 'data-a="lenjir" data-f="lenjir"')}<button data-a="lenjirtacno" data-f="lenjirtacno">Podesi tačnost lenjira</button></div><div class="sec"><h2>Pozdravna poruka</h2><p class="m">Pokaže se kratko kad otvoriš aplikaciju. Ako je polje prazno, nema pozdrava.</p><label>Tekst<input id="poztekst" maxlength="60" value="${esc(S.pozdrav)}" autocomplete="off" autocapitalize="sentences"></label><button data-a="pozdrav">Pogledaj</button></div><div class="sec"><h2>Potpis</h2><p class="m">Potpis stoji na dnu početnog ekrana i podešavanja.</p><label>Ime u potpisu<input id="potpis" maxlength="40" value="${esc(S.potpis)}" autocomplete="off"></label>
    <div class="row"><button data-a="crtaj">${S.slika ? 'Potpiši se ponovo' : 'Potpiši se prstom'}</button>${S.slika ? '<button data-a="bezslike">Ukloni crtani potpis</button>' : ''}</div></div>`)}${JAVNA ? `<div class="sec"><h2>Šifra</h2><p>${S.sifra ? 'Šifra je napravljena.' : 'Još nemaš šifru.'}</p><button data-a="novasifra">${S.sifra ? 'Promijeni šifru' : 'Napravi šifru'}</button></div><div class="sec"><h2>O aplikaciji</h2><button data-a="privatnost">Privatnost i izvori podataka</button></div>` : ''}`;
}

/* ---- Prozori ---- */
function otvori(html, submit) {
  const puni = html.startsWith('<div class="kvt'); dlg.classList.toggle('puni', puni); ekranBudan(puni);
  dlg.innerHTML = html; if (!dlg.open) { dlg.showModal(); otvoreno = performance.now(); } dlg.scrollTop = 0;
  const f = dlg.querySelector('form'); if (f) f.onsubmit = e => { e.preventDefault(); submit(f, e.submitter ? e.submitter.value : ''); };
}
let naZatvaranje = null, otvoreno = 0;
const zavrsi = () => { const f = naZatvaranje; naZatvaranje = null; if (f) f(); };
const zatvori = () => { if (dlg.open) dlg.close(); zavrsi(); };
/* Ono što se otvara dodirom na obavještenje telefona. Prozor u kojem se samo gleda (npr. zvonce) se zatvara, a započet unos se ne prekida:
   dodirnuto se otvori čim se on završi. isti: prozor koji je baš za to, pa ako je već otvoren, ne treba ništa. */
let ceka = null;
const cimMoze = (f, isti) => {
  if (dlg.open && !dlg.querySelector('form,canvas')) zatvori();
  if (!dlg.open) return f();
  if (isti && dlg.querySelector(isti)) return;
  ceka = f; let n = dlg.querySelector('.ceka'); if (!n) { n = document.createElement('div'); n.className = 'note ceka'; n.innerHTML = '<p>Kad ovo završiš, otvoriće se ono što si dodirnuo.</p>'; dlg.prepend(n); }
  n.scrollIntoView({ block: 'nearest' });
};
/* Drugi dodir dvostrukog dodira ne smije pogoditi ono što se tek pojavilo */
const mirno = e => { e.style.pointerEvents = 'none'; setTimeout(() => { e.style.pointerEvents = ''; }, 350); };
/* Dodir pored prozora ga zatvara, a dodir na prazan dio prozora ne, da se ne izgubi što je upisano */
dlg.addEventListener('scroll', () => pogledajRedove(), { passive: true });
dlg.addEventListener('click', e => { const r = dlg.getBoundingClientRect(); if (e.target === dlg && performance.now() - otvoreno > 400 && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) zatvori(); });
const greska = (t, e = dlg.querySelector('.bad:not(#lokm)')) => { e.textContent = t; if (t) e.scrollIntoView({ block: 'nearest' }); };

/* Izbor iz spiska ili „Drugo, upiši“; ono što se upiše ulazi u spisak iz kartice Podešavanja */
const izborIliUpis = (ime, natpis, t, sp, npr) => `<label>${natpis}<select name="${ime}">${opcijeMjesta(t, 'Nije upisano', sp, '')}<option value="+">Drugo, upiši</option></select></label>
    <label data-uz="${ime}" hidden>${SPISKOVI[sp].novo}<input name="${ime}t" maxlength="60" autocomplete="off" autocapitalize="sentences" placeholder="${npr}"></label>`;
const drugoUpisi = f => { for (const e of f.querySelectorAll('[data-uz]')) e.hidden = f[e.dataset.uz].value !== '+'; };
const izabrano = (f, ime, sp) => { const t = f[ime + 't'].value.trim().replace(/\s+/g, ' '); return f[ime].value !== '+' ? f[ime].value : t ? novoMjesto(t, sp) : ''; };
function formaTrazi(id, dodan) {
  const r = id ? trazi(id) : { ime: '' };
  otvori(`<form novalidate><h2>${id ? 'Izmijeni podatke' : 'Ko traži posao'}</h2>${dodan ? `<p class="m" role="status">Upisano: ${esc(dodan)}. Možeš odmah upisati sljedećeg.</p>` : ''}
    <label>Ime i prezime<input name="ime" maxlength="80" value="${esc(r.ime)}" autocomplete="off" autocapitalize="words"></label>
    <label>Telefon<input name="tel" type="tel" maxlength="40" value="${esc(r.tel || '')}" autocomplete="off" placeholder="npr. 065 123 456"></label>
    ${izborIliUpis('rm', 'Radno mjesto', r.mjesto, 'mjesta', 'npr. zidar')}
    ${izborIliUpis('od', 'Mjesto stanovanja', r.odakle, 'gradovi', 'npr. Doboj')}
    <label>Preporuka (nije obavezno)<input name="pre" maxlength="80" value="${esc(r.preporuka || '')}" autocomplete="off" autocapitalize="words" placeholder="ko ga je preporučio"></label><p class="bad" role="alert"></p>
    <button class="pri">${id ? 'Sačuvaj' : 'Upiši'}</button>${id ? `<button value="primi">Primi na posao</button>` : ''}<div class="row">${id ? `<button type="button" data-a="brisiT" data-id="${id}">Obriši</button>` : ''}<button type="button" data-a="zatvori">${dodan ? 'Gotovo' : 'Zatvori'}</button></div></form>`, (f, dugme) => {
    const ime = f.ime.value.trim().replace(/\s+/g, ' '), tel = f.tel.value.trim(), preporuka = f.pre.value.trim().replace(/\s+/g, ' ');
    if (!ime) { f.ime.focus(); return greska('Upiši ime.'); }
    if (tel && !TEL.test(tel)) { f.tel.focus(); return greska('Broj telefona nije ispravan. Upiši ga ovako: 065 123 456.'); }
    if (S.traze.some(t => t.id !== id && t.ime.toLowerCase() === ime.toLowerCase() && (t.tel || '') === tel)) { f.ime.focus(); return greska('Već je u ovom spisku.'); }
    izmjena(() => {
      const t = { id: id || noviId(), ime }, dodaj = { tel, mjesto: izabrano(f, 'rm', 'mjesta'), odakle: izabrano(f, 'od', 'gradovi'), preporuka };
      for (const p in dodaj) if (dodaj[p]) t[p] = dodaj[p];
      S.traze = S.traze.filter(x => x.id !== t.id).concat(t);
    });
    if (dugme === 'primi') formaRadnik(null, '', '', trazi(id)); else if (id) zatvori(); else formaTrazi(null, ime);
  });
  const f = dlg.querySelector('form');
  f.oninput = () => { greska(''); drugoUpisi(f); };
  dlg.scrollTop = 0; if (!id) f.ime.focus();
}
/* iz: neko iz kartice „Traže posao“ koga primaš; podaci se prepišu, a poslije čuvanja više nije u tom spisku */
function formaRadnik(id, dodan, tip, iz) {
  const m = mj(), r = id ? radnik(id) : iz ? { ...iz, satnica: null } : { ime: '', satnica: null }, u = id && id in m.spisak, V = esc(S.valuta);
  const s = u ? m.spisak[id] : r.satnica, fi = u ? (m.fiksno || {})[id] : r.fiksno, bf = u ? (m.banka || {})[id] : r.bankaF, fik = fi != null || tip === 'f';
  otvori(`<form novalidate><h2>${id ? 'Izmijeni radnika' : 'Novi radnik'}</h2>${dodan ? `<p class="m" role="status">Dodano: ${esc(dodan)}. Možeš odmah upisati sljedećeg.</p>` : ''}
    <label>Ime i prezime<input name="ime" maxlength="80" value="${esc(r.ime)}" autocomplete="off" autocapitalize="words"></label>${r.preporuka ? `<p class="m">Preporuka: ${esc(r.preporuka)}</p>` : ''}
    <label>Telefon<input name="tel" type="tel" maxlength="40" value="${esc(r.tel || '')}" autocomplete="off" placeholder="npr. 065 123 456"></label>
    ${izborIliUpis('rm', 'Radno mjesto', r.mjesto, 'mjesta', 'npr. zidar')}
    <label>Mašina ili auto<select name="vz">${opcijeMasina(r.vozilo, 'Bez mašine')}</select></label>
    ${izborIliUpis('od', 'Odakle je', r.odakle, 'gradovi', 'npr. Doboj')}
    <fieldset class="tip"><legend>Gdje spava</legend><label><input type="radio" name="sp" value=""${r.spava ? '' : ' checked'}>Ide kući</label><label><input type="radio" name="sp" value="1"${r.spava ? ' checked' : ''}>Na gradilištu</label></fieldset>
    <fieldset class="tip"><legend>Kako je plaćen</legend><label><input type="radio" name="tip" value="s"${fik ? '' : ' checked'}>Po satu</label><label><input type="radio" name="tip" value="f"${fik ? ' checked' : ''}>Fiksna plata</label></fieldset>
    <label data-t="s">Satnica (${V})<input name="sat" inputmode="decimal" value="${s == null ? '' : fsat(s)}" autocomplete="off" placeholder="npr. 12,5"></label>
    <label data-t="f">Mjesečna plata (${V})<input name="plata" inputmode="decimal" value="${fi == null ? '' : fmt(fi)}" autocomplete="off" placeholder="npr. 2500"></label>
    <label data-t="f">Od toga na banku (${V})<input name="nab" inputmode="decimal" value="${fi == null || bf == null ? '' : fmt(bf)}" autocomplete="off" placeholder="npr. 1000"></label>
    <p data-t="f" class="num" id="kes" role="status"></p>
    ${id ? `<p class="m">Satnica ili plata važi za ${u ? `cijeli ${MJ[cur.m].toLowerCase()} ${cur.y}.` : 'mjesece u koje ga tek dodaš'}, a ostalo od danas. Raniji mjeseci ostaju kako jesu.${S.gradilista.length ? ' Ako je mjesto bilo pogrešno upisano, poslije u „Odakle su i ko spava“ dodirni „Novo važi za cijeli mjesec“.' : ''}</p>` : ''}<p class="bad" role="alert"></p>
    <button class="pri">${id ? 'Sačuvaj' : 'Dodaj'}</button><div class="row">${id ? `<button type="button" data-a="brisi" data-id="${id}">Obriši iz baze</button>` : ''}<button type="button" data-a="zatvori">${dodan ? 'Gotovo' : 'Zatvori'}</button></div></form>`, f => {
    const ime = f.ime.value.trim().replace(/\s+/g, ' '), fx = f.tip.value === 'f', t = f.sat.value.trim(), sat = !fx && t ? broj(t) : null;
    const plata = fx ? broj(f.plata.value) : null, nab = fx ? f.nab.value.trim() ? broj(f.nab.value) : 0 : null;
    const tel = f.tel.value.trim();
    if (!ime) { f.ime.focus(); return greska('Upiši ime radnika.'); }
    if (tel && !TEL.test(tel)) { f.tel.focus(); return greska('Broj telefona nije ispravan. Upiši ga ovako: 065 123 456.'); }
    if (!fx && t && (sat == null || (sat !== s && r2(sat * 10) % 1))) { f.sat.focus(); return greska('Satnica mora biti broj s jednom decimalom, na primjer 12,5.'); }
    if (fx && !plata) { f.plata.focus(); return greska('Upiši mjesečnu platu, na primjer 2500.'); }
    if (fx && nab == null) { f.nab.focus(); return greska('Upiši iznos za banku kao broj, na primjer 1000.'); }
    if (fx && nab > plata) { f.nab.focus(); return greska('Na banku ne može ići više od plate.'); }
    const isti = S.radnici.find(x => x.id !== id && x.ime.toLowerCase() === ime.toLowerCase());
    if (isti && (id || !isti.arhiva)) { f.ime.focus(); return greska('Radnik s tim imenom već postoji u bazi.'); }
    const ok = izmjena(() => {
      let x = id ? radnik(id) : isti;
      if (!x) S.radnici.push(x = { id: noviId() });
      if (iz) { S.traze = S.traze.filter(t => t.id !== iz.id); if (iz.preporuka) x.preporuka = iz.preporuka; else delete x.preporuka; }
      x.ime = ime; delete x.arhiva; if (tel) x.tel = tel; else delete x.tel;
      odDanas(x, () => { if (f.sp.value) x.spava = true; else delete x.spava; });
      dodijeli(x.id, { o: izabrano(f, 'od', 'gradovi'), v: f.vz.value, t: izabrano(f, 'rm', 'mjesta') });
      const kasnije = Object.keys(S.mjeseci).some(k => k > mk() && x.id in S.mjeseci[k].spisak);
      if (!u || !kasnije) { x.satnica = sat; if (fx) { x.fiksno = plata; x.bankaF = nab; } else { delete x.fiksno; delete x.bankaF; } }
      if (id && !u) return;
      const M = mjW(), nov = !(x.id in M.spisak); M.spisak[x.id] = sat;
      if (fx) { (M.fiksno = M.fiksno || {})[x.id] = plata; (M.banka = M.banka || {})[x.id] = nab; }
      else if (M.fiksno && x.id in M.fiksno) { delete M.fiksno[x.id]; if (M.banka) delete M.banka[x.id]; }
      else if (nov) nosiBanku(x.id);
    });
    if (iz) { zatvori(); traze = false; render(); scrollTo(0, 0); if (ok) toast(`${ime} je sada u spisku radnika.`); } else if (id) zatvori(); else formaRadnik(null, ime, f.tip.value);
  });
  const f = dlg.querySelector('form'), osvjezi = () => {
    f.querySelectorAll('[data-t]').forEach(e => { e.hidden = e.dataset.t !== f.tip.value; });
    drugoUpisi(f);
    const p = broj(f.plata.value), n = f.nab.value.trim() ? broj(f.nab.value) : 0;
    $('#kes').innerHTML = p && n != null && n <= p ? `U kešu: <b>${money(p - n)} ${V}</b>` : '';
  };
  f.oninput = () => { greska(''); osvjezi(); }; osvjezi();
  dlg.scrollTop = 0; if (!id && !iz) f.ime.focus();
  if (iz) mirno(dlg); // dvostruki dodir na „Primi na posao“
}
/* novo: otvoreno iz spiska za poručivanje. Stari datum ostaje dok se ne izabere da je zadužio novu, pa se mogu upisati samo veličine; poslije upisa se vraća u spisak. */
let htzPrije = null;
function formaHtz(id, novo) {
  const r = radnik(id), h = r.htz || { odijelo: '', cipele: '', datum: '' }, dan = danasIso();
  otvori(`<form novalidate class="htzf"${novo ? ' data-novo' : ''}><div><h2>HTZ OPREMA</h2><p>${esc(r.ime)}</p>${novo ? `<p class="m num">Zadnji put zadužio ${dmy(h.datum)}</p>` : ''}</div>
    <label>Veličina radnog odijela<input name="odijelo" maxlength="20" value="${esc(h.odijelo)}" autocomplete="off" autocapitalize="characters" placeholder="npr. 52 ili XL"></label>
    <label>Broj cipela<input name="cipele" maxlength="20" inputmode="decimal" value="${esc(h.cipele)}" autocomplete="off" placeholder="npr. 43"></label>
    <fieldset class="tip"><legend>Da li je zadužio ${novo ? 'novu ' : ''}opremu?</legend><label><input type="radio" name="z" value="1"${h.zaduzio && !novo ? ' checked' : ''}>Zadužio${novo ? ' novu' : ''}</label><label><input type="radio" name="z" value=""${h.zaduzio && !novo ? '' : ' checked'}>${novo ? 'Još nije' : 'Nije zadužio'}</label></fieldset>
    <label data-z>Datum zaduženja<input name="datum" type="date" max="${dan}" value="${novo || !h.zaduzio ? dan : h.datum}"></label><p class="m num" data-z id="rokhtz" role="status"></p><p class="bad" role="alert"></p>
    <div class="row"><button type="button" data-a="${novo ? 'porucihtz' : 'zatvori'}">${novo ? 'Nazad' : 'Zatvori'}</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const zaduzio = !!f.z.value, datum = zaduzio ? f.datum.value : '', [odijelo, cipele] = [f.odijelo, f.cipele].map(e => e.value.trim().replace(/\s+/g, ' '));
    if (zaduzio && !praviDan(datum)) { f.datum.focus(); return greska('Izaberi datum zaduženja.'); }
    if (datum > danasIso()) { f.datum.focus(); return greska('Datum zaduženja ne može biti poslije današnjeg dana.'); }
    const upisi = () => { const x = radnik(id); if (novo && !zaduzio) x.htz = { ...x.htz, odijelo, cipele }; else if (zaduzio || odijelo || cipele) x.htz = { odijelo, cipele, zaduzio, datum }; else delete x.htz; };
    if (novo) { htzPrije = { id, htz: JSON.stringify(radnik(id).htz) }; izmjena(upisi); formaPoruciHtz(r.ime); mirno(dlg); } else { zatvori(); saVracanjem(`${r.ime}: HTZ oprema je sačuvana.`, upisi); }
  });
  const f = dlg.querySelector('form'), osvjezi = () => {
    f.querySelectorAll('[data-z]').forEach(e => { e.hidden = !f.z.value; });
    const d = f.datum.value, rok = praviDan(d) && d <= danasIso() && poGodini(d), n = rok && doDana(rok), p = rok && new Date(rok); if (p) p.setUTCDate(p.getUTCDate() - HTZ_DANA);
    $('#rokhtz').textContent = !rok ? '' : n > HTZ_DANA ? `Podsjetnik da poručiš novu stiže 10 dana prije nego što prođe godina: ${dmy(p.toISOString().slice(0, 10))}` : `Godina ${n < 0 ? 'je istekla' : 'ističe'} ${dmy(rok)} Poruči novu opremu, a kad je zaduži, upiši novi datum.`;
  };
  f.oninput = () => { greska(''); osvjezi(); }; osvjezi(); mirno(dlg);
  for (const e of [f.odijelo, f.cipele]) e.onkeydown = q => { if (q.key === 'Enter') { q.preventDefault(); e.blur(); } }; // tastatura se zatvori, a pitanje ispod se tek treba vidjeti
}
function formaPoruciHtz(upisan) {
  const l = zaHtz();
  otvori(`<div class="f"><div><h2>Poruči novu HTZ opremu</h2>${upisan ? `<div class="duo"><p role="status">Upisano: ${esc(upisan)}.</p><button class="ed" data-a="vratihtz">Vrati</button></div>` : ''}<p class="m">${l.length ? 'Dodirni ime da upišeš veličine ili da je radnik zadužio novu.' : 'Trenutno nikome ne treba nova.'}</p></div>
    ${l.length ? `<div>${l.map(r => { const { rok, dana } = htz(r); return `<div class="li"><button class="who num" data-a="htz" data-id="${r.id}" data-novo="1"><span class="g">${esc(r.ime)}<small>${esc(velicine(r.htz))}<br>godina ${dana < 0 ? 'je istekla' : 'ističe'} ${dmy(rok)}</small></span></button></div>`; }).join('')}</div>` : ''}<button class="${l.length ? 'dno' : 'pri'}" data-a="zatvori">Zatvori</button></div>`);
}
/* Sati za jednog radnika, ili za sve na poslu kad id nije zadan. Jedan dodir na broj upisuje i zatvara. */
/* bio = radnik kome su sati upravo upisani: kad se upisuje redom, poslije jednog se nudi sljedeći bez sati */
function formaSati(id, bio) {
  const d = mj().dani[cur.d], svi = !id, ids = Object.keys(d), bez = ids.filter(x => d[x] == null).length, h = svi ? null : d[id], biraj = svi && bez && bez < ids.length, prazan = svi || h == null;
  otvori(`<form novalidate><div><h2>${svi ? 'Sati za sve' : esc(radnik(id).ime)}</h2><p class="m num">${danNaziv(cur.d)}${svi ? `, na poslu ${radnika(ids.length)}` : ''}</p></div>${bio ? `<button type="button" class="bio num" data-a="unos" data-id="${bio}"><span>Upisano ✓ ${esc(radnik(bio).ime)}: <b>${fmt(d[bio])}&nbsp;h</b></span><u>Ispravi</u></button>` : ''}
    ${biraj ? `<fieldset class="tip jedan"><legend>Kome upisati?</legend><label><input type="radio" name="kome" value="bez" checked>Samo onima bez sati (${bez})</label><label><input type="radio" name="kome" value="svi">Svima (${ids.length})</label></fieldset>` : ''}
    <div class="hrs num" role="group" aria-label="Broj sati">${SATI.map(x => `<button type="button" data-h="${x}" class="${h === x ? 'on' : x === 10 && prazan ? 'cesto' : ''}"${x === (prazan ? 10 : h) ? ' autofocus' : ''} aria-pressed="${h === x}">${x}</button>`).join('')}</div>
    <label>Drugi broj sati<span class="uz"><input name="h" inputmode="decimal" autocomplete="off" value="${h == null || SATI.includes(h) ? '' : fmt(h)}" placeholder="npr. 9,5"><button>Upiši</button></span></label><p class="bad" role="alert"></p>
    ${svi ? '<button type="button" data-h="kisa">Kišni dan, svima 1 sat</button>' : `<button type="button" data-a="mjesto" data-id="${id}">${kodDana(id) ? `<span>Radi: ${mjestoZnak(kodDana(id))}</span>` : 'Radno mjesto'}</button>`}<button type="button" data-a="zatvori">Zatvori</button></form>`, f => {
    const v = broj(f.h.value); if (v == null || v <= 0 || v > 24) { f.h.focus(); return greska('Upiši broj sati do 24, na primjer 9,5.'); }
    upisi(v);
  });
  const f = dlg.querySelector('form'), prvo = f.querySelector('[autofocus]'); if (prvo) prvo.focus(); // i kad se u istom prozoru pređe na sljedećeg radnika
  const upisi = v => {
    const kome = svi ? ids.filter(x => !biraj || f.kome.value === 'svi' || d[x] == null) : [id]; zatvori();
    if (svi) saVracanjem(`Upisano ${fmt(v)} h: ${radnika(kome.length)}.`, () => { for (const x of kome) d[x] = v; const k = mj().kisa; if (k && kome.length === ids.length && v !== 1) delete k[cur.d]; });
    else { const novo = d[id] == null; izmjena(() => { d[id] = v; }); if (novo) { const l = spisak().filter(r => r.id in d), i = l.findIndex(r => r.id === id), s = [...l.slice(i + 1), ...l.slice(0, i)].find(r => d[r.id] == null && r.fiksno == null); if (s) formaSati(s.id, id); } }
    zvuk('da');
  };
  f.addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; if (b.dataset.h === 'kisa') { zatvori(); kisniDan(); } else upisi(+b.dataset.h); });
}
function kisniDan() {
  const m = mj(), d = m.dani[cur.d] || {}, n = Object.keys(d).length;
  if (!n) return toast('Prvo označi ko je došao, pa dodirni Kišni dan.');
  saVracanjem(`Kišni dan: upisan po 1 sat, ${radnika(n)}.`, () => { (m.kisa = m.kisa || {})[cur.d] = true; for (const x in d) d[x] = 1; }); zvuk('da');
}
/* Gdje je radnik radio tog dana */
function formaMjesto(id) {
  const x = raz(kodDana(id)), l = vozila(); if (x.v && !l.some(v => v.id === x.v)) l.unshift(vozilo(x.v));
  const red = (k, t) => `<button type="button" class="who" role="radio" aria-checked="${x.v === k}" data-m="${k}"><span class="box"></span><span class="g">${znakV(t)}</span></button>`;
  otvori(`<form novalidate><div><h2>${esc(radnik(id).ime)}</h2><p class="m">Gdje radi, ${danNaziv(cur.d)}</p></div>
    <button type="button" class="who" role="checkbox" aria-checked="${isT()}" id="stalno"><span class="box"></span><span class="g">Zapamti i za naredne dane</span></button>
    <label>Radno mjesto<select name="t">${opcijeMjesta(x.t, 'Nije upisano')}</select></label>
    <div><h3>Mašina</h3><div class="izb" role="radiogroup" aria-label="Mašina">${l.map(v => red(v.id, v.naziv)).join('')}${red('', 'Bez mašine')}</div></div>
    <button type="button" data-a="zatvori">Zatvori</button></form>`, () => zatvori());
  const f = dlg.querySelector('form'), st = $('#stalno');
  const upisi = p => {
    Object.assign(x, p); const trajno = st.getAttribute('aria-checked') === 'true';
    izmjena(() => { upisiMjesto(mjW(), cur.d, id, spoji(x.v, x.t)); if (trajno) { dodijeli(id, p); upisiMjesto(mjW(), cur.d, id, spoji(x.v, x.t)); } }); zvuk('da');
  };
  st.onclick = () => st.setAttribute('aria-checked', st.getAttribute('aria-checked') !== 'true');
  f.t.onchange = () => upisi({ t: f.t.value });
  f.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { zatvori(); upisi({ v: b.dataset.m }); } });
}
let poslijeKor = null; // na šta se vraća poslije ispravke iz provjere sati
/* Ispravka zbira za mjesec: sati po danima ostaju, a pamti se razlika */
function formaKorekcija(id) {
  const z = zbir(id), fik = id in (mj().fiksno || {});
  otvori(`<form novalidate><div><h2>${esc(radnik(id).ime)}</h2><p class="num">Upisano po danima: <b>${fmt(z.dnevno)} h</b>, ${MJ[cur.m].toLowerCase()} ${cur.y}.</p></div>
    <div class="kor"><label for="k-uk">Ispravan ukupan broj sati</label><div><button type="button" data-k="-1" aria-label="Jedan sat manje">−</button><input id="k-uk" name="uk" inputmode="decimal" autocomplete="off" value="${fmt(z.sati)}"><button type="button" data-k="1" aria-label="Jedan sat više">+</button></div></div>
    <p class="num" id="raz" role="status"></p><p class="m">${fik ? 'Radnik je na fiksnoj plati, pa korekcija ne mijenja platu.' : 'Zarada se računa po ovom broju.'} Sati po danima ostaju kako su upisani.</p><p class="bad" role="alert"></p>
    ${z.kor ? '<button type="button" id="bezkor">Ukloni korekciju</button>' : ''}<div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const v = broj(f.uk.value); if (v == null || v > 744) { f.uk.focus(); return greska('Upiši ukupan broj sati, na primjer 215 ili 215,5.'); }
    upisi(r2(v - z.dnevno));
  });
  const f = dlg.querySelector('form'), upisi = n => { zatvori(); izmjena(() => { const m = mjW(); m.korekcija = m.korekcija || {}; if (n) m.korekcija[id] = n; else delete m.korekcija[id]; }); if (poslijeKor) poslijeKor(); poslijeKor = null; };
  const osvjezi = () => { const v = broj(f.uk.value), n = v == null ? 0 : r2(v - z.dnevno); $('#raz').innerHTML = n ? `Korekcija: <b>${predznak(n)} h</b>` : 'Bez korekcije.'; };
  f.oninput = () => { greska(''); osvjezi(); }; osvjezi();
  f.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; f.uk.value = fmt(Math.min(744, Math.max(0, (broj(f.uk.value) || 0) + +b.dataset.k))); greska(''); osvjezi(); };
  if (z.kor) $('#bezkor').onclick = () => upisi(0);
}
function formaBanka(id) {
  const r = obracun().find(x => x.id === id), V = esc(S.valuta);
  const pk = Object.keys(S.mjeseci).filter(k => k < mk() && (S.mjeseci[k].banka || {})[id] != null).sort().pop(), pr = pk && S.mjeseci[pk].banka[id];
  otvori(`<form novalidate><div><h2>${esc(r.ime)}</h2><p class="num">Zarađeno za ${MJ[cur.m].toLowerCase()}: ${money(r.zar)} ${V}</p></div>
    <label>Liježe na banku (${V})<input name="b" inputmode="decimal" autocomplete="off" value="${r.banka == null ? '' : fmt(r.banka)}" placeholder="npr. 1000"></label>
    ${pk ? `<button type="button" id="isto">Kao ${MJ[pk.slice(5) - 1].toLowerCase()}: ${money(pr)} ${V}</button>` : ''}
    <p class="m">Isti iznos se prenosi i u sljedeće mjesece, dok ga ne promijeniš. Ako ništa ne ide na banku, upiši 0.</p><p class="bad" role="alert"></p>
    <div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const t = f.b.value.trim(), v = broj(t);
    if (t && v == null) { f.b.focus(); return greska('Upiši iznos kao broj, na primjer 1000 ili 950,50.'); }
    izmjena(() => upisiBanku(id, t ? v : undefined)); zatvori();
  });
  const i = dlg.querySelector('input'); i.select();
  if (pk) $('#isto').onclick = () => { i.value = fmt(pr); i.focus(); };
}
/* Bonus i provjera sati se nude zadnja dva dana u mjesecu i do petog u sljedećem */
const krajMj = (k = mk()) => k === mk(T.y, T.m) ? T.d >= dana(T.y, T.m) - 1 : k === prosliMj(T) && T.d <= 5;
/* Bonus u novcu za ovaj mjesec; ne ulazi u zaradu po satima, nego se dodaje na isplatu */
function formaBonus(id) {
  const b = (mj().bonus || {})[id], V = esc(S.valuta), upisi = v => { zatvori(); izmjena(() => { const m = mjW(); m.bonus = m.bonus || {}; if (v) m.bonus[id] = v; else delete m.bonus[id]; }); };
  otvori(`<form novalidate><div><h2>Bonus: ${esc(radnik(id).ime)}</h2><p class="num">${MJ[cur.m]} ${cur.y}.</p></div><label>Iznos (${V})<input name="b" inputmode="decimal" autocomplete="off" value="${b ? fmt(b) : ''}" placeholder="npr. 200"></label>
    <p class="m">Dodaje se na isplatu samo za ovaj mjesec.</p><p class="bad" role="alert"></p>${b ? '<button type="button" id="bezbonusa">Ukloni bonus</button>' : ''}<div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const v = broj(f.b.value); if (!v || v < 0) { f.b.focus(); return greska('Upiši iznos kao broj, na primjer 200.'); }
    upisi(v);
  });
  dlg.querySelector('input').select(); if (b) $('#bezbonusa').onclick = () => upisi(0);
}
/* Opis se čuva sam dok se piše, da se dug tekst ne izgubi */
function formaZadatak(id) {
  const z = S.zadaci.find(x => x.id === id);
  otvori(`<form novalidate><h2>Izmijeni zadatak</h2><label>Zadatak<textarea name="t" rows="4" maxlength="300" autocapitalize="sentences">${esc(z.tekst)}</textarea></label><p class="bad" role="alert"></p>
    <button class="pri">Sačuvaj</button><div class="row"><button type="button" data-a="brisizadatak" data-id="${id}">Obriši</button><button type="button" data-a="zatvori">Zatvori</button></div></form>`, f => {
    const t = f.t.value.trim().replace(/\s+/g, ' '); if (!t) { f.t.focus(); return greska('Upiši zadatak.'); }
    izmjena(() => { S.zadaci.find(x => x.id === id).tekst = t; }); zatvori();
  });
}
/* Dnevnik za prošle dane se mijenja samo uz otisak prsta ili šifru */
const prosaoDan = d => iso(cur.y, cur.m, d) < danasIso();
const dnevnikZa = d => potpisan(mk(), d) ? formaPotpisan(danK(mk(), d)) : prosaoDan(d) ? potvrdi({ opis: `Izmjena dnevnika za ${d}. ${MJ[cur.m].toLowerCase()}`, naslov: 'Izmjena dnevnika', tekst: 'Mijenjaš dnevnik za prethodni dan.', dugme: 'Otvori', iliSifra: true, gotovo: () => formaDnevnik(d, true) }) : formaDnevnik(d);
function formaDnevnik(dan, smije, mirno) {
  const k = mk();
  otvori(`<form novalidate class="dne"><h2>Dnevnik radova</h2><label>Dan${izborDana(dan)}</label><p class="num" id="lj"></p><label>Šta se radilo<textarea name="t" rows="8" maxlength="4000" autocapitalize="sentences"></textarea></label><p class="m">Tekst se čuva sam dok pišeš.</p><div id="dnz"></div><div class="row"><button type="button" data-a="dnpdfdan">PDF za ovaj dan</button><button type="button" data-a="dnlistdan">List za štampu</button></div><button class="pri">Gotovo</button></form>`, () => { cuvaj(); if (iso(cur.y, cur.m, dan) === danasIso() && (mj(k).dnevnik || {})[dan]) { const m = mjW(k); (m.dnevnikGotov = m.dnevnikGotov || {})[dan] = true; save(); } zatvori(); if (cekaNeradni(k, dan)) otvori(`<div class="f nerp"><h2>${danNaziv(dan)}</h2>${pitanjeNeradni(k, dan)}</div>`); });
  const f = dlg.querySelector('form'); let z;
  const cuvaj = () => {
    clearTimeout(z); const v = f.t.value.trim(), d = mj(k).dnevnik || {}; if (potpisan(k, dan) || v === (d[dan] || '')) return;
    const m = mjW(k), staro = (m.dnevnik || {})[dan]; m.dnevnik = m.dnevnik || {}; if (v) m.dnevnik[dan] = v; else delete m.dnevnik[dan]; save(); neradniPoTekstu(k, dan, staro, v); naPoslu(); osvjeziStavke();
  };
  const naPoslu = () => { $('#lj').textContent = `Na poslu: ${naDanu(dan, k)}${neradni(dan, k) ? '. Svima je 0 sati, a dežurne označi u Šihterici.' : ''}`; };
  const ucitajDan = () => { f.t.value = (mj(k).dnevnik || {})[dan] || ''; $('#dnz').innerHTML = dnp(k, dan); naPoslu(); };
  f.t.oninput = () => { clearTimeout(z); z = setTimeout(cuvaj, 400); };
  f.dan.onchange = () => { cuvaj(); if (potpisan(k, +f.dan.value) || (!smije && prosaoDan(+f.dan.value))) { const novi = +f.dan.value; f.dan.value = dan; return dnevnikZa(novi); } dan = +f.dan.value; ucitajDan(); };
  naZatvaranje = () => { cuvaj(); render(); };
  ucitajDan(); if (!mirno) f.t.focus();
}
function formaGorivo(g, dodano, zadnji) {
  const vise = zadnji && previse().find(p => p.id === zadnji), novo = !g.id, sp = spisak(), voz = vozila().length || g.vozilo, uO = g.ostali != null, uV = !uO && (g.vozilo != null || (novo && !sp.length && voz)), ost = ostali(); if (g.ostali && !ost.some(o => o.id === g.ostali)) ost.push(ostalo(g.ostali)); if (g.radnik && !sp.some(r => r.id === g.radnik)) sp.push(radnik(g.radnik));
  otvori(`<form novalidate class="gor"><h2>${novo ? 'Upiši gorivo' : 'Izmijeni gorivo'}</h2>${dodano ? `<p class="m" role="status">Upisano: ${esc(dodano)}. Možeš odmah upisati i sljedeće.</p>` : ''}${vise ? `<div class="note num"><p><b>${esc(vise.ime)}</b>: ukupno ${fmt(vise.litara)}&nbsp;l, a predviđeno je oko&nbsp;${vise.kraj}&nbsp;l za ${MJ[cur.m].toLowerCase()}.</p>${N && N.viber ? `<button type="button" class="vb" data-a="pitanje" data-id="${vise.id}">${VB}Pitaj na Viberu</button>` : ''}</div>` : ''}<label>Dan${izborDana(g.dan)}</label>
    <fieldset class="tip"><legend>Gorivo je za</legend><label><input type="radio" name="za" value="r"${uV || uO ? '' : ' checked'}>Radnika</label><label><input type="radio" name="za" value="v"${uV ? ' checked' : ''}>Vozilo</label><label><input type="radio" name="za" value="o"${uO ? ' checked' : ''}>Ostale</label></fieldset>
    <div data-t="o"><label>Ostali<select name="o"><option value="">Izaberi ko sipa</option>${ost.map(o => opcija(g.ostali, o.id, o.ime)).join('')}<option value="+">Novo ime…</option></select></label><label data-novo hidden>Novo ime<input name="on" maxlength="60" autocomplete="off" autocapitalize="words"></label></div>
    ${voz ? `<label data-t="v">Vozilo ili mašina<select name="v"><option value="">Izaberi vozilo</option>${grupeVozila(g.vozilo, ['auto', 'masina'])}</select></label>` : '<div class="note" data-t="v"><p>Još nema upisanih vozila ni mašina. Upiši ih u kartici Vozila, pa ih ovdje biraš.</p><button type="button" data-a="uvozila">Otvori karticu Vozila</button></div>'}
    ${sp.length ? `<label data-t="r">Radnik<select name="r"><option value="">Izaberi radnika</option>${sp.map(r => `<option value="${esc(r.id)}"${r.id === g.radnik ? ' selected' : ''}>${esc(r.ime)}</option>`).join('')}</select></label>` : `<div class="note" data-t="r"><p>Za ${MJ[cur.m].toLowerCase()} još nema spiska radnika. Otvori ga i dodaj radnike, pa ih ovdje biraš.</p><button type="button" data-a="uradnike">Otvori spisak radnika</button></div>`}
    <label>Litara<input name="l" inputmode="decimal" autocomplete="off" value="${novo ? '' : fmt(g.litara)}" placeholder="npr. 45,5"></label><p class="bad" role="alert"></p>
    <button class="pri">${novo ? 'Upiši' : 'Sačuvaj'}</button><div class="row">${novo ? '' : `<button type="button" data-a="brisigorivo" data-id="${g.id}">Obriši upis</button>`}<button type="button" data-a="zatvori">${dodano ? 'Gotovo' : 'Zatvori'}</button></div></form>`, f => {
    const litara = broj(f.l.value), v = f.za.value === 'v', os = f.za.value === 'o', ko = os ? f.o : v ? f.v : f.r;
    if (!ko) return greska(v ? 'Prvo upiši vozilo u kartici Vozila.' : 'Prvo otvori spisak radnika i dodaj radnike.');
    if (!ko.value) { ko.focus(); return greska(os ? 'Izaberi ko sipa.' : v ? 'Izaberi vozilo.' : 'Izaberi radnika.'); }
    const novi = os && ko.value === '+' ? cistoIme(f.on.value) : ''; if (os && ko.value === '+' && !novi) { f.on.focus(); return greska('Upiši ime.'); }
    if (!litara) { f.l.focus(); return greska('Upiši litre kao broj, na primjer 45,5.'); }
    const { vozilo: _, ostali: __, ...drugo } = g, x = { ...drugo, id: g.id || noviId(), dan: +f.dan.value, radnik: v || os ? '' : ko.value, ...(v ? { vozilo: ko.value } : os ? { ostali: ko.value } : {}), litara };
    izmjena(() => { if (novi) x.ostali = dodajOstalo(novi); const m = mjW(); if (g.s && koJe(g) !== koJe(x)) zaboravi(koJe(g)); m.gorivo = (m.gorivo || []).filter(y => y.id !== x.id).concat(x); });
    if (novo) formaGorivo({ dan: x.dan, ...(v ? { vozilo: '' } : os ? { ostali: '' } : {}) }, `${imeKo(koJe(x))}, ${fmt(litara)} l`, x.radnik); else zatvori();
  });
  const f = dlg.querySelector('form'), osvjezi = () => { for (const e of f.querySelectorAll('[data-t]')) e.hidden = e.dataset.t !== f.za.value; f.querySelector('[data-novo]').hidden = f.o.value !== '+'; };
  f.oninput = () => { greska(''); osvjezi(); }; osvjezi();
}
/* ---- Ostali koji sipaju: ljudi i firme koji nisu na spisku radnika. Spisak ide i na telefon čovjeka koji sipa. ---- */
const cistoIme = t => { const x = t.trim().replace(/\s+/g, ' '); return /[\p{L}\p{N}]/u.test(x) ? x : ''; }, istoIme = (a, b) => rijeci(a).join(' ') === rijeci(b).join(' ');
/* Isto ime se ne upisuje dvaput, a obrisano se vraća, da mu stari upisi ostanu na istom mjestu */
function dodajOstalo(ime) {
  let o = ostali().find(x => istoIme(x.ime, ime)) || S.ostali.find(x => istoIme(x.ime, ime)); if (o) delete o.arhiva; else S.ostali.push(o = { id: noviId(), ime }); return o.id;
}
function formaOstali(poruka) {
  otvori(`<form novalidate><div><h2>Ostali koji sipaju</h2><p class="m">Ljudi i firme koji nisu na spisku radnika.${povezano() ? ' Spisak sam stiže i na drugi telefon.' : ''}</p></div>${poruka ? `<p class="m" role="status">${esc(poruka)}</p>` : ''}
    ${ostali().length ? `<div>${ostali().map(o => `<div class="li duo"><div class="who"><span class="g">${esc(o.ime)}</span></div><button type="button" class="ed" data-a="urediostalo" data-id="${o.id}" aria-label="Izmijeni: ${esc(o.ime)}">Izmijeni</button></div>`).join('')}</div>` : ''}
    <label>Novo ime<input name="i" maxlength="60" autocomplete="off" autocapitalize="words" placeholder="npr. ime ili firma"></label><p class="bad" role="alert"></p><button class="pri">Dodaj</button><button type="button" data-a="zatvori">Zatvori</button></form>`, f => {
    const ime = cistoIme(f.i.value); if (!ime) { f.i.focus(); return greska('Upiši ime.'); }
    if (ostali().some(o => istoIme(o.ime, ime))) { f.i.focus(); return greska('To ime je već na spisku.'); }
    izmjena(() => { dodajOstalo(ime); }); formaOstali(`Dodano: ${ime}.`);
  });
}
function formaOstalo(id) {
  const o = ostalo(id);
  otvori(`<form novalidate><h2>Izmijeni ime</h2><label>Ime<input name="i" maxlength="60" autocomplete="off" autocapitalize="words" value="${esc(o.ime)}"></label><p class="bad" role="alert"></p><button class="pri">Sačuvaj</button><button type="button" data-a="brisiostalo" data-id="${id}">Obriši sa spiska</button><button type="button" data-a="ostali">Nazad</button></form>`, f => {
    const ime = cistoIme(f.i.value); if (!ime) { f.i.focus(); return greska('Upiši ime.'); }
    if (ostali().some(x => x.id !== id && istoIme(x.ime, ime))) { f.i.focus(); return greska('To ime je već na spisku.'); }
    izmjena(() => { ostalo(id).ime = ime; }); formaOstali();
  });
}
const grupeVozila = (v, red) => {
  const op = (t, l) => l.length ? `<optgroup label="${t}">${l.map(x => `<option value="${esc(x.id)}"${x.id === v ? ' selected' : ''}>${esc(x.naziv)}</option>`).join('')}</optgroup>` : '', IME = { masina: 'Radne mašine', auto: 'Auta' };
  return (v && !vozila().some(x => x.id === v) ? op('Obrisano', [vozilo(v)]) : '') + red.map(x => op(IME[x], vozila(x))).join('');
};
function formaVozilo(id) {
  const v = id ? vozilo(id) : { naziv: '', vrsta: 'masina', reg: true };
  otvori(`<form novalidate><h2>${id ? 'Izmijeni vozilo' : 'Nova mašina ili auto'}</h2><label>Naziv<input name="naziv" maxlength="60" autocomplete="off" value="${esc(v.naziv)}" placeholder="npr. Bager CAT 320"></label><p class="m prep" aria-live="polite"></p>
    <fieldset class="tip"><legend>Vrsta</legend><label><input type="radio" name="vrsta" value="masina"${v.vrsta === 'auto' ? '' : ' checked'}>Radna mašina</label><label><input type="radio" name="vrsta" value="auto"${v.vrsta === 'auto' ? ' checked' : ''}>Auto</label></fieldset>
    <fieldset class="tip" data-v="auto"><legend>Da li se registruje?</legend><label><input type="radio" name="reg" value="da"${v.reg === false ? '' : ' checked'}>Da</label><label><input type="radio" name="reg" value="ne"${v.reg === false ? ' checked' : ''}>Ne</label></fieldset>
    <label data-v="reg">Registarske tablice<input name="tablica" maxlength="20" autocomplete="off" autocapitalize="characters" value="${esc(v.tablica || '')}"></label>
    <label data-v="reg">Registracija ističe<input name="istek" type="date" value="${esc(v.istek || '')}"></label><p class="bad" role="alert"></p>
    <button class="pri">${id ? 'Sačuvaj' : 'Dodaj'}</button><div class="row">${id ? `<button type="button" data-a="brisivozilo" data-id="${id}">Obriši</button>` : ''}<button type="button" data-a="zatvori">Zatvori</button></div></form>`, f => {
    const naziv = f.naziv.value.trim().replace(/\s+/g, ' '), auto = f.vrsta.value === 'auto', reg = auto && f.reg.value === 'da';
    if (!naziv) { f.naziv.focus(); return greska('Upiši naziv.'); }
    if (S.vozila.some(x => x.id !== id && !x.arhiva && x.naziv.toLowerCase() === naziv.toLowerCase())) { f.naziv.focus(); return greska('Vozilo s tim nazivom već postoji.'); }
    if (reg && !ISO.test(f.istek.value)) { f.istek.focus(); return greska('Izaberi datum isteka registracije.'); }
    izmjena(() => { const staro = S.vozila.filter(y => y.arhiva && y.naziv.toLowerCase() === naziv.toLowerCase()).pop(), x = { ...(id ? v : staro || {}), id: id || (staro ? staro.id : noviId()), naziv, vrsta: auto ? 'auto' : 'masina', reg, tablica: reg ? f.tablica.value.trim() : '', istek: reg ? f.istek.value : '' }; delete x.arhiva; if (!v || v.istek !== x.istek) delete x.javljeno; S.vozila = S.vozila.filter(y => y.id !== x.id).concat(x); });
    zatvori();
  });
  const f = dlg.querySelector('form'), prep = f.querySelector('.prep'), osvjezi = () => { const a = f.vrsta.value === 'auto'; f.querySelectorAll('[data-v]').forEach(e => { e.hidden = !a || (e.dataset.v === 'reg' && f.reg.value !== 'da'); }); const m = markaV(f.naziv.value.trim().replace(/\s+/g, ' ')), nova = m ? m.id : ''; if (prep.dataset.m !== nova) { prep.dataset.m = nova; prep.innerHTML = m ? `Prepoznato: ${crtajZnak(m, m.naziv)}` : ''; } };
  f.oninput = () => { greska(''); osvjezi(); }; osvjezi(); if (!id) f.naziv.focus();
}
/* Ko radi na mašini: dodir odmah povezuje; radnik može biti samo na jednoj */
function formaPosada(id) {
  const l = S.radnici.filter(r => !r.arhiva).sort(poImenu), y = dlg.open ? dlg.scrollTop : 0;
  otvori(`<div class="f"><div><h2>${znakV(vozilo(id).naziv)}</h2><p class="m">${l.length ? 'Označi ko radi na ovome. Čuva se odmah.' : 'Još nema radnika. Dodaj ih u kartici Radnici.'}</p></div>
    <div>${l.map(r => { const m = r.vozilo && vozilo(r.vozilo).naziv; return `<div class="li"><button class="who" role="checkbox" aria-checked="${r.vozilo === id}" data-a="povezi" data-id="${r.id}" data-v="${id}" data-f="u${r.id}"><span class="box"></span><span class="g">${esc(r.ime)}${m && r.vozilo !== id ? `<small>sada: ${znakV(m)}</small>` : ''}</span></button></div>`; }).join('')}</div><button class="pri dno" data-a="zatvori">Gotovo</button></div>`);
  dlg.scrollTop = y;
}
/* Kome se javlja istek registracije: {ime, tel}. Početno ime je iz build.sh (REGISTRATOR), a broj se nađe u imeniku na prvi dodir. */
const registrator = () => S.registrator || { ime: self.REGISTRATOR || '', tel: '' };
const tekstReg = v => `Zdravo! Registracija ${v.istek < danasIso() ? 'je istekla' : 'ističe'} ${dmy(v.istek)} Vozilo: ${v.naziv}${v.tablica ? `, tablice ${v.tablica}` : ''}. Treba je produžiti na vrijeme. Hvala!`;
let trazimReg = null; // {id, v} dok se broj traži u imeniku
function saljiReg(id, v) {
  const t = tekstReg(vozilo(id)), b = medju(registrator().tel);
  if (v === 'whatsapp') { if (!drugaApp().whatsappTo(b, t)) { vani = 0; return toast('WhatsApp nije instaliran na ovom telefonu.'); } } else drugaApp().viberTo(b, t);
  izmjena(() => { vozilo(id).javljeno = danasIso(); }); if (dlg.open && dlg.querySelector('form[data-vozilo]')) formaProduzi(id);
}
function formaRegistrator(id, v, nadjeni, poruka) {
  const r = registrator();
  otvori(`<form class="regk" novalidate><div><h2>Kome javljam registraciju</h2>${poruka ? `<p class="m">${poruka}</p>` : ''}</div>${nadjeni && nadjeni.length ? `<label>Broj iz imenika<select name="b">${opcija('', '', 'Izaberi broj')}${nadjeni.map(x => opcija('', x.broj, `${x.ime}, ${x.broj}`)).join('')}</select></label>` : ''}
    <label>Ime i prezime<input name="ime" maxlength="60" autocomplete="off" autocapitalize="words" value="${esc(r.ime)}"></label><label>Broj telefona<input name="tel" type="tel" maxlength="30" autocomplete="off" value="${esc(r.tel)}"></label><p class="bad" role="alert"></p>
    ${N && N.contacts && !JAVNA ? `<button type="button" data-a="regimenik" data-id="${id}" data-v="${v || ''}">Nađi u imeniku</button>` : ''}<div class="row"><button type="button" data-a="produzi" data-id="${id}">Nazad</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const ime = cistoIme(f.ime.value), tel = f.tel.value.trim(); if (!ime) { f.ime.focus(); return greska('Upiši ime.'); } if (!TEL.test(tel)) { f.tel.focus(); return greska('Upiši broj telefona, na primjer 065 123 456.'); }
    izmjena(() => { S.registrator = { ime, tel }; }); if (v) saljiReg(id, v); formaProduzi(id);
  });
  const f = dlg.querySelector('form'); if (f.b) f.b.onchange = () => { const x = nadjeni.find(n => n.broj === f.b.value); if (x) { f.tel.value = x.broj; f.ime.value = x.ime; } };
}
function nadjenReg(svi) {
  const { id, v } = trazimReg; trazimReg = null; if (!S.vozila.some(x => x.id === id)) return;
  const r = registrator(), w = rijeci(r.ime), nadji = svi ? izImenika(r.ime, svi.map(k => ({ ...k, r: rijeci(k.ime) }))) : [],
    l = nadji.length || !svi || w.length < 2 ? nadji : svi.filter(k => { const q = rijeci(k.ime); return TEL.test(k.broj) && w.every(x => q.some(y => y.startsWith(x))); }).map(k => ({ ime: k.ime, broj: k.broj })), t = l.filter(x => x.tacno);
  if (v && !r.tel && t.length === 1) { izmjena(() => { S.registrator = { ime: r.ime, tel: t[0].broj }; }); return saljiReg(id, v); }
  formaRegistrator(id, v, l, !svi ? 'Pristup kontaktima nije dozvoljen, pa upiši broj ovdje.' : l.length ? 'Nađeno u imeniku. Izaberi broj.' : `${esc(r.ime || 'To ime')} nije u imeniku pod tim imenom. Upiši ime kao u imeniku, pa dodirni „Nađi u imeniku“, ili upiši broj.`);
}
function formaProduzi(id) {
  const v = vozilo(id), novi = poGodini(v.istek), g = registrator();
  otvori(`<form novalidate data-vozilo="${v.id}"><div><h2>Registracija</h2><p class="num">${znakV(v.naziv)}${v.tablica ? `, ${esc(v.tablica)}` : ''}<br>${v.istek < danasIso() ? 'Istekla' : 'Ističe'}: ${dmy(v.istek)}</p></div>${N && N.viber ? `<div class="regp"><p class="note">${esc(tekstReg(v))}</p><p class="m">Šaljem: <b>${esc(g.ime) || 'nije upisano'}</b>${g.tel ? `, <span class="num">${esc(g.tel)}</span>` : ''}${v.javljeno ? `<br>Zadnja poruka: ${dmy(v.javljeno)}` : ''}</p><button type="button" class="pri vb" data-a="javireg" data-id="${id}" data-v="viber">${VB}Pošalji na Viber</button>${N.whatsappTo ? `<button type="button" class="vb wa" data-a="javireg" data-id="${id}" data-v="whatsapp">${WA}Pošalji na WhatsApp</button>` : ''}<button type="button" data-a="regkome" data-id="${id}">Promijeni kome šaljem</button></div>` : ''}${JAVNA ? '' : `<button type="button" data-a="posta" data-id="${id}">${ikona(IK.posta)}Pošalji papire brzom poštom</button>`}<h3>Kad je produžena</h3><label>Novi datum isteka<input name="istek" type="date" value="${novi}"></label><p class="bad" role="alert"></p>
    <div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    if (!ISO.test(f.istek.value) || f.istek.value <= v.istek) { f.istek.focus(); return greska('Novi datum mora biti poslije dosadašnjeg isteka.'); }
    const d = f.istek.value; zatvori(); saVracanjem(`${v.naziv}: registracija do ${dmy(d)}`, () => { vozilo(id).istek = d; delete vozilo(id).javljeno; });
  });
}
self.otvoriVozilo = id => cimMoze(() => {
  tab = 'vozila'; render(); scrollTo(0, 0);
  const v = S.vozila.find(x => x.id === id && !x.arhiva); if (v && v.reg && v.istek) formaProduzi(id);
}, `form[data-vozilo="${CSS.escape(id)}"]`);
/* Kvar koji nije popravljen: podsjetnik da se poruka ponovo pošalje kad prođe više od 3 dana od kvara ili od zadnje poruke, pa opet svaka 3 dana. Isto pravilo ima kvarovi() u Podsjetnik.java. */
const KVAR_DANA = 3;
function stariKvar(q) {
  if (q.popravljeno) return null;
  const od = q.javljeno > q.dan ? q.javljeno : q.dan, d = -doDana(od); return d > KVAR_DANA ? { k: `kvar:${q.id}:${od}:${Math.floor((d - 1) / KVAR_DANA)}`, dana: -doDana(q.dan) } : null;
}
function formaStariKvar(q) {
  const n = -doDana(q.dan);
  otvori(`<div class="f skv" data-kvar="${q.id}"><div><h2>Još u kvaru: ${znakV(vozilo(q.vozilo).naziv)}</h2><p class="m num">od ${dmy(q.dan)}, ${rijec(n, 'dan', 'dana', 'dana')}${q.javljeno ? `<br>zadnja poruka na Viber: ${dmy(q.javljeno)}` : ''}</p></div><p class="op">${znak(q.opis)}</p>
    ${N && N.viber ? `<button class="vb" data-a="kvarviber" data-id="${q.id}">${VB}Ponovo pošalji na Viber</button>` : ''}<button data-a="kvarpopravljen" data-id="${q.id}">Popravljeno je</button><button data-a="brisikvar" data-id="${q.id}">Obriši kvar</button><button data-a="zatvori">Zatvori</button></div>`);
}
self.otvoriKvar = id => cimMoze(() => { izObavjestenja('kvarovi'); const q = S.kvarovi.find(x => x.id === id); if (q && !q.popravljeno) formaStariKvar(q); });
const kvarPoruka = q => { const v = vozilo(q.vozilo), n = -doDana(q.dan); return `${n > KVAR_DANA ? `KVAR JOŠ NIJE POPRAVLJEN, od ${dmy(q.dan)} (${rijec(n, 'dan', 'dana', 'dana')})` : `KVAR, ${dmy(q.dan)}`}\n${v.vrsta === 'auto' ? 'Vozilo' : 'Mašina'}: ${v.naziv}\nKvar: ${q.opis}`; };
function formaKvar(q) {
  const novi = !q.id;
  otvori(`<form novalidate><h2>${novi ? 'Upiši kvar' : 'Izmijeni kvar'}</h2><label>Mašina<select name="v"><option value="">Izaberi</option>${grupeVozila(q.vozilo, ['masina', 'auto'])}</select></label>
    <label>Dan kvara<input name="dan" type="date" value="${q.dan}"></label><label>Šta je u kvaru<textarea name="opis" rows="4" maxlength="1000" autocapitalize="sentences" placeholder="npr. puklo hidraulično crijevo">${esc(q.opis || '')}</textarea></label><p class="bad" role="alert"></p>
    ${N && N.viber ? `<button class="pri vb" value="v">${VB}Sačuvaj i otvori Viber</button>` : ''}<button value="s">Sačuvaj</button><div class="row">${novi ? '' : `<button type="button" data-a="brisikvar" data-id="${q.id}">Obriši kvar</button>`}<button type="button" data-a="zatvori">Zatvori</button></div></form>`, () => {});
  const f = dlg.querySelector('form');
  f.onsubmit = e => {
    e.preventDefault(); const opis = f.opis.value.trim();
    if (!f.v.value) { f.v.focus(); return greska('Izaberi mašinu.'); }
    if (!ISO.test(f.dan.value)) { f.dan.focus(); return greska('Izaberi dan kvara.'); }
    if (!opis) { f.opis.focus(); return greska('Upiši šta je u kvaru.'); }
    const x = { id: q.id || noviId(), vozilo: f.v.value, dan: f.dan.value, opis, popravljeno: q.popravljeno || '' };
    if (e.submitter && e.submitter.value === 'v') x.javljeno = iso(T.y, T.m, T.d); else if (q.javljeno) x.javljeno = q.javljeno;
    izmjena(() => { S.kvarovi = S.kvarovi.filter(y => y.id !== x.id).concat(x); }); zatvori();
    if (e.submitter && e.submitter.value === 'v') drugaApp().viber(kvarPoruka(x));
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
/* Šifra i AUTOR (red ispod potpisa) se ugrađuju pri pravljenju APK-a (sifra.js), nisu u repozitoriju */
const sifra = () => JAVNA ? S.sifra : self.SIFRA;
/* U izdanju za Play Store svako pravi svoju šifru, kad mu prvi put zatreba ili u podešavanjima */
function novaSifra(gotovo) {
  otvori(`<form novalidate><div><h2>${S.sifra ? 'Nova šifra' : 'Napravi svoju šifru'}</h2><p>Šifra otključava iznose kad otisak prsta nije dostupan i traži se prije brisanja svih troškova. Zapamti je.</p></div><label>Šifra, 4 do 8 brojeva<input name="s" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></label><label>Ponovi šifru<input name="d" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></label><p class="bad" role="alert"></p>
    <div class="row"><button type="button" data-a="zatvori">Odustani</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const v = f.s.value.trim(); if (!/^\d{4,8}$/.test(v)) { f.s.focus(); return greska('Upiši 4 do 8 brojeva.'); }
    if (v !== f.d.value.trim()) { f.d.value = ''; f.d.focus(); return greska('Šifre nisu iste.'); }
    S.sifra = v; save(); zatvori(); if (gotovo) gotovo(); else toast('Šifra je sačuvana.');
  });
  dlg.querySelector('input').focus();
}
/* S.pokusaji: {n: pogrešnih zaredom, do: vrijeme do kojeg se šifra ne prima}. Poslije 5 pogrešnih čeka se minut, pa svaki put duže. Otisak i dalje radi. */
function cekaSifru() {
  const p = S.pokusaji, t = p && p.do ? Math.min(p.do - Date.now(), 36e5) : 0; // najviše sat, i ako je neko pomjerao sat na telefonu
  return t > 0 ? `Previše pogrešnih pokušaja. Probaj ponovo za ${rijec(Math.ceil(t / 6e4), 'minut', 'minuta', 'minuta')}.` : '';
}
function pogresnaSifra() {
  const n = (S.pokusaji ? S.pokusaji.n : 0) + 1; S.pokusaji = { n, ...(n >= 5 ? { do: Date.now() + [1, 5, 15, 60][Math.min(n - 5, 3)] * 6e4 } : {}) }; save();
  return cekaSifru() || `Šifra nije tačna.${n >= 3 ? ` Još ${rijec(5 - n, 'pokušaj', 'pokušaja', 'pokušaja')}.` : ''}`;
}
function traziSifru(naslov, tekst, dugme, gotovo) {
  if (JAVNA && !S.sifra) return novaSifra(() => traziSifru(naslov, tekst, dugme, gotovo));
  otvori(`<form novalidate><div><h2>${naslov}</h2><p class="num">${tekst}</p></div><label>Šifra<input name="s" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></label><p class="bad" role="alert"></p>
    <div class="row"><button type="button" data-a="zatvori">Odustani</button><button class="pri">${dugme}</button></div></form>`, f => {
    const ceka = cekaSifru(); if (ceka) { f.s.value = ''; return greska(ceka); }
    if (!sifra() || f.s.value.trim() !== sifra()) { f.s.value = ''; f.s.focus(); return greska(pogresnaSifra()); }
    delete S.pokusaji; save(); zatvori(); gotovo();
  });
  dlg.querySelector('input').focus();
}
let poslijeOtiska = null;
self.otisak = ishod => {
  vani = 0; // prozor za otisak nije izlazak u drugu aplikaciju
  const p = poslijeOtiska; poslijeOtiska = null; if (!p) return;
  if (ishod === 'da') return p.gotovo();
  if (ishod === 'nema') return traziSifru(p.naslov, `${p.tekst} Otisak prsta na ovom telefonu nije dostupan, pa upiši šifru.`, p.dugme, p.gotovo);
  if (ishod === 'sifra' || (ishod === 'zakljucano' && p.iliSifra)) return traziSifru(p.naslov, p.tekst, p.dugme, p.gotovo);
  if (ishod === 'zakljucano') toast('Previše pokušaja. Sačekaj malo, otključaj telefon otiskom ili PIN-om i pokušaj ponovo.');
};
/* Otisak prsta, a šifra samo ako ga telefon nema. p: {opis (u prozoru za otisak), naslov, tekst, dugme, iliSifra (nudi šifru i kad otisak postoji), gotovo} */
function potvrdi(p) {
  poslijeOtiska = p;
  if (N && N.fingerprint) drugaApp().fingerprint(p.opis, !!p.iliSifra); else self.otisak('nema');
}
const udjiUVise = gotovo => potvrdi({ opis: 'Otvaranje podešavanja', naslov: 'Zaštićena kartica', tekst: '', dugme: 'Otvori', gotovo });
function obrisiTrosak(id) {
  const k = mk(), t = troskovi(k).find(x => x.id === id), tekst = `${t.opis || 'Bez opisa'}, ${money(t.iznos)} ${S.valuta}`;
  potvrdi({ opis: `Brisanje troška: ${tekst}`, naslov: 'Obrisati trošak?', tekst: `${esc(tekst)}.`, dugme: 'Obriši', gotovo() { zatvori(); saVracanjem('Trošak je obrisan.', () => { const m = mjW(k); m.troskovi = m.troskovi.filter(x => x.id !== id); }); } });
}
function obrisiSveTroskove() {
  const k = mk(), l = troskovi(k), n = pranje(k).n, sta = [l.length && rijec(l.length, 'trošak', 'troška', 'troškova'), n && rijec(n, 'pranje vozila', 'pranja vozila', 'pranja vozila')].filter(Boolean).join(' i '); if (!sta) return;
  traziSifru('Obrisati sve troškove?', `<b>${naziv(k)}.</b>: ${sta}, ${iznos(sviTroskovi(k))} ${esc(S.valuta)}. Zaduženi novac i drugi mjeseci ostaju.`, 'Obriši sve', () => saVracanjem(`Obrisani su svi troškovi za ${MJ[k.slice(5) - 1].toLowerCase()}.`, () => { const m = mjW(k); m.troskovi = []; delete m.pranja; }));
}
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
  if (stiglaSlika(id, ok)) return;
  if (id.startsWith('fak') || (!id && dlg.open && dlg.querySelector('.fkt,.fkn'))) return self.stiglaFaktura([id], ok);
  if (!dlg.open || !$('#slika') || !forma) return;
  if (!ok) return greska('Slika nije sačuvana. Pokušaj ponovo.');
  forma.slika = id; forma.prikazi(); $('#slika').scrollIntoView({ block: 'nearest' });
};
dlg.addEventListener('close', () => { if (!dlg.open) { ekranBudan(false); zavrsi(); } if (S.nacrt) { delete S.nacrt; save(); } skloni(zaSklanjanje.splice(0).filter(k => kadVidjeno(k) === 0)); if (ceka && !dlg.open) { const f = ceka; ceka = null; f(); } });
function racun(id) {
  const t = troskovi().find(x => x.id === id);
  otvori(`<div class="f"><div><h2>${esc(t.opis || 'Bez opisa')}</h2><p class="num">${t.dan}. ${MJ[cur.m].toLowerCase()}, ${money(t.iznos)} ${esc(S.valuta)}</p></div><img class="rac" src="racun/${t.slika}.jpg" alt="Slika računa"><div class="row"><button data-a="zatvori">Zatvori</button><button class="pri" id="salji">Pošalji sliku</button></div></div>`);
  $('#salji').onclick = () => drugaApp().share(`content://app.gradiliste.sati.slike/${t.slika}.jpg`, 'image/jpeg');
}
const rate = n => rijec(n, 'rata', 'rate', 'rata');
const uMj = k => naziv(k).toLowerCase() + '.';
function pregledAvansa(id) {
  const { l } = avansi(id), V = esc(S.valuta); if (!l.length) return formaAvans(id);
  otvori(`<div class="f"><h2>Avans: ${esc(radnik(id).ime)}</h2>${l.map(x => `<div class="av num"><p><b>${money(x.a.iznos)} ${V}</b>, ${rate(x.a.broj)} po ${money(x.a.rata)} ${V}</p>
    <dl class="uk">${x.a.preplata ? `<dt>Preplata na banci</dt><dd>${uMj(x.a.preplata)}</dd>` : `<dt>Uzet</dt><dd>${uMj(x.a.uzet)}</dd>`}${x.otplata.map(([m, i]) => `<dt>Odbijeno, ${uMj(m)}</dt><dd>${money(i)}</dd>`).join('')}<dt><b>Još duguje</b></dt><dd><b>${money(x.dug)} ${V}</b></dd></dl>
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
/* Upisuje se odmah, a brisanje kao i kod drugih troškova traži otisak */
function stiklirajPranje(i) {
  const k = mk(), { l } = pranje(k), n = l.length, red = () => document.querySelector('.per').getBoundingClientRect(), el = $('#toast');
  // često se štiklira više odjednom: kućice ostaju pod prstom, a poruka ih ne pokriva
  const upisi = (txt, p) => { const y = red().top; saVracanjem(txt, () => { const m = mjW(k); if (p.length) m.pranja = p; else delete m.pranja; }); scrollBy(0, red().top - y); const r = red(), t = el.getBoundingClientRect(); if (r.bottom > t.top - 8 && r.top < t.bottom) el.className = 'gore'; };
  if (!l.includes(i)) { upisi(`Upisano: ${rijec(n + 1, 'pranje', 'pranja', 'pranja')} za ${MJ[k.slice(5) - 1].toLowerCase()}.`, [...l, i]); return zvuk('da'); }
  potvrdi({ opis: 'Brisanje jednog pranja vozila', naslov: 'Obrisati jedno pranje?', tekst: `${naziv(k)}., upisano: ${rijec(n, 'pranje', 'pranja', 'pranja')}.`, dugme: 'Obriši', gotovo() { zatvori(); upisi('Pranje je obrisano.', pranje(k).l.filter(x => x !== i)); } });
}
function formaCijenaPranja() {
  const od = mk(T.y, T.m), c = vazi(S.pranje, od), raniji = S.pranje.some(x => x.od < od);
  otvori(`<form novalidate><h2>Cijena jednog pranja</h2><label>Iznos (${esc(S.valuta)})<input name="b" inputmode="decimal" autocomplete="off" value="${c ? fmt(c.iznos) : ''}" placeholder="npr. 15"></label>
    <p class="m">${raniji ? `Važi za ${uMj(od)} i mjesece poslije njega. Raniji mjeseci ostaju kako jesu.` : 'Množi se s brojem pranja u kartici Troškovi.'}</p><p class="bad" role="alert"></p><div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const v = broj(f.b.value); if (v == null) { f.b.focus(); return greska('Upiši iznos kao broj, na primjer 15 ili 12,50.'); }
    izmjena(() => { S.pranje = S.pranje.filter(x => x.od < od).concat({ od, iznos: v }); }); zatvori();
  });
  dlg.querySelector('input').select();
}
function formaRedovni() {
  const od = mk(T.y, T.m);
  otvori(`<form novalidate><h2>${JAVNA ? 'Redovni mjesečni troškovi' : 'Početno stanje plata'}</h2><label>Iznos svaki mjesec (${esc(S.valuta)})<input name="b" inputmode="decimal" autocomplete="off" value="${fmt(redovni(od))}"></label>
    <p class="m">Važi za ${uMj(od)} i mjesece poslije njega. Raniji mjeseci ostaju kako jesu. Upiši 0 ako ne treba.</p><p class="bad" role="alert"></p><div class="row"><button type="button" data-a="zatvori">Zatvori</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const v = broj(f.b.value); if (v == null) { f.b.focus(); return greska('Upiši iznos kao broj, na primjer 2000.'); }
    izmjena(() => { S.redovni = S.redovni.filter(x => x.od < od).concat({ od, iznos: v }); }); zatvori();
  });
  dlg.querySelector('input').select();
}
function kalendar(id) {
  const m = mj(), prvi = (new Date(cur.y, cur.m, 1).getDay() + 6) % 7, z = zarada(id, mk());
  otvori(`<div class="f"><div><h2>${esc(radnik(id).ime)}</h2><p class="num">${fmt(z.sati)} sati, ${rijec(z.dan, 'dan', 'dana', 'dana')}. Dodirni dan da ga izmijeniš.${z.kor ? ` U zbiru je korekcija ${predznak(z.kor)} h.` : ''}</p></div>
    <div class="cal num">${['po', 'ut', 'sr', 'če', 'pe', 'su', 'ne'].map(x => `<small>${x}</small>`).join('')}${'<i></i>'.repeat(prvi)}${Array.from({ length: dana() }, (_, i) => { const d = m.dani[i + 1], on = d && id in d; return `<button data-a="idi" data-v="${i + 1}" class="${on ? 'on' : ''}"><small>${i + 1}</small>${on ? d[id] == null ? id in (m.fiksno || {}) ? '✓' : '?' : fmt(d[id]) : neradni(i + 1) ? 0 : '–'}</button>`; }).join('')}</div>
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
  const vik = d => [0, 6].includes(new Date(y, m, d).getDay()), D = Array.from({ length: n }, (_, i) => i + 1), d1 = C(4), d2 = C(3 + n), cS = C(6 + n), cK = C(5 + n), H = 4, L = H + sp.length;
  const bn = sp.some(r => r.bonus) ? 1 : 0, cZ = C(7 + n), cG = C(8 + n), cB = C(8 + n + bn), cA = C(9 + n + bn), sum = p => r2(sp.reduce((a, r) => a + (r[p] || 0), 0));
  const tr = troskovi(k), listovi = [], dva = dvije();
  const gx = (R, x) => { const v = `ROUND((${cZ}${R}${bn ? `+${cG}${R}` : ''}-${cB}${R}-${cA}${R})${x},2)`; return `IF(${v}>0,ROUNDUP(${v},0),0)`; };
  const rows = [[c(`Radni sati, ${naziv(k).toLowerCase()}.`, s.title)], [c(`Broj radnika: ${sp.length}`, s.sub)], [],
    [c('R. br.', s.head), c('Ime i prezime', s.headL), c(`Satnica (${S.valuta})`, s.head), ...D.map(d => c(d, vik(d) ? s.headW : s.head)), c('Radnih dana', s.head), c('Korekcija sati', s.head), c('Ukupno sati', s.head), c(`Zarađeno (${S.valuta})`, s.head), ...(bn ? [c(`Bonus (${S.valuta})`, s.head)] : []), c(`Na banku (${S.valuta})`, s.head), c(`Rata avansa (${S.valuta})`, s.head), c(`Za isplatu, zaokruženo (${prva()})`, s.head), ...(dva ? [c(`Za isplatu, zaokruženo (${druga()})`, s.head)] : []), c(`Još duguje avans (${S.valuta})`, s.head)]];
  sp.forEach((r, i) => {
    const R = H + 1 + i;
    rows.push([c(i + 1, s.num), c(r.ime, s.text), r.fiksno != null ? c('fiksno', s.num) : c(r.satnica, s.rate), ...D.map(d => { const x = mj(k).dani[d]; return c(x && r.id in x ? x[r.id] ?? (r.fiksno != null ? 'x' : '?') : null, vik(d) ? s.numW : s.num); }),
      c(r.dan, s.num, `${r.fiksno != null ? 'COUNTA' : 'COUNT'}(${d1}${R}:${d2}${R})`), c(r.kor || null, s.num), c(r.sati, s.sum, `MAX(0,SUM(${d1}${R}:${d2}${R})+${cK}${R})`), c(r.zar, s.money, r.fiksno != null ? null : `ROUND(C${R}*${cS}${R},2)`), ...(bn ? [c(r.bonus || null, s.money)] : []), c(r.banka, s.money), c(r.rata || null, s.money), c(r.isp, s.sumM, gx(R, '')), ...(dva ? [c(r.isp2, s.sumM, gx(R, uEuru() ? `*${KURS}` : `/${KURS}`))] : []), c(r.dug || null, s.money)]);
  });
  const zb = i => `SUM(${C(i)}${H + 1}:${C(i)}${L})`;
  rows.push([c(null, s.sumL), c('UKUPNO', s.sumL), c(null, s.sumL), ...D.map(d => c(r2(sp.reduce((a, r) => a + ((mj(k).dani[d] || {})[r.id] || 0), 0)), s.sum, zb(3 + d))), c(sum('dan'), s.sum, zb(4 + n)), c(sum('kor'), s.sum, zb(5 + n)), c(sum('sati'), s.sum, zb(6 + n)), c(sum('zar'), s.sumM, zb(7 + n)), ...(bn ? [c(sum('bonus'), s.sumM, zb(8 + n))] : []), c(sum('banka'), s.sumM, zb(8 + n + bn)), c(sum('rata'), s.sumM, zb(9 + n + bn)), c(sum('isp'), s.sumM, zb(10 + n + bn)), ...(dva ? [c(sum('isp2'), s.sumM, zb(11 + n + bn))] : []), c(sum('dug'), s.sumM, zb((dva ? 12 : 11) + n + bn))]);
  const b = blagajna(k), zd = zaduzenja(k), red = (t, zad) => ({ dan: t.dan, r: [c(Date.UTC(y, m, t.dan) / 864e5 + 25569, s.date), c(t.opis || (zad ? 'Zaduženi novac' : 'Bez opisa'), s.text), c(zad ? t.iznos : null, s.money), c(zad ? null : t.iznos, s.money), c(zad ? null : t.slika ? 'da' : 'ne', s.num)] });
  const pr = pranje(k);
  if (tr.length || zd.length || b.ima || pr.n) {
    const st = [...zd.map(t => red(t, true)), ...tr.map(t => red(t, false))].sort((p, q) => p.dan - q.dan).map(x => x.r);
    if (pr.n) st.push([c(null, s.num), c(`Pranje vozila, ${pr.cijena == null ? `${pr.n} (cijena nije upisana)` : `${pr.n} × ${money(pr.cijena)} ${S.valuta}`}`, s.text), c(null, s.money), c(pr.iznos, s.money), c(null, s.num)]);
    if (b.prije && b.ima) st.unshift([c(null, s.num), c('Preneseno iz ranijih mjeseci', s.text), c(b.prije, s.money), c(null, s.money), c(null, s.num)]);
    const TL = 4 + st.length, pz = b.ima ? r2(b.prije + b.zad) : 0;
    listovi.push({ name: 'Troškovi i blagajna', freeze: 'A5', portrait: true, cols: [12, 22, 13, 13, 9], rows: [[c(`Troškovi i blagajna, ${naziv(k).toLowerCase()}.`, s.title)], [c(`Broj troškova: ${tr.length}${pr.n ? `, pranja vozila: ${pr.n}` : ''}`, s.sub)], [],
      [c('Datum', s.head), c('Opis', s.headL), c(`Zaduženo (${S.valuta})`, s.head), c(`Trošak (${S.valuta})`, s.head), c('Račun uslikan', s.head)], ...st,
      [c('UKUPNO', s.sumL), c(null, s.sumL), c(pz, s.sumM, st.length ? `SUM(C5:C${TL})` : '0'), c(b.tr, s.sumM, st.length ? `SUM(D5:D${TL})` : '0'), c(null, s.sumL)],
      ...(b.ima ? [[], [c(null), c('Ostalo u blagajni', s.sumL), c(b.ost, s.sumM, `C${TL + 1}-D${TL + 1}`)]] : [])] });
  }
  if (sp.length) listovi.unshift({ rows, name: naziv(k), freeze: 'C5', cols: [6, 19, 10, ...D.map(() => 6), 9, 11, 9, 13, ...(bn ? [13] : []), 13, 13, 14, ...(dva ? [14] : []), 13] });
  return XLSX.build(listovi);
}
const datumX = (k, d) => Date.UTC(k.slice(0, 4), k.slice(5) - 1, d) / 864e5 + 25569;
function dnevnikX(k = mk()) {
  const s = XLSX.ST, c = (v, st) => ({ v, s: st }), t = mj(k).dnevnik || {}, y = +k.slice(0, 4), m = k.slice(5) - 1;
  const rows = [[c(`Dnevnik radova, ${naziv(k).toLowerCase()}.`, s.title)], [], [c('Datum', s.head), c('Dan', s.headL), c('Broj radnika', s.head), c('Šta se radilo', s.headL)]];
  for (let d = 1; d <= dana(y, m); d++) {
    const x = [c(datumX(k, d), s.date), c(DAN[new Date(y, m, d).getDay()], s.text), c(ljudiDan(d, k) || null, s.num), c([(mj(k).kisa || {})[d] ? 'Kišni dan.' : '', t[d]].filter(Boolean).join(' ') || null, s.wrap)];
    rows.push(x);
  }
  return XLSX.build([{ rows, name: 'Dnevnik radova', freeze: 'A4', portrait: true, cols: [12, 12.5, 9, 34] }]);
}
function gorivoX(k = mk()) {
  const s = XLSX.ST, C = XLSX.col, c = (v, st, f) => ({ v, s: st, f }), g = gorivo(k), n = dana(+k.slice(0, 4), k.slice(5) - 1), D = Array.from({ length: n }, (_, i) => i + 1), dz = l => l.length ? r2(l.reduce((a, x) => a + x.litara, 0)) : null;
  const rows = [[c(`Gorivo u litrima, ${naziv(k).toLowerCase()}.`, s.title)], [], [c(g.po.length ? 'Radnik' : g.voz.length ? 'Vozilo' : 'Ostali', s.headL), c('Ukupno litara', s.head), ...D.map(d => c(d, s.head))]];
  const red = p => { const r = rows.length + 1; rows.push([c(p.ime, s.text), c(p.litara, s.sum, `SUM(C${r}:${C(n + 2)}${r})`), ...D.map(d => c(dz(p.l.filter(x => x.dan === d)), s.num))]); };
  const medju = t => rows.push([c(t, s.headL), ...[0, ...D].map(() => c(null, s.head))]);
  g.po.forEach(red); if (g.po.length && g.voz.length) medju('Vozilo'); g.voz.forEach(red); if (g.ost.length && g.po.length + g.voz.length) medju('Ostali'); g.ost.forEach(red);
  const L = rows.length;
  rows.push([c('UKUPNO', s.sumL), c(g.uk, s.sum, `SUM(B4:B${L})`), ...D.map((d, i) => c(dz(g.l.filter(x => x.dan === d)) || 0, s.sum, `SUM(${C(i + 3)}4:${C(i + 3)}${L})`))]);
  return XLSX.build([{ rows, name: 'Gorivo', freeze: 'B4', cols: [20, 11, ...D.map(() => 6.5)] }]);
}
function masineX(k = mk()) {
  const s = XLSX.ST, c = (v, st) => ({ v, s: st }), l = poMasinama(k), z = new Map();
  for (const x of l) { const q = `${x.v || 't:' + x.t}|${x.id}`, y = z.get(q) || { ...x, dana: 0, uk: 0 }; y.dana++; y.uk = r2(y.uk + (x.sati || 0)); y.t = x.t || y.t; z.set(q, y); }
  return XLSX.build([
    { name: 'Po danima', freeze: 'A4', portrait: true, cols: [12, 18, 15, 18, 7], rows: [[c(`Ko je bio na čemu, ${naziv(k).toLowerCase()}.`, s.title)], [], [c('Datum', s.head), c('Mašina', s.headL), c('Radno mjesto', s.headL), c('Radnik', s.headL), c('Sati', s.head)],
      ...l.map(x => [c(datumX(k, x.dan), s.date), c(x.naziv || null, s.text), c(x.t || null, s.text), c(x.ime, s.text), c(x.sati, s.num)])] },
    { name: 'Zbir', freeze: 'A4', portrait: true, cols: [18, 15, 18, 8, 8], rows: [[c(`Zbir po mašini, ${naziv(k).toLowerCase()}.`, s.title)], [], [c('Mašina', s.headL), c('Radno mjesto', s.headL), c('Radnik', s.headL), c('Dana', s.head), c('Sati', s.head)],
      ...[...z.values()].sort(poMasini).map(x => [c(x.naziv || null, s.text), c(x.t || null, s.text), c(x.ime, s.text), c(x.dana, s.num), c(x.uk, s.sum)])] }]);
}
const kvaroviPoVozilu = k => kvarovi(k).map(q => ({ ...q, naziv: vozilo(q.vozilo).naziv })).sort(poNazivu);
function kvarX(k = mk()) {
  const s = XLSX.ST, c = (v, st) => ({ v, s: st }), dx = d => datumX(d.slice(0, 7), +d.slice(8)), l = kvaroviPoVozilu(k), o = l.filter(q => !q.popravljeno).length;
  const rows = [[c(`Kvarovi, ${naziv(k).toLowerCase()}.`, s.title)], [c(`Ukupno: ${l.length}, popravljeno: ${l.length - o}, još u kvaru: ${o}`, s.sub)], [], [c('Mašina', s.headL), c('Dan kvara', s.head), c('Kvar', s.headL), c('Stanje', s.head), c('Popravljeno', s.head)]];
  for (const q of l) {
    const x = [c(q.naziv, s.text), c(dx(q.dan), s.date), c(q.opis, s.wrap), c(q.popravljeno ? 'popravljeno' : 'u kvaru', q.popravljeno ? s.num : s.sum), c(q.popravljeno ? dx(q.popravljeno) : null, s.date)];
    rows.push(x);
  }
  return XLSX.build([{ rows, name: 'Kvarovi', freeze: 'A5', portrait: true, cols: [18, 12, 26, 13, 13] }]);
}
const PM = 'application/pdf', PNG = 'image/png';
const XM = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function preuzmi(ime, bytes, mime) {
  if (N) { let b = ''; for (let i = 0; i < bytes.length; i += 8192) b += String.fromCharCode(...bytes.subarray(i, i + 8192)); return N.saveFile(ime, mime, btoa(b)); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: mime })); a.download = ime; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4); toast(`Preuzeto: ${ime}`);
}
/* Android javlja da je fajl sačuvan */
self.sacuvano = (ok, ime, uri, mime) => {
  if (!ok) return toast(ime ? 'Fajl nije sačuvan. Pokušaj ponovo.' : 'Čuvanje je prekinuto.');
  otvori(`<div class="f"><h2>Sačuvano</h2><p style="overflow-wrap:anywhere"><b>${esc(ime)}</b><br>Fajl je na telefonu${/downloads/.test(uri) ? ', u folderu Preuzimanja (Download)' : ''}.</p>${N.shareTo ? `<button class="vb wa" data-kome="whatsapp">${WA}Pošalji na WhatsApp</button><button class="vb" data-kome="viber">${VB}Pošalji na Viber</button>` : ''}<button id="salji">Pošalji drugačije (mejl…)</button>${mime === XM || mime === PM || mime === PNG ? `<button id="vidi">${mime === PNG ? 'Otvori sliku' : mime === PM ? 'Otvori PDF' : 'Otvori tabelu'}</button>` : ''}<button data-a="zatvori">Zatvori</button></div>`);
  $('#salji').onclick = () => drugaApp().share(uri, mime);
  for (const b of dlg.querySelectorAll('[data-kome]')) b.onclick = () => { if (!drugaApp().shareTo(b.dataset.kome, uri, mime)) dlg.querySelector('p').innerHTML = `<span class="bad">${b.dataset.kome === 'viber' ? 'Viber' : 'WhatsApp'} nije instaliran na ovom telefonu ili ne prima ovaj fajl. Dodirni „Pošalji drugačije“.</span>`; };
  if ($('#vidi')) $('#vidi').onclick = () => { if (!drugaApp().open(uri, mime)) dlg.querySelector('p').innerHTML = `<span class="bad">${mime === PNG ? 'Slika se ne može otvoriti. Naći ćeš je u folderu Preuzimanja.' : mime === PM ? 'Na telefonu nema aplikacije za PDF. Instaliraj Google Drive ili Adobe Reader.' : 'Na telefonu nema aplikacije za Excel tabele. Instaliraj Microsoft Excel ili Google tabele, ili je pošalji na računar.'}</span>`; };
};
/* ---- Lozinka kopije (Brava.java). Podaci na telefonu se ne zaključavaju njom, samo kopije koje odlaze s telefona. ---- */
const LOZ = (n, t, a) => `<label>${t}<input name="${n}" type="password" maxlength="64" autocomplete="${a}" autocapitalize="off"></label>`;
function vLozinka() {
  const ima = N.kopijaIma(); return `<div class="sec" id="lozinka"><h2>Lozinka za kopije</h2><p>${ima ? '<b class="dobro">Kopije su zaključane lozinkom.</b> Na novom telefonu izaberi „Učitaj kopiju“ i upiši je.' : 'Kopija je običan fajl: ko dođe do nje, vidi plate i brojeve. Lozinkom je može otvoriti samo onaj ko je zna.'}</p>
    <button data-a="lozinka">${ima ? 'Promijeni lozinku' : 'Postavi lozinku'}</button>${ima ? '<button data-a="bezlozinke">Ukloni lozinku</button>' : ''}</div>`;
}
function formaLozinka() {
  otvori(`<form novalidate><div><h2>Lozinka za kopije</h2><p>Zapiši je negdje van telefona. <b>Ako je zaboraviš, kopiju više niko ne može otvoriti.</b></p></div>${LOZ('l', 'Lozinka, najmanje 8 znakova', 'new-password')}${LOZ('d', 'Ponovi lozinku', 'new-password')}<p class="m">Kopije napravljene ranije ostaju kakve su bile.</p><p class="bad" role="alert"></p>
    <div class="row dno"><button type="button" data-a="zatvori">Odustani</button><button class="pri">Sačuvaj</button></div></form>`, f => {
    const l = f.l.value.normalize('NFC'); if (l.length < 8) { f.l.focus(); return greska('Upiši najmanje 8 znakova.'); } if (l !== f.d.value.normalize('NFC')) { f.d.value = ''; f.d.focus(); return greska('Lozinke nisu iste.'); }
    f.querySelector('.pri').disabled = true; greska(''); N.kopijaLozinka(l);
  });
}
self.lozinkaKopije = ok => { zatvori(); if (tab === 'vise') render(); toast(!ok ? 'Lozinka nije sačuvana. Pokušaj ponovo.' : N.kopijaIma() ? 'Nove kopije su zaključane lozinkom.' : 'Nove kopije su bez lozinke.'); };
self.traziLozinku = () => {
  otvori(`<form novalidate><div><h2>Kopija je zaključana</h2><p>Upiši lozinku koju si postavio za kopije.</p></div>${LOZ('l', 'Lozinka', 'off')}<p class="bad" role="alert"></p><div class="row dno"><button type="button" data-a="zatvori">Odustani</button><button class="pri">Otvori</button></div></form>`, f => {
    if (!f.l.value) return f.l.focus(); f.querySelector('.pri').disabled = true; greska(''); N.kopijaOtkljucaj(f.l.value.normalize('NFC'));
  }); dlg.querySelector('input').focus();
};
self.pogresnaLozinka = () => { const f = dlg.querySelector('form'); if (!f || !f.l) return; f.querySelector('.pri').disabled = false; f.l.value = ''; f.l.focus(); greska('Lozinka nije tačna.'); };
self.ucitano = t => {
  let d, ok = false; try { d = JSON.parse(t); if (biraGorivo || (d && typeof d.gradiliste === 'string')) return self.stigloGorivo(t); ok = valid(d); } catch (e) { /* nije JSON ili je oštećen */ }
  if (biraGorivo) return self.stigloGorivo(t); if (!ok) return toast('Ovo nije kopija iz ove aplikacije.');
  otvori(`<div class="f"><h2>Učitati kopiju?</h2><p>U kopiji: ${radnika(d.radnici.filter(r => !r.arhiva).length)}, ${rijec(Object.keys(d.mjeseci).length, 'mjesec', 'mjeseca', 'mjeseci')}. Zamijeniće sve što je sada u aplikaciji.</p><div class="row"><button data-a="zatvori">Odustani</button><button class="pri" id="da">Učitaj</button></div></div>`);
  $('#da').onclick = () => { zatvori(); saVracanjem('Kopija je učitana.', () => { const v = povezano(), vb = betonVeza(); S = ucitaj(d); zamrzniStare(); losi = false; if (v) sipacW().veza = v; if (vb) { betonW().veza = vb; betObjavljeno = ''; } if (!/^data:image\/png;base64,[\w+/=]+$/.test(S.slika)) S.slika = ''; }); };
};

/* Kratak ton iz telefona: viši kad se označi, niži kad se skine */
let ac;
function zvuk(koji) {
  if (S.zvuk === false) return;
  try {
    ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume();
    (koji === 'da' ? [[880, 0], [1320, 0.08]] : [[440, 0]]).forEach(([hz, kad]) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + kad + 0.01;
      o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.14);
    });
  } catch (e) { /* bez zvuka se radi dalje */ }
}

/* ---- Radnje ---- */
const A = {
  ...OBRACUN_A, ...INFO_A, ...MASINE_A, ...DNEVNIK_A, ...LISTOVI_A, ...KNJIGA_A, ...BETON_A, ...CISTERNA_A, ...BANKA_A, ...KOVERTE_A,
  tab(b) {
    const v = b.dataset.v, idi = () => { if (v === 'dan' || v === 'dnevnik') { T = danas(); cur = { ...T }; } zapamtiTok(tab, v, b.dataset.g || grupa); tab = v; grupa = b.dataset.g || grupa; traze = false; infoPod = null; render(); scrollTo(0, 0); const p = $('#danas'); if (p && !p.value) p.focus({ preventScroll: true }); };
    if (v === 'vise' && tab !== 'vise') udjiUVise(idi); else if (GRUPE.novac.includes(v) && (v !== 'mjesec' || (b.dataset.g || grupa) === 'novac')) otkljucaj(idi, 'Novac'); else idi(); if (v === 'gorivo') pratiVezu();
  },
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
  zavrsen(b) { const z = S.zadaci.find(x => x.id === b.dataset.id); izmjena(() => { z.uradjeno = z.uradjeno ? '' : iso(T.y, T.m, T.d); if (z.uradjeno) z.kad = Date.now(); else delete z.kad; }); zvuk(z.uradjeno ? 'da' : 'ne'); },
  uredimjesto(b) { formaRadnoMjesto(b.dataset.v, b.dataset.sp, b.dataset.k); },
  brisimjesto(b) {
    const t = b.dataset.v, sp = b.dataset.sp, { polje, bez } = SPISKOVI[sp], l = S.radnici.filter(r => r[polje] === t), n = l.filter(r => !r.arhiva).length; zatvori();
    saVracanjem(`${t}: obrisano iz spiska.${n ? ` ${bez} ${n === 1 ? 'ostaje' : 'ostaju'}: ${radnika(n)}.` : ''}`, () => { S[sp] = S[sp].filter(x => x !== t); for (const r of l) if (sp === 'gradovi' && kmDo(t, gradiliste()) != null) odDanas(r, () => { delete r.odakle; }); else delete r[polje]; });
  },
  zadatak(b) { formaZadatak(b.dataset.id); },
  brisizadatak(b) { zatvori(); saVracanjem('Zadatak je obrisan.', () => { S.zadaci = S.zadaci.filter(z => z.id !== b.dataset.id); }); },
  obrokf(b) { const id = b.dataset.id, ima = id in ((mj().obrokF || {})[cur.d] || {}); izmjena(() => { const m = mjW(), o = m.obrokF = m.obrokF || {}, d = o[cur.d] = o[cur.d] || {}; if (ima) delete d[id]; else d[id] = true; if (!Object.keys(d).length) delete o[cur.d]; }); zvuk(ima ? 'ne' : 'da'); },
  tu(b) {
    const id = b.dataset.id, d = mj().dani[cur.d];
    if (!d || !(id in d)) { izmjena(() => naPosao(mjW(), cur.d, id)); return zvuk('da'); }
    /* Skidanje sa posla traži potvrdu, da se ne desi slučajnim dodirom */
    const h = d[id], dan = isT() ? 'danas' : `za ${cur.d}. ${MJ[cur.m].toLowerCase()}`;
    otvori(`<div class="f skini"><h2>Ukloniti sa posla ${dan}?</h2><p><b>${esc(radnik(id).ime)}</b>${h == null ? '' : `<br>Upisano je ${fmt(h)}&nbsp;h. I sati će se obrisati.`}</p><button class="pri" data-a="skini" data-id="${id}">Da, ukloni sa posla</button><button data-a="zatvori">Ne, ostaje na poslu</button></div>`); mirno(dlg);
  },
  skini(b) {
    const id = b.dataset.id; zatvori(); zvuk('ne');
    saVracanjem(`${radnik(id).ime}: skinut sa posla za ovaj dan.`, () => saPosla(mj(), cur.d, id));
  },
  unos(b) { formaSati(b.dataset.id); },
  unossvima() { formaSati(); },
  mjesto(b) { formaMjesto(b.dataset.id); },
  kisa: kisniDan,
  bezneradnog() { saVracanjem('Neradni dan je poništen, a tekst u dnevniku ostaje.', () => { izNeradnog(mk(), cur.d); const m = mjW(mk()); (m.neradniNe = m.neradniNe || {})[cur.d] = true; }); },
  bezkise() { saVracanjem('Kišni dan je poništen.', () => { const m = mj(), d = m.dani[cur.d] || {}; delete m.kisa[cur.d]; for (const x in d) if (d[x] === 1) d[x] = null; }); },
  autoizaberi() {
    otvori('<div class="f"><h2>Izaberi Google Drive</h2><p>Otvoriće se izbor mjesta.</p><p>1. Dodirni meni ☰ gore lijevo.<br>2. Izaberi <b>Drive</b>, svoj nalog i folder.<br>3. Dodirni <b>Sačuvaj</b>.</p><p class="m">Ako Drive nije u meniju, instaliraj aplikaciju Google Drive i prijavi se.</p><button class="pri" data-a="autodalje">Dalje</button><button data-a="zatvori">Odustani</button></div>');
  },
  autodalje() { zatvori(); drugaApp().autoPick(); },
  autosad() { autoRadi = true; render(); N.autoNow(); },
  autoiskljuci() { N.autoOff(); render(); toast('Automatska kopija je isključena. Fajl na Driveu ostaje.'); },
  zvuk() { izmjena(() => { S.zvuk = S.zvuk === false; }); zvuk('da'); },
  podanima(b) { pregledMasine(b.dataset.id); },
  xmasine() { preuzmi(`Gradiliste-masine-${mk()}.xlsx`, masineX(), XM); },
  koriguj(b) { poslijeKor = null; formaKorekcija(b.dataset.id); },
  banka(b) { formaBanka(b.dataset.id); },
  avans(b) { pregledAvansa(b.dataset.id); },
  bonus(b) { formaBonus(b.dataset.id); },
  noviavans(b) { formaAvans(b.dataset.id); },
  rata(b) { formaRata(b.dataset.id, b.dataset.v); },
  brisiavans(b) { zatvori(); saVracanjem(`${radnik(b.dataset.id).ime}: avans je obrisan iz svih mjeseci.`, () => { S.avansi = S.avansi.filter(a => a.id !== b.dataset.v); }); },
  novitrosak() { formaTrosak({ dan: cur.d }); },
  trosak(b) { formaTrosak(troskovi().find(t => t.id === b.dataset.id)); },
  novovozilo() { formaVozilo(); },
  vozilo(b) { formaVozilo(b.dataset.id); },
  brisivozilo(b) { zatvori(); saVracanjem(`${vozilo(b.dataset.id).naziv}: obrisano iz registra. Upisani kvarovi i gorivo ostaju.`, () => { vozilo(b.dataset.id).arhiva = true; for (const r of S.radnici) if (r.vozilo === b.dataset.id) delete r.vozilo; }); },
  posada(b) { formaPosada(b.dataset.id); },
  povezi(b) {
    const { id, v } = b.dataset;
    izmjena(() => dodijeli(id, { v: radnik(id).vozilo === v ? '' : v }));
    formaPosada(v); const e = dlg.querySelector(`[data-id="${CSS.escape(id)}"]`); if (e) e.focus({ preventScroll: true });
  },
  produzi(b) { formaProduzi(b.dataset.id); },
  novikvar() { formaKvar({ dan: iso(cur.y, cur.m, cur.d) }); },
  kvar(b) { formaKvar(S.kvarovi.find(q => q.id === b.dataset.id)); },
  kvarpopravljen(b) { zatvori(); saVracanjem('Kvar je označen kao popravljen.', () => { A.popravljeno(b); }); },
  brisikvar(b) { zatvori(); saVracanjem('Kvar je obrisan.', () => { S.kvarovi = S.kvarovi.filter(q => q.id !== b.dataset.id); }); },
  popravljeno(b) { izmjena(() => { const q = S.kvarovi.find(x => x.id === b.dataset.id), d = iso(T.y, T.m, T.d); q.popravljeno = q.popravljeno ? '' : d < q.dan ? q.dan : d; }); },
  kvarviber(b) { const q = S.kvarovi.find(q => q.id === b.dataset.id); zatvori(); izmjena(() => { q.javljeno = iso(T.y, T.m, T.d); }); drugaApp().viber(kvarPoruka(q)); },
  xkvar() { preuzmi(`Gradiliste-kvarovi-${mk()}.xlsx`, kvarX(), XM); },
  async pdfkvar(b) {
    const k = mk(), l = kvaroviPoVozilu(k), o = l.filter(q => !q.popravljeno).length; b.disabled = true;
    try {
      preuzmi(`Gradiliste-kvarovi-${k}.pdf`, await PDF.build({ naslov: 'Kvarovi', podnaslov: `${naziv(k)}., popravljeno ${l.length - o}, u kvaru ${o}`,
        stavke: l.map(q => ({ ime: q.naziv, tekst: q.opis, stanje: q.popravljeno ? `od ${dmy(q.dan)}, popravljeno ${dmy(q.popravljeno)}` : `od ${dmy(q.dan)}, još u kvaru`, ok: !!q.popravljeno })) }), PM);
    } catch (e) { toast('PDF nije napravljen. Pokušaj ponovo.'); }
    b.disabled = false;
  },
  dnevnik(b) { dnevnikZa(+b.dataset.v); },
  gotovodanas() {
    const e = $('#danas'), d = +e.dataset.dan; if (!e.value.trim()) { e.focus(); return toast('Prvo upiši šta se radi.'); }
    dnevnikZ = dnevnikZ || 1; sacuvajDanas(); izmjena(() => { const m = mjW(); (m.dnevnikGotov = m.dnevnikGotov || {})[d] = true; }); zvuk('da');
  },
  izmijenidanas(b) { // traži dva dodira, da se upisano ne promijeni slučajno
    if (!b.dataset.jos) { b.dataset.jos = 1; b.textContent = 'Dodirni još jednom'; setTimeout(() => { delete b.dataset.jos; b.textContent = 'Izmijeni'; }, 3000); return; }
    izmjena(() => { delete mjW().dnevnikGotov[T.d]; }); const e = $('#danas'); if (e) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); }
  },
  ponistitroskove(b) { // dva dodira, da se ne poništi slučajno
    if (!b.dataset.jos) { b.dataset.jos = 1; b.textContent = 'Dodirni još jednom za poništavanje'; setTimeout(() => { delete b.dataset.jos; b.textContent = 'Poništi'; }, 3000); return; }
    saVracanjem('Raniji troškovi su poništeni i više nisu u kešu.', () => { const m = mjW(); const t = trZaKes(mk()); m.trPonisteno = r2((m.trPonisteno || 0) + t.prije - t.zad); });
  },
  vratitroskove() { saVracanjem('Raniji troškovi su opet u kešu.', () => { delete mjW().trPonisteno; }); },
  xdnevnik() { preuzmi(`Gradiliste-dnevnik-${mk()}.xlsx`, dnevnikX(), XM); },
  lokacija() { formaLokacija(); },
  bezlokacije() { zatvori(); saVracanjem('Lokacija gradilišta je uklonjena.', () => { S.gradilista = []; }); },
  pitanje(b) { formaPitanje(b.dataset.id); },
  ostali() { formaOstali(); },
  urediostalo(b) { formaOstalo(b.dataset.id); },
  brisiostalo(b) { const o = ostalo(b.dataset.id); zatvori(); saVracanjem(`${o.ime}: obrisano sa spiska. Upisano gorivo ostaje.`, () => { ostalo(o.id).arhiva = true; }); },
  novogorivo() { formaGorivo({ dan: cur.d }); },
  uvozila() { zatvori(); tab = 'vozila'; render(); scrollTo(0, 0); },
  uradnike() { zatvori(); traze = false; tab = 'spisak'; render(); scrollTo(0, 0); },
  gorivo(b) { formaGorivo(mj().gorivo.find(g => g.id === b.dataset.id)); },
  brisigorivo(b) { zatvori(); saVracanjem('Upis goriva je obrisan.', () => { const m = mjW(); const g = m.gorivo.find(x => x.id === b.dataset.id), p = sipac(); if (g && g.s) S.sipac = { ...p, ne: { ...p.ne, [g.id]: g.s } }; m.gorivo = m.gorivo.filter(g => g.id !== b.dataset.id); }); },
  saljispisak() {
    const x = spisakZaSipaca(); if (!x.radnici.length && !x.vozila.length) return toast('Prvo upiši radnike ili vozila.');
    izmjena(() => { S.sipac = { ...sipac(), spisak: iso(T.y, T.m, T.d), ids: [...x.radnici, ...x.vozila].map(y => y.id) }; }); drugaApp().sendFile('Spisak-za-gorivo.json', JSON.stringify(x));
  },
  ucitajgorivo() { biraGorivo = true; drugaApp().pick(); },
  stiglo: formaStiglo,
  vezatel() { formaVeza(); },
  firebase() { drugaApp().firebase(); },
  pravila(b) { N.kopiraj(PRAVILA); b.textContent = 'Pravila su kopirana ✓'; },
  pozivnica() { zatvori(); objavljeno = ''; objaviSpisak(); drugaApp().viber(pozivnica(povezano())); }, // spisak ponovo, ako je tu ostala poruka da je veza prekinuta
  prekinivezu() { otvori('<div class="f"><h2>Prekinuti vezu?</h2><p>Gorivo više neće stizati samo, a ono što je već upisano ostaje. Za novu vezu čovjeku koji sipa treba nova pozivnica.</p><button class="pri" data-a="prekini">Prekini vezu</button><button data-a="zatvori">Odustani</button></div>'); },
  prekiniovdje() { zatvori(); if (povezano()) krajVeze(); },
  prekini(b) { const v = povezano(); prekidam = b.disabled = true; b.textContent = 'Prekidam…'; N.vezaPrekini(v.url, v.tajna, JSON.stringify({ gradiliste: 'kraj', zadnji: zadnjaSlanja() })); },
  xgorivo() { preuzmi(`Gradiliste-gorivo-${mk()}.xlsx`, gorivoX(), XM); },
  async pdfgorivo(b) {
    const k = mk(), g = gorivo(k); b.disabled = true;
    try {
      preuzmi(`Gradiliste-gorivo-${k}.pdf`, await PDF.build({ naslov: 'Potrošnja goriva', podnaslov: `${naziv(k)}., ${[g.po.length && radnika(g.po.length), g.voz.length && izVozila(g.voz.length), g.ost.length && `ostali: ${g.ost.length}`].filter(Boolean).join(', ')}`, glave: [[g.po.length && 'Radnik', g.voz.length && 'Vozilo', g.ost.length && 'Ostali'].filter(Boolean).join(' / '), 'Sipanja', 'Litara'], sati: String(g.l.length), iznos: fmt(g.uk),
        napomena: [g.po, g.voz, g.ost].filter(x => x.length).length > 1 ? `${[g.po.length && `Radnici ${fmt(g.poUk)} l`, g.voz.length && `vozila ${fmt(g.vozUk)} l`, g.ost.length && `ostali ${fmt(g.ostUk)} l`].filter(Boolean).join(', ').replace(/^./, x => x.toUpperCase())}.` : '', redovi: [...g.po, ...g.voz, ...g.ost].map(p => ({ ime: p.ime, sati: String(p.puta), iznos: fmt(p.litara) })) }), PM);
    } catch (e) { toast('PDF nije napravljen. Pokušaj ponovo.'); }
    b.disabled = false;
  },
  obroci() { formaObroci(); },
  vecere() { formaObroci('vecere'); },
  pozdrav,
  najbolji() { otkljucaj(formaNajbolji); },
  cestitka(b) {
    const x = najbolji().find(x => x.id === b.dataset.id), v = b.dataset.v; if (!x) return;
    if (!drugaApp().sendPicture(v, `naj-${x.id}.png`, dlg.querySelector(`[data-id="${x.id}"]`).closest('.sec').querySelector('img').src.split(',')[1], najTekst(x))) { vani = 0; const g = dlg.querySelector('[role=alert]'); g.textContent = `${v === 'viber' ? 'Viber' : 'WhatsApp'} nije instaliran na ovom telefonu ili ne prima slike.`; return g.scrollIntoView({ block: 'center' }); }
    izmjena(() => { const m = mjW(); (m.najbolji = m.najbolji || {})[x.id] = true; }); if (dlg.open && dlg.querySelector('.naj')) formaNajbolji();
  },
  poruka: formaPoruka,
  porukasvima() { porukaOtisla('svi'); drugaApp().viber(porukaSati()); },
  porukajednom(b) {
    const r = radnik(b.dataset.id), t = porukaSati(), wa = b.dataset.v === 'whatsapp';
    if (wa) { if (!(r.tel ? drugaApp().whatsappTo(medju(r.tel), t) : drugaApp().whatsapp(t))) { vani = 0; return toast('WhatsApp nije instaliran na ovom telefonu.'); } return porukaOtisla(r.id); }
    porukaOtisla(r.id); if (r.tel) drugaApp().viberTo(medju(r.tel), t); else drugaApp().viber(t);
  },
  potvrdisate(b) { const id = b.dataset.id; izmjena(() => { const m = mjW(); (m.potvrda = m.potvrda || {})[id] = zbir(id).sati; }); zvuk('da'); formaPoruka(); mirno(dlg); },
  ponistipotvrdu(b) { izmjena(() => { delete mjW().potvrda[b.dataset.id]; }); formaPoruka(); mirno(dlg); },
  ispravisate(b) { formaKorekcija(b.dataset.id); poslijeKor = formaPoruka; },
  zakljucajsate() {
    const k = mk(), n = nepotvrdjeni(k).length; if (imaSpornih(k)) return;
    potvrdi({ opis: `Zaključavanje sati za ${zaMj(k)}`, naslov: `Zaključati sate za ${zaMj(k)}?`, tekst: n ? `Bez potvrde: ${radnika(n)}.` : '', dugme: 'Zaključaj', iliSifra: true, gotovo() {
      izmjena(() => { const m = mjW(k); m.zakljucano = true; delete m.otkljucano; });
      otvori(`<div class="f"><h2>Sati za ${zaMj(k)} su zaključani</h2><p>Sad možeš poslati čestitku radniku s najviše sati i radniku s najvećom zaradom.</p>${najbolji(k).length ? '<button class="pri" data-a="najbolji">Radnici mjeseca</button>' : ''}<button data-a="zatvori">Zatvori</button></div>`);
    } });
  },
  otkljucajsate() { const k = mk(); if (zamrznut(k)) return isplacenMj(); potvrdi({ opis: `Otključavanje sati za ${zaMj(k)}`, naslov: `Otključati sate za ${zaMj(k)}?`, tekst: '', dugme: 'Otključaj', iliSifra: true, gotovo() { izmjena(() => { const m = mjW(k); delete m.zakljucano; m.otkljucano = danasIso(); }); zatvori(); toast('Sati su otključani. Kad ih ispraviš, ponovo ih zaključaj.'); } }); },
  placeno(b) { const k = b.dataset.v; if (imaSpornih(k)) return; saVracanjem(`Plate za ${zaMj(k)} su označene kao isplaćene. Obračun je zaključen.`, () => { mjW(k).placeno = danasIso(); zamrzni(k); }); if (kovRed(k).length) formaKoverte(k); },
  nijeplaceno(b) { const k = b.dataset.v; potvrdi({ opis: `Poništavanje isplate za ${zaMj(k)}`, naslov: `Plate za ${zaMj(k)} nisu isplaćene?`, tekst: 'Obračun se otvara za ispravke, a ovaj ostaje sačuvan radi poređenja.', dugme: 'Otvori obračun', iliSifra: true, gotovo() { zatvori(); saVracanjem(`Plate za ${zaMj(k)} opet čekaju isplatu.`, () => { const m = mjW(k); if (m.obracun) (m.raniji = m.raniji || []).push(m.obracun); delete m.obracun; delete m.placeno; }); } }); },
  imenik() { trazimReg = trazimBroj = null; drugaApp().contacts(); },
  javireg(b) { const { id, v } = b.dataset, r = registrator(); if (r.tel) return saljiReg(id, v); if (!r.ime || !N.contacts || JAVNA) return formaRegistrator(id, v); trazimReg = { id, v }; drugaApp().contacts(); },
  novafaktura() { delete S.fakNacrt; otvori(`<div class="f fkn"><div><h2>Nova faktura</h2><p class="m">Prvo dodaj sliku ili PDF fakture.</p></div>${dugmadSlike()}<button data-a="zatvori">Zatvori</button></div>`); },
  fakslika(b) { const v = b.dataset.v, x = fakUpisano(); if (x) S.fakNacrt = x; else delete S.fakNacrt; save(); if (!N || !N.photo) return; const id = 'fak' + noviId(); if (v === 'pdf') drugaApp().pdfPages(id); else drugaApp().photo(id, v === 'kamera'); },
  faknemoj(b) { const x = fakUpisano(); x.slike = x.slike.filter((_, i) => i !== +b.dataset.v); formaFaktura(x); },
  faktura(b) { formaSaljiFakturu(b.dataset.id); },
  fakpogledaj(b) { const f = faktura(b.dataset.id); otvori(`<div class="f"><h2>${esc(nazivFakture(f))}</h2>${f.slike.map((s, i) => `<img class="rac" src="racun/${s}.jpg" alt="Strana ${i + 1}">`).join('')}<button class="pri dno" data-a="faktura" data-id="${f.id}">Nazad</button></div>`); },
  fakizmijeni(b) { const f = faktura(b.dataset.id), o = firma(f); delete S.fakNacrt; formaFaktura({ ...f, naziv: f.firma, kontakt: o.kontakt, tel: o.tel }); },
  brisifakturu(b) { zatvori(); saVracanjem('Faktura je obrisana.', () => { S.fakture = S.fakture.filter(f => f.id !== b.dataset.id); }); },
  faksalji(b) { const f = faktura(b.dataset.id); if (!N || !N.sendPages) return; if (!drugaApp().sendPages('viber', f.slike.join(','), porukaPlatiti(f))) { vani = 0; return toast('Viber nije instaliran na ovom telefonu.'); } izmjena(() => { (f.poslano = f.poslano || {})[b.dataset.v] = danasIso(); }); formaSaljiFakturu(f.id); },
  fakpodsjeti(b) {
    const { id, v } = b.dataset, f = faktura(id), o = platioci()[v];
    const salji = tel => { drugaApp().viberTo(medju(tel), porukaPodsjeti(f)); izmjena(() => { f.podsjeceno = danasIso(); }); formaSaljiFakturu(id); };
    if (o.tel) return salji(o.tel); if (!N.contacts || JAVNA) return formaPlatioci(() => formaSaljiFakturu(id));
    trazimBroj = svi => { const l = svi ? izImenika(o.ime, svi.map(k => ({ ...k, r: rijeci(k.ime) }))).filter(x => x.tacno) : []; if (l.length !== 1) { formaPlatioci(() => formaSaljiFakturu(id)); return greska(`Broj za ${o.ime} nije sigurno nađen. Upiši ga ili ga izaberi iz imenika.`); } izmjena(() => { S.platioci = platioci().map((x, i) => i === +v ? { ...x, tel: l[0].broj } : x); }); salji(l[0].broj); };
    drugaApp().contacts();
  },
  fakplacena(b) { const id = b.dataset.id; izmjena(() => { faktura(id).placeno = danasIso(); }); zvuk('da'); formaJaviFirmi(id); },
  faknijeplacena(b) { izmjena(() => { const f = faktura(b.dataset.id); f.placeno = ''; f.javljeno = ''; if (f.uplate && f.iznos != null && !ostaloDuga(f)) f.uplate.pop(); }); formaSaljiFakturu(b.dataset.id); },
  dugovi: formaDugovi,
  karticafirme(b) { formaKarticaFirme(dugovi()[b.dataset.v].ime); },
  uplata(b) { formaUplata(b.dataset.id); },
  brisiuplatu(b) { const { id, v } = b.dataset; izmjena(() => { faktura(id).uplate.splice(+v, 1); }); formaUplata(id); },
  fakfirmi(b) { formaJaviFirmi(b.dataset.id); },
  platioci(b) { const id = b.dataset.id; formaPlatioci(id ? () => formaSaljiFakturu(id) : null); },
  nadjibroj(b) {
    const f = dlg.querySelector('form'), r = b.dataset.v, ime = f['ime' + r].value.trim(); if (!ime) { f['ime' + r].focus(); return greska('Prvo upiši ime kao u imeniku.'); }
    trazimBroj = svi => { if (!f.isConnected) return; if (!svi) return greska('Pristup kontaktima nije dozvoljen, pa upiši broj sam.'); const l = slicni(ime, svi), k = f.querySelector(`[data-nk="${r}"]`), s = k.querySelector('select'); if (!l.length) { k.hidden = true; return greska(`${ime} nije u imeniku pod tim imenom.`); } greska(''); if (l.length === 1) { k.hidden = true; f['ime' + r].value = l[0].ime; f['tel' + r].value = l[0].broj; return; } k.hidden = false; s.innerHTML = opcija('', '', 'Izaberi broj') + l.map((x, i) => opcija('', String(i), `${x.ime}, ${x.broj}`)).join(''); s.onchange = () => { const x = l[s.value]; if (x) { f['ime' + r].value = x.ime; f['tel' + r].value = x.broj; } }; };
    drugaApp().contacts();
  },
  km: formaKm,
  gps(b) { N.gpsOn(!!b.dataset.v); },
  gpspostavke(b) { drugaApp().gpsSettings(!!b.dataset.v); },
  voznja(b) { const d = danasIso(), i = +b.dataset.v, y = dlg.scrollTop; izmjena(() => { const v = S.voznje = S.voznje || {}, l = v[d] || []; v[d] = l.includes(i) ? l.filter(x => x !== i) : [...l, i]; if (!v[d].length) delete v[d]; }); formaKm(); dlg.scrollTop = y; const e = dlg.querySelector(`[data-f=vz${i}]`); if (e) e.focus({ preventScroll: true }); },
  posta(b) { formaPosta(b.dataset.id); },
  regkome(b) { formaRegistrator(b.dataset.id, ''); },
  regimenik(b) { const f = dlg.querySelector('form'), ime = cistoIme(f.ime.value); if (!ime) { f.ime.focus(); return greska('Upiši ime.'); } izmjena(() => { S.registrator = { ime, tel: '' }; }); trazimReg = { id: b.dataset.id, v: b.dataset.v }; drugaApp().contacts(); },
  zovi(b) { drugaApp().dial(cifre((trazi(b.dataset.id) || radnik(b.dataset.id)).tel)); },
  spavanje: formaSpavanje,
  cijelimjesec(b) { zatvori(); saVracanjem(`${radnik(b.dataset.id).ime}: novo važi za cijeli mjesec.`, () => { delete S.mjeseci[mk(T.y, T.m)].selidbe[b.dataset.id]; }); zvuk('da'); },
  spava(b) { const r = radnik(b.dataset.id); izmjena(() => odDanas(r, () => { if (r.spava) delete r.spava; else r.spava = true; })); zvuk(r.spava ? 'da' : 'ne'); formaSpavanje(); },
  async pdfobroci(b) {
    const k = mk(), l = obrociMjeseca(k), zb = f => String(l.reduce((s, o) => s + f(o), 0)), rest = l.some(o => o.restoran); b.disabled = true;
    try {
      preuzmi(`Gradiliste-dorucci-${k}.pdf`, await PDF.build({ naslov: 'Poručeni doručci', podnaslov: `${naziv(k)}., ${rijec(l.length, 'dan', 'dana', 'dana')}`, glave: rest ? ['Dan', 'Doručaka', 'Posnih', 'U restoranu'] : ['Dan', 'Doručaka', 'Od toga posnih'], kol: rest && [158, 228], poStrani: 31, red: 34, jak: true,
        sati: zb(o => o.uk), iznos: zb(o => o.posni), iznos2: zb(o => o.restoran), napomena: l.some(o => !o.z) ? '* po broju ljudi, nije upisano u aplikaciji' : '',
        redovi: l.map(o => ({ ime: `${o.dan}.${+k.slice(5)}. ${DAN[new Date(k.slice(0, 4), k.slice(5) - 1, o.dan).getDay()].slice(0, rest ? 3 : 20)}`, sati: (o.z ? '' : '* ') + o.uk, iznos: String(o.posni), iznos2: String(o.restoran) })) }), PM);
    } catch (e) { toast('PDF nije napravljen. Pokušaj ponovo.'); }
    b.disabled = false;
  },
  obavVrsta(b) { const k = b.dataset.k; izmjena(() => { const o = S.obavNe = S.obavNe || {}; if (o[k]) delete o[k]; else o[k] = true; if (!Object.keys(o).length) delete S.obavNe; }); },
  obavSve() { izmjena(() => { delete S.obavNe; }); },
  podsjetnik() { N.setReminders(N.reminders() === 'ne'); render(); },
  dozvoli() { drugaApp().notificationSettings(); },
  obavjestenja: formaObavjestenja,
  brisiobav(b) {
    const k = b.dataset.k, li = b.closest('.li'), t = kadVidjeno(k) ?? Date.now(), ime = li.querySelector('.nsl').innerHTML; upisiVidjeno(k, 0); if (!losi) save(); zaSklanjanje.push(k);
    redObavjestenja(li, `<div class="duo who"><span class="g">Obrisano<small>${ime}</small></span><button class="ed" data-a="vratiobav" data-k="${esc(k)}" data-t="${t}" aria-label="Vrati obrisano obavještenje">Vrati</button></div>`);
  },
  vratiobav(b) {
    const k = b.dataset.k, li = b.closest('.li'); upisiVidjeno(k, +b.dataset.t); if (!losi) save();
    const o = obavjestenja().find(x => x.k === k); if (o) redObavjestenja(li, redObav(o)); else li.remove();
  },
  brisiobavjestenja() {
    const l = [...dlg.querySelectorAll('[data-a=brisiobav]')].map(b => b.dataset.k), f = () => { for (const k of l) upisiVidjeno(k, 0); }; zatvori(); mirno(document.body);
    if (losi) { f(); render(); } else saVracanjem('Obavještenja su obrisana.', f); skloni(l);
  },
  porucihtz() { formaPoruciHtz(); },
  vratihtz() { const { id, htz: h } = htzPrije; izmjena(() => { const x = radnik(id); if (h) x.htz = JSON.parse(h); else delete x.htz; }); formaPoruciHtz(); mirno(dlg); },
  htz(b) { formaHtz(b.dataset.id, !!b.dataset.novo); },
  obavijest(b) { const o = obavjestenja().find(x => x.k === b.dataset.k); zatvori(); if (o) o.idi(); else render(); },
  neradi() { N.setDayOff(); zatvori(); render(); toast('U redu. Podsjetnici opet stižu sutra.'); },
  prognoza() { formaPrognoza(); },
  pozivi() { N.allowCalls(); },
  listapoziva() { N.openCalls(); },
  odmor() { formaOdmor(); },
  bezodmora() { zatvori(); saVracanjem('Odmor je uklonjen. Obavještenja opet stižu.', () => { delete S.odmor; }); },
  proba() { N.testReminder(); toast('Poslano. Pogledaj obavještenja na vrhu telefona.'); },
  redovni() { formaRedovni(); },
  pranje(b) { stiklirajPranje(+b.dataset.v); },
  cijenapranja() { if (tab === 'vise') formaCijenaPranja(); else otkljucaj(formaCijenaPranja); },
  tamno(b) { $('#toast').hidden = true; S.tamno = !S.tamno; save(); tema(); b.setAttribute('aria-checked', S.tamno); }, // bez novog ispisa, da započet unos ostane
  novozad() { formaZad({ dan: cur.d }); },
  zad(b) { formaZad(zaduzenja().find(t => t.id === b.dataset.id)); },
  brisizad(b) { zatvori(); saVracanjem('Zaduženje je obrisano.', () => { const m = mjW(); m.zaduzenja = m.zaduzenja.filter(t => t.id !== b.dataset.id); }); },
  racun(b) { racun(b.dataset.id); },
  brisitrosak(b) { obrisiTrosak(b.dataset.id); },
  slikakes() { slikaKes(); },
  novasifra() { novaSifra(() => { render(); toast('Šifra je sačuvana.'); }); },
  privatnost() { otvori('<div class="f"><h2>Privatnost</h2><p>Radnici, sati, troškovi i slike računa ostaju na ovom telefonu. Aplikacija ih ne šalje nama niti bilo kome. Napuste ga samo kad ti sačuvaš ili pošalješ kopiju, tabelu ili poruku, uključiš automatsku kopiju, ili ako tvoj telefon pravi Googleovu rezervnu kopiju aplikacija.</p><p>Podatke brišeš u aplikaciji ili brisanjem same aplikacije. Prije upisa tuđih podataka obavijesti radnike, jer si ti odgovoran za njih.</p><h2>Izvori</h2><p>Karta: © OpenStreetMap contributors i Overture Maps Foundation, licenca ODbL 1.0 (openstreetmap.org/copyright). Fontovi: Arimo, Great Vibes i Montserrat, licenca SIL OFL 1.1.</p><button class="pri" data-a="zatvori">Zatvori</button></div>'); },
  kespomj() { formaKesMjeseci(); },
  novac() { otkljucaj(() => {}, 'Novac'); },
  kesgodina(b) { formaKesMjeseci(b.dataset.v); },
  prikazi() { otkljucaj(() => {}); },
  sakrij: zakljucaj,
  brisisvetroskove: obrisiSveTroskove,
  ekipa() { const [, l] = zadnjaEkipa(); if (!l.length) return; saVracanjem(`Na poslu: ${radnika(l.length)}.`, () => { const m = mjW(); for (const id of l) naPosao(m, cur.d, id); }); zvuk('da'); },
  sklop(b) { const k = b.dataset.k, e = document.getElementById(`sk-${k}`), o = e.hidden; rasklop.set(k, o); e.hidden = !o; b.setAttribute('aria-expanded', o); },
  preuzmiMj() { const ob = obrociMjeseca().reduce((s, o) => s + o.uk, 0); otvori(`<div class="f"><div><h2>Preuzmi ili pošalji</h2><p class="m num">${naziv(mk())}.</p></div><button class="pri" data-a="preuzmiSta" data-v="pdf">PDF za isplatu</button><button data-a="preuzmiSta" data-v="excel">Excel tabela</button>${ob ? `<button data-a="preuzmiSta" data-v="pdfobroci">PDF doručaka (${ob})</button>` : ''}<button data-a="zatvori">Zatvori</button></div>`); },
  preuzmiSta(b) { zatvori(); A[b.dataset.v](b); },
  /* Vodi na radnika kome nešto fali; kad ih je više, svaki sljedeći dodir vodi na narednog */
  vodi(b) {
    const v = b.dataset.v, l = obracun().filter(r => v === 'banka' ? r.banka == null : v === 'sati' ? r.fali : r.satnica == null && r.fiksno == null); if (!l.length) return;
    const r = l[(l.findIndex(x => x.id === vodiZadnji[v]) + 1) % l.length]; vodiZadnji[v] = r.id; rasklop.set(`m-${r.id}`, true); render();
    const e = document.getElementById(`sk-m-${r.id}`).closest('.li'), c = e.querySelector(v === 'banka' ? '[data-a=banka]' : '[data-a=kalendar]'); e.classList.add('naden'); e.scrollIntoView({ block: 'center' }); c.focus({ preventScroll: true });
  },
  svi() { izmjena(() => { const m = mjW(); for (const id in m.spisak) if (!(id in (m.dani[cur.d] || {})) && !(id in (m.fiksno || {}))) naPosao(m, cur.d, id); }); zvuk('da'); },
  novi() { formaRadnik(); },
  kojekartice(b) { traze = !!b.dataset.v; render(); scrollTo(0, 0); },
  novitrazi() { formaTrazi(); },
  urediT(b) { formaTrazi(b.dataset.id); },
  brisiT(b) { zatvori(); saVracanjem(`${trazi(b.dataset.id).ime}: obrisano iz spiska.`, () => { S.traze = S.traze.filter(t => t.id !== b.dataset.id); }); },
  uredi(b) { formaRadnik(b.dataset.id); },
  uspisku(b) {
    const id = b.dataset.id, m = mjW();
    if (!(id in m.spisak)) return izmjena(() => { uMjesec(m, id); });
    if (radio(id)) { const z = zarada(id, mk()); return toast(`${radnik(id).ime} se ne može ukloniti sa spiska. U ovom mjesecu ima ${z.sati ? `${fmt(z.sati)} h` : rijec(z.dan, 'dan', 'dana', 'dana')} rada.`); }
    saVracanjem(`${radnik(id).ime}: uklonjen iz ovog mjeseca.`, () => { delete m.spisak[id]; for (const d in m.dani) saPosla(m, d, id); for (const d in m.obrokF) delete m.obrokF[d][id]; if (m.banka) delete m.banka[id]; if (m.korekcija) delete m.korekcija[id]; if (m.bonus) delete m.bonus[id]; if (m.fiksno) delete m.fiksno[id]; for (const a of S.avansi) if (a.radnik === id) delete a.izmjene[mk()]; });
  },
  brisi(b) {
    const id = b.dataset.id, z = zbir(id), dug = avansi(id).dug, rad = radio(id), ima = rad || z.fali || (mj().bonus || {})[id] || ((mj().banka || {})[id] != null && mj().banka[id] !== ranijaBanka(id)) || id in (mj().fiksno || {}); zatvori();
    saVracanjem(`${radnik(id).ime}: obrisan iz baze.${rad ? ' U ovom mjesecu ostaje na spisku, jer je radio.' : ima ? ' U ovom mjesecu ostaje dok mu ne skineš kvačicu.' : ''}${dug ? ` Duguje avans ${money(dug)} ${S.valuta}.` : ''}`, () => { radnik(id).arhiva = true; if (!ima && S.mjeseci[mk()]) { delete mj().spisak[id]; if (mj().banka) delete mj().banka[id]; } });
  },
  kalendar(b) { kalendar(b.dataset.id); },
  async pdf(b) {
    const k = mk(), l = obracun(k), zb = p => r2(l.reduce((s, r) => s + (r[p] || 0), 0)); b.disabled = true;
    try {
      preuzmi(`Gradiliste-isplata-${k}.pdf`, await PDF.build({ naslov: 'Isplata radnika', glave: dvije() ? ['Ime i prezime', 'Sati', prva(), druga()] : ['Ime i prezime', 'Sati', `Za isplatu (${S.valuta})`], napomena: `Isplata je zaokružena na veći cijeli broj.${zb('bonus') ? ` Uračunati su i bonusi: ${money(zb('bonus'))} ${S.valuta}.` : ''}${zb('prep') && zavrsenMj(k) ? ` Crveno: preplata na banci, ukupno ${money(zb('prep'))} ${S.valuta}.` : ''}`, podnaslov: `${naziv(k)}., ${radnika(l.length)}`, sati: fmt(zb('sati')), iznos: cijeli(zb('isp')), iznos2: cijeli(zb('isp2')),
        redovi: l.map(r => ({ ime: r.ime, sati: r.fiksno != null && !r.sati ? '–' : fmt(r.sati), iznos: r.satnica != null || r.fiksno != null ? cijeli(r.isp) : dvije() ? '' : 'nema satnice', iznos2: r.satnica != null || r.fiksno != null ? cijeli(r.isp2) : 'nema satnice', minus: !!r.prep || (r.satnica == null && r.fiksno == null) })) }), PM);
    } catch (e) { toast('PDF nije napravljen. Pokušaj ponovo.'); }
    b.disabled = false;
  },
  excel() { preuzmi(`Gradiliste-${mk()}.xlsx`, excel(), XM); },
  crtaj, bezslike() { saVracanjem('Crtani potpis je uklonjen.', () => { S.slika = ''; }); },
  kopija() {
    const ime = `Gradiliste-kopija-${T.y}-${p2(T.m + 1)}-${p2(T.d)}`;
    if (N && N.backup) { if (save()) N.backup(ime + (N.kopijaIma && N.kopijaIma() ? '.kopija' : '.zip')); return; }
    preuzmi(ime + '.json', new TextEncoder().encode(JSON.stringify(S)), 'application/json');
  },
  lozinka: formaLozinka,
  bezlozinke(b) { if (!b.dataset.jos) { b.dataset.jos = 1; b.textContent = 'Dodirni još jednom za uklanjanje'; setTimeout(() => { delete b.dataset.jos; b.textContent = 'Ukloni lozinku'; }, 3000); return; } N.kopijaLozinka(''); },
  vratikopiju() {
    if (N) { biraGorivo = false; return drugaApp().pick(); }
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => i.files[0].text().then(self.ucitano); i.click();
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b); });
document.addEventListener('submit', e => {
  const sp = e.target.dataset.sp;
  if (sp) {
    e.preventDefault(); const i = e.target.t, t = i.value.trim().replace(/\s+/g, ' '); i.focus(); if (!t) return;
    if (uSpisku(t, sp)) return toast(`${uSpisku(t, sp)}: već je u spisku.`);
    delete nedodato[e.target.id]; izmjena(() => novoMjesto(t, sp)); return zvuk('da');
  }
  if (e.target.id !== 'novizad') return;
  e.preventDefault(); const i = e.target.t, t = i.value.trim().replace(/\s+/g, ' '); i.focus(); if (!t) return;
  delete nedodato.novizad; izmjena(() => S.zadaci.push({ id: noviId(), tekst: t, dan: iso(T.y, T.m, T.d), uradjeno: '' })); zvuk('da');
});
document.addEventListener('input', e => { const f = e.target.form; if (f && (f.id === 'novizad' || f.dataset.sp)) nedodato[f.id] = e.target.value; });
/* Dodir pusti odsjaj preko dugmeta */
document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('button'); if (b) { b.classList.remove('sjaj'); void b.offsetWidth; b.classList.add('sjaj'); setTimeout(() => b.classList.remove('sjaj'), 600); } }, true);
document.addEventListener('input', e => { if (e.target.id === 'nadjir') { nadjiR = e.target.value; filterR(); } if (e.target.id === 'poztekst') { S.pozdrav = e.target.value; save(); } }); // bez crtanja, da dodir na „Pogledaj“ ne propadne
document.addEventListener('change', e => {
  if (e.target.id === 'potpis') izmjena(() => { S.potpis = e.target.value.trim(); });
  if (e.target.matches('.rms')) { izmjena(() => dodijeli(e.target.dataset.id, { [e.target.dataset.p]: e.target.value })); zvuk('da'); if (dlg.open && dlg.querySelector('.spav')) formaSpavanje(); }
  if (e.target.id === 'valuta') izmjena(() => { S.valuta = e.target.value; });
});
for (const a of ['banka', 'bankaspisak', 'bonus', 'avans', 'noviavans', 'rata', 'brisiavans']) { const f = A[a]; A[a] = b => zamrznut(mk()) ? isplacenMj() : f(b); } // isplaćen mjesec
for (const a of ['uredi', 'preplata', 'banka', 'bankaspisak', 'bonus', 'avans', 'noviavans', 'rata', 'trosak', 'zad', 'racun', 'fakpogledaj', 'fakizmijeni', 'uplata', 'excel', 'pdf']) { const f = A[a]; A[a] = b => otkljucaj(() => f(b)); } // ZAKLJUCANO
for (const a of ['tu', 'skini', 'unos', 'unossvima', 'kisa', 'bezkise', 'bezneradnog', 'svi', 'ekipa', 'koriguj', 'prenesi', 'uspisku']) { const f = A[a]; A[a] = b => zakljucan() ? vecZakljucano() : f(b); } // zaključan mjesec
/* Svako otvaranje aplikacije počinje na početnom ekranu. Izuzeci: nedovršen unos u prozoru i povratak iz Vibera, dijeljenja i sl. */
let izvana = false, otisao = 0;
/* Tastatura smanji ekran: dok se piše duži tekst, polje zauzme mjesto između zaglavlja i tastature, da se vidi šta se piše */
let punaV = innerHeight, sirinaV = innerWidth;
function iznadTastature() {
  if (innerWidth !== sirinaV) { sirinaV = innerWidth; punaV = innerHeight; } punaV = Math.max(punaV, innerHeight);
  const e = document.activeElement, pise = punaV - innerHeight > 120 && e && e.tagName === 'TEXTAREA'; document.body.classList.toggle('pise', !!pise);
  for (const x of document.querySelectorAll('textarea[style]')) if (!pise || x !== e) x.style.height = '';
  if (!pise) return;
  const uD = dlg.contains(e), gore = uD ? 0 : $('header').getBoundingClientRect().height, h = Math.max(72, innerHeight - gore - (uD ? 130 : 116)) + 'px'; if (e.style.height !== h) e.style.height = h;
  const r = e.getBoundingClientRect(), d = r.top - gore - (uD ? 50 : 38); if (Math.abs(d) > 2) (uD ? dlg : window).scrollBy(0, d);
}
addEventListener('resize', iznadTastature); document.addEventListener('focusin', () => setTimeout(iznadTastature, 60)); document.addEventListener('focusout', () => setTimeout(iznadTastature, 60)); document.addEventListener('input', e => { if (e.target.tagName === 'TEXTAREA') iznadTastature(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { sacuvajDanas(); const bilo = vidi && uNovcu; zakljucaj(); izvana = Date.now() - vani < 10000; otisao = izvana && bilo ? Date.now() : 0; vani = 0; return; }
  if (otisao && uNovcu && Date.now() - otisao < 300000) { vidi = true; render(); } otisao = 0; // slanje na Viber ili slikanje iz kartice Novac: ne traži se ponovo otisak
  ocistiZadatke();
  const bio = isT(), zad = $('#novizad'), obav = izObav; T = danas(); izObav = false; zapamtiProsle(); pratiGorivo(); pratiVezu(); pratiBeton();
  if ((dlg.open && dlg.querySelector('form,canvas')) || (zad && zad.t.value.trim())) return;
  if (obav && performance.now() - obav < 5000) return; // dodir na obavještenje je već otvorio svoju karticu
  if (izvana) { if (bio && !isT()) { cur = { ...T }; render(); } if (dlg.open && dlg.querySelector('.obav')) formaObavjestenja(); return; }
  zatvori(); cur = { ...T }; tab = 'pocetna'; render(); scrollTo(0, 0); pozdrav();
});
/* Kad dođe vrijeme za kišni dan ili sate, otvoren ekran se sam promijeni */
const kojeDoba = () => [nudiSate(), nudiKisu()].join();
setInterval(() => { ocistiZadatke(); if (!document.hidden) { osvjeziZvonce(); pratiVezu(); pratiBeton(); } if (tab === 'pocetna' && !dlg.open && !document.hidden) { T = danas(); if (vPocetna() !== pocetnaSad) render(); } if (tab !== 'dan' || dlg.open || document.hidden) return; const x = kojeDoba(); if (x !== doba) render(); }, 20000);
self.nazad = () => { if (dlg.open) { zatvori(); return true; } if (tab === 'spisak' && traze) { traze = false; render(); scrollTo(0, 0); return true; } if (tab === 'info' && infoNazad()) return true; if (tab !== 'pocetna') { tab = 'pocetna'; render(); scrollTo(0, 0); return true; } return false; };
const nacrt = S.nacrt; if (nacrt && /^\d{4}-\d\d$/.test(nacrt.k)) { cur = { y: +nacrt.k.slice(0, 4), m: nacrt.k.slice(5) - 1, d: 1 }; if (mk() === mk(T.y, T.m)) cur.d = T.d; tab = 'troskovi'; }
if (N && N.pozadina) { // Pozadina.java: aplikacija nije otvorena, pa se samo upiše novo gorivo i javi ko je prešao predviđeno
  zapamtiProsle(); self.vezaStiglo(200, N.pozadina()); if (N.pozadinaB) self.betonStiglo(200, N.pozadinaB()); const kraj = () => racunaKm ? setTimeout(kraj, 300) : N.gotovo(); kraj();
} else {
  if (!S.bankaIde && !losi) { // jednom, za mjesece započete prije nego što se iznos za banku počeo prenositi
    for (const k of Object.keys(S.mjeseci).filter(k => k >= mk(T.y, T.m)).sort()) for (const id in S.mjeseci[k].spisak) nosiBanku(id, k);
    S.bankaIde = true; save();
  }
  if (!losi && !S.dnOd && !JAVNA) { S.dnOd = danasIso(); save(); }
  if (!losi && zamrzniStare()) save();
  zapisiVrijeme(); ocistiZadatke(); render(); if (!nacrt) pozdrav();
  if (tab === 'troskovi') formaTrosak(nacrt.t);
  /* Slike koje više ničemu ne pripadaju Android briše tek poslije 30 dana */
  if (N && N.cleanPhotos && !losi) N.cleanPhotos([...Object.values(S.mjeseci).flatMap(m => m.troskovi || []), nacrt ? nacrt.t : {}].map(t => t.slika).concat([...(S.fakture || []), S.fakNacrt || {}].flatMap(f => f.slike || []), slikeEvidencije()).filter(Boolean).join(','));
  /* Teži poslovi čekaju da prođe pozdrav */
  const poslije = () => { zapamtiProsle(); pratiGorivo(); pratiVezu(); pratiBeton(); }; if ($('#pozdrav')) setTimeout(poslije, 2600); else poslije();
  if (losi) toast('Sačuvani podaci se ne mogu pročitati. Učitaj rezervnu kopiju u kartici sa zupčanikom.');
}
