'use strict';
/* Karta puteva bez interneta, za kilometre od mjesta do gradilišta. Učitava se tek kad zatreba.
   karta/putevi.bin: raskrsnice i mjesta (čvorovi) i putevi među njima, s dužinom i brzinom.
   karta/mjesta.txt: naziv/drugi nazivi|najbliži grad|opština, samo za traženje|država|važnost 0–3|x|y|čvor (razlika od prethodnog reda)|do puta.
   Podaci: © OpenStreetMap contributors, licenca ODbL 1.0 (vidi karta/README.md). */
const KARTA = (() => {
  const DRZAVA = ['', 'Hrvatska', 'Srbija', 'Crna Gora'];
  let K = null, ceka = null, zadnje = null;
  /* Bez kvačica, a đ i dj su isto: Đurđevik = Djurdjevik = durdevik */
  const slova = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/dj/g, 'd');
  const golo = t => slova([...t.toLowerCase()].map(c => CIR[c] || c).join('')).replace(/[^a-z0-9]+/g, ' ').trim();

  async function citaj() {
    const [b, t] = await Promise.all([fetch('karta/putevi.bin').then(r => r.arrayBuffer()), fetch('karta/mjesta.txt').then(r => r.text())]), u = new Uint8Array(b);
    let i = 0; const br = () => { let x = 0, s = 0, c; do { c = u[i++]; x |= (c & 127) << s; s += 7; } while (c > 127); return x; };
    /* Za svaki čvor: broj puteva ka kasnijim čvorovima, pa za svaki razlika broja, dužina u desetinama metara i četvorostruka brzina */
    const n = br(), m = br(), a = new Int32Array(m), z = new Int32Array(m), l = new Int32Array(m), v = new Uint8Array(m), od = new Int32Array(n + 1);
    for (let x = 0, e = 0; x < n; x++) for (let k = br(); k; k--, e++) { a[e] = x; z[e] = x + br(); l[e] = br(); v[e] = u[i++]; od[x]++; od[z[e]]++; }
    for (let x = 0, s = 0; x <= n; x++) { const k = od[x]; od[x] = s; s += k; }
    const ka = new Int32Array(2 * m), put = new Int32Array(2 * m), p = od.slice();
    for (let e = 0; e < m; e++) { ka[p[a[e]]] = z[e]; put[p[a[e]]++] = e; ka[p[z[e]]] = a[e]; put[p[z[e]]++] = e; }
    const red = t.split('\n'), gol = slova(t).split('\n'), po = new Map(); let c = 0;
    const mjesta = red.map((r, j) => {
      const q = r.split('|'), g = gol[j].split('|'), cist = s => s.replace(/[^a-z0-9]+/g, ' ').trim();
      const x = { naziv: q[0].split('/')[0], grad: q[1], dr: DRZAVA[+q[3]], v: +q[4], x: +q[5], y: +q[6], c: c += +q[7], do: +q[8], imena: g[0].split('/').map(cist), uz: [cist(g[1]), cist(g[2])] };
      for (const w of x.imena) if (po.has(w)) po.get(w).push(x); else po.set(w, [x]);
      return x;
    });
    return { n, m, od, ka, put, l, v, mjesta, po };
  }
  const ucitaj = () => K ? Promise.resolve(true) : ceka || (ceka = citaj().then(k => { K = k; return true; }, () => false).then(ok => { ceka = null; return ok; }));

  /* Kilometri najboljim putem od čvora do svih ostalih (Dijkstra; brzina već uračunava da se bira i kraći put) */
  function kmOd(s) {
    if (zadnje && zadnje.s === s) return zadnje.D;
    const { n, m, od, ka, put, l, v } = K, T = new Float64Array(n).fill(Infinity), D = new Int32Array(n).fill(-1), H = new Int32Array(2 * m + 2), P = new Float64Array(2 * m + 2);
    let z = 0; const dodaj = (x, t) => { let i = z++; while (i) { const r = (i - 1) >> 1; if (P[r] <= t) break; H[i] = H[r]; P[i] = P[r]; i = r; } H[i] = x; P[i] = t; };
    T[s] = D[s] = 0; dodaj(s, 0);
    while (z) {
      const x = H[0], t = P[0], y = H[--z], w = P[z]; let i = 0;
      for (let j = 1; j < z; j = 2 * i + 1) { if (j + 1 < z && P[j + 1] < P[j]) j++; if (P[j] >= w) break; H[i] = H[j]; P[i] = P[j]; i = j; }
      H[i] = y; P[i] = w; if (t > T[x]) continue;
      for (let e = od[x]; e < od[x + 1]; e++) { const q = put[e], g = ka[e], nt = t + l[q] / v[q]; if (nt < T[g]) { T[g] = nt; D[g] = D[x] + l[q]; dodaj(g, nt); } }
    }
    zadnje = { s, D }; return D;
  }
  const blizu = (x, y) => K.mjesta.reduce((a, m) => { const d = ((m.x - x) * .717) ** 2 + (m.y - y) ** 2; return d < a[0] ? [d, m] : a; }, [Infinity, null])[1];
  /* Od mjesta do mjesta, cijeli kilometri; u istom mjestu se računa 3 */
  function km(a, b) { if (a === b) return 3; const d = kmOd(a.c)[b.c]; return d < 0 ? null : Math.max(1, Math.round((d + a.do + b.do) / 100)); }

  /* Koliko se slova razlikuje, najviše do g */
  function razlika(a, b, g) {
    if (Math.abs(a.length - b.length) > g) return g + 1;
    let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp;
    for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) { r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) r[j] = Math.min(r[j], pp[j - 2] + 1); } pp = p; p = r; }
    return p[b.length];
  }
  /* Skraćeni, stari i česti pogrešni nazivi */
  const DRUGI = { bl: 'banja luka', bluka: 'banja luka', bjelina: 'bijeljina', 'istocna ilidza': 'istocno sarajevo', zg: 'zagreb', 'slavonska pozega': 'pozega', bg: 'beograd', bgd: 'beograd', zemun: 'beograd', 'novi beograd': 'beograd', koviljaca: 'banja koviljaca', 'titovo uzice': 'uzice', titograd: 'podgorica' };
  /* Mjesta tačno tog naziva, a ako ih nema, obrnuto („Donja Grapska“ je „Grapska Donja“) ili sa skraćenom prvom riječi („B. Krupa“, „Sl. Brod“) */
  function ima(g) {
    const l = K.po.get(g) || K.po.get(g.replace(/^(\S+) (.+)$/, '$2 $1')) || K.po.get(g.replace(/^(.+) (\S+)$/, '$2 $1')), s = !l && g.match(/^([a-z]{1,4}) (.+)$/);
    return l || (s ? K.mjesta.filter(m => m.imena.some(x => x.startsWith(s[1]) && x.slice(x.indexOf(' ') + 1) === s[2] && x.includes(' '))) : []);
  }
  /* Mjesta na karti za ono što je korisnik upisao („Jelah“, „Jelah kod Tešnja“, „Teslić, Barići“, „Dervenat“), najvjerovatnije prvo */
  function nadji(tekst, gr) {
    /* Prvo gradovi iz BiH i strani veliki gradovi, pa ostala mjesta po udaljenosti; strano selo samo ako je mnogo bliže */
    const grad = m => m.v > 1 && (!m.dr || m.v > 2), daleko = m => km(gr, m) + (m.dr && m.v < 2 ? 100 : 0);
    const red = l => [...new Set(l)].sort((a, b) => grad(b) - grad(a) || (grad(a) ? b.v - a.v : 0) || (gr ? daleko(a) - daleko(b) : b.v - a.v));
    const t = golo(tekst), g = DRUGI[t] || t; if (!g) return []; let l = red(ima(g)); if (l.length && grad(l[0])) return l;
    /* „Ribnik“ je na karti „Donji Ribnik“ i „Gornji Ribnik“, a „Razboj“ „Razboj Župski“ */
    const sire = g.length > 3 ? K.mjesta.filter(m => m.v && !m.dr && m.imena.some(x => x.startsWith(g + ' ') || x.endsWith(' ' + g))) : [];
    if (l.some(m => m.v && !m.dr)) return [...new Set([...l, ...red(sire)])]; l = red([...l, ...sire]); if (l.length) return l;
    const sve = g.split(' ').filter(x => !['kod', 'kraj', 'opstina', 'opcina'].includes(x)), w = sve.filter(x => !['grad', 'selo'].includes(x));
    for (const q of [sve, w]) for (let i = q.length; i--;) for (const [a, b] of [[q.slice(0, i), q.slice(i)], [q.slice(i), q.slice(0, i)]]) if (a.length && b.length) { l = ima(a.join(' ')).filter(m => m.uz.some(o => o.startsWith(b.join(' ').slice(0, 3)))); if (l.length) return red(l); }
    const gr1 = g.length > 8 ? 2 : g.length > 3 ? 1 : 0; let naj = gr1 + 1, bl = [];
    if (gr1) for (const m of K.mjesta) if (g.length > 4 ? m.v : grad(m)) for (const x of m.imena) { const r = razlika(g, x, gr1); if (r < naj) { naj = r; bl = [m]; } else if (r === naj && r <= gr1) bl.push(m); }
    if (naj < 2) return red(bl);
    for (let i = w.length; i; i--) { l = [w.slice(0, i), w.slice(-i)].flatMap(q => ima(q.join(' '))); if (l.length) return red(l); }
    return red(bl);
  }
  /* Prijedlozi dok se kuca: prvo gradovi, pa isti naziv, pa ostali; mjesta iz BiH prije stranih, a kucano s kvačicama prije onih bez */
  function trazi(tekst, koliko) {
    const g = golo(tekst), w = g.split(' '), t = tekst.trim().toLowerCase(), l = []; if (g.length < 2) return l;
    const ima = (x, q) => (' ' + x).includes(' ' + q);
    for (const m of K.mjesta) {
      const b = Math.min(...m.imena.map(x => x === g ? 0 : x.startsWith(g) ? 1 : 3)), r = b < 3 ? (m.v > 1 ? b : b + 2) : m.imena.some(x => ima(x, w[0])) && w.every(q => m.imena.some(x => ima(x, q)) || m.uz.some(x => ima(x, q))) ? 4 : 9;
      if (r < 9) l.push([r, m.dr ? 1 : 0, m.naziv.toLowerCase().startsWith(t) ? 0 : 1, -m.v, m]);
    }
    if (!l.length) return nadji(tekst).slice(0, koliko);
    return l.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3] || a[4].naziv.localeCompare(b[4].naziv, 'hr') || a[4].grad.localeCompare(b[4].grad, 'hr')).slice(0, koliko).map(x => x[4]);
  }
  /* Po čemu se razlikuju mjesta istog imena */
  const isto = (m, t) => m.imena.includes(golo(t));
  /* Šta je nađeno na karti; prazno kad je očito (grad istog imena u BiH) */
  const opis = (m, t) => m.v > 1 && !m.dr && isto(m, t) ? '' : [m.naziv, uz(m)].filter(Boolean).join(', ');
  const uz = m => [m.grad && `najbliži grad ${m.grad}`, m.dr].filter(Boolean).join(', ');
  return { ucitaj, spremna: () => !!K, blizu, km, nadji, trazi, uz, isto, opis, podaci: () => K, kmOd };
})();
