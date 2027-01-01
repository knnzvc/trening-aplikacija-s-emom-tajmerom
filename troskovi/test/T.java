package app.troskovi.licni;
import java.time.*; import org.json.*;
public class T { static void eq(Object a,Object b){ if(!a.equals(b)) throw new AssertionError("\n"+a+"\n!=\n"+b); }
 public static void main(String[] x) throws Exception {
  JSONObject s=new JSONObject("{valuta:'KM',jutro:{on:true,u:'08:00'},od:{'2026-10':150000,'2026-12':200000},samo:{},tipovi:[{id:'a',ime:'Hrana'},{id:'b',ime:'Gorivo'}],troskovi:[{d:'2026-12-31',t:'a',i:1005},{d:'2026-12-31',t:'b',i:123456},{d:'2026-12-31',t:'a',i:2000},{d:'2026-12-02',t:'a',i:5000},{d:'2027-01-01',t:'a',i:700}]}");
  String[] p=Racun.poruka(s,LocalDate.parse("2027-01-01"));
  eq(p[0],"Juče potrošeno 1.264,61 KM"); eq(p[1],"Gorivo 1.234,56 KM, Hrana 30,05 KM\nUkupno u decembru: 1.314,61 KM\nDodirni i uskladi novac za ovaj mjesec.");
  p=Racun.poruka(s,LocalDate.parse("2026-12-10")); eq(p[0],"Juče nema upisanih troškova"); eq(p[1],"Ako nešto nedostaje, dodirni i dopiši.\nUkupno u decembru: 1.314,61 KM");
  LocalTime u=LocalTime.of(8,0); 
  eq(Racun.treba(u,LocalDateTime.parse("2026-12-28T07:59"),""),false); eq(Racun.treba(u,LocalDateTime.parse("2026-12-28T08:00"),"2026-12-27"),true);
  eq(Racun.treba(u,LocalDateTime.parse("2026-12-28T08:05"),"2026-12-28"),false); eq(Racun.treba(u,LocalDateTime.parse("2026-12-28T12:00"),""),false);
  eq(Racun.sljedeci(u,LocalDateTime.parse("2026-12-31T08:00")).toString(),"2027-01-01T08:00");
  JSONObject r=new JSONObject("{rodj:[{ime:'Moj',d:'02-28',o:'ja'},{ime:'Žena',d:'02-28',o:'zena'},{ime:'Brat',d:'02-29',o:'brat'},{ime:'Otac',d:''}]}");
  eq(Racun.slavi(r,LocalDate.parse("2027-02-28")),"Žena, Brat"); eq(Racun.slavi(r,LocalDate.parse("2028-02-28")),"Žena"); eq(Racun.slavi(r,LocalDate.parse("2028-02-29")),"Brat"); eq(Racun.slavi(s,LocalDate.parse("2027-01-01")),"");
  int[] d=Racun.sati(new JSONObject("{}")), n={20,2}, sve={0,23};
  eq(d[0]+"-"+d[1],"8-22"); eq(Racun.sati(new JSONObject("{sat:{on:false,od:8,do:22}}"))==null,true);
  eq(Racun.sljedeciSat(d,LocalDateTime.parse("2026-12-28T08:00:03")).toString(),"2026-12-28T09:00"); eq(Racun.sljedeciSat(d,LocalDateTime.parse("2026-12-31T22:00")).toString(),"2027-01-01T08:00");
  eq(Racun.sljedeciSat(n,LocalDateTime.parse("2026-12-28T23:30")).toString(),"2026-12-29T00:00"); eq(Racun.sljedeciSat(n,LocalDateTime.parse("2026-12-28T02:01")).toString(),"2026-12-28T20:00"); eq(Racun.sljedeciSat(sve,LocalDateTime.parse("2026-12-28T03:59:59")).toString(),"2026-12-28T04:00");
  eq(Racun.satZa(d,LocalDateTime.parse("2026-12-28T09:00"),"2026-12-28T08"),"2026-12-28T09"); eq(Racun.satZa(d,LocalDateTime.parse("2026-12-28T09:01"),"2026-12-28T09")==null,true); eq(Racun.satZa(d,LocalDateTime.parse("2026-12-28T09:10"),"")==null,true); eq(Racun.satZa(d,LocalDateTime.parse("2026-12-28T23:00"),"")==null,true); eq(Racun.satZa(null,LocalDateTime.parse("2026-12-28T09:00"),"")==null,true);
  JSONObject f=new JSONObject("{valuta:'KM',od:{'2026-12':100000},samo:{},plan:'',fix:[{t:'a',i:50000,dan:31,od:'2026-12',do:'2026-12'},{t:'a',i:20000,dan:5,od:'2027-02',do:''}],tipovi:[{id:'a',ime:'Stan'}],troskovi:[]}");
  p=Racun.poruka(new JSONObject(f.toString()),LocalDate.parse("2027-03-01")); eq(p[0],"Juče potrošeno 500,00 KM"); eq(p[1],"Stan 500,00 KM\nUkupno u februaru: 700,00 KM\nDodirni i uskladi novac za ovaj mjesec.");
  eq(Racun.plan(f,LocalDate.parse("2027-01-27")),"\nDodirni i uskladi novac za sljedeći mjesec."); eq(Racun.plan(f,LocalDate.parse("2027-01-26")),""); eq(Racun.plan(f,LocalDate.parse("2027-01-06")),""); eq(Racun.plan(f.put("plan","2027-02"),LocalDate.parse("2027-01-30")),"");
  System.out.println("java ok"); } }
