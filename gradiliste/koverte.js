'use strict';
/* ---- Pakovanje plata u koverte: preko cijelog ekrana, radnik po radnik. Otvara se kad se plate označe kao isplaćene i dodirom na kovertu u kartici Keš. Učitava se prije app.js.
   mjeseci[k].koverte: {id: iznos keša koji je spakovan}; ako se iznos poslije promijeni, koverta opet čeka. Upisuje se samo dugmetom „Spakovano“; „Dalje“ samo prelazi na sljedećeg. Poništavanje traži dodir s dva prsta i otisak. Dok je prozor otvoren, ekran se ne gasi (Native.keepOn). ---- */
const KOVERTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5zM3.5 6.5 12 13l8.5-6.5"/></svg>', DUGME_KOV = `<button class="pomj kov" data-a="koverte" data-f="koverte" aria-label="Pakovanje koverti">${KOVERTA}</button>`;
let kov = null, budan = false;
function ekranBudan(da) { if (budan === da) return; budan = da; if (N && N.keepOn) N.keepOn(da); }
const kovRed = k => obracun(k).filter(r => r.isp > 0), spakovano = (r, k) => (mj(k).koverte || {})[r.id] === r.isp, kovKes = r => `${cijeli(r.isp)} ${prva()}`;
/* Mjesec koji se gleda ako je prošao; inače onaj čije plate čekaju, pa zadnji prošli */
function kovMjesec() { const k = mk(), t = mk(T.y, T.m); return k < t ? k : neplaceni()[0] || Object.keys(S.mjeseci).filter(x => x < t && kovRed(x).length).sort().pop() || k; }
/* Koliko je keša do sada spakovano, samo za koverte čiji se iznos nije promijenio */
const kovZbir = (l, k) => `${cijeli(l.filter(r => spakovano(r, k)).reduce((z, r) => z + r.isp, 0))} ${prva()}`;
const kovStavke = r => [['Na banku', r.banka == null ? 'nije upisano' : `${money(r.banka)} ${S.valuta}`], ...(r.rata ? [['Odbijena rata avansa', `${money(r.rata)} ${S.valuta}`]] : []), ...(r.bonus ? [['Bonus', `${money(r.bonus)} ${S.valuta}`]] : [])];
const kovTekst = (r, k) => `${r.ime}, plata za ${zaMj(k)}: u koverti ${kovKes(r)}${kovStavke(r).filter(x => x[1] !== 'nije upisano').map(([a, b]) => `, ${a.toLowerCase()} ${b}`).join('')}.`;
function formaKoverte(k, i) {
  const l = kovRed(k); if (!l.length) return toast(`Za ${zaMj(k)} nema plata u kešu.`); if (i == null) i = Math.max(0, l.findIndex(r => !spakovano(r, k))); i = Math.min(i, l.length - 1); kov = { k, i };
  const r = l[i], n = l.filter(x => spakovano(x, k)).length, salje = N && N.sendPicture, zadnji = i === l.length - 1;
  otvori(`<div class="kvt"><header><div><p>Spakovano</p><h2 class="num">${kovZbir(l, k)}</h2><p class="num">${velikoSlovo(zaMj(k))}, ${i + 1}. od ${l.length}</p></div><button data-a="zatvori" aria-label="Zatvori">✕</button><progress max="${l.length}" value="${n}" aria-label="Spakovano"></progress></header>
    <div class="kvs"><label><span class="vh">Radnik</span><select id="kvko">${l.map((x, j) => opcija(String(i), String(j), `${spakovano(x, k) ? '✓ ' : ''}${x.ime}`)).join('')}</select></label><h3>${esc(r.ime)}</h3>
    <div class="kviz num"><p>Keš u kovertu</p><b>${kovKes(r)}</b>${dvije() ? `<small>ili ${cijeli(r.isp2)} ${druga()}</small>` : ''}</div><dl class="num">${kovStavke(r).map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
    <div class="kvpos">${salje ? `<button class="vb" data-a="kovsalji" data-v="viber">${VB}Viber</button><button class="vb wa" data-a="kovsalji" data-v="whatsapp">${WA}WhatsApp</button>` : ''}<button data-a="kovslika">Sačuvaj sliku</button></div>${n ? RESET_KOV : ''}<p class="bad" role="alert"></p></div>
    <footer class="tri"><button class="spak" data-a="kovspak"${spakovano(r, k) ? ' disabled>✓ Spakovano' : '>Spakovano'}</button><button data-a="kovidi" data-v="${i - 1}"${i ? '' : ' disabled'}>Nazad</button><button class="pri" data-a="kovdalje">${zadnji ? 'Završeno' : 'Dalje'}</button></footer></div>`);
  $('#kvko').onchange = e => formaKoverte(k, +e.target.value); mirno(dlg.querySelector('footer')); dlg.querySelector('.kvpos').scrollLeft = 0;
}
const RESET_KOV = '<button class="kvr" data-a="kovreset">Poništi spakovano</button>';
/* Dodir s dva prsta, pa otisak ili šifra: da se brojač ne poništi slučajno */
function formaKovReset(k) {
  const l = kovRed(k), n = l.filter(r => spakovano(r, k)).length; if (!n) return formaKoverte(k);
  otvori(`<div class="kvt"><header><div><h2>Poništi spakovano</h2><p class="num">Koverte za ${zaMj(k)}</p></div><button data-a="kovidi" data-v="${kov ? kov.i : 0}" aria-label="Nazad">✕</button></header><div class="kvs"><p class="num">Brojač se vraća sa ${kovZbir(l, k)} na 0, a oznaka „Spakovano“ se skida sa svih koverti (${n}). Plate i iznosi ostaju isti.</p><div class="dvap" id="dvap"><b>Dodirni ovdje s dva prsta</b><span>Poslije toga potvrdi otiskom</span></div></div>
    <footer class="jedno"><button data-a="kovidi" data-v="${kov ? kov.i : 0}">Odustani</button></footer></div>`);
  const d = $('#dvap'); let vec = false;
  d.addEventListener('touchstart', e => {
    e.preventDefault(); if (e.touches.length < 2 || vec) return; vec = true; setTimeout(() => { vec = false; }, 1200);
    potvrdi({ opis: 'Poništavanje spakovanih koverti', naslov: 'Poništi spakovano', tekst: '', dugme: 'Poništi', iliSifra: true, gotovo() { izmjena(() => { delete mjW(k).koverte; }); formaKoverte(k, 0); } });
  }, { passive: false });
}
function kovKraj(k) {
  const l = kovRed(k), fali = l.filter(r => !spakovano(r, k)), bez = obracun(k).filter(r => !(r.isp > 0) && r.banka > 0), zb = p => cijeli(l.reduce((s, r) => s + r[p], 0));
  otvori(`<div class="kvt"><header><div><h2>Koverte za ${zaMj(k)}</h2><p class="num">Spakovano ${l.length - fali.length} od ${l.length}</p></div><button data-a="zatvori" aria-label="Zatvori">✕</button></header><div class="kvs"><h3>${fali.length ? 'Ostalo je još' : 'Sve koverte su spakovane ✓'}</h3>
    ${fali.length ? `<div>${fali.map(r => `<button class="who li num" data-a="kovidi" data-v="${l.indexOf(r)}"><span class="g">${esc(r.ime)}</span><b>${kovKes(r)}</b></button>`).join('')}</div>` : ''}<div class="kviz num"><p>Ukupno u kovertama</p><b>${zb('isp')} ${prva()}</b>${dvije() ? `<small>ili ${zb('isp2')} ${druga()}</small>` : ''}</div>${bez.length ? `<p>Samo na banku, bez koverte: ${bez.map(r => esc(r.ime)).join(', ')}.</p>` : ''}${fali.length < l.length ? RESET_KOV : ''}</div>
    <footer><button data-a="kovidi" data-v="0">Od početka</button><button class="pri" data-a="zatvori">Zatvori</button></footer></div>`);
}
/* Slika samo s podacima jednog radnika */
async function kovSlika(r, k) {
  await Promise.all(['600', '800'].map(d => document.fonts.load(`${d} 40px Montserrat`, 'Plaćš')));
  const st = kovStavke(r), W = 1080, H = 640 + st.length * 110, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const t = (s, X, y, vel, boja, deb = 600, kraj = 'left', sir = W - 120) => { g.fillStyle = boja; g.textAlign = kraj; do g.font = `${deb} ${vel}px Montserrat, Arimo, sans-serif`; while (g.measureText(s).width > sir && (vel -= 2) > 16); g.fillText(s, X, y); };
  g.fillStyle = '#e7ebef'; g.fillRect(0, 0, W, H); g.fillStyle = '#171e25'; g.fillRect(0, 0, W, 520); t(`Plata za ${zaMj(k)}`, 60, 95, 40, '#ccd5dd'); t(r.ime, 60, 190, 76, '#fff', 800); t('Keš u koverti', 60, 290, 38, '#ccd5dd'); t(kovKes(r), 60, 405, 110, '#fff', 800); if (dvije()) t(`ili ${cijeli(r.isp2)} ${druga()}`, 60, 475, 40, '#ccd5dd');
  st.forEach(([a, b], i) => { const y = 560 + i * 110; g.fillStyle = '#fff'; g.fillRect(40, y, W - 80, 98); t(a, 70, y + 63, 38, '#171e25', 600, 'left', 500); t(b, W - 70, y + 63, 40, '#171e25', 800, 'right', 400); });
  return c.toDataURL('image/png').split(',')[1];
}
function urediKoverte(x) { for (const m of Object.values(x.mjeseci)) if ('obrokF' in m && !(jeObjekat(m.obrokF) && Object.values(m.obrokF).every(jeObjekat))) delete m.obrokF;
  for (const m of Object.values(x.mjeseci)) if (m.koverte && !(jeObjekat(m.koverte) && Object.values(m.koverte).every(Number.isFinite))) delete m.koverte; }
const kovSad = () => kov && kovRed(kov.k)[kov.i];
const KOVERTE_A = {
  koverte() { formaKoverte(kovMjesec()); }, kovidi(b) { formaKoverte(kov.k, +b.dataset.v); },
  kovdalje(b) {
    const { k, i } = kov, r = kovSad(); if (!r) return kovKraj(k);
    if (i === kovRed(k).length - 1 && !b.dataset.da) { b.dataset.da = 1; b.textContent = 'Dodirni još jednom'; setTimeout(() => { delete b.dataset.da; b.textContent = 'Završeno'; }, 3000); return; } // kraj se potvrđuje sa dva dodira
    if (i < kovRed(k).length - 1) formaKoverte(k, i + 1); else kovKraj(k);
  },
  kovspak(b) { // potvrđuje se sa dva dodira
    if (!b.dataset.da) { b.dataset.da = 1; b.textContent = 'Dodirni još jednom'; setTimeout(() => { if (b.dataset.da) { delete b.dataset.da; b.textContent = 'Spakovano'; } }, 3000); return; }
    delete b.dataset.da; const { k, i } = kov, r = kovSad(); if (!r) return kovKraj(k); izmjena(() => { const m = mjW(k); (m.koverte = m.koverte || {})[r.id] = r.isp; }); formaKoverte(k, i);
  },
  kovreset() { formaKovReset(kov.k); },
  async kovsalji(b) { const r = kovSad(), { k } = kov, v = b.dataset.v, s = await kovSlika(r, k); if (!drugaApp().sendPicture(v, `plata-${r.id}.png`.replace(/[^\w.]/g, ''), s, kovTekst(r, k))) { vani = 0; greska(`${v === 'viber' ? 'Viber' : 'WhatsApp'} nije instaliran na ovom telefonu ili ne prima slike.`); } },
  async kovslika() { const r = kovSad(), { k } = kov, s = await kovSlika(r, k), ime = `Plata-${k}-${r.ime.replace(/\s+/g, '-')}.png`; if (N && N.savePicture && N.savePicture(ime, s)) { const e = dlg.querySelector('[data-a=kovslika]'); if (e) e.textContent = 'Sačuvano u Galeriju ✓'; } else preuzmi(ime, Uint8Array.from(atob(s), z => z.charCodeAt(0)), PNG); }
};
