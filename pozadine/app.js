// Ekran podešavanja. Šta koje polje u cfg znači, piše na vrhu Mjenjac.java.
const $ = (s, o = document) => o.querySelector(s), $$ = (s, o = document) => [...o.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const DANI = ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned'], MJ = ['Jan', 'Feb', 'Mar', 'Apr', 'Maj', 'Jun', 'Jul', 'Avg', 'Sep', 'Okt', 'Nov', 'Dec'];
const OTK = [[0, 'Ne'], [1, 'Svaki put'], [2, 'Svaki 2. put'], [3, 'Svaki 3. put'], [5, 'Svaki 5. put'], [10, 'Svaki 10. put'], [20, 'Svaki 20. put']];
const VR = [[0, 'Ne'], [1, '1 minuta'], [5, '5 minuta'], [15, '15 minuta'], [30, '30 minuta'], [60, '1 sat'], [180, '3 sata'], [360, '6 sati'], [720, '12 sati'], [-1, 'Jednom dnevno']];
const RED = [['random', 'Nasumično'], ['new', 'Od najnovije'], ['old', 'Od najstarije'], ['name', 'Po imenu']];
const KADAR = [['fill', 'Popuni ekran'], ['whole', 'Cijela slika'], ['auto', 'Automatski']];
let S, C, F = null, slika = 0, otvoren = null; // stanje, podešavanja, folderi, broj pregleda, otvoreni list

const citaj = () => { S = JSON.parse(Native.stanje()); C = S.cfg; C.albums ||= []; C.rules ||= []; };
const opcije = (o, v) => o.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${t}</option>`).join('');
const broj = (n, j, d, p) => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? j : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? d : p);
const sat = m => String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const umin = s => { const [a, b] = s.split(':'); return a * 60 + +b; };
const folder = id => (F || []).find(f => f.id === id);
let ceka;
const sacuvaj = (odmah = true) => { clearTimeout(ceka); ceka = setTimeout(() => { ceka = 0; Native.sacuvaj(JSON.stringify(C)); }, odmah ? 0 : 250); };

function karta(f, izabran) {
  return `<button class="f" data-f="${esc(f.id)}"${izabran == null ? '' : ` aria-pressed="${izabran}"`}><i><img loading="lazy" alt="" src="mala/${f.cover}"></i><b>${esc(f.name)}</b><span class="mut">${broj(f.count, 'slika', 'slike', 'slika')}</span></button>`;
}
function opis(r) {
  const o = [];
  if (r.from != null) o.push(sat(r.from) + ' do ' + sat(r.to));
  if (r.days?.length) { const d = r.days.join(''); o.push(d === '12345' ? 'radnim danom' : d === '67' ? 'vikendom' : r.days.map(x => DANI[x - 1]).join(', ')); }
  if (r.months?.length) o.push(r.months.map(x => MJ[x - 1]).join(', '));
  if (r.power) o.push(r.power === 'low' ? 'slaba baterija' : 'dok se puni');
  if (r.theme) o.push(r.theme === 'dark' ? 'tamna tema' : 'svijetla tema');
  return o.join(' · ') || 'uvijek';
}
const prekidac = (k, naslov, op) => `<label class="red"><span>${naslov}<small>${op}</small></span><input type="checkbox" class="sw" role="switch" data-k="${k}"${C[k] ? ' checked' : ''}></label>`;
const izbor = (k, naslov, op, o) => `<label class="red"><span>${naslov}<small>${op}</small></span><select data-k="${k}">${opcije(o, C[k])}</select></label>`;
const klizac = (k, naslov) => `<label class="red"><span>${naslov}</span><input type="range" min="0" max="${k === 'dim' ? 80 : 100}" step="5" data-k="${k}" value="${C[k] || 0}"></label>`;

function crtaj() {
  const ima = S.access !== 'ne', izabrani = C.albums.map(folder).filter(Boolean);
  const pravilo = C.rules.find(r => r.id === S.rule);
  let vrh = '';
  if (!ima) vrh = `<div class="poz"><b>Treba dozvola za slike</b>Bez nje aplikacija ne vidi foldere u galeriji. Slike ostaju na telefonu: aplikacija nema pristup internetu.<button class="btn gl" data-a="dozvola">Dozvoli pristup slikama</button></div>`;
  else if (S.access === 'dio') vrh = `<div class="poz"><b>Vide se samo odabrane slike</b>Da rade cijeli folderi i slike koje tek dodaš, izaberi „Dozvoli sve“.<button class="btn gl" data-a="dozvola">Promijeni dozvolu</button></div>`;
  else if (!S.active && S.current >= 0) vrh = `<div class="poz"><b>Još nije postavljena</b>Na sljedećem ekranu dodirni „Postavi pozadinu“.<button class="btn gl" data-a="postavi">Postavi kao pozadinu</button></div>`;
  const y = scrollY;
  $('#m').innerHTML = `<h1>Pozadine</h1>${vrh}
  <section class="hero"><button class="tel" data-a="otvori" aria-label="Otvori sliku u galeriji" style="aspect-ratio:${S.ratio}"${S.current < 0 ? ' disabled' : ''}>${S.current < 0 ? '' : `<img alt="Trenutna pozadina" src="trenutna?${slika}">`}</button>
  <div class="kom"><button class="btn" data-a="sljedeca"${S.current < 0 ? ' disabled' : ''}>Sljedeća slika</button>
  <button class="btn" data-a="prethodna"${S.prev ? '' : ' disabled'}>Prethodna</button>
  <button class="btn${S.pinned ? ' on' : ''}" data-a="zadrzi" aria-pressed="${S.pinned}"${S.current < 0 ? ' disabled' : ''}>${S.pinned ? 'Zadržana ✓' : 'Zadrži ovu'}</button>
  <button class="btn" data-a="izbaci"${S.current < 0 ? ' disabled' : ''}>Ne prikazuj više</button>
  <p class="mut info">${S.current < 0 ? (ima ? 'Izaberi folder, pa će se ovdje pojaviti slika.' : '') : S.pinned ? 'Slika se ne mijenja dok je zadržana.' : pravilo ? 'Sada važi pravilo: ' + esc(pravilo.name || opis(pravilo)) : ''}</p></div></section>

  <h2>Folderi</h2>${ima ? (F === null && C.albums.length ? '<p class="mut">Učitavam foldere…</p>' : `<div class="fol">${izabrani.map(f => karta(f)).join('')}<button class="dod" data-a="folderi">${C.albums.length ? 'Dodaj ili ukloni' : 'Izaberi foldere'}</button></div>`) : '<p class="mut">Folderi se vide poslije dozvole.</p>'}

  <h2>Kada se slika mijenja</h2><div class="card">
  ${izbor('unlock', 'Kad otključaš telefon', 'Nova slika se pojavi pred tobom', OTK)}
  ${izbor('every', 'Kad prođe vrijeme', 'Mijenja se kad se pozadina sljedeći put vidi', VR)}
  ${prekidac('off', 'Kad se ekran ugasi', 'Nova slika te čeka već na zaključanom ekranu')}
  ${prekidac('home', 'Kad se vratiš na početni ekran', 'Poslije svake zatvorene aplikacije')}
  ${prekidac('tap', 'Dvostruki dodir', 'Na prazno mjesto na početnom ekranu')}</div>

  <h2>Posebna pravila</h2><p class="mut" style="margin:-4px 0 10px">Drugi folderi u određeno vrijeme, danom, na punjaču… Ako važi više pravila, koristi se ono koje je više na spisku.</p>
  <div class="card">${C.rules.map((r, i) => `<div class="red"><span data-p="${i}" role="button" tabindex="0">${esc(r.name || r.albums.map(a => folder(a)?.name).filter(Boolean).join(', ') || 'Pravilo')}<small>${esc(opis(r))}</small></span><input type="checkbox" class="sw" role="switch" aria-label="Uključeno" data-on="${i}"${r.on !== false ? ' checked' : ''}></div>`).join('')}
  <button class="red" data-a="pravilo" style="color:var(--acc);font-weight:500"${ima ? '' : ' disabled'}><span>Dodaj pravilo</span></button></div>

  <h2>Slike</h2><div class="card">
  ${izbor('order', 'Redoslijed', 'Nasumično ne ponavlja sliku dok sve ne prođu', RED)}
  ${izbor('fit', 'Kadar', 'Automatski: cijela slika ako bi se odsjeklo više od pola', KADAR)}
  ${prekidac('upright', 'Samo uspravne slike', 'Preskače položene')}
  ${prekidac('parallax', 'Pomjeranje', 'Slika klizi dok listaš početne ekrane, ako to telefon podržava')}
  ${prekidac('fade', 'Blago pretapanje', 'Između stare i nove slike')}
  ${prekidac('colors', 'Boje telefona prate sliku', 'Ikone i meniji uzimaju boje iz slike (Android 12 i noviji)')}
  ${klizac('dim', 'Zatamni')}${klizac('blur', 'Zamuti')}
  ${S.removed ? `<button class="red" data-a="vrati"><span>Vrati izbačene slike<small>Sada ih je izbačeno ${S.removed}</small></span></button>` : ''}</div>
  <p class="mut" style="margin-top:22px">Dugme „Sljedeća pozadina“ možeš dodati i među brze prekidače, tamo gdje su Wi-Fi i Bluetooth.</p>`;
  scrollTo(0, y);
}

// Poziva ih Java
function osvjezi(sve) {
  if (sve) Native.folderi();
  if (ceka) return; // upravo se čuva; poslije toga Java opet javlja
  citaj(); slika++; crtaj();
}
function stigliFolderi(f) { F = f; crtaj(); if (otvoren?.osvjezi) otvoren.osvjezi(); }
function nazad() { if (!otvoren) return false; const o = otvoren; zatvori(); o.nazad?.(); return true; }

function zatvori() { otvoren = null; $('#l').hidden = true; $('#l').innerHTML = ''; document.body.style.overflow = ''; }
function otvori(naslov, tijelo, dugme, gotovo, jos = {}) {
  otvoren = jos;
  const l = $('#l');
  l.innerHTML = `<div><div class="vrh"><h1>${naslov}</h1><button class="btn" data-z>Odustani</button><button class="btn gl" data-g>${dugme}</button></div>${tijelo}</div>`;
  l.hidden = false; l.scrollTop = 0; document.body.style.overflow = 'hidden';
  $('[data-z]', l).onclick = nazad;
  $('[data-g]', l).onclick = gotovo;
}

function biraj(izabrani, gotovo, nazadNa) {
  const sad = new Set(izabrani), crt = () => {
    $('#l .tu').innerHTML = F === null ? '<p class="mut">Učitavam foldere…</p>' : F.length ? `<div class="fol">${F.map(f => karta(f, sad.has(f.id))).join('')}</div>` : '<p class="mut">U galeriji nema slika.</p>';
  };
  // folder koji je u međuvremenu nestao iz galerije ispada iz izbora
  otvori('Izaberi foldere', '<div class="tu"></div>', 'Gotovo', () => { const r = F === null ? izabrani : F.filter(f => sad.has(f.id)).map(f => f.id); zatvori(); gotovo(r); }, { osvjezi: crt, nazad: nazadNa });
  crt();
  $('#l .tu').onclick = e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    const id = b.dataset.f; sad.has(id) ? sad.delete(id) : sad.add(id);
    b.setAttribute('aria-pressed', sad.has(id));
  };
}

function uredi(i, r) {
  const novo = i < 0;
  r ||= novo ? { id: 'p' + Date.now(), name: '', on: true, albums: [] } : JSON.parse(JSON.stringify(C.rules[i]));
  const cip = (ime, o, v) => `<div class="cip" data-c="${ime}">${o.map(([k, t]) => `<button data-v="${k}" aria-pressed="${[].concat(v ?? []).map(String).includes(String(k))}">${t}</button>`).join('')}</div>`;
  otvori(novo ? 'Novo pravilo' : 'Pravilo', `<input type="text" id="ime" maxlength="40" placeholder="Ime, npr. Noć ili Vikend" aria-label="Ime pravila" value="${esc(r.name)}">
  <h2>Folderi za ovo pravilo</h2><div class="fol">${r.albums.map(folder).filter(Boolean).map(f => karta(f)).join('')}<button class="dod" id="fol">${r.albums.length ? 'Dodaj ili ukloni' : 'Izaberi foldere'}</button></div>
  <p id="gr" class="mut" role="alert" style="margin-top:8px"></p>
  <h2>Doba dana</h2><div class="card"><label class="red"><span>Samo u određeno vrijeme</span><input type="checkbox" class="sw" role="switch" id="vr"${r.from != null ? ' checked' : ''}></label></div>
  <div class="vr" id="vrs" style="margin-top:10px"${r.from != null ? '' : ' hidden'}><input type="time" id="od" aria-label="Od" value="${sat(r.from ?? 1320)}"> do <input type="time" id="do" aria-label="Do" value="${sat(r.to ?? 420)}"></div>
  <h2>Dani</h2>${cip('days', DANI.map((d, n) => [n + 1, d]), r.days)}
  <h2>Mjeseci</h2>${cip('months', MJ.map((d, n) => [n + 1, d]), r.months)}
  <h2>Baterija</h2>${cip('power', [['charging', 'Dok se puni'], ['low', 'Ispod 20 %']], r.power)}
  <h2>Tema telefona</h2>${cip('theme', [['light', 'Svijetla'], ['dark', 'Tamna']], r.theme)}
  <p class="mut" style="margin-top:14px">Što ne izabereš, ne uzima se u obzir. Izabrano mora važiti sve zajedno.</p>
  ${novo ? '' : `<div class="cip" style="margin-top:22px">${i ? '<button id="gore">Pomjeri na vrh</button>' : ''}<button id="brisi">Obriši pravilo</button></div>`}`, 'Sačuvaj', () => {
    uzmi();
    if (!r.albums.length) { $('#gr').textContent = 'Izaberi bar jedan folder.'; $('#gr').scrollIntoView({ block: 'center' }); return; }
    novo ? C.rules.push(r) : C.rules[i] = r;
    kraj();
  });
  const kraj = () => { zatvori(); sacuvaj(); crtaj(); };
  const uzmi = () => {
    r.name = $('#ime').value.trim();
    delete r.from; delete r.to;
    if ($('#vr').checked && $('#od').value && $('#do').value) { r.from = umin($('#od').value); r.to = umin($('#do').value); }
    for (const c of $$('#l [data-c]')) {
      const v = $$('[aria-pressed=true]', c).map(b => b.dataset.v), k = c.dataset.c;
      if (k === 'days' || k === 'months') r[k] = v.map(Number); else r[k] = v[0] || '';
    }
  };
  $('#vr').onchange = e => $('#vrs').hidden = !e.target.checked;
  $('#fol').onclick = () => { uzmi(); biraj(r.albums, a => { r.albums = a; uredi(i, r); }, () => uredi(i, r)); };
  for (const c of $$('#l [data-c]')) c.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const da = b.getAttribute('aria-pressed') !== 'true';
    if (c.dataset.c === 'power' || c.dataset.c === 'theme') $$('button', c).forEach(x => x.setAttribute('aria-pressed', false));
    b.setAttribute('aria-pressed', da);
  };
  if ($('#brisi')) $('#brisi').onclick = () => { C.rules.splice(i, 1); kraj(); };
  if ($('#gore')) $('#gore').onclick = () => { uzmi(); if (!r.albums.length) return; C.rules.splice(i, 1); C.rules.unshift(r); kraj(); };
}

const RADNJE = {
  dozvola: () => Native.dozvola(), postavi: () => Native.postavi(), otvori: () => Native.otvori(),
  sljedeca: () => Native.sljedeca(), prethodna: () => Native.prethodna(), zadrzi: () => Native.zadrzi(!S.pinned),
  izbaci: () => Native.izbaci(), vrati: () => Native.vratiIzbacene(),
  folderi: () => biraj(C.albums, a => { C.albums = a; sacuvaj(); crtaj(); }), pravilo: () => uredi(-1)
};
$('#m').onclick = e => {
  const a = e.target.closest('[data-a]'), p = e.target.closest('[data-p]');
  if (a) RADNJE[a.dataset.a](); else if (p) uredi(+p.dataset.p); else if (e.target.closest('[data-f]')) RADNJE.folderi();
};
$('#m').onkeydown = e => { if (e.key === 'Enter' && e.target.dataset.p) uredi(+e.target.dataset.p); };
$('#m').onchange = e => {
  const d = e.target.dataset, x = e.target;
  if (d.on != null) C.rules[d.on].on = x.checked;
  else if (!d.k) return;
  else C[d.k] = x.type === 'checkbox' ? x.checked : d.k === 'order' || d.k === 'fit' ? x.value : +x.value;
  sacuvaj(false);
};
citaj(); crtaj(); Native.folderi();
