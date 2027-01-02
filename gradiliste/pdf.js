'use strict';
/* PDF za čitanje na telefonu: tri kolone ili spisak s opisom. Stranice se crtaju na platnu, pa rade sva slova bez ugrađenog fonta. */
const PDF = (() => {
  const W = 360, K = 3, M = 18, X2 = 222, X3 = W - M;
  const F = (w, s) => `${w} ${s}px Arimo, Arial, sans-serif`;
  let POT = null; // slika potpisa onoga ko vodi aplikaciju (listovi.js), stavlja se na kraj zadnje strane
  const potpis = (x, X, Y, w, h, dolje) => { const q = Math.min(w / POT.width, h / POT.height), a = POT.width * q, b = POT.height * q; x.drawImage(POT, X + (w - a) / 2, Y + (dolje ? h - b : (h - b) / 2), a, b); };
  const naKraju = (x, desno, y) => { x.fillStyle = '#9db4c9'; x.fillRect(desno - 130, y + 50, 130, 1); potpis(x, desno - 125, y, 120, 54, true); };

  /* d: {naslov, podnaslov, glave:[3], iznos2 i četvrta glava za još jednu kolonu, kol (desne ivice druge i treće), poStrani, red (visina), jak (srednja kolona istaknuta), napomena, redovi:[{ime, sati, iznos, minus}], sati, iznos} */
  function strana(d, dio, br, od) {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    const cet = d.glave.length > 3, [A, B] = d.kol || (cet ? [196, 272] : [X2, X3]);
    x.font = F(600, 17); const imena = dio.map(r => prelomi(x, r.ime, A - 46 - M)), vis = imena.map(i => i.length > 1 ? 14 + 20 * i.length : d.red || 40);
    const zadnja = br === od, H = 122 + vis.reduce((a, b) => a + b, 0) + (zadnja ? 64 + (d.napomena ? 24 : 0) + (POT ? 62 : 0) : 0) + (od > 1 ? 26 : 0) + 18;
    c.width = W * K; c.height = H * K; x.scale(K, K); x.textBaseline = 'middle';
    const t = (s, X, y, font, boja, desno) => { x.font = font; x.fillStyle = boja; x.textAlign = desno ? 'right' : 'left'; x.fillText(s, X, y); };
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#171e25'; x.fillRect(0, 0, W, 78);
    t(d.naslov, M, 30, F(700, 24), '#fff'); t(d.podnaslov, M, 57, F(500, 15), '#e7ebef');
    t(d.glave[0], M, 101, F(600, 14), '#4a5967'); t(d.glave[1], A, 101, F(600, 14), '#4a5967', true); t(d.glave[2], B, 101, F(600, 14), '#4a5967', true); if (cet) t(d.glave[3], X3, 101, F(600, 14), '#4a5967', true);
    let y = 118;
    dio.forEach((r, i) => {
      const h = vis[i]; x.fillStyle = i % 2 ? '#fff' : '#e9f1f8'; x.fillRect(0, y, W, h);
      imena[i].forEach((s, j) => t(s, M, y + h / 2 + (j - (imena[i].length - 1) / 2) * 20, F(600, 17), '#1b1d1f'));
      t(r.sati, A, y + h / 2, F(d.jak ? 700 : 500, 17), '#1b1d1f', true); t(r.iznos, B, y + h / 2, F(d.jak ? 500 : 700, d.jak ? 17 : 18), r.minus ? '#a3260f' : '#1b1d1f', true); if (cet) t(r.iznos2, X3, y + h / 2, F(d.jak ? 500 : 700, d.jak ? 17 : 18), r.minus ? '#a3260f' : '#1b1d1f', true); y += h;
    });
    if (zadnja) {
      x.fillStyle = '#2b3741'; x.fillRect(0, y + 8, W, 48);
      t('Ukupno', M, y + 32, F(700, 18), '#fff'); t(d.sati, A, y + 32, F(700, 17), '#fff', true); t(d.iznos, B, y + 32, F(700, cet ? 18 : 19), '#fff', true); if (cet) t(d.iznos2, X3, y + 32, F(700, 18), '#fff', true);
      if (d.napomena) t(d.napomena, M, y + 74, F(500, 13), '#4a5967');
      if (POT) naKraju(x, X3, y + (d.napomena ? 88 : 64));
    }
    if (od > 1) t(`Strana ${br} od ${od}`, X3, H - 18, F(500, 13), '#4a5967', true);
    return slika(c, H);
  }
  const slika = (c, H) => ({ c, H, jpg: Uint8Array.from(atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]), s => s.charCodeAt(0)) });

  /* Prelama tekst u onoliko redova koliko treba */
  function prelomi(x, tekst, sir) {
    const out = [];
    for (const pas of tekst.split('\n')) {
      let red = '';
      for (let r of pas.split(' ')) {
        if (red && x.measureText(red + ' ' + r).width > sir) { out.push(red); red = ''; }
        while (x.measureText(r).width > sir) { let n = r.length - 1; while (n > 1 && x.measureText(r.slice(0, n)).width > sir) n--; const c = r.lastIndexOf('-', n - 1) + 1; if (c > 1) n = c; out.push(r.slice(0, n)); r = r.slice(n); }
        red = red ? red + ' ' + r : r;
      }
      out.push(red);
    }
    return out;
  }
  /* d.stavke: [{ime, tekst, stanje, ok}] */
  function spisak(d) {
    const m = document.createElement('canvas').getContext('2d'), SIR = W - 2 * M;
    const st = d.stavke.map(s => { m.font = F(700, 17); const a = prelomi(m, s.ime, SIR); m.font = F(500, 16); const b = prelomi(m, s.tekst, SIR); return { ...s, a, b, h: 24 + a.length * 22 + b.length * 21 + 22 }; });
    const str = [[]]; let v = 0;
    for (const s of st) { if (v && v + s.h > 1000) { str.push([]); v = 0; } str[str.length - 1].push(s); v += s.h; }
    return str.map((l, n) => {
      const H = 78 + l.reduce((a, s) => a + s.h, 0) + (str.length > 1 ? 30 : 12) + (POT && n === str.length - 1 ? 64 : 0), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W * K; c.height = H * K; x.scale(K, K); x.textBaseline = 'middle';
      const t = (s, X, y, f, boja, desno) => { x.font = f; x.fillStyle = boja; x.textAlign = desno ? 'right' : 'left'; x.fillText(s, X, y); };
      x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#171e25'; x.fillRect(0, 0, W, 78);
      t(d.naslov, M, 30, F(700, 24), '#fff'); t(d.podnaslov, M, 57, F(500, 15), '#e7ebef'); let y = 78;
      l.forEach((s, i) => {
        x.fillStyle = i % 2 ? '#fff' : '#e9f1f8'; x.fillRect(0, y, W, s.h); x.fillStyle = s.ok ? '#2f7d4f' : '#a3260f'; x.fillRect(0, y, 6, s.h); let z = y + 23;
        s.a.forEach(q => { t(q, M, z, F(700, 17), '#1b1d1f'); z += 22; }); s.b.forEach(q => { t(q, M, z, F(500, 16), '#1b1d1f'); z += 21; });
        t(s.stanje, M, z, F(600, 14), s.ok ? '#2f7d4f' : '#a3260f'); y += s.h;
      });
      if (POT && n === str.length - 1) naKraju(x, X3, y + 4);
      if (str.length > 1) t(`Strana ${n + 1} od ${str.length}`, X3, H - 15, F(500, 13), '#4a5967', true);
      return slika(c, H);
    });
  }

  /* Dopis s tabelama (zahtjev za ponudu, specifikacija): list u omjeru A4, pa se i štampa i čita na telefonu.
     d.blokovi: {v: 'p' tekst, 'h' i 'h2' naslov, 'red' stavka {br, t, s, kol, jm}, 'uk' zbir {t, kol}, 'tab' {glave, redovi, uk}, 'sl' {slike: [učitane slike]}} */
  function dopis(d) {
    const SW = 420, SH = 594, L = 24, D = SW - 24, DNO = SH - 34, m = document.createElement('canvas').getContext('2d'), str = [];
    let x, y, c;
    const t = (s, X, Y, f, boja = '#1b1d1f', desno) => { x.font = f; x.fillStyle = boja; x.textAlign = desno ? 'right' : 'left'; x.fillText(s, X, Y); };
    const nova = () => {
      c = document.createElement('canvas'); x = c.getContext('2d'); c.width = SW * K; c.height = SH * K; x.scale(K, K); x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillRect(0, 0, SW, SH); str.push(c);
      if (str.length > 1) { x.fillStyle = '#171e25'; x.fillRect(0, 0, SW, 26); t(d.naslov, L, 13, F(700, 12), '#fff'); y = 40; return; }
      m.font = F(700, 19); const a = prelomi(m, d.naslov, D - L); m.font = F(500, 12); const b = prelomi(m, d.podnaslov, D - L - 80), h = 22 + a.length * 23 + Math.max(1, b.length) * 16;
      x.fillStyle = '#171e25'; x.fillRect(0, 0, SW, h); x.fillStyle = '#ffc62f'; x.fillRect(0, h, SW, 3); let z = 23; a.forEach(s => { t(s, L, z, F(700, 19), '#fff'); z += 23; }); b.forEach((s, i) => t(s, L, z - 2 + i * 16, F(500, 12), '#e7ebef')); t(d.datum, D, z - 2, F(500, 12), '#e7ebef', true); y = h + 18;
    };
    const mjesta = h => { if (y + h > DNO) nova(); }; nova();
    d.blokovi.forEach((b, n) => {
      if (b.v === 'p') { m.font = F(500, 12.5); for (const r of prelomi(m, b.t, D - L)) { mjesta(17); t(r, L, y + 8, F(500, 12.5)); y += 17; } y += 7; }
      else if (b.v === 'h' || b.v === 'h2') {
        const f = F(700, b.v === 'h' ? 14 : 13); m.font = f; const l = prelomi(m, b.t, D - L - 16), h = l.length * 18 + 8; mjesta(h + (d.blokovi[n + 1] && d.blokovi[n + 1].v === 'tab' ? 70 : 60)); y += 4;
        if (b.v === 'h') { x.fillStyle = '#e9edf0'; x.fillRect(L, y, D - L, h); x.fillStyle = '#2b3741'; x.fillRect(L, y, 4, h); } l.forEach((s, i) => t(s, b.v === 'h' ? L + 12 : L, y + 13 + i * 18, f)); y += h + 4;
      } else if (b.v === 'red') {
        m.font = F(500, 12); const l = prelomi(m, b.t, D - L - 126); m.font = F(500, 11); const s = b.s ? prelomi(m, b.s, D - L - 126) : [], r = [...l.map(q => [q, 0]), ...s.map(q => [q, 1])];
        mjesta(Math.min(r.length, 12) * 15 + 12); y += 5; t(b.br, L, y + 7, F(700, 12)); t(b.kol + ' ' + b.jm, D, y + 7, F(700, 12.5), '#1b1d1f', true);
        for (const [q, mali] of r) { if (y + 15 > DNO) nova(); t(q, L + 26, y + 7, F(500, mali ? 11 : 12), mali ? '#4a5967' : '#1b1d1f'); y += 15; } y += 5; x.fillStyle = '#cfdbe7'; x.fillRect(L, y, D - L, 1);
      } else if (b.v === 'sl') { // slike po dvije u redu, jedna sama je veća; cijela slika se uvijek vidi
        y += 6;
        for (let i = 0; i < b.slike.length; i += 2) {
          const p = b.slike.slice(i, i + 2), sir = p.length > 1 ? (D - L - 10) / 2 : 260, v = p.map(s => { const q = Math.min(sir / s.width, 230 / s.height); return [s.width * q, s.height * q]; }), h = Math.max(...v.map(r => r[1])); mjesta(h + 10);
          p.forEach((s, j) => x.drawImage(s, L + j * (sir + 10) + (p.length > 1 ? (sir - v[j][0]) / 2 : 0), y, v[j][0], v[j][1])); y += h + 10;
        } y += 6;
      } else if (b.v === 'uk') { mjesta(26); t(b.t, L + 26, y + 13, F(700, 13)); t(b.kol, D, y + 13, F(700, 13), '#1b1d1f', true); y += 30; }
      else {
        const k = b.glave.length, o = b.sir || 60, kol = i => (i ? L + o + (D - L - o - 6) * i / (k - 1) : L + 6), red = (r, f, boja, pod) => { if (pod) { x.fillStyle = pod; x.fillRect(L, y, D - L, 19); } r.forEach((s, i) => t(String(s), kol(i), y + 10, f, boja, i > 0)); y += 19; }, glava = () => red(b.glave, F(600, 11.5), '#fff', '#2b3741');
        mjesta(60); glava(); b.redovi.forEach((r, i) => { if (y + 19 > DNO) { nova(); glava(); } red(r, F(500, 12), '#1b1d1f', i % 2 ? '#fff' : '#e9f1f8'); }); if (b.uk) { if (y + 19 > DNO) { nova(); glava(); } red(b.uk, F(700, 12.5), '#1b1d1f', '#ccd5dd'); } y += 10;
      }
    });
    if (POT) { mjesta(66); naKraju(x, D, y + 6); }
    return str.map((q, i) => { x = q.getContext('2d'); t(`Strana ${i + 1} od ${str.length}`, D, SH - 16, F(500, 11), '#4a5967', true); return { ...slika(q, SH), W: SW }; });
  }

  /* Građevinski dnevnik za štampu: A4, crno na bijelom, svaki dan počinje na licu novog lista i zauzima cijele listove. Margina za korice je na licu lijevo, a na naličju desno.
     Strana se odmah pretvara u JPEG, da cijeli mjesec ne bude u memoriji. */
  async function a4(d) {
    const AW = 595, AH = 842, Z = 2.6, CRNA = '#000', SIVA = '#555', str = []; let x, c, y, L, D, list, br; const IME = d.a4.knjiga ? 'GRAĐEVINSKA KNJIGA' : 'GRAĐEVINSKI DNEVNIK';
    const t = (s, X, Y, f, boja = CRNA, gdje = 'left') => { x.font = f; x.fillStyle = boja; x.textAlign = gdje; x.fillText(s, X, Y); }, crta = (a, b, e, g, w = 0.6, b2 = '#000') => { x.strokeStyle = b2; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(e, g); x.stroke(); };
    const okvir = (X, Y, w, h, pod) => { if (pod) { x.fillStyle = pod; x.fillRect(X, Y, w, h); } x.strokeStyle = '#000'; x.lineWidth = 0.7; x.strokeRect(X, Y, w, h); };
    const stane = (s, f, w) => { x.font = f; if (x.measureText(s).width <= w) return s; while (s && x.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; };
    const zavrsi = () => { if (c) { str.push({ ...slika(c, AH), W: AW }); str[str.length - 1].c = { width: c.width, height: c.height }; c.width = c.height = 0; c = null; } };
    const dno = AH - 40;
    const nova = () => {
      zavrsi(); c = document.createElement('canvas'); x = c.getContext('2d'); c.width = Math.round(AW * Z); c.height = Math.round(AH * Z); x.scale(Z, Z); x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillRect(0, 0, AW, AH);
      const lice = str.length % 2 === 0; L = lice ? 62 : 34; D = AW - (lice ? 34 : 62); br++; y = 34; if (!list) return;
      t(IME, L, y + 8, F(700, br === 1 ? 15 : 11)); t(`List br. ${list.br}`, D, y + 3, F(700, 11), CRNA, 'right'); t(list.dan ? `${list.datum}, ${list.dan}` : list.datum, D, y + 17, F(500, 10.5), CRNA, 'right'); y += 28; crta(L, y, D, y, 1.2); y += 8;
      t(`List ${list.br}, strana ${br}`, (L + D) / 2, AH - 24, F(500, 8.5), SIVA, 'center');
    };
    const mjesta = h => { if (y + h > dno) { nova(); return true; } return false; };
    const naslov = s => { mjesta(44); okvir(L, y, D - L, 17, '#ececec'); t(s, L + 6, y + 9, F(700, 10)); y += 17; };
    const linije = (redovi, doKraja) => { // tekst na linijama; prazne linije do zadate visine
      const f = F(500, 11); for (const r of redovi) { if (y + 19 > dno) nova(); t(r, L + 4, y + 11, f); y += 19; crta(L, y, D, y, 0.35, '#888'); } while (y + 19 <= doKraja) { y += 19; crta(L, y, D, y, 0.35, '#888'); } };
    const tabela = (n, redovi) => { if (!redovi.length) return; naslov(n); for (const [s, k, jm] of redovi) { x.font = F(500, 10.5); const l = prelomi(x, s, D - L - 110), h = l.length * 14 + 5; if (mjesta(h)) naslov(n + ' (nastavak)'); l.forEach((q, i) => t(q, L + 6, y + 10 + i * 14, F(500, 10.5))); t(`${k} ${jm}`, D - 6, y + 10, F(700, 10.5), CRNA, 'right'); okvir(L, y, D - L, h); y += h; } y += 10; };
    const potpisi = (O = d.a4.o) => { // na dnu zadnje strane
      const h = 104, w = (D - L) / 2, Y = dno - h; okvir(L, Y, D - L, h); crta(L + w, Y, L + w, Y + h);
      [['Odgovorno lice za građenje', O.odgovorno, O.licenca], ['Nadzorni organ', O.nadzor, O.licencan]].forEach(([n, ime, lic], i) => { const X = L + i * w + 7, K = X + w - 14; t(n, X, Y + 11, F(700, 9.5)); if (!i && POT) potpis(x, X + 66, Y + 48, w - 84, 46, true); t(ime ? stane(ime, F(500, 10), w - 14) : 'Ime: ______________________________', X, Y + 27, F(500, 10)); t(`Licenca br. ${lic ? stane(lic, F(500, 9), w - 75) : '_______________________'}`, X, Y + 42, F(500, 9)); t('Datum: ____________', X, Y + 62, F(500, 9)); t('M.P.', K - 22, Y + 62, F(500, 9), SIVA); crta(X, Y + 90, K, Y + 90, 0.6); t('potpis', (X + K) / 2, Y + 97, F(500, 8), SIVA, 'center'); });
    };
    /* ---- građevinska knjiga ---- */
    const tab = (kol, redovi, red0, jak) => { // kol: [[glava, širina, desno]]; glava se ponavlja na svakoj strani
      const glava = () => { let X = L; x.font = F(700, 8.5); const g = kol.map(([n, w]) => prelomi(x, n, w - 6)), h = Math.max(...g.map(a => a.length)) * 10 + 8; kol.forEach(([, w, ds], i) => { okvir(X, y, w, h, '#ececec'); g[i].forEach((s, j) => t(s, ds ? X + w - 4 : X + 4, y + 9 + j * 10, F(700, 8.5), CRNA, ds ? 'right' : 'left')); X += w; }); y += h; };
      mjesta(60); glava();
      for (const r of redovi) { const c = r.map((s, i) => { x.font = F(i === jak ? 700 : 500, 9.5); return prelomi(x, String(s), kol[i][1] - 7); }), h = Math.max(...c.map(a => a.length)) * 12.5 + 6; if (y + h > dno) { nova(); if (red0) red0(); glava(); } let X = L; kol.forEach(([, w, ds], i) => { okvir(X, y, w, h); c[i].forEach((s, j) => t(s, ds ? X + w - 4 : X + 4, y + 10 + j * 12.5, F(i === jak ? 700 : 500, 9.5), CRNA, ds ? 'right' : 'left')); X += w; }); y += h; }
    };
    const zbirno = () => { nova(); y = 50; t(`Zbir po stavkama, ${d.a4.mjesec}`, L, y, F(700, 15)); y += 20; const s = D - L; tab([['List', 28], ['Opis', s - 28 - 34 - 5 * 62], ['JM', 34], ['Ugovoreno', 62, 1], ['Ranije', 62, 1], ['Ovaj mjesec', 62, 1], ['Ukupno', 62, 1], ['Ovjereno', 62, 1]], d.a4.listovi.map(q => q.pregled), null, 5); y += 12; if (y + 114 > dno) nova(); potpisi(); };
    async function listKnjige(q) {
      zavrsi(); if (str.length % 2) { list = null; br = 0; nova(); zavrsi(); } // svaka stavka počinje na licu novog lista
      list = q; br = 0; const sl = await q.slike(); nova(); const o = d.a4.o, W2 = (D - L) / 2, polje = (n, v, X, w) => { okvir(X, y, w, 28); t(n, X + 5, y + 8, F(500, 8), SIVA); t(v ? stane(v, F(600, 10), w - 10) : '', X + 5, y + 20, F(600, 10)); };
      polje('Objekat', o.objekat, L, D - L); y += 28; polje('Investitor', o.investitor, L, W2); polje('Izvođač', o.izvodjac, L + W2, W2); y += 28; polje('Ugovor o građenju', o.ugovor, L, W2); polje('Dio objekta', q.faza, L + W2, W2); y += 36;
      naslov('Stavka'); x.font = F(500, 10); { const r = prelomi(x, q.opis, D - L - 12); let i = 0; while (i < r.length) { if (y + 21 > dno) nova(); const n = Math.min(r.length - i, Math.max(1, Math.floor((dno - y - 8) / 13))); okvir(L, y, D - L, n * 13 + 8); for (let j = 0; j < n; j++) t(r[i + j], L + 6, y + 10 + j * 13, F(500, 10)); y += n * 13 + 8; i += n; } }
      mjesta(28); { const p = [['Pozicija u predmjeru', q.poz], ['Jedinica mjere', q.jm], ['Ugovorena količina', q.ugovoreno], ...(q.projekat ? [['Količina po projektu', q.projekat]] : [])], w = (D - L) / p.length; p.forEach(([n, v], i) => polje(n, v, L + i * w, w)); y += 38; }
      const s = D - L; tab([['R.br.', 28], ['Datum', 54], ['List dnevnika', 46], ['Mjesto', (s - 198) * 0.48], ['Račun', (s - 198) * 0.52], [`Količina (${q.jm})`, 70, 1]], q.redovi, null, 5); y += 10;
      mjesta(4 * 19 + 10); q.zbir.forEach(([n, v], i) => { const Y = y + i * 19, z = i === 2, [m, u] = q.ovjera[i]; okvir(L, Y, W2, 19, z ? '#ececec' : ''); okvir(L + W2, Y, W2, 19, z ? '#ececec' : ''); t(n, L + 5, Y + 10, F(z ? 700 : 500, 9.5)); t(v, L + W2 - 5, Y + 10, F(700, 10), CRNA, 'right'); t(m, L + W2 + 5, Y + 10, F(z ? 700 : 500, 9.5)); t(u, D - 5, Y + 10, F(700, 10), CRNA, 'right'); }); y += 4 * 19 + 10;
      if ((q.crtezi || []).length) { // crteži: preko cijele širine ili po dva u redu
        const S2 = (D - L - 12) / 2; let prvi = true;
        for (let i = 0; i < q.crtezi.length;) { const a = q.crtezi[i], b = !a.puna && q.crtezi[i + 1] && !q.crtezi[i + 1].puna ? q.crtezi[i + 1] : null, x0 = ((x.font = F(600, 9)), (a.red || []).flatMap(r => prelomi(x, r, D - L))), h = Math.max(a.v, b ? b.v : 0) + 30 + x0.length * 12; if (y + h + (prvi ? 24 : 0) > dno) nova(); if (prvi) { naslov('Crteži uz obračun'); y += 6; prvi = false; }
          [a, b].forEach((c, j) => { if (!c) return; const X = L + j * (S2 + 12), w = c.puna ? D - L : S2; x.font = F(700, 9); prelomi(x, c.n, w).slice(0, 2).forEach((r, n) => t(r, X, y + 5 + n * 11, F(700, 9))); x.save(); c.crtaj(x, X, y + 20, w); x.restore(); }); x0.forEach((r, n) => t(r, L, y + 20 + a.v + 8 + n * 12, F(600, 9))); y += h; i += b ? 2 : 1; }
      }
      if (sl.length) { naslov('Skice i fotografije'); y += 6; for (let i = 0; i < sl.length; i += 2) { const p = sl.slice(i, i + 2), sir = (D - L - 10) / 2, v = p.map(({ s }) => { const r = Math.min(sir / s.width, 200 / s.height); return [s.width * r, s.height * r]; }), h = Math.max(...v.map(r => r[1])); mjesta(h + 22); p.forEach(({ s, t: op }, j) => { const X = L + j * (sir + 10); x.drawImage(s, X + (sir - v[j][0]) / 2, y, v[j][0], v[j][1]); t(stane(op, F(500, 9), sir), X + sir / 2, y + h + 8, F(500, 9), SIVA, 'center'); }); y += h + 22; } }
      if (y + 110 > dno) nova(); potpisi();
    }
    if (d.a4.naslovna) {
      list = null; br = 0; nova(); y = 130; t(IME, (L + D) / 2, y, F(700, 28), CRNA, 'center'); t(`za ${d.a4.mjesec}`, (L + D) / 2, y + 32, F(500, 15), CRNA, 'center'); y += 80;
      for (const [n, v] of d.a4.polja) { x.font = F(600, 12); const l = v ? prelomi(x, v, D - L - 190) : [''], h = Math.max(30, l.length * 16 + 14); okvir(L, y, 180, h, '#ececec'); okvir(L + 180, y, D - L - 180, h); t(n, L + 7, y + h / 2, F(600, 10.5)); l.forEach((s, i) => t(s, L + 187, y + h / 2 + (i - (l.length - 1) / 2) * 16, F(600, 12))); y += h; } potpisi();
      if (d.a4.knjiga) zbirno(); else {
      nova(); y = 60; t('Listovi u ovom dnevniku', L, y, F(700, 15)); y += 20; const w = (D - L) / 2, po = Math.ceil(d.a4.listovi.length / 2); d.a4.listovi.forEach((l, i) => { const X = L + (i >= po ? w : 0), Y = y + (i % po) * 22; okvir(X, Y, w, 22); t(`List ${l.br}`, X + 7, Y + 12, F(700, 10.5)); t(`${l.datum}, ${l.dan}`, X + 62, Y + 12, F(500, 10.5)); }); y += po * 22 + 30;
      t(`Dnevnik je zaključen s ukupno ${d.a4.listovi.length} dnevnih listova.`, L, y, F(500, 11)); y += 24; t('Mjesto i datum: ______________________________', L, y, F(500, 11)); potpisi(); }
    }
    if (d.a4.knjiga) { for (const q of d.a4.listovi) await listKnjige(q); zavrsi(); return str; }
    for (const q of d.a4.listovi) {
      list = q; br = 0; const sl = await q.slike(); nova(); const o = q.o, W2 = (D - L) / 2, red = (n, v, X, w) => { okvir(X, y, w, 30); t(n, X + 5, y + 8, F(500, 8), SIVA); t(v ? stane(v, F(600, 10.5), w - 10) : '', X + 5, y + 21, F(600, 10.5)); };
      red('Objekat', o.objekat, L, D - L); y += 30; red('Investitor', o.investitor, L, W2); red('Izvođač', o.izvodjac, L + W2, W2); y += 30; red('Ugovor o građenju', o.ugovor, L, W2); red('Građevinska dozvola', o.dozvola, L + W2, W2); y += 30;
      red('Vremenske prilike', q.vrijeme, L, W2); red('Radno vrijeme', q.od ? `od ${q.od} do ${q.do}` : 'od ________ do ________', L + W2, W2 * 0.6); red('Ljudi na poslu', String(q.ukupno), L + W2 * 1.6, W2 * 0.4); y += 30; red('Zastoj u radu (trajanje i razlog)', q.zastoj, L, D - L); y += 40;
      const n = Math.max(5, Math.min(12, Math.max(q.ljudi.length, q.masine.length))), kol = (ime, l, X) => { okvir(X, y, W2, 17, '#ececec'); t(ime, X + 6, y + 9, F(700, 10)); t('broj', X + W2 - 6, y + 9, F(500, 8.5), SIVA, 'right'); const p = l.length > n ? [...l.slice(0, n - 1), ['ostalo', l.slice(n - 1).reduce((s, r) => s + r[1], 0)]] : l; for (let i = 0; i < n; i++) { okvir(X, y + 17 + i * 15, W2, 15); if (p[i]) { t(stane(p[i][0], F(500, 10), W2 - 40), X + 6, y + 25 + i * 15, F(500, 10)); t(String(p[i][1]), X + W2 - 8, y + 25 + i * 15, F(600, 10), CRNA, 'right'); } } };
      kol('Radna snaga', q.ljudi, L); kol('Mašine i vozila', q.masine, L + W2); y += 27 + n * 15;
      naslov('Opis izvedenih radova'); x.font = F(500, 11); linije([...(q.ispravka ? prelomi(x, q.ispravka, D - L - 8) : []), ...(q.neradni ? ['Neradni dan.'] : []), ...(q.opis ? prelomi(x, q.opis, D - L - 8) : [])], dno); nova();
      tabela('Stavke iz predmjera na kojima se radilo', (q.stavke || []).map(s => [s, '', ''])); tabela('Izvedene količine', q.kol); tabela('Primljen materijal', q.pri);
      if (sl.length) { naslov('Fotografije'); y += 6; for (let i = 0; i < sl.length; i += 2) { const p = sl.slice(i, i + 2), sir = (D - L - 10) / 2, v = p.map(s => { const r = Math.min(sir / s.width, (sl.length > 2 ? 135 : 165) / s.height); return [s.width * r, s.height * r]; }), h = Math.max(...v.map(r => r[1])); mjesta(h + 8); p.forEach((s, j) => x.drawImage(s, L + j * (sir + 10) + (sir - v[j][0]) / 2, y, v[j][0], v[j][1])); y += h + 8; } y += 4; }
      for (const [n, v] of [['Uzeti uzorci i ispitivanja', q.uzorci], ['Posjete i inspekcija', q.posjete], ['Povrede na radu', q.povrede]]) { // prazno ostaje za upis rukom
        x.font = F(500, 10.5); const l = v ? prelomi(x, v, D - L - 152) : [], h = Math.max(25, l.length * 14 + 8); mjesta(h); okvir(L, y, 140, h, '#ececec'); okvir(L + 140, y, D - L - 140, h); t(n, L + 6, y + h / 2, F(700, 9.5)); l.forEach((r, i) => t(r, L + 146, y + 12 + i * 14, F(500, 10.5))); y += h;
      } y += 8;
      x.font = F(500, 11); let nz = q.nadzor ? prelomi(x, q.nadzor, D - L - 8) : [];
      if (y + 17 + Math.max(3, nz.length) * 19 + 110 > dno) nova(); if (br % 2) { naslov('Nalozi i primjedbe nadzornog organa'); linije(nz, dno); nz = []; nova(); naslov('Nalozi i primjedbe nadzornog organa (nastavak)'); } else naslov('Nalozi i primjedbe nadzornog organa'); linije(nz, dno - 110); potpisi(q.o);
    }
    zavrsi(); return str;
  }

  async function build(d) {
    const slova = JSON.stringify(d) + 'Ukupno Strana od 0123456789 …';
    await Promise.all([500, 600, 700].map(w => document.fonts.load(`${w} 17px Arimo`, slova))).catch(() => {});
    POT = self.potpisZaPdf ? await self.potpisZaPdf(!!d.a4) : null;
    const PO_STRANI = d.poStrani || 22, dijelovi = []; for (let i = 0; d.redovi && i < d.redovi.length; i += PO_STRANI) dijelovi.push(d.redovi.slice(i, i + PO_STRANI));
    const str = d.a4 ? await a4(d) : d.blokovi ? dopis(d) : d.stavke ? spisak(d) : dijelovi.map((p, i) => strana(d, p, i + 1, dijelovi.length));
    const enc = new TextEncoder(), out = [], poz = []; let n = 0;
    const pisi = b => { b = typeof b === 'string' ? enc.encode(b) : b; out.push(b); n += b.length; };
    const obj = (i, ...delovi) => { poz[i] = n; pisi(`${i} 0 obj\n`); delovi.forEach(pisi); pisi('\nendobj\n'); };
    pisi('%PDF-1.4\n%\u00e2\u00e3\n');
    obj(1, d.a4 ? '<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</Duplex/DuplexFlipLongEdge/PrintScaling/None>>>>' : '<</Type/Catalog/Pages 2 0 R>>');
    obj(2, `<</Type/Pages/Count ${str.length}/Kids[${str.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
    str.forEach((s, i) => {
      const p = 3 + i * 3, cmd = `q ${s.W || W} 0 0 ${s.H} 0 0 cm /I Do Q`;
      obj(p, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${s.W || W} ${s.H}]/Resources<</XObject<</I ${p + 1} 0 R>>>>/Contents ${p + 2} 0 R>>`);
      obj(p + 1, `<</Type/XObject/Subtype/Image/Width ${s.c.width}/Height ${s.c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${s.jpg.length}>>stream\n`, s.jpg, '\nendstream');
      obj(p + 2, `<</Length ${cmd.length}>>stream\n${cmd}\nendstream`);
    });
    const xref = n;
    pisi(`xref\n0 ${poz.length}\n0000000000 65535 f \n${poz.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${poz.length}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
    const sve = new Uint8Array(n); let o = 0; for (const b of out) { sve.set(b, o); o += b.length; }
    return sve;
  }
  return { build };
})();
