# Karta puteva

Podaci: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), licenca [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Izvor su izvozi HOT Export Tool-a za BiH, Hrvatsku, Srbiju i Crnu Goru iz novembra i decembra 2026, a mjesta su dopunjena iz [Overture Maps](https://overturemaps.org) (tema *divisions*, izdanje 2026-12-16.0, © OpenStreetMap contributors, Overture Maps Foundation, ODbL 1.0). I ova izvedena baza je pod licencom ODbL 1.0.

- `putevi.bin` – mreža puteva svedena na raskrsnice i mjesta. Cijeli brojevi su zapisani kao varint: broj čvorova, broj puteva, pa za svaki čvor broj puteva ka kasnijim čvorovima i za svaki od njih razlika broja čvora, dužina u desetinama metara i jedan bajt s četvorostrukom brzinom u km/h.
- `mjesta.txt` – jedno mjesto po redu: naziv i drugi nazivi (`/`), najbliži grad, opština samo za traženje, država (prazno = BiH, 1 Hrvatska, 2 Srbija, 3 Crna Gora), važnost 0–3, x i y u hiljaditim dijelovima stepena, čvor kao razlika od prethodnog reda i udaljenost do puta u desetinama metara. Nekoliko drugih naziva je dopisano ručno: Krupa (na Vrbasu), Donje i Gornje Gnojnice, Dvor na Uni.

Iz BiH su gradovi, sela, zaseoci, prigradska naselja i veće mahale koje su upisane u OpenStreetMap, a iz susjednih država gradovi i mjesta blizu granice. Brzine su procijenjene po vrsti puta i umanjene, jer se na posao ide i kraćim, a ne samo najbržim putem; služe samo za izbor puta.
