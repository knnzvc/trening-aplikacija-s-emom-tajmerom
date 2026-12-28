'use strict';
/* PDF za čitanje na telefonu: tri kolone ili spisak s opisom. Stranice se crtaju na platnu, pa rade sva slova bez ugrađenog fonta. */
const PDF = (() => {
  const W = 360, K = 3, M = 18, X2 = 222, X3 = W - M;
  const F = (w, s) => `${w} ${s}px Arimo, Arial, sans-serif`;

  /* Dijeli ime u najviše dva reda */
  function redovi(x, t, sir) {
    if (x.measureText(t).width <= sir) return [t];
    let a = ''; const r = t.split(' ');
    while (r.length > 1 && x.measureText((a + ' ' + r[0]).trim()).width <= sir) a = (a + ' ' + r.shift()).trim();
    let b = r.join(' '); const cijelo = b;
    while (b && x.measureText(b + (b === cijelo ? '' : '…')).width > sir) b = b.slice(0, -1);
    return [a, b + (b === cijelo ? '' : '…')].filter(Boolean);
  }

  /* d: {naslov, podnaslov, glave:[3], iznos2 i četvrta glava za još jednu kolonu, kol (desne ivice druge i treće), poStrani, red (visina), jak (srednja kolona istaknuta), napomena, redovi:[{ime, sati, iznos, minus}], sati, iznos} */
  function strana(d, dio, br, od) {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    const cet = d.glave.length > 3, [A, B] = d.kol || (cet ? [196, 272] : [X2, X3]);
    x.font = F(600, 17); const imena = dio.map(r => redovi(x, r.ime, A - 46 - M)), vis = imena.map(i => i.length > 1 ? 54 : d.red || 40);
    const zadnja = br === od, H = 122 + vis.reduce((a, b) => a + b, 0) + (zadnja ? 64 + (d.napomena ? 24 : 0) : 0) + (od > 1 ? 26 : 0) + 18;
    c.width = W * K; c.height = H * K; x.scale(K, K); x.textBaseline = 'middle';
    const t = (s, X, y, font, boja, desno) => { x.font = font; x.fillStyle = boja; x.textAlign = desno ? 'right' : 'left'; x.fillText(s, X, y); };
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#24282b'; x.fillRect(0, 0, W, 78);
    t(d.naslov, M, 30, F(700, 24), '#fff'); t(d.podnaslov, M, 57, F(500, 15), '#d0d4d7');
    t(d.glave[0], M, 101, F(600, 14), '#5c6268'); t(d.glave[1], A, 101, F(600, 14), '#5c6268', true); t(d.glave[2], B, 101, F(600, 14), '#5c6268', true); if (cet) t(d.glave[3], X3, 101, F(600, 14), '#5c6268', true);
    let y = 118;
    dio.forEach((r, i) => {
      const h = vis[i]; x.fillStyle = i % 2 ? '#fff' : '#f3f4f5'; x.fillRect(0, y, W, h);
      imena[i].forEach((s, j) => t(s, M, y + h / 2 + (imena[i].length > 1 ? j * 20 - 10 : 0), F(600, 17), '#1b1d1f'));
      t(r.sati, A, y + h / 2, F(d.jak ? 700 : 500, 17), '#1b1d1f', true); t(r.iznos, B, y + h / 2, F(d.jak ? 500 : 700, d.jak ? 17 : 18), r.minus ? '#a3260f' : '#1b1d1f', true); if (cet) t(r.iznos2, X3, y + h / 2, F(d.jak ? 500 : 700, d.jak ? 17 : 18), r.minus ? '#a3260f' : '#1b1d1f', true); y += h;
    });
    if (zadnja) {
      x.fillStyle = '#ffc400'; x.fillRect(0, y + 8, W, 48);
      t('Ukupno', M, y + 32, F(700, 18), '#1b1d1f'); t(d.sati, A, y + 32, F(700, 17), '#1b1d1f', true); t(d.iznos, B, y + 32, F(700, cet ? 18 : 19), '#1b1d1f', true); if (cet) t(d.iznos2, X3, y + 32, F(700, 18), '#1b1d1f', true);
      if (d.napomena) t(d.napomena, M, y + 74, F(500, 13), '#5c6268');
    }
    if (od > 1) t(`Strana ${br} od ${od}`, X3, H - 18, F(500, 13), '#5c6268', true);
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
        while (x.measureText(r).width > sir) { let n = r.length - 1; while (n > 1 && x.measureText(r.slice(0, n)).width > sir) n--; out.push(r.slice(0, n)); r = r.slice(n); }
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
      x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#24282b'; x.fillRect(0, 0, W, 78);
      t(d.naslov, M, 30, F(700, 24), '#fff'); t(d.podnaslov, M, 57, F(500, 15), '#d0d4d7'); let y = 78;
      l.forEach((s, i) => {
        x.fillStyle = i % 2 ? '#fff' : '#f3f4f5'; x.fillRect(0, y, W, s.h); x.fillStyle = s.ok ? '#2f7d4f' : '#a3260f'; x.fillRect(0, y, 6, s.h); let z = y + 23;
        s.a.forEach(q => { t(q, M, z, F(700, 17), '#1b1d1f'); z += 22; }); s.b.forEach(q => { t(q, M, z, F(500, 16), '#1b1d1f'); z += 21; });
        t(s.stanje, M, z, F(600, 14), s.ok ? '#2f7d4f' : '#a3260f'); y += s.h;
      });
      if (str.length > 1) t(`Strana ${n + 1} od ${str.length}`, X3, H - 15, F(500, 13), '#5c6268', true);
      return slika(c, H);
    });
  }

  async function build(d) {
    const slova = JSON.stringify(d) + 'Ukupno Strana od 0123456789 …';
    await Promise.all([500, 600, 700].map(w => document.fonts.load(`${w} 17px Arimo`, slova))).catch(() => {});
    const PO_STRANI = d.poStrani || 22, dijelovi = []; for (let i = 0; d.redovi && i < d.redovi.length; i += PO_STRANI) dijelovi.push(d.redovi.slice(i, i + PO_STRANI));
    const str = d.stavke ? spisak(d) : dijelovi.map((p, i) => strana(d, p, i + 1, dijelovi.length));
    const enc = new TextEncoder(), out = [], poz = []; let n = 0;
    const pisi = b => { b = typeof b === 'string' ? enc.encode(b) : b; out.push(b); n += b.length; };
    const obj = (i, ...delovi) => { poz[i] = n; pisi(`${i} 0 obj\n`); delovi.forEach(pisi); pisi('\nendobj\n'); };
    pisi('%PDF-1.4\n%\u00e2\u00e3\n');
    obj(1, '<</Type/Catalog/Pages 2 0 R>>');
    obj(2, `<</Type/Pages/Count ${str.length}/Kids[${str.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
    str.forEach((s, i) => {
      const p = 3 + i * 3, cmd = `q ${W} 0 0 ${s.H} 0 0 cm /I Do Q`;
      obj(p, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${s.H}]/Resources<</XObject<</I ${p + 1} 0 R>>>>/Contents ${p + 2} 0 R>>`);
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
