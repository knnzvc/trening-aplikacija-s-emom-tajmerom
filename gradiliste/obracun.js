'use strict';
/* Zaključen obračun isplaćenog mjeseca i preplate na banci. Učitava se prije app.js.
   U mjesecu: obracun:{dan, red:[red iz obracunSad + rate:{idAvansa: iznos}]} nastaje kad se plate označe kao isplaćene i poslije se ne mijenja;
   raniji:[obracun] su obračuni čija je isplata poništena. preplata:{idRadnika: {iznos, kako: 'dug'|'ok'}} je odluka šta je s novcem koji je na banci iznad zarade;
   za 'dug' postoji avans s oznakom preplata: mjesec. neradniNe:{'5': true} su dani za koje je rečeno da sati ostanu iako u dnevniku piše neradni dan. */
const zamrznut = k => { const m = S.mjeseci[k]; return m && m.placeno && m.obracun ? m.obracun : null; };
const iduciMj = k => { const d = new Date(+k.slice(0, 4), +k.slice(5), 1); return mk(d.getFullYear(), d.getMonth()); };
const redOk = r => jeObjekat(r) && typeof r.id === 'string' && typeof r.ime === 'string' && ['sati', 'zar', 'bonus', 'rata', 'dug', 'ost', 'isp', 'isp2', 'dan', 'fali', 'kor'].every(p => Number.isFinite(r[p])) && ['satnica', 'fiksno', 'banka'].every(p => r[p] == null || Number.isFinite(r[p])) && (r.rate == null || (jeObjekat(r.rate) && Object.values(r.rate).every(Number.isFinite)));
const obracunOk = o => jeObjekat(o) && ISO.test(o.dan) && Array.isArray(o.red) && o.red.every(redOk);
function urediObracune(x) {
  for (const m of Object.values(x.mjeseci)) {
    if (m.obracun && !obracunOk(m.obracun)) delete m.obracun;
    if (m.raniji) { m.raniji = Array.isArray(m.raniji) ? m.raniji.filter(obracunOk) : []; if (!m.raniji.length) delete m.raniji; }
    if (m.preplata) m.preplata = jeObjekat(m.preplata) ? Object.fromEntries(Object.entries(m.preplata).filter(([, p]) => jeObjekat(p) && p.iznos > 0 && Number.isFinite(p.iznos) && ['dug', 'ok'].includes(p.kako))) : {};
    if (m.neradniNe && !jeObjekat(m.neradniNe)) delete m.neradniNe;
  }
}
function zamrzni(k) {
  const red = obracunSad(k).map(r => ({ id: r.id, ime: r.ime, satnica: r.satnica ?? null, fiksno: r.fiksno ?? null, sati: r.sati, dan: r.dan, fali: r.fali, kor: r.kor, zar: r.zar, bonus: r.bonus, banka: r.banka ?? null, rata: r.rata, dug: r.dug, ost: r.ost, prep: r.prep, isp: r.isp, isp2: r.isp2, rate: Object.fromEntries(avansi(r.id, k).l.filter(x => x.rata).map(x => [x.a.id, x.rata])) }));
  mjW(k).obracun = { dan: mjW(k).placeno, red };
}
/* Mjeseci označeni kao isplaćeni prije verzije 9.1 dobiju obračun kakav je u tom trenutku */
function zamrzniStare() { const l = Object.keys(S.mjeseci).filter(k => S.mjeseci[k].placeno && !S.mjeseci[k].obracun).sort(); l.forEach(zamrzni); return l.length > 0; }
/* Po čemu bi se današnji račun razlikovao od isplaćenog (ili od onog čija je isplata poništena) */
function razlikeObracuna(k) {
  const m = mj(k), o = zamrznut(k) || (!m.placeno && (m.raniji || []).at(-1)); if (!o) return [];
  const sad = obracunSad(k), ids = new Set([...o.red, ...sad].map(r => r.id));
  return [...ids].map(id => { const a = o.red.find(r => r.id === id), b = sad.find(r => r.id === id); return { id, ime: (a || b).ime, bilo: a ? a.isp : 0, sad: b ? b.isp : 0 }; }).filter(r => r.bilo !== r.sad);
}
function dioRazlike(k = mk()) {
  const l = razlikeObracuna(k); if (!l.length) return ''; const z = zamrznut(k), v = esc(prva());
  return `<div class="note num"><p><b>${z ? 'Poslije isplate su mijenjani podaci.' : 'Razlika prema obračunu koji je bio isplaćen.'}</b> ${z ? 'Obračun ostaje onakav kakav je isplaćen.' : ''}</p>${l.map(r => `<p>${esc(r.ime)}: isplaćeno ${iznosC(r.bilo)}, sada bi bilo ${iznosC(r.sad)} ${v}</p>`).join('')}</div>`;
}
const isplacenMj = () => toast(`Plate za ${zaMj(mk())} su isplaćene, pa se obračun ne mijenja. Ako treba ispravka, u kartici Keš za taj mjesec dodirni „Ipak nisu isplaćene“.`);

/* ---- Preplata: na banku je otišlo više nego što je zarađeno ---- */
const preplata = r => r.prep || 0, odluka = (id, k = mk()) => (mj(k).preplata || {})[id], zavrsenMj = k => k < mk(T.y, T.m) || (k === mk(T.y, T.m) && krajMj());
/* Redovi za koje treba odluka: preplata bez nje, ili se iznos poslije odluke promijenio */
const sporne = k => zamrznut(k) || !zavrsenMj(k) ? [] : obracunSad(k).filter(r => preplata(r) !== ((odluka(r.id, k) || {}).iznos || 0));
const opisOdluke = (r, k = mk()) => { const o = odluka(r.id, k); return !o || o.iznos !== preplata(r) ? '' : o.kako === 'dug' ? `prenosi se kao dug u ${zaMj(iduciMj(k))}` : 'ne traži se nazad'; };
function bezOdluke(id, k) { const m = mjW(k); if (m.preplata) { delete m.preplata[id]; if (!Object.keys(m.preplata).length) delete m.preplata; } S.avansi = S.avansi.filter(a => !(a.radnik === id && a.preplata === k)); }
function formaPreplata(id, k = mk()) {
  const r = obracunSad(k).find(x => x.id === id), V = esc(S.valuta), p = preplata(r), o = odluka(id, k); if (!r) return zatvori();
  otvori(`<div class="f num"><div><h2>${p ? 'Preplata' : 'Preplate više nema'}: ${esc(r.ime)}</h2><p>${zaMj(k).replace(/^./, c => c.toUpperCase())}: zarađeno ${money(r2(r.zar + r.bonus))} ${V}, na banku ${money(r.banka || 0)} ${V}.${p ? ` <b class="bad">Više za ${money(p)} ${V}.</b>` : ''}</p>${o && o.iznos !== p ? `<p class="bad">Ranije je upisano ${money(o.iznos)} ${V}, a iznos se u međuvremenu promijenio.</p>` : ''}</div>
    ${p ? `<button class="pri" data-a="prepodluka" data-id="${id}" data-k="${k}" data-v="banka">Smanji banku na ${money(r2(r.zar + r.bonus))} ${V}</button><p class="m">Ako novac još nije uplaćen.</p><button data-a="prepodluka" data-id="${id}" data-k="${k}" data-v="dug">Prenesi kao dug u ${zaMj(iduciMj(k))}</button><p class="m">Vidi se kao avans i odbija se od sljedeće plate.</p><button data-a="prepodluka" data-id="${id}" data-k="${k}" data-v="ok">Ne traži se nazad</button><p class="m">Ostaje zapisano, a ništa se ne odbija.</p>` : `<button class="pri" data-a="prepodluka" data-id="${id}" data-k="${k}" data-v="">Obriši raniju odluku</button>`}
    <button data-a="zatvori">Zatvori</button></div>`);
}
/* Dok ima neriješenih preplata, mjesec se ne može zaključati ni označiti kao isplaćen */
function imaSpornih(k) {
  const l = sporne(k); if (!l.length) return false;
  otvori(`<div class="f"><div><h2>Prvo riješi preplatu</h2><p>Ovim radnicima je na banku upisano više nego što su zaradili, ili se iznos promijenio. Za svakog izaberi šta se radi s razlikom.</p></div>${l.map(r => `<button data-a="preplata" data-id="${r.id}" data-k="${k}">${esc(r.ime)}</button>`).join('')}<button data-a="zatvori">Zatvori</button></div>`); return true;
}

/* ---- Neradni dan iz dnevnika: dok ima upisanih radnika, sati se ne diraju bez potvrde ---- */
function cekaNeradni(k, d) {
  const m = mj(k), l = Object.values(m.dani[d] || {}); if (!l.length || neradni(d, k) || zakljucan(k) || (m.neradniNe || {})[d] || !NERADNI.test((m.dnevnik || {})[d] || '')) return null;
  return { ljudi: l.length, sati: r2(l.reduce((s, h) => s + (h || 0), 0)) };
}
function pitanjeNeradni(k, d) {
  const c = cekaNeradni(k, d); if (!c) return ''; const D = `data-k="${k}" data-d="${d}"`;
  return `<div class="note num f"><p><b>U dnevniku piše neradni dan.</b> ${c.ljudi === 1 ? 'Jedan radnik je označen' : `Označeno je ${radnika(c.ljudi)}`} na poslu, ${c.sati ? `ukupno ${fmt(c.sati)} h` : 'a sati još nisu upisani'}. Da im upišem 0 sati?</p><div class="row"><button type="button" data-a="neradnine" ${D}>Ostavi sate</button><button type="button" class="pri" data-a="neradnida" ${D}>Upiši 0 sati</button></div></div>`;
}

const OBRACUN_A = {
  preplata(b) { formaPreplata(b.dataset.id, b.dataset.k || mk()); },
  prepodluka(b) {
    const { id, k, v } = b.dataset, r = obracunSad(k).find(x => x.id === id), p = preplata(r), ime = radnik(id).ime; zatvori();
    saVracanjem({ banka: `${ime}: iznos za banku je smanjen.`, dug: `${ime}: preplata se prenosi u ${zaMj(iduciMj(k))}.`, ok: `${ime}: preplata se ne traži nazad.` }[v] || `${ime}: odluka je obrisana.`, () => {
      bezOdluke(id, k); if (v === 'banka') return upisiBanku(id, r2(r.zar + r.bonus), k); if (!v) return;
      const m = mjW(k), n = iduciMj(k); (m.preplata = m.preplata || {})[id] = { iznos: p, kako: v };
      if (v === 'dug') S.avansi.push({ id: noviId(), radnik: id, iznos: p, broj: 1, rata: p, uzet: n, od: n, izmjene: {}, preplata: k });
    });
  },
  neradnida(b) { const { k, d } = b.dataset, c = cekaNeradni(k, d); if (c) saVracanjem(`Neradni dan: ${radnika(c.ljudi)}, upisano 0 sati.`, () => uNeradni(k, +d)); crtajDnp(); if (dlg.open && dlg.querySelector('.nerp')) zatvori(); },
  neradnine(b) { const { k, d } = b.dataset; izmjena(() => { const m = mjW(k); (m.neradniNe = m.neradniNe || {})[d] = true; }); crtajDnp(); if (dlg.open && dlg.querySelector('.nerp')) zatvori(); }
};
