'use strict';
/* Metar: dužina predmeta sa slike. Kartica ili list poznate veličine na istoj podlozi daje ravan i mjeru (racun.js), a ovdje su ekran i dodiri.
   Stanje: sl = { w, h, c: platno sa slikom, d, mala, primjer }, q = uglovi kartice na slici, linije = [{ a, b }], tacka = prvi kraj dok se čeka drugi. */
{
const $ = i => document.getElementById(i), N = window.Native || null, KEY = 'metar', NAJ = 3000;
const platno = $('c'), g = platno.getContext('2d'), polje = $('polje'), dlg = $('dlg');
const MJERE = { kartica: [85.6, 53.98], a4: [297, 210] };
let sl = null, q = null, okreni = false, linije = [], tacka = null, izb = -1, rucka = null, obrisana = null, dio = 'ref', P = { z: 1, x: 0, y: 0 }, R = null, povlaci = false;
let post = { v: 'kartica', sir: '', vis: '' };
try { Object.assign(post, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* bez zapamćenih postavki */ }
const pamti = () => { try { localStorage.setItem(KEY, JSON.stringify(post)); } catch (e) { /* nije bitno */ } };
const broj = t => { const n = parseFloat(String(t).replace(',', '.')); return n > 0 && n < 10000 ? n * 10 : 0; };
function mjera() { if (MJERE[post.v]) return MJERE[post.v]; const a = broj(post.sir), b = broj(post.vis); return a && b ? [Math.max(a, b), Math.min(a, b)] : null; }
const zarez = (n, d) => n.toFixed(d).replace('.', ',');
const pise = mm => !isFinite(mm) ? '?' : mm < 1000 ? zarez(mm / 10, 1) + ' cm' : zarez(mm / 1000, mm < 10000 ? 3 : 2) + ' m';
const pisiGresku = mm => mm < 100 ? zarez(Math.max(.1, Math.ceil(mm) / 10), 1) + ' cm' : zarez(mm / 1000, 2) + ' m';

/* --- Slika --- */
function postavi(c, primjer) {
  const x = c.getContext('2d', { willReadFrequently: true }), m = document.createElement('canvas'), k = Math.min(1, 520 / Math.max(c.width, c.height));
  m.width = Math.round(c.width * k); m.height = Math.round(c.height * k);
  const mx = m.getContext('2d', { willReadFrequently: true }); mx.imageSmoothingQuality = 'high'; mx.drawImage(c, 0, 0, m.width, m.height);
  sl = { w: c.width, h: c.height, c, primjer, d: x.getImageData(0, 0, c.width, c.height).data, mala: { w: m.width, h: m.height, d: mx.getImageData(0, 0, m.width, m.height).data } };
  q = null; okreni = false; linije = []; tacka = null; izb = -1; rucka = null; obrisana = null; dio = 'ref'; $('poruka').textContent = '';
  uklopi();
}
async function ucitaj(url, poslije) {
  let ziza = 0; try { ziza = Racun.ziza(await (await fetch(url)).arrayBuffer()); } catch (e) { /* bez podataka o objektivu */ }
  const i = new Image();
  i.onload = () => {
    const k = Math.min(1, NAJ / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height);
    if (sl.primjer) post.v = zapamceno; // primjer je uvijek s karticom
    postavi(c, false); sl.ziza = ziza; osvjezi(); if (poslije) poslije();
  };
  i.onerror = () => { $('poruka').textContent = 'Ova slika se ne može otvoriti. Probaj drugu, u formatu JPG ili PNG.'; if (poslije) poslije(); };
  i.src = url;
}
for (const id of ['kam', 'gal']) $(id).onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const u = URL.createObjectURL(f); ucitaj(u, () => URL.revokeObjectURL(u)); };
/* Telefon je ugasio aplikaciju dok je kamera bila otvorena: slika je ipak snimljena */
self.snimljeno = () => ucitaj('kamera.jpg?' + Date.now());

/* --- Pogled: piksel slike * z + pomak = piksel ekrana --- */
const sirina = () => polje.clientWidth, visina = () => polje.clientHeight, najmanje = () => Math.min(sirina() / sl.w, visina() / sl.h);
function uklopi() { P.z = najmanje(); ogradi(); }
function ogradi() {
  P.z = Math.min(Math.max(P.z, najmanje()), 12);
  const o = (p, v, s) => s <= v ? (v - s) / 2 : Math.min(v * .4, Math.max(v * .6 - s, p));
  P.x = o(P.x, sirina(), sl.w * P.z); P.y = o(P.y, visina(), sl.h * P.z);
}
function uvecaj(x, y, k) { const z = P.z; P.z = Math.min(Math.max(z * k, najmanje()), 12); k = P.z / z; P.x = x - (x - P.x) * k; P.y = y - (y - P.y) * k; ogradi(); }
const ek = p => [p[0] * P.z + P.x, p[1] * P.z + P.y], us = p => [(p[0] - P.x) / P.z, (p[1] - P.y) / P.z];
const usl = p => [Math.min(sl.w, Math.max(0, p[0])), Math.min(sl.h, Math.max(0, p[1]))];

/* --- Crtanje; x je platno, e prevodi sa slike na njega, k je debljina --- */
function crta(x, t, boja, d) { x.beginPath(); t.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.lineWidth = d; x.strokeStyle = boja; x.stroke(); }
function natpis(x, t, p, k, boja, slova) {
  x.font = `700 ${17 * k}px Barlow, Arial, sans-serif`; const w = x.measureText(t).width + 16 * k, h = 27 * k;
  const X = Math.min(Math.max(p[0], w / 2 + 3), x.canvas.width / (x === g ? devicePixelRatio : 1) - w / 2 - 3);
  x.fillStyle = boja; x.beginPath(); x.roundRect(X - w / 2, p[1] - h / 2, w, h, 4 * k); x.fill();
  x.fillStyle = slova; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, X, p[1] + k);
}
function oznake(x, e, k, zaSlanje) {
  x.lineJoin = x.lineCap = 'round';
  if (q) {
    const u = Racun.poredaj(q).map(e), z = [...u, u[0]], sr = Racun.sredina(u), m = mjera();
    crta(x, z, '#1d1a12', 4.5 * k); crta(x, z, R ? '#fffdf3' : '#ff5a4d', 2 * k);
    if (dio === 'ref' && R && m) for (const i of [0, 1]) {
      const a = u[i], b = u[i + 1], s = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Racun.razmak(s, sr) || 1;
      natpis(x, pise((i === 0) === R.prva ? m[0] : m[1]), [s[0] + (s[0] - sr[0]) / L * 30 * k, s[1] + (s[1] - sr[1]) / L * 24 * k], k, '#fffdf3', '#1d1a12');
    }
    if (dio === 'ref' && !zaSlanje) q.map(e).forEach((p, i) => hvat(x, p, k, rucka?.t === 'q' && rucka.i === i));
  }
  if (dio === 'mj') {
    linije.forEach((l, i) => {
      const a = e(l.a), b = e(l.b), L = Racun.razmak(a, b) || 1, n = [(a[1] - b[1]) / L * 11 * k, (b[0] - a[0]) / L * 11 * k], boja = i === izb && !zaSlanje ? '#ff3b30' : '#ffd21f';
      const dij = [[a, b], ...[a, b].map(p => [[p[0] - n[0], p[1] - n[1]], [p[0] + n[0], p[1] + n[1]]])];
      for (const t of dij) crta(x, t, '#1d1a12', 6 * k); for (const t of dij) crta(x, t, boja, 3 * k);
      if (i === izb && !zaSlanje) for (const [s, p] of [['a', a], ['b', b]]) hvat(x, p, k, rucka?.t === s);
    });
    linije.forEach((l, i) => {
      const a = e(l.a), b = e(l.b), od = Math.abs(b[0] - a[0]) < Math.abs(b[1] - a[1]) ? 0 : 24 * k, j = i === izb && !zaSlanje;
      natpis(x, pise(l.mm), [(a[0] + b[0]) / 2 + (od ? 0 : 54 * k), (a[1] + b[1]) / 2 - od], k, j ? '#c3161c' : '#ffd21f', j ? '#fff' : '#1d1a12');
    });
    if (tacka && !zaSlanje) hvat(x, e(tacka), k, true);
  }
}
function hvat(x, p, k, jak) {
  x.beginPath(); x.arc(...p, 11 * k, 0, 7); x.lineWidth = 5 * k; x.strokeStyle = '#1d1a12'; x.stroke(); x.lineWidth = 2.5 * k; x.strokeStyle = jak ? '#ff3b30' : '#ffd21f'; x.stroke();
  x.beginPath(); x.arc(...p, 1.8 * k, 0, 7); x.fillStyle = jak ? '#ff3b30' : '#ffd21f'; x.fill();
}
function tackaRucke() { return !rucka ? null : rucka.t === 'q' ? q?.[rucka.i] : linije[izb]?.[rucka.t]; }
function lupa(p) {
  const s = ek(p), r = Math.min(66, visina() * .24), X = s[0] < sirina() / 2 ? sirina() - r - 12 : r + 12, Y = r + 12, z = Math.max(P.z * 3, 1.5);
  g.save(); g.beginPath(); g.arc(X, Y, r, 0, 7); g.fillStyle = '#1f2426'; g.fill(); g.save(); g.clip();
  g.imageSmoothingEnabled = z < 3; g.drawImage(sl.c, X - p[0] * z, Y - p[1] * z, sl.w * z, sl.h * z); g.imageSmoothingEnabled = true;
  for (const [b, d] of [['#1d1a12', 3.5], ['#ffd21f', 1.5]]) for (const [a, c] of [[6, r], [-6, -r]]) { crta(g, [[X + a, Y], [X + c, Y]], b, d); crta(g, [[X, Y + a], [X, Y + c]], b, d); }
  g.restore(); g.lineWidth = 4; g.strokeStyle = '#ffd21f'; g.stroke(); g.restore();
}
let ceka = 0;
function crtaj() { if (!ceka) ceka = requestAnimationFrame(() => {
  ceka = 0; if (!sl) return;
  const d = devicePixelRatio || 1, w = Math.round(sirina() * d), h = Math.round(visina() * d);
  if (platno.width !== w || platno.height !== h) { platno.width = w; platno.height = h; }
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high'; g.drawImage(sl.c, P.x, P.y, sl.w * P.z, sl.h * P.z);
  oznake(g, ek, 1, false);
  const t = tackaRucke(); if (povlaci && t) lupa(t);
}); }

/* --- Račun i donji dio ekrana --- */
function racunaj() {
  const m = mjera(); R = q && m ? Racun.ravan(q, m[0], m[1], sl, okreni) : null;
  for (const l of linije) { l.mm = R ? Racun.duzina(R, l.a, l.b) : NaN; l.gr = R ? Racun.greska(R, l.a, l.b, sl) : NaN; }
}
const CIME = { kartica: 'karticu', a4: 'list', drugo: 'predmet poznate veličine' };
function osvjezi() {
  racunaj();
  const ref = dio === 'ref', m = mjera();
  $('p-ref').hidden = !ref; $('p-mj').hidden = ref; $('nova').hidden = ref && !!q && !sl.primjer; if (N?.uzivo) $('uzivo').hidden = $('nova').hidden;
  $('oznaka').hidden = !sl.primjer; $('oznaka').textContent = 'Primjer: ključ od 18 cm';
  $('v-' + post.v).checked = true; $('mjera2').hidden = post.v !== 'drugo';
  $('uputa').textContent = !m ? 'Upiši obje strane, na primjer pločicu 60 × 60.' : !q ? `Dodirni ${CIME[post.v]} na slici.` : !R ? 'Uglovi su se ukrstili. Povuci ih na četiri ugla.' : 'Povuci uglove tamo gdje bi se ivice sastale. Ako su brojke na pogrešnim stranama, zamijeni strane.';
  $('okreni').hidden = !R || m[0] === m[1]; $('dalje').hidden = !R;
  if (!ref) {
    const l = linije[izb];
    $('broj').hidden = $('brisi').hidden = !l;
    if (l) { const s = document.createElement('small'); s.textContent = '± ' + pisiGresku(l.gr); $('broj').textContent = pise(l.mm).replace(' ', '\u00a0') + ' '; if (isFinite(l.mm)) $('broj').append(s); }
    $('savjet').textContent = tacka ? 'Sad dodirni drugi kraj.' : !linije.length ? 'Dodirni jedan kraj predmeta, pa drugi.' : l && !isFinite(l.mm) ? 'Ova tačka je predaleko iza kartice i ne može se izmjeriti.' : l && sl.ziza && sl.ziza < 20 ? 'Slikano ultraširokom kamerom. Ona krivi ivice slike, pa drži predmet bliže sredini.' : l && l.gr > l.mm * .05 ? 'Procjena je gruba. Veći list ili slika izbliza dala bi tačniju mjeru.' : 'Povuci krajeve da popraviš, ili dodirni dvije nove tačke.';
    $('mjere').hidden = linije.length < 2;
    $('mjere').replaceChildren(...linije.map((l, i) => { const b = document.createElement('button'); b.textContent = pise(l.mm); b.setAttribute('aria-pressed', i === izb); b.onclick = () => { izb = i; tacka = rucka = null; osvjezi(); }; return b; }));
    $('vrati').hidden = !obrisana; $('posalji').hidden = !N || !linije.length;
  }
  crtaj();
}
document.querySelectorAll('[name=v]').forEach(r => r.onchange = () => { post.v = r.value; pamti(); osvjezi(); });
for (const i of ['sir', 'vis']) { $(i).value = post[i]; $(i).oninput = e => { post[i] = e.target.value; pamti(); osvjezi(); }; }
$('okreni').onclick = () => { okreni = !okreni; osvjezi(); };
$('dalje').onclick = () => { dio = 'mj'; rucka = null; osvjezi(); };
$('nazad').onclick = () => { dio = 'ref'; tacka = rucka = null; osvjezi(); };
$('brisi').onclick = () => { obrisana = linije.splice(izb, 1)[0]; izb = linije.length - 1; rucka = null; osvjezi(); };
$('vrati').onclick = () => { linije.push(obrisana); obrisana = null; izb = linije.length - 1; osvjezi(); };
$('kako').onclick = () => dlg.showModal(); $('zatvori').onclick = () => dlg.close();
if (N?.uzivo) { $('uzivo').hidden = $('o-uzivo').hidden = false; $('u-duz').onclick = () => N.uzivo(false); $('u-dalj').onclick = () => N.uzivo(true); }
$('posalji').onclick = () => {
  const c = document.createElement('canvas'); c.width = sl.w; c.height = sl.h; const x = c.getContext('2d'); x.drawImage(sl.c, 0, 0);
  oznake(x, p => p, Math.max(sl.w, sl.h) / 800, true); N.podijeli(c.toDataURL('image/jpeg', .88).split(',')[1]);
};
self.nazad = () => { if (dlg.open) { dlg.close(); return true; } if (dio === 'mj' && !sl.primjer) { $('nazad').onclick(); return true; } return false; };

/* --- Dodiri: hvat se povlači, prazno mjesto pomjera sliku, kratak dodir označava, dva prsta uvećavaju --- */
const prsti = new Map(); let hod = 0, pomak = null, dvoje = false;
const mjesto = e => { const r = platno.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function uhvati(p) {
  let naj = 30, n = null; const gl = (t, v) => { const d = Racun.razmak(ek(t), p); if (d < naj) { naj = d; n = v; } };
  if (dio === 'ref') q?.forEach((t, i) => gl(t, { t: 'q', i }));
  else if (!tacka) linije.forEach((l, i) => { gl(l.a, { t: 'a', l: i }); gl(l.b, { t: 'b', l: i }); });
  return n;
}
platno.onpointerdown = e => {
  platno.setPointerCapture(e.pointerId); const p = mjesto(e); prsti.set(e.pointerId, p);
  if (prsti.size > 1) { dvoje = true; povlaci = false; crtaj(); return; }
  hod = 0; dvoje = false; const u = uhvati(p); rucka = u;
  if (u) { if (u.t !== 'q') izb = u.l; povlaci = true; const t = ek(tackaRucke()); pomak = [t[0] - p[0], t[1] - p[1]]; osvjezi(); }
};
platno.onpointermove = e => {
  if (!prsti.has(e.pointerId)) return;
  const p = mjesto(e), s = prsti.get(e.pointerId);
  if (prsti.size === 2) {
    const d = [...prsti].find(([i]) => i !== e.pointerId)[1], a = Racun.razmak(s, d), b = Racun.razmak(p, d);
    P.x += (p[0] - s[0]) / 2; P.y += (p[1] - s[1]) / 2; if (a > 10 && b > 10) uvecaj((p[0] + d[0]) / 2, (p[1] + d[1]) / 2, b / a); crtaj();
  } else if (povlaci) {
    hod += Racun.razmak(p, s); const t = tackaRucke(), n = usl(us([p[0] + pomak[0], p[1] + pomak[1]])); if (t) { t[0] = n[0]; t[1] = n[1]; osvjezi(); }
  } else if (!dvoje) { hod += Racun.razmak(p, s); if (hod > 9) { P.x += p[0] - s[0]; P.y += p[1] - s[1]; ogradi(); crtaj(); } }
  prsti.set(e.pointerId, p);
};
platno.onpointerup = platno.onpointercancel = e => {
  if (!prsti.delete(e.pointerId)) return;
  if (!prsti.size && !povlaci && !dvoje && hod <= 9 && e.type === 'pointerup') dodir(us(mjesto(e)));
  if (!prsti.size) { povlaci = false; osvjezi(); }
};
platno.addEventListener('wheel', e => { e.preventDefault(); uvecaj(...mjesto(e), Math.exp(-e.deltaY * .0015)); crtaj(); }, { passive: false });
platno.onkeydown = e => {
  const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], t = tackaRucke(); if (!k || !t) return;
  e.preventDefault(); const n = usl([t[0] + k[0], t[1] + k[1]]); t[0] = n[0]; t[1] = n[1]; osvjezi();
};
function dodir(p) {
  if (p[0] < 0 || p[1] < 0 || p[0] > sl.w || p[1] > sl.h) return;
  $('poruka').textContent = '';
  if (dio === 'ref') {
    if (!mjera()) return;
    const n = Racun.nadji(sl, p);
    if (n) { q = n.map(usl); okreni = false; }
    else if (!q) { // ivice se ne raspoznaju: uglovi se nude oko dodira, a dovlači ih korisnik
      const a = Math.min(sirina(), visina()) * .2 / P.z; q = [[-1, -.63], [1, -.63], [1, .63], [-1, .63]].map(v => usl([p[0] + v[0] * a, p[1] + v[1] * a]));
      $('poruka').textContent = 'Ivice se ne raspoznaju. Povuci četiri ugla na svoja mjesta.';
    }
  } else if (tacka) { linije.push({ a: tacka, b: p }); tacka = null; izb = linije.length - 1; obrisana = null; }
  else { tacka = p; izb = -1; }
}

/* --- Primjer: sto s karticom i ključem od 180 mm, viđen ukošeno kao kroz kameru telefona --- */
function primjer() {
  const M = 3.6, VW = 700, VH = 760, s = document.createElement('canvas'); s.width = VW * M; s.height = VH * M;
  const x = s.getContext('2d', { willReadFrequently: true }); x.scale(M, M); x.fillStyle = '#4a6670'; x.fillRect(0, 0, VW, VH);
  let r = 7; const sl1 = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) { x.strokeStyle = sl1() < .5 ? '#ffffff0c' : '#0000000f'; x.lineWidth = .3 + sl1(); const a = sl1() * VW, b = sl1() * VH, u = sl1() * 6.3, d = 4 + sl1() * 46; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(u) * d, b + Math.sin(u) * d); x.stroke(); }
  const sjena = (n, d) => { x.shadowColor = '#0a1418a0'; x.shadowBlur = n * M; x.shadowOffsetX = d * M; x.shadowOffsetY = d * M; };
  const leze = visina() > sirina() * 1.05, K = leze ? [300, 352, -.1] : [256, 372, -.12], A = leze ? [262, 462] : [330, 440], U = leze ? -.17 : -.32;
  x.save(); x.translate(K[0], K[1]); x.rotate(K[2]); sjena(3, 1); x.fillStyle = '#fbf6e6'; x.beginPath(); x.roundRect(0, 0, 85.6, 53.98, 3.2); x.fill(); x.shadowColor = 'transparent';
  x.fillStyle = '#e9b93a'; x.beginPath(); x.roundRect(9, 17, 12, 9.5, 1.6); x.fill(); x.strokeStyle = '#8c6a14'; x.lineWidth = .4; x.strokeRect(13, 17, 4, 9.5); x.fillStyle = '#c3161c'; x.beginPath(); x.arc(70, 42, 6, 0, 7); x.fill(); x.fillStyle = '#e9b93a'; x.beginPath(); x.arc(63, 42, 6, 0, 7); x.fill();
  x.fillStyle = '#6d6a5e'; for (let i = 0; i < 4; i++) x.fillRect(9 + i * 12.5, 32, 10, 2.6); x.fillRect(9, 42, 26, 2.2); x.restore();
  x.save(); x.translate(...A); x.rotate(U); sjena(4, 2);
  const celik = x.createLinearGradient(0, -18, 0, 18); celik.addColorStop(0, '#f3f6f7'); celik.addColorStop(.45, '#c2cccf'); celik.addColorStop(1, '#7f8d92'); x.fillStyle = celik;
  const k = new Path2D(); k.moveTo(18, -7.5); k.lineTo(150, -6); k.arc(165.5, 0, 14.5, Math.PI * 1.13, Math.PI * .87); k.lineTo(150, 6); k.lineTo(18, 7.5); k.bezierCurveTo(12, 19, 3, 17, 0, 12); k.lineTo(13, 7); k.lineTo(13, -6); k.lineTo(0, -12); k.bezierCurveTo(3, -17, 12, -19, 18, -7.5); k.closePath();
  for (let i = 0; i < 6; i++) { const t = new Path2D(), u = i * Math.PI / 3; if (i) continue; for (let j = 0; j < 6; j++) t[j ? 'lineTo' : 'moveTo'](165.5 + 8.5 * Math.cos(u + j * Math.PI / 3), 8.5 * Math.sin(u + j * Math.PI / 3)); t.closePath(); k.addPath(t); }
  x.fill(k, 'evenodd'); x.shadowColor = 'transparent'; x.strokeStyle = '#59666b'; x.lineWidth = .5; x.stroke(k); x.fillStyle = '#9aa6aa'; x.beginPath(); x.roundRect(34, -3, 100, 6, 3); x.fill();
  x.fillStyle = '#4d595d'; x.font = '700 5px Arial'; x.textBaseline = 'middle'; x.fillText('17', 80, .3); x.restore();
  const w = leze ? 1200 : 1600, h = leze ? 1600 : 1200, f = 1200, t = .3, D = leze ? 240 : 235, C = leze ? [349, 424] : [379, 415]; // tačka stola u sredini slike
  const H = [f, w / 2 * Math.sin(t) * -1, 0, 0, f * Math.cos(t) - h / 2 * Math.sin(t), 0, 0, -Math.sin(t), D]; H[2] = w / 2 * D; H[5] = h / 2 * D;
  const uSliku = p => Racun.primijeni(H, [p[0] - C[0], p[1] - C[1]]), okvir = [[200, 300], [500, 300], [500, 500], [200, 500]], I = Racun.homografija(okvir.map(uSliku), okvir);
  const iz = x.getImageData(0, 0, s.width, s.height).data, c = document.createElement('canvas'); c.width = w; c.height = h; const cx = c.getContext('2d', { willReadFrequently: true }), o = cx.createImageData(w, h), W = s.width, V = s.height;
  for (let y = 0, i = 0; y < h; y++) for (let X = 0; X < w; X++, i += 4) {
    const n = I[6] * X + I[7] * y + I[8], a = Math.min(W - 2, Math.max(0, (I[0] * X + I[1] * y + I[2]) / n * M)), b = Math.min(V - 2, Math.max(0, (I[3] * X + I[4] * y + I[5]) / n * M)), ia = a | 0, ib = b | 0, da = a - ia, db = b - ib, j = (ib * W + ia) * 4;
    const sv = 1.08 - .32 * Math.hypot(X / w - .4, y / h - .35);
    for (let z = 0; z < 3; z++) o.data[i + z] = sv * ((iz[j + z] * (1 - da) + iz[j + 4 + z] * da) * (1 - db) + (iz[j + W * 4 + z] * (1 - da) + iz[j + W * 4 + 4 + z] * da) * db);
    o.data[i + 3] = 255;
  }
  cx.putImageData(o, 0, 0); postavi(c, true);
  const sa = (o, u, p) => uSliku([o[0] + p[0] * Math.cos(u) - p[1] * Math.sin(u), o[1] + p[0] * Math.sin(u) + p[1] * Math.cos(u)]);
  const v = post.v; post.v = 'kartica'; q = [[0, 0], [85.6, 0], [85.6, 53.98], [0, 53.98]].map(p => sa(K, K[2], p));
  linije = [{ a: sa(A, U, [0, 0]), b: sa(A, U, [180, 0]) }]; izb = 0; dio = 'mj';
  return v;
}
const zapamceno = primjer(); osvjezi();
new ResizeObserver(() => { if (!sl) return; uklopi(); crtaj(); }).observe(polje);
document.fonts?.ready.then(crtaj);
Object.defineProperty(self, 'metar', { value: { get stanje() { return { sl, q, linije, R, dio, P }; } } }); // za provjeru
}
