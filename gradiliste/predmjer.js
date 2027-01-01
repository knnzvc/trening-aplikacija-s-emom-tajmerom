'use strict';
/* Predmjer iz Excela: čita .xlsx na telefonu, bez interneta, i razvrstava stavke u materijale za ponude.
   Cijene se namjerno ne čitaju, pa ih nema ni na ekranu ni u PDF-u koji ide dobavljaču. */
const PREDMJER = (() => {
  /* ---- .xlsx ---- */
  async function raspakuj(buf) {
    const b = new Uint8Array(buf), v = new DataView(b.buffer, b.byteOffset, b.length), out = {}, dec = new TextDecoder();
    let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw Error('nije xlsx');
    let p = v.getUint32(e + 16, true);
    for (let i = v.getUint16(e + 10, true); i--;) {
      if (v.getUint32(p, true) !== 0x02014b50) throw Error('nije xlsx');
      const nacin = v.getUint16(p + 10, true), vel = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), z = v.getUint32(p + 42, true), ime = dec.decode(b.subarray(p + 46, p + 46 + n));
      p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (!/^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(ime)) continue;
      const od = z + 30 + v.getUint16(z + 26, true) + v.getUint16(z + 28, true), dio = b.subarray(od, od + vel);
      out[ime] = dec.decode(nacin ? await new Response(new Blob([dio]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : dio);
    }
    return out;
  }
  const kol = s => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  /* Vraća [{ime, redovi: [[broj reda, {kolona: vrijednost}]]}] */
  async function citaj(buf) {
    const f = await raspakuj(buf), x = t => { const d = new DOMParser().parseFromString(t || '<x/>', 'application/xml'); if (d.querySelector('parsererror')) throw Error('nije xlsx'); return d; };
    const T = (e, t) => [...e.getElementsByTagNameNS('*', t)], tekst = e => T(e, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
    const ss = T(x(f['xl/sharedStrings.xml']), 'si').map(tekst), rel = {}; for (const r of T(x(f['xl/_rels/workbook.xml.rels']), 'Relationship')) rel[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/');
    return T(x(f['xl/workbook.xml']), 'sheet').map(s => {
      const id = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      return { ime: s.getAttribute('name'), redovi: T(x(f[rel[id]]), 'row').map(r => [+r.getAttribute('r'), Object.fromEntries(T(r, 'c').map(c => {
        const t = c.getAttribute('t'), v = T(c, 'v')[0], w = t === 'inlineStr' ? tekst(c) : v ? t === 's' ? ss[+v.textContent] : t === 'str' ? v.textContent : t === 'e' || t === 'b' ? '' : +v.textContent : '';
        return [kol(c.getAttribute('r').replace(/\d+/, '')), typeof w === 'string' ? w.replace(/\s+/g, ' ').trim() : w];
      }).filter(([, w]) => w !== ''))]) };
    });
  }

  /* ---- stavke ---- */
  const JM = [[/^m\s*[²2]$/i, 'm²'], [/^m\s*[³3]$/i, 'm³'], [/^m\s*['’1¹]?$/i, 'm'], [/^kom\.?$/i, 'kom'], [/^kompl/i, 'kompl.'], [/^pau/i, 'pauš.'], [/^stavka$/i, 'pauš.']], jm = s => { const j = JM.find(([r]) => r.test(s)); return j ? j[1] : s; };
  const RIM = { I: 1, II: 2, III: 3, IV: 4, V: 5 };
  function faza(ime) { const m = /^F\s?(IV|I{1,3}|V)(A)?\b/.exec(ime); return m ? `Faza ${m[1]}${m[2] || ''}` : ime.length > 24 ? ime.slice(0, 24) : ime; }
  const red = f => { const m = /^Faza (\w+?)(A?)$/.exec(f); return m && RIM[m[1]] ? RIM[m[1]] * 2 + (m[2] ? 1 : 0) : 99; };
  /* Predmjer ima tri načina pisanja: količina u istom redu, podstavke ispod opisa (D=100 cm…) i red „Obračun prema…“ ispod opisa */
  function stavke(listovi) {
    const out = [];
    for (const { ime, redovi } of listovi) {
      let K = null, cek = '', broj = '', odj = '';
      for (const [r, c] of redovi) {
        const n = Object.keys(c).map(Number).sort((a, b) => a - b), nadji = re => n.find(i => typeof c[i] === 'string' && re.test(c[i]));
        const o = nadji(/^(vrsta radova|opis( pozicije| radova| stavke)?|naziv)$/i), j = nadji(/^jed(inica|\.)?\s*mjere?|^j\.?\s?m\.?$/i), q = nadji(/^količin|^kolicin/i);
        if (o != null && j != null && q != null) { K = { o, j, q, b: n[0] < o ? n[0] : -1 }; cek = ''; continue; }
        const prvi = String(c[n[0]] ?? '');
        if (/^\s*(ukupno|rekapitulacija)/i.test(prvi) || (n.length < 3 && /rekapitulacija/i.test(String(c[n[1]] ?? '')))) { cek = ''; continue; }
        if (n.length === 1 && n[0] === 0 && /^\d+\.\s*\D/.test(prvi)) { odj = prvi.replace(/^\d+\.\s*/, '').toLowerCase(); cek = ''; continue; }
        if (!K) continue;
        const opis = typeof c[K.o] === 'string' ? c[K.o] : '', ima = /\d/.test(String(c[K.b] ?? '')), jed = typeof c[K.j] === 'string' ? jm(c[K.j]) : '', kolicina = c[K.q];
        if (jed && typeof kolicina === 'number') {
          let t = opis; if (!ima && cek) t = /^[-\s]*obračun/i.test(opis) || !opis ? cek : `${cek} ${opis}`;
          if (ima) { cek = ''; broj = String(c[K.b]); }
          if (t && kolicina > 0.001) out.push({ list: ime, red: r, br: broj, faza: faza(ime), odj, opis: t.trim(), jm: jed, kol: Math.round(kolicina * 1000) / 1000 });
        } else if (opis && !jed) { if (ima) { cek = opis; broj = String(c[K.b]); } else if (cek) cek += ' ' + opis; }
      }
    }
    return out;
  }

  /* ---- materijali ---- */
  const KAT = [
    ['armatura', 'Armatura', 'Rebraste šipke i mreže'], ['beton', 'Beton', 'Po klasama, sa svim mjestima ugradnje'], ['sipovi', 'Šipovi', 'Bušenje, armaturni koševi i betoniranje, za izvođača'], ['betcijevi', 'Betonske cijevi za propuste', 'Prefabrikovane cijevi po prečnicima'],
    ['cijevi', 'Plastične cijevi i šahtovi', 'PEHD, PVC, drenaže, šahtovi i poklopci'], ['rigoli', 'Rigoli, kanalete i ivičnjaci', 'Betonski elementi uz put'], ['asfalt', 'Asfalt', 'Nosivi i habajući sloj'],
    ['kamen', 'Kamen, šljunak i pijesak', 'Tamponi, nasipi, bankine i filter'], ['izolacija', 'Hidroizolacija i geotekstil', 'Trake, premazi, ploče i geotekstil'], ['ograda', 'Odbojne ograde i oprema puta', 'Ograde, završni elementi i smjerokazi'],
    ['znakovi', 'Saobraćajni znakovi i stubovi', 'Znakovi i nosači'], ['oznake', 'Oznake na kolovozu', 'Bijela i žuta boja'], ['elektro', 'Elektro materijal i rasvjeta', 'Kablovi, stubovi, svjetiljke i ormari'],
    ['most', 'Oprema mosta', 'Nosači, ležajevi, kablovi i dilatacije'], ['zemljani', 'Zemljani radovi', 'Iskopi, zatrpavanje, planum, humus i čišćenje terena'], ['oplata', 'Oplata i skela', 'Oplata zidova, stubova i ploče, i nepomična skela'], ['radovi', 'Pripremni i završni radovi', 'Iskolčenje, geodetska snimanja, ispitivanja i ostalo']
  ];
  const radSamo = /^(mašinski |široki |iznalaženje|formiranje gradilišta|geodetsk|geološk)|\biskop\b|iskolč|obilježavanj|snimanj|izmještanj|uklanjanj|čišćenj|planiranj|uređenj|humuzir|ispitivanj|pregled svih|^ostali |troškovi izgradnje|^bušenje|premještanj|završetak pripremnih|poprečnog profila|^zasipanje izvršiti/i;
  const iskopi = /^(mašinski |široki )*iskop\b|^zasipanje izvršiti|^zatrpavanj|planiranje dna|uređenje planuma|humuzir|^uklanjanje (grmlja|drveća)|^čišćenje terena/i;
  /* Bušeni šipovi (piloti). Njihov beton i armatura stoje i uz ostali beton i armaturu, jer se mogu nabavljati i odvojeno. */
  const sip = s => !!s.sip || s.k === 'sipovi' || (s.k == null && /temelj/.test(s.odj) && /^bušenje|armaturnog koša|^betoniranje pod vodom|bušaće garniture|radne platforme/i.test(s.opis));
  const samoRad = t => radSamo.test(t) && !/^nabavka/i.test(t);
  function kat(s) {
    if (s.k) return s.k; if (sip(s) && !/^(kg|m³)$/.test(s.jm)) return 'sipovi'; const t = s.opis.toLowerCase(), el = /elektro/i.test(s.list), ima = re => re.test(t);
    if (iskopi.test(s.opis)) return 'zemljani'; if (/^(nepomična skela|(dvostrana )?oplata)/i.test(s.opis)) return 'oplata';
    if (s.jm === 'pauš.' || samoRad(s.opis)) return el ? 'elektro' : 'radovi';
    if (s.jm === 'kg' && ima(/armatur/)) return 'armatura';
    if (ima(/hidroizolacij|geotekstil|prionljivost|zaptivanj|xps|pjeskarenj/)) return 'izolacija';
    if (el) return ima(/temelj/) && ima(/oplat/) ? 'beton' : ima(/pijeska i šljunka/) ? 'kamen' : 'elektro';
    if (ima(/ležaj|sandučast|prednapre|dilatacij|odvodnje mosta/) && s.jm !== 'm³') return 'most';
    if (ima(/temelj/) && s.jm === 'kom') return 'beton';
    if (ima(/saobraćajn(og|i) znak/)) return 'znakovi';
    if (ima(/oznak\S* na kolovozu/)) return 'oznake';
    if (ima(/ograd|smjerokaz|završnog|prelaznog element/)) return 'ograda';
    if (ima(/asfalt|bitumen/) && !ima(/^beton/)) return 'asfalt';
    if (ima(/rigol|kanalet|ivičnjak/)) return 'rigoli';
    if (ima(/cijevi cementnog betona|prefabrikovanih propusta/) && s.jm === 'm') return 'betcijevi';
    if (ima(/pehd|pvc|drenaža ø|šaht/) && s.jm !== 'm³') return 'cijevi';
    if (ima(/^izrada šljun|šljunčan|drobljenog kamena|nasipa|nabačaj|filter|tamponsk|tvrde stijene/)) return 'kamen';
    if (s.jm === 'm³' && ima(/beton|mokrih spojeva|\bc ?\d\d\/\d\d/)) return 'beton';
    return 'radovi';
  }
  /* Zapreminska masa asfalta za okvirnu težinu u tonama */
  const T_ASF = 2.4;
  /* Okvirna težina zbijenog materijala, t/m³: samo za procjenu prevoza */
  const T_KAM = { 'Kamen za nasip': 2, 'Drobljeni kamen za kolovoz': 2.2, 'Šljunak za tampon': 2, 'Filterski sloj': 1.7, 'Pijesak za kablove': 1.7, 'Kameni nabačaj': 1.8, 'Materijal za vještačko ostrvo': 1.9 };
  /* Grupe u kojima se zbir različitih stvari ne prikazuje */
  const MJESOVITO = /^(Ostali elektro|Elektroradovi|Priprema, premazi|Odbojne ograde i elementi|Odvodnja mosta|Most[ ,]|Stubovi, lire|Šahtovi|Pripremni i|Ispitivanja|Iskolčenje|Zaštitne ploče|Znakovi$|Stubovi za znakove$|Temelji, po)/;
  function grupa(k, s) {
    if (s.g && k !== 'sipovi') return s.g; const t = s.opis, m = re => (re.exec(t) || [])[1];
    if (k === 'sipovi') return s.faza === 'Most Sutjeska' ? 'Most Sutjeska' : `Bušeni šipovi, ${s.faza}`;
    if (k === 'armatura') return /mrež/i.test(t) ? 'Armaturne mreže B500A' : 'Rebrasta armatura' + (/B500B/.test(t) ? ' B500B' : ', klasa nije navedena u predmjeru');
    if (k === 'beton') { if (s.jm === 'kom') return 'Temelji, po komadu'; const c = m(/C ?(\d\d\/\d\d)/); return c ? `Beton C${c}${c === '30/37' ? (/XF2/.test(t) ? ' XC4, XD1, XF2' : ' XC4, XD1') : ''}` : 'Beton, klasa nije navedena u predmjeru'; }
    if (k === 'asfalt') return /AGNS/.test(t) ? `AGNS 22sA, ${m(/debljini (\d+) cm/)} cm` : `BB ${m(/BB (\d+ks)/)}, ${m(/debljini (\d+) cm/)} cm`;
    if (k === 'betcijevi') return `Prečnik ${m(/D=(\d+ cm)/) || ''}`.trim();
    if (k === 'rigoli') return /ivičnjak/i.test(t) ? 'Betonski ivičnjaci 18/24' : /kanalet/i.test(t) ? 'Kanalete, B=0,7 m' : /R ?3/.test(t) ? 'Rigol R 3 (35x50x12)' : 'Rigoli, B=0,75 m';
    if (k === 'kamen') return /nasip|tvrde stijene/i.test(t) ? 'Kamen za nasip' : /0\/8/.test(t) ? 'Drobljeni kamen 0/8, bankine i berme' : /drobljenog/i.test(t) ? 'Drobljeni kamen za kolovoz' : /nabačaj/i.test(t) ? 'Kameni nabačaj' : /pijeska/i.test(t) ? 'Pijesak za kablove' : /filter/i.test(t) ? 'Filterski sloj' : 'Šljunak za tampon';
    if (k === 'cijevi') return /šaht|poklop/i.test(t) ? 'Šahtovi i poklopci' : /PEHD/.test(t) ? 'PEHD cijevi' : /barbakan/i.test(t) ? `Barbakane${m(/(Ø ?\d+)/) ? ' ' + m(/(Ø ?\d+)/) : ''}` : 'Drenažne cijevi';
    if (k === 'elektro') return s.jm === 'pauš.' || samoRad(t) ? 'Elektroradovi, za izvođača' : /razvodnog ormara|razvodni ormar/i.test(t) && s.jm === 'kompl.' ? 'Razvodni ormari' : /svjetiljka za osvj/i.test(t) ? 'Svjetiljke' : /(metalnog|betonskog) stuba|jednokrake lire|anker|umetka/i.test(t) && !/kabla tip/i.test(t) ? 'Stubovi, lire i ankeri' : /kabla|SKS/i.test(t) && s.jm === 'm' ? 'Kablovi' : 'Ostali elektro materijal';
    if (k === 'znakovi') return /stub/i.test(t.slice(0, 60)) ? 'Stubovi za znakove' : 'Znakovi';
    if (k === 'izolacija') return /geotekstil/i.test(t) ? 'Geotekstil' : /xps|pjenast/i.test(t) ? 'Zaštitne ploče' : /trakama/i.test(t) ? 'Hidroizolacija kolovoza trakama' : /iznad projektovanog propusta/i.test(t) ? 'Hidroizolacija iznad propusta' : 'Priprema, premazi i zaptivanje';
    if (k === 'ograda') return /smjerokaz/i.test(t) ? 'Smjerokazi' : /pješak/i.test(t) ? 'Ograde za pješake' : /betonske/i.test(t) ? 'Betonska sigurnosna ograda' : 'Odbojne ograde i elementi';
    if (k === 'oznake') return /uzdužn/i.test(t) ? 'Uzdužne oznake' : 'Poprečne i ostale oznake';
    if (k === 'most') return `Most, ${s.faza}`;
    if (k === 'oplata') return /skela/i.test(t) ? 'Skela' : 'Oplata';
    if (k === 'zemljani') return /^uklanjanje|^čišćenje/i.test(t) ? 'Čišćenje terena' : /humuzir/i.test(t) ? 'Humus i zatravljivanje' : /planum|^planiranje/i.test(t) ? 'Uređenje planuma i dna rovova' : /^zasip|^zatrp/i.test(t) ? 'Zasipanje i zatrpavanje' : 'Iskopi';
    if (k === 'radovi') return /iskolč|geodetsk|profila|obnova i|reper/i.test(t) ? 'Iskolčenje i geodetski radovi' : /ispitiv|testa|provjera sistema|pregled svih/i.test(t) ? 'Ispitivanja i završne provjere' : 'Pripremni i ostali radovi';
    return '';
  }
  /* Opis iz predmjera bez rečenica o obračunu */
  function skrati(k, s) {
    let t = s.opis; if (['radovi', 'zemljani', 'oplata'].includes(k)) return t.trim();
    t = t.replace(/\s*Obračun(ava)?(ju)? (po|u|prema|se)\b[^.]*\.?/gi, '').replace(/\s*U količinu uračunata količina za [^.]*\./gi, '').replace(/\s*Stavka obuhvata (nabavku, transport i sav rad|rad na)[^.]*\./gi, '').replace(/\s*Nivo složenosti armiranja[^.]*\./gi, '').replace(/\s*U cijen[ue] (stavke ulazi|uračunata)[^.]*\./gi, '').replace(/\s*Svi troškovi ugradnje[^.]*\./gi, '')
      .replace(/\bya sonic/, 'za sonic').replace(/\b(d=\d+ ?cm), \1/g, '$1').replace(/\bD D=/, 'D=').replace(/\bD\. D=/, 'D=').replace(/\) podlozi/, 'na podlozi').replace(/, od čega:\s*$/, '').replace(/\s+/g, ' ').trim();
    if (t.length < 60 && s.odj && /^(armaturni|betonski) radovi/i.test(t)) t += ` – ${s.odj}`;
    return t;
  }
  const r3 = n => Math.round(n * 1000) / 1000;
  /* [{kat, naziv, opis, grupe: [{naziv, zbir: [{jm, kol}], stavke: [{opis, jm, kol, faze: {…}, izvor: [...]}]}]}] */
  function materijali(l) {
    return KAT.map(([k, naziv, opis]) => {
      const G = new Map();
      for (const s of l) {
        if (k === 'sipovi' ? !sip(s) : kat(s) !== k) continue; const g = grupa(k, s), t = skrati(k, s), kljuc = t.toLowerCase().replace(/[^\p{L}\d]/gu, '') + s.jm;
        if (!G.has(g)) G.set(g, new Map()); const M = G.get(g); if (!M.has(kljuc)) M.set(kljuc, { opis: t, jm: s.jm, kol: 0, faze: {}, izvor: [] });
        const x = M.get(kljuc); x.kol = r3(x.kol + s.kol); x.faze[s.faza] = r3((x.faze[s.faza] || 0) + s.kol); x.izvor.push(`${s.list}, red ${s.red}`);
      }
      const grupe = [...G].map(([naziv, M]) => {
        const stavke = [...M.values()], z = {}; for (const s of stavke) z[s.jm] = r3((z[s.jm] || 0) + s.kol); const zbir = Object.entries(z).map(([jm, kol]) => ({ jm, kol }));
        const d = k === 'asfalt' && /(\d+) cm$/.exec(naziv); const t = d && z['m²'] ? z['m²'] * d[1] / 100 * T_ASF : k === 'kamen' && T_KAM[naziv] && z['m³'] ? z['m³'] * T_KAM[naziv] : 0;
        return { naziv, stavke, zbir, ...(MJESOVITO.test(naziv) && stavke.length > 1 ? { mjes: true } : {}), ...(t ? { tona: Math.round(t), kamiona: Math.ceil(t / 25) } : {}), ...(k === 'beton' && z['m³'] ? { miksera: Math.ceil(z['m³'] / 9) } : {}) };
      }).sort((a, b) => a.naziv.localeCompare(b.naziv, 'hr'));
      return { kat: k, naziv, opis, grupe, n: grupe.reduce((n, g) => n + g.stavke.length, 0) };
    }).filter(m => m.n);
  }
  /* Šipovi po stubovima mosta: treći broj u oznaci stavke (2.2.4) je broj pilota */
  function sipoviPo(l) {
    const o = {}; for (const s of l) { const m = sip(s) && !s.k && /^\d+\.\d+\.(\d+)$/.exec(s.br), i = m && ['m', 'm³', 'kg'].indexOf(s.jm); if (m && i >= 0) (o[s.faza] = o[s.faza] || {})[m[1]] = Object.assign(o[s.faza][m[1]] || [0, 0, 0], { [i]: s.kol }); }
    return Object.entries(o).map(([faza, r]) => ({ faza, redovi: Object.entries(r).map(([n, v]) => [+n, ...v]) }));
  }
  const faze = l => [...new Set(l.map(s => s.faza))].sort((a, b) => red(a) - red(b) || a.localeCompare(b, 'hr'));
  /* Dužina trase po fazama: stavka iskolčenja osovine u kilometrima, prva u listu je glavna trasa, a ostale su priključci */
  function duzine(l) {
    const o = {}; for (const s of l) if (s.jm === 'km' && /osovin/i.test(s.opis)) { const f = o[s.faza] = o[s.faza] || { glavna: 0, prikljucci: 0 }; if (f.glavna) f.prikljucci = r3(f.prikljucci + s.kol); else f.glavna = s.kol; }
    return o;
  }
  return { citaj, stavke, materijali, faze, duzine, sipoviPo, T_ASF, kat };
})();
if (typeof module === 'object') module.exports = PREDMJER;
