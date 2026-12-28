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
    const uzmi = async (f, kako) => { const r = await fetch('karta/' + f); if (!r.ok) throw new Error(f); return r[kako](); };
    const [b, t] = await Promise.all([uzmi('putevi.bin', 'arrayBuffer'), uzmi('mjesta.txt', 'text')]), u = new Uint8Array(b);
    let i = 0; const br = () => { let x = 0, s = 0, c; do { c = u[i++]; x |= (c & 127) << s; s += 7; } while (c > 127); return x; };
    /* Za svaki čvor: broj puteva ka kasnijim čvorovima, pa za svaki razlika broja, dužina u desetinama metara i četvorostruka brzina */
    const n = br(), m = br(), a = new Int32Array(m), z = new Int32Array(m), l = new Int32Array(m), v = new Uint8Array(m), od = new Int32Array(n + 1);
    for (let x = 0, e = 0; x < n; x++) for (let k = br(); k; k--, e++) { a[e] = x; z[e] = x + br(); l[e] = br(); v[e] = u[i++]; od[x]++; od[z[e]]++; }
    if (!n || i !== u.length) throw new Error('putevi.bin nije cijel');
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
  const DRUGI = { __proto__: null, bl: 'banja luka', bluka: 'banja luka', bjelina: 'bijeljina', 'istocna ilidza': 'istocno sarajevo', zg: 'zagreb', 'slavonska pozega': 'pozega', bg: 'beograd', bgd: 'beograd', zemun: 'beograd', 'novi beograd': 'beograd', koviljaca: 'banja koviljaca', 'titovo uzice': 'uzice', titograd: 'podgorica', srbinje: 'foca', pucarevo: 'novi travnik', listica: 'siroki brijeg', 'siroki brig': 'siroki brijeg', 'krupa na uni': 'donji dubovik', sa: 'sarajevo', centar: 'sarajevo', tz: 'tuzla' };
  const DRZAVE = { __proto__: null, bih: 0, fbih: 0, rs: 0, bosna: 0, 'bosna i hercegovina': 0, 'republika srpska': 0, hr: 1, hrvatska: 1, srb: 2, srbija: 2, cg: 3, 'crna gora': 3 };
  const NA_KRAJU = new RegExp(` (${Object.keys(DRZAVE).join('|')})$`), SUVISNE = ['grad', 'selo', 'mjesto', 'centar', 'okolina', 'okolica'], ISPRED = /^(?:(?:grad|centar|opstina|opcina|selo|mjesto|iz|kod|kraj|pored|blizu|okolina|okolica) )+/;
  const DODATAK = /^(?:(?:donj|gornj|srednj|mal|velik|nov|star|bosansk|kozarsk)[a-z]{0,2}|varos|grad|skender)$/;
  /* Mjesta tog naziva, i obrnuto („Donja Grapska“ je „Grapska Donja“), a ako ih nema, sa skraćenom prvom riječi („B. Krupa“, „Sl. Brod“, „V. Brijesnica“) */
  function ima(g) {
    const t = K.po.get(g) || [], l = [...new Set([...t, ...[g.replace(/^(\S+) (.+)$/, '$2 $1'), g.replace(/^(.+) (\S+)$/, '$2 $1')].flatMap(x => K.po.get(x) || [])])], s = !l.length && g.match(/^([a-z]{1,7}) (.+)$/);
    if (t.length && l.length > t.length) l.upisani = t;
    return s ? K.mjesta.filter(m => m.imena.some(x => x.includes(' ') && x.startsWith(s[1]) && x.slice(x.indexOf(' ') + 1) === s[2] || x.startsWith(`${s[2]} ${s[1]}`))) : l;
  }
  const grad = m => m.v > 1 && (!m.dr || m.v > 2), ravno = (a, b) => Math.hypot((a.x - b.x) * .0797, (a.y - b.y) * .1112);
  /* „Ribnik“ je na karti „Donji Ribnik“ i „Gornji Ribnik“, a „Razboj“ „Razboj Župski“ */
  const siri = g => g.length > 3 ? K.mjesta.filter(m => m.v && !m.dr && m.imena.some(x => x.startsWith(g + ' ') || x.endsWith(' ' + g))) : [];
  /* Genitiv: „iz Lukavca“, „kod Breze“, „iz Trebinja“ */
  const gen = x => [x + 'a', x.replace(/a$/, 'e'), x.replace(/[eio]$/, 'a'), x.replace(/a(nj|[^aeiou])$/, '$1a')].filter(y => y !== x);
  const IZ = /^(?:iz|kod|kraj|pored|blizu|okolina|okolica|centar) /;
  /* Grad pomenut u padežu: „kod Travnika“, „kod Banje Luke“ */
  function padez(t) {
    const p = t.split(' '); let naj = 3 * p.length, l = [];
    for (const m of K.mjesta) if (m.v) for (const x of m.imena) {
      const cio = x.split(' '), q = grad(m) && cio.length > p.length ? cio.filter(w => !DODATAK.test(w)) : cio; if (q.length !== p.length || !p.every((w, i) => w.slice(0, 3) === q[i].slice(0, 3))) continue;
      const r = p.map((w, i) => gen(q[i]).includes(w) ? .5 : razlika(w, q[i], 2)); if (r.some(y => y > 2)) continue;
      const z = r.reduce((a, y) => a + y, grad(m) ? (q === cio ? 0 : .5) : 1.5); if (z < naj) { naj = z; l = [m]; } else if (z === naj) l.push(m);
    }
    return l;
  }
  /* Upisano bez države na kraju i bez „selo“ ili „iz“ na početku, osim kad je to dio naziva */
  const cist = x => { const y = ima(x).length ? x : x.replace(NA_KRAJU, '').replace(ISPRED, ''), KR = /(?: i)? (?:grad|selo|mjesto|centar|okolina|okolica)$/; let z = y; while (!ima(z).length && KR.test(z)) z = z.replace(KR, ''); const n = !ima(y).length && ima(z).length ? z : y; return DRUGI[x] || DRUGI[n] || n; };
  /* Mjesta na karti za ono što je korisnik upisao („Jelah“, „Jelah kod Tešnja“, „Teslić, Barići“, „Dervenat“), najvjerovatnije prvo */
  function nadji(tekst, gr) {
    const cijelo = golo(tekst), dr = DRZAVA[DRZAVE[(cijelo.match(NA_KRAJU) || [])[1]] ?? DRZAVE[golo(tekst.split(/[,;(/]| - /)[0])]];
    /* Veće mjesto je vjerovatnije od manjeg, a bliže od daljeg: grad pobjeđuje selo istog imena, osim kad je selo tu, a grad jako daleko. Upisana država odlučuje,
       a bez nje strano selo dolazi u obzir samo ako je blizu. Kad postoje i „Koprivna Gornja“ i „Gornja Koprivna“, bira se bliža, malo prije ona kako je upisano. */
    const vaznost = (m, v = m.v) => { const d = gr ? km(gr, m) : 0; return d == null ? 0 : (m.dr ? [10, d > 100 ? 15 : 60, 2000, 10000] : [60, 500, 30000, 1e5])[v] / (d + 10) ** 2 * (m.dr === dr ? 1e6 : 1); };
    const red = (l, siri = []) => { const u = l.upisani, v = new Map([...new Set([...l, ...siri])].map(m => [m, l.includes(m) ? u ? vaznost(m, Math.max(1, m.v)) * (u.includes(m) ? 1 : .6) : vaznost(m) : vaznost(m) * (grad(m) ? 1 / 6 : .5)])); return [...v.keys()].sort((a, b) => v.get(b) - v.get(a)); };
    const oko = (l, c) => l.filter(m => m !== c && ravno(m, c) < 30).sort((a, b) => ravno(a, c) - ravno(b, c));
    const dio = golo(tekst.replace(/[,;(/]| - /g, ' kod ')).split(/(?: (?:kod|kraj|pored|blizu|opstina|opcina))+(?: |$)/).filter((x, i, a) => x && (!i && ima(x).length || !(x in DRZAVE) && !((i || a[1]) && SUVISNE.includes(x)))).map(cist);
    if (dio.length > 1 || dr != null) { const l = red(ima(cijelo.replace(/ hr$/, ' hrvatska'))); if (l.length) return l; } // „Banja - Luka“, „Kostajnica, Hrvatska“
    /* „Karaula kod Travnika“, „Barići, Teslić“, „Teslić (Barići)“: mjesto tog imena oko tog grada, a ako ga karta nema, sam grad */
    if (dio.length > 1) {
      const [a, ...ost] = dio, v = x => Math.max(-1, ...ima(x).map(m => m.v)), oba = b => !/[,;(/]| - /.test(tekst) ? [[a, b]] : v(a) > v(b) ? [[b, a], [a, b]] : [[a, b], [b, a]];
      const par = ost.reverse().flatMap(oba).map(([sta, gdje]) => [red([...ima(gdje), ...padez(gdje)]), ima(sta), siri(sta)]);
      for (const g of [true, false]) for (const i of [1, 2]) for (const p of par) for (const c of p[0]) if (grad(c) === g) { const l = oko(p[i], c); if (l.length) return l; }
      const p = par.find(p => p[0].length); if (p) return [p[0][0], ...red([...p[1], ...p[2]].filter(m => m !== p[0][0]))];
    }
    const g = dio.join(' '), t = g ? ima(g) : []; if (!g) return []; let l = red(t); if (l.some(grad)) return l;
    if (IZ.test(cijelo)) { const q = red([...new Set([...padez(g).filter(grad), ...t])]); if (q.some(grad)) return q; }
    /* I duži nazivi: „Brijesnica“ je Brijesnica Velika, a „Kotor“ Kotor Varoš. Kad postoji i selo tačno tog imena, gradu smije faliti samo uobičajen dodatak,
       pa „Luka“ nije Banja Luka, a kad je to selo blizu, isto važi i za druga sela. */
    const sela = l.filter(m => m.v && !m.dr), tu = gr && sela.some(m => km(gr, m) <= 60), uobicajen = m => m.imena.some(x => DODATAK.test(` ${x} `.replace(` ${g} `, ' ').trim()));
    l = red(t, siri(g).filter(m => !(grad(m) ? sela.length : tu) || uobicajen(m)));
    if (gr && l.length && km(gr, l[0]) > 60) l = [...new Set([...red(siri(g).filter(m => (grad(m) || !t.includes(l[0])) && km(gr, m) <= 60)), ...l])]; // „Novi“ kod Travnika je Novi Travnik
    if (l.length) return l;
    if (g.includes(' ') || IZ.test(cijelo)) { l = red(padez(g)); if (l.some(grad)) return l; } // „Banje Luke“, „iz Zenice“
    const sve = g.split(' ').filter(x => !['kod', 'kraj', 'opstina', 'opcina'].includes(x)), w = sve.filter(x => !['grad', 'selo'].includes(x));
    for (let i = sve.length; --i > 0;) for (const [a, b] of [[sve.slice(0, i), sve.slice(i)], [sve.slice(i), sve.slice(0, i)]]) for (const c of red(ima(b.join(' ')).filter(grad))) { l = oko(ima(a.join(' ')), c); if (l.length) return l; } // „Gračanica Pribava“
    for (const q of [sve, w]) for (let i = q.length; i--;) for (const [a, b] of [[q.slice(0, i), q.slice(i)], [q.slice(i), q.slice(0, i)]]) if (a.length && b.length) { l = ima(a.join(' ')).filter(m => m.uz.some(o => o.startsWith(b.join(' ').slice(0, 3)))); if (l.length) return red(l); }
    if (g === 'krajina') return []; // predio, a ne mjesto (jedno slovo dijeli ga od Krapine)
    const gr1 = g.length > 8 ? 2 : g.length > 3 ? 1 : 0; let naj = gr1 + 1, bl = [];
    if (gr1) for (const m of K.mjesta) if (g.length > 4 ? m.v : grad(m)) for (const x of m.imena) { const r = razlika(g, x, gr1); if (r < naj) { naj = r; bl = [m]; } else if (r === naj && r <= gr1) bl.push(m); }
    bl = bl.filter(m => !m.dr || m.dr === dr || m.v > 1 || !gr || km(gr, m) <= 100); // pogrešno slovo ne vodi u daleko strano selo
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
  const opis = (m, t, gr) => m.v > 1 && !m.dr && isto(m, t) ? gr && ima(golo(t)).some(x => x.v === 1 && !x.dr && km(gr, x) * 3 < km(gr, m)) ? `grad ${m.naziv}, a ima i bliže selo tog imena` : '' : [m.naziv, uz(m)].filter(Boolean).join(', ');
  const uz = m => [m.grad && `najbliži grad ${m.grad}`, m.dr].filter(Boolean).join(', ');
  return { ucitaj, spremna: () => !!K, blizu, km, nadji, trazi, uz, isto, opis, podaci: () => K, kmOd };
})();
