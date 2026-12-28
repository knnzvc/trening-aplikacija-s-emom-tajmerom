package app.troskovi.licni;
import java.time.*; import org.json.*;
public class T { static void eq(Object a,Object b){ if(!a.equals(b)) throw new AssertionError("\n"+a+"\n!=\n"+b); }
 public static void main(String[] x) throws Exception {
  JSONObject s=new JSONObject("{valuta:'KM',jutro:{on:true,u:'08:00'},od:{'2026-10':150000,'2026-12':200000},samo:{},tipovi:[{id:'a',ime:'Hrana'},{id:'b',ime:'Gorivo'}],troskovi:[{d:'2026-12-31',t:'a',i:1005},{d:'2026-12-31',t:'b',i:123456},{d:'2026-12-31',t:'a',i:2000},{d:'2026-12-02',t:'a',i:5000},{d:'2027-01-01',t:'a',i:700}]}");
  String[] p=Racun.poruka(s,LocalDate.parse("2027-01-01"));
  eq(p[0],"Juče potrošeno 1.264,61 KM"); eq(p[1],"Gorivo 1.234,56 KM, Hrana 30,05 KM\nOstalo u decembru: 685,39 KM");
  p=Racun.poruka(s,LocalDate.parse("2026-12-10")); eq(p[0],"Juče nema upisanih troškova"); System.out.println(p[1]);
  s.getJSONObject("samo").put("2026-12",100000); eq(Racun.poruka(s,LocalDate.parse("2027-01-01"))[1].split("\n")[1],"Prekoračeno u decembru: 314,61 KM");
  eq(Racun.novac(s,"2026-11"),150000L); eq(Racun.novac(s,"2026-09"),-1L); eq(Racun.novac(s,"2027-03"),200000L);
  LocalTime u=LocalTime.of(8,0); 
  eq(Racun.treba(u,LocalDateTime.parse("2026-12-28T07:59"),""),false); eq(Racun.treba(u,LocalDateTime.parse("2026-12-28T08:00"),"2026-12-27"),true);
  eq(Racun.treba(u,LocalDateTime.parse("2026-12-28T08:05"),"2026-12-28"),false); eq(Racun.treba(u,LocalDateTime.parse("2026-12-28T12:00"),""),false);
  eq(Racun.sljedeci(u,LocalDateTime.parse("2026-12-31T08:00")).toString(),"2027-01-01T08:00");
  System.out.println("java ok"); } }
