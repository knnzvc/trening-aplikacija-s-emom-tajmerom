'use strict';
/* Račun za Metar, bez ekrana. Tačke su [x, y] u pikselima slike, a mjere u milimetrima. */
const Racun = (() => {
  /** Matrica 3x3 koja četiri tačke p prevodi u četiri tačke r. Vraća null ako tri leže na pravoj. */
  function homografija(p, r) {
    const A = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = p[i], [u, v] = r[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (let k = 0; k < 8; k++) {
      let m = k;
      for (let i = k + 1; i < 8; i++) if (Math.abs(A[i][k]) > Math.abs(A[m][k])) m = i;
      if (Math.abs(A[m][k]) < 1e-9) return null;
      [A[k], A[m]] = [A[m], A[k]];
      for (let i = 0; i < 8; i++) if (i !== k) { const f = A[i][k] / A[k][k]; for (let j = k; j < 9; j++) A[i][j] -= f * A[k][j]; }
    }
    return [...A.map((a, i) => a[8] / a[i]), 1];
  }
  const tezina = (H, p) => H[6] * p[0] + H[7] * p[1] + H[8];
  const primijeni = (H, p) => { const w = tezina(H, p); return [(H[0] * p[0] + H[1] * p[1] + H[2]) / w, (H[3] * p[0] + H[4] * p[1] + H[5]) / w]; };
  const razmak = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const sredina = q => [q.reduce((s, p) => s + p[0], 0) / q.length, q.reduce((s, p) => s + p[1], 0) / q.length];
  /** Uglovi redom oko sredine, da redoslijed povlačenja ne bude bitan. */
  function poredaj(q) { const [x, y] = sredina(q); return [...q].sort((a, b) => Math.atan2(a[1] - y, a[0] - x) - Math.atan2(b[1] - y, b[0] - x)); }
  const pravougaonik = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];
  const ispupcen = q => { const z = q.map((a, i) => { const b = q[(i + 1) % 4], c = q[(i + 2) % 4]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); }); return z.every(v => v > 1) || z.every(v => v < -1); };

  /** Da li je duža strana prva (0-1) ili druga (1-2). Kosa slika vara dužine u pikselima, pa se poredi sa kamerom telefona: žiža iz podataka slike, a bez njih kao glavna kamera, oko 0,75 duže strane. */
  function duzaJePrva(q, w, h, sl) {
    const f = (sl.ziza ? sl.ziza / 34.6 : .75) * Math.max(sl.w, sl.h); // 34,6 mm je duža strana slike 4:3 s dijagonalom filma 35 mm
    const greska = (a, b) => {
      const H = homografija(pravougaonik(a, b), q); if (!H) return 9;
      const k = i => Math.hypot((H[i] - sl.w / 2 * H[i + 6]) / f, (H[i + 3] - sl.h / 2 * H[i + 6]) / f, H[i + 6]);
      return Math.abs(Math.log(k(0) / k(1)));
    };
    return greska(w, h) <= greska(h, w);
  }
  /** Ravan u kojoj leži mjera: q su uglovi na slici, w i h duža i kraća strana, okreni = korisnik je zamijenio strane. */
  function ravan(q, w, h, sl, okreni) {
    const u = poredaj(q); if (!ispupcen(u)) return null;
    const prva = duzaJePrva(u, w, h, sl) !== !!okreni, r = prva ? pravougaonik(w, h) : pravougaonik(h, w), H = homografija(u, r);
    return H && { H, u, r, prva, znak: Math.sign(tezina(H, sredina(u))) };
  }
  function duzina(R, a, b) { return tezina(R.H, a) * R.znak > 1e-4 && tezina(R.H, b) * R.znak > 1e-4 ? razmak(primijeni(R.H, a), primijeni(R.H, b)) : NaN; }
  /** Procjena greške (oko 95 %): koliko se dužina mijenja kad svaka tačka promaši za malo, i krivina objektiva: pola procenta, a kod ultraširokog dva. */
  function greska(R, a, b, sl) {
    const s = Math.max(sl.w, sl.h) / 1500, L = duzina(R, a, b), t = [...R.u, a, b]; let z = 0;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
      const n = t.map(p => [...p]); n[i][j] += s;
      const H = homografija(n.slice(0, 4), R.r); if (!H) return NaN;
      z += (razmak(primijeni(H, n[4]), primijeni(H, n[5])) - L) ** 2;
    }
    return Math.hypot(2 * Math.sqrt(z), (sl.ziza && sl.ziza < 20 ? .02 : .005) * L);
  }

  /* --- Traženje kartice oko dodirnute tačke --- */
  function omotac(t) {
    t.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const pola = l => { const o = []; for (const p of l) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; };
    return [...pola(t), ...pola([...t].reverse())];
  }
  const povrsina = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0)) / 2;
  /** Najveći četverougao s vrhovima na omotaču. */
  function cetverougao(o) {
    while (o.length > 48) o = o.filter((_, i) => i % 2 === 0);
    const n = o.length, T = (i, j, k) => Math.abs((o[j][0] - o[i][0]) * (o[k][1] - o[i][1]) - (o[j][1] - o[i][1]) * (o[k][0] - o[i][0]));
    let naj = 0, q = null;
    for (let i = 0; i < n; i++) for (let k = i + 2; k < n; k++) {
      let a = 0, aj = 0, b = 0, bj = 0;
      for (let j = i + 1; j < k; j++) { const v = T(i, j, k); if (v > a) { a = v; aj = j; } }
      for (let j = k + 1; j < n + i; j++) { const v = T(i, j % n, k); if (v > b) { b = v; bj = j % n; } }
      if (a && b && a + b > naj) { naj = a + b; q = [o[i], o[aj], o[k], o[bj]]; }
    }
    return q;
  }
  /** Prava kroz tačke: [nx, ny, d], uz odbacivanje onih koje odskaču. */
  function prava(t) {
    let P = null;
    for (let krug = 0; krug < 4; krug++) {
      if (t.length < 6) return P;
      const [x, y] = sredina(t); let a = 0, b = 0, c = 0;
      for (const p of t) { a += (p[0] - x) ** 2; b += (p[0] - x) * (p[1] - y); c += (p[1] - y) ** 2; }
      const u = Math.atan2(2 * b, a - c) / 2, n = [-Math.sin(u), Math.cos(u)]; P = [...n, n[0] * x + n[1] * y];
      const o = t.map(p => Math.abs(p[0] * P[0] + p[1] * P[1] - P[2])), med = [...o].sort((p, q) => p - q)[o.length >> 1];
      t = t.filter((_, i) => o[i] <= Math.max(.7, 2.5 * med));
    }
    return P;
  }
  const presjek = (p, q) => { const d = p[0] * q[1] - p[1] * q[0]; return Math.abs(d) < 1e-6 ? null : [(p[2] * q[1] - p[1] * q[2]) / d, (p[0] * q[2] - p[2] * q[0]) / d]; };

  /** sl = { w, h, mala: { w, h, d: RGBA smanjene slike }, d: RGBA cijele slike }. Vraća četiri ugla ili null. */
  function nadji(sl, dodir) {
    /* Dodir može pasti na čip ili slovo, pa se probaju i mjesta oko njega */
    const r = Math.max(sl.w, sl.h);
    for (const k of [0, .02, .04, .07]) for (let i = 0; i < (k ? 8 : 1); i++) {
      const q = okoTacke(sl, [dodir[0] + k * r * Math.cos(i * Math.PI / 4), dodir[1] + k * r * Math.sin(i * Math.PI / 4)]);
      if (q && unutra(poredaj(q), dodir)) return q;
    }
    return null;
  }
  const unutra = (q, p) => q.every((a, i) => { const b = q[(i + 1) % 4]; return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0; });
  function okoTacke(sl, dodir) {
    const { w, h, d } = sl.mala, k = sl.w / w, sx = Math.round(dodir[0] / k), sy = Math.round(dodir[1] / k);
    if (sx < 2 || sy < 2 || sx > w - 3 || sy > h - 3) return null;
    const boja = [0, 0, 0];
    for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) for (let c = 0; c < 3; c++) boja[c] += d[((sy + y) * w + sx + x) * 4 + c] / 9;
    let naj = null;
    for (const [T, korak] of [[22, 10], [38, 14], [60, 18], [85, 24], [38, 60], [60, 60]]) {
      const vid = new Uint8Array(w * h), red = [sy * w + sx], lijevo = new Int32Array(h).fill(w), desno = new Int32Array(h).fill(-1);
      vid[red[0]] = 1; let n = 0, rub = 0;
      while (red.length) {
        const i = red.pop(), x = i % w, y = (i - x) / w; n++;
        if (x < lijevo[y]) lijevo[y] = x; if (x > desno[y]) desno[y] = x;
        if (!x || !y || x === w - 1 || y === h - 1) { if (++rub > 3) break; continue; }
        for (const j of [i - 1, i + 1, i - w, i + w]) {
          if (vid[j]) continue;
          let a = 0, b = 0; for (let c = 0; c < 3; c++) { a = Math.max(a, Math.abs(d[j * 4 + c] - boja[c])); b = Math.max(b, Math.abs(d[j * 4 + c] - d[i * 4 + c])); }
          if (a <= T && b <= korak) { vid[j] = 1; red.push(j); }
        }
      }
      if (rub > 3 || n < w * h * .0012 || n > w * h * .7) continue;
      const t = []; for (let y = 0; y < h; y++) if (desno[y] >= 0) t.push([lijevo[y], y], [desno[y] + 1, y], [lijevo[y], y + 1], [desno[y] + 1, y + 1]);
      const o = omotac(t), q = cetverougao(o); if (!q) continue;
      const P = povrsina(o), ocjena = povrsina(q) / P;
      if (ocjena < .9 || n / P < .45) continue;
      if (!naj || ocjena * Math.min(1, n / P + .25) > naj.ocjena) naj = { ocjena: ocjena * Math.min(1, n / P + .25), q };
    }
    if (!naj) return null;
    /* Ivice se zatim traže u punoj slici: najveći skok svjetline poprijeko na svaku stranu. */
    const grubo = poredaj(naj.q.map(p => [p[0] * k, p[1] * k])), S = (x, y) => {
      x = Math.min(sl.w - 1, Math.max(0, Math.round(x))); y = Math.min(sl.h - 1, Math.max(0, Math.round(y)));
      const i = (y * sl.w + x) * 4; return [sl.d[i], sl.d[i + 1], sl.d[i + 2]];
    };
    const [cx, cy] = sredina(grubo), prave = grubo.map((a, i) => {
      const b = grubo[(i + 1) % 4], L = razmak(a, b); let nx = (b[1] - a[1]) / L, ny = (a[0] - b[0]) / L;
      if ((a[0] - cx) * nx + (a[1] - cy) * ny < 0) { nx = -nx; ny = -ny; }
      const R = Math.max(4, Math.min(5 * k, L * .07)), t = [];
      for (let s = .14; s <= .861; s += .015) {
        const x = a[0] + (b[0] - a[0]) * s, y = a[1] + (b[1] - a[1]) * s; let naj = 24, kod = null;
        for (let r = -R; r <= R; r++) {
          let g = 0; const u = [0, 0, 0], v = [0, 0, 0];
          for (let m = 1; m < 4; m++) { const p = S(x + nx * (r - m), y + ny * (r - m)), q = S(x + nx * (r + m), y + ny * (r + m)); for (let c = 0; c < 3; c++) { u[c] += p[c]; v[c] += q[c]; } }
          for (let c = 0; c < 3; c++) g += Math.abs(u[c] - v[c]) / 3;
          if (g > naj) { naj = g; kod = r; }
        }
        if (kod !== null) t.push([x + nx * kod, y + ny * kod]);
      }
      return prava(t) || [nx, ny, nx * a[0] + ny * a[1]];
    });
    const fino = prave.map((p, i) => presjek(prave[(i + 3) % 4], p)), dobro = fino.every((p, i) => p && razmak(p, grubo[i]) < Math.max(10 * k, .12 * razmak(grubo[0], grubo[2])));
    return dobro && ispupcen(fino) ? fino : grubo;
  }
  /** Žiža preračunata na film 35 mm iz EXIF podataka JPEG-a (ArrayBuffer), ili 0. Ultraširoka kamera ima oko 13, glavna oko 26, zum 50 i više. */
  function ziza(buf) {
    try {
      const d = new DataView(buf); if (d.getUint16(0) !== 0xFFD8) return 0;
      for (let i = 2; i + 4 < d.byteLength && d.getUint8(i) === 0xFF; i += 2 + d.getUint16(i + 2)) {
        if (d.getUint16(i) !== 0xFFE1 || d.getUint32(i + 4) !== 0x45786966) continue;
        const t = i + 10, le = d.getUint16(t) === 0x4949;
        const trazi = (ifd, oznaka) => { for (let n = d.getUint16(ifd, le), k = 0; k < n; k++) { const e = ifd + 2 + k * 12; if (d.getUint16(e, le) === oznaka) return e; } return 0; };
        const p = trazi(t + d.getUint32(t + 4, le), 0x8769), e = p && trazi(t + d.getUint32(p + 8, le), 0xA405), f = e ? d.getUint16(e + 8, le) : 0;
        return f >= 8 && f <= 600 ? f : 0;
      }
    } catch (e) { /* krnji podaci: kao da ih nema */ }
    return 0;
  }
  return { ziza, homografija, primijeni, razmak, sredina, poredaj, ravan, duzina, greska, nadji };
})();
if (typeof module !== 'undefined') module.exports = Racun;
