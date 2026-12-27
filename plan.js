// Plan iz PDF-a "Plan treninga" (2027). m: set = krugovi/superset, seq = vježba po vježba, emom = na početku svake minute
const GRIJ=['Swing 18 kg × 15','Swing 28 kg 2 × 15','Halo 8 kg 5 + 5','Goblet čučanj 14 kg × 5 sa zadrškom u dnu'];
const PARK=['Kod kuće prije izlaska: swing 18 kg × 15, pa 28 kg 2 × 15'];
const NECK=()=>({n:'Vrat',m:'seq',rest:45,mins:5,note:'Polako i bez trzaja. Trnci, oštra bol ili vrtoglavica: prekini.',ex:[
 {n:'Ekstenzija vrata s harnessom',sets:3,lo:15,hi:20,kg:'8',top:25,up:'3 × 25: uspori na 3 s gore i 3 s dolje',cue:'Sjedi nagnut naprijed, ruke na koljenima. 2 s gore, 2 s dolje. Na 14 kg tek kad 8 kg ide lagano, počni s 3 × 8.'},
 {n:'Fleksija vrata ležeći',sets:2,lo:12,hi:20,kg:'',cue:'Na leđima, glava preko ivice kreveta. Uvuci bradu pa podigni glavu, polako spusti.'}]});
const VIS={n:'Držanje girji u mjestu',kg:'28 + 32'};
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
  {n:'Zgibovi nathvat',fail:1,kg:'',cue:'Iz punog visa, brada preko šipke. Ako nema 4 čista: skoči gore i spuštaj se 5 s, 4 × 3–4.',alt:{n:'Veslanje jednom rukom',kg:'32',lo:8,hi:8,side:'po ruci',cue:'Zamjena za zgibove. Leđa ravna, lakat vuci ka kuku, zadrži 1 s.'}},
  {n:'Sklekovi lagani',lo:15,hi:15,kg:'',cue:'Daleko od otkaza, čista forma. Dodatni volumen za prsa bez umora.'}]},
 {n:'Blok B',m:'set',rounds:3,rest:60,note:'B1 pa B2, zatim odmor.',ex:[
  {n:'Australijski zgibovi',lo:8,hi:12,kg:'',cue:'Niska šipka, tijelo ravno, vuci prsa do šipke i zadrži 1 s. Lakše: viša šipka. Teže: noge na klupi.',alt:{n:'Veslanje u pretklonu s dvije girje',kg:'2 × 18',lo:8,hi:12,cue:'Zamjena za australijske zgibove.'}},
  {n:'Podizanje koljena u visu',lo:8,hi:12,kg:'',top:12,up:'3 × 12: ispružene noge',cue:'Bez ljuljanja, karlicu podvij prema gore, polako spusti.',alt:{n:'Podizanje nogu ležeći',kg:'',lo:8,hi:12,cue:'Zamjena za koljena u visu.'}}]},
 {n:'Hvat + vrat',m:'seq',rest:60,mins:7,note:'Pauza 45–60 s između visova.',ex:[
  {n:'Mrtvi vis',sets:3,u:'s',lo:45,hi:60,tgt:'do 5 s prije otkaza, cilj 45–60 s',kg:'',cue:'Pun hvat, ramena aktivna.',alt:{...VIS,u:'s',lo:45,hi:60,cue:'Zamjena za mrtvi vis.'}},
  {n:'Vis na peškiru',sets:2,u:'s',lo:20,hi:30,tgt:'maksimalno, cilj 20–30 s',kg:'',cue:'Peškir prebaci preko šipke i drži oba kraja. Najjača vježba za stisak.',alt:{n:'Držanje girje na peškiru',kg:'28',u:'s',lo:20,hi:30,tgt:'maksimalno, cilj 20–30 s',cue:'Peškir kroz ručku 28-ice, drži za krajeve.'}},
  {n:'Vrat izometrija',sets:2,u:'s',lo:10,hi:10,tgt:'10 s u 4 smjera',seq:['Naprijed','Nazad','Lijevo','Desno'],kg:'',cue:'Dlanom pritisni glavu naprijed, nazad, lijevo i desno. Glava se ne miče, oko 70 % snage.'}]}]},
{id:'t4',name:'Prsa 2 + leđa',day:4,place:'park',min:30,bell:'',extra:'donja leđa + hvat',warm:[...PARK,'U parku: 10 laganih sklekova','2 × 8 podizanja lopatica u visu'],blocks:[
 {n:'Blok A',m:'set',rounds:4,rest:75,note:'A1 pa A2, zatim odmor.',ex:[
  {n:'Propadanja na niskom vratilu',fail:1,lo:6,hi:12,kg:'',cue:'Šipka u visini kukova, hvat malo širi od ramena, nagni se naprijed i spusti prsa do šipke. Ako ramenima ne odgovara, uzmi zamjenu za kuću.',alt:{n:'Floor press s dvije girje',kg:'2 × 18',lo:12,hi:15,cue:'Spuštanje 3 s.'}},
  {n:'Zgibovi pothvat',fail:1,kg:'',cue:'Dlanovi prema sebi, širina ramena. Zamjena: spuštanje iz zgiba 5 s ili veslanje jednom rukom 32 kg.',alt:{n:'Veslanje jednom rukom',kg:'32',lo:8,hi:8,side:'po ruci',cue:'Leđa ravna, lakat vuci ka kuku, zadrži 1 s.'}}]},
 {n:'Blok B',m:'set',rounds:3,rest:60,note:'B1 pa B2, zatim odmor.',ex:[
  {n:'Sklekovi s nogama na klupi',fail:1,lo:10,hi:15,kg:'',top:15,up:'3 × 15: noge više ili ruksak s girjom',cue:'Spuštanje 3 s, laktovi oko 45°, tijelo ravno.'},
  {n:'Australijski zgibovi prema licu',lo:8,hi:12,kg:'',cue:'Širok hvat, laktovi visoko, vuci šipku prema čelu, zadrži 1 s. Zadnje rame i držanje.',alt:{n:'Veslanje s laktom u stranu',kg:'14',lo:8,hi:12,cue:'Zamjena za zgibove prema licu.'}}]},
 {n:'Blok C',m:'set',rounds:2,rest:60,note:'C1, C2 i C3 redom, zatim odmor.',ex:[
  {n:'Sklekovi u nizu',tgt:'do otkaza, ukupan broj',kg:'',cue:'Bez pauze: uski, odmah obični, odmah s rukama na klupi. Bilježi ukupan broj. Jedina vježba u sedmici koja ide do otkaza.'},
  {n:'Superman sa zadrškom',lo:12,hi:12,kg:'',cue:'Na stomaku, podigni prsa i noge, zadrži 2 s, polako spusti. Izdržljivost donjih leđa.'},
  {n:'Mrtvi vis',u:'s',tgt:'do 5 s prije otkaza',kg:'',cue:'Druga doza za hvat u sedmici.',alt:{...VIS,u:'s',tgt:'do 5 s prije otkaza',cue:'Zamjena za mrtvi vis.'}}]}]},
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
