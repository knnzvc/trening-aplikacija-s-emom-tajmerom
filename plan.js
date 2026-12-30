// Plan iz PDF-a "Plan treninga" (2027). m: set = krugovi/superset, seq = vježba po vježba, emom = na početku svake minute
const GRIJ=['Swing 18 kg × 15','Swing 28 kg 2 × 15','Halo 8 kg 5 + 5','Goblet čučanj 14 kg × 5 sa zadrškom u dnu'];
const PARK=['Kod kuće prije izlaska: swing 18 kg × 15, pa 28 kg 2 × 15'];
const NECK=()=>({n:'Vrat',m:'seq',rest:45,mins:5,note:'Polako i bez trzaja. Trnci, oštra bol ili vrtoglavica: prekini.',ex:[
 {n:'Ekstenzija vrata s harnessom',sets:3,lo:15,hi:20,kg:'8',top:25,up:'3 × 25: uspori na 3 s gore i 3 s dolje',cue:'Sjedi nagnut naprijed, ruke na koljenima. 2 s gore, 2 s dolje. Na 14 kg tek kad 8 kg ide lagano, počni s 3 × 8.'},
 {n:'Fleksija vrata ležeći',sets:2,lo:12,hi:20,kg:'',cue:'Na leđima, glava preko ivice kreveta. Uvuci bradu pa podigni glavu, polako spusti.'}]});
const PLAN=[
{id:'t1',name:'Prsa + veslanje',day:0,place:'kuća',min:35,bell:'28',extra:'na kraju vrat',warm:GRIJ,blocks:[
 {n:'Blok A',m:'set',rounds:4,rest:60,note:'A1 pa A2 bez pauze, zatim odmor.',ex:[
  {n:'Floor press jednom rukom',lo:6,hi:8,side:'po ruci',kg:'28',top:10,up:'4 × 10: uzmi 32 kg',cue:'Lakat oko 45° od tijela, nadlaktica kratko stane na pod, bez odbijanja. Ako 28 ne ide za 6: dvije 18-ice, spuštanje 3 s.'},
  {n:'Veslanje jednom rukom',lo:8,hi:10,side:'po ruci',kg:'28',top:12,up:'4 × 12: uzmi 32 kg',cue:'Slobodna ruka na stolici, leđa ravna. Lakat vuci ka kuku, zadrži 1 s, lopatica nazad.'}]},
 {n:'Blok B',m:'set',rounds:3,rest:60,note:'B1 pa B2, zatim odmor.',ex:[
  {n:'Sklekovi na ručkama girji, noge na stolici',fail:1,lo:10,hi:15,kg:'',top:15,up:'3 × 15: ruksak s girjom od 8 kg',cue:'Ručke dvije 18-ice na podlozi koja ne kliže. Spuštanje 3 s, prsa ispod nivoa šaka.'},
  {n:'Y-T-W na stomaku',lo:18,hi:18,tgt:'6 + 6 + 6',kg:'',cue:'Lezi na stomak, palčevi gore. Podigni ruke u Y, pa T, pa W, svaki put zadrži 1 s. Donji trapez i zadnje rame, direktno za držanje.'}]},
 {n:'Blok C',m:'set',rounds:2,rest:60,note:'C1 pa C2, zatim odmor.',ex:[
  {n:'Stisak-potisak s poda',lo:12,hi:15,kg:'18',kgt:'18–28 kg',cue:'Ležeći, girju drži između dlanova i sve vrijeme guraj dlanove jedan prema drugom. Gore stisni prsa 1 s.'},
  {n:'Strict press jednom rukom',lo:5,hi:6,side:'po ruci',kg:'18',top:8,up:'2 × 8: dodaj treću seriju',cue:'Stisni gluteus i trbuh, bez pomoći nogu. Ostavi 2 u rezervi.'}]},
 NECK()]},
{id:'t2',name:'Noge + donja leđa',day:1,place:'kuća',min:35,bell:'32',extra:'na kraju trbuh',warm:GRIJ,blocks:[
 {n:'Blok A',m:'emom',rounds:6,rest:60,note:'Na početku svake minute 10 swingova, ostatak minute odmor.',ex:[
  {n:'Swing dvoručni',lo:10,hi:10,kg:'32',top:15,up:'6 × 15: swing jednom rukom s 28 kg',cue:'Eksplozivno iz kukova, leđa ravna, gore stisni gluteus i trbuh. 6 × 12, pa 6 × 15.'}]},
 {n:'Blok B',m:'set',rounds:3,rest:60,note:'B1 pa B2, zatim odmor.',ex:[
  {n:'Bugarski čučanj',lo:5,hi:8,side:'po nozi',kg:'18',top:8,up:'3 × 8: po jedna 18-ica u svakoj ruci',cue:'Girja na prsima, zadnja noga na stolici. Spuštanje 2–3 s, koljeno prati prste. Počni s 5 i ostavi 1 u rezervi.'},
  {n:'Rumunsko mrtvo dizanje',lo:10,hi:12,kg:'28 + 32',cue:'Kukovi nazad, koljena blago savijena, leđa ravna, girje uz noge. Spuštanje 3 s. Svaki krug zamijeni girje u rukama.'}]},
 {n:'Blok C',m:'set',rounds:3,rest:60,note:'C1 pa C2, zatim 45–60 s odmora.',ex:[
  {n:'Goblet čučanj',lo:8,hi:10,kg:'32',top:12,up:'3 × 12: pauza 2 s dolje',cue:'Spuštanje 3 s, pauza 1 s dolje, laktovi unutar koljena, prsa gore.'},
  {n:'Farmerski hod',u:'s',lo:40,hi:60,kg:'28 + 32',cue:'Ramena dolje i nazad, uspravno, kratki koraci po stanu ili marš u mjestu. Svaki krug zamijeni strane. Glavna vježba za hvat.'}]},
 {n:'Trbuh',m:'seq',rest:45,mins:4,note:'Samo dvije vježbe, kratko i jako.',ex:[
  {n:'Dead bug s girjom',sets:2,lo:6,hi:8,side:'po strani',kg:'14',cue:'Na leđima, girja na ispruženim rukama iznad prsa, donja leđa na podu. Polako opruži suprotnu nogu i vrati.'},
  {n:'Plank s punom napetošću',sets:2,u:'s',lo:15,hi:20,kg:'',cue:'Stisni šake, gluteus i trbuh što jače možeš, laktove vuci prema stopalima. Zato traje samo 20 s.'}]}]},
{id:'t3',name:'Zgibovi, držanje, hvat',day:2,place:'park',min:30,bell:'',extra:'trbuh u visu + vrat',warm:[...PARK,'U parku: 2 × 8 podizanja lopatica u visu'],blocks:[
 {n:'Blok A',m:'set',rounds:4,rest:75,note:'A1 pa A2, zatim odmor.',ex:[
  {n:'Zgibovi nathvat',fail:1,kg:'',cue:'Iz punog visa, brada preko šipke. Ako nema 4 čista: skoči gore i spuštaj se 5 s, 4 × 3–4.'},
  {n:'Sklekovi lagani',lo:15,hi:15,kg:'',cue:'Daleko od otkaza, čista forma. Dodatni volumen za prsa bez umora.'}]},
 {n:'Blok B',m:'set',rounds:3,rest:60,note:'B1 pa B2, zatim odmor.',ex:[
  {n:'Australijski zgibovi',lo:8,hi:12,kg:'',cue:'Niska šipka, tijelo ravno, vuci prsa do šipke i zadrži 1 s. Lakše: viša šipka. Teže: noge na klupi.'},
  {n:'Podizanje koljena u visu',lo:8,hi:12,kg:'',top:12,up:'3 × 12: ispružene noge',cue:'Bez ljuljanja, karlicu podvij prema gore, polako spusti.'}]},
 {n:'Hvat + vrat',m:'seq',rest:60,mins:7,note:'Pauza 45–60 s između visova.',ex:[
  {n:'Mrtvi vis',sets:3,u:'s',lo:45,hi:60,tgt:'do 5 s prije otkaza, cilj 45–60 s',kg:'',cue:'Pun hvat, ramena aktivna.'},
  {n:'Vis na peškiru',sets:2,u:'s',lo:20,hi:30,tgt:'maksimalno, cilj 20–30 s',kg:'',cue:'Peškir prebaci preko šipke i drži oba kraja. Najjača vježba za stisak.'},
  {n:'Vrat izometrija',sets:2,u:'s',lo:10,hi:10,tgt:'10 s u 4 smjera',seq:['Naprijed','Nazad','Lijevo','Desno'],kg:'',cue:'Dlanom pritisni glavu naprijed, nazad, lijevo i desno. Glava se ne miče, oko 70 % snage.'}]}]},
{id:'t4',name:'Prsa 2 + leđa',day:4,place:'park',min:30,bell:'',extra:'donja leđa + hvat',warm:[...PARK,'U parku: 10 laganih sklekova','2 × 8 podizanja lopatica u visu'],blocks:[
 {n:'Blok A',m:'set',rounds:4,rest:75,note:'A1 pa A2, zatim odmor.',ex:[
  {n:'Propadanja na niskom vratilu',fail:1,lo:6,hi:12,kg:'',cue:'Šipka u visini kukova, hvat malo širi od ramena, nagni se naprijed i spusti prsa do šipke. Ako ramenima ne odgovara, uzmi trening za stan.'},
  {n:'Zgibovi pothvat',fail:1,kg:'',cue:'Dlanovi prema sebi, širina ramena. Zamjena: spuštanje iz zgiba 5 s ili veslanje jednom rukom 32 kg.'}]},
 {n:'Blok B',m:'set',rounds:3,rest:60,note:'B1 pa B2, zatim odmor.',ex:[
  {n:'Sklekovi s nogama na klupi',fail:1,lo:10,hi:15,kg:'',top:15,up:'3 × 15: noge više ili ruksak s girjom',cue:'Spuštanje 3 s, laktovi oko 45°, tijelo ravno.'},
  {n:'Australijski zgibovi prema licu',lo:8,hi:12,kg:'',cue:'Širok hvat, laktovi visoko, vuci šipku prema čelu, zadrži 1 s. Zadnje rame i držanje.'}]},
 {n:'Blok C',m:'set',rounds:2,rest:60,note:'C1, C2 i C3 redom, zatim odmor.',ex:[
  {n:'Sklekovi u nizu',tgt:'do otkaza, ukupan broj',kg:'',cue:'Bez pauze: uski, odmah obični, odmah s rukama na klupi. Bilježi ukupan broj. Jedina vježba u sedmici koja ide do otkaza.'},
  {n:'Superman sa zadrškom',lo:12,hi:12,kg:'',cue:'Na stomaku, podigni prsa i noge, zadrži 2 s, polako spusti. Izdržljivost donjih leđa.'},
  {n:'Mrtvi vis',u:'s',tgt:'do 5 s prije otkaza',kg:'',cue:'Druga doza za hvat u sedmici.'}]}]},
{id:'t5',name:'Girja kondicija',day:5,place:'kuća',min:35,bell:'18',extra:'clean, snatch, nošenje',warm:GRIJ,blocks:[
 {n:'Blok A',m:'set',rounds:2,rest:0,mins:5,note:'5 min, bez žurbe. Ovo je ujedno trening trbuha i ramena.',ex:[
  {n:'Tursko ustajanje',lo:1,hi:1,side:'po strani',kg:'14 pa 18',cue:'Prvo ponavljanje s 14 kg, drugo s 18 kg. Zastani u svakoj poziciji, pogled na girju. Kad 18 kg ide lagano: 28 kg za 1 po strani.'}]},
 {n:'Blok B',m:'emom',rounds:12,rest:60,note:'Na početku svake minute jedan krug, ostatak minute odmor.',ex:[
  {n:'Kompleks: 2 clean + 1 press + 3 prednja čučnja',lo:1,hi:1,tgt:'1 krug svake minute',kg:'2 × 18',cue:'Dvije 18-ice, sve u komadu bez spuštanja girji. 12, pa 15, pa 20 minuta, zatim 2 pressa po krugu.'}]},
 {n:'Blok C',m:'emom',rounds:6,rest:60,note:'Na početku svake minute 5 lijevom + 5 desnom, ostatak minute odmor.',ex:[
  {n:'Snatch',lo:5,hi:5,side:'po ruci',kg:'18',top:8,up:'6 × 8 po ruci: probaj 28 kg za 3 po ruci',cue:'6 × 6, pa 6 × 7, pa 6 × 8 po ruci.'}]},
 {n:'Blok D',m:'set',rounds:2,rest:30,note:'Lijeva pa desna strana, 30 s odmora između.',ex:[
  {n:'Nošenje u jednoj ruci',u:'s',lo:30,hi:40,side:'po strani',seq2:1,kg:'32',cue:'Hodaj uspravno, ne naginji se ni prema girji ni od nje. Kosi trbušni, hvat i bočna stabilnost donjih leđa.'}]},
 NECK()]}];
// Kiša ili hladno: cijeli trening u stanu umjesto parka, s girjama, peškirom i stolicom. Iste mišićne grupe kao u parku.
const STAN={
t3:{min:35,blocks:[
 {n:'Blok A',m:'set',rounds:4,rest:75,note:'A1 pa A2, zatim odmor.',ex:[
  {n:'Veslanje jednom rukom',lo:8,hi:8,side:'po ruci',kg:'32',cue:'Umjesto zgibova nathvat. Slobodna ruka na stolici, leđa ravna, lakat vuci ka kuku, zadrži 1 s, spuštanje 3 s.'},
  {n:'Sklekovi lagani',lo:15,hi:15,kg:'',cue:'Daleko od otkaza, čista forma. Dodatni volumen za prsa bez umora.'}]},
 {n:'Blok B',m:'set',rounds:3,rest:60,note:'B1 pa B2, zatim odmor.',ex:[
  {n:'Veslanje u pretklonu s dvije girje',lo:8,hi:12,kg:'2 × 18',cue:'Umjesto australijskih zgibova. Kukovi nazad, leđa ravna, vuci obje girje ka kukovima i zadrži 1 s.'},
  {n:'Povlačenje girje iza glave ležeći',lo:10,hi:12,kg:'14',top:15,up:'3 × 15: uzmi 18 kg',cue:'Na leđima, stopala na podu, girju čvrsto drži objema rukama za ručku sa strane. Polako je spusti iza glave na skoro ispruženim rukama, pa povuci leđima iznad prsa. Donja leđa ostaju na podu.'}]},
 {n:'Blok C',m:'set',rounds:2,rest:60,note:'C1 pa C2, zatim odmor.',ex:[
  {n:'Biceps pregib s girjom',lo:10,hi:12,kg:'18',top:15,up:'2 × 15: spuštanje 4 s',cue:'Objema rukama drži ručku sa strane, laktovi uz tijelo, bez ljuljanja. Spuštanje 3 s.'},
  {n:'Podizanje nogu ležeći',lo:8,hi:12,kg:'',cue:'Umjesto koljena u visu. Donja leđa pritisni uz pod, noge spuštaj polako.'}]},
 {n:'Hvat + vrat',m:'seq',rest:60,mins:7,note:'Pauza 45–60 s između držanja.',ex:[
  {n:'Držanje girji u mjestu',sets:3,u:'s',lo:45,hi:60,kg:'28 + 32',cue:'Umjesto mrtvog visa. Uspravno, ramena dolje i nazad. Svaku seriju zamijeni girje u rukama.'},
  {n:'Držanje girje na peškiru',sets:2,u:'s',lo:20,hi:30,tgt:'maksimalno, cilj 20–30 s',kg:'28',cue:'Umjesto visa na peškiru. Peškir provuci kroz ručku i drži za krajeve, girja nisko iznad poda.'},
  {n:'Vrat izometrija',sets:2,u:'s',lo:10,hi:10,tgt:'10 s u 4 smjera',seq:['Naprijed','Nazad','Lijevo','Desno'],kg:'',cue:'Dlanom pritisni glavu naprijed, nazad, lijevo i desno. Glava se ne miče, oko 70 % snage.'}]}]},
t4:{min:35,blocks:[
 {n:'Blok A',m:'set',rounds:4,rest:75,note:'A1 pa A2, zatim odmor.',ex:[
  {n:'Floor press s dvije girje',lo:12,hi:15,kg:'2 × 18',cue:'Umjesto propadanja. Spuštanje 3 s, nadlaktice kratko stanu na pod.'},
  {n:'Veslanje jednom rukom',lo:8,hi:8,side:'po ruci',kg:'32',cue:'Umjesto zgibova pothvat. Leđa ravna, lakat vuci ka kuku, zadrži 1 s.'}]},
 {n:'Blok B',m:'set',rounds:3,rest:60,note:'B1 pa B2, zatim odmor.',ex:[
  {n:'Sklekovi na ručkama girji, noge na stolici',fail:1,lo:10,hi:15,kg:'',cue:'Ručke dvije 18-ice na podlozi koja ne kliže. Spuštanje 3 s, prsa ispod nivoa šaka.'},
  {n:'Veslanje s laktom u stranu',lo:8,hi:12,side:'po ruci',kg:'14',cue:'Umjesto zgibova prema licu. Lakat visoko i u stranu, zadrži 1 s. Zadnje rame i držanje.'}]},
 {n:'Blok C',m:'set',rounds:2,rest:60,note:'C1 do C4 redom, zatim odmor.',ex:[
  {n:'Triceps s girjom ležeći',lo:10,hi:12,kg:'8',top:15,up:'2 × 15: uzmi 14 kg',cue:'Na leđima, girju čvrsto drži objema rukama iznad grudi. Savij samo laktove i polako je spusti prema čelu, pa ispruži. Ne idi do otkaza.'},
  {n:'Sklekovi u nizu',tgt:'do otkaza, ukupan broj',kg:'',cue:'Bez pauze: uski, odmah obični, odmah s rukama na stolici uza zid. Bilježi ukupan broj.'},
  {n:'Superman sa zadrškom',lo:12,hi:12,kg:'',cue:'Na stomaku, podigni prsa i noge, zadrži 2 s, polako spusti. Izdržljivost donjih leđa.'},
  {n:'Držanje girji u mjestu',u:'s',tgt:'do 5 s prije otkaza',kg:'28 + 32',cue:'Umjesto mrtvog visa. Uspravno, ramena dolje i nazad.'}]}]}};
const TESTS=[['sklek','Sklekovi, maks. u seriji','35'],['press','Strict press 18 kg, po ruci','8'],['swing','Swing 32 kg','15'],['goblet','Goblet čučanj 32 kg','15'],['bug','Bugarski čučanj 18 kg, po nozi','6'],['clean','Clean 18 kg','15'],['snatch','Snatch 18 kg','10–12'],['zgib','Zgibovi nathvat, maks.',''],['vis','Mrtvi vis, sekunde',''],['floor','Floor press 28 kg, po ruci','']];
const NAVIKE=[['drz','Držanje, 2 min'],['kor','8–10 hiljada koraka'],['pro','Protein 170–190 g'],['kre','Kreatin 3–5 g'],['san','San 7–8 sati']];
const VODIC=[
['Trajanje','Oko 35 min. Malo vremena: skini zadnji krug u svakom bloku. Više vremena: dodaj krug u bloku A.'],
['Intenzitet','Serije završavaj 1–2 ponavljanja prije otkaza. Do otkaza ide samo niz sklekova na T4.'],
['Progresija','Kad u svim serijama dođeš do gornje granice ponavljanja, uzmi težu girju ili težu varijantu i kreni od donje granice.'],
['Lakša sedmica','Svaka četvrta sedmica: jedan krug manje u svakom bloku, iste težine. Na kraju te sedmice ponovi testove.'],
['Držanje','Svaki dan 2 min: istezanje prsa na dovratku 2 × 30 s, klizanje ruku uz zid × 10, uvlačenje brade × 10, istezanje pregibača kuka 30 s po strani.'],
['Vrat','Polako, bez trzaja. Trnci u rukama, oštra bol ili vrtoglavica: odmah prekini.'],
['Ishrana','Umjeren deficit, cilj 0,5–1 kg sedmično (prve sedmice može i više zbog vode). Ako duže pada brže od toga, jedi više.'],
['Protein','Oko 170–190 g dnevno, u 3–4 obroka. Šejk poslije treninga se računa u to.'],
['Koraci','8–10 hiljada dnevno. Šetnja je glavna dodatna potrošnja.'],
['Kreatin','Jedna kesica (3–5 g) dnevno. Zadržava 1–2 kg vode u mišićima, zato uz vagu mjeri i struk.'],
['Mjerenje','Ponedjeljkom ujutro, prije jela: vaga i struk u visini pupka.'],
['San','7–8 sati. Manjak sna diže glad i usporava oporavak.']];

/* ---------- prilagođavanje girjama koje su trenutno pri ruci ----------
   pair: 'eq' = dvije iste, 'any' = dvije slične; heavy: smije najviše 15 % teže od plana; max: gornja granica u kg;
   two = bolja zamjena s dvije girje, one = zamjena s jednom, bw = bez girje; fix = broj ponavljanja se ne mijenja */
const GIRJE=[8,14,18,18,28,32];
const BOK={n:'Bočni plank',u:'s',lo:20,hi:30,side:'po strani',seq2:1,kg:'',cue:'Lakat ispod ramena, tijelo u ravnoj liniji, kukovi visoko.'};
const STISAK={n:'Stisak peškira',u:'s',lo:20,hi:30,kg:'',cue:'Smotaj peškir i stiskaj ga objema rukama što jače možeš.'};
const RUKSAK={n:'Veslanje ruksakom',lo:12,hi:15,side:'po ruci',kg:'',cue:'Napuni ruksak knjigama ili flašama vode. Leđa ravna, lakat vuci ka kuku, zadrži 1 s.'};
const SPORO={n:'Sklekovi sa sporim spuštanjem',fail:1,lo:8,hi:15,kg:'',cue:'Spuštanje 3 s, tijelo ravno, laktovi oko 45°.'};
const ZAM={
'Floor press jednom rukom':{heavy:1,two:{n:'Floor press s dvije girje',kg:'2 × 18',lo:12,hi:15,cue:'Spuštanje 3 s, nadlaktice kratko stanu na pod.'},bw:SPORO},
'Floor press s dvije girje':{pair:'eq',one:{n:'Floor press jednom rukom',kg:'28',lo:6,hi:8,side:'po ruci',cue:'Lakat oko 45° od tijela, spuštanje 3 s, bez odbijanja.'},bw:SPORO},
'Veslanje jednom rukom':{heavy:1,bw:RUKSAK},
'Veslanje u pretklonu s dvije girje':{pair:'eq',one:{n:'Veslanje jednom rukom',kg:'28',lo:8,hi:10,side:'po ruci',cue:'Leđa ravna, lakat vuci ka kuku, zadrži 1 s.'},bw:RUKSAK},
'Veslanje s laktom u stranu':{bw:{n:'Y-T-W na stomaku',lo:18,hi:18,tgt:'6 + 6 + 6',kg:'',cue:'Lezi na stomak, palčevi gore. Podigni ruke u Y, pa T, pa W, svaki put zadrži 1 s.'}},
'Sklekovi na ručkama girji, noge na stolici':{handles:1,bw:{n:'Sklekovi, noge na stolici',fail:1,lo:10,hi:15,kg:'',cue:'Dlanovi na podu, spuštanje 3 s, tijelo ravno.'}},
'Stisak-potisak s poda':{max:28,bw:{n:'Uski sklekovi',fail:1,lo:8,hi:12,kg:'',cue:'Dlanovi ispod prsa, laktovi uz tijelo, spuštanje 3 s.'}},
'Povlačenje girje iza glave ležeći':{bw:{n:'Superman s povlačenjem laktova',lo:12,hi:15,kg:'',cue:'Na stomaku, ruke ispružene naprijed. Podigni prsa i povuci laktove ka rebrima, zadrži 1 s.'}},
'Biceps pregib s girjom':{bw:{n:'Biceps pregib s peškirom',lo:10,hi:12,side:'po ruci',kg:'',cue:'Sjedi, peškir prebaci ispod stopala i vuci ga rukom, a nogom pruži otpor. Spuštanje 3 s.'}},
'Triceps s girjom ležeći':{bw:{n:'Uski sklekovi',fail:1,lo:8,hi:12,kg:'',cue:'Dlanovi ispod prsa, laktovi uz tijelo, spuštanje 3 s.'}},
'Strict press jednom rukom':{bw:{n:'Pike sklekovi',lo:6,hi:10,kg:'',cue:'Kukovi visoko, tijelo u obliku slova V, tjemenom prema podu između šaka.'}},
'Ekstenzija vrata s harnessom':{fix:1,bw:{n:'Vrat izometrija',u:'s',lo:10,hi:10,tgt:'10 s u 4 smjera',seq:['Naprijed','Nazad','Lijevo','Desno'],kg:'',cue:'Dlanom pritisni glavu naprijed, nazad, lijevo i desno. Glava se ne miče, oko 70 % snage.'}},
'Swing dvoručni':{heavy:1,bw:{n:'Most za gluteus',lo:15,hi:15,kg:'',cue:'Na leđima, stopala na podu. Podigni kukove i gore jako stisni gluteus 1 s.'}},
'Bugarski čučanj':{bw:{n:'Bugarski čučanj',lo:10,hi:15,side:'po nozi',kg:'',cue:'Zadnja noga na stolici. Spuštanje 3 s, pauza 1 s dolje, koljeno prati prste.'}},
'Rumunsko mrtvo dizanje':{pair:'any',one:{n:'Rumunsko mrtvo dizanje',kg:'32',lo:12,hi:15,cue:'Jedna girja u obje ruke. Kukovi nazad, leđa ravna, spuštanje 3 s.'},bw:{n:'Rumunsko mrtvo na jednoj nozi',lo:8,hi:12,side:'po nozi',kg:'',cue:'Kuk nazad, leđa ravna, spuštanje 3 s. Drži se za zid ako gubiš ravnotežu.'}},
'Goblet čučanj':{heavy:1,bw:{n:'Čučanj sa sporim spuštanjem',lo:15,hi:20,kg:'',cue:'Spuštanje 3 s, pauza 1 s dolje, prsa gore.'}},
'Farmerski hod':{pair:'any',one:{n:'Nošenje u jednoj ruci',u:'s',lo:30,hi:40,side:'po strani',seq2:1,kg:'32',cue:'Hodaj uspravno, ne naginji se ni prema girji ni od nje.'},bw:STISAK},
'Držanje girji u mjestu':{pair:'any',one:{n:'Držanje girje jednom rukom',u:'s',lo:30,hi:45,side:'po strani',seq2:1,kg:'32',cue:'Stoj uspravno, ramena ravno, stisni ručku.'},bw:STISAK},
'Držanje girje na peškiru':{heavy:1,bw:STISAK},
'Nošenje u jednoj ruci':{heavy:1,bw:BOK},
'Držanje girje jednom rukom':{heavy:1,bw:STISAK},
'Dead bug s girjom':{bw:{n:'Dead bug',lo:8,hi:10,side:'po strani',kg:'',cue:'Donja leđa na podu. Polako opruži suprotnu ruku i nogu i vrati.'}},
'Tursko ustajanje':{fix:1,bw:BOK},
'Kompleks: 2 clean + 1 press + 3 prednja čučnja':{pair:'eq',fix:1,one:{n:'Kompleks jednom rukom: 2 clean + 1 press + 3 čučnja',kg:'18',lo:1,hi:1,tgt:'1 krug svake minute',cue:'Jedna girja, svake minute promijeni ruku.'},bw:{n:'8 čučnjeva + 6 sklekova',lo:1,hi:1,tgt:'1 krug svake minute',kg:'',cue:'Ravnomjeran tempo, čista forma.'}},
'Kompleks jednom rukom: 2 clean + 1 press + 3 čučnja':{fix:1,bw:{n:'8 čučnjeva + 6 sklekova',lo:1,hi:1,tgt:'1 krug svake minute',kg:'',cue:'Ravnomjeran tempo, čista forma.'}},
'Snatch':{bw:{n:'Planinar',lo:12,hi:12,side:'po nozi',kg:'',cue:'Položaj skleka, naizmjenično privlači koljena prema prsima.'}}};

// Mišići po treningu za naslovnu sliku: g = glavni, u = usput
const MISICI={
t1:{g:['prsa','ledja','trapez'],u:['rame','triceps','biceps','vrat'],t:'Prsa i leđa',v:'ramena, ruke, vrat'},
t2:{g:['kvadriceps','gluteus','loza','krsta'],u:['trbuh','podlaktica','list'],t:'Noge, gluteus, donja leđa',v:'trbuh, podlaktice'},
t3:{g:['ledja','biceps','podlaktica'],u:['trapez','trbuh','vrat','prsa','rame'],t:'Leđa, biceps, podlaktice',v:'trbuh, vrat, prsa'},
t4:{g:['prsa','ledja','triceps'],u:['krsta','biceps','rame','trapez','podlaktica'],t:'Prsa, leđa, triceps',v:'donja leđa, biceps, hvat'},
t5:{g:['rame','gluteus','loza','trbuh','kosi'],u:['kvadriceps','krsta','trapez','triceps','podlaktica','vrat'],t:'Cijelo tijelo: ramena, trbuh, gluteus',v:'noge, leđa, ruke, vrat'}};
// desna polovina tijela na mreži 100 × 250, lijeva je odraz
const TIJELO='M50 25H56C56 33 58 35 64 37C75 39 81 43 82 53C83 62 85 71 87 81C90 92 92 103 93 114C95 121 94 129 90 131C85 131 85 122 85 116C82 106 79 96 77 87C75 79 73 71 72 63C71 75 68 85 66 94C66 102 69 108 70 117C73 136 73 156 69 174C72 188 71 204 66 224L67 236C71 240 73 243 71 246H56C56 238 57 230 57 224C54 206 53 192 55 176C53 158 51 142 50 124Z';
const OBL={
rame:'M65 38.5C76 39 81 44 81 54C79 58 75 58 73 54C72 47 70 42 65 38.5Z',
podlaktica:'M78 87C81 88 84 87 86 85C89 94 91 104 91.5 113L86.5 114C84 105 80 96 78 87Z',
ruka:'M74 60C77 62 80 62 82 60C84 69 85 77 85 82C82 85 79 84 78 81C75 73 74 67 74 60Z',
S:{vrat:'M51 28H55C55 32 57 35 61 37L51 39.5Z',prsa:'M51 42C58 39 66 41 70 47C73 54 70 62 63 64C57 65 52 63 51 59Z',trbuh:'M51 66.5L60 67.5C61 80 60 96 57 109L51 117Z',kosi:'M62 67C66 66 69 63 70.5 62C69 75 66 85 64 94C64 100 66 104 67 108L59 113C62 99 63 82 62 67Z',kvadriceps:'M52 122C58 119 64 113 68 112C72 128 71 153 66 170C62 174 58 173 57 168C55 152 52 138 52 122Z',list:'M58.5 180C62 177 66 177 68 180C70 194 68 208 64 220H59.5C56 206 56 192 58.5 180Z'},
Z:{vrat:'M51 25H55C55 29 55.5 31 57 33L51 33Z',trapez:'M51 34.5L58 34.5C60 36 63 37.5 65.5 39C62 47 56 58 51 74Z',ledja:'M68 45C71 51 72 58 71 64C70 76 66 86 63 92C58 88 55 83 52.5 77C57 63 62 52 68 45Z',krsta:'M51 80C54 86 58 92 62 95.5C62 100 63 103 63.5 106L51 111Z',gluteus:'M51 114C58 107 66 108 69 114C71 124 69 132 62 134.5C56 135 51 133 51 128Z',loza:'M52 137C58 139 65 138 70 132C71.5 146 69 160 66 172C62 170 59 170 56 174C54 160 52 148 52 137Z',list:'M57 178C60 174 64 174 67.5 177C71 190 69 202 64 214H59.5C55 202 55 190 57 178Z'}};

// Info uz vježbu: šta se traži na YouTubeu (Shorts). Engleski naziv daje najviše dobrih snimaka; vježba koje nema ovdje traži se pod svojim nazivom.
const VIDEO={
'Ekstenzija vrata s harnessom':'neck harness extension','Fleksija vrata ležeći':'lying neck flexion exercise','Vrat izometrija':'isometric neck exercises hand resistance',
'Floor press jednom rukom':'single arm kettlebell floor press','Floor press s dvije girje':'double kettlebell floor press','Stisak-potisak s poda':'kettlebell squeeze press floor','Strict press jednom rukom':'single arm kettlebell strict press',
'Veslanje jednom rukom':'single arm kettlebell row','Veslanje u pretklonu s dvije girje':'double kettlebell bent over row','Veslanje s laktom u stranu':'single arm kettlebell rear delt row elbow out','Veslanje ruksakom':'backpack single arm row',
'Sklekovi na ručkama girji, noge na stolici':'kettlebell deficit push up feet elevated','Sklekovi lagani':'perfect push up form','Sklekovi s nogama na klupi':'decline push up','Sklekovi, noge na stolici':'decline push up feet on chair','Sklekovi u nizu':'push up drop set close grip regular incline','Sklekovi sa sporim spuštanjem':'slow eccentric push up','Uski sklekovi':'close grip push up','Pike sklekovi':'pike push up',
'Y-T-W na stomaku':'prone Y T W raise','Superman sa zadrškom':'superman hold exercise','Superman s povlačenjem laktova':'superman lat pull exercise',
'Swing dvoručni':'two hand kettlebell swing','Most za gluteus':'glute bridge','Bugarski čučanj':'kettlebell bulgarian split squat','Rumunsko mrtvo dizanje':'kettlebell romanian deadlift','Rumunsko mrtvo na jednoj nozi':'single leg romanian deadlift bodyweight','Goblet čučanj':'kettlebell goblet squat','Čučanj sa sporim spuštanjem':'tempo bodyweight squat',
'Farmerski hod':'kettlebell farmers walk','Držanje girji u mjestu':'kettlebell farmer hold','Držanje girje jednom rukom':'kettlebell suitcase hold','Držanje girje na peškiru':'kettlebell towel grip hold','Stisak peškira':'towel wringing grip exercise','Nošenje u jednoj ruci':'kettlebell suitcase carry',
'Dead bug s girjom':'kettlebell dead bug','Dead bug':'dead bug exercise','Plank s punom napetošću':'RKC plank','Bočni plank':'side plank','Podizanje koljena u visu':'hanging knee raise','Podizanje nogu ležeći':'lying leg raise','Planinar':'mountain climbers exercise',
'Zgibovi nathvat':'pull up proper form','Zgibovi pothvat':'chin up proper form','Australijski zgibovi':'australian pull up','Australijski zgibovi prema licu':'bodyweight face pull bar row','Mrtvi vis':'dead hang','Vis na peškiru':'towel hang grip','Propadanja na niskom vratilu':'straight bar dip',
'Povlačenje girje iza glave ležeći':'kettlebell pullover floor','Biceps pregib s girjom':'two hand kettlebell bicep curl','Biceps pregib s peškirom':'towel bicep curl leg resistance','Triceps s girjom ležeći':'kettlebell skull crusher floor',
'Tursko ustajanje':'turkish get up kettlebell','Kompleks: 2 clean + 1 press + 3 prednja čučnja':'double kettlebell clean press front squat complex','Kompleks jednom rukom: 2 clean + 1 press + 3 čučnja':'single kettlebell clean press squat complex','8 čučnjeva + 6 sklekova':'bodyweight squat push up emom','Snatch':'kettlebell snatch'};
const VIDEO_GRIJ=[[/goblet/i,'kettlebell goblet squat'],[/halo/i,'kettlebell halo'],[/swing/i,'two hand kettlebell swing'],[/lopatic/i,'scapular pull ups'],[/sklek/i,'perfect push up form']];
