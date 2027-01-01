'use strict';
/* ---- Lenjir u milimetrima uz lijevu ivicu i kompas, samo na početnom ekranu. Učitava se poslije app.js.
   S.bezLenjira: isključen. S.lenjir: ispravka razmjere (npr. 1.02) kad telefon javlja netačnu gustinu ekrana. Kompas ide preko senzora telefona (Native.compass), pa ne treba dozvola za lokaciju. ---- */
const mmPx = () => ((N && N.mmPx ? N.mmPx() / devicePixelRatio : 0) || 6.299) * (S.lenjir || 1); // piksela stranice u milimetru; 6,299 je za ekran tačno po Androidovoj mjeri
function crtajLenjir() {
  document.documentElement.style.setProperty('--mm', `${mmPx()}px`); // milimetarski papir u pozadini
  const e = $('#lenjir'), da = tab === 'pocetna' && !S.bezLenjira; document.body.classList.toggle('len', da); e.hidden = !da; if (!da) { e.innerHTML = ''; return; }
  const p = mmPx(), h = innerHeight, n = Math.floor((h - 2) / p), kl = `${p}|${h}`; if (e.dataset.k === kl && e.firstChild) return; e.dataset.k = kl; let mm = '', pet = '', cm = '', crv = '', br = '';
  for (let i = 0; i <= n; i++) { const y = (1 + i * p).toFixed(2); if (i % 10 === 0) { const c5 = i % 50 === 0; if (c5) crv += `M0 ${y}h20`; else cm += `M0 ${y}h17`; if (h - y > 14) br += `<text${c5 ? ' class="c5"' : ''} x="6" y="${(+y + 13).toFixed(1)}">${i / 10}</text>`; } else if (i % 5 === 0) pet += `M0 ${y}h12`; else mm += `M0 ${y}h7`; }
  e.innerHTML = `<svg width="26" height="${h}" aria-hidden="true"><path class="mm" d="${mm}"/><path class="pet" d="${pet}"/><path class="cm" d="${cm}"/><path class="crv" d="${crv}"/>${br}</svg>`;
}
/* Ispravka: bankovna kartica je svuda ista, kraća strana je 53,98 mm */
function formaLenjir() {
  otvori(`<div class="f"><div><h2>Tačnost lenjira</h2><p class="m">Prisloni kraću stranu bankovne kartice uz crte. Ako se ne poklapa, pomjeraj dok ne legne tačno.</p></div><div id="kart"><i></i><span>Kartica<br>54 mm</span></div><div class="row"><button data-lk="-1" aria-label="Kraće">−</button><button data-lk="1" aria-label="Duže">+</button></div><button data-lk="0">Vrati kako je bilo</button><button class="pri dno" data-a="zatvori">Gotovo</button></div>`);
  const crtaj = () => { $('#kart').style.height = `${(53.98 * mmPx()).toFixed(2)}px`; }; crtaj();
  dlg.querySelectorAll('[data-lk]').forEach(b => { b.onclick = () => { const v = +b.dataset.lk, x = Math.round(((S.lenjir || 1) + v * .0025) * 1e4) / 1e4; if (!v || x === 1) delete S.lenjir; else if (x > .7 && x < 1.4) S.lenjir = x; save(); crtaj(); crtajLenjir(); }; });
}
const STRANE = ['sjever', 'sjeveroistok', 'istok', 'jugoistok', 'jug', 'jugozapad', 'zapad', 'sjeverozapad'], IGLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><g class="igla"><path class="sj" d="M12 3.5 15 12H9z"/><path class="ju" d="M12 20.5 15 12H9z"/></g></svg>';
let kompasIma = null, kompasRadi = false, smjer = null, ugao = 0;
/* stepeni: kuda gleda vrh telefona, 0 = pravi sjever. Ugao se sabira, da se igla ne okreće naokolo kad pređe preko sjevera */
self.sjever = s => { smjer = ((Math.round(s) % 360) + 360) % 360; ugao += ((-s - ugao) % 360 + 540) % 360 - 180; document.querySelectorAll('.igla').forEach(e => { e.style.transform = `rotate(${ugao.toFixed(1)}deg)`; }); const t = $('#smjer'); if (t) t.textContent = `${smjer}° ${STRANE[Math.round(smjer / 45) % 8]}`; };
function crtajKompas() {
  const da = tab === 'pocetna' && !document.hidden; if (da !== kompasRadi && N && N.compass) { kompasRadi = da; const x = N.compass(da); if (da) kompasIma = x; }
  if (tab !== 'pocetna' || !kompasIma) return; const b = document.createElement('button'); b.className = 'komp'; b.dataset.a = 'kompas'; b.dataset.f = 'kompas'; b.setAttribute('aria-label', 'Kompas'); b.innerHTML = `${IGLA}<span>S</span>`; (app.querySelector('.sig') || app).append(b); if (smjer != null) self.sjever(smjer);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (kompasRadi) { kompasRadi = false; N.compass(false); } } else if (tab === 'pocetna' && N && N.compass && !kompasRadi) { kompasRadi = true; N.compass(true); } });
addEventListener('resize', crtajLenjir);
A.kompas = () => { otvori(`<div class="f kmpv"><h2>Kompas</h2><div class="ruza"><div class="igla">${[['S', 'sj'], ['I', ''], ['J', ''], ['Z', '']].map(([x, k], i) => `<b class="${k}" style="transform:rotate(${i * 90}deg)"><i>${x}</i></b>`).join('')}<svg viewBox="0 0 100 100" aria-hidden="true"><path class="sj" d="M50 24 57 50H43z"/><path class="ju" d="M50 76 57 50H43z"/></svg></div></div><p class="num" id="smjer">${smjer == null ? 'Čekam senzor…' : ''}</p><p class="m">Crveno S pokazuje sjever. Drži telefon vodoravno, dalje od mašina i gvožđa. Ako ne pokazuje dobro, nekoliko puta nacrtaj telefonom osmicu u vazduhu.</p><button class="pri dno" data-a="zatvori">Zatvori</button></div>`); if (smjer != null) self.sjever(smjer); };
A.lenjir = b => { if (S.bezLenjira) delete S.bezLenjira; else S.bezLenjira = true; save(); b.setAttribute('aria-checked', !S.bezLenjira); };
A.lenjirtacno = formaLenjir;
crtajLenjir(); crtajKompas();
