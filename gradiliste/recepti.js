'use strict';
/* Okvirne recepture za beton po klasama, za 1 m³, suv agregat. Računaju se po apsolutnim zapreminama, pa se masa agregata uvijek slaže s cementom, vodom i zrakom.
   Granice (v/c, najmanje cementa, uvučeni zrak) prate EN 206 za navedene klase izloženosti. Nisu zamjena za recepturu laboratorije. */
const RECEPTI = (() => {
  const GC = 3.1, GA = 2.7, GD = 1.07; // t/m³: cement, krečnjački agregat, aditiv
  const F32 = [['0/4', 38], ['4/8', 14], ['8/16', 20], ['16/32', 28]], F16 = [['0/4', 46], ['4/8', 20], ['8/16', 34]];
  const NJEGA = 'Njegovanje najmanje 7 dana: pokriti folijom ili kvasiti, čim površina očvrsne.', AER = 'Zrak u svježem betonu mjeriti na svakom prvom mikseru i ponovo poslije pumpe.';
  const L = [
    { id: 'c1215', naziv: 'C12/15', izl: 'X0', za: 'Podložni beton ispod temelja, temelji saobraćajnih znakova', c: 210, wc: .75, zrak: 1.5, f: F32, sp: .5, kons: 'S2, slijeganje 5–9 cm', cem: 'CEM II 42,5', nap: ['Ugrađuje se na zbijenu i navlaženu podlogu, u sloju 10 cm.'] },
    { id: 'c1620', naziv: 'C16/20 (MB 20)', izl: 'X0', za: 'Podložni beton ispod zidova, propusta i kanala, temelji stubova rasvjete', c: 250, wc: .65, zrak: 1.5, f: F32, sp: .5, kons: 'S2–S3, slijeganje 8–12 cm', cem: 'CEM II 42,5', nap: ['Podloga mora biti zbijena i navlažena. Površinu izravnati, jer na nju ide armatura.'] },
    { id: 'c2530', naziv: 'C25/30', izl: 'XC4, XF1', za: 'Ploče i obloge propusta, ulivne i izlivne glave, sabirna okna, betonski kanali u oplati', c: 340, wc: .49, zrak: 2, f: F16, sp: .8, kons: 'S3, slijeganje 12–15 cm', cem: 'CEM II 42,5', nap: ['Najveće zrno je 16 mm, jer su obloge i zidovi debeli 10 do 20 cm.', 'Klasa izloženosti nije upisana u predmjeru, uzeto je XC4 i XF1.', NJEGA] },
    { id: 'c2530k', naziv: 'C25/30 za kanale na kosini', izl: 'XC4, XF1', za: 'Obodni kanali i kanali na bermama, debljina 10 cm, kosina 1:1,5', c: 330, wc: .49, zrak: 2, f: F16, sp: .5, kons: 'S1, slijeganje 2–4 cm', cem: 'CEM II 42,5', nap: ['Gust beton, da ne klizi niz kosinu. Ugrađuje se od dna prema vrhu, bez pumpe.', 'Razdjelnice na 3 do 5 m.', NJEGA] },
    { id: 'c3037z', naziv: 'C30/37 za potporne zidove', izl: 'XC4, XD1, XF2, XA1', za: 'Potporni zidovi, temeljna stopa i zid', c: 380, wc: .42, zrak: 4.5, f: F32, sp: 1, aer: .1, kons: 'S3, slijeganje 12–15 cm', cem: 'CEM II 42,5', nap: ['Za masivne zidove tražiti cement niske toplote (npr. CEM III/A 42,5 N LH) i kraće slojeve, zbog zagrijavanja i pukotina.', 'Slojevi do 50 cm, slobodan pad najviše 1,5 m, obavezno vibriranje.', AER, NJEGA, 'Zasipanje iza zida tek kad beton dostigne čvrstoću koju traži projekat.'] },
    { id: 'c3037s', naziv: 'C30/37 za bušene šipove', izl: 'XC2', za: 'Bušeni šipovi, betoniranje kontraktor cijevi', c: 400, wc: .45, zrak: 1.5, f: F16, sp: 1, kons: 'S4, slijeganje 18–21 cm', cem: 'CEM II 42,5', nap: ['Projekat traži najmanje 400 kg cementa po m³.', 'Kontraktor cijev mora stalno biti najmanje 2 do 3 m u betonu. Betonira se bez prekida.', 'Dodati usporivač, da beton ostane obradiv dok se šip ne završi (3 do 4 sata).', 'Naručiti 10 do 15 % više od računske zapremine.'] },
    { id: 'c3037t', naziv: 'C30/37 za temelje i prelazne ploče', izl: 'XC2', za: 'Naglavne ploče šipova i prelazne ploče mosta', c: 360, wc: .46, zrak: 1.5, f: F32, sp: .8, kons: 'S3, slijeganje 12–15 cm', cem: 'CEM II 42,5', nap: ['Za ploče deblje od 80 cm tražiti cement niske toplote i pratiti temperaturu.', NJEGA] },
    { id: 'c3037m', naziv: 'C30/37 za stubove, upornjake i propust', izl: 'XC4, XD1, XF2, PV II', za: 'Stubovi, zidovi upornjaka i krila mosta, zidovi uz upornjake, pločasti propust', c: 390, wc: .42, zrak: 4.5, f: F16, sp: 1, aer: .1, kons: 'S3–S4, slijeganje 14–18 cm', cem: 'CEM II 42,5', nap: ['Ispitati vodonepropusnost, klasa PV II.', AER, 'Slojevi do 50 cm, slobodan pad najviše 1,5 m, obavezno vibriranje.', NJEGA] },
    { id: 'c3545r', naziv: 'C35/45 za rasponsku ploču mosta', izl: 'XC3, XD1, XF2', za: 'Prednapregnuta puna ploča mosta', c: 410, wc: .39, zrak: 4, f: F16, sp: 1.2, aer: .08, kons: 'S4, slijeganje 16–20 cm', cem: 'CEM I 52,5 N', nap: ['Cijela ploča betonira se bez prekida. Obavezna rezervna pumpa i betonara.', 'Kablovi se utežu tek kad beton dostigne čvrstoću iz projekta. Za to ostaviti posebne kocke pored mosta.', AER, NJEGA] },
    { id: 'c3545v', naziv: 'C35/45 za hodnike i vijence mosta', izl: 'XC4, XD3, XF4', za: 'Hodnici i rubni vijenci, izloženi soli', c: 410, wc: .39, zrak: 5, f: F16, sp: 1.2, aer: .12, kons: 'S3, slijeganje 12–15 cm', cem: 'CEM I 52,5 N', nap: ['Agregat mora biti otporan na mraz. Ispitati otpornost na mraz i sol.', AER, 'Njegovanje najmanje 10 dana, bez polijevanja hladnom vodom.'] },
    { id: 'mb35', naziv: 'MB 35 (C28/35) za kanalete i ispuste', izl: 'XC4, XF4', za: 'Monolitne kanalete i ispusti rigola, po detaljima iz projekta', c: 390, wc: .42, zrak: 5, f: F16, sp: .8, aer: .1, kons: 'S2, slijeganje 5–9 cm', cem: 'CEM II 42,5', bez: true, nap: ['U količinama se vodi u metrima rigola i kanaleta, pa zapremina betona nije posebno data.', AER, 'Razdjelnice na 3 do 5 m.', NJEGA] }
  ];
  /* Kojoj recepturi pripada stavka betona iz predmjera; null ako se ne može znati */
  function koja(o) {
    const c = (/C ?(\d\d\/\d\d)/.exec(o) || [])[1], ima = r => r.test(o);
    return c === '12/15' ? 'c1215' : c === '16/20' ? 'c1620' : c === '25/30' ? (ima(/obodnih kanala|kanala na bermama/i) ? 'c2530k' : 'c2530') : c === '35/45' ? (ima(/rasponsk/i) ? 'c3545r' : 'c3545v')
      : c === '30/37' ? (ima(/šipov/i) && !ima(/naglavn/i) ? 'c3037s' : ima(/^betoniranje potpornog zida/i) ? 'c3037z' : ima(/naglavn|prelazne ploče/i) ? 'c3037t' : 'c3037m') : null;
  }
  const na = (n, k) => Math.round(n / k) * k;
  /* Mase za v m³ betona: [{ime, kol, jm}] */
  function mase(r, v = 1) {
    const voda = r.c * r.wc, sp = r.c * r.sp / 100, ag = (1000 - r.zrak * 10 - r.c / GC - voda - sp / GD) * GA;
    return [{ ime: `Cement ${r.cem}`, kol: r.c * v, jm: 'kg' }, { ime: 'Voda, ukupno', kol: na(voda, 1) * v, jm: 'l' }, ...r.f.map(([z, p]) => ({ ime: `Agregat ${z} mm`, kol: na(ag * p / 100, 5) * v, jm: 'kg' })),
      { ime: 'Superplastifikator', kol: na(sp, .1) * v, jm: 'kg' }, ...(r.aer ? [{ ime: 'Aerant', kol: na(r.c * r.aer / 100, .05) * v, jm: 'kg' }] : [])];
  }
  return { L, koja, mase, UPOZ: 'Okvirna receptura za suv agregat. Prije ugradnje laboratorija betonare mora napraviti probnu mješavinu i potvrditi recepturu.', VLAGA: 'Vlaga u agregatu: za svakih 100 kg pijeska sa 5 % vlage dodaj 5 kg pijeska, a odbij 5 l vode.' };
})();
if (typeof module === 'object') module.exports = RECEPTI;
