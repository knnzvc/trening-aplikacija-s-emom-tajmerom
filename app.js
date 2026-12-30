{
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),cl=o=>JSON.parse(JSON.stringify(o));
const DAN=['Pon','Uto','Sri','Čet','Pet','Sub','Ned'],DANI=['Ponedjeljak','Utorak','Srijeda','Četvrtak','Petak','Subota','Nedjelja'];
const LS={get(k){try{return JSON.parse(localStorage.getItem('girja.'+k))}catch{return null}},set(k,v){try{localStorage.setItem('girja.'+k,JSON.stringify(v))}catch{}}};
const num=s=>{const n=parseFloat(String(s).replace(',','.'));return isFinite(n)&&n>=0?n:null},fn=n=>String(Math.round(n*10)/10).replace('.',',');
const load=k=>{k=String(k||'').replace(/,/g,'.');if(/pa/.test(k))return Math.max(...k.split('pa').map(load));return k.split('+').reduce((a,p)=>{const m=p.split(/[×x]/).map(parseFloat).filter(isFinite);return a+(m.length?m.reduce((x,y)=>x*y,1):0)},0)};
const kgT=k=>k?k+' kg':'bez tega';
const key=(d=new Date())=>{d=new Date(d);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fromKey=k=>{const[a,b,c]=k.split('-').map(Number);return new Date(a,b-1,c,12)};
const wd=(d=new Date())=>(new Date(d).getDay()+6)%7,mon=(d=new Date())=>{d=new Date(d);return new Date(d.getFullYear(),d.getMonth(),d.getDate()-wd(d),12)};
const dt=d=>{d=new Date(d);return d.getDate()+'. '+(d.getMonth()+1)+'. '+d.getFullYear()+'.'};
const mmss=s=>s>=60?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):String(s);

/* ---------- podaci: server + red čekanja na uređaju ---------- */
const A5=self.Android;// most prema Android aplikaciji, na webu ne postoji
const COL=['log','body','tests','plan','cfg','day'],srv=LS.get('cache')||{},ops=LS.get('ops')||[];
let base=null,ready=false,offline=false,busy=false;
COL.forEach(c=>srv[c]??={});
const all=c=>{const o={...srv[c]};ops.forEach(p=>{if(p.c===c)p.d?o[p.id]=p.d:delete o[p.id]});return o};
const put=(c,id,d,t=Date.now())=>{const i=ops.findIndex(p=>p.c===c&&p.id===id);if(i>=0)ops.splice(i,1);ops.push({c,id,d:d&&cl(d),t});LS.set('ops',ops);flush();promjena()};
const flush=async()=>{if(!base||busy)return;busy=true;try{while(ops.length){const p=ops[0],r=base(p.c).doc(p.id);p.d?await r.set(p.d):await r.delete();p.d?srv[p.c][p.id]=p.d:delete srv[p.c][p.id];const i=ops.indexOf(p);if(i>=0)ops.splice(i,1);LS.set('ops',ops);LS.set('cache',srv)}}catch(e){}busy=false;stat()};
setInterval(flush,30000);addEventListener('online',flush);
const stat=()=>{const e=$('#stat');if(e)e.textContent=A5?(A5.driveInfo()?'Napredak se čuva na telefonu i na Google Driveu.':'Podaci su samo na ovom telefonu. Google Drive uključi u kartici Plan.'):offline?'Podaci se čuvaju samo na ovom uređaju.':ops.length?'Čeka na slanje: '+ops.length+'. Sačuvano je na ovom uređaju.':ready?'Sve je sačuvano na tvom nalogu.':'Povezujem se…'};
const connect=async()=>{
 const use=async n=>{try{return await self.claude?.use?.(n)??null}catch{return null}};
 const[db,user]=await Promise.all([use('db'),use('user')]);let id=null;try{id=await user?.id()}catch{}
 if(!db||!id){offline=true;ready=true;paint();return}
 base=c=>db.collection('data/users/'+id+'/lists/'+c);const got=new Set;
 const sub=c=>base(c).onSnapshot(s=>{if(s.metadata?.fromCache&&!s.docs.length)return;srv[c]=Object.fromEntries(s.docs.map(d=>[d.id,d.data()]));if(!s.metadata?.fromCache)got.add(c);if(got.size===COL.length&&!ready){ready=true;flush()}LS.set('cache',srv);paint()},()=>{stat();setTimeout(()=>sub(c),8000)});
 COL.forEach(sub);
};
// raspored dana je u zasebnom zapisu (cfg/days), pa se bira i prije nego što se plan učita
const plan=()=>{const o=all('plan'),d=all('cfg').days||{};return PLAN.map(w=>{const x=o[w.id]?.blocks?{...w,...o[w.id]}:w;return{...x,day:d[w.id]??x.day}})};
const logs=()=>Object.entries(all('log')).map(([id,l])=>({...l,id})).sort((a,b)=>a.at-b.at);
const exOf=l=>(l.blocks||[]).flatMap(b=>b.ex.map(e=>({...e,m:b.m,s:b.m==='emom'?(e.done?Array(Math.min(+e.done,99)).fill(+e.rep||0):[]):(e.s||[]).filter(x=>x!=null)}))).filter(e=>e.s.length);
const lastW=(n,f)=>{const L=logs();for(let i=L.length;i--;){const e=exOf(L[i]).find(e=>e.n===n&&f(e));if(e)return e}return null};
const last=(n,not)=>{const L=logs();for(let i=L.length;i--;){if(L[i].id===not)continue;const e=exOf(L[i]).filter(e=>e.n===n);if(e.length)return e[0]}return null};
const week=(d=new Date())=>{const s=all('cfg').main?.start,f=s?fromKey(s):logs()[0]?.at;return f?Math.round((mon(d)-mon(f))/6048e5)+1:null};
const light=()=>{const w=week();return w>0&&w%4===0};

/* ---------- stanje ---------- */
let V='danas',sel=null,act=LS.get('act'),ed=null,T=LS.get('T'),R=LS.get('R'),F={},len=0,home=LS.get('home')||{},sum=null,pick=null,met='tot',dirty=false,tt=0;
// izbor „u stanu“ važi samo za dan kad je izabran
const doma=id=>!!STAN[id]&&home[id]===key();
const keep=()=>{LS.set('act',act);LS.set('T',T);LS.set('R',R);mirno()};
const toast=(m,u)=>{const t=$('#toast');clearTimeout(tt);t.innerHTML='<span>'+esc(m)+'</span>'+(u?'<button>Vrati</button>':'');t.hidden=false;if(u)t.querySelector('button').onclick=()=>{u();t.hidden=true;draw()};tt=setTimeout(()=>t.hidden=true,u?8000:4000)};
const tgt=e=>e.tgt||(e.fail?'do 2 prije otkaza'+(e.hi?', cilj '+e.lo+'–'+e.hi:''):(e.lo==null?'maks.':e.lo===e.hi?e.lo:e.lo+'–'+e.hi)+(e.u==='s'?' s':'')+(e.side?' '+e.side:''));
const code=(b,i)=>b.m==='seq'||!/^Blok /.test(b.n)?'':b.n.slice(5)+(b.ex.length>1?i+1:'');
const nSets=(b,e)=>b.m==='seq'?e.sets||1:b.rounds;
/* ---------- girje pri ruci ---------- */
const bells=()=>all('cfg').bells?.b||GIRJE.map(w=>({w,on:true}));
const setB=b=>put('cfg','bells',{b:b.slice().sort((x,y)=>x.w-y.w)});
const inv=()=>bells().filter(b=>b.on).map(b=>b.w);
const need=k=>{k=String(k||'').replace(/,/g,'.').trim();if(!k)return[];const o=[];for(const p of k.split('+')){const m=p.trim().match(/^(?:(\d+)\s*[×x]\s*)?(\d+(?:\.\d+)?)$/);if(!m||+m[1]>4)return null;for(let i=0;i<(+m[1]||1);i++)o.push(+m[2])}return o};
const has=(k,I)=>{if(/pa/.test(k||''))return k.split('pa').every(x=>has(x,I));const n=need(k);if(!n)return true;const c=I.slice();return n.every(w=>{const i=c.indexOf(w);if(i<0)return false;c.splice(i,1);return true})};
const pairs=(I,eq)=>I.flatMap((a,i)=>I.slice(i+1).map(b=>[Math.min(a,b),Math.max(a,b)])).filter(([a,b])=>eq?a===b:b-a<=10);
const pk=([a,b])=>a===b?'2 × '+fn(a):fn(a)+' + '+fn(b);
// nove težine (ručni upis, izmjena plana) dodaj na spisak girji
const learn=ks=>{const b=bells().map(x=>({...x})),n0=b.length;for(const k of ks)for(const part of String(k||'').split('pa')){const n=need(part)||[];for(const w of new Set(n))if(w>0)while(b.filter(x=>x.w===w).length<n.filter(x=>x===w).length)b.push({w,on:true})}if(b.length>n0)setB(b)};
const fit=(e,I,em,deep)=>{const z=ZAM[e.n]||{},k=lastW(e.n,x=>!x.sub)?.kg??e.kg??'',mk=(x,o)=>({...x,...o,sub:1});
 if(z.handles){if(pairs(I,1).some(p=>p[0]>=18))return e;return mk(z.bw,{})}
 if(!k||has(k,I))return{...e,kg:k};
 const done=(kg,m)=>{const x=mk(e,{kg,kgt:undefined,top:undefined,up:undefined});if(!z.fix&&e.lo!=null&&Math.abs(m-1)>.01){const s=e.u==='s',f=Math.min(m,s?1.5:2);if(m<1){x.lo=s?Math.round(e.lo*m):Math.max(1,e.lo-2);x.hi=e.lo}else{const cap=em?(e.top||e.hi):s?90:Math.max(25,e.hi);x.hi=Math.min(cap,Math.round(e.hi*f));x.lo=Math.min(x.hi,Math.round(e.lo*f))}if(s){x.lo=Math.round(x.lo/5)*5;x.hi=Math.max(x.lo,Math.round(x.hi/5)*5)}delete x.tgt}return x};
 const n=need(/pa/.test(k)?k.split('pa').at(-1):k)||[];
 if(n.length<2){const w=n[0]||load(k);if(z.two&&has(z.two.kg,I))return mk(z.two,{});
  const lo=I.filter(x=>x<=Math.max(w,z.max||0)&&x>=w*.4).sort((a,b)=>Math.abs(a-w)-Math.abs(b-w))[0];
  const up=z.heavy&&I.filter(x=>x>w&&x<=w*1.15).sort((a,b)=>a-b)[0];
  const c=lo>=w*.6?lo:up||lo;if(c)return done(fn(c),z.max&&c>w?1:w/c)}
 else{const t=load(k),p=pairs(I,z.pair==='eq').filter(p=>p[0]+p[1]<=t&&p[0]+p[1]>=t*.4).sort((a,b)=>b[0]+b[1]-a[0]-a[1])[0];if(p)return done(pk(p),t/(p[0]+p[1]));
  if(z.one&&!deep){const x=fit(z.one,I,em,1);if(x.kg)return mk(x,{})}}
 return z.bw?mk(z.bw,{}):mk(e,{kg:'',top:undefined,up:undefined})};
const warmF=(w,I)=>{const full=GRIJ.every((_,i)=>has(['18','28','8','14'][i],I));if(full)return w.warm;const g=m=>I.filter(x=>x<=m).at(-1),s1=g(18),s2=g(28),hl=g(14),gb=g(18);
 const sw=s1?(s2>s1?`swing ${fn(s1)} kg × 15, pa ${fn(s2)} kg 2 × 15`:`swing ${fn(s1)} kg 3 × 15`):'most za gluteus 3 × 15';
 return w.warm===GRIJ||!w.warm[0].startsWith('Kod kuće')?[sw[0].toUpperCase()+sw.slice(1),hl?`Halo ${fn(hl)} kg 5 + 5`:'Kruženje ramenima 10 + 10',gb?`Goblet čučanj ${fn(gb)} kg × 5 sa zadrškom u dnu`:'Čučanj × 10 sa zadrškom u dnu']:['Kod kuće prije izlaska: '+sw,...w.warm.slice(1)]};
const build=(w,d,h)=>{const I=inv();if(h)w={...w,...STAN[w.id],warm:GRIJ};return{wid:w.id,name:w.name,at:Date.now(),place:h?'kuća':w.place,light:light(),warm:warmF(w,I).map(t=>[t,0]),note:'',blocks:cl(w.blocks).map((b,bi)=>{
 const dd=d<0||light()?-1:d>0&&bi===0?1:0,em=b.m==='emom';if(b.rounds)b.rounds=Math.max(1,b.rounds+dd);
 b.ex=b.ex.map(e=>{const p={...e};delete p.alt;const x=cl(fit(p,I,em));if(e.sets)x.sets=Math.max(1,e.sets+Math.min(dd,0));
  if(x.sub)x.why=(x.n!==p.n?p.n+', ':'')+(p.n.startsWith('Sklekovi na ručkama')?'2 iste girje od 18 kg ili više':kgT(lastW(p.n,q=>!q.sub)?.kg??p.kg));
  if(em){if(x.sub)b.note=`Na početku svake minute: ${x.n}, ${tgt(x)}. Ostatak minute odmor.`;x.rep=lastW(x.n,q=>(q.kg||'')===(x.kg||'')&&q.rep!=null)?.rep??x.lo??1;x.done=null}else{x.s=Array(nSets(b,x)).fill(null);x.ok=x.s.map(()=>0)}return x});return b})}};
const why=e=>e.why?`<small>Zamjena za: ${esc(e.why)}</small>`:'';
const bellP=()=>{const B=bells();return`<section class="blk" style="margin-top:0;margin-bottom:14px"><h2>Girje kod mene</h2><p class="m">Isključi one koje sada nemaš. Vježbe se odmah prilagode.</p><div class="bl" role="group" aria-label="Girje kod mene">${B.map((b,i)=>F.be?`<button data-a="bdel" data-v="${i}" aria-label="Ukloni ${fn(b.w)} kg sa spiska">${fn(b.w)} ×</button>`:`<button id="bl-${i}" data-a="bell" data-v="${i}" class="${b.on?'on':''}" aria-pressed="${!!b.on}" aria-label="${fn(b.w)} kg">${fn(b.w)}</button>`).join('')}</div>${F.be?`<div class="row"><input class="g" id="b-new" data-f inputmode="decimal" placeholder="Nova girja, kg" aria-label="Težina nove girje" value="${esc(F['b-new'])}"><button data-a="badd">Dodaj</button><button data-a="bed">Gotovo</button></div>`:`<div class="row"><button class="lnk" data-a="ball" data-v="1">Sve</button><button class="lnk" data-a="ball" data-v="">Nijedna</button><button class="lnk" data-a="bed">Uredi spisak</button></div>`}</section>`};

/* ---------- zvuk i ekran ---------- */
let ac,wl;const snd=()=>{try{ac??=new (window.AudioContext||webkitAudioContext);ac.resume()}catch{}};
const beep=(f=880,d=.12)=>{try{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.frequency.value=f;o.connect(g).connect(ac.destination);g.gain.setValueAtTime(.5,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.start();o.stop(t+d)}catch{}if(d>.3)try{navigator.vibrate?.(250)}catch{}};
const awake=async()=>{if(!act||document.hidden)return;try{wl=await navigator.wakeLock.request('screen')}catch{}};
document.addEventListener('visibilitychange',awake);addEventListener('pointerdown',snd);

/* ---------- mir tokom treninga: pozivi i obavještenja (samo Android) ---------- */
let mirZ=null,mirAt=0;const mirTr=()=>!!act&&!act.edit&&Date.now()-act.at<144e5,mirI=()=>A5?.mirInfo?JSON.parse(A5.mirInfo()):null;
// javlja telefonu da trening traje; telefon sam gasi mir ako se sat vremena niko ne javi
const mirno=()=>{if(!A5?.mir)return;const on=mirTr()&&!act.glasno;if(on===mirZ&&(!on||Date.now()-mirAt<6e4))return;if(!on)zakazi();A5.mir(on);mirZ=on;mirAt=Date.now()};
const mirN=()=>{const m=mirTr()&&mirI();if(!m)return'';const p=m.poz&&m.uloga,o=m.obav&&m.tisina;if(!p&&!o)return'';return`<div class="up row"><span class="g">${act.glasno?'Mir je isključen za ovaj trening.':'Do kraja treninga: '+[p&&'pozivi se odbijaju',o&&'obavještenja su utišana'].filter(Boolean).join(', ')+'.'}</span><button data-a="mirg">${act.glasno?'Uključi':'Isključi'}</button></div>`};
const mirP=()=>{if(!A5?.mirPozivi)return'';const L=JSON.parse(A5.mirPozivi());if(!L.length)return LS.get('mirx')||!mirI()||['poz','sms','obav'].some(k=>mirI()[k])?'':`<div class="ed"><h3>Mir tokom treninga</h3><small>Odbij pozive uz SMS i utišaj obavještenja dok treniraš.</small><div class="row"><button class="pri" data-a="mirgo">Podesi</button><button class="lnk" data-a="mirx">Ne treba</button></div></div>`;
 const M=new Map();for(const x of L){const k=x.n||'?',o=M.get(k);M.set(k,{...x,c:(o?.c||0)+1,s:o?.s||x.s})}
 return`<section class="ed"><h3>Zvali su te tokom treninga</h3>${[...M.values()].reverse().map(x=>`<div class="row"><div class="g"><b>${esc(x.i||x.n||'Skriven broj')}</b><br><small>${new Date(x.t).toLocaleTimeString('bs',{hour:'2-digit',minute:'2-digit'})}${x.c>1?' · poziva: '+x.c:''} · ${x.s===1?'SMS poslan':x.s?'SMS nije poslan':'bez SMS-a'}</small></div>${x.n?`<button data-a="zovi" data-v="${esc(x.n)}">Nazovi</button>`:''}</div>`).join('')}<button class="lnk" data-a="mirc">Skloni spisak</button></section>`};
const mirV=()=>{const m=mirI();if(!m)return'';const c=(k,n,d,ok)=>`<div class="ed"><label class="chk"><input type="checkbox" id="mr-${k}" data-mr="${k}" ${m[k]?'checked':''} ${k!=='obav'&&m.api<29||k==='sms'&&!m.poz?'disabled':''}><h3>${n}</h3></label><small>${d}</small>${m[k]&&!ok?`<p class="up">Još nije dozvoljeno, pa ne radi.</p><button class="pri" data-a="mird" data-v="${k}">Dozvoli</button>`:''}${k==='sms'&&m.sms?`<label>Poruka<input id="mr-txt" data-mt maxlength="70" value="${esc(m.txt)}"></label>`:''}</div>`;
 return`<section class="w sec" id="mir"><h2>Mir tokom treninga</h2><p class="m">Važi od „Počni trening“ dok ga ne sačuvaš ili odbaciš.</p>${m.api<29?'<p class="up">Za odbijanje poziva treba Android 10 ili noviji.</p>':''}
 ${c('poz','Odbij dolazne pozive','Odbija sve pozive, i hitne. Ostaju u spisku poziva, a poslije treninga ih vidiš na početnoj.',m.uloga&&m.kont)}
 ${c('sms','Pošalji SMS onome ko zove','Jednom po broju u toku treninga, po cijeni tvog operatera. Ne šalje se na fiksne i skrivene brojeve, ni na strane koji nisu u imeniku.',m.slanje)}
 ${c('obav','Utišaj ostala obavještenja','Uključuje „Ne ometaj“. Čuju se samo alarmi i tajmer. Podsjetnici ove aplikacije stižu poslije treninga.',m.tisina)}
 <small>Ako telefon piše da je postavka ograničena: Postavke, Aplikacije, ova aplikacija, tri tačke gore desno, „Dozvoli ograničene postavke“.</small></section>`};

/* ---------- pauza ---------- */
let rs=0;const rest=(s,l,min)=>{if(!s||!min&&!slijedi())return;document.activeElement?.blur?.();R={end:Date.now()+s*1000,tot:s,l,min};rs=0;keep()};
// šta slijedi poslije odmora: prva neurađena serija, ili minutni blok ako još ništa iza njega nije započeto
const slijedi=()=>{if(!act||act.edit)return'';for(let bi=0;bi<act.blocks.length;bi++){const b=act.blocks[bi],t=e=>b.m==='emom'?b.rounds+' min':tgt(e);
 if(b.m==='emom'){if(b.ex[0].done==null&&!act.blocks.slice(bi+1).some(x=>x.ex.some(e=>e.ok?.some(v=>v))))return[b.ex[0].n,t()];continue}
 for(let s=0,n=Math.max(...b.ex.map(e=>e.s.length));s<n;s++)for(const e of b.m==='seq'?[b.ex.find(e=>e.s.includes(null))].filter(Boolean):b.ex)if(b.m==='seq'||s<e.s.length&&e.s[s]==null)return[e.n,t(e)+' · '+kgT(e.kg)]}return''};
const tickR=()=>{const e=$('#rest');if(!R){e.hidden=true;return}const l=Math.ceil((R.end-(R.pause||Date.now()))/1000);if(l<=0){const late=l<-5;R=null;keep();e.hidden=true;if(!late)beep(1320,.6);return}
 if(l<=3&&rs!==l&&!R.pause){rs=l;beep()}e.hidden=!!T;e.querySelector('b').textContent=mmss(l);e.querySelector('span').textContent=R.pause?'Pauzirano · '+R.l:R.l;$('#rp').textContent=R.pause?'Nastavi':'Pauza';e.className=(R.min?'min ':'')+(R.pause?'pz':'');if(!R.min){const n=slijedi(),h=n?`<small>Slijedi</small><strong>${esc(n[0])}</strong><small>${esc(n[1])}</small>`:'',q=$('#rn');if(q.dataset.h!==h){q.dataset.h=h;q.innerHTML=h}}e.querySelector('i').style.width=Math.min(100,l/R.tot*100)+'%'};

/* ---------- tajmer preko ekrana ---------- */
let ls='';
const go=(o)=>{R=null;T={...o,i:0,t0:Date.now(),pa:0,rec:[]};ls='';keep();drawT();$('#tm').focus?.()};
const emom=bi=>{const b=act.blocks[bi],e=b.ex[0];go({k:'emom',bi,cls:act.wid,ph:[{l:'Pripremi se',d:10,c:'prep'},...Array.from({length:b.rounds},(_,i)=>({l:'Minuta '+(i+1)+' od '+b.rounds,d:60,c:'work'}))],title:e.n,sub:(e.tgt||e.rep+(e.side?' '+e.side:' ponavljanja'))+' · '+kgT(e.kg)})};
const hold=(bi,ei,si)=>{const e=act.blocks[bi].ex[ei],p={l:'Pripremi se',d:5,c:'prep'};let ph;
 if(e.seq)ph=e.seq.flatMap((n,i)=>[{l:i?'Slijedi: '+n:'Pripremi se: '+n,d:i?4:5,c:'prep'},{l:n,d:e.lo||10,c:'work'}]);
 else{const o=l=>({l,d:0,c:'work',lo:e.lo,hi:e.hi});ph=e.seq2?[{...p,l:'Pripremi lijevu'},o('Lijeva strana'),{...p,l:'Prebaci u desnu'},o('Desna strana')]:[p,o('Drži')]}
 go({k:'hold',bi,ei,si,cls:act.wid,ph,title:e.n,sub:tgt(e)+' · '+kgT(e.kg)})};
const el=()=>((T.pause||Date.now())-T.t0)/1000;
const adv=c=>{const p=T.ph[T.i];if(p.c==='work')T.rec.push(p.d||Math.max(0,Math.floor(el())));T.t0=c?T.t0+p.d*1000:Date.now();if(T.pause)T.pause=T.t0;T.i++;ls='';if(T.i>=T.ph.length)endT(true);else{beep(T.ph[T.i].c==='work'?1320:660,.5);keep();drawT()}};
const endT=full=>{const t=T;T=null;if(act){const b=act.blocks[t.bi];if(t.k==='emom'){const n=full?b.rounds:t.rec.length;if(n||full){b.ex.forEach(e=>e.done=n);toast('Upisano krugova: '+n)}if(full)rest(b.rest,'Odmor prije sljedećeg bloka')}
 else if(full&&t.rec.length)mark(t.bi,t.ei,t.si,Math.min(...t.rec))}
 if(full)beep(1320,.9);keep();$('#tm').hidden=true;draw()};
const drawT=()=>{const m=$('#tm');if(!T){m.hidden=true;return}const p=T.ph[T.i],w=T.ph.filter(x=>x.c==='work'),d=T.rec.length;m.hidden=false;m.className=T.cls+' '+(p.c==='prep'?'prep':'')+(T.pause?' pz':'');
 m.innerHTML=`<div><h2>${T.pause?'Pauzirano · ':''}${esc(p.l)}</h2></div><button class="big" data-a="tpause" aria-label="${T.pause?'Nastavi':'Pauziraj'} tajmer"></button><div><h2>${esc(T.title)}</h2><p>${esc(T.sub)}</p></div>${w.length>1?`<div class="min">${w.map((_,i)=>`<i class="${i<d?'d':i===d&&p.c==='work'?'n':''}"></i>`).join('')}</div>`:''}<div class="row" style="justify-content:center">${p.d?'':'<button class="main" data-a="tstop">Gotovo, upiši</button>'}<button ${T.pause?'class="main"':''} data-a="tpause">${T.pause?'Nastavi':'Pauza'}</button>${p.d?'<button data-a="tskip">Preskoči</button>':''}<button data-a="tend">${T.k==='emom'?'Završi ranije':'Odustani'}</button></div>`;tickT()};
const tickT=()=>{if(!T)return;let p=T.ph[T.i],n=0;while(T&&!T.pause&&p.d&&el()>=p.d&&n++<99){adv(true);if(!T)return;p=T.ph[T.i]}const s=p.d?Math.max(0,Math.ceil(p.d-el())):Math.floor(el()),b=$('#tm .big');if(b)b.textContent=mmss(s);const k=T.i+':'+s;if(k!==ls&&!T.pause){ls=k;if(p.d&&s<=3&&s>0)beep();if(!p.d&&s&&(s===p.lo||s===p.hi))beep(1100,.4)}};
/* ---------- animacija zadnjih 10 i 5 sekundi ---------- */
let fk='',fn_=0,ft=0;const fx=()=>{const e=$('#fx');let n=0,k='',dk=false;
 if(T&&!T.pause){const p=T.ph[T.i],m=p.d||p.hi||p.lo||0;n=m?p.d?Math.ceil(m-el()):m-Math.floor(el()):0;k='t'+T.i;dk=p.c==='prep'}
 else if(!T&&R&&!R.pause){n=Math.ceil((R.end-Date.now())/1000);k='r'}
 if(!(n>0&&n<=10))n=0;const f=k+n;if(f===fk)return;const kraj=fn_===1&&(n!==1||f!==fk)&&!(T||R||{}).pause;fk=f;fn_=n;clearTimeout(ft);
 const m=$('#tm');m.classList.remove('t0','t1x','u0','u1');
 if(n){const rb=$('#rest b');rb.classList.remove('ud0','ud1');if(!T&&!R.min&&n<6)rb.classList.add('ud'+n%2);if(T)m.classList.add(n>5?(n%2?'t0':'t1x'):n%2?'u0':'u1');e.className=(n<6?'v':'')+(dk?' dk':'');const s=`style="--a:${n/10};--b:${(n-1)/10}"`;e.innerHTML=`<i class="e"></i><i class="l" ${s}></i><i class="d" ${s}></i>${!T&&R?.min&&(n<6||n===10)?'<b>'+n+'</b>':''}`}
 else if(kraj){e.className='kraj';e.innerHTML='<i class="f"></i><i class="p"></i>';ft=setTimeout(()=>{e.innerHTML='';e.className=''},950)}
 else{e.innerHTML='';e.className=''}};
setInterval(()=>{tickR();tickT();fx()},100);
const mark=(bi,ei,si,v)=>{const b=act.blocks[bi],e=b.ex[ei];e.s[si]=v;e.ok[si]=1;if(b.m==='seq'||ei===b.ex.length-1){const more=b.ex.some(x=>x.s.some(v=>v==null));rest(b.rest,more?(b.m==='seq'?'Odmor':'Odmor prije kruga '+Math.min(si+2,b.rounds)):'Odmor prije sljedećeg bloka')}keep()};

/* ---------- prikazi ---------- */
const NATPIS='КНЕЖЕВИЧ ГИРЕВОЙ';
// figura sprijeda (S) i straga (Z) s istaknutim mišićima treninga
const figura=id=>{const M=MISICI[id],k=n=>M.g.includes(n)?'mg':M.u.includes(n)?'mu':'mo';
 const pol=s=>`<path class="tj" d="${TIJELO}"/>`+[['rame',OBL.rame],[s==='S'?'biceps':'triceps',OBL.ruka],['podlaktica',OBL.podlaktica],...Object.entries(OBL[s])].map(([n,d])=>`<path class="${k(n)}" d="${d}"/>`).join('');
 const t=(s,x)=>`<g transform="translate(${x} 0)"><ellipse class="tj" cx="50" cy="14" rx="9.5" ry="12"/><g id="p${s}">${pol(s)}</g><use href="#p${s}" transform="translate(100 0) scale(-1 1)"/>${s==='S'?'<path d="M40 79H60M40 91H60M41 102H59" stroke="#0b0a08" stroke-width="1.6"/>':''}</g>`;
 return`<svg class="art" viewBox="0 0 200 272" role="img" aria-label="Mišići: ${esc(M.t)}. Usput: ${esc(M.v)}"><defs><linearGradient id="zl" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffe89c"/><stop offset="1" stop-color="#e0a92c"/></linearGradient></defs>${t('S',0)}${t('Z',100)}<text x="100" y="266" text-anchor="middle" textLength="176" style="font:700 15px 'Fira Sans',sans-serif;fill:#e2b23c">${NATPIS}</text></svg>`};
// dan odmora: krevet, usnuli lik i mjesec
const krevet=()=>`<svg class="art" viewBox="0 0 200 272" role="img" aria-label="Dan odmora: krevet"><defs><linearGradient id="zl" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffe89c"/><stop offset="1" stop-color="#c98f22"/></linearGradient></defs>
<path d="M160 22a27 27 0 1 0 25 38 22 22 0 0 1-25-38z" fill="url(#zl)"/><g fill="#8f6b1f"><circle cx="112" cy="30" r="2"/><circle cx="192" cy="22" r="1.6"/><circle cx="128" cy="62" r="1.6"/></g>
<g class="zz" fill="#ffe08a" style="font:700 20px 'Fira Sans',sans-serif"><text x="62" y="132" style="font-size:17px">z</text><text x="76" y="112" style="font-size:23px">z</text><text x="94" y="88" style="font-size:31px">Z</text></g>
<path d="M8 136q0-8 8-8t8 8v106H8z" fill="url(#zl)"/><path d="M180 172q0-7 7-7t7 7v70h-14z" fill="url(#zl)"/>
<rect x="20" y="200" width="164" height="24" rx="3" fill="#8f6b1f"/><rect x="22" y="184" width="160" height="20" rx="7" fill="#f3e6c4"/>
<path d="M27 184q-4-20 14-21h22q12 2 9 21z" fill="#fff8e4"/><circle cx="54" cy="158" r="15" fill="#e0ae35"/><path d="M40 153a15 15 0 0 1 27-4q-12 2-15-3-3 7-12 7z" fill="#5a4213"/><path d="M57 160q3 3 6 0" fill="none" stroke="#141005" stroke-width="1.8" stroke-linecap="round"/>
<path class="dah" d="M66 206c-3-24 5-41 24-42 20 0 26 8 44 6 16-2 22-9 34-6 13 3 16 16 15 42z" fill="url(#zl)"/><path d="M69 184q14-7 26 1" fill="none" stroke="#8a5f10" stroke-width="2.5" stroke-linecap="round"/><path d="M112 204q4-18 22-22M146 204q2-14 15-19" fill="none" stroke="#8a5f10" stroke-width="2" stroke-linecap="round"/>
<text x="100" y="266" text-anchor="middle" textLength="176" style="font:700 15px 'Fira Sans',sans-serif;fill:#e2b23c">${NATPIS}</text></svg>`;
const hint=e=>{const l=last(e.n,act?.edit);if(!l)return'';const min=Math.min(...l.s),q=l.m==='emom'?`${l.s.length} × ${l.s[0]}`:l.s.join(' ');let u='';if(!e.sub&&!l.sub&&(l.kg||'')===(e.kg||'')){if(e.top&&min>=e.top)u=e.up;else if(!e.top&&!e.fail&&e.u!=='s'&&e.lo<e.hi&&min>=e.hi)u='Gornja granica u svim serijama: uzmi težu girju ili varijantu';else if(e.top>e.hi&&min>=e.hi)u='Dodaj ponavljanja, cilj '+e.top}return`<small>Prošli put: ${esc(kgT(l.kg))} · ${esc(q)}${e.u==='s'?' s':''}</small>${u?`<div class="up">${esc(u)}</div>`:''}`};
const KG=['','8','14','18','28','32','2 × 18','18 + 28','28 + 32','14 pa 18'];
const kgS=(e,p)=>`<button class="dd" id="k-${p}" data-a="kg" data-v="${p}" aria-label="Težina: ${esc(kgT(e.kg))}. Promijeni">${esc(kgT(e.kg))}</button>`;
// vlastiti izbornik umjesto <select>: sistemske liste se ne otvaraju u svakom ugrađenom pregledniku
let shCb=null;const sheet=(t,o,cur,cb)=>{shCb=cb;$('#toast').hidden=true;const s=$('#sheet');s.innerHTML=`<div role="dialog" aria-modal="true" aria-label="${esc(t)}"><h2>${esc(t)}</h2><div class="op">${o.map(([v,n])=>`<button data-a="opt" data-v="${esc(v)}" class="${v===cur?'on':''}">${esc(n)}</button>`).join('')}</div><button data-a="shx">Zatvori</button></div>`;s.className=V==='danas'&&act?act.wid:'';s.hidden=false;s.querySelector('.on,button').focus()};
// Info: kratko uputstvo i snimci na YouTubeu. Androidu se šalje samo pojam za pretragu, na webu je običan link.
const upit=n=>(VIDEO[n]||VIDEO_GRIJ.find(([x])=>x.test(n))?.[1]||n)+' shorts';
const infoB=(n,c='')=>`<button class="inf" data-a="info" data-v="${esc(n)}" data-c="${esc(c)}" aria-label="Kako se radi: ${esc(n)}">i</button>`;
const infoS=(n,c)=>{const q=upit(n),t='Pogledaj na YouTubeu';sheet(n,[],null,null);$('#sheet .op').outerHTML=`${c?`<p>${esc(c)}</p>`:''}${A5?`<button class="pri" data-a="yt" data-v="${esc(q)}">${t}</button>`:`<a class="yt" href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}" target="_blank" rel="noopener">${t}</a>`}<small>Otvaraju se kratki snimci ove vježbe. Treba ti internet.${act&&act.wid?' Trening te čeka gdje si stao.':''}</small>`;$('#sheet button,#sheet a').focus()};
const shut=()=>{$('#sheet').hidden=true;shCb=null};
const lines=(l)=>{const L=logs(),i=L.findIndex(x=>x.id===l.id);return'<ul>'+exOf(l).map(e=>{let p;for(let j=i;j-->0&&!p;)p=exOf(L[j]).find(x=>x.n===e.n);const t=e.s.reduce((a,b)=>a+b,0),d=p&&(p.kg||'')===(e.kg||'')?t-p.s.reduce((a,b)=>a+b,0):0,k=p?load(e.kg)-load(p.kg):0;return`<li><b>${esc(e.n)}</b><br>${esc(kgT(e.kg))} · ${esc(e.m==='emom'?e.s.length+' × '+e.s[0]:e.s.join(' '))}${e.u==='s'?' s':''}${k>0?` <span class="pill">+${fn(k)} kg</span>`:d>0?` <span class="pill">+${fn(d)}${e.u==='s'?' s':' pon.'}</span>`:''}</li>`}).join('')+'</ul>'+(l.note?`<p class="m">${esc(l.note)}</p>`:'')};
const danas=()=>{
 const P=plan(),t=wd(),I=inv(),d=sel??t,w=P.find(w=>w.day===d),m=mon(),wl_=logs().filter(l=>l.at>=new Date(m).setHours(0,0,0,0)),dn=id=>wl_.some(l=>l.wid===id),k=week(),nx=P.slice().sort((a,b)=>(a.day-d+7)%7-(b.day-d+7)%7)[0];
 const chips=`<div class="w days">${DAN.map((n,i)=>{const x=P.find(w=>w.day===i);return`<button data-a="day" data-v="${i}" class="${x?.id||'off'} ${x&&dn(x.id)?'done':''} ${i===d?'on':''}" aria-pressed="${i===d}" aria-label="${DANI[i]}: ${x?x.id.toUpperCase()+' '+esc(x.name)+(dn(x.id)?', urađen':''):'odmor'}"><span>${n}</span><b>${x?x.id.toUpperCase():'–'}</b></button>`}).join('')}</div>`;
 const wk=k==null?'':k<1?' · počinje '+dt(fromKey(all('cfg').main.start)):' · sedmica '+k;
 const bw=w&&build(w,len,doma(w.id));
 let h=w?`<div class="${w.id}"><section class="hero"><div class="w">${figura(w.id)}<p>${d===t?'Danas':DANI[d]}${wk}</p><h1>${esc(w.name)}</h1><p class="mi"><b>${esc(MISICI[w.id].t)}</b><br><span>i ${esc(MISICI[w.id].v)}</span></p><p>${esc(doma(w.id)?'u stanu':w.place)} · oko ${esc(doma(w.id)?STAN[w.id].min:w.min)} min${dn(w.id)?' · urađen ove sedmice':''}</p><button class="go" data-a="start" data-v="${w.id}">Počni trening</button></div></section>`:
 `<div class="${nx.id}"><section class="hero"><div class="w">${krevet()}<p>${d===t?'Danas':DANI[d]}${wk}</p><h1>Odmor</h1><p>${d===6?'Duža šetnja':'Šetnja'}. Sljedeći trening: ${esc(nx.name)}.</p><button class="go" data-a="day" data-v="${nx.day}">Pogledaj ${nx.id.toUpperCase()}</button></div></section>`;
 h+=chips+'<div class="w">'+danasB();
 if(light())h+='<p class="up">Lakša sedmica: svaki blok ima krug manje, iste težine. Na kraju sedmice ponovi testove.</p>';
 if(w){if(STAN[w.id])h+=`<section class="blk" style="margin:0 0 14px"><h2>Kiša ili hladno?</h2><p class="m">${doma(w.id)?'Isti mišići kao u parku, s girjama, peškirom i stolicom.':'Izaberi „U stanu“ i dobiješ trening s girjama koje imaš.'}</p><div class="seg" role="group" aria-label="Mjesto" style="margin-top:10px">${[['','Street park'],['1','U stanu']].map(([v,n])=>`<button data-a="home" data-v="${v}" data-w="${w.id}" class="${doma(w.id)===!!v?'on':''}" aria-pressed="${doma(w.id)===!!v}">${n}</button>`).join('')}</div></section>`;h+=bellP()+`<div class="row"><div class="seg g" role="group" aria-label="Trajanje">${[[-1,'Kraće'],[0,'Po planu'],[1,'Duže']].map(([v,n])=>`<button data-a="len" data-v="${v}" class="${len===v?'on':''}" aria-pressed="${len===v}">${n}</button>`).join('')}</div></div>`;
  const ns=bw.blocks.flatMap(b=>b.ex).filter(e=>e.sub).length;if(ns)h+=`<p class="up" style="margin-top:14px">Prilagođeno tvojim girjama, vježbi: ${ns}</p>`;h+=bw.blocks.map(b=>`<div class="blk"><h2>${esc(b.n)}${b.m==='set'?' · krugova: '+b.rounds:b.m==='emom'?' · '+b.rounds+' min':''}</h2></div>`+b.ex.map((e,i)=>`<div class="ex"><div class="hd">${code(b,i)?`<span class="code">${code(b,i)}</span>`:''}<h3>${esc(e.n)}</h3>${infoB(e.n,e.cue)}</div><div class="row"><span class="pill">${b.m==='emom'?'':nSets(b,e)+' × '}${esc(tgt(e))}</span><span class="pill s">${esc(kgT(e.kg))}</span></div>${why(e)}${hint(e)}</div>`).join('')).join('')}
 const dy=all('day')[key()]||{};
 h+=`<section class="sec"><h2>Danas uz trening</h2><div>${NAVIKE.filter(([i])=>i!=='kre').map(([i,n])=>`<label class="chk"><input type="checkbox" id="h-${i}" data-hab="${i}" ${dy[i]?'checked':''}>${n}</label>`).join('')}</div></section>`;
 if(t===0&&!all('body')[key()])h+='<section class="sec"><h2>Ponedjeljak je dan za mjerenje</h2>'+bodyF()+'</section>';
 return h+'<p id="stat" class="m" style="margin-top:28px"></p></div></div>'};
const bodyF=()=>`<div class="row"><label class="g">Vaga (kg)<input id="b-kg" data-f inputmode="decimal" value="${esc(F['b-kg'])}"></label><label class="g">Struk (cm)<input id="b-st" data-f inputmode="decimal" value="${esc(F['b-st'])}"></label><button data-a="body" style="align-self:end">Upiši</button></div>`;
const trening=()=>{let nx=null;act.blocks.forEach((b,bi)=>{if(nx||b.m==='emom')return;const n=Math.max(...b.ex.map(e=>e.s.length));if(b.m==='seq')b.ex.forEach((e,ei)=>{const s=e.s.indexOf(null);if(!nx&&s>=0)nx=bi+'-'+ei+'-'+s});else for(let s=0;s<n;s++)b.ex.forEach((e,ei)=>{if(!nx&&s<e.s.length&&e.s[s]==null)nx=bi+'-'+ei+'-'+s})});
 return`<div class="${act.wid}"><section class="hero"><div class="w" style="min-height:0"><p>${act.edit?'Ispravka treninga':act.wid.toUpperCase()+' · '+esc(act.place)+(act.light?' · lakša sedmica':'')}</p><h1 style="max-width:none">${esc(act.name)}</h1></div></section><div class="w">${mirN()}
 ${act.edit?'':`<div class="blk"><div class="row"><h2>Zagrijavanje · 4 min</h2><button data-a="cd" data-v="4" data-l="Zagrijavanje">Pokreni</button></div></div>${act.warm.map(([t,c],i)=>`<div class="wi"><label class="chk"><input type="checkbox" id="w-${i}" data-warm="${i}" ${c?'checked':''}>${esc(t)}</label>${infoB(t)}</div>`).join('')}`}
 ${act.blocks.map((b,bi)=>`<div class="blk"><div class="row"><h2>${esc(b.n)}${b.m==='set'?' · krugova: '+b.rounds:b.mins||b.m==='emom'?' · '+(b.mins||b.rounds)+' min':''}</h2>${b.m==='emom'?`<button class="pri" data-a="emom" data-v="${bi}">Pokreni minute</button>`:b.m==='set'&&b.mins?`<button data-a="cd" data-v="${b.mins}" data-l="${esc(b.n)}">Pokreni</button>`:''}</div><p>${esc(b.note)}${b.m==='set'&&b.rest?' Odmor '+b.rest+' s.':''}</p></div>`+b.ex.map((e,ei)=>{const p=bi+'-'+ei;return`<div class="ex"><div class="hd">${code(b,ei)?`<span class="code">${code(b,ei)}</span>`:''}<h3>${esc(e.n)}</h3>${infoB(e.n,e.cue)}</div><div class="row"><span class="pill">${b.m==='emom'?'':e.s.length+' × '}${esc(tgt(e))}</span><div style="flex:1 1 104px;max-width:200px">${kgS(e,p)}</div>${e.kgt?`<small>plan: ${esc(e.kgt)}</small>`:''}</div>${e.cust?`<input id="c-${p}" data-cust="${p}" value="${esc(e.kg)}" placeholder="npr. 2 × 28 ili 24" aria-label="Druga težina">`:''}${why(e)}${hint(e)}
 ${b.m==='emom'?`<div class="f3" style="max-width:420px"><label>Urađeno krugova<input id="d-${p}" data-em="${p}-done" inputmode="numeric" value="${esc(e.done)}" placeholder="od ${b.rounds}"></label><label>${e.side?'Pon. '+esc(e.side):'Pon. po krugu'}<input id="r-${p}" data-em="${p}-rep" inputmode="numeric" value="${esc(e.rep)}"></label></div>`:
 `<div class="sets">${e.s.map((v,si)=>{const q=p+'-'+si;return`<div class="set ${e.ok[si]?'ok':''} ${q===nx?'next':''}"><input id="v-${q}" data-set="${q}" inputmode="decimal" value="${esc(v)}" placeholder="${esc(ph(e,si))}" aria-label="Serija ${si+1}${e.u==='s'?', sekunde':', ponavljanja'}"><button id="o-${q}" data-a="tick" data-v="${q}" aria-label="${e.ok[si]?'Poništi seriju':e.u==='s'?'Mjeri seriju':'Potvrdi seriju'} ${si+1}">${e.ok[si]?'✓':e.u==='s'?'Mjeri':'OK'}</button></div>`}).join('')}</div>`}
 <details class="cue"><summary>Kako se radi</summary><p>${esc(e.cue)}${e.up?' '+esc(e.up)+'.':''}</p></details></div>`}).join('')).join('')}
 <section class="sec"><label>Bilješka<textarea id="note" data-act="note" rows="2">${esc(act.note)}</textarea></label><label>Datum<input type="date" id="date" data-act="date" max="${key()}" value="${esc(act.date||key(act.edit?act.at:undefined))}"></label><div class="row"><button class="pri g" style="min-height:54px" data-a="fin">${act.edit?'Sačuvaj ispravku':'Završi i sačuvaj trening'}</button><button data-a="drop">${act.edit?'Odustani':'Odbaci'}</button></div></section></div></div>`};
const ph=(e,si)=>{const l=last(e.n,act.edit);return l&&l.m!=='emom'&&(l.kg||'')===(e.kg||'')?l.s[si]??l.s.at(-1):e.fail||/otkaz|maks/.test(e.tgt||'')?'':e.lo??''};
const napredak=()=>{const L=logs(),m=+new Date(mon()).setHours(0,0,0,0),names=[...new Set(L.flatMap(l=>exOf(l).map(e=>e.n)))].sort((a,b)=>a.localeCompare(b,'bs'));if(!names.includes(pick))pick=names[0]??null;
 const wk=[...Array(8)].map((_,i)=>{const a=mon();a.setDate(a.getDate()-7*(7-i));const s=+new Date(a).setHours(0,0,0,0),z=new Date(s);z.setDate(z.getDate()+7);return{a,n:L.filter(l=>l.at>=s&&l.at<+z).length}}),B=Object.entries(all('body')).sort((a,b)=>a[0]<b[0]?-1:1),TT=all('tests');
 const dB=(k)=>{const x=B.filter(b=>b[1][k]!=null);if(x.length<2)return'';const a=x[0],z=x.at(-1),n=(fromKey(z[0])-fromKey(a[0]))/6048e5,v=z[1][k]-a[1][k];return(v>0?'+':v<0?'−':'')+fn(Math.abs(v))+(k==='kg'?' kg':' cm')+' od početka'+(k==='kg'&&n>=1?', prosjek '+(v>0?'+':v<0?'−':'')+fn(Math.abs(v/n))+' kg sedmično (cilj −0,5 do −1)':'')};
 return`<div class="w sec"><h1>Napredak</h1>${sum&&L.find(l=>l.id===sum)?`<div class="${L.find(l=>l.id===sum).wid}"><div class="blk item" style="margin:0"><h2>Trening je sačuvan</h2>${lines(L.find(l=>l.id===sum))}</div></div>`:''}
 <div class="nums"><div><b>${wk[7].n}/5</b>ove sedmice</div><div><b>${L.length}</b>ukupno treninga</div><div><b>${Math.max(1,week()||1)}.</b>sedmica plana</div></div></div>
 <section class="w sec"><h2>Vježbe</h2>${pick?`<button class="dd" data-a="pick" id="pick">${esc(pick)}</button><div class="seg">${[['tot','Ukupno'],['best','Najbolja serija'],['kg','Težina']].map(([v,n])=>`<button data-a="met" data-v="${v}" class="${met===v?'on':''}" aria-pressed="${met===v}">${n}</button>`).join('')}</div><div class="cw"><svg class="ch" id="c1" role="img" aria-label="Kretanje vježbe kroz treninge"></svg></div>`:'<p>Poslije prvog treninga ovdje vidiš kretanje svake vježbe: ponavljanja, sekunde i težinu.</p>'}</section>
 <section class="w sec"><h2>Treninzi po sedmicama</h2><div class="bars">${wk.map(x=>`<div>${x.n||''}<i style="height:${Math.min(x.n,7)/7*75}%"></i><span>${x.a.getDate()}.${x.a.getMonth()+1}.</span></div>`).join('')}</div></section>
 <section class="w sec"><h2>Vaga i struk</h2><p class="m">Ponedjeljkom ujutro, prije jela, struk u visini pupka.</p>${bodyF()}${B.length?`<h3>Vaga</h3><p class="m">${dB('kg')}</p><div class="cw"><svg class="ch" id="c2" role="img" aria-label="Kretanje vage"></svg></div><h3>Struk</h3><p class="m">${dB('st')}</p><div class="cw"><svg class="ch" id="c3" role="img" aria-label="Kretanje struka"></svg></div><details><summary>Sva mjerenja</summary>${B.slice().reverse().map(([k,b])=>`<div class="row"><span class="g">${dt(fromKey(k))}: ${b.kg!=null?fn(b.kg)+' kg':''} ${b.st!=null?fn(b.st)+' cm':''}</span><button class="lnk" data-a="delb" data-v="${k}">Obriši</button></div>`).join('')}</details>`:''}</section>
 <section class="w sec"><h2>Testovi</h2><p class="m">Ponovi ih na kraju 4. i 8. sedmice.</p><table><thead><tr><th>Test<th>Start<th>Zadnje<th>Novo</tr></thead><tbody>${TESTS.map(([i,n,s])=>{const r=TT[i]?.r||[],z=r.at(-1),st=s||(r[0]?fn(r[0].v):'');return`<tr><td>${esc(n)}<td>${esc(st||'izmjeri')}<td><b>${z?fn(z.v):'–'}</b>${z&&num(st)&&z.v>parseFloat(st.split('–').at(-1))?` <small>+${fn(z.v-parseFloat(st.split('–').at(-1)))}</small>`:''}<td><input id="t-${i}" data-f inputmode="decimal" value="${esc(F['t-'+i])}" aria-label="Novi rezultat: ${esc(n)}"></tr>`}).join('')}</tbody></table><button data-a="tests">Upiši testove</button></section>
 <section class="w sec"><h2>Istorija</h2><div>${L.length?L.slice().reverse().map(l=>`<details class="item ${esc(l.wid)}"><summary><span class="code" style="margin-right:10px">${esc(l.wid.toUpperCase())}</span><span style="flex:1">${esc(l.name)}<br><small>${dt(l.at)}${l.dur?' · '+l.dur+' min':''}</small></span></summary>${lines(l)}<div class="row"><button class="lnk" data-a="edl" data-v="${esc(l.id)}">Ispravi</button><button class="lnk" data-a="dell" data-v="${esc(l.id)}">Obriši</button></div></details>`).join(''):'<p>Još nema sačuvanih treninga.</p>'}</div></section>`};
const planV=()=>{if(ed)return edit();const P=plan(),D=id=>P.find(w=>w.id===id).day,gap=(a,b)=>{const d=Math.abs(D(a)-D(b));return Math.min(d,7-d)},bad=[['t1','t4'],['t2','t5']].filter(([a,b])=>gap(a,b)<2),s=all('cfg').main?.start||'';
 return`<div class="w sec"><h1>Plan</h1><div>${P.map(w=>`<div class="ttl ${w.id}"><b>${w.id.toUpperCase()}</b><div><h3>${esc(w.name)}</h3><small>${esc(w.place)} · ${esc(w.extra)}</small></div><button class="lnk" data-a="ed" data-v="${w.id}">Izmijeni</button><div class="days" role="group" aria-label="Dan za ${w.id.toUpperCase()}">${DAN.map((d,i)=>`<button id="pd-${w.id}-${i}" data-a="sd" data-v="${w.id}-${i}" class="${i===w.day?'done':'off'}" aria-pressed="${i===w.day}" aria-label="${DANI[i]}">${d}</button>`).join('')}</div></div>`).join('')}</div>${bad.map(([a,b])=>`<p class="up">${a.toUpperCase()} i ${b.toUpperCase()} razmakni bar 2 dana.</p>`).join('')}<small>Ako izabereš zauzet dan, treninzi zamijene mjesta.</small>
 <h2>Početak plana</h2><p>${s?'Plan počinje '+dt(fromKey(s)):'Još nije izabran.'}</p><div class="row">${[[0,'Ova sedmica'],[7,'Sljedeća sedmica']].map(([n,t])=>{const m=mon();m.setDate(m.getDate()+n);return`<button class="g ${s===key(m)?'pri':''}" data-a="st" data-v="${key(m)}">${t}, ${m.getDate()}. ${m.getMonth()+1}.</button>`}).join('')}</div><label>Drugi datum<input type="date" id="start" value="${esc(s)}"></label><small>Od ovog datuma se broji svaka četvrta, lakša sedmica. Ako je prazno, broji se od prvog treninga.</small><p id="stat" class="m"></p></div>${zalV()}${remV()}<section class="w sec"><h2>Vodič</h2><div class="vod">${VODIC.map(([a,b])=>`<div><h3>${a}</h3><p>${b}</p></div>`).join('')}</div></section>`};
const fld=(l,p,v,n)=>`<label>${l}<input id="e-${p}" data-ed="${p}" ${n?'inputmode="numeric"':''} value="${esc(v)}"></label>`;
const edit=()=>`<div class="w sec ${ed.id}"><h1>Izmjena ${ed.id.toUpperCase()}</h1>${fld('Naziv','name',ed.name)}${ed.blocks.map((b,bi)=>`<div class="blk"><h2>${esc(b.n)}</h2><div class="f3">${b.m!=='seq'?fld(b.m==='emom'?'Minuta':'Krugova','b.'+bi+'.rounds',b.rounds,1):''}${fld('Odmor (s)','b.'+bi+'.rest',b.rest,1)}</div></div>${b.ex.map((e,ei)=>{const p='x.'+bi+'.'+ei+'.';return`<div class="ed">${fld('Vježba',p+'n',e.n)}<div class="f3">${fld('Od',p+'lo',e.lo,1)}${fld('Do',p+'hi',e.hi,1)}<label>Mjera<button class="dd" id="u-${bi}-${ei}" data-a="unit" data-v="${bi}-${ei}">${e.u==='s'?'sekunde':'ponav.'}</button></label></div><div class="f3">${fld('Težina (kg)',p+'kg',e.kg)}${b.m==='seq'?fld('Serija',p+'sets',e.sets,1):''}</div>${fld('Uputa',p+'cue',e.cue)}<div class="row"><button class="lnk" data-a="mv" data-v="${bi}-${ei}" ${ei?'':'disabled'}>Pomjeri gore</button>${b.ex.length>1?`<button class="lnk" data-a="rx" data-v="${bi}-${ei}">Ukloni</button>`:''}</div></div>`}).join('')}${b.m==='emom'?'':`<button data-a="ax" data-v="${bi}">Dodaj vježbu</button>`}`).join('')}<div class="row"><button class="pri g" data-a="eds">Sačuvaj plan</button><button data-a="edx">Odustani</button></div>${all('plan')[ed.id]?.blocks?'<button class="lnk" data-a="edr">Vrati trening iz PDF-a</button>':''}</div>`;

/* ---------- podsjetnici ---------- */
const REM={tr:{on:1,t:['08:00','12:00','17:00']},kre:{on:1,t:['06:30']},sej:{on:1,min:10},zal:{on:1,t:['10:00','18:00']},inj:{on:0,name:'Lijek',every:5,start:'',t:['09:00','19:00']}};
const rem=()=>{const m=self.MOJE||{},c=all('cfg').rem||{};return Object.fromEntries(Object.keys(REM).map(k=>[k,{...REM[k],...m[k],...c[k]}]))};
const setR=(k,o)=>{const c=all('cfg').rem||{};put('cfg','rem',{...c,[k]:{...rem()[k],...o}})};
const plusD=(k,n)=>{const d=fromKey(k);d.setDate(d.getDate()+n);return key(d)},razD=(a,b)=>Math.round((fromKey(b)-fromKey(a))/864e5);
// zadnji i sljedeći termin lijeka u odnosu na dan
const inj=(d=key())=>{const r=rem().inj;if(!r.on||!r.start)return null;const n=razD(r.start,d);if(n<0)return{r,last:null,next:r.start};const l=plusD(r.start,Math.floor(n/r.every)*r.every);return{r,last:l,next:plusD(l,r.every)}};
/* ---------- zalihe: svaka kvačica „popio sam“ skida jednu dozu ---------- */
const ZAL={kre:{h:'kre',n:'Kreatin',g:'kreatina',j:'doz'},pro:{h:'sej',n:'Protein',g:'proteina',j:'mjeric'}},PAK=60,MJERICA=35,MALO=5;
const kom=(n,k)=>{n=Math.floor(n);const a=n%10,b=n%100;return n+' '+ZAL[k].j+(a>1&&a<5&&(b<12||b>14)?'e':'a')};
const ost=k=>{const z=all('cfg').zal?.[k];return z?Math.max(0,z.n+z.d0-Object.entries(all('day')).filter(([d,y])=>d>=z.at&&y?.[ZAL[k].h]).length):null};
const setZ=(k,n)=>put('cfg','zal',{...all('cfg').zal,[k]:{n,at:key(),d0:all('day')[key()]?.[ZAL[k].h]?1:0}});
const kupi=(k,n)=>{const o=all('cfg').zal||null;setZ(k,(ost(k)||0)+n);A5?.skloni('z'+k);draw();toast(ZAL[k].n+', preostalo: '+kom(ost(k),k)+'.',()=>put('cfg','zal',o))};
const maloB=()=>Object.keys(ZAL).filter(k=>ost(k)!=null&&Math.floor(ost(k))<=MALO).map(k=>`<div class="up row" style="margin-bottom:10px"><span class="g">Kupi ${ZAL[k].n.toLowerCase()}. Preostalo: ${kom(ost(k),k)}.</span><button data-a="kup" data-v="${k}">Kupio sam</button></div>`).join('');
/* AI preporuka: u web verziji Claude pretražuje internet i odgovara ovdje; Android aplikacija otvara Claude s istim pitanjem. Bez ličnih podataka u pitanju. */
let ai=null;
const pitanje=k=>`Pretraži internet i preporuči mi najbolji ${k==='kre'?'kreatin monohidrat u prahu (najmanje 60 doza po 3–5 g)':'whey protein (pakovanje 1–2,5 kg)'} koji mogu kupiti u regiji Sarajevo i Istočno Sarajevo ili naručiti na ba.proteini.si. Uporedi i druge prodavnice koje dostavljaju u BiH. `+(k==='kre'?'Gledaj čistoću (npr. Creapure), cijenu po dozi od 5 g i da nema dodataka.':'Gledaj proteina na 100 g (najmanje 70 g), cijenu za 100 g proteina i kratak sastav.')+` Daj prvi izbor i jednu jeftiniju zamjenu. Za svaki napiši naziv, veličinu, cijenu u KM, prodavnicu i zašto. Ne pogađaj: ako cijenu, zalihu ili sastav nisi našao, to jasno napiši. Odgovori kratko, na bosanskom, običnim tekstom bez tabela i markdown oznaka.`;
const claudeL=k=>'https://claude.ai/new?q='+encodeURIComponent(pitanje(k));
const pitajAI=async k=>{if(A5){A5.pitaj(pitanje(k));return}if(ai?.busy)return;ai={k,busy:1,t:''};draw();
 try{const s=await self.claude?.use?.('sample');if(!s||!(await s.limits()).webSearch){ai={k,link:1};draw();return}
  const o=await s(pitanje(k),{webSearch:true,cache:false,modelTier:'default',onText:({text})=>{ai.t=text;const e=$('#ai');if(e)e.textContent=text}});ai={k,t:o.text,src:(o.sources||[]).filter(x=>/^https?:\/\//.test(x.url)).slice(0,8)}}
 catch(e){ai={k,link:1,err:1}}draw()};
const aiV=()=>`<div class="ed"><h3>AI preporuka</h3><small>Claude traži šta je najbolje kupiti u regiji Sarajevo i Istočno Sarajevo ili na proteini.si.${A5?' Otvara se Claude s gotovim pitanjem. Pitanje je i kopirano, ako ga treba zalijepiti.':''}</small><div class="row">${[['pro','Koji protein?'],['kre','Koji kreatin?']].map(([k,n])=>`<button class="g" data-a="ai" data-v="${k}" ${ai?.busy?'disabled':''}>${n}</button>`).join('')}</div>${!ai?'':ai.link?`<p>${ai.err?'Pretraga ovdje nije uspjela.':'Pretraga ovdje nije dostupna.'} <a href="${claudeL(ai.k)}" target="_blank" rel="noopener">Pitaj u Claudeu</a></p>`:`<p id="ai" style="white-space:pre-wrap;overflow-wrap:anywhere" aria-live="polite">${esc(ai.t||'Tražim, može potrajati minut…')}</p>${ai.src?.length?`<small>Izvori: ${ai.src.map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title||x.url)}</a>`).join(' · ')}</small>`:''}${ai.busy?'':'<small>AI može pogriješiti. Cijenu i zalihu provjeri u prodavnici.</small>'}`}</div>`;
const zalV=()=>{const st=k=>{const n=ost(k);return n==null?'':`<label>Preostalo ${k==='kre'?'doza':'mjerica'} (možeš ispraviti)<input id="z-${k}" data-zl="${k}" inputmode="numeric" value="${Math.floor(n)}"></label>`};
 return`<section class="w sec"><h2>Zalihe</h2><p class="m">Svaka kvačica „popio sam“ skida jednu dozu. Kad ostane ${MALO}, stiže podsjetnik da kupiš.</p>
 <div class="ed"><h3>Kreatin</h3><small>Pakovanje ima ${PAK} doza.</small>${st('kre')}<button data-a="kup" data-v="kre">Kupio sam pakovanje (+${PAK})</button></div>
 <div class="ed"><h3>Protein</h3><small>Jedna mjerica je ${MJERICA} g, jedan šejk je jedna mjerica.</small>${st('pro')}<div class="row"><label class="g">Koliko kg si kupio<input id="z-kg" data-f inputmode="decimal" placeholder="npr. 2" value="${esc(F['z-kg'])}"></label><button data-a="kupkg" style="align-self:end">Dodaj</button></div></div>${aiV()}</section>`};
const dogadjaji=()=>{let zk=ost('kre'),zp=ost('pro');const r=rem(),P=plan(),D=all('day'),o=[],t0=key(),m=+new Date(mon()).setHours(0,0,0,0),nx=plusD(key(mon()),7),L=logs().filter(l=>l.at>=m);
 for(let i=0;i<60;i++){const d=plusD(t0,i),y=D[d]||{},w=P.find(w=>w.day===wd(fromKey(d)));
  // zalihe unaprijed: kreatin svaki dan, protein poslije svakog treninga; svako otvaranje aplikacije ponovo računa po kvačicama
  if(zk!=null&&!y.kre)zk--;if(r.zal.on)for(const[k,n]of[['kre',zk],['pro',zp]])if(n!=null&&Math.floor(n)<=MALO)for(const t of r.zal.t)o.push({at:d+'T'+t,k:'z'+k,d,t:'Kupi '+ZAL[k].n.toLowerCase(),x:`Preostalo je oko ${kom(Math.max(0,n),k)}. Kad kupiš, dodirni „Kupio sam“${k==='pro'?', pa u aplikaciji izaberi koliko kg':''}.`,b:'Kupio sam'});
  if(zp!=null&&w&&!y.sej&&!(d<nx&&L.some(l=>l.wid===w.id)&&!y.sejAt))zp--;
  if(r.kre.on&&!y.kre)for(const t of r.kre.t)o.push({at:d+'T'+t,k:'kre',d,t:'Popij kreatin',x:'Jedna kesica, 3–5 g. Kad popiješ, označi kvačicom.',b:'Popio sam'});
  if(r.tr.on&&w&&!(d<nx&&L.some(l=>l.wid===w.id)))for(const t of r.tr.t)o.push({at:d+'T'+t,k:'tr',d,t:`Danas: ${w.id.toUpperCase()} ${w.name}`,x:`${w.place} · oko ${w.min} min · ${w.blocks.map(b=>b.ex[0].n).slice(0,3).join(', ')}${STAN[w.id]?'. Kiša ili hladno? U aplikaciji izaberi „U stanu“.':''}`});
  if(r.inj.on&&r.inj.start&&razD(r.inj.start,d)>=0&&razD(r.inj.start,d)%r.inj.every===0&&!y.inj)for(const t of r.inj.t)o.push({at:d+'T'+t,k:'inj',d,t:r.inj.name,x:'Danas je termin. Kad primiš, dodirni „Primljeno“. Sljedeći: '+dt(fromKey(plusD(d,r.inj.every))),b:'Primljeno'});
  if(r.sej.on&&y.sejAt&&!y.sej)o.push({at:y.sejAt,k:'sej',d,t:'Popij proteinski šejk',x:'Trening je gotov. Šejk se računa u dnevnih 170–190 g proteina.',b:'Popio sam'})}
 return o};
let rt=0,dtm=0;let testAt=0;const zakazi=()=>{if(A5&&Date.now()>testAt+5000)A5.raspored(JSON.stringify(dogadjaji()))};
const promjena=()=>{if(!A5)return;clearTimeout(rt);rt=setTimeout(zakazi,300);clearTimeout(dtm);dtm=setTimeout(dsync,4000)};
// „Kupio sam“ iz obavještenja: kreatin je uvijek jedno pakovanje, a za protein se pita količina
let pitajPro=0;const pitajKup=()=>{if(pitajPro&&!act&&!T&&!shCb){pitajPro=0;A.kup('pro')}};
const uzmi=()=>{if(!A5)return;let kk=0;for(const x of JSON.parse(A5.uzmi()||'[]')){const[k,d]=x.split(':');if(k[0]==='z'){if(k==='zkre'){if(!kk++)setZ('kre',(ost('kre')||0)+PAK)}else pitajPro=1;continue}put('day',d,{...all('day')[d],[k]:true})}};
self.naPovratak=()=>{uzmi();zakazi();mirAt=0;mirno();if(V==='plan'&&!ed)draw();dsync();paint();pitajKup()};self.naPauzu=()=>{clearTimeout(rt);zakazi();dsync()};

/* ---------- Google Drive: jedan fajl, za svaki zapis važi novija izmjena ---------- */
let dz=0,dopet=0,dprvi=0,dst=LS.get('dst')||'';
const setD=s=>{dst=s;LS.set('dst',s);const e=$('#dst');if(e)e.textContent=s;stat()};
const dsync=()=>{if(!A5||!A5.driveInfo())return;if(dz){dopet=1;return}clearTimeout(dtm);dz=1;A5.driveCitaj()};
const dkraj=()=>{dz=0;if(dopet){dopet=0;dsync()}};
const spoji=R=>{let novo=0,treba=0;const K=new Map(ops.map(p=>[p.c+'/'+p.id,p]));for(const c of COL)for(const[id,v]of Object.entries(R[c]||{})){if(!v||typeof v!=='object')continue;const p=K.get(c+'/'+id);if(p&&(p.t||0)>=(v.t||0))continue;if(p)ops.splice(ops.indexOf(p),1);ops.push({c,id,d:v.d||null,t:v.t||0});novo=1}
 for(const p of ops)if((R[p.c]?.[p.id]?.t??-1)<(p.t||0))treba=1;if(novo)LS.set('ops',ops);return{novo,treba}};
const paket=()=>{const o={app:'trening-emom',v:1,data:{}};for(const p of ops)(o.data[p.c]??={})[p.id]={d:p.d||null,t:p.t||0};return JSON.stringify(o)};
self.drive=(w,x)=>{
 if(w==='greska'){toast(x);return}
 if(w==='novi'||w==='postojeci'){dprvi=w;dz=0;setD('Povezujem…');if(!/google/.test(x))toast('Izabrani fajl nije na Google Driveu, nego na drugom mjestu.');dsync();draw();return}
 if(w==='procitano'){if(x==null){setD('Drive trenutno nije dostupan. Pokušaću ponovo. Sve je sačuvano na telefonu.');dkraj();return}
  let R=null;if(x.trim())try{const j=JSON.parse(x);if(j.app==='trening-emom'&&j.data)R=j.data}catch{}
  if(!R&&dprvi==='postojeci'){dprvi=0;A5.driveOdvoji();dz=0;setD('');draw();toast('To nije fajl ove aplikacije, pa nisam ništa mijenjao.');return}
  const s=spoji(R||{});if(s.novo){dprvi&&(dopet=0);zakazi();paint()}if(s.treba||!R)A5.drivePisi(paket());else{gotovoD();dkraj()}return}
 if(w==='upisano'){if(x)gotovoD();else setD('Upis na Drive nije uspio. Pokušaću ponovo. Sve je sačuvano na telefonu.');dkraj()}};
const gotovoD=()=>{dprvi=0;const d=new Date();setD('Zadnja sinhronizacija: '+dt(d)+' u '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'))};

const chk=(k,d,n,v)=>`<label class="chk"><input type="checkbox" id="h-${k}" data-hab="${k}" data-d="${d}" ${v?'checked':''}><span>${n}</span></label>`;
// periodični podsjetnik: ne prikazuje se na početnoj, kvačica i termin su u Plan → Podsjetnici
const injP=()=>{const i=inj(),t=key();if(!i)return'';const ok=i.last&&all('day')[i.last]?.inj;return(i.last?chk('inj',i.last,'Primljeno '+(i.last===t?'danas':dt(fromKey(i.last))),ok):'')+`<small>Sljedeći termin: ${dt(fromKey(i.next))} (${DANI[wd(fromKey(i.next))].toLowerCase()})</small>`};
const danasB=()=>{const t=key(),D=all('day'),y=D[t]||{};const os=k=>ost(k)==null?'':` <small>· ostalo ${Math.floor(ost(k))}</small>`;let h=mirP()+maloB()+chk('kre',t,'Kreatin, 3–5 g'+os('kre'),y.kre);
 if(y.sejAt||y.sej||logs().some(l=>key(l.at)===t))h+=chk('sej',t,'Proteinski šejk poslije treninga'+os('pro'),y.sej);
 return`<section style="margin-bottom:14px">${h}</section>`};
const vr=(k,r)=>`<div class="row">${r.t.map((t,i)=>`<span class="vr"><input type="time" id="rt-${k}-${i}" data-rt="${k}-${i}" value="${esc(t)}" aria-label="Vrijeme ${i+1}">${r.t.length>1?`<button data-a="rx1" data-v="${k}-${i}" aria-label="Ukloni ${esc(t)}">×</button>`:''}</span>`).join('')}<button class="lnk" data-a="ra" data-v="${k}">Dodaj vrijeme</button></div>`;
const remV=()=>mirV()+remV0();
const remV0=()=>{const r=rem(),sw=(k,n)=>`<label class="chk"><input type="checkbox" id="ro-${k}" data-ro="${k}" ${r[k].on?'checked':''}><h3>${n}</h3></label>`;
 return`<section class="w sec"><h2>Podsjetnici</h2>${A5?(A5.dozvola()?'':'<p class="up">Obavještenja su isključena za ovu aplikaciju.</p><button class="pri" data-a="npost">Uključi obavještenja</button>'):'<p class="m">Obavještenja stižu samo u Android aplikaciji.</p>'}
 <div class="ed">${sw('tr','Trening po planu')}<small>Na dan treninga, dok ga ne sačuvaš.</small>${r.tr.on?vr('tr',r.tr):''}</div>
 <div class="ed">${sw('kre','Kreatin, svaki dan')}${r.kre.on?vr('kre',r.kre):''}</div>
 <div class="ed">${sw('sej','Proteinski šejk poslije treninga')}${r.sej.on?`<label>Koliko minuta poslije treninga<input id="r-min" data-rf="sej-min" inputmode="numeric" value="${esc(r.sej.min)}"></label>`:''}</div>
 <div class="ed">${sw('zal','Kupi kreatin i protein')}<small>Kad ostane ${MALO} doza ili manje, svaki dan u ova vremena dok ne označiš da si kupio.</small>${r.zal.on?vr('zal',r.zal):''}</div>
 <div class="ed">${sw('inj','Lijek na svakih nekoliko dana')}${r.inj.on?`<label>Naziv u obavještenju<input id="r-name" data-rf="inj-name" value="${esc(r.inj.name)}"></label><div class="row"><label class="g">Svakih (dana)<input id="r-every" data-rf="inj-every" inputmode="numeric" value="${esc(r.inj.every)}"></label><label class="g">Počevši od<input type="date" id="r-start" data-rf="inj-start" value="${esc(r.inj.start)}"></label></div>${vr('inj',r.inj)}<small>Drugi podsjetnik istog dana stiže samo ako termin nije označen. Na početnoj stranici se ne prikazuje.</small>${injP()}`:''}</div>
 ${A5?'<button data-a="ntest">Pošalji probno obavještenje za 1 minut</button>':''}</section>
 ${A5?`<section class="w sec"><h2>Google Drive</h2>${A5.driveInfo()?`<p id="dst">${esc(dst)}</p><div class="row"><button class="g" data-a="dnow">Sinhronizuj sada</button><button class="lnk" data-a="doff">Isključi</button></div><small>Fajl na Driveu ostaje i kad isključiš sinhronizaciju.</small>`:`<p>Napredak se sam čuva u jednom fajlu na tvom Driveu, poslije svake izmjene. U biraču izaberi Google Drive.</p><div class="row"><button class="pri g" data-a="dnew">Napravi fajl na Driveu</button><button class="g" data-a="dold">Imam fajl, poveži ga</button></div>`}</section>`:''}`};

/* ---------- grafik ---------- */
const chart=(id,D,u)=>{const s=$(id);if(!s)return;const W=s.clientWidth,H=210,l=44,r=16,t=26,b=28;if(!W)return;if(!D.length){s.innerHTML='<text x="0" y="40">Još nema podataka.</text>';return}
 let lo=Math.min(...D.map(d=>d.y)),hi=Math.max(...D.map(d=>d.y));const pad=Math.max((hi-lo)*.15,1);lo=Math.max(0,Math.floor(lo-pad));hi=Math.ceil(hi+pad);const x=i=>D.length<2?(l+W-r)/2:l+i/(D.length-1)*(W-l-r),y=v=>t+(hi-v)/(hi-lo)*(H-t-b),c='var(--gold)',z=D.at(-1),sh=d=>{d=new Date(d);return d.getDate()+'.'+(d.getMonth()+1)+'.'};
 s.innerHTML=[lo,(lo+hi)/2,hi].map(v=>`<path d="M${l} ${y(v)}H${W-r}" stroke="var(--line)"/><text x="${l-8}" y="${y(v)+4}" text-anchor="end">${fn(v)}</text>`).join('')+`<polyline points="${D.map((d,i)=>x(i)+','+y(d.y)).join(' ')}" fill="none" style="stroke:${c}" stroke-width="2"/>`+D.map((d,i)=>`<circle cx="${x(i)}" cy="${y(d.y)}" r="4.5" style="fill:${c}" stroke="var(--bg)" stroke-width="2"/>`).join('')+`<text x="${x(D.length-1)}" y="${y(z.y)-10}" text-anchor="${D.length<2?'middle':'end'}" style="fill:var(--ink);font-weight:600">${fn(z.y)}${u}</text>`+(D.length>1?`<text x="${l}" y="${H-6}">${sh(D[0].x)}</text>`:'')+`<text x="${x(D.length-1)}" y="${H-6}" text-anchor="${D.length<2?'middle':'end'}">${sh(z.x)}</text>`;
 const w=s.parentNode;s.onpointermove=s.onpointerdown=e=>{const px=e.clientX-s.getBoundingClientRect().left,i=D.length<2?0:Math.max(0,Math.min(D.length-1,Math.round((px-l)/(W-l-r)*(D.length-1))));let q=w.querySelector('.tip');if(!q){q=document.createElement('div');q.className='tip';w.append(q)}q.textContent=dt(D[i].x)+' · '+fn(D[i].y)+u+(D[i].k?' · '+D[i].k:'');q.style.left=Math.max(0,Math.min(W-q.offsetWidth,x(i)-q.offsetWidth/2))+'px'};s.onpointerleave=()=>w.querySelector('.tip')?.remove()};
const charts=()=>{if(V!=='napredak')return;let u='';const D=logs().flatMap(l=>exOf(l).filter(e=>e.n===pick).map(e=>{if(met!=='kg')u=e.u==='s'?' s':'';else u=' kg';return{x:l.at,y:met==='kg'?load(e.kg):met==='best'?Math.max(...e.s):e.s.reduce((a,b)=>a+b,0),k:met==='kg'?e.s.join(' '):kgT(e.kg)}}));chart('#c1',D,u);for(const[i,k,n]of[['#c2','kg',' kg'],['#c3','st',' cm']])chart(i,Object.entries(all('body')).sort((a,b)=>a[0]<b[0]?-1:1).filter(b=>b[1][k]!=null).map(b=>({x:fromKey(b[0]),y:b[1][k]})),n)};
let rw=0;const ro=new ResizeObserver(()=>{const w=$('#app').clientWidth;if(w!==rw){rw=w;charts()}});ro.observe($('#app'));

/* ---------- crtanje ---------- */
const draw=()=>{const f=document.activeElement?.id,op=[...document.querySelectorAll('#app details')].map(d=>d.open),vk=V+!!act+!!ed;$('#app').innerHTML=V==='danas'?(act?trening():danas()):V==='napredak'?napredak():planV();if(draw.k===vk)document.querySelectorAll('#app details').forEach((d,i)=>d.open=!!op[i]);draw.k=vk;
 document.querySelectorAll('nav button').forEach(b=>{b.classList.toggle('on',b.dataset.v===V);b.dataset.v===V?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});if(f)document.getElementById(f)?.focus({preventScroll:true});dirty=false;stat();charts();tickR()};
const paint=()=>{const a=document.activeElement;if((V==='danas'&&act)||ed||(a&&$('#app').contains(a)&&/INPUT|SELECT|TEXTAREA/.test(a.tagName)&&a.type!=='checkbox')){dirty=true;stat();return}draw()};
document.addEventListener('focusout',()=>setTimeout(()=>dirty&&paint(),400));
const top=()=>scrollTo(0,0);
const setDay=(id,d)=>{const D=Object.fromEntries(plan().map(w=>[w.id,w.day])),o=Object.keys(D).find(k=>D[k]===d&&k!==id);if(o)D[o]=D[id];D[id]=d;put('cfg','days',D)};
const A={
 tab(v){V=v;if(v!=='napredak')sum=null;draw();top()},day(v){sel=+v;draw();top()},len(v){len=+v;draw()},home(v,b){home[b.dataset.w]=v?key():'';LS.set('home',home);draw()},
 start(v){act=build(plan().find(w=>w.id===v),len,doma(v));keep();awake();draw();top()},
 tick(v){const[b,e,s]=v.split('-').map(Number),x=act.blocks[b].ex[e];if(x.ok[s]){x.ok[s]=0;x.s[s]=null;keep();draw();return}if(x.u==='s'&&x.s[s]==null){hold(b,e,s);return}const p=num(x.s[s]??ph(x,s));if(p==null){toast('Upiši broj ponavljanja.');document.getElementById('v-'+v).focus();return}mark(b,e,s,p);draw()},
 opt(v){const f=shCb;shut();f?.(v)},shx(){shut()},sd(v){const[w,d]=v.split('-');setDay(w,+d);draw()},st(v){put('cfg','main',{start:v});draw()},
 pick(){sheet('Vježba',[...new Set(logs().flatMap(l=>exOf(l).map(e=>e.n)))].sort((a,b)=>a.localeCompare(b,'bs')).map(n=>[n,n]),pick,v=>{pick=v;draw()})},
 kg(v){const[b,x]=v.split('-'),o=act.blocks[b].ex[x];sheet('Težina: '+o.n,[...[...new Set([...KG.filter(k=>has(k,inv())),...inv().map(fn),...pairs(inv(),1).map(pk),o.kg||''])].sort((a,b)=>load(a)-load(b)).map(k=>[k,kgT(k)]),['?','Druga težina…']],o.kg||'',k=>{if(k==='?')o.cust=1;else{o.kg=k;delete o.cust;delete o.sub;delete o.why}keep();draw();if(k==='?')document.getElementById('c-'+v)?.focus()})},
 unit(v){const[b,x]=v.split('-'),o=ed.blocks[b].ex[x];o.u=o.u==='s'?'r':'s';for(const k of['tgt','top','up','fail'])delete o[k];draw()},
 bell(v){const b=cl(bells());b[v].on=!b[v].on;setB(b);draw()},ball(v){setB(bells().map(b=>({...b,on:!!v})));draw()},bed(){F.be=!F.be;draw()},
 badd(){const w=num(F['b-new']);if(!w||w>100){toast('Upiši težinu u kilogramima.');return}setB([...bells(),{w,on:true}]);delete F['b-new'];draw()},
 bdel(v){const o=bells();setB(o.filter((_,i)=>i!==+v));draw();toast('Girja je uklonjena sa spiska.',()=>setB(o))},
 ra(v){const L=rem()[v].t;let t='12:00';for(let h=7;h<23&&L.includes(t);h++)t=String(h).padStart(2,'0')+':00';setR(v,{t:[...L,t].sort()});draw()},rx1(v){const[k,i]=v.split('-');setR(k,{t:rem()[k].t.filter((_,j)=>j!==+i)});draw()},
 kup(v){if(v==='kre')return kupi('kre',PAK);sheet('Koliko proteina si kupio?',[...[1,2,2.5,5].map(x=>[String(x),fn(x)+' kg · '+kom(x*1000/MJERICA,'pro')]),['?','Druga količina…']],'',x=>{if(x!=='?')return kupi('pro',x*1000/MJERICA);A.tab('plan');const e=$('#z-kg');e.scrollIntoView({block:'center'});e.focus()})},
 mirg(){act.glasno=act.glasno?0:1;keep();draw()},mirgo(){A.tab('plan');$('#mir')?.scrollIntoView()},mirx(){LS.set('mirx',1);draw()},mirc(){A5.mirOcisti();draw()},mird(v){A5.mirDozvola(v)},zovi(v){A5.zovi(v)},
 ai(v){pitajAI(v)},info(v,b){infoS(v,b.dataset.c)},yt(v){A5?.video(v)},
 kupkg(){const x=num(F['z-kg']);if(!x||x<0||x>50){toast('Upiši koliko kilograma si kupio.');return}delete F['z-kg'];kupi('pro',x*1000/MJERICA)},
 npost(){A5.postavke()},ntest(){const z=new Date(Date.now()+6e4),hm=String(z.getHours()).padStart(2,'0')+':'+String(z.getMinutes()).padStart(2,'0');clearTimeout(rt);A5.raspored(JSON.stringify([...dogadjaji(),{at:key(z)+'T'+hm,k:'test',d:key(z),t:'Probno obavještenje',x:'Radi. Ovako će stizati podsjetnici.'}]));toast('Zatvori aplikaciju i sačekaj do '+hm+'.');testAt=+z},
 dnew(){A5.driveNovi()},dold(){A5.drivePostojeci()},dnow(){setD('Sinhronizujem…');dsync()},doff(){A5.driveOdvoji();setD('');draw();toast('Sinhronizacija je isključena.')},
 emom(v){emom(+v)},cd(v,b){rest(v*60,b.dataset.l,1);tickR()},
 radd(v){if(R){R.end+=v*1000;R.tot=Math.max(R.tot,(R.end-(R.pause||Date.now()))/1000);keep();tickR()}},rpause(){if(!R)return;if(R.pause){R.end+=Date.now()-R.pause;delete R.pause}else R.pause=Date.now();keep();tickR()},rend(){R=null;keep();tickR()},rmin(){if(!R)return;R.min=R.min?0:1;keep();tickR()},
 tstop(){adv()},tskip(){adv()},tend(){endT(false)},tpause(){if(T.pause){T.t0+=Date.now()-T.pause;T.pause=0}else T.pause=Date.now();keep();drawT()},
 fin(){const l=cl(act);if(!exOf(l).length){toast('Upiši bar jednu seriju pa završi.');return}const id=act.edit||'s'+Date.now(),now=Date.now();const doc={wid:l.wid,name:l.name,place:l.place||'',light:!!l.light,note:l.note||'',at:l.date&&l.date!==key(l.edit?l.at:now)?+fromKey(l.date):l.edit?l.at:now,dur:l.edit?l.dur||0:Math.min(180,Math.max(1,Math.round((now-l.at)/6e4))),blocks:l.blocks.map(b=>({...b,ex:b.ex.map(({cust,...e})=>e)}))};put('log',id,doc);if(!l.edit&&key(doc.at)===key(now)){const r=rem().sej,z=new Date(now+r.min*6e4),y=all('day')[key()]||{};if(r.on&&!y.sej)put('day',key(),{...y,sejAt:key(z)+'T'+String(z.getHours()).padStart(2,'0')+':'+String(z.getMinutes()).padStart(2,'0')});A5?.skloni('tr')}learn(exOf(doc).filter(e=>!e.sub).map(e=>e.kg));act=null;R=null;keep();try{wl?.release()}catch{}sum=id;V='napredak';draw();top()},
 drop(){const a=act;act=null;R=null;keep();draw();top();toast(a.edit?'Ispravka je odbačena.':'Trening je odbačen.',()=>{act=a;V='danas';keep()})},
 edl(v){if(act){toast('Prvo završi započeti trening.');return}const l=cl(all('log')[v]);act={...l,edit:v,warm:[]};V='danas';keep();draw();top()},
 dell(v){const d=all('log')[v];put('log',v,null);draw();toast('Trening je obrisan.',()=>put('log',v,d))},
 body(){const o={...all('body')[key()]},k=num(F['b-kg']),s=num(F['b-st']);if(k==null&&s==null){toast('Upiši vagu ili struk.');return}if(k!=null)o.kg=k;if(s!=null)o.st=s;put('body',key(),o);delete F['b-kg'];delete F['b-st'];draw();toast('Mjerenje je upisano.')},
 delb(v){const d=all('body')[v];put('body',v,null);draw();toast('Mjerenje je obrisano.',()=>put('body',v,d))},
 tests(){if(!ready){toast('Sačekaj da se podaci učitaju.');return}const old=[];TESTS.forEach(([i])=>{const v=num(F['t-'+i]);if(v==null)return;const o=all('tests')[i];old.push([i,o||null]);put('tests',i,{r:[...(o?.r||[]),{at:Date.now(),v}]});delete F['t-'+i]});draw();old.length?toast('Upisano testova: '+old.length,()=>old.forEach(([i,o])=>put('tests',i,o))):toast('Upiši bar jedan rezultat.')},
 met(v){met=v;draw()},
 ed(v){if(!ready){toast('Plan se još učitava s naloga. Dane možeš mijenjati odmah, a vježbe čim se veza uspostavi.');return}ed=cl(plan().find(w=>w.id===v));draw();top()},edx(){ed=null;draw();top()},
 eds(){ed.blocks.forEach(b=>{for(const k of['rounds','rest'])if(b[k]!=null)b[k]=Math.round(num(b[k])??0);if(b.m!=='seq')b.rounds=Math.min(60,Math.max(1,b.rounds||1));b.ex.forEach(e=>{e.n=e.n.trim()||'Vježba';for(const k of['lo','hi']){const v=num(e[k]);if(v==null)delete e[k];else e[k]=v}if(e.lo!=null&&e.hi==null)e.hi=e.lo;if(b.m==='seq')e.sets=Math.min(20,Math.max(1,Math.round(num(e.sets)||1)))})});put('plan',ed.id,ed);learn(ed.blocks.flatMap(b=>b.ex.map(e=>e.kg)));ed=null;draw();top();toast('Plan je sačuvan.')},
 edr(){const i=ed.id,o=all('plan')[i],w=PLAN.find(w=>w.id===i);put('plan',i,{...w,day:o.day});ed=null;draw();toast('Vraćen je trening iz PDF-a.',()=>put('plan',i,o))},
 mv(v){const[b,e]=v.split('-').map(Number),x=ed.blocks[b].ex;[x[e-1],x[e]]=[x[e],x[e-1]];draw()},rx(v){const[b,e]=v.split('-').map(Number),o=cl(ed);ed.blocks[b].ex.splice(e,1);draw();toast('Vježba je uklonjena.',()=>ed=o)},ax(v){ed.blocks[v].ex.push({n:'Nova vježba',lo:8,hi:12,kg:'',sets:2,cue:''});draw()}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b.dataset.v,b)});
document.addEventListener('input',e=>{const t=e.target,d=t.dataset,v=t.value;
 if('f'in d)F[t.id]=v;else if(d.set){const[b,x,s]=d.set.split('-');act.blocks[b].ex[x].s[s]=num(v);keep()}
 else if(d.em){const[b,x,k]=d.em.split('-');act.blocks[b].ex[x][k]=num(v);keep()}else if(d.cust){const[b,x]=d.cust.split('-');const o=act.blocks[b].ex[x];o.kg=v.trim();delete o.sub;delete o.why;keep()}
 else if(d.act){act[d.act]=v;keep()}else if(d.ed){const p=d.ed.split('.');if(p[0]==='b')ed.blocks[p[1]][p[2]]=v;else if(p[0]==='x'){const x=ed.blocks[p[1]].ex[p[2]];x[p[3]]=v;if(/lo|hi|u/.test(p[3])){delete x.tgt;delete x.top;delete x.up;delete x.fail}if(p[3]==='kg'){delete x.kgt}}else ed[p[0]]=v}});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;
 if(d.warm){act.warm[d.warm][1]=+t.checked;keep()}else if(d.hab){const k=d.d||key();put('day',k,{...all('day')[k],[d.hab]:t.checked});if(t.checked)A5?.skloni(d.hab);if(d.hab==='kre'||d.hab==='sej')draw()}
 else if(d.mr){A5.mirPostavi(d.mr,t.checked);if(d.mr==='poz'&&!t.checked)A5.mirPostavi('sms',false);draw();const m=mirI();if(t.checked&&!({poz:m.uloga&&m.kont,sms:m.slanje,obav:m.tisina})[d.mr])A5.mirDozvola(d.mr)}
 else if('mt'in d){A5.mirTekst(t.value);t.value=mirI().txt}
 else if(d.zl){const v=num(t.value);if(v!=null&&v>=0&&v<=2000)setZ(d.zl,Math.floor(v));draw()}
 else if(d.ro){const k=d.ro;setR(k,{on:+t.checked,...(k==='inj'&&t.checked&&!rem().inj.start?{start:key()}:{})});draw()}
 else if(d.rt){const[k,i]=d.rt.split('-'),L=rem()[k].t.slice();if(t.value){L[i]=t.value;setR(k,{t:[...new Set(L)].sort()})}draw()}
 else if(d.rf){const[k,f]=d.rf.split('-');let v=t.value.trim();if(f==='min')v=Math.min(180,Math.round(num(v)??10));if(f==='every')v=Math.min(365,Math.max(1,Math.round(num(v)||5)));if(v!=='')setR(k,{[f]:v});draw()}
 else if(t.id==='start')put('cfg','main',{start:t.value})});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&shCb)shut()});$('#sheet').onclick=e=>{if(e.target===e.currentTarget)shut()};
// dugme Nazad u Android aplikaciji: true = obrađeno ovdje
self.nazad=()=>{if(shCb||!$('#sheet').hidden)shut();else if(T)return true;else if(R&&!R.min)A.rmin();else if(ed){ed=null;draw()}else if(V!=='danas')A.tab('danas');else return false;return true};
// Pozdrav pri otvaranju (2,4 s): iscrta se girja, riječi izrone, pa se sve podigne kao zavjesa. Nikad usred treninga ili tajmera.
const pozdrav=()=>{if(act||T||R||ed||shCb)return;$('#pozdrav')?.remove();const e=document.createElement('div'),O='M36 50C30 34 31 10 60 10S90 34 84 50',B='M36 50C10 66 8 98 32 114H88C112 98 110 66 84 50Q60 40 36 50Z',S='M60 64V84L73 92';e.id='pozdrav';e.setAttribute('aria-hidden','true');
 e.innerHTML=`<div class="sr"><div class="zn"><svg viewBox="0 0 120 120"><defs><linearGradient id="zp" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffe89c"/><stop offset="1" stop-color="#c98f22"/></linearGradient></defs><g class="lin">${[O,B,S].map(d=>`<path pathLength="1" d="${d}"/>`).join('')}</g><g class="pun"><path d="${O}" fill="none" stroke="url(#zp)" stroke-width="12"/><path d="${B}" fill="url(#zp)"/><path d="${S}" fill="none" stroke="#141005" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></g></svg></div><b>${['Кнежевич','тренировка'].map((w,i)=>`<span><i style="animation-delay:${450+i*110}ms">${w}</i></span>`).join(' ')}</b><hr></div><p>est. 2026 by <em>Knežević</em></p>`;
 e.onanimationend=x=>{if(x.target===e)e.remove()};e.onclick=()=>e.remove();document.body.append(e)};
let skrit=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)skrit=Date.now();else if(skrit&&Date.now()-skrit>6e5)pozdrav()});
const boot=s=>{uzmi();if(s?.V){({V,sel,act,ed,T,R,F,len,home}=s)}draw();drawT();awake();pitajKup();if(!s?.V)pozdrav();if(A5){offline=true;ready=true;if(self.MOJE?.inj&&!all('cfg').rem?.inj)put('cfg','rem',{...all('cfg').rem,inj:rem().inj},ops.find(p=>p.id==='rem')?.t||0);/* t=0: početna vrijednost nikad ne prepisuje podešeno na drugom telefonu */draw();zakazi();mirno();dsync()}else connect();setTimeout(()=>{if(!ready)stat()},1e4)};
const hot=self.claude?.hot;hot?.snapshot?.(()=>cl({V,sel,act,ed,T,R,F,len,home}));
let up=0;const once=s=>{if(!up){up=1;boot(s)}};if(hot?.ready){hot.ready(once);setTimeout(once,1500)}else once(hot?.data);
}
