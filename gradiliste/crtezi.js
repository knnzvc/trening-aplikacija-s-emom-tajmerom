'use strict';
/* Crteži uz građevinsku knjigu. Po projektu: presjek i izgled potpornog zida i slojevi kolovoza (PODACI.presjeci, izvučeno iz crteža projekta).
   Izvedeno stanje: kotirana skica iz mjera koje su upisane uz količinu. Isto se crta na ekranu i u PDF-u.
   Crtež: {n: naslov, puna: preko cijele širine, v: visina, red: tekst ispod, crtaj(x, X, Y, w)}, mjere na papiru u tačkama. */
const CRT = { linija: '#000', kota: '#444', izv: '#3f6c9f', ranije: '#b9cbe0', podloga: '#eef1f4', f: (d, v) => `${d} ${v}px Arial, sans-serif` };
const m2 = n => f3(r3(n)), presjeci = () => (typeof POD === 'function' && POD() && POD().presjeci) || [];

/* ---- Koji je zid i koje kampade ---- */
const jeZid = (s, y) => /potporn/i.test(`${stavkaK(s).opis} ${y.gdje || ''}`) || /\bpz ?\d|\bzid\w* ?\d/i.test(y.gdje || '');
function zidUpisa(s, y) {
  const P = presjeci(); if (!P.length || !jeZid(s, y)) return null; const g = golo(y.gdje || ''), faza = stavkaK(s).faza, m = y.mj || {}, br = (/\b(?:pz|zid\w*)[ .]*(?:br[ .]*)?(\d{1,2})\b/.exec(g) || [])[1];
  const od = m.od, kraj = m.do != null ? m.do : od, a = od != null ? Math.min(od, kraj) : null, b = od != null ? Math.max(od, kraj) : null, kraj0 = z => z.od + Math.max(z.duz, z.do - z.od);
  const l = P.filter(z => (!faza || z.faza === faza) && (br ? z.br === +br : a != null && a < kraj0(z) && b > z.od - (a === b ? 0.001 : 0))); if (l.length !== 1) return null;
  const z = l[0], k = new Set(), t = /\bkampad\w*[ .]*(?:br[ .]*)?((?:\d{1,2}(?:\s*(?:-|–|do|,|i)\s*)?)+)/.exec(g);
  if (t) for (const r of t[1].matchAll(/(\d{1,2})(?:\s*(?:-|–|do)\s*(\d{1,2}))?/g)) for (let i = +r[1]; i <= +(r[2] || r[1]); i++) if (i >= 1 && i <= z.n) k.add(i);
  if (!t && a != null && a !== b && Math.abs(z.do - z.od - z.duz) < 0.01) for (let i = 1; i <= z.n; i++) { const s0 = z.od + (i - 0.5) * 5; if (s0 > a && s0 < b) k.add(i); }
  return { z, k: [...k].sort((p, q) => p - q) };
}
const nizT = l => { const r = []; for (const i of l) { const p = r[r.length - 1]; if (p && p[1] === i - 1) p[1] = i; else r.push([i, i]); } return r.map(([a, b]) => a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`).join(', '); };
/* Beton zida po projektu za te kampade: svaka je duga 5 m */
function zidProjekat(z, k) { const po = {}; for (const i of k) po[z.niz[i - 1]] = (po[z.niz[i - 1]] || 0) + 1; const l = Object.entries(po).map(([t, n]) => [n, z.tip[t].a]); return { kol: r2(l.reduce((s, [n, a]) => s + r2(n * 5 * a), 0)), t: l.map(([n, a]) => `${n} × 5 × ${m2(a)}`).join(' + ') }; }
const betonZida = s => { const x = stavkaK(s); return x.jm === 'm³' && /potporn/i.test(x.opis) && /^\s*(beton|izrada.*beton)/i.test(x.opis); };
/* Za formu: presjek iz projekta kad su kampade istog tipa */
function presjekZaFormu(s, y) { if (!betonZida(s)) return null; const q = zidUpisa(s, y); if (!q || !q.k.length) return null; const t = new Set(q.k.map(i => q.z.niz[i - 1])); return t.size === 1 ? { zid: q.z.br, k: q.k, p: q.z.tip[[...t][0]].a, a: q.k.length * 5 } : null; }

/* ---- Crtanje ---- */
const ctxT = (x, s, X, Y, f, b = CRT.linija, al = 'left', bl = 'middle') => { x.font = f; x.fillStyle = b; x.textAlign = al; x.textBaseline = bl; x.fillText(s, X, Y); };
const put = (x, l, zatv) => { x.beginPath(); l.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); if (zatv) x.closePath(); };
const crta = (x, l, b = CRT.linija, d = 0.9) => { put(x, l); x.strokeStyle = b; x.lineWidth = d; x.stroke(); };
function srafura(x, l, boja, korak = 5) { x.save(); put(x, l, true); x.clip(); const X = l.map(p => p[0]), Y = l.map(p => p[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y); x.strokeStyle = boja; x.lineWidth = 0.6; x.beginPath(); for (let i = a - (d - c); i < b; i += korak) { x.moveTo(i, d); x.lineTo(i + d - c, c); } x.stroke(); x.restore(); }
/* Kota između dvije tačke, pomaknuta za o (upravno na pravac); tekst prati pravac */
function kota(x, a, b, o, t, v = 9) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, A = [a[0] + nx * o, a[1] + ny * o], B = [b[0] + nx * o, b[1] + ny * o], zn = Math.sign(o) || 1, uz = 3;
  crta(x, [[a[0] + nx * zn * 2, a[1] + ny * zn * 2], [A[0] + nx * zn * 3, A[1] + ny * zn * 3]], CRT.kota, 0.4); crta(x, [[b[0] + nx * zn * 2, b[1] + ny * zn * 2], [B[0] + nx * zn * 3, B[1] + ny * zn * 3]], CRT.kota, 0.4); crta(x, [A, B], CRT.kota, 0.5);
  for (const p of [A, B]) crta(x, [[p[0] - uz, p[1] + uz], [p[0] + uz, p[1] - uz]], CRT.linija, 0.9);
  let u = Math.atan2(dy, dx); if (u > Math.PI / 2 + 0.01 || u <= -Math.PI / 2 - 0.01) u += Math.PI; if (Math.abs(u - Math.PI / 2) < 0.02) u = -Math.PI / 2; x.save(); x.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); x.rotate(u); x.font = CRT.f(700, v); const w = x.measureText(t).width; x.fillStyle = '#fff'; x.fillRect(-w / 2 - 2, -v / 2 - 1, w + 4, v + 2); ctxT(x, t, 0, 0.5, CRT.f(700, v), CRT.linija, 'center'); x.restore();
}

/* ---- Izvedeno stanje, iz upisanih mjera ---- */
function crtezUpisa(y, rb, zid) {
  const m = y.mj || {}, r = racunMjera(m, y.jm), P = poljaM(y.jm); if (!r || r.fali || r.kol !== y.kol || !P.includes('a') || P.includes('g')) return null;
  const a = m.a > 0 ? m.a : r3(Math.abs(m.do - m.od)), st = X => [m.od, m.do][X] != null ? `km ${stacT([m.od, m.do][X])}` : '', pz = y.jm === 'm³' && m.p ? zid && zid.k.map(i => zid.z.tip[zid.z.niz[i - 1]]).find(t => t.a === m.p) : null, n = m.n > 1 ? `, ${f3(m.n)} kom. istih mjera` : '';
  return { n: `${rb ? `Upis ${rb}, ` : ''}${dmy(y.dan)}${y.gdje ? `, ${y.gdje}` : ''}`, v: y.jm === 'm³' ? 166 : y.jm === 'm²' ? 148 : 92, crtaj(x, X, Y, w) {
    const sr = X + w / 2, km = [0, 1].map(st).filter(Boolean).join(' – '); let dno = Y + 142;
    if (pz) { // presjek zida iz projekta, povučen u dužinu
      const bw = Math.max(...pz.p.map(p => p[0])), bh = Math.max(...pz.p.map(p => p[1])), kr = Math.min(96 / bh, 80 / bw), D = Y + 134, L = X + 36, dx = Math.min(90, w - bw * kr - 76), dy = -30, l = pz.p.map(([a, b]) => [L + a * kr, D - b * kr]), q = p => [p[0] + dx, p[1] + dy], sm = Math.sign(l.reduce((s, p, i) => { const r = l[(i + 1) % l.length]; return s + p[0] * r[1] - r[0] * p[1]; }, 0)) || 1;
      for (const [A, B] of l.map((p, i) => [p, l[(i + 1) % l.length]]).filter(([A, B]) => sm * ((B[1] - A[1]) * dx - (B[0] - A[0]) * dy) > 0.01).sort((a, b) => Math.max(b[0][0], b[1][0]) - Math.max(a[0][0], a[1][0]) < 0 ? -1 : 1)) { const f = [A, B, q(B), q(A)]; put(x, f, true); x.fillStyle = CRT.podloga; x.fill(); crta(x, [...f, A]); }
      put(x, l, true); x.fillStyle = '#fff'; x.fill(); srafura(x, l, CRT.izv, 6); crta(x, [...l, l[0]], CRT.linija, 1.3); const d = l.filter(p => D - p[1] < 2).sort((a, b) => b[0] - a[0])[0] || [L + bw * kr, D]; kota(x, d, q(d), 13, m2(a)); ctxT(x, `P = ${m2(m.p)} m²`, L + bw * kr / 2, D + 11, CRT.f(700, 9), CRT.linija, 'center'); dno = Y + 158;
    } else if (y.jm === 'm³') { dno = Y + 158; // kosa projekcija: prednja strana je presjek, a u dubinu ide dužina
      const b = m.p ? 1 : m.b, c = m.p ? 0.8 : m.c, o = Math.min(2.6, Math.max(0.38, b / c)), fw = o >= 1 ? 88 : Math.max(34, 88 * o), fh = o >= 1 ? Math.max(30, 88 / o) : 88, dx = Math.min(96, w - fw - 78), dy = -34, L = X + 34, D = Y + 132, A = [L, D], B = [L + fw, D], C = [L + fw, D - fh], E = [L, D - fh], q = p => [p[0] + dx, p[1] + dy];
      for (const l of [[E, C, q(C), q(E)], [B, q(B), q(C), C]]) { put(x, l, true); x.fillStyle = CRT.podloga; x.fill(); crta(x, [...l, l[0]]); } put(x, [A, B, C, E], true); x.fillStyle = '#fff'; x.fill(); srafura(x, [A, B, C, E], CRT.izv, 6); crta(x, [A, B, C, E, A], CRT.linija, 1.3);
      if (m.p) { const t = `P = ${m2(m.p)} m²`; x.font = CRT.f(700, 9.5); const s = x.measureText(t).width; x.fillStyle = '#fff'; x.fillRect(L + fw / 2 - s / 2 - 2, D - fh / 2 - 7, s + 4, 14); ctxT(x, t, L + fw / 2, D - fh / 2, CRT.f(700, 9.5), CRT.linija, 'center'); } else { kota(x, A, B, 14, m2(m.b)); kota(x, A, E, -16, m2(m.c)); }
      kota(x, B, q(B), 14, m2(a));
    } else if (y.jm === 'm²') {
      const o = Math.min(5, Math.max(0.5, a / m.b)), W = Math.min(w - 70, 92 * o), H = Math.max(28, Math.min(92, W / o)), L = sr - W / 2 + 10, T = Y + 18, l = [[L, T + H], [L + W, T + H], [L + W, T], [L, T]];
      srafura(x, l, CRT.izv, 6); crta(x, [...l, l[0]], CRT.linija, 1.3); kota(x, l[0], l[1], 14, m2(a)); kota(x, l[0], l[3], -16, m2(m.b)); ctxT(x, st(0), L, T - 7, CRT.f(500, 7.5), CRT.kota, 'center'); ctxT(x, st(1), L + W, T - 7, CRT.f(500, 7.5), CRT.kota, 'center'); dno = T + H + 30;
    } else { const L = X + 34, R = X + w - 34, T = Y + 36; dno = Y + 84; crta(x, [[L - 20, T], [R + 20, T]], CRT.kota, 0.5); crta(x, [[L, T], [R, T]], CRT.izv, 4); for (const q of [L, R]) crta(x, [[q, T - 12], [q, T + 12]]); ctxT(x, st(0), L, T - 20, CRT.f(600, 8.5), CRT.linija, 'center'); ctxT(x, st(1), R, T - 20, CRT.f(600, 8.5), CRT.linija, 'center'); kota(x, [L, T + 12], [R, T + 12], 14, m2(a)); }
    ctxT(x, `${y.jm === 'm' && !(m.n > 0) ? `${m2(a)} m` : r.t}${n}${km && y.jm === 'm³' ? `, ${km}` : ''}`, sr, dno, CRT.f(700, 9), CRT.linija, 'center');
  } };
}

/* ---- Po projektu: potporni zid ---- */
function crtezZida(s, z, sad, prije, upisi) {
  const sve = [...new Set([...prije, ...sad])].sort((a, b) => a - b), tip = [...new Set((sad.length ? sad : z.niz.map((_, i) => i + 1)).map(i => z.niz[i - 1]))].slice(0, 3), pr = betonZida(s) && sve.length ? zidProjekat(z, sve) : null, izv = r2(upisi.reduce((a, y) => a + y.kol, 0));
  const km = (l, p = 'kampade') => `${l.length === 1 ? p.replace(/e$/, 'a') : p} ${nizT(l)}`, raz = pr && r2(izv - pr.kol);
  const red = [`${sad.length ? `Ovaj mjesec: ${km(sad)}. ` : ''}${prije.length ? `Ranije: ${km(prije)}.` : ''}`, pr ? `Po projektu za ${sve.length === 1 ? `kampadu ${sve[0]}` : km(sve)}: ${pr.t} = ${kolicina(pr.kol)} m³. Do sada upisano: ${kolicina(izv)} m³${raz ? `, ${kolicina(Math.abs(raz))} m³ ${raz > 0 ? 'više' : 'manje'}` : ', isto'}.` : ''].filter(t => t.trim());
  return { n: `Po projektu: potporni zid PZ ${z.br}, ${z.vrsta}, km ${stacT(z.od)} – ${stacT(z.do)}, ${z.n} kampada po 5 m, dužina ${m2(z.duz)} m`, puna: true, v: 268, red, crtaj(x, X, Y, w) {
    // presjeci tipova koji se ovdje rade, svi u istoj razmjeri
    const mj = z.tip.map(t => [Math.max(...t.p.map(p => p[0])), Math.max(...t.p.map(p => p[1]))]), sir = w / tip.length, kr = Math.min(112 / Math.max(...tip.map(t => mj[t][1])), (sir - 70) / Math.max(...tip.map(t => mj[t][0])), 0.3);
    tip.forEach((t, i) => {
      const [bw, bh] = mj[t], W = bw * kr, H = bh * kr, L = X + i * sir + (sir - W) / 2, D = Y + 134, l = z.tip[t].p.map(([a, b]) => [L + a * kr, D - b * kr]), vrh = z.tip[t].p.filter(p => bh - p[1] < 3).map(p => p[0]), v0 = Math.min(...vrh), v1 = Math.max(...vrh);
      put(x, l, true); x.fillStyle = CRT.podloga; x.fill(); srafura(x, l, CRT.kota, 7); crta(x, [...l, l[0]], CRT.linija, 1.3); kota(x, [L, D], [L + W, D], 13, f3(r2(bw / 100)), 8.5); kota(x, [L, D], [L, D - H], -14, f3(r2(bh / 100)), 8.5); ctxT(x, f3(r2((v1 - v0) / 100)), L + (v0 + v1) / 2 * kr, D - H - 6, CRT.f(700, 8), CRT.linija, 'center');
      ctxT(x, `${z.tip.length > 1 ? `Tip ${t + 1}, p` : 'P'}resjek P = ${m2(z.tip[t].a)} m²`, X + i * sir + sir / 2, Y + 160, CRT.f(700, 9), CRT.linija, 'center');
    });
    // izgled zida po kampadama
    const Y1 = Y + 172, k = w / (z.n * 500), vr = Math.max(...z.iz.map(q => Math.max(q[0], q[2]))), dn = Math.min(...z.iz.map(q => Math.min(q[1], q[3]))), v = Math.min(70 / (vr - dn), k * 3), yy = h => Y1 + 12 + 72 - (h - dn) * v;
    z.iz.forEach((q, i) => { const A = X + i * 500 * k, B = A + 500 * k, l = [[A, yy(q[1])], [B, yy(q[3])], [B, yy(q[2])], [A, yy(q[0])]], br = i + 1; if (sad.includes(br) || prije.includes(br)) { put(x, l, true); x.fillStyle = sad.includes(br) ? CRT.izv : CRT.ranije; x.fill(); } crta(x, [...l, l[0]], CRT.linija, 0.7); ctxT(x, String(br), (A + B) / 2, yy((q[0] + q[1] + q[2] + q[3]) / 4), CRT.f(700, Math.min(8.5, 500 * k * 0.62)), sad.includes(br) ? '#fff' : CRT.linija, 'center'); });
    ctxT(x, `km ${stacT(z.od)}`, X, Y1 + 5, CRT.f(500, 8), CRT.kota); ctxT(x, `km ${stacT(z.do)}`, X + w, Y1 + 5, CRT.f(500, 8), CRT.kota, 'right'); ctxT(x, 'Izgled zida po kampadama', X + w / 2, Y1 + 5, CRT.f(700, 8.5), CRT.linija, 'center');
  } };
}

/* ---- Po projektu: kolovoz, normalni poprečni profil trase ---- */
function crtezKolovoza(s) {
  const x0 = stavkaK(s), K = (POD() || {}).kolovoz; if (!K || !K.faze.includes(x0.faza)) return null; // {faze, slojevi: [[naziv, cm, riječi u opisu]], profil: bankina, ivična, traka, traka, ivična, rigol u m}
  const SLOJEVI = K.slojevi, i = SLOJEVI.findIndex(([, d, r]) => new RegExp(r, 'i').test(x0.opis) && new RegExp(`(^|\\D)${d} ?cm`).test(x0.opis)); if (i < 0) return null;
  return { n: 'Po projektu: kolovoz na trasi, normalni poprečni profil', puna: true, v: 140, crtaj(x, X, Y, w) {
    const DJ = ['bankina', 'ivična', 'traka', 'traka', 'ivična', 'rigol'].map((n, j) => [n, K.profil[j]]), uk = K.profil.reduce((a, b) => a + b, 0), b0 = K.profil[0], rg = K.profil[5], k = (w - 150) / uk, V = [8, 12, 44], T = Y + 30; let p = X;
    const kol = [X + b0 * k, X + (uk - rg) * k]; let y = T; SLOJEVI.forEach(([n, d], j) => { const a = kol[0] - j * 6, b = kol[1], l = [[a, y], [b, y], [b, y + V[j]], [a - 6, y + V[j]]]; put(x, l, true); x.fillStyle = j === i ? CRT.izv : CRT.podloga; x.fill(); crta(x, [...l, l[0]]); const ty = Y + 22 + j * 24 + (j === 2 ? 8 : 0); crta(x, [[b, y + V[j] / 2], [X + w - 118, ty]], CRT.kota, 0.5); ctxT(x, `${n}, ${d} cm`, X + w - 114, ty, CRT.f(j === i ? 700 : 500, 9)); y += V[j]; });
    crta(x, [[X, T + 6], [kol[0], T]]); put(x, [[kol[1], T], [kol[1] + rg * k, T], [kol[1] + rg * k, T - 7], [kol[1] + rg * k / 2, T + 7]], true); x.fillStyle = '#fff'; x.fill(); crta(x, [[kol[1], T], [kol[1] + rg * k / 2, T + 7], [kol[1] + rg * k, T - 7]], CRT.linija, 1.2);
    DJ.forEach(([n, m], j) => { const q = p + m * k; if (m > 0.5) { kota(x, [p, T + 74], [q, T + 74], 12, m2(m), 8); ctxT(x, n, (p + q) / 2, T + 102, CRT.f(500, 8), CRT.kota, 'center'); } else { crta(x, [[p, T + 82], [q, T + 82]]); ctxT(x, m2(m), (p + q) / 2, T + 74, CRT.f(700, 7.5), CRT.linija, 'center'); } p = q; });
  } };
}

/* Svi crteži uz list: prvo po projektu, pa izvedeno stanje za ovaj mjesec */
function crteziStavke(s, k) {
  const svi = upisiStavke(s).filter(y => y.dan.slice(0, 7) <= k), sad = svi.filter(y => y.dan.slice(0, 7) === k), zid = new Map(); if (!sad.length) return [];
  for (const y of svi) { const q = zidUpisa(s, y); if (!q) continue; const o = zid.get(q.z.br) || { z: q.z, sad: new Set(), prije: new Set(), l: [], ovaj: 0 }, ov = y.dan.slice(0, 7) === k; if (ov) o.ovaj++; if (q.k.length) { o.l.push(y); q.k.forEach(i => o[ov ? 'sad' : 'prije'].add(i)); } zid.set(q.z.br, o); }
  const red = [...zid.values()].filter(o => o.ovaj).map(o => crtezZida(s, o.z, [...o.sad].sort((a, b) => a - b), [...o.prije].filter(i => !o.sad.has(i)).sort((a, b) => a - b), o.l)), kv = crtezKolovoza(s);
  return [...red, ...(kv ? [kv] : []), ...sad.map((y, i) => crtezUpisa(y, i + 1, zidUpisa(s, y))).filter(Boolean)];
}
/* Na ekranu: isti crteži na platnu */
function crtajSkice() {
  for (const c of document.querySelectorAll('canvas[data-skica]')) { const l = crteziStavke(c.dataset.s, c.dataset.k)[+c.dataset.skica]; if (!l) continue; const w = l.puna ? 330 : 252, z = 2, x = c.getContext('2d'); c.width = (w + 8) * z; c.height = (l.v + 4) * z; x.scale(z, z); x.fillStyle = '#fff'; x.fillRect(0, 0, w + 8, l.v + 4); l.crtaj(x, 4, 2, w); }
}
const skiceHtml = (s, k) => crteziStavke(s, k).map((c, i) => `<figure class="skc"><canvas data-skica="${i}" data-s="${esc(s)}" data-k="${k}" role="img" aria-label="${esc(c.n)}"></canvas><figcaption>${[c.n, ...(c.red || [])].map(esc).join('<br>')}</figcaption></figure>`).join('');
