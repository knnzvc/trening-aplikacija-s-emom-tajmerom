'use strict';
/* PDF za čitanje na telefonu: tri kolone ili spisak s opisom. Stranice se crtaju na platnu, pa rade sva slova bez ugrađenog fonta. */
const PDF = (() => {
  const W = 360, K = 3, M = 18, X2 = 222, X3 = W - M;
  const F = (w, s) => `${w} ${s}px Arimo, Arial, sans-serif`;

  /* d: {naslov, podnaslov, glave:[3], iznos2 i četvrta glava za još jednu kolonu, kol (desne ivice druge i treće), poStrani, red (visina), jak (srednja kolona istaknuta), napomena, redovi:[{ime, sati, iznos, minus}], sati, iznos} */
  function strana(d, dio, br, od) {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    const cet = d.glave.length > 3, [A, B] = d.kol || (cet ? [196, 272] : [X2, X3]);
    x.font = F(600, 17); const imena = dio.map(r => prelomi(x, r.ime, A - 46 - M)), vis = imena.map(i => i.length > 1 ? 14 + 20 * i.length : d.red || 40);
    const zadnja = br === od, H = 122 + vis.reduce((a, b) => a + b, 0) + (zadnja ? 64 + (d.napomena ? 24 : 0) : 0) + (od > 1 ? 26 : 0) + 18;
    c.width = W * K; c.height = H * K; x.scale(K, K); x.textBaseline = 'middle';
    const t = (s, X, y, font, boja, desno) => { x.font = font; x.fillStyle = boja; x.textAlign = desno ? 'right' : 'left'; x.fillText(s, X, y); };
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#1a3e62'; x.fillRect(0, 0, W, 78);
    t(d.naslov, M, 30, F(700, 24), '#fff'); t(d.podnaslov, M, 57, F(500, 15), '#e0ebf5');
    t(d.glave[0], M, 101, F(600, 14), '#51647a'); t(d.glave[1], A, 101, F(600, 14), '#51647a', true); t(d.glave[2], B, 101, F(600, 14), '#51647a', true); if (cet) t(d.glave[3], X3, 101, F(600, 14), '#51647a', true);
    let y = 118;
    dio.forEach((r, i) => {
      const h = vis[i]; x.fillStyle = i % 2 ? '#fff' : '#e9f1f8'; x.fillRect(0, y, W, h);
      imena[i].forEach((s, j) => t(s, M, y + h / 2 + (j - (imena[i].length - 1) / 2) * 20, F(600, 17), '#1b1d1f'));
      t(r.sati, A, y + h / 2, F(d.jak ? 700 : 500, 17), '#1b1d1f', true); t(r.iznos, B, y + h / 2, F(d.jak ? 500 : 700, d.jak ? 17 : 18), r.minus ? '#a3260f' : '#1b1d1f', true); if (cet) t(r.iznos2, X3, y + h / 2, F(d.jak ? 500 : 700, d.jak ? 17 : 18), r.minus ? '#a3260f' : '#1b1d1f', true); y += h;
    });
    if (zadnja) {
      x.fillStyle = '#3e6c9f'; x.fillRect(0, y + 8, W, 48);
      t('Ukupno', M, y + 32, F(700, 18), '#fff'); t(d.sati, A, y + 32, F(700, 17), '#fff', true); t(d.iznos, B, y + 32, F(700, cet ? 18 : 19), '#fff', true); if (cet) t(d.iznos2, X3, y + 32, F(700, 18), '#fff', true);
      if (d.napomena) t(d.napomena, M, y + 74, F(500, 13), '#51647a');
    }
    if (od > 1) t(`Strana ${br} od ${od}`, X3, H - 18, F(500, 13), '#51647a', true);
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
      const H = 78 + l.reduce((a, s) => a + s.h, 0) + (str.length > 1 ? 30 : 12), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W * K; c.height = H * K; x.scale(K, K); x.textBaseline = 'middle';
      const t = (s, X, y, f, boja, desno) => { x.font = f; x.fillStyle = boja; x.textAlign = desno ? 'right' : 'left'; x.fillText(s, X, y); };
      x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#1a3e62'; x.fillRect(0, 0, W, 78);
      t(d.naslov, M, 30, F(700, 24), '#fff'); t(d.podnaslov, M, 57, F(500, 15), '#e0ebf5'); let y = 78;
      l.forEach((s, i) => {
        x.fillStyle = i % 2 ? '#fff' : '#e9f1f8'; x.fillRect(0, y, W, s.h); x.fillStyle = s.ok ? '#2f7d4f' : '#a3260f'; x.fillRect(0, y, 6, s.h); let z = y + 23;
        s.a.forEach(q => { t(q, M, z, F(700, 17), '#1b1d1f'); z += 22; }); s.b.forEach(q => { t(q, M, z, F(500, 16), '#1b1d1f'); z += 21; });
        t(s.stanje, M, z, F(600, 14), s.ok ? '#2f7d4f' : '#a3260f'); y += s.h;
      });
      if (str.length > 1) t(`Strana ${n + 1} od ${str.length}`, X3, H - 15, F(500, 13), '#51647a', true);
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
      if (str.length > 1) { x.fillStyle = '#1a3e62'; x.fillRect(0, 0, SW, 26); t(d.naslov, L, 13, F(700, 12), '#fff'); y = 40; return; }
      m.font = F(700, 19); const a = prelomi(m, d.naslov, D - L); m.font = F(500, 12); const b = prelomi(m, d.podnaslov, D - L - 80), h = 22 + a.length * 23 + Math.max(1, b.length) * 16;
      x.fillStyle = '#1a3e62'; x.fillRect(0, 0, SW, h); x.fillStyle = '#7baacd'; x.fillRect(0, h, SW, 3); let z = 23; a.forEach(s => { t(s, L, z, F(700, 19), '#fff'); z += 23; }); b.forEach((s, i) => t(s, L, z - 2 + i * 16, F(500, 12), '#e0ebf5')); t(d.datum, D, z - 2, F(500, 12), '#e0ebf5', true); y = h + 18;
    };
    const mjesta = h => { if (y + h > DNO) nova(); }; nova();
    d.blokovi.forEach((b, n) => {
      if (b.v === 'p') { m.font = F(500, 12.5); for (const r of prelomi(m, b.t, D - L)) { mjesta(17); t(r, L, y + 8, F(500, 12.5)); y += 17; } y += 7; }
      else if (b.v === 'h' || b.v === 'h2') {
        const f = F(700, b.v === 'h' ? 14 : 13); m.font = f; const l = prelomi(m, b.t, D - L - 16), h = l.length * 18 + 8; mjesta(h + (d.blokovi[n + 1] && d.blokovi[n + 1].v === 'tab' ? 70 : 60)); y += 4;
        if (b.v === 'h') { x.fillStyle = '#dce8f3'; x.fillRect(L, y, D - L, h); x.fillStyle = '#3e6c9f'; x.fillRect(L, y, 4, h); } l.forEach((s, i) => t(s, b.v === 'h' ? L + 12 : L, y + 13 + i * 18, f)); y += h + 4;
      } else if (b.v === 'red') {
        m.font = F(500, 12); const l = prelomi(m, b.t, D - L - 126); m.font = F(500, 11); const s = b.s ? prelomi(m, b.s, D - L - 126) : [], r = [...l.map(q => [q, 0]), ...s.map(q => [q, 1])];
        mjesta(Math.min(r.length, 12) * 15 + 12); y += 5; t(b.br, L, y + 7, F(700, 12)); t(b.kol + ' ' + b.jm, D, y + 7, F(700, 12.5), '#1b1d1f', true);
        for (const [q, mali] of r) { if (y + 15 > DNO) nova(); t(q, L + 26, y + 7, F(500, mali ? 11 : 12), mali ? '#51647a' : '#1b1d1f'); y += 15; } y += 5; x.fillStyle = '#cfdbe7'; x.fillRect(L, y, D - L, 1);
      } else if (b.v === 'sl') { // slike po dvije u redu, jedna sama je veća; cijela slika se uvijek vidi
        y += 6;
        for (let i = 0; i < b.slike.length; i += 2) {
          const p = b.slike.slice(i, i + 2), sir = p.length > 1 ? (D - L - 10) / 2 : 260, v = p.map(s => { const q = Math.min(sir / s.width, 230 / s.height); return [s.width * q, s.height * q]; }), h = Math.max(...v.map(r => r[1])); mjesta(h + 10);
          p.forEach((s, j) => x.drawImage(s, L + j * (sir + 10) + (p.length > 1 ? (sir - v[j][0]) / 2 : 0), y, v[j][0], v[j][1])); y += h + 10;
        } y += 6;
      } else if (b.v === 'uk') { mjesta(26); t(b.t, L + 26, y + 13, F(700, 13)); t(b.kol, D, y + 13, F(700, 13), '#1b1d1f', true); y += 30; }
      else {
        const k = b.glave.length, o = b.sir || 60, kol = i => (i ? L + o + (D - L - o - 6) * i / (k - 1) : L + 6), red = (r, f, boja, pod) => { if (pod) { x.fillStyle = pod; x.fillRect(L, y, D - L, 19); } r.forEach((s, i) => t(String(s), kol(i), y + 10, f, boja, i > 0)); y += 19; }, glava = () => red(b.glave, F(600, 11.5), '#fff', '#3e6c9f');
        mjesta(60); glava(); b.redovi.forEach((r, i) => { if (y + 19 > DNO) { nova(); glava(); } red(r, F(500, 12), '#1b1d1f', i % 2 ? '#fff' : '#e9f1f8'); }); if (b.uk) { if (y + 19 > DNO) { nova(); glava(); } red(b.uk, F(700, 12.5), '#1b1d1f', '#c3d9ec'); } y += 10;
      }
    });
    return str.map((q, i) => { x = q.getContext('2d'); t(`Strana ${i + 1} od ${str.length}`, D, SH - 16, F(500, 11), '#51647a', true); return { ...slika(q, SH), W: SW }; });
  }

  async function build(d) {
    const slova = JSON.stringify(d) + 'Ukupno Strana od 0123456789 …';
    await Promise.all([500, 600, 700].map(w => document.fonts.load(`${w} 17px Arimo`, slova))).catch(() => {});
    const PO_STRANI = d.poStrani || 22, dijelovi = []; for (let i = 0; d.redovi && i < d.redovi.length; i += PO_STRANI) dijelovi.push(d.redovi.slice(i, i + PO_STRANI));
    const str = d.blokovi ? dopis(d) : d.stavke ? spisak(d) : dijelovi.map((p, i) => strana(d, p, i + 1, dijelovi.length));
    const enc = new TextEncoder(), out = [], poz = []; let n = 0;
    const pisi = b => { b = typeof b === 'string' ? enc.encode(b) : b; out.push(b); n += b.length; };
    const obj = (i, ...delovi) => { poz[i] = n; pisi(`${i} 0 obj\n`); delovi.forEach(pisi); pisi('\nendobj\n'); };
    pisi('%PDF-1.4\n%\u00e2\u00e3\n');
    obj(1, '<</Type/Catalog/Pages 2 0 R>>');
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
