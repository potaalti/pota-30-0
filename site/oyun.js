/* Pota Altı 30-0 — takım+sezon çevir, beşini kur, sezonu oyna; tek başına, AI'ya karşı ya da aynı cihazda iki kişi. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  // Sürüm: oyun.js'nin ?v= değeri. Çevrim içi odada iki telefon aynı sürümde değilse sonuçlar (seri, sezonlar) farklı
  // hesaplanır: odaya yazılır, farklıysa uyarılır (2026-11-19).
  const SURUM = ((document.currentScript && document.currentScript.src.match(/[?&]v=([^&]+)/)) || [])[1] || "yerel";

  // ---- sabitler ----
  const MEVKI_AD = { 1: "Oyun kurucu", 2: "Şutör", 3: "Kısa forvet", 4: "Uzun forvet", 5: "Pivot" };
  // BSL dizilişleri (2026-11-27, kullanıcı: "hangi beşler kullanılabilir tanımlanmalı"; önce 2 Arka 3 Ön / 3 Arka 2 Ön ve
  // oyunun kendi seçtiği, sahada yerinden kıpırdamayan esnek gard yeri vardı). Her yerin numarası sabit; yerler sahada
  // KONUM sırasıyla: alt orta, sağ kanat, sol kanat, sağ üst, sol üst (üç gardlıda üçüncü gard sol kanatta).
  // 2026-12-25 (kullanıcı: "pozisyonlar kısmı çok çirkin, pozisyona basılı tutup değiştirebilelim ama çok absürt varyasyonlar yasak
  // olsun"): düğme sırası kalktı, sahadaki yere basılı tutup mevkisi seçilir. Anahtar yerlerin sırasıyla mevkileri; aynı beşlinin yerleri
  // farklı sırada da olabilir ("1-1-2-4-5" da "1-2-1-4-5" de geçer). İzinli beşliler bu dokuzu: en az bir 1, aynı mevkiden en çok iki,
  // en çok iki uzun, iki pivot yok. 1-1-3-4-5 ve 1-3-3-4-5 yeni (ölçüm: sıradan oyuncuda +0,1, gücü bilende +0,02 galibiyet).
  const DIZILISLER = {};
  ["1-2-3-4-5", "1-2-1-4-5", "1-2-2-4-5", "1-1-3-4-5", "1-3-3-4-5", "1-2-1-3-5", "1-2-2-3-5", "1-2-3-3-5", "1-2-3-4-4"].forEach((d) => {
    DIZILISLER[d] = { ad: d.split("-").sort().join("-"), yerler: d.split("-").map((x) => [+x]) };
  });
  const BESLILER = Object.keys(DIZILISLER).map((d) => DIZILISLER[d].ad); // izinli beşliler, küçükten büyüğe
  // TBL'de mevki verisi zayıf (Wikidata kapsamı %31): orada yalnız Arka (1-2-3) / Ön (4-5) kullanılır
  // (2026-11-20, kullanıcı: önce Arka 1-2 / Ön 3-5 idi, kısa forvetler yanlışlıkla öndeydi)
  const DIZILISLER_AO = {
    "2-3": { ad: "2 Kısa 3 Uzun", dugme: "2 Kısa · 3 Uzun", yerler: [["A"], ["A"], ["O"], ["O"], ["O"]] },
    "3-2": { ad: "3 Kısa 2 Uzun", dugme: "3 Kısa · 2 Uzun", yerler: [["A"], ["A"], ["A"], ["O"], ["O"]] },
  };
  const AO_DISI = 0.7; // Arka/Ön sisteminde mevki dışı (2026-11-20 kullanıcı: 0,88 → 0,7)
  const dzLig = (lig) => (lig === "tbl" ? DIZILISLER_AO : DIZILISLER);
  const DZ = () => (S && S.sistem === "ao" ? DIZILISLER_AO : DIZILISLER);
  const dzVarsayilan = (lig) => Object.keys(dzLig(lig))[0];
  // dizilişin kendisi ({ ad, yerler }); geçersizse null
  function dzBul(lig, d) {
    const l = dzLig(lig); if (l[d]) return l[d];
    if (lig === "tbl" || !/^[1-5](-[1-5]){4}$/.test(d || "")) return null;
    const ad = d.split("-").sort().join("-");
    return BESLILER.indexOf(ad) >= 0 ? (l[d] = { ad: ad, yerler: d.split("-").map((x) => [+x]), ek: true }) : null; // ek: aynı beşlinin başka sırası
  }
  const dzSimdi = (d) => dzBul(S && S.sistem === "ao" ? "tbl" : "bsl", d);
  const dzAnahtarlar = () => Object.keys(DZ()).filter((d) => !DZ()[d].ek);
  const dzGecerli = (lig, d) => (dzBul(lig, d) ? d : dzVarsayilan(lig));
  const dzKayitli = (ad) => (ayar.lig === "tbl" ? oku(ad + "_" + ayar.lig, null) : null); // BSL'de her oyun 1-2-3-4-5 ile başlar
  function yerlerOf(taraf, diz) { const d = dzSimdi(diz || taraf.dizilis) || DZ()[dzAnahtarlar()[0]]; return d.yerler.slice(); }
  // sahadaki i. yere yazılabilecek mevkiler (şimdiki dahil), yalnız izinli beşliler
  function yerMevkileri(taraf, i) {
    const y = yerlerOf(taraf).map((x) => x[0]);
    return [1, 2, 3, 4, 5].map((m) => { const z = y.slice(); z[i] = m; return { m: m, d: z.join("-"), simdi: m === y[i] }; }).filter((x) => dzBul("bsl", x.d));
  }
  const KONUM = [[50, 80], [83, 58], [17, 58], [68, 33], [32, 33]]; // sahada yerlerin konumu (% x, % y), dizilişteki sırayla
  const UYUM_CARPAN = [1, 0.92, 0.7]; // mevki uzaklığı 0 / 1 / 2+ (2026-11-20 kullanıcı: mevki dışı 0,8 → 0,7)
  // ---- Denge (2026-11-30, kullanıcıyla üç aşamada: 1- eşikler, 2- güç, 3- eğri) ----
  // Tek terazi: kurulan beşe de gerçek takımlara da aynı kurallar işler. Güçten galibiyete giden eğri oyun açılınca gerçek
  // takımların güçlerinden ve gerçek kayıtlarından uydurulur (gercekEgri). Gerçek takımda kendi tanımı gereği tutan iki kimya
  // kuralı sayılmaz: Eski takım arkadaşları (beşi zaten aynı kadroda) ve Kazanan kültürü (ilk 2-3'te bitirdiği için).
  // Kurallar lig başına en çok üç basamaklı (KURAL: [eşikler, puanlar]):
  //   1. basamak analizle: gerçek etki varsa etkinin başladığı yer, yoksa gerçek ligin üst / alt çeyreği; oyunda görülme
  //      sıklığı sınır (en az ~%7,5; gerçekte etkisi olmayan artılar ~%40, kullanıcı: "insanlar çok eşik kazansın, keyif alsın").
  //   2. ve 3. basamak: 1. basamağı geçen beşlerin en iyi yarısı ve en iyi beşte biri (%2'den az görülecekse yok).
  //   Puan sınıfı, gerçek ilk beşlerde basamağın etkisinden: güçlü 2 · 3 · 4, orta 1,5 · 2 · 3, zayıf ya da yok 1 · 1,5 · 2.
  // Lig başına iki ayar (2026-11-30 hedefi: 30-0 / 32-0 %0,25-0,35; şampiyonluk için hedef yok, 2026-12-10 kullanıcı):
  //   2026-12-10 (kullanıcı): dik iki ligde 1,0 (önce BSL 1,04, TBL 1,08). Gerçek ilk beşlerde eğri üst dilimlerde gerçeği zaten
  //   3-7 puan aşıyordu; elle eklenen diklik kalktı (tek terazi). Seri etkisinin getirdiği kolaylaşmayı da kabaca dengeler.
  //   dik: eğrinin ölçeği bu kata bölünür. po: [eğim, orta]: play-off'ta kurulan beşe normal sezon kaydına göre güç,
  //   eğim × (galibiyet oranı − orta). 2026-11-30 kullanıcı: "takım ne kadar başarılı giriyorsa o kadar çok destek olsun";
  //   eğim 40: BSL'de her galibiyet +1,33, TBL'de +1,25. Orta, toplam şampiyonluğu ~%20'de tutar (scratchpad po_ince.py):
  //   BSL 27-29 galibiyetle girenin şampiyonluğu %66 → %79, 18-20'yle %6 → %3; TBL 28-31 %58 → %71.
  //   Üçüncü değer varsa ortanın altındaki eğim (2026-12-03 kullanıcı, "TBL bir tık zor oldu deniyor"): TBL'de eksi yarıya
  //   indi; 19-21 galibiyetle girenin şampiyonluğu %7 (destek yokken) → %5, 22-24'le %17 → %16; toplam ~%22 (po_tbl2.py).
  //   Ölçüm (gerçekçi oyuncu): BSL 20,7 galibiyet / şampiyonluk %19,9 / 30-0 %0,30; TBL 23,3 / %20,2 / 32-0 %0,30.
  // 2026-12-04 (kullanıcı onayı): BSL İkinci şans 8,5 · 9,5 · 11 → 9,5 · 10,5 · 12. Eski eşik 2008-10'da hücum ribaundu 0 görünen
  //   veriyle konmuştu; veri düzelince beşlerin %55'inde tutuyordu, aynı yöntemle şimdi %36 · 21 · 7. Veri düzeltmeleriyle birlikte
  //   DengeTesti (40 bin sezon, Tüm kulüpler): BSL şampiyonluk %21,5 → %21,9 (yalnız veri düzeltmesiyle %22,5), 30-0 %0,34 → %0,37; TBL değişmedi.
  // 2026-12-10 (kullanıcı, sayaca göre taban altı kurallar): Faul 14 · 14,5 → 13,5 · 14 (iki lig); BSL İkinci şans 9,5 · 10,5 · 12 →
  //   8,5 · 9,5 · 11; Top paylaşımı zayıf BSL <10 · 9 · 8 → <11 · 10 · 9, TBL <11,5 · 10 · 9 → <13 · 11,5 · 10,5; Rotasyon ilk basamak
  //   BSL 20,5, TBL 21 dk. Tahmin (sayaçla düzeltilmiş model): Faul BSL ~%7,5 / TBL ~%6, İkinci şans BSL ~%18, Top paylaşımı ~%8,
  //   Rotasyon BSL ~%6 / TBL ~%4.
  // 2026-12-10 (kullanıcı, bedava artılar): Asist baremi BSL ≥14,25 · 16,25 · 17,75 (önce 13,5), TBL ≥16,75 · 18,75 · 21,25 (önce 15);
  //   Çizgi sağlam BSL ≥%75 · 77,5 · 80 (önce 74,5); TBL Top çalma 5,5 · 6,1 · 6,6 (önce 5,4); Pota koruyucu BSL 1,1 · 1,5 · 2,0 (gevşedi),
  //   TBL 1,4 · 1,7 · 2,1; TBL Eski takım arkadaşları puanı orta → zayıf (+1 · 1,5 · 2). Tahmin: Asist ~%47 / ~%48, Çizgi BSL ~%49,
  //   Top çalma TBL ~%48, Pota ~%40 / ~%42. Sıcak eller BSL 60,25 (önce 60,5, ~%43), TBL 59,75 (önce 59).
  // 2026-12-10 (kullanıcı, basamaklar): hedef 1. basamağı tutanların ~yarısı 2.'ye, ~beşte biri 3.'ye çıksın; 1. basamaklar aynı.
  //   BSL: Soğuk eller 56,25 · 55,25; Lig emektarı 9 · 11 sezon; Asist 16,5 · 18,5; Çizgi sağlam 78 · 80,75; Sıcak eller 62 · 63,5;
  //   İkinci şans 9,75 · 11; Ribaund alan yok 21,5; Top çalma 6,0 · 6,6; Top kaybı 12 · 12,5; Top yetmiyor 76 · 80.
  //   TBL: Sıcak eller 61 · 62,5; Çizgide titrek 66 · 63,5; Şutör yok 1,7 · 1,4; İkinci şans 9 · 9,75; Asist 19,5 · 22; Top çalma 6,2 · 6,8.
  //   Dokunulmayan: Dış şut bol, Kulüp ruhu, Eski takım (tanımdan/oyuncu sayısından basamak), TBL Lig emektarı, BSL Pota boş (ara değer yok).
  // 2026-12-10 (kullanıcı, sık eksiler; sayaç 5 Ara sonrası): BSL Ribaund alan yok 22 · 20,5 (%23 → ~%15), Pota boş 0,5 · 0,4 (%21 → ~%11);
  //   TBL Ribaund alan yok 24 · 23 (%17 → ~%14), Top yetmiyor 76 · 78,5 · 81,5 (%29 → ~%24), Top kaybı 11,75 · 12,25 (%26 → ~%20),
  //   Soğuk eller 57 · 55,75 · 54,75 (%8 → ~%14; gerçekte çok etkili, etkili eksi bandının altındaydı).
  //   Boyalı alan kalabalık: en az 2 uzun, her biri <0,5 (BSL) / <0,3 (TBL) üçlük; basamak uzun sayısından (2 / 3 / 4+). Tahmin BSL ~%8, TBL ~%18.
  // 2026-12-25 (kullanıcı: "insanlar beşine bakınca blok, top çalma, ribaund, üçlük, onlara bakıp seçim yapsınlar"; kimyayla uğraşılmasın):
  //   beş dal: beşin toplam ribaundu, asisti, top çalması, bloğu, üçlüğü; üç basamak (P_DAL). Yumuşak tutuldu, iki ligde aynı puanlar: kullanıcı
  //   büyük puanları önce fazla (30-0 %2-3), sonra "çok keskin" buldu; "illa 2 olmak zorunda değil, 1,5'a yakın olsa olur".
  //   Farkı 30-0'ı şişirmeden açanlar Dış şut bol (DIS_PUAN) ile Boyalı alan kalabalık (P_BOYALI; TBL eşiği 0,3 → 0,5): düz oyuncu ikisini de gözden kaçırıyor.
  //   Denenip bırakılan: üst basamağa 8-14 puan, dal toplamına üst sınır ya da azalan puan (farkı da siliyor), eksikleri büyütmek (oyun kolaylaşıyor).
  //   Şansa / çarka bağlı kimya küçüldü (P_SANS: Kazanan kültürü, Kulüp ruhu, Eski takım arkadaşları, Lig emektarı); İkinci şansın eşiği yükseldi.
  //   Oyuncu gücünde bu istatistiklere ek değer verilmedi: gerçek takımlarda VP'nin verdiğinden değerli olduklarına kanıt yok.
  //   Denenip geri alınan: kimya puanlarını büyütmek, Rol oyuncusu, Köşe şutörü (kullanıcı beğenmedi). Ölçü: DengeTesti "bakan" / "saha" − "vp".
  // 2026-12-25 (kullanıcı: "dengeli beş kuran, yani beşine bakan, normal kişiden en az 1 galibiyet fazla alsın; galibiyetler çok sıkışan yerlerde
  //   olmasın"; bu iş için galibiyet ve 30-0 / 32-0 hedefine bakılmadı). Ölçüm: bakan − vp BSL 1,27 → ~2,0, TBL 0,72 → ~1,25.
  //   Dengeli beş (yeni): beş daldan (DALLAR) kaçının toplamı yeterli; 3 dal +2, 4 dal +4, 5 dal +5. Gerçek takımlarda dal sayısının güçten
  //   bağımsız etkisi yok; kural oyun tasarımı. Ribaund ve Blok baremi zorlaştı (yüksek VP'li uzunu alan bedavaya tutturuyordu),
  //   Top çalma, Asist, Üçlük kolaylaştı; Çizgi sağlam zayıf → orta; Boyalı alan kalabalık −3 → −2,5'tan başlar (kullanıcı).
  //   dik 1,2: galibiyetler yayılsın (en kalabalık 5 galibiyetlik aralık BSL %42 → %37, TBL %41 → %35). Eğri "sabit" gücün (kurulan ortalama
  //   beş) etrafında dikleşir: ortalama beşin ihtimali aynı kalır, güçlü beş fazla, zayıf beş az kazanır. Elle konan bir zorluk ayarı.
  //   po ortası BSL 0,59 → 0,68, TBL 0,79 → 0,88: yeni kurallar ve yayılım şampiyonluğu artırıyordu, orta eski yüzdeleri tutar (kullanıcı:
  //   "şampiyonluk yüzdeleri çok değişmesin"). TBL'yi 0,69 ile kolaylaştırmak denendi, geri alındı: 11-18 Aralık'taki 540 gerçek TBL lig
  //   sezonunun %25'i, 101 BSL sezonunun %27'si şampiyon; iki lig zaten eşitti (vp test oyuncusu TBL'de gerçek oyuncudan zayıf).
  const P_GUCLU = [2, 3, 4], P_ORTA = [1.5, 2, 3], P_ZAYIF = [1, 1.5, 2], P_SANS = [0.5, 1, 1.5], P_DAL = [1, 3, 5], P_BOYALI = [2.5, 4, 5], P_DENGE = [2, 4, 5];
  const KURAL = {
    bsl: {
      // 2026-12-25 (kullanıcı, 276 sezonluk sayaç incelemesi): Soğuk eller TBL'deki gibi orta sınıf (2/3/4 → 1,5/2/3); kötü şut zaten oyuncu gücünde, çifte ceza azalsın
      ts: [[60.25, 62, 63.5], P_GUCLU], tsAlt: [[57.5, 56.25, 55.25], P_ORTA], ft: [[75, 78, 80.75], P_ORTA], ftAlt: [[68, 66, 63.5], P_ZAYIF],
      dis: 1.0, sutor: [[1.7, 1.5, 1.3], P_ZAYIF], boyali: 0.5,
      hr: [[10.5, 12, 13.5], P_ZAYIF], potaBos: [[0.5, 0.4], P_ZAYIF], rb: [[22, 20.5], P_ZAYIF],
      as: [[13.5, 16, 18.5], P_DAL], st: [[5.5, 6.3, 7.1], P_DAL], rbArti: [[33.5, 37, 40.5], P_DAL], bl: [[3, 3.9, 4.7], P_DAL], uc: [[6, 7.4, 8.8], P_DAL],
      denge: [[30, 2.3, 5.5, 13.2, 5.8], P_DENGE], // DALLAR sırasıyla yeterli toplam: ribaund, blok, top çalma, asist, üçlük
      asAlt: [[11, 10, 9], P_ZAYIF], tk: [[11.5, 12, 12.5], P_ORTA], // tk 2026-12-25 (kullanıcı): 1/1,5/2 → 1,5/2/3, gerçek etkisi ~−5 güç
      tekKisi: [[29.5, 31.5, 33.5], P_ORTA], fl: [[13.5, 14], P_ZAYIF], dk: [[20.5, 17.5, 14.5], P_ZAYIF],
      omurga: 2, balkan: 1, yildiz: 2, kazanan: P_SANS, emektar: [[7, 9, 11], P_SANS], kulup: P_SANS, eski: P_SANS,
      ikiCift: 1, // 2026-12-25 (kullanıcı): Kulüp ruhu ve Eski takım arkadaşlarında iki ayrı çift 2. basamak sayılır (3 kişi çok nadirdi)
      dik: 1.2, sabit: 75, po: [40, 0.68] },
    tbl: {
      ts: [[59.75, 61, 62.5], P_GUCLU], tsAlt: [[57, 55.75, 54.75], P_ORTA], ft: [[76.5, 79, 81.5], P_ORTA], ftAlt: [[67, 64.75, 62.25], P_ZAYIF],
      dis: 1.1, sutor: [[1.8, 1.6, 1.4], P_ZAYIF], boyali: 0.5,
      hr: [[10.5, 12, 13.5], P_ZAYIF], potaBos: [[0.5, 0.4], P_ZAYIF], rb: [[24, 22.5], P_ZAYIF],
      as: [[16, 18.5, 21], P_DAL], st: [[5.3, 6.1, 6.8], P_DAL], rbArti: [[34, 37, 40.5], P_DAL], bl: [[3, 3.9, 4.7], P_DAL], uc: [[6.8, 8.2, 9.5], P_DAL],
      denge: [[30.5, 2.1, 5.3, 15.3, 6.3], P_DENGE],
      asAlt: [[13, 11.5, 10.5], P_ORTA], tk: [[11.75, 12.5], P_ZAYIF],
      tekKisi: [[33, 34.5, 36], P_ZAYIF], fl: [[13.5, 14], P_ZAYIF],
      // 2026-12-18'de seçimle tutturulan kimya ×1,5 yapılmıştı; 2026-12-25 kullanıcı beğenmedi ("tblde de kimya odaklı yapmıştık, onu da
      // beğenmedim"), Yerli omurga ve Yerli yıldız 1'e döndü, Lig emektarı ile Eski takım arkadaşları P_SANS oldu.
      omurga: 1, omurgaDk: 25.5, balkan: 1.5, yildiz: 1, kazanan: P_SANS, emektar: [[9, 10, 11], P_SANS], kulup: P_SANS, eski: P_SANS,
      dik: 1.2, sabit: 73.5, po: [40, 0.88, 20] },
  };
  const DIS_PUAN = [2, 4, 5]; // Dış şut bol: 4 şutör · beşinci de üçlük atıyor (≥0,5) · beşi de şutör
  const BALKAN = ["SIRBİSTAN", "HIRVATİSTAN", "SLOVENYA", "BOSNA HERSEK", "KUZEY MAKEDONYA", "MAKEDONYA", "KARADAĞ", "YUGOSLAVYA", "SIRBİSTAN KARADAĞ",
    "YUNANİSTAN", "BULGARİSTAN", "ARNAVUTLUK", "ROMANYA"];
  function kural() { return KURAL[S.veri.lig]; }
  function egriOlcek() { return gercekEgri().olcek / kural().dik; }
  // diklik ortalama kurulan beşin (kural().sabit) etrafında: o güçte ihtimal dik 1'deki gibi kalır
  function egriOrta() { const o = gercekEgri().orta, K = kural(); return K.sabit - (K.sabit - o) / K.dik; }
  const MIN_TR_LIG = { bsl: 1, tbl: 3 };
  const YZ_AD = { kolay: "Kolay", orta: "Orta", zor: "Zor" };
  const AI_GOSTER_MS = 2600; // AI seçince onun beşi sahada bu kadar görünür
  const ALANLAR = ["sy", "rb", "as", "st", "bl", "u3", "tk", "kul", "vp"];
  const BASLIK = { sy: "Sayı", rb: "Rib", as: "Ast", st: "TÇ", bl: "Blk", u3: "3lük", tk: "TK", kul: "Kul", vp: "VP" };
  const BASLIK_UZUN = { sy: "Sayı", rb: "Ribaund", as: "Asist", st: "Top çalma", bl: "Blok", u3: "Maç başı isabetli üçlük", tk: "Top kaybı",
    kul: "Top kullanımı: şut + 0,44×serbest atış + top kaybı (maç başı)", vp: "Verimlilik puanı" };
  const SIRALAR = { vp: "VP", dk: "Süre", sy: "Sayı", rb: "Ribaund", as: "Asist", st: "Top çalma", bl: "Blok", u3: "Üçlük", tk: "Top kaybı", kul: "Kullanım" }; // ilki varsayılan
  const ILK_GUN = Date.UTC(2026, 10, 17);
  const MK_KAYNAK = { w: "Wikidata", b: "boy ve istatistikten tahmin (bütün sezonlarından)", o: "istatistikten tahmin (bütün sezonlarından)", e: "elle düzeltme" };
  const MODLAR = ["serbest", "yz", "iki", "grup"]; // "gunluk" şimdilik kapalı (2026-11-17); kodu duruyor, buraya ve index.html'e eklenince geri gelir
  const dar = () => window.innerWidth < 900;

  // ---- küçük kalıcı tercihler (tarayıcıda) ----
  function oku(k, v) { try { const x = localStorage.getItem("p300:" + k); return x === null ? v : JSON.parse(x); } catch (e) { return v; } }
  function yaz(k, v) { try { localStorage.setItem("p300:" + k, JSON.stringify(v)); } catch (e) { /* yok */ } }
  const ayar = { lig: oku("lig", "bsl"), mod: oku("mod", "serbest"), zor: 0 /* İstatistik/Gizli seçimi 2026-11-27'de kaldırıldı (kullanıcı: "gizli oynanmaz"); eski kayıtlı Gizli yok sayılır */, sim: "klasik" /* Maç motoru 2026-11-20'de kaldırıldı (kullanıcı); eski kayıtlı ayar yok sayılır */, format: oku("format", "sezon"), yzZorluk: oku("yzZorluk", "orta"), yzKaynak: oku("yzKaynak", "cark") };
  if (!window.VERI || !window.VERI[ayar.lig]) ayar.lig = window.VERI && window.VERI.bsl ? "bsl" : "tbl";
  if (MODLAR.indexOf(ayar.mod) < 0) ayar.mod = "serbest";
  // Lig verisi (2026-12-04, kullanıcı: açılış hızlansın): açılışta yalnız seçili ligin verisi gelir (index.html), öbürü lig
  // değişince ya da başka ligdeki bir odaya girilince yüklenir.
  const ligYukleniyor = {};
  function ligYukle(lig) {
    if (window.VERI && window.VERI[lig]) return Promise.resolve(true);
    if (lig !== "bsl" && lig !== "tbl") return Promise.resolve(false);
    return ligYukleniyor[lig] || (ligYukleniyor[lig] = new Promise((ok) => {
      const e = document.createElement("script");
      e.src = "veri/" + lig + ".js" + (SURUM !== "yerel" ? "?v=" + SURUM : "");
      e.onload = () => ok(!!(window.VERI && window.VERI[lig]));
      e.onerror = () => { delete ligYukleniyor[lig]; e.remove(); ok(false); };
      document.head.appendChild(e);
    }));
  }

  // ---- tohumlu rastgelelik ----
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function bugun() { const d = new Date(Date.now() + 3 * 3600 * 1000); return { y: d.getUTCFullYear(), a: d.getUTCMonth(), g: d.getUTCDate(), str: d.toISOString().slice(0, 10) }; }
  function gunNo() { const b = bugun(); return Math.floor((Date.UTC(b.y, b.a, b.g) - ILK_GUN) / 864e5) + 1; }

  // ---- küçük yardımcılar ----
  function kac(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
  // kulüp logosu; TBF'de doğru logosu olmayan takım-sezonlarda (veri/isle.py logo_duzelt) baş harf rozeti
  function basHarf(ad) {
    const k = (ad || "").split(/\s+/).filter((x) => x && !/^(SPOR|SK|BK|BASKETBOL|BASKET|BLD\.?|BŞB\.?)$/.test(x));
    return k.slice(0, 2).map((x) => x[0]).join("") || "?";
  }
  // Logolar TBF'den gelir (dönemin logosu). Açılmazsa (2026-12-25: TBF kullanıcının bağlantısını engelledi, yerler boş kaldı) sitedeki kopya
  // (logo/<kulüp>.webp, bu sezonki takımlar), o da yoksa baş harfler. TBF hiç açılmıyorsa birkaç denemeden sonra o sayfada bir daha sorulmaz.
  const LOGO_YEREL = [1, 2, 3, 4, 6, 12, 13, 36, 37, 188, 271, 2195, 11841, 12031, 44505, 47153, 55636, 56411, 171967, 172345, 176011, 180700, 184811, 234077, 239759, 240079, 244175, 245007, 245935, 246127, 246239, 246463];
  const LOGO_AD = [[/TRABZONSPOR/, 47153], [/BURSASPOR/, 246239], [/ALİAĞA PETKİM/, 2195], [/GÖZTEPE/, 245007], [/^İLAB/, 244175]]; // TBF'de başka numarayla da geçen kulüpler
  const logoKirik = {}, tbfDurum = { iyi: 0, hata: 0 }, tbfMi = (u) => /^https:\/\/(www\.)?tbf\.org\.tr\//.test(u);
  let logoHarita = null, logoLig = 0;
  function logoAdres(url) { // gösterilecek adres; hiçbiri yoksa ""
    if (!url) return "";
    if (!logoKirik[url] && !(tbfMi(url) && !tbfDurum.iyi && tbfDurum.hata >= 3)) return url;
    const ligler = Object.keys(window.VERI || {});
    if (!logoHarita || logoLig !== ligler.length) { logoHarita = {}; logoLig = ligler.length; ligler.forEach((l) => window.VERI[l].takimlar.forEach((t) => { if (tbfMi(t.logo)) logoHarita[t.logo] = (LOGO_AD.filter((x) => x[0].test(t.ad))[0] || [0, t.kulup])[1]; })); }
    const yerel = LOGO_YEREL.indexOf(logoHarita[url]) >= 0 ? "logo/" + logoHarita[url] + ".webp" : "";
    return yerel && !logoKirik[yerel] ? yerel : "";
  }
  function logo(url, ad) {
    const a = logoAdres(url);
    if (!a) return '<span class="bas-harf" title="' + kac(ad || "") + '">' + kac(basHarf(ad)) + "</span>";
    return '<img alt="" referrerpolicy="no-referrer" data-logo="' + kac(url) + '" data-ad="' + kac(ad || "") + '" src="' + kac(a) + '">';
  }
  document.addEventListener("load", (e) => { const m = e.target; if (m.tagName === "IMG" && m.dataset.logo && tbfMi(m.src)) tbfDurum.iyi++; }, true);
  document.addEventListener("error", (e) => {
    const m = e.target; if (m.tagName !== "IMG" || !m.dataset.logo) return;
    const a = m.getAttribute("src"); if (!logoKirik[a]) { logoKirik[a] = 1; if (tbfMi(a)) tbfDurum.hata++; }
    if (m.id === "mkLogo") makaraLogo(m.dataset.logo, m.dataset.ad); else if (m.parentNode) m.outerHTML = logo(m.dataset.logo, m.dataset.ad);
  }, true);
  // ad / soyad ayrımı: JR, II gibi ekler soyad sayılmaz ("TARONTATE DE SHAWN CROCKETT JR" → "TARONTATE DE SHAWN" / "CROCKETT")
  const EKLER = /^(JR\.?|SR\.?|II|III|IV)$/;
  function adParca(ad) {
    const p = ad.split(/\s+/).filter(Boolean);
    while (p.length > 1 && EKLER.test(p[p.length - 1])) p.pop();
    return p.length > 1 ? [p.slice(0, -1).join(" "), p[p.length - 1]] : ["", p[0] || ad];
  }
  function soyad(ad) { return adParca(ad)[1]; }
  function adEtiketi(ad) { const a = adParca(ad); return (a[0] ? '<small>' + kac(a[0]) + "</small>" : "") + "<b>" + kac(a[1]) + "</b>"; }
  function kisa(ad) { return ad.split(/\s+/).slice(0, 2).join(" "); }
  function trRozet(o) { return o.tr ? '<span class="rozet-tr">TR</span>' : ""; }
  function sayi1(x) { return x === undefined || x === null ? "–" : (+x).toFixed(1); }

  // ---- mevki ----
  const aoMu = (yer) => typeof yer[0] === "string";
  function kat(o) { const k = []; if (o.p.some((x) => x <= 3)) k.push("A"); if (o.p.some((x) => x >= 4)) k.push("O"); return k; } // Arka (1-2-3) / Ön (4-5)
  function mevkiYaz(o) { return S.sistem === "ao" ? kat(o).map((x) => (x === "A" ? "K" : "U")).join("/") : o.p.join("-"); }
  function mevkiUzun(o) { return S.sistem === "ao" ? kat(o).map((x) => (x === "A" ? "Kısa" : "Uzun")).join(" / ") : o.p.map((x) => MEVKI_AD[x]).join(" / "); }
  function yerKisa(yer) { return aoMu(yer) ? (yer[0] === "A" ? "K" : "U") : yer.join("/"); }
  function uyumSoz(c) { return S.sistem === "bes" && c === UYUM_CARPAN[1] ? "komşu mevki" : "mevki dışı"; }
  function yerAdi(yer) {
    if (aoMu(yer)) return yer[0] === "A" ? "Kısa" : "Uzun"; // 2026-12-11 kullanıcı: Arka/Ön yerine Kısa/Uzun (iç kodlar A/O aynı)
    if (yer.length === 1) return MEVKI_AD[yer[0]];
    if (yer[yer.length - 1] <= 2) return "Gard";
    return yer.join("-");
  }
  function mesafe(o, yer) { let m = 9; o.p.forEach((a) => yer.forEach((b) => { m = Math.min(m, Math.abs(a - b)); })); return m; }
  function uyumCarpan(o, yer) { return aoMu(yer) ? (kat(o).indexOf(yer[0]) >= 0 ? 1 : AO_DISI) : UYUM_CARPAN[Math.min(mesafe(o, yer), 2)]; }
  function mkRozet(o) {
    return '<span class="mk" title="' + mevkiUzun(o) + " · " + (MK_KAYNAK[o.pk] || "") + '">' + mevkiYaz(o) + "</span>";
  }

  // ---- oyun durumu ----
  // taraflar[0] her zaman ilk oyuncu (tek başına "Sen"); iki taraflı modlarda taraflar[1] AI ya da ikinci oyuncu.
  // gorunen: sahada beşi gösterilen taraf; AI seçince birkaç saniye onunki, iki kişide sırası gelenin.
  let S;
  function yeniTaraf(ad, yz, dizilis, lig) { return { ad: ad, yz: yz, bes: [null, null, null, null, null], dizilis: dzGecerli(lig || ayar.lig, dizilis), atla: { takim: 1, sezon: 1 }, atlaHak: 1, hazir: false }; }

  function yeniOyun() {
    const veri = window.VERI[ayar.lig];
    const yz = ayar.mod === "yz", grup = ayar.mod === "grup", iki = ayar.mod === "iki" || grup, cift = yz || iki; // grup: 2-8 kişi, herkes kendi çarkı (2026-12-11)
    const tohum = ayar.mod === "gunluk" ? "gun:" + bugun().str + ":" + ayar.lig : ayar.mod + ":" + Math.random();
    clearTimeout(S && S.tutZ);
    if (S && S.cevrim && S.cevrim.kapat) S.cevrim.kapat();
    S = {
      veri: veri, tohum: tohum, rng: mulberry(hash(tohum)), cekilen: {}, takim: null, secili: null, bitti: false, cevriliyor: false,
      taraflar: [yeniTaraf(iki ? oku("ad1", "Oyuncu 1") : "Sen", false, dzKayitli("dizilis"))], cift: cift, yzMod: yz, iki: iki, grup: grup,
      sistem: ayar.lig === "tbl" ? "ao" : "bes", sim: ayar.sim, format: ayar.format, tur: 0, turdaSecen: [], alinan: {}, son: null, bosCevir: 0, gorunen: 0, tut: false, tutZ: null,
      kaynak: ayar.yzKaynak, zorluk: ayar.yzZorluk, sabit: null, basladi: !cift, minTrOzel: null,
      ara: "", suzgec: 0, sirala: "vp", panelElle: null, cevrim: null, ikiTur: grup ? "uzak" : oku("ikiTur", "uzak"), donem: donemOku(ayar.lig),
    };
    if (cift) S.taraflar.push(yz ? yeniTaraf("AI", true, null) : yeniTaraf(oku("ad2", "Oyuncu 2"), false, dzKayitli("dizilis2")));
    S.kulup = kulupGecerli(ayar.lig, oku("kulup:" + ayar.lig, 0), S.donem);
    $("baslik").textContent = veri.mac + "-0";
    $("yzBes").classList.toggle("gizli", !cift);
    kuralYaz(); donemCiz(); kulupCiz();
    $("sonuc").classList.add("gizli");
    makaraCiz(null);
    const kayit = ayar.mod === "gunluk" ? oku("gunluk:" + tohum, null) : null;
    if (kayit && kayit.bes && kayit.bes.every((p) => p && p.o && p.o.p)) { // eski sürümün kaydı yok sayılır
      S.taraflar[0].bes = kayit.bes; S.taraflar[0].atla = kayit.atla || S.taraflar[0].atla; S.taraflar[0].dizilis = dzGecerli(ayar.lig, kayit.dizilis);
      S.bitti = true; ciz(); sezonuOyna(true); return;
    }
    ciz();
    setTimeout(surumUygula, 400); // ertelenmiş yeni sürüm varsa yeni oyunda yenilenir
  }

  function adlar() { return S.taraflar.map((t) => t.ad); }
  function kuralYaz() {
    const sz = Array.from(new Set(havuz().map((t) => t.sezon))).sort();
    const a = adlar();
    $("kural").innerHTML = (S.grup
      ? (S.basladi ? kac(a.join(", ")) : "Odadakiler") + " sırayla <b>kendi çarkını</b> çevirir ve çıkan kadrodan kendi beşine bir oyuncu alır (her tur ilk çeviren değişir). " +
        "Beşler dolup herkes Hazır deyince hepsi gerçek takımlarla <b>aynı ligde</b> oynar; birbirinizle de iç saha ve deplasman, sonra ilk 8 play-off. "
      : S.cift
      ? kac(a[0]) + " ve " + kac(a[1]) + " " + (S.kaynak === "sabit" ? "aynı takım-sezondan" : "her tur çarktan çıkan takım-sezondan") + " <b>sırayla</b> oyuncu seçer (her tur ilk seçen değişir); seçilen oyuncu rakibe kalmaz. " +
        (S.iki ? "Aynı cihazda oynanır: sıra kimdeyse saha onun beşini gösterir, telefon ona geçer. " : "")
      : "Her turda " + (S.kulup ? "<b>" + kac(kulupAdi(S.kulup)) + "</b> kulübünün " + sz[0] + " … " + sz[sz.length - 1] + " arasındaki sezonlarından biri çıkar (Kulüp ruhu sayılmaz)" : S.veri.lig.toUpperCase() + " " + sz[0] + " … " + sz[sz.length - 1] + " arasından rastgele bir kulüp ve sezon çıkar") + "; kadrodan <b>bir</b> oyuncu seç, sahada bir yere koy. ") +
      (S.sistem === "ao" ? "Mevki: Kısa (oyun kurucu, şutör, kısa forvet) ya da Uzun (uzun forvet, pivot); ikisine uyan iki tarafa da konabilir, mevki dışı ×" + AO_DISI + ". "
        : "Beş mevki: 1 oyun kurucu, 2 şutör, 3 kısa forvet, 4 uzun forvet, 5 pivot; komşu mevki ×" + UYUM_CARPAN[1] + ", daha uzağı ×" + UYUM_CARPAN[2] + ". Bir yerin mevkisini değiştirmek için sahada <b>basılı tut</b>; izinli beşliler: " + BESLILER.join(", ") + ". ") +
      "En az <b>" + minTr() + " Türk</b>, aynı oyuncu bir kez" + (S.cift ? (S.kaynak === "sabit" ? "" : ", herkesin oyun başına 1 <b>atlama</b> hakkı (başka takım ya da sezon; " + (S.grup ? "kendi sırasında" : "yalnız turun ilk seçimini yaparken") + ")") : ", oyun başına 1 <b>değiştirme</b> hakkı: başka takım (aynı sezondan başka kulüp) ya da başka sezon (aynı kulüp)") + ". " +
      "Gerçek takımlar da aynı kurallarla hesaplanır" + "; play-off'ta normal sezonu ne kadar iyiyse o kadar güç kazanır" +
      ". <b>Seri:</b> üst üste 2 galibiyetten sonra sıradaki maçı kazanma ihtimali +1 puan, 3'ten sonra +2, 4 ve fazlasında +3; yenilgi serisinde aynı şekilde düşer; play-off'ta da sürer" +
      ". Hedef: <b>" + S.veri.mac + "-0</b>.";
  }

  function minTr() { return S.minTrOzel !== null ? S.minTrOzel : (MIN_TR_LIG[S.veri.lig] || 2); }
  function trSayisi(taraf) { return taraf.bes.filter((p) => p && p.o.tr).length; }
  function bosSayisi(taraf) { return taraf.bes.filter((p) => !p).length; }
  function trZorunlu(taraf) { return minTr() - trSayisi(taraf) >= bosSayisi(taraf); }
  function alinanAnahtar(t, o) { return t.id + ":" + o.k; }
  function alanAdi(kim) { return S.taraflar[kim].ad === "Sen" ? "Sen aldın" : S.taraflar[kim].ad + " aldı"; }
  function secilebilir(taraf, o) {
    const kim = S.alinan[alinanAnahtar(S.takim, o)];
    if (kim !== undefined) return alanAdi(kim);
    if (taraf.bes.some((p) => p && p.o.k === o.k)) return "Zaten beşinde";
    if (trZorunlu(taraf) && !o.tr) return "Kalan yerlere Türk oyuncu gerekli";
    return "";
  }
  function siradaki() { // sırası gelen taraf ya da null (tur bitti)
    if (!S.cift) return bosSayisi(S.taraflar[0]) > 0 && S.turdaSecen.length === 0 ? 0 : null;
    if (S.grup) { // grup (2026-12-11, kullanıcı): sırayla herkes kendi çarkını çevirip kendi beşine bir oyuncu alır; her tur ilk çeviren değişir
      const n = S.taraflar.length, ilk = (S.tur + (S.oyunNo || 0)) % n;
      for (let k = 0; k < n; k++) { const x = (ilk + k) % n; if (bosSayisi(S.taraflar[x]) > 0 && S.turdaSecen.indexOf(x) < 0) return x; }
      return null;
    }
    const ilk = (S.tur + (S.oyunNo || 0)) % 2 === 0 ? 0 : 1;
    const kalan = [ilk, 1 - ilk].filter((x) => bosSayisi(S.taraflar[x]) > 0 && S.turdaSecen.indexOf(x) < 0);
    return kalan.length ? kalan[0] : null;
  }
  function aktif() { // seçim yapacak insan (çevrim içide yalnız bu telefonun sahibi)
    const s = siradaki();
    if (s === null || S.taraflar[s].yz || !S.takim || S.cevriliyor || S.bitti) return null;
    return S.cevrim && s !== S.cevrim.ben ? null : s;
  }
  function hepsiDolu() { return S.taraflar.every((t) => bosSayisi(t) === 0); }

  // sahada gösterilen beşi değiştir (AI'nın seçimini gösterirken beklemeyi keser)
  function gorunenYap(i) { S.gorunen = i; }
  // 2027-01-01 (kullanıcı: "kendi kadronu görüyorsun ama biri spin atınca kadron gidiyor"): odada elle açılan beş (S.izle) başkaları çevirip
  // seçerken sahada kalır; sıra sana gelince ya da sırası gelenin beşine dokununca saha yine sırayı izler
  function besGoster(i) {
    tutmayiBitir(); gorunenYap(i);
    S.izle = S.cevrim && i !== siradaki() ? i : null;
    if (S.cevrim && siradaki() !== S.cevrim.ben) S.benIzle = i === S.cevrim.ben; // kendi beşini açtıysan sıran geçince yine o gelir
    ustCiz(); sahaCiz(); panelDurum();
  }
  function tutmayiBitir() { if (S.tut) { S.tut = false; clearTimeout(S.tutZ); } }

  // ---- dönem (2026-11-20, kullanıcı): BSL 2000'ler / 2010'lar / 2020'ler, TBL 2010'lar / 2020'ler; birden çoğu seçilebilir.
  // Çark yalnız seçili dönemlerin takım-sezonlarından çeker (lig tablosundaki rakipler ve tek takım-sezon listesi bütün yıllardan).
  const DONEMLER = { bsl: ["2000", "2010", "2020"], tbl: ["2010", "2020"] };
  const DONEM_AD = { 2000: "2000'ler", 2010: "2010'lar", 2020: "2020'ler" };
  function donemOf(t) { const y = +t.sezon.slice(0, 4); return y < 2010 ? "2000" : y < 2020 ? "2010" : "2020"; }
  function donemOku(lig) {
    const tum = DONEMLER[lig] || [], k = String(oku("donem:" + lig, tum.join(","))).split(",").filter((x) => tum.includes(x));
    return k.length ? k : tum;
  }
  function havuz() { const d = S.donem || []; return S.veri.takimlar.filter((x) => d.includes(donemOf(x)) && (!S.kulup || x.kulup === S.kulup)); }
  // ---- kulüp modu (2026-11-30, kullanıcıyla): çark yalnız seçilen kulübün sezonlarından çeker ("Efes'in tüm zamanlar beşi").
  // Listede seçili dönemlerde en az 6 sezonu olan kulüpler var (5 seçim + yeniden çevirme payı). Odada kuran seçer.
  const KULUP_EN_AZ = 6;
  function kulupListesi(lig, donem) {
    const m = {};
    window.VERI[lig].takimlar.forEach((t) => { if (!donem.includes(donemOf(t))) return;
      const x = m[t.kulup] || (m[t.kulup] = { id: t.kulup, n: 0, ad: t.ad, sezon: t.sezon }); x.n++; if (t.sezon > x.sezon) { x.sezon = t.sezon; x.ad = t.ad; } });
    return Object.values(m).filter((x) => x.n >= KULUP_EN_AZ).sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
  }
  function kulupGecerli(lig, id, donem) { return id && kulupListesi(lig, donem).some((x) => x.id === id) ? id : 0; }
  function kulupAdi(id) { const l = kulupListesi(S.veri.lig, S.donem).filter((x) => x.id === id)[0]; return l ? l.ad : ""; }
  function kulupCiz() {
    const k = $("kulupSec"); if (!k || !S) return;
    k.innerHTML = '<option value="0">Tüm kulüpler</option>' + kulupListesi(ayar.lig, S.donem).map((x) => '<option value="' + x.id + '"' + (x.id === S.kulup ? " selected" : "") + ">" + kac(x.ad) + " · " + x.n + " sezon</option>").join("");
    k.classList.toggle("aktif", !!S.kulup);
    k.onchange = () => {
      if (S.cevrim) { toast("Odadayken kulüp değişmez (odayı kuran seçer)"); kulupCiz(); return; }
      yaz("kulup:" + ayar.lig, +k.value || 0); yeniOyun();
    };
  }

  // ---- çark ----
  // Çeşitli çark (2027-01-01, kullanıcı: "1 saat oynadık, 10 takımın dışına çıkmadık"): her takım-sezon eşit çekilince BSL'de 25'er sezonu olan
  // beş kulüp öne çıkıyordu (ilk 10 kulüp çevirmelerin %55'i). Önce eskisi gibi rastgele bir takım-sezon seçilir, sonra gücü ona yakın olanlar
  // (sıralamada ±%15) arasından bu cihazda son 60 çevirmede az çıkan kulüp öne alınır. Takım gücü dağılımı, dolayısıyla zorluk değişmez
  // (ölçüm: BSL 63,9 → 63,7, TBL 63,9 → 63,8); 75 çevirmede farklı kulüp BSL 31 → 42, TBL 42 → 56. Bu oyunda çıkanlar sayılmaz ki
  // aynı kulüpten iki oyuncu (Kulüp ruhu) seyrekleşmesin.
  const CARK = { boy: 60, bant: 0.15, kulup: 0.3, ayni: 0.15 };
  const gucSirasi = {};
  function gucSira() { // lig başına {takım-sezon: güç sırası}
    const l = S.veri.lig;
    if (!gucSirasi[l]) {
      const g = (t) => t.oyuncular.map((o) => o.g).sort((a, b) => b - a).slice(0, 5).reduce((a, x) => a + x, 0), m = gucSirasi[l] = {};
      S.veri.takimlar.map((t) => [t.id, g(t)]).sort((a, b) => a[1] - b[1]).forEach((x, i) => { m[x[0]] = i; });
    }
    return gucSirasi[l];
  }
  function gecmisEkle(t) { const a = "cark:" + S.veri.lig; yaz(a, oku(a, []).concat(t.id).slice(-CARK.boy)); }
  function carkSec(aday, rng) {
    const ilk = aday[Math.floor(rng() * aday.length)], gecmis = oku("cark:" + S.veri.lig, []).filter((id) => !S.cekilen[id]);
    if (!gecmis.length || ayar.mod === "gunluk") return ilk; // günlükte herkese aynı çark
    const sira = gucSira(), en = CARK.bant * S.veri.takimlar.length, kulup = {}, cikan = {};
    S.veri.takimlar.forEach((t) => { cikan[t.id] = t.kulup; });
    gecmis.forEach((id) => { const k = cikan[id]; if (k !== undefined) kulup[k] = (kulup[k] || 0) + 1; });
    const yakin = aday.filter((t) => Math.abs(sira[t.id] - sira[ilk.id]) <= en);
    const ag = yakin.map((t) => Math.pow(CARK.kulup, kulup[t.kulup] || 0) * (gecmis.indexOf(t.id) >= 0 ? CARK.ayni : 1));
    let r = rng() * ag.reduce((a, x) => a + x, 0);
    for (let i = 0; i < yakin.length; i++) { r -= ag[i]; if (r <= 0) return yakin[i]; }
    return ilk;
  }
  function cek(filtre, cesitli) {
    const t = havuz().filter((x) => !S.cekilen[x.id] && (!filtre || filtre(x)));
    if (!t.length) return null;
    const x = cesitli ? carkSec(t, S.rng) : t[Math.floor(S.rng() * t.length)];
    if (cesitli) gecmisEkle(x);
    S.cekilen[x.id] = 1;
    return x;
  }
  function baskaSezonVar() {
    return !!S.takim && havuz().some((x) => x.kulup === S.takim.kulup && x.id !== S.takim.id && !S.cekilen[x.id]);
  }
  // 2026-11-20 kullanıcı: "Başka takım" aynı sezondan başka kulüp getirir (önce bütün takım-sezonlardan rastgele çekiyordu)
  function baskaTakimVar() {
    return !!S.takim && havuz().some((x) => x.sezon === S.takim.sezon && x.kulup !== S.takim.kulup && !S.cekilen[x.id]);
  }
  function atlamaSerbest(tur) {
    if (S.bitti || S.cevriliyor || !S.takim) return false;
    if (S.cift) { // iki taraflı: turun ilk seçimini yapacak insan (turda henüz kimse seçmediyse), oyun başına 1 hak
      const a = aktif();
      if (a === null || S.tut || S.kaynak === "sabit" || S.taraflar[a].atlaHak < 1 || (!S.grup && S.turdaSecen.length > 0)) return false; // grupta kadro yalnız çevirenin
    } else if (S.taraflar[0].atlaHak < 1) return false; // 2026-11-20 kullanıcı: başka takım / başka sezon toplam 1 hak (önce ayrı ayrı 1'er)
    return tur === "takim" ? baskaTakimVar() : baskaSezonVar();
  }

  function makaraLogo(url, ad) {
    const lg = $("mkLogo"), h = $("mkHarf"), a = logoAdres(url); lg.dataset.logo = url || ""; lg.dataset.ad = ad || "";
    if (a) lg.src = a; lg.classList.toggle("gizli", !a); h.textContent = basHarf(ad); h.classList.toggle("gizli", !!a || !ad);
  }
  function makaraCiz(t, akiyor) {
    makaraLogo(t ? t.logo : "", t ? t.ad : "");
    $("mkKulup").textContent = t ? t.ad : "?";
    $("mkSezon").textContent = t ? t.sezon : "?";
    $("mkGercek").textContent = t && !akiyor && t.gercek ? (t.devam ? "Şu ana kadar: " : "Gerçek: ") + t.gercek + (t.sira ? " (" + t.sira + ".)" : "") : "";
    $("mkLig").textContent = t && !akiyor ? t.lig.toUpperCase() + (t.devam ? " · devam ediyor" : "") : "";
    ["makaraKulup", "makaraSezon"].forEach((id) => { $(id).classList.toggle("akiyor", !!akiyor); $(id).classList.toggle("kilit", !!t && !akiyor); });
  }

  function cevir(atlama) {
    if (S.cevriliyor || S.bitti) return;
    if (S.cevrim) { cevrimCevir(atlama || false); return; }
    if (atlama) { if (!atlamaSerbest(atlama)) return; S.taraflar[S.cift ? aktif() : 0].atlaHak--; }
    cevirYap(atlama);
  }
  function cevirYap(atlama) { // izinler denetlendikten sonra çark
    let hedef;
    const oyun = S; // çark dönerken lig ya da mod değişirse (yeni oyun) eski çarkın takımı yeni oyuna düşmesin (2026-11-29)
    const k = S.takim && S.takim.kulup, sz = S.takim && S.takim.sezon;
    if (atlama === "sezon") hedef = cek((x) => x.kulup === k, true);
    else if (atlama === "takim") hedef = cek((x) => x.sezon === sz && x.kulup !== k, true);
    else hedef = cek(null, true);
    if (!hedef) { toast("Çekilecek takım kalmadı"); return; }
    S.secili = null; S.cevriliyor = true; S.takim = null; S.panelElle = null;
    const gorsel = atlama === "sezon" ? havuz().filter((x) => x.kulup === hedef.kulup) : atlama === "takim" ? havuz().filter((x) => x.sezon === hedef.sezon) : havuz();
    let adim = 0;
    ciz();
    const tik = setInterval(() => {
      if (S !== oyun) { clearInterval(tik); return; }
      adim++;
      if (adim < 12) makaraCiz(gorsel[Math.floor(Math.random() * gorsel.length)], true);
      else { clearInterval(tik); S.cevriliyor = false; makaraCiz(hedef, false); takimGeldi(hedef); }
    }, 75);
  }

  function takimGeldi(t) { S.takim = t; S.ara = ""; S.suzgec = 0; S.panelElle = null; makaraCiz(t, false); turuSurdur(); }

  // sırayı yürüt: AI'ysa onun beşini gösterip seçtir; insansa sahada onun beşini göster
  function turuSurdur() {
    if (S.bitti || !S.takim) { ciz(); return; }
    const sira = siradaki();
    if (sira === null) { ciz(); return; }
    const taraf = S.taraflar[sira];
    if (taraf.yz) { tutmayiBitir(); gorunenYap(sira); ciz(); setTimeout(yzSec, 900); return; }
    if (!S.tut) gorunenYap(sira);
    if (!S.grup && (S.iki && S.turdaSecen.length === 0 || S.iki && S.turdaSecen.length === 1)) toast("Sıra: " + taraf.ad);
    ciz();
    if (S.takim.oyuncular.some((o) => !secilebilir(taraf, o))) return;
    if (S.cift && S.kaynak === "sabit") { // tek kadroda uygun Türk kalmadıysa Türk kuralı gevşer
      S.minTrOzel = trSayisi(taraf); kuralYaz(); toast("Kadroda uygun Türk kalmadı, Türk kuralı gevşetildi"); ciz(); return;
    }
    if (++S.bosCevir > 25) return;
    toast("Bu kadroda " + (taraf.ad === "Sen" ? "sana" : taraf.ad + " için") + " uygun oyuncu yok, yeniden çevriliyor");
    const oyun = S; // bu arada yeni oyun başladıysa eski oyunun çarkı çevrilmez
    if (S.cift && S.turdaSecen.length) { // öbür taraf bu kadrodan seçtiyse yalnız bu tarafa yeni kadro çekilir
      setTimeout(() => { if (S !== oyun) return; const t = cek(null, true); if (t) takimGeldi(t); }, 700); return;
    }
    S.takim = null; setTimeout(() => { if (S === oyun) cevir(false); }, 700);
  }

  function yerlestir(i) {
    const a = aktif();
    if (a === null || a !== S.gorunen || !S.secili || S.taraflar[a].bes[i]) return;
    if (S.cevrim) { hamleGonder({ tip: "sec", kim: a, k: S.secili.k, id: S.takim.id, i: i }); S.secili = null; bakiyorGonder(null); ciz(); return; }
    secimYap(a, S.secili, i);
  }

  // Yer değiştirme (2026-12-04, kullanıcı: "kısa 5 yapınca değişen oyuncu hep aynı; 2/3 oynayanı basılı tutup yerini
  // değiştirebileyim"): sahadaki oyuncuya basılı tutulur, sonra yeni yerine dokunulur; doluysa ikisi yer değiştirir.
  // Sezon oynanana kadar; odada "Hazır"a basana kadar (hamle olarak iki telefona gider).
  function duzenlenebilir(g) {
    const t = S.taraflar[g];
    return !!t && !S.bitti && !t.yz && !S.tut && (!S.cevrim || (g === S.cevrim.ben && !t.hazir));
  }
  function yerDegistir(g, i, j) {
    const b = S.taraflar[g].bes, x = b[i]; b[i] = b[j]; b[j] = x;
    if (S.son && S.son.taraf === g) S.son.i = S.son.i === i ? j : S.son.i === j ? i : S.son.i;
  }
  function yerDegisGonder(g, i, j) {
    if (S.cevrim) { hamleGonder({ tip: "yer", kim: g, a: i, b: j }); sahaCiz(); return; }
    yerDegistir(g, i, j); ciz();
  }
  function secimYap(tarafNo, o, i) {
    const taraf = S.taraflar[tarafNo], t = S.takim;
    taraf.bes[i] = { o: o, t: { id: t.id, kulup: t.kulup, ad: t.ad, sezon: t.sezon, logo: t.logo } };
    S.alinan[alinanAnahtar(t, o)] = tarafNo;
    S.turdaSecen.push(tarafNo);
    S.son = { taraf: tarafNo, i: i };
    S.secili = null; S.panelElle = null;
    if (taraf.yz) { // AI'nın beşi birkaç saniye sahada kalsın, sonra sıra kimdeyse onunkine dön
      toast("AI: " + o.ad + " → " + yerAdi(yerlerOf(taraf)[i]) + (S.yzNot || ""), S.yzNot ? 3200 : 0); S.yzNot = "";
      S.tut = true; clearTimeout(S.tutZ);
      S.tutZ = setTimeout(() => { S.tut = false; const a = aktif(); gorunenYap(a !== null ? a : 0); ciz(); }, AI_GOSTER_MS);
    }
    turSonu();
  }

  function turSonu() {
    if (hepsiDolu()) { S.takim = null; ciz(); return; }
    if (siradaki() === null) { // tur bitti
      S.tur++; S.turdaSecen = []; S.bosCevir = 0;
      if (S.cift && S.kaynak === "sabit") { turuSurdur(); return; }
      S.takim = null;
      ciz(); return;
    }
    turuSurdur();
  }

  // ---- AI ----
  // Üç seviye (2026-11-19, kullanıcı isteğiyle yeniden; 2026-11-30 yeni kurallarla ölçülüp lig başına ayarlandı):
  //  Kolay: yalnız oyuncuya bakar (güç × mevki uyumu), en iyi birkaç aday arasından rastgele; diziliş sabit, atlama yok.
  //  Orta: beşin bütününe bakar (adayı beşe koyunca beşin gücü; boş yerler ortalama ilk beş oyuncusu).
  //  Zor: hep en iyisini alır, bütün dizilişleri dener, atlama hakkını gelen kadro beklenenden belirgin kötüyse kullanır.
  // Atlama yalnız turun ilk seçimini yaparken (insanla aynı kural), oyun başına bir kez.
  // Ölçüm (?denge-testi, YzTesti): AI'nın gerçekçi oyuncuya karşı 7 maçlık seriyi kazanma oranı; hedef Kolay ~%20-25,
  // Orta ~%45-50, Zor ~%60. TBL'deki gerçekçi oyuncu daha iyi kurduğu için orada Kolay ve Orta biraz daha güçlü.
  //  BSL: Kolay ~%23, Orta ~%41, Zor ~%62 · TBL: Kolay ~%21, Orta ~%42, Zor ~%57 (her biri 500-700 oyun)
  const YZ_SEVIYE = {
    bsl: {
      kolay: { havuz: 4, bes: false, diz: false, atla: null },
      orta: { havuz: 2, bes: true, diz: true, atla: 7 },
      zor: { havuz: 1, bes: true, diz: true, atla: 2.5 } },
    tbl: {
      kolay: { havuz: 3, bes: false, diz: false, atla: null },
      orta: { havuz: 2, q: 0.5, bes: true, diz: true, atla: 7 }, // q: en iyisini alma olasılığı, yoksa en iyi 2'den
      zor: { havuz: 1, bes: true, diz: true, atla: 2.5 } },
  };
  function yzSeviye(ad) { const l = YZ_SEVIYE[S.veri.lig] || YZ_SEVIYE.bsl; return l[ad] || l.orta; }
  const ortOyuncuOnbellek = {};
  function ortalamaOyuncu() { // gerçek ilk beşlerin ortalama oyuncusu (boş yerleri doldurmak için)
    const lig = S.veri.lig;
    if (!ortOyuncuOnbellek[lig]) {
      const alanlar = ["g", "vp", "sy", "rb", "as", "st", "bl", "tk", "u3", "kul", "dk", "sa", "sd", "hr", "fl"], o = { p: [1, 2, 3, 4, 5] };
      let n = 0; alanlar.forEach((k) => { o[k] = 0; });
      S.veri.takimlar.forEach((t) => t.oyuncular.slice().sort((a, b) => b.dk * b.mac - a.dk * a.mac).slice(0, 5).forEach((x) => { n++; alanlar.forEach((k) => { o[k] += x[k] || 0; }); }));
      alanlar.forEach((k) => { o[k] /= n; });
      ortOyuncuOnbellek[lig] = o;
    }
    return ortOyuncuOnbellek[lig];
  }
  function besDegeri(bes, diz) { // boş yerler ortalama oyuncuyla doldurulmuş beşin gücü
    const yerler = yerlerOf({}, diz), ort = ortalamaOyuncu();
    return klasikDeger(bes.map((p) => (p ? p.o : ort)), bes.map((p, i) => (p ? uyumCarpan(p.o, yerler[i]) : 1)), bes.map((p) => (p ? p.t : null))).R;
  }
  function yzAdaylar(yz, takim, seviye, kuralli) {
    const a = [], dizler = seviye.diz ? dzAnahtarlar() : [yz.dizilis];
    const eskiTakim = S.takim; S.takim = takim; // secilebilir() o anki kadroya bakar
    takim.oyuncular.forEach((o) => {
      if (kuralli ? secilebilir(yz, o) : (S.alinan[alinanAnahtar(takim, o)] !== undefined || yz.bes.some((p) => p && p.o.k === o.k))) return;
      dizler.forEach((diz) => {
        const yerler = yerlerOf(yz, diz);
        yz.bes.forEach((p, i) => {
          if (p) return;
          let v;
          if (!seviye.bes) v = o.g * uyumCarpan(o, yerler[i]);
          else { const b = yz.bes.slice(); b[i] = { o: o, t: takim }; v = besDegeri(b, diz); }
          a.push({ o: o, i: i, diz: diz, v: v });
        });
      });
    });
    S.takim = eskiTakim;
    a.sort((x, y) => y.v - x.v);
    const goruldu = {};
    return a.filter((x) => (goruldu[x.o.k] ? false : (goruldu[x.o.k] = 1))); // oyuncu başına en iyi yer ve diziliş
  }
  // Atlama: gelen kadronun en iyi seçeneği, rastgele başka bir kadronunkinden (örnekle tahmin) belirgin kötüyse
  function yzAtlamaKarari(yz, seviye) {
    if (!seviye.atla || !S.cift || yz.atlaHak < 1 || S.kaynak === "sabit" || S.turdaSecen.length > 0) return null;
    // atlama kararında yalnız şimdiki dizilişe bakılır (2026-11-27: BSL'de 7 diziliş × 24 örnek takım telefonda takılıyordu)
    const tekDiz = Object.assign({}, seviye, { diz: false });
    const enIyi = (t) => { const a = yzAdaylar(yz, t, tekDiz, true); return a.length ? a[0].v : -1e9; };
    const simdi = enIyi(S.takim), esik = seviye.atla;
    const ornek = (liste) => { const x = liste.slice(); const n = Math.min(12, x.length); let t = 0;
      for (let k = 0; k < n; k++) { const j = k + Math.floor(Math.random() * (x.length - k)); const g = x[j]; x[j] = x[k]; x[k] = g; t += enIyi(g); }
      return n ? t / n : -1e9; };
    const bos = havuz().filter((x) => !S.cekilen[x.id]);
    const takim = ornek(bos.filter((x) => x.sezon === S.takim.sezon && x.kulup !== S.takim.kulup)), sezon = ornek(bos.filter((x) => x.kulup === S.takim.kulup));
    const en = sezon > takim ? ["sezon", sezon] : ["takim", takim];
    return en[1] - simdi > esik ? en[0] : null;
  }
  function yzSec() {
    if (S.bitti || !S.takim) return;
    const sira = siradaki();
    if (sira === null || !S.taraflar[sira].yz) return;
    const yz = S.taraflar[sira], seviye = yzSeviye(S.zorluk);
    const atla = yzAtlamaKarari(yz, seviye);
    if (atla) {
      yz.atlaHak--;
      toast("AI " + (atla === "sezon" ? "başka sezon" : "başka takım") + " hakkını kullandı");
      cevirYap(atla);
      return;
    }
    let aday = yzAdaylar(yz, S.takim, seviye, true);
    if (!aday.length) aday = yzAdaylar(yz, S.takim, seviye, false); // Türk kuralı yüzünden seçemiyorsa kural dışı en iyisini alır
    if (!aday.length) { S.turdaSecen.push(sira); turSonu(); return; }
    const sec = seviye.q && Math.random() < seviye.q ? aday[0] : aday[Math.floor(Math.random() * Math.min(seviye.havuz, aday.length))];
    if (sec.diz !== yz.dizilis) { yz.dizilis = sec.diz; S.yzNot = " (" + dzSimdi(sec.diz).ad + " dizilişine geçti)"; }
    secimYap(sira, sec.o, sec.i);
  }

  function tarafTohumu(taraf) { return S.tohum + "|" + taraf.dizilis + "|" + taraf.bes.map((p) => p.o.k + "@" + p.t.id).join(","); }
  // Top çalma baremi (ikili seri: 1'e 1 ve AI'ya karşı; 2026-11-19, kullanıcı isteği). Bir beşin maç başı toplam top çalması
  // gerçek ilk beşlerin üst çeyreğindeyse ve rakibin toplam top kaybı da üst çeyrekteyse çalıcılar rakibi cezalandırır:
  // baskı = (çalma − barem) + (rakibin kaybı − barem); +1 + 1,5 × baskı güç (en çok 5).
  function calmaBaremi() { const K = kural(); return { st: K.st[0][0], tk: K.tk[0][0], ts: K.ts[0][0], tsAlt: K.tsAlt[0][0], as: K.as[0][0] }; } // kural tablosunun 1. basamakları
  // beşin gerçek şut yüzdesi (TS%, yüzde): toplam sayı / toplam 2 × (şut + 0,44 × serbest atış); oyuncunun ts'inden
  function besTS(os) { let sy = 0, h = 0; os.forEach((o) => { if (o && o.ts > 0) { sy += o.sy; h += o.sy / o.ts; } }); return h ? 100 * sy / h : 0; }
  // Efektif şut baremi (ekranda "Efektif şut"; 2026-11-19, kullanıcı: "diğer baremler kadar etki etmesin"): üst çeyreğin üstü artı, altı sıfır.
  // Gerçek ilk beşlerde güç sabitken 1 TS puanı ~1,2 güce denk; oyunda daha küçük tutuldu: +0,5 + 0,5 × fark, en çok +2.
  // Efektif şut (Sıcak eller / Soğuk eller): ±1'den başlar, her şut yüzdesi puanında ±0,5, en çok ±3 (2026-11-29, kullanıcıyla;
  // önce ±0,5…±1,5). Gerçek ilk beşlerde VP sabitken şut yüzdesi galibiyete kuralın eski puanının ~2-3,5 katı etki ediyor.
  function isabetArtisi(ts, barem) { const f = Math.max(0, ts - barem); return { guc: Math.min(3, 1 + 0.5 * f), oran: Math.min(0.012, 0.003 + 0.003 * f) }; }
  // Asist baremi: +1'den başlar, fazla her asist +0,5, en çok +2,5 (2026-11-20 kullanıcı; önce en çok +3)
  function asistArtisi(as, barem) { const f = Math.max(0, as - barem); return { guc: Math.min(2.5, 1 + 0.5 * f), oran: Math.min(0.01, 0.003 + 0.0015 * f) }; }
  function calmaArtisi(st, barem) { // baremin üstündeki beşe güç artısı
    const f = Math.max(0, st - barem);
    return { guc: Math.min(4, 1 + 1.5 * f), tov: Math.min(0.03, 0.008 + 0.008 * f) };
  }
  function calmaBaskisi() { // [0'ın baskısı, 1'in baskısı] ya da null
    const b = calmaBaremi(), top = (t, k) => t.bes.reduce((x, p) => x + ((p && p.o[k]) || 0), 0);
    return [0, 1].map((kim) => {
      const ben = S.taraflar[kim], rakip = S.taraflar[1 - kim];
      const st = top(ben, "st"), tk = top(rakip, "tk");
      if (st < b.st || tk < b.tk) return null;
      const baski = (st - b.st) + (tk - b.tk);
      return { kim: kim, st: st, tk: tk, barem: b, guc: Math.min(5, 1 + 1.5 * baski), tov: Math.min(0.04, 0.01 + 0.01 * baski) };
    });
  }


  // ---- Klasik simülasyon (2026-11-17 sistemi: güç + galibiyet eğrisi; asist ve ribaund kuralı beşin toplamından) ----
  function hesapK(taraf) {
    const yerler = yerlerOf(taraf);
    const satirlar = taraf.bes.map((p, i) => {
      const uyum = uyumCarpan(p.o, yerler[i]);
      return { p: p, yer: yerler[i], uyum: uyum, guc: p.o.g * uyum, kayip: p.o.g * (1 - uyum) };
    });
    const k = klasikDeger(taraf.bes.map((p) => p.o), satirlar.map((x) => x.uyum), taraf.bes.map((p) => p.t));
    return { satirlar: satirlar, etkiler: k.etkiler, R: k.R, p: 1 / (1 + Math.exp(-(k.R - egriOrta()) / egriOlcek())) };
  }
  // beşin klasik gücü: oyuncu güçleri × mevki uyumu + eksenler + uyum kuralları + rol eksikliği + top kullanımı
  // Kadro kimyası (2026-11-20, kullanıcı): istatistiğe bakmayan küçük gizli uyum artıları; eksisi yok.
  // Yalnız kurulan beşlere işler (takimlar verilince); gerçek takımlar ve eğri bunlarsız.
  // Kulüp ruhu: aynı kulübün farklı sezonlarından üç seçim (forma ortak, birlikte oynamamış olabilirler).
  // Eski takım arkadaşları: üç oyuncu kariyerlerinin bir sezonunda aynı kadroda oynamış (hangi takımdan seçildikleri fark etmez).
  const sezonOnbellek = {};
  function sezonSayisi(k) { // oyuncunun ligde oynadığı farklı sezon sayısı
    const lig = S.veri.lig;
    if (!sezonOnbellek[lig]) { const m = {}; S.veri.takimlar.forEach((t) => t.oyuncular.forEach((o) => { (m[o.k] = m[o.k] || new Set()).add(t.sezon); })); sezonOnbellek[lig] = m; }
    return sezonOnbellek[lig][k] ? sezonOnbellek[lig][k].size : 0;
  }
  const ilkBesOnbellek = {};
  function ilkBesSet(id) { // takım-sezonun ilk beşi (en çok süre alan 5) oyuncu kimlikleri
    const lig = S.veri.lig;
    if (!ilkBesOnbellek[lig]) { const m = {}; S.veri.takimlar.forEach((t) => { m[t.id] = new Set(gercekIlkBes(t).map((o) => o.k)); }); ilkBesOnbellek[lig] = m; }
    return ilkBesOnbellek[lig][id] || new Set();
  }
  const kariyerOnbellek = {};
  function kariyer(k) { // oyuncu kimliği → oynadığı takım-sezonlar
    const lig = S.veri.lig;
    if (!kariyerOnbellek[lig]) { const m = {}; S.veri.takimlar.forEach((t) => t.oyuncular.forEach((o) => { (m[o.k] = m[o.k] || []).push(t.id); })); kariyerOnbellek[lig] = m; }
    return kariyerOnbellek[lig][k] || [];
  }
  const takimSiraOnbellek = {};
  function takimSirasi(id) {
    const lig = S.veri.lig;
    if (!takimSiraOnbellek[lig]) { const m = {}; S.veri.takimlar.forEach((t) => { m[t.id] = t.sira; }); takimSiraOnbellek[lig] = m; }
    return takimSiraOnbellek[lig][id];
  }
  // basamak (0-3): x eşiklerin kaçını geçiyor (üst: ≥, alt: <, aşırı: >)
  const EPS = 1e-9;
  function basUst(x, e) { return e.filter((v) => x >= v - EPS).length; }
  function basAlt(x, e) { return e.filter((v) => x < v - EPS).length; }
  function basAsiri(x, e) { return e.filter((v) => x > v + EPS).length; }
  function virgul1(x) { return (Math.round(x * 10) / 10).toFixed(1).replace(".", ","); }
  // basamak noktaları (2026-11-30): çipin içinde küçük ●●○; yer kaplamasın diye yazı yok, tek basamaklı kuralda nokta yok
  function nokta(b, bn) { return b && bn > 1 ? '<i class="bas" title="' + b + ". basamak (" + bn + ' basamaktan)">' + "●".repeat(b) + "○".repeat(bn - b) + "</i>" : ""; }
  // Beş dal: { ad, toplam, basamak, basamak sayısı, kural }; kurallar da seçim panosu da buradan okur
  const DALLAR = [["Ribaund", "rb", "rbArti", "ribaundu"], ["Blok", "bl", "bl", "bloğu"], ["Top çalma", "st", "st", "top çalması"], ["Asist", "as", "as", "asisti"], ["Üçlük", "u3", "uc", "üçlüğü"]];
  const DAL_KISA = { "Ribaund": "rb", "Blok": "blk", "Top çalma": "tç", "Asist": "as", "Üçlük": "3lük" };
  function dallar(os) {
    const K = kural();
    return DALLAR.map(([ad, alan, k, iyelik]) => { const x = os.reduce((a, o) => a + (o[alan] || 0), 0); return { ad: ad, x: x, b: basUst(x, K[k][0]), bn: K[k][0].length, kural: K[k], iyelik: iyelik }; });
  }
  function yeterliDallar(os) { const e = kural().denge[0]; return dallar(os).filter((x, i) => x.x >= e[i] - EPS).map((x) => x.ad); } // Dengeli beş için yeten dalların adları
  // Beşin bütün artı / eksileri (kural tablosundan). Her biri: ad, açıklama, puan (d), basamak (b, bn), sağlayan oyuncular (kim).
  function kurallar(os, takimlar, gercek) {
    const K = kural(), c = [], top = (k) => os.reduce((a, o) => a + (o[k] || 0), 0);
    const ek = (ad, b, tablo, isaret, aciklama, x) => { if (b > 0) c.push(Object.assign({ ad: ad, d: isaret * tablo[1][b - 1], b: b, bn: tablo[0].length, aciklama: aciklama }, x || {})); };
    // şut
    const ts = besTS(os);
    ek("Sıcak eller", basUst(ts, K.ts[0]), K.ts, 1, "beşin şut yüzdesi %" + virgul1(ts));
    if (ts > 0) ek("Soğuk eller", basAlt(ts, K.tsAlt[0]), K.tsAlt, -1, "beşin şut yüzdesi %" + virgul1(ts));
    const sd = top("sd");
    if (sd > 0) {
      const ft = 100 * top("sa") / sd;
      ek("Çizgi sağlam", basUst(ft, K.ft[0]), K.ft, 1, "beşin serbest atışı %" + Math.round(ft));
      ek("Çizgide titrek", basAlt(ft, K.ftAlt[0]), K.ftAlt, -1, "beşin serbest atışı %" + Math.round(ft));
    }
    // üçlük
    const u3 = os.map((o) => o.u3 || 0), sirali = u3.slice().sort((a, b) => b - a), sutor = u3.map((x, i) => (x >= K.dis - EPS ? i : -1)).filter((i) => i >= 0);
    const dis = sirali.length === 5 && sirali[3] >= K.dis - EPS ? 1 + (sirali[4] >= 0.5 - EPS ? 1 : 0) + (sirali[4] >= K.dis - EPS ? 1 : 0) : 0;
    if (dis) c.push({ ad: "Dış şut bol", d: DIS_PUAN[dis - 1], b: dis, bn: 3, kim: sutor,
      aciklama: dis === 3 ? "beşi de maç başı ≥" + virgul1(K.dis) + " üçlük atıyor" : sutor.length + " oyuncu maç başı ≥" + virgul1(K.dis) + " üçlük atıyor" + (dis === 2 ? ", beşinci de atıyor" : "") });
    else ek("Şutör yok", basAlt(sirali[0] || 0, K.sutor[0]), K.sutor, -1, "en iyi üçlükçü maç başı " + virgul1(sirali[0] || 0) + " üçlük"); // Dış şut bol tutarsa düşer (2026-11-30: ikisi bir arada çelişiyordu)
    const uzun = os.map((o, i) => (o.uz ? i : -1)).filter((i) => i >= 0);
    // Boyalı alan kalabalık (2026-12-10, kullanıcı): en az 2 uzun (mevki 4-5), her biri maç başı K.boyali'den az üçlük (0,5);
    // basamak üçlük atmayan uzun sayısından: 2 uzun −2,5, 3 uzun −4, 4+ uzun −5 (2026-12-25'e kadar −2/−3/−4; gerçekte her üçlüksüz uzun takıma zarar veriyor)
    const uzYok = uzun.filter((i) => u3[i] < K.boyali - EPS);
    if (uzYok.length >= 2) { const b = Math.min(uzYok.length - 1, 3);
      c.push({ ad: "Boyalı alan kalabalık", d: -P_BOYALI[b - 1], b: b, bn: 3, kim: uzYok, aciklama: uzYok.length + " uzun (mevki 4-5) maç başı " + virgul1(K.boyali) + "'ten az üçlük atıyor" }); }
    // ribaund ve pota
    ek("İkinci şans", basUst(top("hr"), K.hr[0]), K.hr, 1, "beşin hücum ribaundu " + virgul1(top("hr")));
    const bl = os.map((o) => o.bl || 0), blM = Math.max.apply(null, bl);
    ek("Pota boş", basAlt(blM, K.potaBos[0]), K.potaBos, -1, "en iyi blokçu maç başı " + virgul1(blM) + " blok");
    ek("Ribaund alan yok", basAlt(top("rb"), K.rb[0]), K.rb, -1, "beşin ribaundu " + virgul1(top("rb")));
    // pas ve top
    const as = top("as");
    ek("Top paylaşımı zayıf", basAlt(as, K.asAlt[0]), K.asAlt, -1, "beşin asisti " + virgul1(as));
    ek("Top kaybı baremi", basUst(top("tk"), K.tk[0]), K.tk, -1, "beşin top kaybı " + virgul1(top("tk")));
    const kul = top("kul");
    // "Top yetmiyor" 2026-12-15 kaldırıldı (kullanıcı): top kullanımı artık oyuncu gücünün içinde (veri/isle.py KUL_GUC_LIG: BSL 0,5 · TBL 0,75, güvenle çarpılınca düzenli oyuncuda 0,39 · 0,59; 2026-12-18 ölçümü)
    if (kul > 0) {
      const kk = os.map((o) => o.kul || 0), enK = kk.indexOf(Math.max.apply(null, kk)), pay = 100 * kk[enK] / kul;
      ek("Topu tek kişi tutuyor", basAsiri(pay, K.tekKisi[0]), K.tekKisi, -1, "en çok top kullananın beşteki payı %" + Math.round(pay), { kim: [enK] });
    }
    // beş dal (2026-12-25)
    dallar(os).forEach((x) => ek(x.ad + " baremi", x.b, x.kural, 1, "beşin " + x.iyelik + " " + virgul1(x.x)));
    // Dengeli beş (2026-12-25): beş daldan en az 3'ünde yeterli toplam; basamak dal sayısından (3 / 4 / 5)
    const yeter = yeterliDallar(os);
    ek("Dengeli beş", yeter.length - 2, [[3, 4, 5], K.denge[1]], 1, "beş dalın " + ["", "", "", "3'ünde", "4'ünde", "5'inde de"][yeter.length] + " yeterli: " + yeter.join(", ").toLocaleLowerCase("tr"));
    // takım
    ek("Faul sorunu", basUst(top("fl"), K.fl[0]), K.fl, -1, "beşin maç başı faulü " + virgul1(top("fl")));
    // Rotasyon (2026-11-30, kullanıcı): en az 2 oyuncu 20 dakikanın altındaysa; tek oyuncuda yok. Basamak ikinci en az oynayanın dakikasından.
    // 2026-12-10 kullanıcı: ilk basamak BSL 20 → 20,5, TBL 20 → 21 dakika (sayaçta BSL %4,1, TBL %1,8 görülüyordu).
    // 2026-12-18 (kullanıcı): TBL'de kaldırıldı, çift ceza: güç maç başı istatistikten geldiği için az dakika oynayan oyuncu güçte zaten
    //   eksik değerleniyor; gerçek ilk beşlerde Rotasyonlu beşler aynı güçte daha ÇOK kazanıyordu (+2,5, dakika sabitken +1,35). BSL'de duruyor.
    const dk = os.map((o, i) => [o.dk || 99, i]).sort((x, y) => x[0] - y[0]), dk2 = dk.length > 1 ? dk[1][0] : 99;
    if (K.dk) ek("Rotasyon oyuncuları", basAlt(dk2, K.dk[0]), K.dk, -1, "en az 2 oyuncu maç başı " + virgul1(K.dk[0][0]) + " dakikadan az oynamış (" + virgul1(dk[0][0]) + " ve " + virgul1(dk2) + ")", { kim: [dk[0][1], dk[1] ? dk[1][1] : dk[0][1]] });
    if (takimlar) kimya(os, takimlar, gercek, K).forEach((x) => c.push(x));
    return c;
  }
  // Kadro kimyası ve takım kuralları (takımlar biliniyorsa). Gerçek takımda Kazanan kültürü ve Eski takım arkadaşları sayılmaz.
  // Kulüp ruhu: aynı kulübün farklı sezonlarından oyuncular. Eski takım arkadaşları: kariyerlerinin bir sezonunda aynı kadroda.
  function kimya(os, takimlar, gercek, K) {
    const c = [];
    const tr = os.map((o, i) => (o.tr ? i : -1)).filter((i) => i >= 0);
    if (S.veri.lig === "tbl") { // TBL: herkes zaten en az 3 Türk alıyor; omurga = 3 Türk de kendi takımında ilk beşte ve maç başı ≥25,5 dk
      // (2026-12-10 kullanıcı: dakika şartı eklendi; sayaçta şartsız hâli TBL beşlerinin %51'inde tutuyordu, tahmin ~%16)
      const ilk = tr.filter((i) => takimlar[i] && ilkBesSet(takimlar[i].id).has(os[i].k) && (os[i].dk || 0) >= K.omurgaDk - EPS);
      // 2026-12-18 (kullanıcı): 4 Türk olursa ilk beş ve dakika şartı aranmadan tutar
      if (tr.length >= 4) c.push({ ad: "Yerli omurga", aciklama: "beşte " + tr.length + " Türk oyuncu", d: K.omurga, kim: tr });
      else if (ilk.length >= 3) c.push({ ad: "Yerli omurga", aciklama: "en az 3 Türk, hepsi kendi takımında ilk beşte ve maç başı ≥" + virgul1(K.omurgaDk) + " dk", d: K.omurga, kim: ilk });
    } else if (tr.length >= 2) c.push({ ad: "Yerli omurga", aciklama: "en az 2 Türk oyuncu", d: K.omurga, kim: tr });
    // Balkan (2026-11-27, kullanıcı): yabancılardan en az 2'si eski Yugoslavya, Yunanistan, Bulgaristan, Arnavutluk ya da Romanya'dan
    const balkan = os.map((o, i) => (!o.tr && BALKAN.indexOf(o.ulke) >= 0 ? i : -1)).filter((i) => i >= 0);
    if (balkan.length >= 2) c.push({ ad: "Balkan", aciklama: "Balkan ülkelerinden en az 2 yabancı", d: K.balkan, kim: balkan });
    const yildiz = os.reduce((a, o, i) => ((o.vp || 0) > (os[a].vp || 0) ? i : a), 0);
    if (os[yildiz].tr) c.push({ ad: "Yerli yıldız", aciklama: "beşin en yüksek VP'li oyuncusu Türk", d: K.yildiz, kim: [yildiz] });
    const em = K.emektar[0].map((sz) => os.map((o, i) => (o.k && sezonSayisi(o.k) >= sz ? i : -1)).filter((i) => i >= 0)), emB = em.filter((x) => x.length >= 2).length;
    if (emB) c.push({ ad: "Lig emektarı", aciklama: "en az 2 oyuncu ligde " + K.emektar[0][emB - 1] + "+ sezon oynamış", d: K.emektar[1][emB - 1], b: emB, bn: 3, kim: em[emB - 1] });
    if (!gercek) {
      const ust3 = takimlar.map((t, i) => (t && (takimSirasi(t.id) || 99) <= 3 ? i : -1)).filter((i) => i >= 0), ust2 = ust3.filter((i) => takimSirasi(takimlar[i].id) <= 2);
      const kz = ust2.length >= 2 ? 2 : ust3.length >= 2 ? 1 : 0;
      if (kz) c.push({ ad: "Kazanan kültürü", aciklama: "en az 2 oyuncu o sezon ligi ilk " + (kz === 2 ? 2 : 3) + "'te bitiren takımlardan", d: K.kazanan[kz - 1], b: kz, bn: 2, kim: kz === 2 ? ust2 : ust3, takimli: true });
    }
    if (gercek || S.kaynak !== "sabit") { // tek takım-sezon havuzunda herkes zaten aynı kadrodan
      const kulup = {};
      takimlar.forEach((t, i) => { if (t && t.kulup) (kulup[t.kulup] = kulup[t.kulup] || []).push(i); });
      const kgler = Object.values(kulup).filter((l) => l.length >= 2 && new Set(l.map((i) => takimlar[i].id)).size >= 2).sort((a, b) => b.length - a.length), kg = kgler[0];
      // kulüp modunda beşin hepsi zaten aynı kulübün sezonlarından gelir, kural kendiliğinden en üst basamaktan tutardı (+3 BSL,
      // +2 TBL): tek takım-sezondaki gibi sayılmaz (2026-12-04 kullanıcı). Gerçek takımlarda zaten tutmaz (beşi tek sezondan).
      if (K.ikiCift && !S.kulup && kg && kg.length === 2 && kgler[1]) c.push({ ad: "Kulüp ruhu", aciklama: "iki ayrı kulübün farklı sezonlarından ikişer oyuncu", d: K.kulup[1], b: 2, bn: 3, kim: kg.concat(kgler[1]), takimli: true });
      else if (kg && !(S.kulup && !gercek)) { const b = Math.min(3, kg.length - 1); c.push({ ad: "Kulüp ruhu", aciklama: "aynı kulübün farklı sezonlarından " + kg.length + " oyuncu", d: K.kulup[b - 1], b: b, bn: 3, kim: kg, sezonlu: true }); }
      if (!gercek) {
        const birlikte = {};
        os.forEach((o, i) => { if (o.k) new Set(kariyer(o.k)).forEach((id) => { (birlikte[id] = birlikte[id] || []).push(i); }); });
        const bgler = Object.keys(birlikte).filter((id) => birlikte[id].length >= 2).sort((a, b) => birlikte[b].length - birlikte[a].length), bg = bgler[0];
        let cift = null; // ortak oyuncusu olmayan iki çift
        if (K.ikiCift && bg && birlikte[bg].length === 2) bgler.some((x, i) => bgler.slice(i + 1).some((y) => !birlikte[x].some((k) => birlikte[y].indexOf(k) >= 0) && (cift = [x, y])));
        if (cift) c.push({ ad: "Eski takım arkadaşları", aciklama: "iki ayrı çift, her biri kariyerlerinin bir sezonunda aynı kadroda oynamış", d: K.eski[1], b: 2, bn: 3, kim: birlikte[cift[0]].concat(birlikte[cift[1]]), takim: cift[0], takim2: cift[1] });
        else if (bg) { const m = birlikte[bg].length, b = Math.min(3, m - 1);
          c.push({ ad: "Eski takım arkadaşları", aciklama: m + " oyuncu kariyerlerinin bir sezonunda aynı kadroda oynamış", d: K.eski[b - 1], b: b, bn: 3, kim: birlikte[bg], takim: bg }); }
      }
    }
    return c.map((x) => Object.assign({ uyum: true }, x));
  }
  const ETKI_BASLIK = ["Hücum", "Savunma", "Takım uyumu"];
  const ETKI_GRUP = { "Asist baremi": "Hücum", "Top paylaşımı zayıf": "Hücum", "Top kaybı baremi": "Hücum", "Top yetmiyor": "Hücum", "Topu tek kişi tutuyor": "Hücum",
    "Şut yaratan yok": "Hücum", "Dış şut bol": "Hücum", "Şutör yok": "Hücum", "Boyalı alan kalabalık": "Hücum", "Ribaund baremi": "Savunma", "Blok baremi": "Savunma", "Üçlük baremi": "Hücum",
    "Sıcak eller": "Hücum", "Soğuk eller": "Hücum", "Çizgi sağlam": "Hücum", "Çizgide titrek": "Hücum", "İkinci şans": "Hücum", "Faul sorunu": "Savunma",
    "Top çalma baremi": "Savunma", "Ribaund alan yok": "Savunma", "Pota koruyucu var": "Savunma", "Pota boş": "Savunma" };
  function etkiBasligi(e) { return ETKI_GRUP[e.ad] || "Takım uyumu"; }
  function klasikDeger(os, uyumlar, takimlar, gercek) { // gercek: gerçek bir takım-sezonun kendi ilk beşi
    const etkiler = kurallar(os, takimlar, gercek);
    return { etkiler: etkiler, R: os.reduce((a, o, i) => a + o.g * uyumlar[i], 0) + etkiler.reduce((a, e) => a + e.d, 0) };
  }
  // ---- gerçek eğri (2026-11-29, tek terazi) ----
  // Biten sezonların gerçek takımları (en az 10 maç): ilk beşleri (en çok süre alan 5) bütün kurallarla, kendi kimyalarıyla hesaplanır.
  // Güçler ve galibiyet oranları ayrı ayrı sıralanıp k. en güçlü k. en yüksek oranla eşlenir (güç ölçümündeki gürültü eğimi
  // düzleştirmesin), p = 1 / (1 + e^(−(güç − orta) / ölçek)) en küçük kareyle uydurulur. Kural eklenince kendiliğinden yenilenir.
  function gercekIlkBes(t) { return t.oyuncular.slice().sort((a, b) => b.dk * b.mac - a.dk * a.mac || a.k - b.k).slice(0, 5); }
  function gercekGuc(t) { return klasikDeger(gercekIlkBes(t), [1, 1, 1, 1, 1], [t, t, t, t, t], true).R; }
  const egriOnbellek = {};
  function gercekEgri() {
    const lig = S.veri.lig;
    if (egriOnbellek[lig]) return egriOnbellek[lig];
    const R = [], w = [];
    S.veri.takimlar.forEach((t) => {
      if (t.devam || !t.gercek) return;
      const x = t.gercek.split("-").map(Number);
      if (x[0] + x[1] < 10) return;
      R.push(Math.round(gercekGuc(t) * 1e6) / 1e6); w.push(x[0] / (x[0] + x[1]));
    });
    R.sort((a, b) => a - b); w.sort((a, b) => a - b);
    const hata = (o, s) => { let h = 0; for (let i = 0; i < R.length; i++) { const f = w[i] - 1 / (1 + Math.exp(-(R[i] - o) / s)); h += f * f; } return h; };
    let en = null;
    const tara = (o0, o1, s0, s1, adim) => {
      for (let i = 0; o0 + i * adim <= o1 + 1e-9; i++) for (let j = 0; s0 + j * adim <= s1 + 1e-9; j++) {
        const o = o0 + i * adim, s = s0 + j * adim, h = hata(o, s);
        if (!en || h < en.h) en = { h: h, o: o, s: s };
      }
    };
    tara(Math.floor(R[0]), Math.ceil(R[R.length - 1]), 4, 40, 1);
    let e = en; tara(e.o - 1, e.o + 1, Math.max(1, e.s - 1), e.s + 1, 0.1);
    e = en; tara(e.o - 0.1, e.o + 0.1, Math.max(1, e.s - 0.1), e.s + 0.1, 0.01);
    return (egriOnbellek[lig] = { orta: Math.round(en.o * 100) / 100, olcek: Math.round(en.s * 100) / 100 });
  }

  // Skor (2026-11-29, kullanıcı: "skorlar gerçekçi görünsün"): sayı farkı, ortalaması maç başı olasılıktan gelen ve sapması 12,7
  // olan normal dağılımdan, maçın sonucuna (galibiyet / yenilgi) göre çekilir. Böylece favori çoğu zaman rahat kazanır,
  // kaybettiğinde çoğunlukla yakın kaybeder. Toplam sayı 2 × 79 ± 14. Ortalamalar TBF puan tablolarından: takım başı 79,5 (BSL) /
  // 78,8 (TBL); sayı farkından galibiyete sapma 12,8 / 12,6. 3 sayıdan az farklı maçların bir kısmı uzatmaya gider (gerçekte ~%5).
  const SKOR = { sapma: 12.7, ort: 79, topSapma: 14, uzatma: 0.35 };
  function normTers(p) { // standart normalin ters dağılım fonksiyonu (Acklam)
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    const kuyruk = (q) => (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    if (p < 0.02425) return kuyruk(Math.sqrt(-2 * Math.log(p)));
    if (p > 0.97575) return -kuyruk(Math.sqrt(-2 * Math.log(1 - p)));
    const q = p - 0.5, r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  function normDag(x) { // standart normalin dağılım fonksiyonu (Abramowitz-Stegun 7.1.26)
    const z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.3275911 * z);
    const e = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
    return x >= 0 ? 0.5 * (1 + e) : 0.5 * (1 - e);
  }
  const sinirla = (u) => Math.min(1 - 1e-9, Math.max(1e-9, u));
  function macUret(rng, p, g) {
    const s = SKOR.sapma, mu = s * normTers(Math.min(0.999999, Math.max(0.000001, p))), c = normDag(-mu / s); // c: yenilme olasılığı
    let fark = Math.round(mu + s * normTers(sinirla(g ? c + rng() * (1 - c) : rng() * c)));
    fark = g ? Math.max(1, fark) : Math.min(-1, fark);
    let top = 2 * SKOR.ort + SKOR.topSapma * normTers(sinirla(rng())), uz = 0;
    if (Math.abs(fark) <= 3 && rng() < SKOR.uzatma) { uz = 1; top += 16 + rng() * 10; }
    top = Math.max(110, Math.round(top));
    if ((top + fark) % 2) top++; // iki skor da tam sayı
    const biz = (top + fark) / 2;
    return { g: g, biz: biz, onlar: biz - fark, uz: uz };
  }
  // Her maç ekrandaki olasılıkla oynanır (2026-11-29, kullanıcı: "gerçekte olan görülsün"). Önceden maçtan maça gürültü
  // ekleniyordu ve olasılığı gizlice 1-2 puan aşağı çekiyordu (ekranda %80, gerçekte %78).
  // Seri etkisi (2026-12-10, kullanıcı): üst üste 2. galibiyetten sonra sıradaki maçın ihtimali +1 puan, 3.'den sonra +2,
  // 4 ve fazlasında +3; yenilgide aynı şekilde −1 … −3. Tek galibiyet ya da yenilgi etkilemez. Normal sezonda ve play-off'ta;
  // seri normal sezondan play-off'a taşınır. Dengeye dokunulmadı (kullanıcı: "olduğu gibi bırak").
  const SERI = { bas: 2, adim: 0.01, tavan: 3 };
  function seriEtkisi(seri) { // seri: +n üst üste n galibiyet, −n üst üste n yenilgi
    const n = Math.abs(seri || 0); if (n < SERI.bas) return 0;
    return Math.sign(seri) * SERI.adim * Math.min(n - SERI.bas + 1, SERI.tavan);
  }
  function seriIlerlet(seri, g) { return g ? (seri > 0 ? seri + 1 : 1) : (seri < 0 ? seri - 1 : -1); }
  function ihtimalSinirla(p) { return Math.min(0.999, Math.max(0.001, p)); }
  function simuleK(taraf, h) {
    const rng = mulberry(hash(tarafTohumu(taraf))), sonuc = [];
    let seri = 0;
    for (let i = 0; i < S.veri.mac; i++) {
      const ek = seriEtkisi(seri), p = ihtimalSinirla(h.p + ek), g = rng() < p;
      sonuc.push(Object.assign(macUret(rng, p, g), { p: p, seriEk: ek, sira: i }));
      seri = seriIlerlet(seri, g);
    }
    return sonuc;
  }
  function seriK(hA, hB) { // 7 maçlık seri, 4 alan kazanır
    const rng = mulberry(hash(tarafTohumu(S.taraflar[0]) + "#" + tarafTohumu(S.taraflar[1])));
    const baski = calmaBaskisi(), ek = baski.reduce((x, b) => x + (b ? (b.kim === 0 ? 1 : -1) * b.guc : 0), 0);
    const p = 1 / (1 + Math.exp(-(hA.R - hB.R + ek) / egriOlcek()));
    let a = 0, b = 0, sa = 0; const maclar = []; // sa: A'nın serisi (B'ninki tersi)
    while (a < 4 && b < 4) {
      const pm = ihtimalSinirla(p + seriEtkisi(sa) - seriEtkisi(-sa)), g = rng() < pm;
      if (g) a++; else b++;
      maclar.push(macUret(rng, pm, g));
      sa = seriIlerlet(sa, g);
    }
    return { a: a, b: b, p: p, maclar: maclar, baski: baski };
  }
  function enIyiSecimK(h) { const e = h.satirlar.slice().sort((a, b) => b.guc - a.guc)[0]; return e.p.o.ad + " · " + e.p.t.ad + " " + e.p.t.sezon + " (güç " + e.guc.toFixed(1) + ")"; }
  function enZayifK(h) {
    const adaylar = h.etkiler.filter((e) => e.d < 0 && !e.sinir).map((e) => ({ metin: e.ad + " (" + e.aciklama + ")", d: e.d }));
    h.satirlar.forEach((s) => { if (s.uyum < 1) adaylar.push({ metin: s.p.o.ad + " mevkisi dışında (" + mevkiYaz(s.p.o) + " → " + yerAdi(s.yer) + ")", d: -s.kayip }); });
    if (adaylar.length) { adaylar.sort((a, b) => a.d - b.d); return adaylar[0].metin + " · " + adaylar[0].d.toFixed(1); }
    const z = h.satirlar.slice().sort((a, b) => a.guc - b.guc)[0];
    return "Belirgin bir eksik yok; en zayıf halka " + z.p.o.ad + " (güç " + z.guc.toFixed(1) + ")";
  }

  // Maç motoru 2026-11-20'de kaldırıldı (kullanıcı); kalan kodu ve verisi 2026-12-04'te silindi (açılış hızlansın)
  function hesap(t) { return hesapK(t); }
  function simule(t, h) { return simuleK(t, h); }
  function ligModu() { return S.format === "lig"; }
  // iki lig takımı arasında maç (A evinde): güç farkından eğriyle
  function ligMaci(A, B, rng) {
    const p = ihtimalSinirla(1 / (1 + Math.exp(-(A.R - B.R) / egriOlcek())) + seriEtkisi(A.seri) - seriEtkisi(B.seri)), g = rng() < p, m = macUret(rng, p, g);
    return { as: m.biz, bs: m.onlar, p: p, uz: m.uz };
  }
  // Play-off (lig modunda): ilk 8; çeyrek ve yarı final 5 maç (3 alan), final 7 maç (4 alan); üst sıradaki 2-2-1 / 2-2-1-1-1 evinde
  function playoff(tablo, rng) {
    const ilk8 = tablo.slice(0, 8), turlar = [];
    let eslesme = [[0, 7], [3, 4], [1, 6], [2, 5]].map(([a, b]) => [ilk8[a], ilk8[b]]);
    [["Çeyrek final", 3, [1, 1, 0, 0, 1]], ["Yarı final", 3, [1, 1, 0, 0, 1]], ["Final", 4, [1, 1, 0, 0, 1, 0, 1]]].forEach(([ad, hedef, evler]) => {
      const seriler = eslesme.map(([U, A]) => { // U: üst sıra
        let u = 0, a = 0; const maclar = [];
        while (u < hedef && a < hedef) {
          const evU = evler[maclar.length], m = evU ? ligMaci(U, A, rng) : ligMaci(A, U, rng);
          let us = evU ? m.as : m.bs, as = evU ? m.bs : m.as;
          // 2026-11-26 kullanıcı: normal sezonu kayıpsız bitiren şampiyon olur; play-off oynanmış görünür, her maçı kazanır
          if ((U.kusursuz && us < as) || (A.kusursuz && as < us)) { const x = us; us = as; as = x; }
          if (us > as) u++; else a++;
          if (U.biz) U.seri = seriIlerlet(U.seri, us > as);
          if (A.biz) A.seri = seriIlerlet(A.seri, as > us);
          maclar.push(us + "-" + as);
        }
        return { ust: U, alt: A, u: u, a: a, kazanan: u > a ? U : A, kaybeden: u > a ? A : U, maclar: maclar };
      });
      seriler.forEach((x) => { x.kaybeden.elendi = ad; });
      turlar.push({ ad: ad, seriler: seriler });
      eslesme = [];
      for (let i = 0; i + 1 < seriler.length; i += 2) {
        const k1 = seriler[i].kazanan, k2 = seriler[i + 1].kazanan;
        eslesme.push(tablo.indexOf(k1) < tablo.indexOf(k2) ? [k1, k2] : [k2, k1]);
      }
    });
    const sampiyon = turlar[2].seriler[0].kazanan; sampiyon.sampiyon = true;
    return { turlar: turlar, sampiyon: sampiyon };
  }
  function ligKazanani(sonuclar) { return ligSiralama(sonuclar)[0]; } // daha ileri giden; eşitse normal sezonu iyi olan
  function ligSiralama(sonuclar) { // grup için N kişiye açıldı (2026-12-11); eşitlikte önceki taraf önde (iki kişide eski kuralın aynısı)
    return sonuclar.map((r, j) => j).sort((x, y) => (sonuclar[y].lig.deger - sonuclar[x].lig.deger) || (sonuclar[y].g - sonuclar[x].g) || (x - y));
  }
  function ligDurumu(x, tablo) { // kurulan beşin lig sonucu: sözü ve sıralama değeri (yüksek iyi)
    const sira = tablo.indexOf(x) + 1;
    if (x.sampiyon) return { soz: "Şampiyon!", deger: 100 };
    if (x.elendi === "Final") return { soz: "Finalde kaybetti", deger: 90 };
    if (x.elendi === "Yarı final") return { soz: "Yarı finalde elendi", deger: 80 };
    if (x.elendi === "Çeyrek final") return { soz: "Çeyrek finalde elendi", deger: 70 };
    return { soz: "Play-off'a kalamadı (" + sira + ".)", deger: 50 - sira };
  }
  // ---- tek lig (2026-11-19, kullanıcı): kurulan beş(ler) + gerçek takımlar aynı ligde, çift devreli; BSL 16, TBL 17 takım ----
  // Tarihî lig (2026-11-19, kullanıcı): tablodaki her sırada o sırayı gerçekten almış bir takım-sezon (kulüp tekrar etmez).
  // Kurulan beş(ler) bu takımlarla ikişer maç yapar; sırası galibiyet oranına göre, gerçek liglerde o oranın tipik geldiği
  // sıradır. Kalan sıralar gerçek sıralarıyla dolar; onların galibiyet-mağlubiyeti gerçek kayıt değil, o sıranın tipik
  // oranından ve sıralamayla tutarlı üretilir (averaj gerçek). Play-off ilk 8 arasında gerçek güçlerle oynanır.
  function ligSezonu(hesaplar) {
    const V = S.veri, N = V.mac, T = N / 2 + 1, rng = mulberry(hash(S.tohum + "|lig|" + S.taraflar.map(tarafTohumu).join("#")));
    const oran = (t) => { const x = t.gercek.split("-").map(Number); return x[0] / (x[0] + x[1]); };
    const sirada = {}, tipik = {};
    V.takimlar.forEach((t, i) => { if (t.sira && t.gercek && !t.devam) (sirada[t.sira] = sirada[t.sira] || []).push(i); }); // devam eden sezonun sırası henüz kesin değil
    for (let r = 1; r <= T; r++) { const v = (sirada[r] || []).map((i) => oran(V.takimlar[i])).sort((a, b) => a - b); tipik[r] = v.length ? v[v.length >> 1] : 0; }
    // her sıra için bir aday
    const kulup = {}, aday = {};
    for (let r = 1; r <= T; r++) {
      const tum = sirada[r] || sirada[Math.max(1, r - 1)] || [], uygun = tum.filter((i) => !kulup[V.takimlar[i].kulup]), l = uygun.length ? uygun : tum;
      const i = l[Math.floor(rng() * l.length)], t = V.takimlar[i];
      kulup[t.kulup] = 1;
      aday[r] = { ad: t.ad, sezon: t.sezon, logo: t.logo, t: t, gercekSira: r, R: gercekGuc(t) }; // tek terazi: bütün kurallarla
    }
    const biz = S.taraflar.map((t, j) => ({ ad: t.ad, sezon: "", logo: "", biz: true, j: j, R: hesaplar[j].R })); // tek terazi: ek yok
    return ligSezonuEsit(hesaplar, aday, biz, tipik, T, rng);
  }
  // Lig modu, Klasik (2026-11-26 kullanıcı: "lig modu ile sezon modu eşit olsun, play-off'lar simüle olsun, 32-0'sa zaten
  // şampiyon olsun"): kurulan beşin normal sezonu sezon modunun birebir aynısı (aynı simülasyon, aynı kayıt). Maçlar tablodaki
  // gerçek takımlara dağıtılır: en ağır yenilgiler en güçlü rakiplere. Sıra kayıttan, play-off gerçek güçlerle, normal sezonla
  // aynı eğriyle (tek terazi). İki kişide aralarındaki iki maç kayda girer (son iki maçın yerine).
  function ligSezonuEsit(hesaplar, aday, biz, tipik, T, rng) {
    const V = S.veri, N = V.mac;
    const rakipBilgi = (x) => ({ ad: x.ad, sezon: x.sezon || (x.biz ? "kurulan beş" : ""), logo: x.logo || "" });
    const kayit = S.taraflar.map((t, j) => simuleK(t, hesaplar[j]).map((m) => Object.assign({}, m)));
    const aradaki = [], bizMac = [];
    if (biz.length === 2) {
      [[0, 1], [1, 0]].forEach(([e, dp]) => { const m = ligMaci(biz[e], biz[dp], rng); bizMac.push({ ev: e, dp: dp, m: m }); aradaki.push({ ev: e, dp: dp, a: m.as, b: m.bs }); });
      kayit.forEach((k) => k.splice(N - 2, 2));
    } else if (biz.length > 2) { // grup (2026-12-11): herkes herkesle iç saha ve deplasman; bu maçlar sezonun son 2(n-1) maçının yerine
      const n = biz.length;
      for (let e = 0; e < n; e++) for (let d = 0; d < n; d++) if (e !== d) { const m = ligMaci(biz[e], biz[d], rng); bizMac.push({ ev: e, dp: d, m: m }); aradaki.push({ ev: e, dp: d, a: m.as, b: m.bs }); }
      kayit.forEach((k) => k.splice(N - 2 * (n - 1), 2 * (n - 1)));
    }
    // sıra: kayıttaki galibiyet oranı → tipik oranı bundan yüksek olan sıra sayısı + 1; çakışırsa alta kayar
    const bizG = (j) => kayit[j].filter((m) => m.g).length + bizMac.filter((x) => (x.ev === j ? x.m.as > x.m.bs : x.dp === j && x.m.bs > x.m.as)).length;
    const onOran = biz.map((b, j) => bizG(j) / N);
    const yer = {}, sirala = biz.map((b, j) => j).sort((a, c) => onOran[c] - onOran[a]);
    let son = 0;
    sirala.forEach((j) => { let p = 1; for (let r = 1; r <= T; r++) if (tipik[r] > onOran[j]) p = r + 1; p = Math.min(T, Math.max(p, son + 1)); yer[j] = p; son = p; });
    const pler = sirala.map((j) => yer[j]); for (let k = pler.length - 1; k > 0; k--) if (pler[k] <= pler[k - 1]) pler[k - 1] = pler[k] - 1;
    sirala.forEach((j, k) => { yer[j] = pler[k]; });
    const bizYer = {}; biz.forEach((b, j) => { bizYer[yer[j]] = b; });
    const maclar = biz.map(() => []);
    biz.forEach((b, j) => {
      b.g = 0; b.m = 0; b.at = 0; b.ye = 0;
      const fikstur = [];
      for (let r = 1; r <= T; r++) if (!bizYer[r]) { fikstur.push({ ev: 1, rakip: aday[r] }); fikstur.push({ ev: -1, rakip: aday[r] }); }
      fikstur.sort((x, y) => y.rakip.R - x.rakip.R); // güçlüden zayıfa
      const fark = (m) => m.biz - m.onlar; // işaretli fark (2026-11-29 düzeltme: önce farkın büyüklüğüne bakıyordu, en farklı yenilgi de galibiyet de en zayıfa gidiyordu)
      const sonuc = kayit[j].slice().sort((x, y) => fark(x) - fark(y)); // ağır yenilgiden rahat galibiyete
      const ekle = (m) => { b.at += m.biz; b.ye += m.onlar; if (m.g) b.g++; else b.m++; maclar[j].push(m); };
      fikstur.forEach((f, i) => { const m = sonuc[i]; ekle({ g: m.g, biz: m.biz, onlar: m.onlar, uz: m.uz || 0, ev: f.ev, rakip: rakipBilgi(f.rakip), p: m.p != null ? m.p : hesaplar[j].p, seriEk: m.seriEk || 0, sira: m.sira }); });
      const benim = bizMac.filter((x) => x.ev === j || x.dp === j);
      benim.forEach((x, q) => {
        const ev = x.ev === j ? 1 : -1, bizS = ev > 0 ? x.m.as : x.m.bs, onS = ev > 0 ? x.m.bs : x.m.as;
        ekle({ g: bizS > onS, biz: bizS, onlar: onS, uz: x.m.uz || 0, ev: ev, rakip: rakipBilgi(biz[ev > 0 ? x.dp : x.ev]), p: ev > 0 ? x.m.p : 1 - x.m.p, sira: N - benim.length + q });
      });
      // Maçlar simülasyondaki sırayla görünür (2026-12-10: seri etkisi ekranda gerçekte olduğu gibi görünsün); rakip dağıtımı aynı
      maclar[j].sort((x, y) => x.sira - y.sira);
      b.seri = maclar[j].reduce((sr, m) => seriIlerlet(sr, m.g), 0); // normal sezonun sonundaki seri play-off'a taşınır
      b.kusursuz = b.g === N;
    });
    const tablo = [];
    for (let q = 1; q <= T; q++) tablo.push(bizYer[q] || aday[q]);
    let ust = N;
    tablo.forEach((x, i) => {
      if (x.biz) { ust = x.g; return; }
      const alt = Math.max(0, ...tablo.slice(i + 1).filter((y) => y.biz).map((y) => y.g));
      x.g = Math.max(alt, Math.min(ust, Math.round(tipik[i + 1] * N))); x.m = N - x.g; ust = x.g;
      x.at = (x.t.net || 0) * N; x.ye = 0;
    });
    // play-off: normal sezonla aynı eğri; kurulan beşe normal sezon kaydına göre güç (kullanıcı: başarılı giren daha şanslı, şampiyonluk ~%20)
    const po = kural().po; biz.forEach((b) => { const f = b.g / N - po[1]; b.R += (f < 0 && po[2] !== undefined ? po[2] : po[0]) * f; });
    return { tablo: tablo, maclar: maclar, po: playoff(tablo, rng), takimlar: biz, sezon: "tarihî", cikan: [], aradaki: aradaki, tarihi: true };
  }
  function seri(a, b) { return seriK(a, b); }
  function enIyiSecim(h) { return enIyiSecimK(h); }
  function enZayif(h) { return enZayifK(h); }

  // ---- kendi rekorların (2026-11-27, kullanıcı): yalnız bu telefonda saklanır, lig lig. Aynı telefonda iki kişi oynanınca tutulmaz;
  // odada her telefon kendi tarafını kaydeder. Şampiyonluk yalnız Lig + play-off'ta var.
  function rekorTarafi() { return S.cevrim ? S.cevrim.ben : S.iki ? null : 0; }
  function rekorKaydet(sonuclar) {
    const j = rekorTarafi(), r = j === null ? null : sonuclar[j];
    if (!r) return null;
    const n = S.veri.mac, hepsi = oku("rekor", {}) || {}, x = hepsi[ayar.lig] || { oyun: 0, top: 0, en: null, otuz: 0, ligOyun: 0, samp: 0 };
    const onceki = x.en ? x.en.g : null;
    x.oyun++; x.top += r.g;
    if (!x.en || r.g > x.en.g) x.en = { g: r.g, m: n - r.g, gun: sayacGun() };
    if (r.g === n) x.otuz++;
    if (r.lig) { x.ligOyun++; if (r.lig.deger === 100) x.samp++; }
    hepsi[ayar.lig] = x; yaz("rekor", hepsi);
    return { j: j, yeni: onceki !== null && r.g > onceki };
  }
  // ---- rozetler (2026-11-30, kullanıcıyla): uzun vadeli hedefler; yalnız bu telefonda, rekor kartının altında ----
  const ROZETLER = [
    ["sampiyon", "İlk şampiyonluk", "Lig + play-off'ta şampiyon ol"],
    ["otuz", "30-0", "BSL'de kayıpsız sezon"],
    ["otuziki", "32-0", "TBL'de kayıpsız sezon"],
    ["efsane", "Efsane sezon", "En çok 2 yenilgiyle bitir"],
    ["ikilig", "İki ligde şampiyon", "BSL'de de TBL'de de şampiyon ol"],
    ["zorai", "Zor AI'yi yendin", "vs AI'da Zor seviyesini yen"],
    ["yerli", "Yerli beş", "Beşi de Türk oyuncuyla en az 20 galibiyet"],
    ["kimya", "Tam kimya", "Yerli omurga, Kulüp ruhu ve Eski takım arkadaşları aynı beşte"],
  ];
  const ROZET_AD = {}; ROZETLER.forEach(([k, ad]) => { ROZET_AD[k] = ad; });
  function rozetKaydet(sonuclar, sr, lig) {
    const j = rekorTarafi(), r = j === null ? null : sonuclar[j];
    if (!r) return [];
    const x = oku("rozet", {}) || {}, sl = oku("rozetSamp", {}) || {}, yeni = [], n = S.veri.mac, gun = sayacGun();
    const ver = (k) => { if (!x[k]) { x[k] = { gun: gun, lig: ayar.lig }; yeni.push(k); } };
    if (r.lig && r.lig.deger === 100) { ver("sampiyon"); sl[ayar.lig] = sl[ayar.lig] || gun; if (sl.bsl && sl.tbl) ver("ikilig"); }
    if (r.g === n) ver(ayar.lig === "tbl" ? "otuziki" : "otuz");
    if (n - r.g <= 2) ver("efsane");
    if (S.yzMod && S.zorluk === "zor" && (lig ? ligKazanani(sonuclar) === j : sr && (j === 0 ? sr.a > sr.b : sr.b > sr.a))) ver("zorai");
    if (r.taraf.bes.every((p) => p && p.o.tr) && r.g >= 20) ver("yerli");
    const adlar = r.h.etkiler.map((e) => e.ad);
    if (["Yerli omurga", "Kulüp ruhu", "Eski takım arkadaşları"].every((a) => adlar.indexOf(a) >= 0)) ver("kimya");
    yaz("rozet", x); yaz("rozetSamp", sl);
    return yeni;
  }
  function rozetSatiri() {
    const x = oku("rozet", {}) || {}, var_ = ROZETLER.filter(([k]) => x[k]).length, yeni = S.rozetYeni || [];
    return '<div class="rozetler"><b>Rozetler ' + var_ + "/" + ROZETLER.length + "</b>" + ROZETLER.map(([k, ad, tarif]) =>
      '<span class="rozet' + (x[k] ? " var" : "") + (yeni.indexOf(k) >= 0 ? " yeni" : "") + '" title="' + kac(tarif + (x[k] ? " · " + x[k].gun : "")) + '">' + kac(ad) + "</span>").join("") + "</div>";
  }
  function rekorKarti() {
    if (rekorTarafi() === null) return "";
    const x = (oku("rekor", {}) || {})[ayar.lig];
    if (!x || !x.oyun) return "";
    const kutu = (ad, deger) => "<div><b>" + ad + "</b>" + deger + "</div>";
    return '<div class="rekor"><h3>Rekorların <span>' + S.veri.lig.toUpperCase() + " · " + x.oyun + " oyun</span></h3><div class=\"rekor-kutular\">" +
      kutu("En iyi", x.en.g + "-" + x.en.m) + kutu("Ortalama", (x.top / x.oyun).toFixed(1).replace(".", ",")) +
      kutu("Şampiyonluk", x.ligOyun ? x.samp + "/" + x.ligOyun : "–") + kutu(S.veri.mac + "-0", x.otuz) + "</div>" + rozetSatiri() + "</div>";
  }
  function harfNotu(g, n) {
    if (g === n) return "A+";
    const w = g / n;
    for (const [s, h] of [[0.93, "A"], [0.87, "A-"], [0.8, "B+"], [0.72, "B"], [0.65, "B-"], [0.58, "C+"], [0.5, "C"], [0.43, "C-"], [0.33, "D"]]) if (w >= s) return h;
    return "F";
  }
  function unvan(g, n) {
    if (g === n) return "Kusursuz sezon!";
    const w = g / n;
    if (n - g <= 2) return "Efsane sezon";
    if (w >= 0.8) return "Şampiyonluk adayı";
    if (w >= 0.6) return "Play-off takımı";
    if (w >= 0.45) return "Orta sıra";
    if (w >= 0.3) return "Zor bir sezon";
    return "Küme hattı";
  }
  function isaretli(x) { return (x > 0.05 ? "+" : x < -0.05 ? "−" : "") + Math.abs(x).toFixed(1).replace(".", ","); }
  function hucreler(o, alanlar) { return alanlar.map((k) => "<td>" + sayi1(o[k]) + "</td>").join(""); }
  function basliklar(alanlar) { return alanlar.map((k) => '<th title="' + BASLIK_UZUN[k] + '">' + BASLIK[k] + "</th>").join(""); }
  function modAdi() { return ayar.mod === "gunluk" ? "Günlük #" + gunNo() : S.yzMod ? "vs AI (" + YZ_AD[S.zorluk] + ")" : S.grup ? "Grup (" + S.taraflar.length + " kişi)" : S.iki ? "2 kişi" : "Serbest"; }
  function macYazi(m, i) {
    return (i + 1) + ". maç · " + (m.rakip ? m.rakip.ad + " " + m.rakip.sezon + " · " : "") + (m.ev > 0 ? "iç saha · " : m.ev < 0 ? "deplasman · " : "") +
      m.biz + "-" + m.onlar + (m.uz ? " (" + (m.uz > 1 ? m.uz + " " : "") + "uzatma)" : "") +
      (m.seriEk ? " · seri etkisi " + (m.seriEk > 0 ? "+" : "−") + Math.round(Math.abs(m.seriEk) * 100) + " puan" : "");
  }

  // ---- sonuç ----
  // Odada "Sezonu oyna" yerine "Hazır" (2026-12-04 kullanıcı): iki taraf da basınca sezon oynanır; basana kadar yer değiştirilebilir
  function oynaBas() {
    if (!S.cevrim) { sezonuOyna(false); return; }
    const ben = S.taraflar[S.cevrim.ben];
    if (!hepsiDolu() || S.bitti || (ben.hazir && !beklemedenOlur())) return;
    ["oyna", "oynaSag"].forEach((id) => { if ($(id)) $(id).disabled = true; }); // cevap gelene kadar çift basış olmasın
    hamleGonder({ tip: ben.hazir ? "bekleme" : "hazir", kim: S.cevrim.ben });
  }
  function bekleyenler() { // "Hazır" demeyenler: iki kişide rakibin adı, grupta adlar ya da sayı
    const l = S.taraflar.filter((t, i) => i !== S.cevrim.ben && !t.hazir).map((t) => t.ad);
    return !l.length ? "Sonuç" : l.length === 1 ? l[0] : l.length === 2 ? l.join(" ve ") : l.length + " kişi";
  }
  function oynaDugmesi(b) {
    if (!b) return;
    const ben = S.cevrim ? S.taraflar[S.cevrim.ben] : null;
    const kalan = ben && S.taraflar.length > 2 && !S.cevrim.herkes ? gereken() - S.taraflar.filter((t) => t.hazir).length : 0;
    b.textContent = !ben ? "Sezonu oyna ▶" : ben.hazir ? (kalan > 0 ? (kalan === 1 ? "Bir" : kalan) + " kişi daha bekleniyor…" : bekleyenler() + " bekleniyor…") : "Hazır ✓";
    b.disabled = !!(ben && ben.hazir);
    if (beklemedenOlur()) { b.textContent = "Beklemeden oyna ▶"; b.disabled = false; }
  }
  function sezonuOyna(hemen) {
    if (!S.taraflar.every((t) => t.bes.every((p) => p && p.o))) return; // beşler dolmadan oynanmaz
    tutmayiBitir();
    S.bitti = true; S.takim = null; S.gorunen = S.cevrim ? S.cevrim.ben : 0; ciz();
    const hesaplar = S.taraflar.map((t) => hesap(t)), lig = ligModu() ? ligSezonu(hesaplar) : null;
    const sonuclar = S.taraflar.map((t, j) => { const m = lig ? lig.maclar[j] : simule(t, hesaplar[j]); return { taraf: t, h: hesaplar[j], maclar: m, g: m.filter((x) => x.g).length }; });
    if (lig) sonuclar.forEach((r, j) => { r.lig = ligDurumu(lig.takimlar[j], lig.tablo); });
    if (!hemen) oyunSay(sonuclar); // yeniden çizimler (ayar değişimi, kayıttan dönüş, odaya yeniden bağlanma) sayılmaz
    S.rekorSon = hemen ? null : rekorKaydet(sonuclar);
    if (ayar.mod === "gunluk") { const b = S.taraflar[0]; yaz("gunluk:" + S.tohum, { bes: b.bes, atla: b.atla, dizilis: b.dizilis }); }
    const sr = S.cift && !lig ? seri(sonuclar[0].h, sonuclar[1].h) : null;
    S.rozetYeni = hemen ? [] : rozetKaydet(sonuclar, sr, lig);
    const ligTablo = !lig ? "" : '<details class="dokum-kap" open><summary>tarihî ' + S.veri.lig.toUpperCase() + " lig tablosu (her sırada o sırayı gerçekten almış bir takım-sezon; " + lig.tablo.length + " takım)</summary><div class=\"yatay\"><table class=\"lig-tablo\"><thead><tr><th>#</th><th>Takım</th><th>G</th><th>M</th><th>Av.</th></tr></thead><tbody>" +
      lig.tablo.map((x, i) => '<tr class="' + (x.biz ? "biz" : "") + '"><td>' + (i + 1) + "</td><td>" + kac(x.ad) + (x.sezon ? ' <span class="ipucu">' + kac(x.sezon) + "</span>" : "") + "</td><td>" + x.g + "</td><td>" + x.m +
        "</td><td>" + isaretli((x.at - x.ye) / (x.g + x.m)) + "</td></tr>").join("") + "</tbody></table></div></details>";
    // play-off ağacı: çeyrek final → yarı final → final → şampiyon (telefonda yatay kayar)
    const poSatir = (y, skor, kazandi) => '<div class="po-satir' + (kazandi ? " kazandi" : "") + (y.biz ? " biz" : "") + '"><span class="po-tohum">' + (lig.tablo.indexOf(y) + 1) + "</span>" +
      logo(y.logo, y.ad) + '<span class="po-isim">' + kac(y.ad) + (y.sezon ? "<small>" + kac(y.sezon) + "</small>" : "") + '</span><b class="po-skor">' + skor + "</b></div>";
    const poAgac = !lig ? "" : '<details class="dokum-kap" open><summary>play-off</summary><div class="yatay"><div class="po-agac">' +
      lig.po.turlar.map((tur) => '<div class="po-tur"><div class="po-baslik">' + tur.ad + "<small>" + (tur.ad === "Final" ? "7 maç, 4 alan" : "5 maç, 3 alan") + '</small></div><div class="po-kartlar">' +
        tur.seriler.map((x) => '<div class="po-kart' + (x.ust.biz || x.alt.biz ? " biz" : "") + '">' + poSatir(x.ust, x.u, x.kazanan === x.ust) + poSatir(x.alt, x.a, x.kazanan === x.alt) +
          '<div class="po-maclar">' + x.maclar.join(" · ") + "</div></div>").join("") + "</div></div>").join("") +
      '<div class="po-tur po-kupa"><div class="po-baslik">Şampiyon</div><div class="po-kartlar"><div class="po-sampiyon' + (lig.po.sampiyon.biz ? " biz" : "") + '"><div class="kupa">🏆</div>' +
      logo(lig.po.sampiyon.logo, lig.po.sampiyon.ad) + "<b>" + kac(lig.po.sampiyon.ad) + "</b>" + (lig.po.sampiyon.sezon ? "<small>" + kac(lig.po.sampiyon.sezon) + "</small>" : "") +
      "</div></div></div></div></div></details>";
    const el = $("sonuc"), n = S.veri.mac, a = adlar();
    el.classList.remove("gizli");
    const skorbord = (r, j) =>
      '<div class="skorbord">' + (S.cift ? "<h2>" + kac(r.taraf.ad) + "</h2>" : "") +
      '<div class="skor"><span id="sg' + j + '">0</span><span class="tire">-</span><span id="sm' + j + '">0</span></div>' +
      '<div class="not-sat"><span class="harf">' + harfNotu(r.g, n) + '</span><span class="unvan" id="unvan' + j + '">&nbsp;</span></div>' +
      (S.rekorSon && S.rekorSon.j === j && S.rekorSon.yeni ? '<div class="rekor-yeni">Yeni rekor!</div>' : "") +
      '<div class="skor-alt">' + S.veri.lig.toUpperCase() + " · " + modAdi() + " · " + dzSimdi(r.taraf.dizilis).ad + " · maç başı ~%" + Math.round(r.h.p * 100) + " · bu fikstürde beklenen " + (r.maclar.every((m) => m.p != null) ? r.maclar.reduce((x, m) => x + m.p, 0) : r.h.p * r.maclar.length).toFixed(1).replace(".", ",") + " galibiyet</div>" +
      '<div class="isiklar">' + r.maclar.map((m, i) => '<i class="isik" id="m' + j + "_" + i + '" title="' + kac(macYazi(m, i)) + '"></i>').join("") + "</div>" +
      (r.lig ? '<div class="po-sonuc">' + (lig.tablo.indexOf(lig.takimlar[j]) + 1) + ". sırada bitirdi · " + kac(r.lig.soz) + "</div>" : "") + "</div>";
    const satirlar = (r) => '<div class="satirlar">' + r.h.satirlar.map((s) =>
      '<div class="sat' + (s.uyum < 1 ? " disi" : "") + '"><div class="no">' + yerKisa(s.yer) + "</div>" + logo(s.p.t.logo, s.p.t.ad) +
      '<div><div class="isim">' + kac(s.p.o.ad) + trRozet(s.p.o) + '</div><div class="ust">' + kac(s.p.t.ad) + " " + s.p.t.sezon + " · " + mevkiYaz(s.p.o) +
      (s.uyum < 1 ? " → " + yerAdi(s.yer) + " ×" + s.uyum : "") + " · " + sayi1(s.p.o.sy) + " sy · " + sayi1(s.p.o.rb) + " rb · " + sayi1(s.p.o.as) + " as</div></div>" +
      '<div class="guc" title="Güç">' + s.guc.toFixed(1) + "</div></div>").join("") + "</div>";
    const ozet = (r) => '<div class="ozet"><div><b>En iyi seçim</b>' + kac(enIyiSecim(r.h)) + "</div><div><b>En büyük zayıflık</b>" + kac(enZayif(r.h)) + "</div></div>" + ETKI_BASLIK.map((b) => etkiSatir(r, b)).join("");
    // Artı/eksiler üç başlıkta, hepsi puanıyla (2026-11-20, kullanıcı); efektif şut görünmez
    // Oyuncusu belli artı/eksiye dokununca altında kimlerin sağladığı görünür (2026-11-26, kullanıcı)
    const etkiKim = (e, r) => {
      if (!e.kim || !e.kim.length) return "";
      const ps = e.kim.map((i) => r.taraf.bes[i]).filter(Boolean);
      const t = e.takim && S.veri.takimlar.filter((x) => x.id === e.takim)[0];
      if (e.takim2) { // iki ayrı çift: her çift kendi takımıyla
        const yaz = (cift, id) => { const x = S.veri.takimlar.filter((y) => y.id === id)[0];
          return cift.map((p) => adParca(p.o.ad).filter(Boolean).join(" ")).join(", ") + (x ? " (" + x.ad + " " + x.sezon + ")" : ""); };
        return e.ad + ": " + yaz(ps.slice(0, 2), e.takim) + " · " + yaz(ps.slice(2), e.takim2);
      }
      return e.ad + ": " + ps.map((p) => adParca(p.o.ad).filter(Boolean).join(" ") + (e.takimli ? " (" + p.t.ad + " " + p.t.sezon + ")" : e.sezonlu ? " (" + p.t.sezon + ")" : "")).join(", ") +
        (e.sezonlu && ps[0] ? " · " + ps[0].t.ad : "") + (t ? " · " + t.ad + " " + t.sezon : "");
    };
    const etkiCip = (e, r) => { const kim = r ? etkiKim(e, r) : "";
      return '<span class="' + (e.d >= 0 ? "arti" : "eksi") + (kim ? " kimli" : "") + '" title="' + kac(e.aciklama) + '"' + (kim ? ' data-kim="' + kac(kim) + '" role="button" tabindex="0"' : "") + ">" +
        kac(e.ad) + nokta(e.b, e.bn) + " " + (e.d > 0 ? "+" : "") + e.d.toFixed(1) + (kim ? " ▾" : "") + "</span>"; };
    const etkiSatir = (r, b) => { const l = r.h.etkiler.filter((e) => etkiBasligi(e) === b);
      return '<div class="etkiler rol-satir"><b>' + b + "</b>" + (l.length ? l.map((e) => etkiCip(e, r)).join("") : '<span class="ipucu" style="margin:0">Artı eksi yok</span>') + "</div>"; };
    const macListesi = (r) => '<details class="dokum-kap"><summary>' + (S.cift ? kac(r.taraf.ad) + ": " : "") + "maç maç</summary><ol class=\"mac-liste\">" +
      r.maclar.map((m, i) => '<li class="' + (m.g ? "G" : "M") + '"><b>' + (m.g ? "G" : "M") + "</b> " + kac(m.rakip.ad) + " <span class=\"ipucu\">" + m.rakip.sezon + " · " + (m.ev > 0 ? "iç saha" : "deplasman") +
        (m.seriEk ? ' · <span class="' + (m.seriEk > 0 ? "arti" : "eksi") + '">seri ' + (m.seriEk > 0 ? "+" : "−") + Math.round(Math.abs(m.seriEk) * 100) + "</span>" : "") +
        "</span><span class=\"skr\">" + m.biz + "-" + m.onlar + (m.uz ? " (U)" : "") + "</span></li>").join("") + "</ol></details>";
    const dokum = (r) => {
      const satir = r.h.satirlar.map((s) =>
        "<tr><td>" + mkRozet(s.p.o) + " " + kac(s.p.o.ad) + '<div class="ipucu" style="margin:0">' + yerAdi(s.yer) + " · " + kac(s.p.t.ad) + " " + s.p.t.sezon +
        (s.uyum < 1 ? ' · <span class="eksi">' + uyumSoz(s.uyum) + " ×" + s.uyum + " (" + isaretli(-s.kayip) + ")</span>" : "") + "</div></td>" +
        hucreler(s.p.o, ALANLAR) + "<td><b>" + s.guc.toFixed(1) + "</b></td></tr>").join("");
      const top = {}; ALANLAR.forEach((k) => { top[k] = r.taraf.bes.reduce((x, p) => x + (p.o[k] || 0), 0); });
      const etkSat = (ad, ack, d) => "<tr><td colspan=" + ALANLAR.length + ">" + ad + ' <span class="ipucu">' + ack + '</span></td><td class="' + (d >= 0 ? "arti" : "eksi") + '">' + isaretli(d) + "</td></tr>";
      const etk = ETKI_BASLIK.map((b) => r.h.etkiler.filter((e) => etkiBasligi(e) === b).map((e) => etkSat(b + ": " + kac(e.ad) + (e.b && e.bn > 1 ? " · " + e.b + ". basamak" : ""), kac(e.aciklama), e.d)).join("")).join("");
      return '<details class="dokum-kap"><summary>' + (S.cift ? kac(r.taraf.ad) + ": " : "") + 'ayrıntılı döküm</summary><div class="yatay"><table><thead><tr><th>Oyuncu</th>' + basliklar(ALANLAR) + "<th>Güç</th></tr></thead><tbody>" + satir +
        '<tr class="toplam"><td>Beşin toplamı</td>' + hucreler(top, ALANLAR) + "<td></td></tr>" +
        etk + "<tr><td colspan=" + ALANLAR.length + "><b>Takım gücü</b> (maç başı galibiyet olasılığı ~%" + Math.round(r.h.p * 100) + ")</td><td><b>" + r.h.R.toFixed(1) + "</b></td></tr>" + "</tbody></table></div></details>";
    };
    let html;
    if (S.grup && lig) { // grup sonucu (2026-12-11): oda sıralaması, herkesin skoru, ortak lig tablosu ve play-off
      const sira = ligSiralama(sonuclar), ben = S.cevrim ? S.cevrim.ben : 0, ligSira = (j) => lig.tablo.indexOf(lig.takimlar[j]) + 1;
      const ar = sonuclar.map((r, j) => { let g = 0, m = 0; lig.aradaki.forEach((x) => { if (x.ev === j) { if (x.a > x.b) g++; else m++; } else if (x.dp === j) { if (x.b > x.a) g++; else m++; } }); return g + "-" + m; });
      html = '<div class="seri grup-sonuc">' + kac(a[sira[0]]) + (sira[0] === ben ? " · kazandın" : " kazandı") +
        '<div class="yatay"><table class="grup-tablo"><thead><tr><th>#</th><th>Oyuncu</th><th>Sonuç</th><th>Normal sezon</th><th>Aranızda</th>' + "</tr></thead><tbody>" +
        sira.map((j, k) => '<tr class="' + (j === ben ? "biz" : "") + '"><td>' + (k + 1) + "</td><td>" + kac(a[j]) + "</td><td>" + kac(sonuclar[j].lig.soz) + "</td><td>" + sonuclar[j].g + "-" + (n - sonuclar[j].g) + " (" + ligSira(j) + ".)</td><td>" + ar[j] + "</td>" +
          "</tr>").join("") + "</tbody></table></div>" +
        "<small>Aranızdaki maçlar herkesle iç saha ve deplasman · " + (S.oyunNo + 1) + ". oyun</small></div>";
      html += odaTablosu();
      html += '<div class="iki grup">' + sonuclar.map((r, j) => "<div>" + skorbord(r, j) + "</div>").join("") + "</div>";
      html += ozet(sonuclar[ben]) + poAgac + ligTablo +
        sonuclar.map((r, j) => '<details class="dokum-kap"' + (j === ben ? " open" : "") + "><summary>" + kac(r.taraf.ad) + ": beşi</summary>" + satirlar(r) + "</details>" + macListesi(r) + dokum(r)).join("");
    } else if (S.cift && lig) {
      const k = ligKazanani(sonuclar);
      html = '<div class="iki">' + sonuclar.map((r, j) => "<div>" + skorbord(r, j) + ozet(r) + "</div>").join("") + "</div>";
      const sira2 = (j) => lig.tablo.indexOf(lig.takimlar[j]) + 1;
      const arG = [0, 1].map((j) => lig.aradaki.filter((m) => (m.ev === j ? m.a > m.b : m.b > m.a)).length);
      const poKarsi = lig.po.turlar.map((t) => ({ ad: t.ad, x: t.seriler.find((x) => x.ust.biz && x.alt.biz) })).filter((y) => y.x)[0];
      html += '<div class="seri">Lig: ' + kac(a[0]) + " " + kac(sonuclar[0].lig.soz.toLocaleLowerCase("tr")) + " · " + kac(a[1]) + " " + kac(sonuclar[1].lig.soz.toLocaleLowerCase("tr")) + " · " +
        kac(a[k]) + (a[k] === "Sen" ? " kazandın" : " kazandı") +
        "<small>Normal sezon: " + kac(a[0]) + " " + sonuclar[0].g + "-" + (n - sonuclar[0].g) + " (" + sira2(0) + ".), " + kac(a[1]) + " " + sonuclar[1].g + "-" + (n - sonuclar[1].g) + " (" + sira2(1) + ".)" +
        "<br>Aranızdaki lig maçları: " + kac(a[0]) + " " + arG[0] + " – " + arG[1] + " " + kac(a[1]) + " (" + lig.aradaki.map((m) => (m.ev === 0 ? m.a + "-" + m.b : m.b + "-" + m.a)).join(", ") + ")" +
        (poKarsi ? "<br>Play-off " + poKarsi.ad.toLocaleLowerCase("tr") + ": " + kac(poKarsi.x.ust.ad) + " " + poKarsi.x.u + " – " + poKarsi.x.a + " " + kac(poKarsi.x.alt.ad) : "") + "</small>" +
        (S.cevrim ? "<small>Oda skoru: " + kac(a[0]) + " " + S.odaSkor[0] + " – " + S.odaSkor[1] + " " + kac(a[1]) + " · " + (S.oyunNo + 1) + ". oyun</small>" : "") + "</div>";
      html += poAgac + ligTablo + '<div class="iki">' + sonuclar.map((r) => "<div>" + satirlar(r) + macListesi(r) + dokum(r) + "</div>").join("") + "</div>";
    } else if (S.cift) {
      html = '<div class="iki">' + sonuclar.map((r, j) => "<div>" + skorbord(r, j) + ozet(r) + "</div>").join("") + "</div>";
      const baskiYazi = (sr.baski || []).filter((x) => x).map((x) => "<br>Top çalma baskısı: " + kac(a[x.kim]) + " beşi maç başı " + x.st.toFixed(1).replace(".", ",") +
        " top çalıyor (barem " + x.barem.st.toFixed(1).replace(".", ",") + "), " + kac(a[1 - x.kim]) + " beşi " + x.tk.toFixed(1).replace(".", ",") + " top kaybediyor (barem " +
        x.barem.tk.toFixed(1).replace(".", ",") + "): " + "+" + x.guc.toFixed(1).replace(".", ",") + " güç").join("");
      html += '<div class="seri">Seri: ' + kac(a[0]) + " " + sr.a + " – " + sr.b + " " + kac(a[1]) + " · " + kac(sr.a > sr.b ? a[0] : a[1]) + (sr.a > sr.b && a[0] === "Sen" ? " kazandın" : " kazandı") +
        "<small>Maç başı " + kac(a[0]) + " kazanma olasılığı ~%" + Math.round(sr.p * 100) + " · " + sr.maclar.map((m) => m.biz + "-" + m.onlar + (m.uz ? " (U)" : "")).join(", ") + baskiYazi +
        (S.cevrim ? "<br>Oda skoru: " + kac(a[0]) + " " + S.odaSkor[0] + " – " + S.odaSkor[1] + " " + kac(a[1]) + " · " + (S.oyunNo + 1) + ". oyun" : "") + "</small></div>";
      html += '<div class="iki">' + sonuclar.map((r) => "<div>" + satirlar(r) + (r.maclar[0] && r.maclar[0].rakip ? macListesi(r) : "") + dokum(r) + "</div>").join("") + "</div>";
    } else html = skorbord(sonuclar[0], 0) + satirlar(sonuclar[0]) + ozet(sonuclar[0]) + poAgac + ligTablo + (sonuclar[0].maclar[0] && sonuclar[0].maclar[0].rakip ? macListesi(sonuclar[0]) : "") + dokum(sonuclar[0]);
    html += rekorKarti();
    html += '<div class="dugmeler"><button class="ana-btn ikincil" id="paylas">Görseli paylaş</button>' +
      (ayar.mod === "gunluk" ? '<button class="ana-btn" id="serbeste">Serbest oyna</button>'
        : S.cevrim ? '<button class="ana-btn" id="rovans">Yeni oyuna hazırım</button><button class="ana-btn ikincil" id="tekrar">Odadan çık</button><div class="ipucu yeni-durum" id="yeniDurum"></div>'
        : '<button class="ana-btn" id="tekrar">Yeni oyun</button>') + "</div>"; // sonuçtaki uzun "Güç: …" açıklaması 2026-11-27'de kaldırıldı (kullanıcı)
    el.innerHTML = html;
    if (!el.kimDinle) { // artı/eksi çipine dokununca satırın altında oyuncular açılır, aynı çipe yeniden dokununca kapanır
      el.kimDinle = true;
      const ac = (c) => {
        const satir = c.parentElement; let d = satir.nextElementSibling;
        if (!d || !d.classList.contains("etki-detay")) { d = document.createElement("div"); d.className = "etki-detay gizli"; satir.after(d); }
        const acik = !d.classList.contains("gizli") && d.dataset.ac === c.dataset.kim;
        satir.querySelectorAll(".kimli").forEach((x) => x.classList.remove("acik"));
        d.classList.toggle("gizli", acik); d.dataset.ac = acik ? "" : c.dataset.kim; d.textContent = c.dataset.kim;
        c.classList.toggle("acik", !acik);
      };
      el.addEventListener("click", (ev) => { const c = ev.target.closest("[data-kim]"); if (c) ac(c); });
      el.addEventListener("keydown", (ev) => { const c = ev.target.closest && ev.target.closest("[data-kim]"); if (c && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); ac(c); } });
    }
    const cizim = (S.sonucCizim = (S.sonucCizim || 0) + 1); // yeniden çizilince (ör. simülasyon değişti) eski canlandırma durur
    let biten = 0; // rozet bildirimi sezon canlandırması bitince üstten çıkar (başta değil)
    const hepsiBitti = () => { if (++biten === sonuclar.length && S.rozetYeni.length && cizim === S.sonucCizim) toast("Yeni rozet: " + S.rozetYeni.map((k) => ROZET_AD[k]).join(", "), 4000); };
    sonuclar.forEach((r, j) => {
      let i = 0, gs = 0;
      const goster = () => {
        if (cizim !== S.sonucCizim || i >= n) return;
        const m = r.maclar[i]; if (m.g) gs++;
        $("m" + j + "_" + i).className = "isik " + (m.g ? "G" : "M");
        $("sg" + j).textContent = gs; $("sm" + j).textContent = i + 1 - gs;
        i++;
        if (i < n) { if (!hemen) setTimeout(goster, 60); } else { $("unvan" + j).textContent = r.lig ? r.lig.soz : unvan(r.g, n); hepsiBitti(); }
      };
      if (hemen) { while (i < n) goster(); } else goster();
    });
    $("paylas").onclick = () => paylas(sonuclar, sr);
    if ($("tekrar")) $("tekrar").onclick = () => { if (S.cevrim) odadanCik(); yeniOyun(); window.scrollTo({ top: 0, behavior: "smooth" }); };
    if ($("serbeste")) $("serbeste").onclick = () => ayarla("mod", "serbest");
    if ($("rovans")) $("rovans").onclick = () => { $("rovans").disabled = true; hamleGonder({ tip: "yeni", kim: S.cevrim.ben }); };
    yeniDurumCiz();
    if (!hemen) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
  }

  // Sonuç görseli (2026-11-26, kullanıcı: "derecesini, kadrosunu tek görselde tek tuşla paylaşabilsin", metin değil).
  // 1080×1350 (Instagram dikey). TBF logoları başka siteden çizilemediği için (CORS, görsel dışa aktarılamaz) rozetler baş harfle.
  async function paylas(sonuclar, sr) {
    const j = S.cevrim ? S.cevrim.ben : 0, r = sonuclar[j], o2 = S.cift && !S.grup ? sonuclar[1 - j] : null, n = S.veri.mac;
    try { await Promise.all(['800 64px "Barlow Condensed"', '700 40px "Barlow Condensed"', '600 28px "Barlow"', '700 28px "Barlow"'].map((f) => document.fonts.load(f))); } catch (e) { /* yedek yazı tipiyle çizilir */ }
    const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    const RK = { zemin: "#0a1214", kart: "#111d20", kart2: "#0d181b", cizgi: "#1d2e32", yazi: "#eef6f7", soluk: "#91a8ac", vurgu: "#4cc8d0", turuncu: "#fb923c", yesil: "#4ade80", kirmizi: "#f87171", altin: "#f5c451" };
    const BF = (w, s) => w + " " + s + 'px "Barlow Condensed", system-ui, sans-serif', GF = (w, s) => w + " " + s + 'px "Barlow", system-ui, sans-serif';
    const yaz = (t, px, py, font, renk, hiza) => { x.font = font; x.fillStyle = renk; x.textAlign = hiza || "left"; x.fillText(t, px, py); };
    const sigdir = (t, en, font) => { x.font = font; if (x.measureText(t).width <= en) return t; while (t.length > 1 && x.measureText(t + "…").width > en) t = t.slice(0, -1); return t + "…"; };
    const kutu = (px, py, w, h, yr, renk) => { x.beginPath(); x.roundRect(px, py, w, h, yr); x.fillStyle = renk; x.fill(); };
    // zemin ve saha çizgisi
    x.fillStyle = RK.zemin; x.fillRect(0, 0, W, H);
    x.strokeStyle = "rgba(76,200,208,.10)"; x.lineWidth = 6; x.beginPath(); x.arc(W / 2, H + 120, 560, Math.PI, 2 * Math.PI); x.stroke();
    x.beginPath(); x.arc(W / 2, -180, 420, 0, Math.PI); x.stroke();
    // başlık
    x.font = BF(800, 64); x.textAlign = "left"; x.fillStyle = RK.yazi; x.fillText("POTA ALTI ", 64, 104);
    const bas = x.measureText("POTA ALTI ").width; x.fillStyle = RK.vurgu; x.fillText(n + "-0", 64 + bas, 104);
    yaz(S.veri.lig.toUpperCase() + " · " + (r.lig ? "Lig + play-off" : "Sezon") + " · " + modAdi(), 64, 150, GF(600, 30), RK.soluk);
    // sonuç
    const notu = harfNotu(r.g, n), notRenk = r.g === n ? RK.altin : /^A/.test(notu) ? RK.yesil : /^B/.test(notu) ? RK.vurgu : /^C/.test(notu) ? RK.turuncu : RK.kirmizi;
    yaz(r.g + "-" + (n - r.g), 60, 330, BF(800, 210), RK.yazi);
    x.beginPath(); x.arc(W - 150, 258, 86, 0, 2 * Math.PI); x.fillStyle = RK.kart; x.fill(); x.lineWidth = 6; x.strokeStyle = notRenk; x.stroke();
    yaz(notu, W - 150, 290, BF(800, 92), notRenk, "center");
    const soz = r.lig ? r.lig.soz : unvan(r.g, n), parlak = r.g === n || (r.lig && r.lig.deger === 100);
    yaz(soz, 64, 400, BF(700, 54), parlak ? RK.altin : RK.vurgu);
    if (o2) yaz(sigdir((sr ? "Seri " + sr.a + "-" + sr.b + " · " : "") + "Rakip " + o2.taraf.ad + ": " + o2.g + "-" + (n - o2.g) + (o2.lig ? " · " + o2.lig.soz : ""), W - 128, GF(600, 28)), 64, 446, GF(600, 28), RK.soluk);
    // maç kareleri: iki sıra
    const sira = Math.ceil(n / 2), ara = 8, en = (W - 128 - (sira - 1) * ara) / sira, ky = o2 ? 478 : 448;
    r.maclar.forEach((m, i) => kutu(64 + (i % sira) * (en + ara), ky + Math.floor(i / sira) * (en + ara), en, en, 8, m.g ? RK.yesil : RK.kirmizi));
    // beş
    const yerler = yerlerOf(r.taraf); let py = ky + 2 * (en + ara) + 34;
    r.taraf.bes.forEach((p, i) => {
      kutu(64, py, W - 128, 104, 18, RK.kart);
      x.beginPath(); x.arc(122, py + 52, 34, 0, 2 * Math.PI); x.fillStyle = RK.vurgu; x.fill();
      yaz(yerKisa(yerler[i]), 122, py + 64, BF(800, yerKisa(yerler[i]).length > 2 ? 26 : 36), "#062126", "center");
      const [ad1, ad2] = adParca(p.o.ad);
      yaz(sigdir(ad1, 520, GF(600, 24)), 180, py + 40, GF(600, 24), RK.soluk);
      yaz(sigdir(ad2, 520, BF(700, 44)), 180, py + 84, BF(700, 44), RK.yazi);
      x.beginPath(); x.arc(W - 130, py + 52, 30, 0, 2 * Math.PI); x.fillStyle = RK.kart2; x.fill(); x.lineWidth = 2; x.strokeStyle = RK.cizgi; x.stroke();
      yaz(basHarf(p.t.ad), W - 130, py + 62, BF(700, 26), RK.yazi, "center");
      yaz(sigdir(p.t.ad, 260, GF(600, 24)), W - 176, py + 44, GF(600, 24), RK.yazi, "right");
      yaz(p.t.sezon, W - 176, py + 78, GF(600, 24), RK.soluk, "right");
      py += 116;
    });
    // artılar / eksiler
    const et = (r.h && r.h.etkiler) || [], arti = et.filter((e) => e.d > 0.05).map((e) => e.ad), eksi = et.filter((e) => e.d < -0.05).map((e) => e.ad);
    if (arti.length) yaz(sigdir("＋ " + arti.join(" · "), W - 128, GF(600, 26)), 64, py + 30, GF(600, 26), RK.yesil);
    if (eksi.length) yaz(sigdir("− " + eksi.join(" · "), W - 128, GF(600, 26)), 64, py + (arti.length ? 70 : 30), GF(600, 26), RK.kirmizi);
    yaz("pota-30-0.web.app", 64, H - 44, GF(700, 28), RK.vurgu);
    yaz(new Date().toLocaleDateString("tr-TR"), W - 64, H - 44, GF(600, 26), RK.soluk, "right");
    // paylaş (telefonda paylaşım menüsü), olmazsa indir
    const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
    if (!blob) { toast("Görsel oluşturulamadı"); return; }
    const dosya = new File([blob], "pota-alti-" + n + "-0.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [dosya] })) {
      try { await navigator.share({ files: [dosya], title: "Pota Altı " + n + "-0" }); } catch (e) { /* vazgeçti */ }
      return;
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = dosya.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast("Görsel indirildi");
  }

  let toastZ;
  function toast(t, ms) { const e = $("toast"); e.textContent = t; e.classList.add("goster"); clearTimeout(toastZ); toastZ = setTimeout(() => e.classList.remove("goster"), ms || 2200); }

  // ---- çizim: üst bölüm, saha, öbür beş ----
  function sahaCiz() {
    const g = S.gorunen, taraf = S.taraflar[g], yerler = yerlerOf(taraf);
    const yerlesebilir = aktif() === g && !S.tut;
    const sira = siradaki();
    const izlenen = bakan(sira) && g === sira && S.takim && !S.tut
      ? S.takim.oyuncular.filter((x) => x.k === bakan(sira))[0] || null : null;
    if (S.tasi && (S.tasi.g !== g || !duzenlenebilir(g) || !taraf.bes[S.tasi.i])) S.tasi = null;
    const tasi = S.tasi ? S.tasi.i : null, tasinan = tasi !== null ? taraf.bes[tasi] : null, tasinir = duzenlenebilir(g);
    if (S.mevki && (S.mevki.g !== g || !tasinir || S.sistem !== "bes")) S.mevki = null;
    const mevkili = S.mevki ? S.mevki.i : null;
    $("sahaBaslik").innerHTML = S.cift
      ? "<b>" + kac(taraf.ad === "Sen" ? "Senin beşin" : taraf.ad + (taraf.yz ? " · beşi" : " · beşi")) + hakRozet(taraf) + "</b><span>" +
        (S.bitti ? "" : S.tut && taraf.yz ? "seçimini yaptı" : sira === g && S.takim && !S.cevriliyor ? (taraf.yz ? "düşünüyor…" : "sıra burada") : "") + "</span>"
      : "";
    const rakipMi = S.cift && (taraf.yz || (S.grup ? !!S.cevrim && g !== S.cevrim.ben : S.iki && g === 1));
    $("sahaBaslik").classList.toggle("rakip", rakipMi);
    $("saha").classList.toggle("rakip", rakipMi);
    $("pullar").innerHTML = taraf.bes.map((p, i) => {
      const yer = yerler[i], k = KONUM[i], stil = ' style="left:' + k[0] + "%;top:" + k[1] + '%"';
      if (!p) {
        const aday = tasinan ? tasinan.o : S.secili && yerlesebilir ? S.secili : izlenen, hedef = !!aday, c = hedef ? uyumCarpan(aday, yer) : 1;
        return '<button class="pul' + (hedef ? " hedef" + (c < 1 ? " komsu" : "") : "") + (tasinir && !aoMu(yer) ? " tasinir" : "") + (i === mevkili ? " tasiniyor" : "") + '" data-i="' + i + '"' + stil + ' title="' + yerAdi(yer) +
          (hedef && c < 1 ? " · " + uyumSoz(c) + " ×" + c : "") + '">' +
          '<span class="daire">' + yerKisa(yer) + '</span><span class="etiket">' + (hedef && c < 1 ? "×" + c : yerAdi(yer)) + "</span></button>";
      }
      const c = uyumCarpan(p.o, yer), son = S.son && S.son.taraf === g && S.son.i === i && !S.bitti;
      const hc = tasinan && i !== tasi ? uyumCarpan(tasinan.o, yer) : 1; // taşınan oyuncu buraya geçerse
      return '<div class="pul dolu' + (c < 1 ? " disi" : "") + (son ? " son" : "") + (tasinir ? " tasinir" : "") + (i === tasi || i === mevkili ? " tasiniyor" : tasinan ? " hedef" + (hc < 1 ? " komsu" : "") : "") +
        '" data-i="' + i + '"' + stil + ' title="' + kac(p.o.ad + " · " + p.t.ad + " " + p.t.sezon + " · " + mevkiYaz(p.o) + (c < 1 ? " → " + yerAdi(yer) + " ×" + c : "")) + '">' +
        '<span class="daire">' + logo(p.t.logo, p.t.ad) + '<span class="no">' + yerKisa(yer) + "</span>" + (p.o.tr ? '<span class="tr">TR</span>' : "") + "</span>" +
        '<span class="etiket iki">' + adEtiketi(p.o.ad) + "</span></div>";
    }).join("");
    const mk = $("mevkiSec"); mk.classList.toggle("gizli", mevkili === null); // sahanın boş ortasında: hiçbir yerin üstünü örtmez
    if (mevkili !== null) {
      const kisi = taraf.bes[mevkili] ? taraf.bes[mevkili].o : S.secili && yerlesebilir ? S.secili : null;
      mk.innerHTML = yerMevkileri(taraf, mevkili).map((x) => { const c = kisi ? uyumCarpan(kisi, [x.m]) : 1;
        return '<button data-diz="' + x.d + '" class="' + (x.simdi ? "aktif" : "") + (c < 1 ? " disi" : "") + '" title="' + MEVKI_AD[x.m] + (c < 1 ? " ×" + c : "") + '">' + x.m + "</button>"; }).join("");
    }
    Array.prototype.forEach.call($("pullar").querySelectorAll(".pul"), (b) => {
      b.onclick = () => {
        if (S.mevki) { // mevki seçici açık: kendisine dokunmak kapatır; başka yere dokununca taşıma varsa sürer
          if (S.mevki.i === +b.dataset.i && Date.now() - S.mevki.t < 700) return; // basılı tutmanın kendi tıklaması
          S.mevki = null; if (!S.tasi) { sahaCiz(); return; }
        }
        if (S.tasi) { // basılı tutulan oyuncu: dokunulan yere geçer (doluysa ikisi yer değiştirir); kendisine dokunmak vazgeçer
          const k = S.tasi.i, i = +b.dataset.i;
          if (k === i && Date.now() - S.tasi.t < 700) return; // basılı tutmanın kendi tıklaması
          S.tasi = null;
          if (k !== i) yerDegisGonder(g, k, i); else sahaCiz();
          return;
        }
        if (b.tagName !== "BUTTON") return;
        if (S.secili && aktif() !== null) { if (aktif() !== S.gorunen) { tutmayiBitir(); gorunenYap(aktif()); ciz(); return; } yerlestir(+b.dataset.i); }
        else if (aktif() !== null) { toast("Önce kadrodan bir oyuncu seç"); panelAc(); }
      };
    });
  }

  // Seçim sırasında canlı artı/eksi (2026-11-26 kullanıcı: "insanlar neyi neden seçeceğini bilsin"; "her şey ekside görünür,
  // pick yaptıkça artıya döner"). Yalnız istatistik kuralları, adıyla; eşik yazılmaz. Artılar ve ihtiyaçlar (şutör, blok,
  // ribaund, pas) baştan kırmızı, tutunca yeşile döner; taşmalar (top kaybı, top kullanımı, üçlüksüz uzunlar) yalnız olunca
  // kırmızı görünür. Kadro kimyası ve Sıcak / Soğuk eller sonuca kalır. Gizli modda ve maç motorunda yok.
  function canliCipler(taraf) {
    if (ayar.zor) return "";
    const K = kural(), os = taraf.bes.filter(Boolean).map((p) => p.o);
    const top = (k) => os.reduce((a, o) => a + (o[k] || 0), 0), say = (f) => os.filter(f).length, en = (k) => os.reduce((a, o) => Math.max(a, o[k] || 0), 0);
    // 2026-12-17 (kullanıcı: "şu kısmı daha güzel yapalım") kart düzeni; 2026-12-25 (kullanıcı: "istersen daha güzelleştirebilirsin"):
    // beş dalın toplamı yan yana kutuda, altında ihtiyaçlar. Aynı gece (kullanıcı: "bu göstergeleri yapmayalım, insanlar takip edemesin;
    // bakıp bakıp 5 yaparlar, bilginin önemi kalmaz"): artı kuralların göstergeleri kalktı (Dengeli beş sayacı, dalların rengi ve basamak
    // çizgileri, Dış şut bol). Toplamlar renksiz; neyin yettiğini oyuncu bilir, tutan kurallar sezon sonunda görünür. Eksiler uyarmaya devam eder.
    const kt = (iyi, ad, b, bn) => '<span class="kt ' + (iyi ? "ok" : "yok") + '"><i class="ik">' + (iyi ? "✓" : "✕") + "</i>" + ad + nokta(b, bn) + "</span>";
    const bas = (ad, l) => { const n = l.filter(Boolean).length; return '<div class="pn-bas"><b>' + ad + '</b><span class="pn-yol"><i style="width:' + 100 * n / l.length + '%"></i></span><em>' + n + "/" + l.length + "</em></div>"; };
    const asT = top("as"), blM = en("bl"), kul = top("kul"), pay = kul > 0 ? 100 * en("kul") / kul : 0;
    const sutor = en("u3") >= K.sutor[0][0] - EPS || say((o) => (o.u3 || 0) >= K.dis - EPS) >= 4; // Dış şut bol tutarsa "Şutör yok" düşer
    const pota = blM >= K.potaBos[0][0] - EPS, rib = top("rb") >= K.rb[0][0] - EPS, pas = asT >= K.asAlt[0][0] - EPS;
    const uyari = [];
    if (basUst(top("tk"), K.tk[0])) uyari.push([false, "Top kaybı baremi", basUst(top("tk"), K.tk[0]), K.tk[0].length]);
    if (K.kul && basAsiri(kul, K.kul[0])) uyari.push([false, "Top yetmiyor", basAsiri(kul, K.kul[0]), K.kul[0].length]); // kural tablosunda varsa
    if (os.length === 5 && basAsiri(pay, K.tekKisi[0])) uyari.push([false, "Topu tek kişi tutuyor", basAsiri(pay, K.tekKisi[0]), K.tekKisi[0].length]);
    if (say((o) => o.uz && (o.u3 || 0) < K.boyali - EPS) >= 2) uyari.push([false, "Boyalı alan kalabalık"]);
    const iht = [[sutor, sutor ? "Şutör var" : "Şutör yok"], [pota, pota ? "Pota korunuyor" : "Pota boş"], [rib, rib ? "Ribaund tamam" : "Ribaund alan yok"], [pas, pas ? "Paylaşım iyi" : "Paylaşım zayıf"]];
    return '<div class="pano"><div class="pn-bas"><b>Beşinin toplamı</b></div>' +
      '<div class="pn-dal">' + dallar(os).map((x) => '<span class="dl"><small>' + x.ad + "</small><b>" + virgul1(x.x) + "</b></span>").join("") + "</div>" +
      bas("İhtiyaçlar", iht.map((x) => x[0])) + '<div class="pn-iht">' + iht.map((x) => kt(x[0], x[1])).join("") + "</div>" +
      (uyari.length ? '<div class="pn-uyari"><b>Dikkat</b>' + uyari.map((x) => '<span class="kt">' + x[1] + nokta(x[2], x[3]) + "</span>").join("") + "</div>" : "") + "</div>";
  }
  // odada sırası gelen başka bir oyuncunun baktığı oyuncu (kodu), yoksa null
  function bakan(sira) { return S.cevrim && sira !== null && sira !== S.cevrim.ben ? (S.bakiyor || {})[sira] || null : null; }
  // 2026-12-18 (kullanıcı): her takımın değiştirme hakkı (başka takım / başka sezon) kaldı mı, kartta ve saha başlığında
  function hakRozet(t) {
    if (!S.cift || S.kaynak === "sabit" || S.bitti || !t) return "";
    return '<i class="hak ' + (t.atlaHak > 0 ? "var" : "yok") + '" title="Başka takım ya da başka sezon, oyun başına 1">Değiştirme ' + (t.atlaHak > 0 ? "✓" : "✕") + "</i>";
  }
  function hazirCipi() {
    const d = S.taraflar.filter((t, i) => i !== S.cevrim.ben), h = d.filter((t) => t.hazir);
    if (!h.length) return "";
    if (d.length > 1 && h.length === d.length && !S.taraflar[S.cevrim.ben].hazir) return '<span class="cip eksik">Herkes seni bekliyor</span>';
    return '<span class="cip tamam">' + (d.length === 1 ? kac(h[0].ad) + " hazır" : h.length + "/" + d.length + " hazır") + "</span>";
  }
  function ustCiz() {
    const g = S.gorunen, taraf = S.taraflar[g], secilen = 5 - bosSayisi(taraf);
    const tur = Math.min(5, secilen + (S.bitti || secilen === 5 ? 0 : 1));
    $("turAd").innerHTML = (S.bitti || hepsiDolu() ? (S.cift ? "Beşler hazır" : "Beşin hazır") : "Tur " + tur + " <span>/ 5</span>");
    $("cubuklar").innerHTML = [0, 1, 2, 3, 4].map((i) => '<i class="' + (i < secilen ? "dolu" : "") + '"></i>').join("");
    const tr = trSayisi(taraf), sira = siradaki();
    $("durum").innerHTML = '<span class="cip ' + (tr >= minTr() ? "tamam" : "eksik") + '">Türk ' + tr + "/" + minTr() + "</span>" +
      // diziliş çipi 2026-11-26'da kaldırıldı (kullanıcı: sahanın üstünde zaten yazıyor)
      // değiştirme hakkı (başka takım / başka sezon, toplam): 2026-11-20 kullanıcı
      (S.cift && S.kaynak === "sabit" ? "" : '<span class="cip ' + (taraf.atlaHak > 0 ? "" : "eksik") + '" title="Başka takım ya da başka sezon, oyun başına toplam 1">Değiştirme hakkı ' + taraf.atlaHak + "</span>") +
      // beşin toplam top kullanımı çipi 2026-11-26'da kaldırıldı (kullanıcı); sınır aşılınca "Top yetmiyor" çipi çıkar
      (S.cift && !S.bitti && S.takim && !S.cevriliyor && sira !== null ? '<span class="cip sira">Sıra: ' + kac(S.taraflar[sira].ad) + "</span>" : "") +
      (S.secili ? '<span class="cip sira">Seçili: ' + kac(soyad(S.secili.ad)) + " → sahada bir yere dokun</span>" + '<button class="cip birak" data-birak="1">✕ Vazgeç</button>' : "") +
      (bakan(sira) && S.takim && S.takim.oyuncular.some((x) => x.k === bakan(sira))
        ? '<span class="cip eksik">' + kac(S.taraflar[sira].ad) + " bakıyor: " + kac(soyad(S.takim.oyuncular.filter((x) => x.k === bakan(sira))[0].ad)) + "</span>" : "") +
      (S.cevrim && S.odaSkor.some((x) => x > 0) ? '<span class="cip">' + (S.oyunNo + 1) + ". oyun · Oda: " + (S.grup ? S.taraflar.map((t, i) => kac(t.ad) + " " + S.odaSkor[i]).join(" · ") : S.odaSkor[0] + "-" + S.odaSkor[1]) + "</span>" : "") +
      (S.cevrim && !S.bitti && hepsiDolu() ? hazirCipi() : "") +
      canliCipler(taraf); // kural panosu en altta, tam satır
    Array.prototype.forEach.call(document.querySelectorAll("[data-birak]"), (b) => { b.onclick = secimiBirak; });
    dizCiz(taraf);
    const dolu = hepsiDolu(), sabit = S.cift && S.kaynak === "sabit";
    $("cevir").disabled = !S.basladi || S.cevriliyor || !!S.takim || dolu || S.bitti;
    const cevirenBen = !S.cevrim || sira === S.cevrim.ben;
    $("cevir").textContent = S.cevriliyor ? "Dönüyor…" : S.takim ? (sira !== null && S.taraflar[sira].yz ? "AI seçiyor…" : S.iki && sira !== null ? "Sıra: " + S.taraflar[sira].ad : "Oyuncunu seç")
      : cevirenBen ? "Çevir" : "Çarkı " + (sira !== null ? S.taraflar[sira].ad : "rakip") + " çevirecek";
    if (!cevirenBen) $("cevir").disabled = true;
    $("cevir").classList.toggle("gizli", dolu || S.bitti || sabit || (S.cift && !S.basladi));
    $("oyna").classList.toggle("gizli", !dolu || S.bitti);
    oynaDugmesi($("oyna"));
    $("atlaTakim").disabled = !atlamaSerbest("takim");
    $("atlaSezon").disabled = !atlamaSerbest("sezon");
    const hakSahibi = S.cift ? S.taraflar[aktif() !== null ? aktif() : (S.cevrim ? S.cevrim.ben : g)] : null;
    $("atlaTakim").textContent = "Başka takım";
    $("atlaSezon").textContent = "Başka sezon";
    $("atlaSezon").title = S.takim && !baskaSezonVar() ? "Bu kulübün başka sezonu yok" : "Oyun başına 1 değiştirme hakkı (takım ya da sezon)" + (S.cift && !S.grup ? ", yalnız turun ilk seçimini yapan" : "");
    $("atlaTakim").title = S.takim && !baskaTakimVar() ? "Bu sezonun başka takımı kalmadı" : "Aynı sezondan başka bir kulüp · oyun başına 1 değiştirme hakkı (takım ya da sezon)" + (S.cift && !S.grup ? ", yalnız turun ilk seçimini yapan" : "");
    $("atlaTakim").classList.toggle("gizli", S.cift && S.kaynak === "sabit"); $("atlaSezon").classList.toggle("gizli", S.cift && S.kaynak === "sabit");
    $("yzBes").classList.toggle("gizli", !S.cift || S.grup); $("grupBesler").classList.toggle("gizli", !S.grup);
    if (S.grup) { // 2026-12-17 (kullanıcı: "grup oyununda bütün takımlar görünsün"): sahada olmayan her beş ayrı kart; dokununca sahaya gelir
      const sira = siradaki();
      $("grupBesler").innerHTML = S.taraflar.map((ot, o) => {
        // 2026-12-18 (kullanıcı): sahadaki beş de listede, kaç kişi varsa o kadar kart
        const yerler = yerlerOf(ot), n = 5 - bosSayisi(ot), siraBunda = !S.bitti && sira === o, sahada = o === g;
        return '<button class="yz-bes' + (siraBunda ? " sirada" : "") + (sahada ? " gorunen" : "") + '" data-o="' + o + '" title="' + (sahada ? "Bu beş sahada" : "Sahada bu beşi göster") + '"><h3><b>' + kac(S.cevrim && o === S.cevrim.ben ? "Senin beşin" : ot.ad) +
          '<span class="sayi">' + n + "/5</span>" + (siraBunda ? '<span class="sira-rozet">sırada</span>' : "") + hakRozet(ot) + "</b><span>" + (sahada ? "● sahada" : "sahada göster") + "</span></h3>" +
          '<div class="mini">' + ot.bes.map((p, i) => p
            ? '<div class="' + (S.son && S.son.taraf === o && S.son.i === i && !S.bitti ? "son" : "") + '" title="' + kac(p.o.ad + " · " + p.t.ad + " " + p.t.sezon) + '">' + logo(p.t.logo, p.t.ad) + '<span class="mini-isim">' + adEtiketi(p.o.ad) + "</span></div>"
            : "<div><b>" + yerKisa(yerler[i]) + "</b>boş</div>").join("") + "</div></button>";
      }).join("");
      Array.prototype.forEach.call($("grupBesler").querySelectorAll("[data-o]"), (b) => {
        b.onclick = () => besGoster(+b.dataset.o);
      });
    } else if (S.cift) { // sahada görünmeyen öbür beş: dokununca sahaya gelir
      const o = S.grup ? (g + 1) % S.taraflar.length : 1 - g, ot = S.taraflar[o], yerler = yerlerOf(ot); // grupta sıradaki oyuncu, dokundukça döner
      $("digerAd").textContent = ot.ad === "Sen" ? "Senin beşin" : ot.ad;
      $("yzEtiket").textContent = (ot.yz ? YZ_AD[S.zorluk] + " · " : "") + "sahada göster";
      $("yzMini").innerHTML = ot.bes.map((p, i) => p
        ? '<div class="' + (S.son && S.son.taraf === o && S.son.i === i && !S.bitti ? "son" : "") + '" title="' + kac(p.o.ad + " · " + p.t.ad + " " + p.t.sezon) + '">' + logo(p.t.logo, p.t.ad) + '<span class="mini-isim">' + adEtiketi(p.o.ad) + "</span>" + "</div>"
        : "<div><b>" + yerKisa(yerler[i]) + "</b>boş</div>").join("");
    }
  }

  // ---- çizim: kadro paneli ----
  function panelAc() { S.panelElle = "acik"; panelDurum(); }
  // yanlışlıkla dokunulan oyuncuyu yerleştirmeden bırak, listeye dön
  function secimiBirak() {
    if (!S.secili) return;
    S.secili = null; bakiyorGonder(null); S.panelElle = "acik";
    ustCiz(); sahaCiz(); if (S.takim) listeCiz(); panelDurum();
  }
  function panelDurum() {
    const p = $("panel");
    let d = "";
    if (S.cift && !S.basladi) d = "acik";
    else if (kadromAcik()) d = S.panelElle || "acik"; // kendi beşin: çark dönerken de kapanmaz
    else if (S.takim && !S.cevriliyor && !S.bitti) d = S.panelElle || (S.secili || S.tut ? "kucuk" : "acik");
    p.classList.toggle("acik", d === "acik");
    p.classList.toggle("kucuk", d === "kucuk");
    p.classList.toggle("yarim", oku("panelBoy", "tam") === "yarim");
    // telefonda tutamaktan sürüklenerek ayarlanan boy (ekranın %'si); Küçült/Büyüt düğmesi bunu sıfırlar
    const vh = oku("panelVh", 0), ozel = vh && d === "acik" && window.innerWidth < 900;
    p.style.height = p.style.maxHeight = ozel ? vh + "vh" : "";
  }

  function kadroCiz() {
    const k = $("kadro");
    if (S.cevrim && !S.basladi) { beklemeCiz(); return; }
    if (S.cift && !S.basladi) { kurulumCiz(); return; }
    const kadrom = panelKadrom(), dolu = hepsiDolu();
    // Pick / Kadrom (2026-12-15, kullanıcı: "7 kişi oynarken kendi takımına bakmak zor"): odada panel ya çıkan kadroyu ya kendi beşini gösterir.
    // 2027-01-01: Kadrom çark dönerken ve iki çevirme arasında da açık kalır
    const gor = S.cevrim && !dolu && !S.bitti ? '<div class="secici panel-gor" id="panelGor"><button data-g="pick" class="' + (kadrom ? "" : "aktif") + '">Pick</button><button data-g="kadrom" class="' + (kadrom ? "aktif" : "") + '">Kadrom ' +
      (5 - bosSayisi(S.taraflar[S.cevrim.ben])) + "/5</button></div>" : "";
    const gorBagla = () => Array.prototype.forEach.call(document.querySelectorAll("#panelGor [data-g]"), (b) => { b.onclick = () => { S.panelGor = b.dataset.g; if (siradaki() !== S.cevrim.ben || b.dataset.g === "pick") S.kadromIste = b.dataset.g === "kadrom"; S.panelElle = null; kadroCiz(); panelDurum(); }; });
    if (S.cevriliyor && !kadrom) { k.innerHTML = gor + '<div class="bos"><div class="buyuk">…</div>Çark dönüyor</div>'; gorBagla(); return; }
    if (!S.takim && !kadrom) {
      k.innerHTML = gor + (dolu
        ? '<div class="bos"><div class="buyuk">' + (S.cift ? "Beşler hazır" : "Beşin hazır") + "</div>" + (S.bitti ? "Sezon oynandı." : "") +
          (S.bitti ? "" : '<button class="ana-btn turuncu" id="oynaSag" style="margin-top:16px">Sezonu oyna ▶</button>') +
          (duzenlenebilir(S.gorunen) ? '<div class="ipucu">Yer değiştirmek için oyuncuya basılı tut</div>' : "") + "</div>"
        : '<div class="bos"><div class="buyuk">' + S.veri.mac + "-0</div>“Çevir”e bas: rastgele bir kulüp ve sezon çıksın, kadrosundan bir oyuncu seç." +
          '<div class="ipucu">' + S.veri.takimlar.length + " takım-sezon, " + S.veri.takimlar.reduce((a, t) => a + t.oyuncular.length, 0) + " oyuncu-sezon</div></div>");
      gorBagla();
      if ($("oynaSag")) { $("oynaSag").onclick = oynaBas; oynaDugmesi($("oynaSag")); }
      return;
    }
    const t = S.takim;
    k.innerHTML = '<div class="panel-ust"><div class="secili-serit" id="seciliSerit"></div><button class="panel-boy" id="panelBoy"></button></div>' + gor +
      (kadrom ? '<div class="liste" id="liste"></div><div class="ipucu" id="kadroIpucu"></div>' : '<div class="panel-bas">' + logo(t.logo, t.ad) + '<div><div class="adi">' + kac(t.ad) + '</div><div class="alt">' + t.lig.toUpperCase() + " " + t.sezon +
      (t.gercek ? (t.devam ? " · şu ana kadar <b>" : " · gerçek <b>") + t.gercek + "</b>" + (t.sira ? " (" + t.sira + ".)" : "") : "") + "</div></div></div>" +
      '<div class="arac"><input id="ara" type="search" placeholder="Oyuncu ara" value="' + kac(S.ara) + '" autocomplete="off"></div>' +
      '<div class="suzgec-satir"><div class="suzgec" id="suzgec">' + (S.sistem === "ao" ? [0, "A", "O"] : [0, 1, 2, 3, 4, 5]).map((m) => '<button data-m="' + m + '" class="' + (S.suzgec === m ? "aktif" : "") + '" title="' +
        (!m ? "Bütün mevkiler" : m === "A" ? "Kısa" : m === "O" ? "Uzun" : MEVKI_AD[m]) + '">' + (!m ? "Tümü" : m === "A" ? "Kısa" : m === "O" ? "Uzun" : m) + "</button>").join("") + "</div>" +
      (ayar.zor ? "" : '<select id="sirala" aria-label="Sırala">' + Object.keys(SIRALAR).map((s) => '<option value="' + s + '"' + (S.sirala === s ? " selected" : "") + ">" + SIRALAR[s] + "</option>").join("") + "</select>") + "</div>" +
      '<div class="liste" id="liste"></div><div class="ipucu" id="kadroIpucu"></div>');
    gorBagla();
    $("panelBoy").onclick = () => { yaz("panelBoy", oku("panelBoy", "tam") === "yarim" ? "tam" : "yarim"); yaz("panelVh", 0); S.panelElle = "acik"; panelDurum(); listeCiz(); };
    if (kadrom) { listeCiz(); return; }
    $("ara").oninput = (e) => { S.ara = e.target.value; listeCiz(); };
    if ($("sirala")) $("sirala").onchange = (e) => { S.sirala = e.target.value; listeCiz(); };
    Array.prototype.forEach.call($("suzgec").children, (b) => { b.onclick = () => { S.suzgec = isNaN(+b.dataset.m) ? b.dataset.m : +b.dataset.m; Array.prototype.forEach.call($("suzgec").children, (x) => x.classList.toggle("aktif", x === b)); listeCiz(); }; });
    listeCiz();
  }

  function kadromAcik() { return !!S.cevrim && S.basladi && S.panelGor === "kadrom" && !S.bitti && !hepsiDolu(); }
  function panelKadrom() { // sıra sana geldiyse ya da sana kadro çıktıysa panel Pick'e döner; sonra istersen Kadrom'a geçersin
    if (!S.cevrim) return false;
    const sira = siradaki(), an = sira + ":" + S.tur + ":" + (S.takim ? S.takim.id : "");
    if (sira === S.cevrim.ben && an !== S.panelAn) { if (S.panelGor === "kadrom") S.panelElle = null; S.panelGor = "pick"; }
    else if (sira !== S.cevrim.ben && S.kadromIste) S.panelGor = "kadrom"; // sıran geçti: açık bıraktığın kadron geri gelir
    S.panelAn = an;
    return kadromAcik();
  }
  function kadromCiz(sira) { // odada kendi beşin, panelde liste gibi (yer · oyuncu · takım-sezon · VP)
    const ben = S.taraflar[S.cevrim.ben], yerler = yerlerOf(ben);
    $("liste").innerHTML = ben.bes.map((p, i) => p
      ? '<div class="oy kadrom' + (S.son && S.son.taraf === S.cevrim.ben && S.son.i === i ? " son" : "") + '"><span class="mk">' + yerKisa(yerler[i]) + '</span><div style="min-width:0"><div class="isim">' + kac(p.o.ad) + trRozet(p.o) +
        '</div><div class="ust">' + kac(p.t.ad) + " " + p.t.sezon + " · " + mevkiUzun(p.o) + "</div>" + (ayar.zor ? "" : '<div class="sayilar">' + sayi1(p.o.sy) + " <span>sy</span> · " + sayi1(p.o.rb) + " <span>rb</span> · " + sayi1(p.o.as) + " <span>as</span></div>") +
        "</div>" + (ayar.zor ? "" : '<div class="vp"><b>' + sayi1(p.o.vp) + "</b><span>VP</span></div>") + "</div>"
      : '<div class="oy kadrom bos-yer"><span class="mk">' + yerKisa(yerler[i]) + '</span><div><div class="isim">' + yerAdi(yerler[i]) + '</div><div class="ust">boş</div></div><div></div></div>').join("");
    $("seciliSerit").innerHTML = '<span class="soluk">' + (sira === S.cevrim.ben ? "Sıra sende" : sira !== null ? "Sıra: " + kac(S.taraflar[sira].ad) : "") + "</span>";
    $("panelBoy").textContent = oku("panelBoy", "tam") === "yarim" ? "▴ Büyüt" : "▾ Küçült";
    $("kadroIpucu").innerHTML = trZorunlu(ben) ? "Kalan yerler Türk oyuncu olmalı." : "";
  }
  function listeCiz() {
    if (panelKadrom()) { kadromCiz(siradaki()); return; }
    const t = S.takim, zor = ayar.zor, sira = siradaki(), a = aktif();
    const taraf = S.taraflar[a !== null ? a : S.gorunen];
    const ara = S.ara.toLocaleUpperCase("tr").trim();
    let oy = t.oyuncular.filter((o) => (!S.suzgec || (typeof S.suzgec === "string" ? kat(o).indexOf(S.suzgec) >= 0 : o.p.indexOf(S.suzgec) >= 0)) && (!ara || o.ad.indexOf(ara) >= 0 || o.ad.indexOf(S.ara.toUpperCase().trim()) >= 0));
    if (zor) oy = oy.slice().sort((x, y) => x.ad.localeCompare(y.ad, "tr"));
    else if (S.sirala !== "dk") oy = oy.slice().sort((x, y) => (y[S.sirala] || 0) - (x[S.sirala] || 0));
    // 2026-12-25 (kullanıcı: "blok, top çalma, ribaund, üçlük, onlara bakıp seçim yapsınlar"): telefonda satır sığmıyor, blok hiç görünmüyordu;
    // beş dal ilk satırda, kullanım ve top kaybı mevki satırında
    const sayilar = (o) => zor ? "" : '<div class="sayilar">' + sayi1(o.sy) + " <span>sy</span> · " + sayi1(o.rb) + " <span>rb</span> · " + sayi1(o.as) + " <span>as</span> · " + sayi1(o.st) + ' <span title="Top çalma">tç</span> · ' +
      sayi1(o.bl) + ' <span title="Blok">blk</span> · ' + sayi1(o.u3) + ' <span title="Maç başı isabetli üçlük">3lük</span></div>';
    const kulTk = (o) => zor ? "" : ' · <span title="' + BASLIK_UZUN.kul + '">' + sayi1(o.kul) + ' kul</span> · <span title="Top kaybı">' + sayi1(o.tk) + " tk</span>";
    const sag = (o) => zor ? '<div class="vp"><b>' + o.mac + "</b><span>maç</span></div>" : '<div class="vp" title="Verimlilik puanı"><b>' + sayi1(o.vp) + "</b><span>VP</span></div>";
    $("liste").innerHTML = oy.length ? oy.map((o) => {
      const neden = secilebilir(taraf, o), kim = S.alinan[alinanAnahtar(t, o)];
      const bakilan = !!bakan(sira) && bakan(sira) === o.k;
      return '<button class="oy' + (neden || a === null ? " kapali" : "") + (S.secili && S.secili.k === o.k ? " sec" : "") + (bakilan ? " bakiyor" : "") + '" data-k="' + o.k + '" title="' +
        kac(neden || (o.ulke || "") + (o.boy ? " · " + o.boy + " cm" : "") + (o.ts ? " · şut isabeti (TS) %" + Math.round(o.ts * 100) : "")) + '">' +
        mkRozet(o) + '<div style="min-width:0"><div class="isim">' + kac(o.ad) + trRozet(o) +
        (kim !== undefined ? '<span class="alindi">' + kac(S.taraflar[kim].ad === "Sen" ? "sende" : S.taraflar[kim].ad) + "</span>" : "") +
        (bakilan ? '<span class="alindi">' + kac(S.taraflar[sira].ad) + " bakıyor</span>" : "") +
        '</div><div class="ust">' + mevkiUzun(o) + " · " + o.mac + " maç" + (zor ? "" : " · " + o.dk.toFixed(0) + " dk" + kulTk(o)) + "</div>" + sayilar(o) + "</div>" + sag(o) + "</button>";
    }).join("") : '<div class="bos" style="padding:20px">Bu süzgeçle oyuncu yok</div>';
    // panelin üst şeridi (telefonda panel küçükken de görünür) ve panel içindeki beş (telefonda sahayı görmeden seçtiklerin)
    $("seciliSerit").innerHTML = S.secili ? "Seçili: <b>" + kac(S.secili.ad) + '</b> <button class="cip birak" data-birak="1">✕ Vazgeç</button>'
      : a !== null && !zor && taraf.bes.some(Boolean) ? '<span class="soluk bes-ozet">' + dallar(taraf.bes.filter(Boolean).map((p) => p.o)).map((x) => '<b>' + virgul1(x.x) + "</b> " + DAL_KISA[x.ad]).join(" · ") + "</span>" // beşinin toplamları
      : '<span class="soluk">' + (a !== null ? "Oyuncu seç" : sira !== null ? "Sıra: " + kac(S.taraflar[sira].ad) : "") + "</span>";
    $("panelBoy").textContent = oku("panelBoy", "tam") === "yarim" ? "▴ Büyüt" : "▾ Küçült";
    Array.prototype.forEach.call(document.querySelectorAll("#seciliSerit [data-birak]"), (b) => { b.onclick = secimiBirak; });
    $("kadroIpucu").innerHTML = sira !== null && S.taraflar[sira].yz ? "<b>AI düşünüyor…</b>"
      : S.secili ? "<b>" + kac(S.secili.ad) + "</b> (" + mevkiUzun(S.secili) + ") seçildi: sahada parlayan bir yere dokun."
      : (S.iki && a !== null ? "<b>Sıra: " + kac(S.taraflar[a].ad) + ".</b> " : "") + "Bir oyuncuya dokun, sonra sahada bir yer seç." + (a !== null && trZorunlu(S.taraflar[a]) ? " Kalan yerler Türk oyuncu olmalı." : "") +
        (duzenlenebilir(S.gorunen) && S.taraflar[S.gorunen].bes.some(Boolean) ? " Yerini değiştirmek için sahadaki oyuncuya basılı tut." : "");
    Array.prototype.forEach.call($("liste").querySelectorAll(".oy"), (r) => {
      r.onclick = () => {
        const ak = aktif();
        if (ak === null) { const s = siradaki(); toast(s !== null && S.taraflar[s].yz ? "Sıra AI'da" : "Bu tur seçimler tamam"); return; }
        const o = t.oyuncular.filter((x) => String(x.k) === r.dataset.k)[0], neden = secilebilir(S.taraflar[ak], o);
        if (neden) { toast(neden); return; }
        S.secili = S.secili && S.secili.k === o.k ? null : o;
        S.panelElle = null; S.tasi = null;
        tutmayiBitir(); gorunenYap(ak);
        bakiyorGonder(S.secili ? S.secili.k : null);
        ustCiz(); sahaCiz(); listeCiz(); panelDurum();
        if (S.secili && dar()) $("saha").scrollIntoView({ behavior: "smooth", block: "center" });
      };
    });
  }

  function ciz() {
    ustCiz();
    sahaCiz();
    kadroCiz();
    panelDurum();
  }

  // ---- iki taraflı modların kurulumu (vs AI, 2 kişi) ----
  function kulupler() {
    const m = {};
    S.veri.takimlar.forEach((t) => {
      if (t.oyuncular.length < 10) return; // tek kadrodan iki kişi 10 oyuncu seçer
      const x = m[t.kulup] || (m[t.kulup] = { kulup: t.kulup, ad: t.ad, son: t.sezon, sezonlar: [] });
      x.sezonlar.push(t); if (t.sezon > x.son) { x.son = t.sezon; x.ad = t.ad; }
    });
    return Object.values(m).sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
  }
  function kurulumCiz() {
    const k = $("kadro"), kl = kulupler();
    const secK = oku("yzKulup:" + S.veri.lig, null), kulup = kl.filter((x) => String(x.kulup) === String(secK))[0] || kl[0];
    const sezonlar = kulup.sezonlar.slice().sort((a, b) => (a.sezon < b.sezon ? 1 : -1));
    if (S.iki && S.ikiTur === "uzak") { uzakKurulumCiz(); return; }
    k.innerHTML = '<div class="kurulum">' + (S.iki ? ikiTurSecici() : "") +
      (S.yzMod
        ? '<h3>vs AI</h3><div class="ipucu">Sen ve AI sırayla seçersiniz; her tur ilk seçen değişir. AI seçince onun beşi birkaç saniye sahada görünür. Beşler dolunca iki sezon oynanır, sonra 7 maçlık seri.</div>' +
          '<label>AI zorluğu</label><div class="secici" id="yzZorSec">' + ["kolay", "orta", "zor"].map((z) => '<button data-z="' + z + '" class="' + (S.zorluk === z ? "aktif" : "") + '">' + YZ_AD[z] + "</button>").join("") + "</div>" +
          '<div class="ipucu">Kolay: yalnız oyuncunun gücüne bakar, en iyi birkaç oyuncu arasından rastgele seçer · Orta: beşin bütününe bakar, kadro çok kötüyse atlar · Zor: hep en iyisini alır, dizilişi seçer, kadro beklenenden kötüyse başka takım/sezon ister.</div>'
        : '<h3>2 kişi · bu cihazda</h3><div class="ipucu">Aynı telefonda ya da bilgisayarda sırayla oynarsınız; her tur ilk seçen değişir. Sıra kimdeyse saha onun beşini gösterir, cihazı ona verin. Beşler dolunca iki sezon oynanır, sonra 7 maçlık seri.</div>' +
          '<label>Oyuncular</label><input id="ad1" maxlength="16" value="' + kac(S.taraflar[0].ad) + '" placeholder="1. oyuncu"><input id="ad2" maxlength="16" value="' + kac(S.taraflar[1].ad) + '" placeholder="2. oyuncu">') +
      '<label>Oyuncu havuzu</label><div class="secici" id="yzKaynakSec"><button data-k="cark" class="' + (S.kaynak === "cark" ? "aktif" : "") + '">Her tur çark</button><button data-k="sabit" class="' + (S.kaynak === "sabit" ? "aktif" : "") + '">Tek takım-sezon</button></div>' +
      (S.kaynak === "sabit"
        ? '<label>Takım</label><select id="yzKulup">' + kl.map((x) => '<option value="' + x.kulup + '"' + (x === kulup ? " selected" : "") + ">" + kac(x.ad) + " (" + x.sezonlar.length + " sezon)</option>").join("") + "</select>" +
          '<label>Sezon</label><select id="yzSezon">' + sezonlar.map((t) => '<option value="' + t.id + '">' + t.sezon + " · " + kac(t.ad) + (t.gercek ? " · " + t.gercek : "") + " · " + t.oyuncular.length + " oyuncu</option>").join("") + "</select>" +
          '<div class="ipucu">İkiniz de bu kadrodan seçersiniz (toplam 10 oyuncu). Yeterli Türk yoksa Türk kuralı gevşer.</div>'
        : "") +
      '<button class="ana-btn" id="yzBasla" style="margin-top:16px">Başla</button></div>';
    ikiTurBagla();
    if ($("yzZorSec")) Array.prototype.forEach.call($("yzZorSec").children, (b) => { b.onclick = () => { S.zorluk = ayar.yzZorluk = b.dataset.z; yaz("yzZorluk", S.zorluk); kurulumCiz(); }; });
    const adKaydet = () => {
      if (!$("ad1")) return;
      const a1 = $("ad1").value.trim() || "Oyuncu 1", a2 = $("ad2").value.trim() || "Oyuncu 2";
      S.taraflar[0].ad = a1; S.taraflar[1].ad = a2 === a1 ? a2 + " (2)" : a2; yaz("ad1", a1); yaz("ad2", a2);
    };
    Array.prototype.forEach.call($("yzKaynakSec").children, (b) => { b.onclick = () => { adKaydet(); S.kaynak = ayar.yzKaynak = b.dataset.k; yaz("yzKaynak", S.kaynak); kuralYaz(); ciz(); }; });
    if ($("yzKulup")) $("yzKulup").onchange = (e) => { adKaydet(); yaz("yzKulup:" + S.veri.lig, e.target.value); kurulumCiz(); };
    $("yzBasla").onclick = () => {
      adKaydet();
      S.basladi = true; kuralYaz();
      if (S.kaynak !== "sabit") { ciz(); return; }
      const t = S.veri.takimlar.filter((x) => x.id === $("yzSezon").value)[0];
      S.sabit = t; S.cekilen[t.id] = 1;
      const turk = t.oyuncular.filter((o) => o.tr).length;
      if (turk < 2 * minTr()) { S.minTrOzel = Math.floor(turk / 2); toast("Kadroda " + turk + " Türk var: Türk kuralı " + S.minTrOzel + "'e indi"); }
      kuralYaz();
      takimGeldi(t);
    };
  }

  // ---- çevrim içi oda: 2 kişi, ayrı telefonlar ----
  // Her hamle (çark, seçim, diziliş) odaya yazılır; iki telefon aynı hamle listesini aynı sırayla uygular,
  // böylece durum hep aynı kalır. Sayfa yenilenirse liste baştan (animasyonsuz) uygulanır.
  const KOD_HARF = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  function kodUret() { let k = ""; for (let i = 0; i < 5; i++) k += KOD_HARF[Math.floor(Math.random() * KOD_HARF.length)]; return k; }
  function odaAdresi(kod) { return location.origin + location.pathname + "?oda=" + kod; }
  function adresiAyarla(kod) { try { history.replaceState(null, "", kod ? "?oda=" + kod : location.pathname); } catch (e) { /* yok */ } }
  function ikiTurSecici() {
    return '<div class="secici" id="ikiTurSec" style="margin-bottom:10px"><button data-t="uzak" class="' + (S.ikiTur === "uzak" ? "aktif" : "") + '">Ayrı telefonlar</button>' +
      '<button data-t="yerel" class="' + (S.ikiTur === "yerel" ? "aktif" : "") + '">Bu cihazda</button></div>';
  }
  function ikiTurBagla() {
    if (!$("ikiTurSec")) return;
    Array.prototype.forEach.call($("ikiTurSec").children, (b) => { b.onclick = () => { S.ikiTur = b.dataset.t; yaz("ikiTur", S.ikiTur); kurulumCiz(); }; });
  }
  function havuzSecimi(kl, kulup, sezonlar) {
    return '<label>Oyuncu havuzu</label><div class="secici" id="yzKaynakSec"><button data-k="cark" class="' + (S.kaynak === "cark" ? "aktif" : "") + '">Her tur çark</button><button data-k="sabit" class="' + (S.kaynak === "sabit" ? "aktif" : "") + '">Tek takım-sezon</button></div>' +
      (S.kaynak === "sabit"
        ? '<label>Takım</label><select id="yzKulup">' + kl.map((x) => '<option value="' + x.kulup + '"' + (x === kulup ? " selected" : "") + ">" + kac(x.ad) + " (" + x.sezonlar.length + " sezon)</option>").join("") + "</select>" +
          '<label>Sezon</label><select id="yzSezon">' + sezonlar.map((t) => '<option value="' + t.id + '">' + t.sezon + " · " + kac(t.ad) + (t.gercek ? " · " + t.gercek : "") + " · " + t.oyuncular.length + " oyuncu</option>").join("") + "</select>"
        : "");
  }
  function uzakKurulumCiz(kodOn) {
    const k = $("kadro"), kl = kulupler();
    const secK = oku("yzKulup:" + S.veri.lig, null), kulup = kl.filter((x) => String(x.kulup) === String(secK))[0] || kl[0];
    const sezonlar = kulup.sezonlar.slice().sort((a, b) => (a.sezon < b.sezon ? 1 : -1));
    const fb = Baglanti.firebaseHazir();
    S.grupKisi = S.grupKisi || Math.min(8, Math.max(2, +oku("grupKisi", 4) || 4));
    k.innerHTML = '<div class="kurulum">' + (S.grup
      ? "<h3>Grup · herkes kendi çarkı</h3>" + '<div class="ipucu">Odayı kuran kişi sayısını seçer, bağlantıyı paylaşır; herkes gelince oyun başlar. Sırayla herkes kendi çarkını çevirir, beşler dolunca hepsi aynı ligde oynar.</div>'
      : ikiTurSecici() + "<h3>2 kişi · ayrı telefonlar</h3>") +
      (S.grup ? "" : '<div class="ipucu">Biri oda kurar, kodu ya da bağlantıyı arkadaşına atar; arkadaşın açıp katılır. Kurulum yok, tarayıcıda oynanır. Sırayla seçersiniz, her tur ilk seçen değişir; rakibin seçince onun beşi birkaç saniye sahada görünür.</div>') +
      (fb ? "" : '<div class="ipucu" style="color:var(--turuncu)">Çevrim içi bağlantı henüz ayarlanmadı: şimdilik yalnız bu tarayıcının sekmeleri arasında çalışır (deneme).</div>') +
      '<label>Adın</label><input id="benimAd" maxlength="16" value="' + kac(oku("benimAd", "")) + '" placeholder="Adın">' +
      '<label>Arkadaşının odasına katıl</label><div style="display:flex;gap:6px"><input id="odaKodu" maxlength="5" placeholder="Oda kodu" style="text-transform:uppercase;margin:0" value="' + kac(kodOn || "") + '">' +
      '<button class="ana-btn ikincil" id="katil" style="width:auto;font-size:17px;padding:8px 16px">Katıl</button></div>' +
      '<label style="margin-top:20px">ya da yeni oda kur (' + S.veri.lig.toUpperCase() + ")</label>" + (S.grup ? '<label>Kişi sayısı</label><div class="secici" id="kisiSec">' + [2, 3, 4, 5, 6, 7, 8].map((n) => '<button data-n="' + n + '" class="' + (S.grupKisi === n ? "aktif" : "") + '">' + n + "</button>").join("") + "</div>" : havuzSecimi(kl, kulup, sezonlar)) +
      '<button class="ana-btn" id="odaKur" style="margin-top:12px">Oda kur</button></div>';
    ikiTurBagla();
    if ($("yzKaynakSec")) Array.prototype.forEach.call($("yzKaynakSec").children, (b) => { b.onclick = () => { S.kaynak = ayar.yzKaynak = b.dataset.k; yaz("yzKaynak", S.kaynak); uzakKurulumCiz($("odaKodu").value); }; });
    if ($("kisiSec")) Array.prototype.forEach.call($("kisiSec").children, (b) => { b.onclick = () => { S.grupKisi = +b.dataset.n; yaz("grupKisi", S.grupKisi); uzakKurulumCiz($("odaKodu").value); }; });
    if ($("yzKulup")) $("yzKulup").onchange = (e) => { yaz("yzKulup:" + S.veri.lig, e.target.value); uzakKurulumCiz($("odaKodu").value); };
    const ad = () => { const a = $("benimAd").value.trim(); if (!a) { toast("Önce adını yaz"); $("benimAd").focus(); return null; } yaz("benimAd", a); return a; };
    $("odaKur").onclick = async () => {
      const a = ad(); if (!a) return;
      $("odaKur").disabled = true;
      try { await odaKur(a, !S.grup && S.kaynak === "sabit" ? $("yzSezon").value : null); } catch (e) { toast("Oda kurulamadı: " + (e.message || e)); $("odaKur").disabled = false; }
    };
    $("katil").onclick = async () => {
      const a = ad(); if (!a) return;
      const kod = $("odaKodu").value.trim().toUpperCase();
      if (!/^[A-Z2-9]{5}$/.test(kod)) { toast("Oda kodu 5 karakter olmalı"); return; }
      $("katil").disabled = true;
      try { await odayaKatil(kod, a); } catch (e) { toast(String(e.message || e)); $("katil").disabled = false; }
    };
  }

  async function odaKur(ad, sabitId) {
    const b = await Baglanti.hazirla();
    let kod = null;
    for (let i = 0; i < 6 && !kod; i++) { const k = kodUret(); if (!(await Baglanti.odaOku(k))) kod = k; }
    if (!kod) throw new Error("Boş oda kodu bulunamadı");
    await Baglanti.odaKur(kod, { lig: ayar.lig, donem: S.donem.join(","), kulup: S.kulup || 0, sim: ayar.sim, format: S.grup ? "lig" : ayar.format, surum: SURUM, kaynak: S.grup ? "cark" : S.kaynak, sabit: sabitId || "", tohum: "oda:" + kod + ":" + Math.random(), kuran: b.uid, zaman: Date.now(),
      grup: S.grup ? 1 : 0, kisi: S.grup ? S.grupKisi : 2, herkes: 1 });
    await Baglanti.oyuncuYaz(kod, 0, { ad: ad, uid: b.uid, surum: SURUM });
    await odayaBaglan(kod);
  }
  async function odayaKatil(kod, ad) {
    const b = await Baglanti.hazirla();
    const oda = await Baglanti.odaOku(kod);
    if (!oda || !oda.ayar) throw new Error("Oda bulunamadı");
    const kisi = +oda.ayar.kisi || 2; // grup odasında 2-8 koltuk (2026-12-11)
    for (let deneme = 0; deneme < kisi; deneme++) { // aynı koltuğa iki kişi aynı anda oturursa ikincisi sonraki boş koltuğu dener
      const o = (deneme ? (await Baglanti.odaOku(kod)).oyuncular : oda.oyuncular) || {};
      if (Object.keys(o).some((i) => o[i] && o[i].uid === b.uid)) break;
      let bos = -1; for (let i = 1; i < kisi; i++) if (!o[i]) { bos = i; break; }
      if (bos < 0) throw new Error("Oda dolu");
      try { await Baglanti.oyuncuYaz(kod, bos, { ad: ad, uid: b.uid, surum: SURUM }); break; } catch (e) { if (deneme === kisi - 1) throw e; }
    }
    await odayaBaglan(kod);
  }
  async function odayaBaglan(kod) {
    const b = await Baglanti.hazirla();
    const oda = await Baglanti.odaOku(kod);
    const o = oda.oyuncular || {};
    const bul = Object.keys(o).filter((i) => o[i] && o[i].uid === b.uid)[0], ben = bul !== undefined ? +bul : 1, kisi = +oda.ayar.kisi || 2;
    const odaMod = oda.ayar.grup ? "grup" : "iki"; // bağlantıyla gelen: odanın türüne geçer
    if (ayar.mod !== odaMod) { ayar.mod = odaMod; yaz("mod", odaMod); secicileriBoya(); }
    // Maç motoru kaldırıldı: eski bir oda motorla kurulmuş olsa da Klasik oynanır
    if (oda.ayar.lig !== ayar.lig && !(await ligYukle(oda.ayar.lig))) throw new Error(String(oda.ayar.lig).toUpperCase() + " verisi yüklenemedi");
    const odaFormat = oda.ayar.format || "sezon"; // eski odalarda yok: sezon
    if (odaFormat !== ayar.format) { ayar.format = odaFormat; yaz("format", ayar.format); S.format = ayar.format; secicileriBoya(); }
    if (oda.ayar.lig !== ayar.lig && window.VERI[oda.ayar.lig]) {
      ayar.lig = oda.ayar.lig; yaz("lig", ayar.lig);
      Array.prototype.forEach.call($("ligSec").children, (x) => x.classList.toggle("aktif", x.dataset.lig === ayar.lig));
    }
    yeniOyun(); // iki modunda, lig odanınki
    if (S.grup) S.taraflar = Array.from({ length: kisi }, (x, i) => yeniTaraf("Oyuncu " + (i + 1), false, null));
    // İki telefon aynı başlasın (2026-11-27, kullanıcı şikâyeti: aynı odada sonuçlar farklı): yeniOyun dizilişi her telefonun kendi
    // kaydından alır; odada iki taraf da varsayılan dizilişle başlar, sonraki değişiklikler hamle olarak iki telefona gider.
    S.taraflar.forEach((t) => { t.dizilis = dzVarsayilan(ayar.lig); });
    S.tohum = oda.ayar.tohum; S.kaynak = oda.ayar.kaynak; S.basladi = false;
    if (oda.ayar.donem) S.donem = String(oda.ayar.donem).split(",").filter((x) => (DONEMLER[ayar.lig] || []).includes(x)); // eski odalarda yok: hepsi
    if (!S.donem.length) S.donem = DONEMLER[ayar.lig].slice();
    S.kulup = kulupGecerli(ayar.lig, +oda.ayar.kulup || 0, S.donem); // eski odalarda yok: bütün kulüpler
    donemCiz(); kulupCiz(); kuralYaz();
    S.cevrim = { kod: kod, ben: ben, uid: b.uid, islenen: {}, kuyruk: [], kapat: null, toplu: true, yeniIstek: null, tohumKok: oda.ayar.tohum, herkes: !!oda.ayar.herkes };
    S.oyunNo = 0; S.odaSkor = S.taraflar.map(() => 0); S.odaSira = []; S.yeniHazir = {}; S.skorlu = false; S.bakiyor = {};
    S.gorunen = ben;
    if (S.kaynak === "sabit") {
      const t = S.veri.takimlar.filter((x) => x.id === oda.ayar.sabit)[0];
      if (t) { S.sabit = t; S.cekilen[t.id] = 1; const turk = t.oyuncular.filter((x) => x.tr).length; if (turk < 2 * minTr()) S.minTrOzel = Math.floor(turk / 2); }
    }
    adresiAyarla(kod);
    ciz();
    S.cevrim.kapat = Baglanti.dinle(kod, yansit);
  }
  function odadanCik() { if (S.cevrim && S.cevrim.kapat) S.cevrim.kapat(); S.cevrim = null; adresiAyarla(null); }

  // çevrim içi görünüm: sıra kimdeyse saha onun beşi (rakibin seçimini izlersin), boşta kendi beşin; elle açtığın beş varsa o (besGoster)
  function gorunumGuncelle() {
    if (!S.cevrim || S.tut) return;
    const s = siradaki();
    if (s === S.cevrim.ben || S.bitti || !S.basladi) S.izle = null;
    else if (S.benIzle && (S.izle === null || S.izle === undefined)) S.izle = S.cevrim.ben;
    S.gorunen = S.izle !== null && S.izle !== undefined ? S.izle : s !== null && !S.bitti && S.basladi ? s : S.cevrim.ben;
  }
  function bakiyorGonder(k) { // rakip telefonunda "X bakıyor" görünsün diye seçili oyuncu odaya yazılır
    if (!S.cevrim) return;
    Baglanti.oyuncuYaz(S.cevrim.kod, S.cevrim.ben, { ad: S.taraflar[S.cevrim.ben].ad, uid: S.cevrim.uid, surum: SURUM, bakiyor: k || null }).catch(() => {});
  }
  function hamleGonder(h) {
    Baglanti.hamleEkle(S.cevrim.kod, h).catch((e) => toast("Gönderilemedi: " + (e.message || e)));
  }
  // ozel: true = kadroda uygun oyuncu yok, yeniden çevir; "takim" / "sezon" = atlama hakkı
  function cevrimCevir(ozel) {
    if (!S.cevrim || S.bitti || S.cevriliyor) return;
    const atla = typeof ozel === "string" ? ozel : "", yeni = ozel === true || !!atla;
    if (S.takim && !yeni) return;
    if (atla && !atlamaSerbest(atla)) return;
    const sira = siradaki();
    if (sira !== S.cevrim.ben) { toast("Çarkı " + (sira !== null ? S.taraflar[sira].ad : "rakip") + " çevirecek"); return; }
    let aday = havuz().filter((x) => !S.cekilen[x.id]);
    if (atla === "sezon") aday = aday.filter((x) => x.kulup === S.takim.kulup);
    if (atla === "takim") aday = aday.filter((x) => x.sezon === S.takim.sezon && x.kulup !== S.takim.kulup);
    if (!aday.length && S.grup && !atla) aday = havuz(); // kalabalık grupta dar havuz biterse takım-sezonlar yeniden çıkabilir
    if (!aday.length) { toast("Çekilecek takım kalmadı"); return; }
    hamleGonder({ tip: "cevir", kim: S.cevrim.ben, id: carkSec(aday, Math.random).id, yeni: yeni, atla: atla });
  }

  // iki telefon farklı sürümdeyse seri ve sezonlar farklı hesaplanır: kalıcı uyarı ve yenile düğmesi
  // 2026-12-02 (kullanıcı: iki telefonda play-off farklı çıktı; telefonun biri eski sürümle açık kalmıştı): eski sürümdeki
  // telefon kendini yeniler. Oda hamlelerden yeniden kurulur, oyunda bir şey kaybolmaz. Her yeni sürüm için bir kez denenir
  // (sunucu hâlâ eski dosyayı verirse döngüye girmesin; o zaman uyarı kalır).
  function surumYenile(yeni) {
    if (!/^\d{8}[a-z]*$/.test(SURUM) || !/^\d{8}[a-z]*$/.test(yeni || "") || yeni <= SURUM) return false;
    try { if (sessionStorage.getItem("p300yenile") === yeni) return false; sessionStorage.setItem("p300yenile", yeni); } catch (e) { return false; }
    location.reload(); return true;
  }
  // Yeni sürüm bildirimi (2027-01-01, kullanıcı: "güncelleme yaptığımda eski sürüm olanlara bildirim gitsin, oyunu kapatsınlar"): açık sayfa
  // öne gelince ve 3 dakikada bir bakar. Odada ya da ekranda oyun yokken kendisi yenilenir (oda hamlelerden yeniden kurulur); tek başına
  // oyunun ortasında tam ekran bildirim çıkar, "Oyunu bitireyim" denirse uyarı şeridi kalır ve yeni oyunda yenilenir.
  let surumBakis = 0, yeniSurum = null, surumErtele = null;
  async function surumYokla() {
    if (document.visibilityState !== "visible" || Date.now() - surumBakis < 60000 || !/^\d{8}[a-z]*$/.test(SURUM)) return;
    surumBakis = Date.now();
    let yeni = null;
    try { const m = (await (await fetch("./?surum=" + Date.now(), { cache: "no-store" })).text()).match(/oyun\.js\?v=([0-9a-z]+)/); yeni = m && m[1]; } catch (e) { return; } // çevrimdışı
    if (yeni && yeni > SURUM) { yeniSurum = yeni; surumUygula(); }
  }
  function surumUygula() {
    if (!yeniSurum) return;
    const bos = S.taraflar.every((t) => t.bes.every((p) => !p)), yaziyor = /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "");
    if ((S.cevrim || (bos && !yaziyor)) && surumYenile(yeniSurum)) return;
    const kucuk = surumErtele === yeniSurum;
    let e = $("surumUyari");
    if (!e) { e = document.createElement("div"); e.id = "surumUyari"; document.body.appendChild(e); }
    e.className = kucuk ? "surum-uyari" : "surum-perde";
    e.innerHTML = kucuk ? '<span>Yeni sürüm var</span><button data-yenile="1">Yenile</button>'
      : '<div><h3>Yeni sürüm geldi</h3><p>Oyunu kapatıp yeniden aç ya da Yenile\'ye bas. Eski sürümde sonuçlar farklı çıkabilir.</p><button class="ana-btn" data-yenile="1">Yenile</button>' +
        (bos ? "" : '<button class="ana-btn ikincil" data-ertele="1">' + (S.bitti ? "Sonuca bakayım" : "Oyunu bitireyim") + "</button>") + "</div>";
    e.querySelector("[data-yenile]").onclick = () => location.reload();
    const er = e.querySelector("[data-ertele]"); if (er) er.onclick = () => { surumErtele = yeniSurum; surumUygula(); };
  }
  document.addEventListener("visibilitychange", surumYokla);
  setInterval(surumYokla, 180000);
  function surumDenetle(rakip, odaAyar) {
    if (rakip && rakip.surum > SURUM ? surumYenile(rakip.surum) : !rakip && odaAyar && odaAyar.surum > SURUM && surumYenile(odaAyar.surum)) return;
    let mesaj = "";
    if (rakip && rakip.surum !== SURUM) {
      mesaj = !rakip.surum || rakip.surum < SURUM
        ? kac(rakip.ad || "Arkadaşın") + " eski sürümde: sayfasını yenilesin, yoksa sonuçlar iki telefonda farklı çıkar."
        : "Uygulaman eski sürümde: yenile, yoksa sonuçlar iki telefonda farklı çıkar.";
    } else if (odaAyar && odaAyar.surum !== SURUM && !rakip) {
      mesaj = "Bu oda başka bir sürümle kuruldu: ikiniz de sayfayı yenileyin.";
    }
    let e = $("surumUyari");
    if (!mesaj) { if (e && !yeniSurum) e.remove(); return; }
    if (!e) { e = document.createElement("div"); e.id = "surumUyari"; e.className = "surum-uyari"; document.body.appendChild(e); }
    e.innerHTML = "<span>" + mesaj + '</span><button onclick="location.reload()">Yenile</button>';
  }
  function yansit(oda) {
    if (!oda || !S.cevrim) return;
    const o = oda.oyuncular || {};
    S.taraflar.forEach((t, i) => { if (o[i]) t.ad = o[i].ad; });
    const onceki = S.katilan || [];
    S.katilan = S.taraflar.map((t, i) => !!o[i]);
    if (S.grup && !S.basladi && !S.cevrim.toplu) S.katilan.forEach((v, i) => { if (v && !onceki[i] && i !== S.cevrim.ben && !S.katilan.every(Boolean)) toast(S.taraflar[i].ad + " odaya katıldı"); });
    S.bakiyor = {}; S.taraflar.forEach((t, i) => { S.bakiyor[i] = (o[i] && o[i].bakiyor) || null; });
    const digerler = S.taraflar.map((t, i) => o[i]).filter((x, i) => x && i !== S.cevrim.ben);
    surumDenetle(S.grup ? digerler.filter((x) => x.surum !== SURUM)[0] || digerler[0] : o[1 - S.cevrim.ben], oda.ayar);
    if (!S.basladi && S.taraflar.every((t, i) => o[i])) {
      S.basladi = true; kuralYaz();
      if (!S.cevrim.toplu) toast(S.grup ? "Herkes geldi, oyun başlıyor" : S.taraflar[1 - S.cevrim.ben].ad + " odaya katıldı");
      if (S.kaynak === "sabit" && S.sabit && !S.takim) S.takim = S.sabit;
    }
    const h = oda.hamleler || {};
    Object.keys(h).sort().forEach((k) => { if (!S.cevrim.islenen[k]) { S.cevrim.islenen[k] = 1; S.cevrim.kuyruk.push(h[k]); } });
    isle();
    S.cevrim.toplu = false;
  }
  function isle() {
    while (S.cevrim && S.cevrim.kuyruk.length && !S.cevriliyor) uygula(S.cevrim.kuyruk.shift());
    if (S.cevriliyor) return;
    takildiMi();
    gorunumGuncelle();
    ciz();
    // beşler dolup iki taraf da "Hazır" deyince iki telefonda da sezon oynanır (sonuç ortak tohumdan, iki tarafta aynı)
    if (S.cevrim && S.basladi && hepsiDolu() && S.taraflar.every((t) => t.hazir) && !S.bitti) sezonuOyna(S.cevrim.toplu);
  }
  // sıra bendeyse ve kadroda bana uygun oyuncu yoksa: tek kadroda Türk kuralı gevşer, çarkta yeni kadro çekilir
  function takildiMi() {
    if (!S.cevrim || !S.takim || S.bitti || !S.basladi) return;
    const sira = siradaki();
    if (sira === null) return;
    const taraf = S.taraflar[sira];
    if (S.takim.oyuncular.some((o) => !secilebilir(taraf, o))) return;
    if (S.kaynak === "sabit") { S.minTrOzel = trSayisi(taraf); kuralYaz(); return; } // iki telefonda da aynı durumda aynı karar
    if (sira === S.cevrim.ben && S.cevrim.yeniIstek !== S.takim.id) { S.cevrim.yeniIstek = S.takim.id; toast("Bu kadroda sana uygun oyuncu yok, yeniden çevriliyor"); cevrimCevir(true); }
  }
  function uygula(h) {
    if (h.tip === "cevir") {
      const t = S.veri.takimlar.filter((x) => x.id === h.id)[0];
      if (h.atla) { // atlama hakkı: yalnız sırası gelen, hakkı varsa
        const tr = S.taraflar[h.kim];
        if (!S.takim || siradaki() !== h.kim || tr.atlaHak < 1 || (!S.grup && S.turdaSecen.length > 0)) return; // yalnız turun ilk seçeni (grupta sırası gelen)
        tr.atlaHak--;
        if (h.kim !== S.cevrim.ben && !S.cevrim.toplu) toast(tr.ad + " atlama hakkını kullandı");
      }
      if (!t || (S.takim && !h.yeni) || S.bitti) return; // aynı anda iki çevirme: ilki geçerli
      S.cekilen[t.id] = 1; S.secili = null; S.ara = ""; S.suzgec = 0; if (!kadromAcik()) S.panelElle = null;
      if (S.cevrim.toplu) { S.takim = t; makaraCiz(t, false); return; }
      gecmisEkle(t); // odada herkesin çevirdiği sayılır
      S.takim = null; S.cevriliyor = true; ciz();
      const gorsel = havuz(); let adim = 0;
      const tik = setInterval(() => {
        adim++;
        if (adim < 12) makaraCiz(gorsel[Math.floor(Math.random() * gorsel.length)], true);
        else { clearInterval(tik); S.cevriliyor = false; makaraCiz(t, false); S.takim = t; isle(); }
      }, 75);
    } else if (h.tip === "sec") {
      if (!S.takim || S.takim.id !== h.id || siradaki() !== h.kim) return;
      const taraf = S.taraflar[h.kim], o = S.takim.oyuncular.filter((x) => x.k === h.k)[0];
      if (!o || taraf.bes[h.i] || secilebilir(taraf, o)) return;
      taraf.bes[h.i] = { o: o, t: { id: S.takim.id, kulup: S.takim.kulup, ad: S.takim.ad, sezon: S.takim.sezon, logo: S.takim.logo } };
      S.alinan[alinanAnahtar(S.takim, o)] = h.kim;
      S.turdaSecen.push(h.kim);
      S.son = { taraf: h.kim, i: h.i };
      if (h.kim !== S.cevrim.ben && !S.cevrim.toplu) { // rakibin seçimi: onun beşi birkaç saniye sahada
        toast(taraf.ad + ": " + o.ad + " → " + yerAdi(yerlerOf(taraf)[h.i]));
        S.secili = null;
        if (S.izle === null || S.izle === undefined) { // elle açtığın beş varsa ekran ona geçmez
          S.tut = true; gorunenYap(h.kim); clearTimeout(S.tutZ);
          S.tutZ = setTimeout(() => { S.tut = false; gorunumGuncelle(); ciz(); }, AI_GOSTER_MS);
        }
      }
      if (hepsiDolu()) { S.takim = null; return; } // beşler doldu: iki taraf da "Hazır" deyince sezon oynanır, oda skoruna işlenir
      if (S.grup) S.takim = null; // grupta kadro yalnız çevirenin: sıradaki kendi çarkını çevirir
      if (siradaki() === null) { S.tur++; S.turdaSecen = []; if (S.kaynak !== "sabit") S.takim = null; }
    } else if (h.tip === "diz") {
      if (dzSimdi(h.d) && S.taraflar[h.kim] && !S.taraflar[h.kim].hazir) S.taraflar[h.kim].dizilis = h.d; // kilitli beşin dizilişi değişmez
    } else if (h.tip === "yer") { // "Hazır" dedikten sonra iki telefonda da yok sayılır
      const t = S.taraflar[h.kim], a = +h.a, b = +h.b;
      if (t && !t.hazir && a >= 0 && a < 5 && b >= 0 && b < 5 && a !== b && t.bes[a]) yerDegistir(h.kim, a, b);
    } else if (h.tip === "hazir") { // 2026-12-04 kullanıcı: beşler dolunca sezon hemen oynanmasın, son yerleşim düzeltilebilsin
      const t = S.taraflar[h.kim];
      if (!t || t.hazir || !hepsiDolu()) return;
      t.hazir = true;
      if (h.kim !== S.cevrim.ben && !S.cevrim.toplu) toast(t.ad + " hazır");
      // herkes hazır deyince sezon oynanır (2026-12-18'de çoğunluktu; 2027-01-01 kullanıcı: kimsenin hazırı alınmadan oynanmasın)
      hazirBak(S.taraflar.filter((x) => x.hazir).length >= gereken());
    } else if (h.tip === "bekleme") { // gelmeyeni beklemeden oyna: yalnız hazır olan basabilir, çoğunluk hazırken; kalanların beşi olduğu gibi kilitlenir
      const t = S.taraflar[h.kim], eksik = S.taraflar.filter((x) => !x.hazir).map((x) => x.ad);
      if (!t || !t.hazir || S.bitti || !eksik.length || !hepsiDolu() || S.taraflar.length - eksik.length < cogunluk()) return;
      if (!S.cevrim.toplu) toast(t.ad + ", " + eksik.join(" ve ") + " beklenmeden başlattı");
      hazirBak(true);
    } else if (h.tip === "yeni") { // aynı odada yeni oyun: herkes "hazır" deyince başlar (2027-01-01; önce çoğunluktu); çift basış tek sayılır
      if (!hepsiDolu() || !S.taraflar[h.kim] || S.yeniHazir[h.kim]) return;
      odaSkorla(); // "Hazır"dan önceki odalarda sezon beşler dolunca oynanırdı: skor burada işlenir (yeni odada zaten işlenmiştir)
      S.yeniHazir[h.kim] = true;
      if (S.taraflar.filter((t, i) => S.yeniHazir[i]).length >= gereken()) {
        oyunSifirla();
        if (!S.cevrim.toplu) toast((S.cevrim.herkes ? "Herkes hazır: " : "Çoğunluk hazır: ") + (S.oyunNo + 1) + ". oyun başladı");
      } else {
        if (h.kim !== S.cevrim.ben && !S.cevrim.toplu) toast(S.taraflar[h.kim].ad + " yeni oyuna hazır");
        yeniDurumCiz();
      }
    }
  }
  function hazirBak(tamam) { if (tamam) { S.taraflar.forEach((x) => { x.hazir = true; }); odaSkorla(); } bekleSay(); }
  // oda sıralaması (2026-12-17, kullanıcı): her oyunun 1.-N. sırası tutulur; madalya tablosu gibi önce birincilik, eşitse ikincilik… sayısı
  function odaTablosu() {
    if (!S.cevrim || !S.odaSira || !S.odaSira.length) return "";
    const n = S.taraflar.length, ben = S.cevrim.ben;
    const yer = S.taraflar.map((t, i) => S.odaSira.map((sira) => sira.indexOf(i) + 1));
    const say = yer.map((l) => Array.from({ length: n }, (x, k) => l.filter((v) => v === k + 1).length));
    const dizi = S.taraflar.map((t, i) => i).sort((a, b) => { for (let k = 0; k < n; k++) if (say[b][k] !== say[a][k]) return say[b][k] - say[a][k]; return a - b; });
    return '<div class="oda-tablo"><h3>Oda sıralaması <span>' + S.odaSira.length + " oyun</span></h3>" +
      '<div class="yatay"><table class="grup-tablo"><thead><tr><th>#</th><th>Oyuncu</th>' + say[0].map((x, k) => "<th>" + (k + 1) + ".</th>").join("") + "<th>Oyun oyun</th></tr></thead><tbody>" +
      dizi.map((i, k) => '<tr class="' + (i === ben ? "biz" : "") + '"><td>' + (k + 1) + "</td><td>" + kac(S.taraflar[i].ad) + "</td>" +
        say[i].map((v) => "<td>" + (v || '<span class="soluk">·</span>') + "</td>").join("") + '<td class="oyun-oyun">' + yer[i].join(" · ") + "</td></tr>").join("") +
      "</tbody></table></div></div>";
  }
  function cogunluk() { return Math.floor(S.taraflar.length / 2) + 1; } // yarıdan fazlası: 2'de 2, 3'te 2, 5'te 3, 8'de 5
  // 2027-01-01 (kullanıcı: "çoğunluk hazır verince senden hazır almadan oyunu oynatıyor"): sezon da yeni oyun da herkes hazır deyince başlar.
  // Daha önce kurulmuş odalarda (ayar.herkes yok) hamleler aynı okunsun diye çoğunluk kuralı sürer.
  function gereken() { return S.cevrim && S.cevrim.herkes ? S.taraflar.length : cogunluk(); }
  // Biri telefonu kapatıp giderse oda kilitlenmesin: çoğunluk hazırken BEKLE_MS geçince hazır olanlar "Beklemeden oyna"yı görür
  const BEKLE_MS = 120000;
  function bekleSay() {
    const n = S.taraflar.filter((t) => t.hazir).length;
    if (S.bitti || n < cogunluk() || n === S.taraflar.length) { S.bekleBas = 0; clearTimeout(S.bekleZ); return; }
    if (S.bekleBas) return;
    S.bekleBas = Date.now(); const s = S;
    S.bekleZ = setTimeout(() => { if (S === s && !S.bitti) ciz(); }, BEKLE_MS + 50);
  }
  function beklemedenOlur() { return !!(S.cevrim && S.cevrim.herkes && S.bekleBas && !S.bitti && S.taraflar[S.cevrim.ben].hazir && Date.now() - S.bekleBas >= BEKLE_MS); }
  function yeniDurumCiz() { // sonuç ekranında "yeni oyuna hazır" düğmesi ve bekleme satırı
    if (!S.cevrim || !S.yeniHazir) return;
    const hazir = S.taraflar.filter((t, i) => S.yeniHazir[i]).length;
    const b = $("rovans"), d = $("yeniDurum");
    if (b) { const ben = !!S.yeniHazir[S.cevrim.ben]; b.disabled = ben; b.textContent = ben ? "Hazırsın · bekleniyor" : (S.oyunNo + 2) + ". oyuna hazırım"; }
    if (d) d.innerHTML = (hazir ? "Hazır: <b>" + hazir + "/" + S.taraflar.length + "</b> · " : "") + (gereken() === S.taraflar.length ? "Herkes" : gereken() + " kişi") + " hazır deyince " + (S.oyunNo + 2) + ". oyun başlar";
  }
  // oyun bitti: oda skoruna işle (ortak tohumdan, iki tarafta aynı; "Hazır"dan sonra yerler değişmez)
  function odaSkorla() {
    if (S.skorlu) return;
    S.skorlu = true;
    if (ligModu()) {
      const hs = S.taraflar.map((t) => hesap(t)), lg = ligSezonu(hs);
      const sira = ligSiralama(S.taraflar.map((t, j) => ({ lig: ligDurumu(lg.takimlar[j], lg.tablo), g: lg.maclar[j].filter((x) => x.g).length })));
      S.odaSkor[sira[0]]++; S.odaSira.push(sira);
    } else { const sr = seri(hesap(S.taraflar[0]), hesap(S.taraflar[1])), k = sr.a > sr.b ? 0 : 1; S.odaSkor[k]++; S.odaSira.push([k, 1 - k]); }
  }
  function oyunSifirla() {
    tutmayiBitir();
    S.oyunNo++; S.skorlu = false; S.yeniHazir = {}; S.izle = null; S.bekleBas = 0; clearTimeout(S.bekleZ);
    S.tohum = S.cevrim.tohumKok + ":" + S.oyunNo;
    S.taraflar.forEach((t) => { t.bes = [null, null, null, null, null]; t.atlaHak = 1; t.hazir = false; });
    S.alinan = {}; S.cekilen = {}; S.tur = 0; S.turdaSecen = []; S.son = null; S.secili = null; S.bitti = false;
    S.minTrOzel = null; S.takim = null; S.bosCevir = 0; S.cevrim.yeniIstek = null;
    if (S.kaynak === "sabit" && S.sabit) {
      S.cekilen[S.sabit.id] = 1; S.takim = S.sabit;
      const turk = S.sabit.oyuncular.filter((x) => x.tr).length;
      if (turk < 2 * minTr()) S.minTrOzel = Math.floor(turk / 2);
    }
    $("sonuc").classList.add("gizli"); $("sonuc").innerHTML = "";
    makaraCiz(S.kaynak === "sabit" ? S.sabit : null);
    kuralYaz();
  }
  // Grup odası bekleme listesi (2026-12-17, kullanıcı: "grup kurduğumda kim katıldı katılmadı göremiyorum"): her koltuk bir satır
  function koltuklarCiz() {
    const k = S.katilan || [], gelen = k.filter(Boolean).length;
    return '<div class="koltuklar"><div class="koltuk-bas">Gelenler <b>' + gelen + " / " + S.taraflar.length + "</b></div>" +
      S.taraflar.map((t, i) => '<div class="koltuk' + (k[i] ? "" : " koltuk-bos") + '"><span class="no">' + (i + 1) + '</span><span class="adi">' +
        (k[i] ? kac(t.ad) + (i === S.cevrim.ben ? " <small>(sen)</small>" : "") : "Boş koltuk") + '</span><span class="durum">' + (k[i] ? "✓ geldi" : "bekleniyor…") + "</span></div>").join("") + "</div>";
  }
  function beklemeCiz() {
    const kod = S.cevrim.kod, adres = odaAdresi(kod);
    $("kadro").innerHTML = '<div class="kurulum"><h3>Oda ' + kod + "</h3>" +
      '<div class="ipucu">' + (S.grup ? 'Arkadaşların bu bağlantıyı açsın ya da oyunda "Grup"tan kodu girsin. Herkes katılınca oyun başlar.' : 'Arkadaşın bu bağlantıyı açsın ya da oyunda "2 kişi → Ayrı telefonlar"dan kodu girsin. O katılınca oyun başlar.') + "</div>" +
      '<div class="bos" style="padding:18px 0"><div class="buyuk" style="letter-spacing:6px">' + kod + "</div></div>" +
      '<input readonly value="' + kac(adres) + '" id="odaAdres" onclick="this.select()">' +
      '<div class="dugmeler"><button class="ana-btn" id="paylasOda">Bağlantıyı paylaş</button><button class="ana-btn ikincil" id="odadanCik">Vazgeç</button></div>' +
      (S.grup ? koltuklarCiz() : '<div class="ipucu">Rakip bekleniyor…</div>') + "</div>";
    $("paylasOda").onclick = () => {
      const metin = "Pota Altı " + S.veri.mac + "-0: beş kurma kapışması. Odaya katıl: " + adres;
      if (navigator.share) navigator.share({ title: "Pota Altı " + S.veri.mac + "-0", text: metin, url: adres }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(adres).then(() => toast("Bağlantı kopyalandı"), () => toast("Bağlantıyı elle kopyala"));
    };
    $("odadanCik").onclick = () => { odadanCik(); yeniOyun(); };
  }

  // ---- ayar düğmeleri ----
  function secicileriBoya() {
    ["ligSec", "modSec", "formatSec"].forEach((id) => {
      Array.prototype.forEach.call($(id).children, (b) => { const a = Object.keys(b.dataset)[0]; b.classList.toggle("aktif", String(ayar[a]) === b.dataset[a]); });
    });
    donemCiz(); kulupCiz();
  }
  // dönem seçici: çoklu seçim, en az biri açık kalır
  function donemCiz() {
    const k = $("donemSec"); if (!k || !S) return;
    k.innerHTML = (DONEMLER[ayar.lig] || []).map((d) => '<button data-donem="' + d + '" class="' + (S.donem.includes(d) ? "aktif" : "") + '">' + DONEM_AD[d] + "</button>").join("");
    Array.prototype.forEach.call(k.children, (b) => { b.onclick = () => {
      if (S.cevrim) { toast("Odadayken dönem değişmez (odayı kuran seçer)"); return; }
      const d = b.dataset.donem, yeni = S.donem.includes(d) ? S.donem.filter((x) => x !== d) : S.donem.concat(d);
      if (!yeni.length) { toast("En az bir dönem seçili kalmalı"); return; }
      yaz("donem:" + ayar.lig, DONEMLER[ayar.lig].filter((x) => yeni.includes(x)).join(","));
      yeniOyun();
    }; });
  }
  function ayarla(k, v) {
    if ((k === "sim" || k === "format") && S.cevrim) { toast("Odadayken " + (k === "sim" ? "simülasyon" : "oyun türü") + " değişmez (odayı kuran seçer)"); return; }
    if (k === "lig" && !(window.VERI && window.VERI[v])) {
      toast(v.toUpperCase() + " yükleniyor…");
      ligYukle(v).then((ok) => { if (ok) ayarla(k, v); else toast(v.toUpperCase() + " yüklenemedi: bağlantıyı denetle"); });
      return;
    }
    ayar[k] = v; yaz(k, v);
    secicileriBoya();
    if (k === "zor") { if (S.takim) listeCiz(); kadroCiz(); return; }
    if (k === "sim" || k === "format") { S[k] = v; if (S.bitti) sezonuOyna(true); else { if (S.takim) listeCiz(); ustCiz(); } return; }
    yeniOyun();
  }
  ["ligSec", "modSec", "formatSec"].forEach((id) => {
    Array.prototype.forEach.call($(id).children, (b) => { b.onclick = () => { const a = Object.keys(b.dataset)[0]; ayarla(a, a === "zor" ? +b.dataset[a] : b.dataset[a]); }; });
  });
  secicileriBoya();
  // Diziliş seçici (2026-11-27): TBL'de 2 Kısa 3 Uzun / 3 Kısa 2 Uzun düğmeleri. BSL'de düğme yok, sahada basılı tutulur (2026-12-25).
  // Yerleşmiş oyuncular yerinde kalır, yalnız mevki uyumu yeni dizilişe göre hesaplanır.
  function dizCiz(taraf) {
    const k = $("dizSec"), ao = S.sistem === "ao"; k.style.display = ao ? "flex" : "none";
    $("mevkiIpucu").classList.toggle("gizli", ao || !duzenlenebilir(S.gorunen));
    if (!ao) return;
    if (!k.children.length) k.innerHTML = Object.keys(DIZILISLER_AO).map((d) => '<button data-diz="' + d + '">' + kac(DIZILISLER_AO[d].dugme) + "</button>").join("");
    Array.prototype.forEach.call(k.children, (b) => { b.classList.toggle("aktif", b.dataset.diz === taraf.dizilis); b.disabled = S.bitti || taraf.yz; });
  }
  function dizDegis(d) {
    const taraf = S.taraflar[S.gorunen];
    if (S.bitti || taraf.yz || !dzSimdi(d) || d === taraf.dizilis) return;
    if (S.cevrim) { if (S.gorunen === S.cevrim.ben) hamleGonder({ tip: "diz", kim: S.cevrim.ben, d: d }); return; }
    taraf.dizilis = d; if (S.sistem === "ao") yaz((S.gorunen === 0 ? "dizilis_" : "dizilis2_") + ayar.lig, d);
    ustCiz(); sahaCiz();
  }
  $("dizSec").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-diz]"); if (b && !b.disabled) dizDegis(b.dataset.diz);
  });
  $("mevkiSec").addEventListener("click", (ev) => { // sahadaki yerin yeni mevkisi
    const b = ev.target.closest("[data-diz]"); if (!b || !S.mevki) return;
    S.mevki = S.tasi = null; if (b.classList.contains("aktif")) sahaCiz(); else { dizDegis(b.dataset.diz); sahaCiz(); }
  });
  document.addEventListener("pointerdown", (e) => { // seçici açıkken sahanın dışına dokunmak vazgeçer
    if (S && S.mevki && !e.target.closest("#pullar, #mevkiSec")) { S.mevki = S.tasi = null; sahaCiz(); }
  });
  (() => { // sahadaki yere basılı tutma (~0,45 sn): oyuncuysa taşıma başlar; BSL'de (boş yer dahil) o yerin mevkisi de seçilebilir
    const kap = $("pullar"); let z = null, xy = null;
    const iptal = () => { clearTimeout(z); z = null; };
    kap.addEventListener("pointerdown", (e) => {
      const p = e.target.closest(".pul.tasinir"); if (!p || (S.secili && S.sistem === "ao")) return;
      xy = [e.clientX, e.clientY]; iptal();
      z = setTimeout(() => {
        z = null; const g = S.gorunen;
        const i = +p.dataset.i, dolu = !!S.taraflar[g].bes[i], mv = S.sistem === "bes" && yerMevkileri(S.taraflar[g], i).length > 1;
        if (!duzenlenebilir(g)) return;
        const tasi = dolu && !S.secili;
        if (!tasi && !mv) { toast(S.sistem === "bes" ? "Bu yer değişmez: beşte bir oyun kurucu şart" : "Bu yer değişmez"); return; }
        S.tasi = tasi ? { g: g, i: i, t: Date.now() } : null; S.mevki = mv ? { g: g, i: i, t: Date.now() } : null;
        if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) { /* yok */ }
        sahaCiz(); toast(!mv ? "Yeni yerine dokun" : tasi ? "Mevkisini seç ya da yeni yerine dokun" : "Mevkisini seç");
      }, 450);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((ad) => kap.addEventListener(ad, iptal));
    kap.addEventListener("pointermove", (e) => { if (z && xy && Math.hypot(e.clientX - xy[0], e.clientY - xy[1]) > 10) iptal(); });
    kap.addEventListener("contextmenu", (e) => { if (e.target.closest(".pul.tasinir")) e.preventDefault(); });
  })();
  $("yzBes").onclick = () => { if (!S.cift) return; besGoster(S.grup ? (S.gorunen + 1) % S.taraflar.length : 1 - S.gorunen); };
  // Telefonda kadro paneli: tutamağa dokun → aç / indir; tutamaktan sürükle → büyüt / küçült (2026-11-19, kullanıcı)
  let surukY = null, surukH = 0, suruklendi = false;
  const surukBas = (y) => { if (window.innerWidth >= 900) return; surukY = y; surukH = $("panel").getBoundingClientRect().height; suruklendi = false; };
  const surukGit = (y, e) => {
    if (surukY === null) return;
    const dy = y - surukY; if (Math.abs(dy) > 6) suruklendi = true; if (!suruklendi) return;
    if (e && e.cancelable) e.preventDefault();
    const p = $("panel"), h = Math.max(window.innerHeight * 0.2, Math.min(window.innerHeight * 0.9, surukH - dy));
    p.classList.add("suruk", "acik"); p.classList.remove("kucuk"); p.style.height = p.style.maxHeight = h + "px";
  };
  const surukBit = () => {
    if (surukY === null) return; surukY = null; const p = $("panel"); p.classList.remove("suruk");
    if (suruklendi) { yaz("panelVh", Math.round(p.getBoundingClientRect().height / window.innerHeight * 100)); S.panelElle = "acik"; panelDurum(); }
  };
  $("tutamak").addEventListener("touchstart", (e) => surukBas(e.touches[0].clientY), { passive: true });
  window.addEventListener("touchmove", (e) => { if (surukY !== null) surukGit(e.touches[0].clientY, e); }, { passive: false });
  window.addEventListener("touchend", surukBit);
  $("tutamak").addEventListener("mousedown", (e) => surukBas(e.clientY));
  window.addEventListener("mousemove", (e) => { if (surukY !== null) surukGit(e.clientY, e); });
  window.addEventListener("mouseup", surukBit);
  $("tutamak").onclick = () => { if (suruklendi) { suruklendi = false; return; } S.panelElle = $("panel").classList.contains("acik") ? "kucuk" : "acik"; panelDurum(); };
  $("cevir").onclick = () => cevir(false);
  $("atlaTakim").onclick = () => cevir("takim");
  $("atlaSezon").onclick = () => cevir("sezon");
  // ---- sayaç (2026-11-20, kullanıcı): yalnız sayılar yazılır, kim olduğu yok (kimlik, IP, cihaz kimliği tutulmaz).
  // Okuma yalnız sahibin hesabına açık (sayac.html); kural her yola yalnız +1 yazmaya izin verir. Yerel adresler sayılmaz.
  //  açılış (oturumda bir kez): toplam/acilis, gun/<gün>/acilis, gun/<gün>/c/<tel|pc>_<uygulama|tarayici>
  //   tekil kişi kimliksiz: bu tarayıcı ilk kez açtıysa yeni (toplam + gün), bugün ilk kez açtıysa gun/<gün>/tekil
  //  oyun (sezonuOyna, yeniden çizimler hariç): toplam/oyna, gun/<gün>/oyna, kirilim/<lig_mod_tür>, gun/<gün>/k/<lig_mod_tür>
  //   sonuç (insan tarafı başına): gun/<gün>/s/<lig_tür_galibiyet>, 30-0 ise otuz, play-off'u kazandıysa sampiyon (toplam + gün)
  //   ve gun/<gün>/sp/<lig>
  function sayacYaz(yollar) {
    try {
      if (Array.isArray(window.SAYAC_DENEME)) { window.SAYAC_DENEME.push.apply(window.SAYAC_DENEME, yollar); return; } // yerel deneme: yazmaz, listeler
      const a = window.FIREBASE_AYAR, h = location.hostname;
      // yerel deneme sayılmaz: localhost, 127.x, ::1, *.localhost, dosyadan açma, ev ağı adresi (telefonla 192.168… üzerinden deneme)
      if (!a || !a.databaseURL || !h || /^(localhost|127\.|\[::1\]|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\.localhost$/.test(h) || !window.fetch || !yollar.length) return;
      const yol = {}; yollar.forEach((y) => { yol[y] = { ".sv": { increment: 1 } }; });
      fetch(a.databaseURL + "/sayac.json", { method: "PATCH", body: JSON.stringify(yol), keepalive: true }).catch(() => {});
    } catch (e) { /* sayaç oyunu asla bozmasın */ }
  }
  // kural sayımı (2026-11-30, kullanıcıyla): gerçek oyunlarda hangi kural hangi basamakta tutuyor (eşikleri gerçek oyuncuyla
  // doğrulamak için) ve beş başına kaç artı. gun/<gün>/kr/<lig>_<kural>_<basamak>, <lig>_bes, <lig>_arti_<n>. Ayrı istekle
  // yazılır: veritabanı kuralı yayınlanmadan reddedilse de öbür sayaçlar etkilenmez.
  const KURAL_KOD = { "Sıcak eller": "sicak", "Soğuk eller": "soguk", "Çizgi sağlam": "cizgi", "Çizgide titrek": "titrek", "Dış şut bol": "dis",
    "Şutör yok": "sutor", "Boyalı alan kalabalık": "boyali", "İkinci şans": "ikinci", "Pota koruyucu var": "pota", "Pota boş": "potabos",
    "Ribaund alan yok": "ribaund", "Asist baremi": "asist", "Top paylaşımı zayıf": "paylasim", "Top çalma baremi": "calma", "Top kaybı baremi": "kayip",
    "Top yetmiyor": "topyok", "Topu tek kişi tutuyor": "tekkisi", "Faul sorunu": "faul", "Rotasyon oyuncuları": "rotasyon", "Yerli omurga": "omurga",
    "Balkan": "balkan", "Yerli yıldız": "yildiz", "Kazanan kültürü": "kazanan", "Lig emektarı": "emektar", "Kulüp ruhu": "kulup", "Eski takım arkadaşları": "eski", "Ribaund baremi": "ribarti", "Blok baremi": "blok", "Üçlük baremi": "ucluk", "Dengeli beş": "denge" };
  // milat sayımı (2026-11-30, kullanıcı: "milat şu an olsun, bu saatten önceki oyunları sayma"): bu sürümden itibaren oynanan
  // sezonlar ayrıca m/<milat>/<gün>/… altına da yazılır. Sayaç "sonra"yı buradan, "önce"yi günlük sayılardan bunu çıkararak hesaplar.
  // Yeni bir milat istenince yalnız MILAT_ID değişir (sayac.html'deki MILAT.id ile aynı).
  // 2026-12-10 (kullanıcı: "sayacı güncelleyelim, bugün baya güncelleme yaptık"): yeni milat yk2 = 10 Aralık düzeni (kural düzeni,
  // seri etkisi, diklik 1,0). yk1 (30 Kasım – 10 Aralık) sayaçta "önce" olarak kalır.
  // 2026-12-18 (kullanıcı kullanım konusunu Claude'a bıraktı): yeni milat yk3 = kullanım düzeni (top kullanımı oyuncu gücünde,
  // BSL 0,4 · TBL 0,6; "Top yetmiyor" kuralı kalktı). Güçler değiştiği için ortalama galibiyet ve güç kaydı yk2'den ayrı izlenir.
  // 2026-12-25: yeni milat yk4 = Dengeli beş düzeni (beş dal, güç ayarları, yayılım); iki ligde de kurallar ve güçler değişti.
  const MILAT_ID = "yk4";
  function sayacGun() { return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }); }
  function acilisSay() {
    const gun = sayacGun(), g = "gun/" + gun + "/", y = ["toplam/acilis", g + "acilis"];
    try { if (sessionStorage.getItem("p300:acildi")) return; sessionStorage.setItem("p300:acildi", "1"); } catch (e) { /* yok */ }
    try {
      if (!localStorage.getItem("p300:ilk")) { localStorage.setItem("p300:ilk", gun); y.push("toplam/yeni", g + "yeni"); }
      if (localStorage.getItem("p300:songun") !== gun) { localStorage.setItem("p300:songun", gun); y.push(g + "tekil"); }
    } catch (e) { /* yok */ }
    let tel = false, uyg = false;
    try { tel = matchMedia("(pointer: coarse)").matches || innerWidth < 900; uyg = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch (e) { /* yok */ }
    y.push(g + "c/" + (tel ? "tel" : "pc") + "_" + (uyg ? "uygulama" : "tarayici"));
    sayacYaz(y);
  }
  function oyunSay(sonuclar) {
    try {
      const g = "gun/" + sayacGun() + "/", tur = S.format === "lig" ? "lig" : "sezon", mod = S.cevrim ? "oda" : ayar.mod;
      // odada iki telefon da oynatır: oyun bir kez (odayı kuran), sonuç her telefonda kendi tarafı
      const m = "m/" + MILAT_ID + "/" + sayacGun() + "/";
      if (!S.cevrim || S.cevrim.ben === 0) { const k = ayar.lig + "_" + mod + "_" + tur; sayacYaz(["toplam/oyna", g + "oyna", "kirilim/" + k, g + "k/" + k]); sayacYaz([m + "oyna", m + "k/" + k]); }
      const insan = S.cevrim ? [S.cevrim.ben] : S.iki ? [0, 1] : [0];
      insan.forEach((j) => {
        const r = sonuclar[j]; if (!r) return;
        const y = [g + "s/" + ayar.lig + "_" + tur + "_" + r.g];
        if (r.g === S.veri.mac) y.push("toplam/otuz", g + "otuz");
        if (r.lig && r.lig.deger === 100) y.push("toplam/sampiyon", g + "sampiyon", g + "sp/" + ayar.lig); // sp: şampiyonluk lig lig (2026-11-20)
        sayacYaz(y);
        const ym = [m + "s/" + ayar.lig + "_" + tur + "_" + r.g];
        if (r.g === S.veri.mac) ym.push(m + "otuz");
        if (r.lig && r.lig.deger === 100) ym.push(m + "sampiyon", m + "sp/" + ayar.lig);
        sayacYaz(ym);
        const kr = [g + "kr/" + ayar.lig + "_bes"]; let arti = 0;
        r.h.etkiler.forEach((e) => { const kod = KURAL_KOD[e.ad]; if (!kod) return; kr.push(g + "kr/" + ayar.lig + "_" + kod + "_" + (e.b || 1)); if (e.d > 0) arti++; });
        kr.push(g + "kr/" + ayar.lig + "_arti_" + Math.min(arti, 15));
        sayacYaz(kr);
        sayacYaz(kr.map((y) => y.replace(g, m))); // milat altında da: sayaçta Kurallar kartı "sonra" ile aynı sezonları saysın
        // Güç, sıra ve play-off kaydı (2026-12-10, kullanıcı: diklik, takım sırası payı ve play-off desteğini gerçek oyuncunun beşleriyle
        // yorumlamak için). Yalnız milat altında: gu/<lig>_<tür>_<temel güç>_<kural puanı> (yuvarlak; eksi kural "e" ile),
        // ts/<lig>_<1.><2.><3-4.><5-8.><9+.> (beşte o sırayı bitiren takımlardan kaç oyuncu), lig modunda
        // po/<lig>_<galibiyet>_<y|c|r|f|s> (play-off'a kalamadı · çeyrek · yarı final · finalde elendi · şampiyon).
        // Ayrı istekle yazılır: veritabanı kuralı yayınlanmadan reddedilse de öbür sayaçlar etkilenmez.
        try {
          const krP = r.h.etkiler.reduce((a, e) => a + (e.d || 0), 0), tem = Math.max(0, Math.min(999, Math.round(r.h.R - krP))), kp = Math.round(krP);
          const ts = [0, 0, 0, 0, 0];
          r.taraf.bes.forEach((p) => { const sr = p && p.t ? takimSirasi(p.t.id) : null; ts[!sr ? 4 : sr === 1 ? 0 : sr === 2 ? 1 : sr <= 4 ? 2 : sr <= 8 ? 3 : 4]++; });
          const ek = [m + "gu/" + ayar.lig + "_" + tur + "_" + tem + "_" + (kp < 0 ? "e" : "") + Math.min(99, Math.abs(kp)), m + "ts/" + ayar.lig + "_" + ts.join("")];
          if (r.lig) { const d = r.lig.deger; ek.push(m + "po/" + ayar.lig + "_" + r.g + "_" + (d === 100 ? "s" : d === 90 ? "f" : d === 80 ? "r" : d === 70 ? "c" : "y")); }
          sayacYaz(ek);
        } catch (e) { /* sayaç oyunu bozmasın */ }
      });
    } catch (e) { /* yok */ }
  }
  acilisSay();
  $("oyna").onclick = oynaBas;
  // ---- uygulama (PWA): kendi servis çalışanı (kapsam yalnız bu klasör) ve yükle düğmesi ----
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => {});
  const kurulu = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let kurIstegi = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); kurIstegi = e; if (!kurulu) $("yukle").classList.remove("gizli"); });
  window.addEventListener("appinstalled", () => { $("yukle").classList.add("gizli"); toast("Uygulama yüklendi: ana ekrandaki 30-0 simgesinden aç"); });
  if (ios && !kurulu) $("yukle").classList.remove("gizli"); // iPhone'da düğmeyle kurulum yok, nasıl yapılacağını gösterir
  $("yukle").onclick = () => {
    if (kurIstegi) { kurIstegi.prompt(); kurIstegi.userChoice.finally(() => { kurIstegi = null; $("yukle").classList.add("gizli"); }); return; }
    if (ios) { toast("Safari'de alttaki Paylaş (□↑) düğmesine bas → \"Ana Ekrana Ekle\"", 6000); return; }
    toast("Tarayıcı menüsünden \"Uygulamayı yükle\" ya da \"Ana ekrana ekle\"yi seç", 5000);
  };

  const odaParam = (new URLSearchParams(location.search).get("oda") || "").toUpperCase();
  if (/^[A-Z2-9]{5}$/.test(odaParam)) {
    ayar.mod = "iki"; yaz("mod", "iki"); yaz("ikiTur", "uzak");
    ayarla("lig", ayar.lig);
    const ad = oku("benimAd", "");
    if (ad) odayaKatil(odaParam, ad).catch((e) => { toast(String(e.message || e)); uzakKurulumCiz(odaParam); });
    else { uzakKurulumCiz(odaParam); toast("Adını yazıp Katıl'a bas"); }
  } else ayarla("lig", ayar.lig);

  // ---- denge testi (yalnız adres ?denge-testi içerirse): oyunun kendi hesabıyla toplu simülasyon, "yüksek VP" oyuncusu
  // (her turda en güçlü oyuncuyu en uygun boş yere koyar). Simülasyon ayarlarını oyunun koduyla doğrulamak için; oyunda görünmez.
  // ---- AI testi (yalnız ?denge-testi): gerçekçi insan ile AI arasında vs AI oyunu, oyunun kendi seçim ve seri koduyla.
  // İnsan: q olasılıkla bütün kurallara göre en iyi seçimi, yoksa en iyi 3'ten birini alır; kadronun en iyisi zayıfsa (gücü
  // takımların en iyi oyuncularının %30 diliminin altında) ve turun ilk seçimiyse değiştirme hakkını kullanır. AI kendi seviyesiyle.
  // Dönüş: AI'nın 7 maçlık seriyi kazanma yüzdesi, iki tarafın ortalama sezon galibiyeti.
  if (/denge-testi/.test(location.search)) window.YzTesti = function (lig, n, seviyeAd, q, tohum) {
    const eski = S;
    const T = window.VERI[lig].takimlar, enler = T.map((t) => Math.max.apply(null, t.oyuncular.map((o) => o.g))).sort((a, b) => a - b), esik = enler[Math.floor(0.3 * enler.length)];
    let aiSeri = 0, gI = 0, gA = 0;
    try {
      for (let k = 0; k < n; k++) {
        S = Object.assign({}, eski, { veri: window.VERI[lig], sistem: lig === "tbl" ? "ao" : "bes", sim: "klasik", kaynak: "cark", cift: true, yzMod: true, iki: false, cevrim: null,
          alinan: {}, cekilen: {}, minTrOzel: null, donem: DONEMLER[lig], kulup: 0, tohum: "yt" + (tohum || 1) + "_" + k, zorluk: typeof seviyeAd === "object" ? "orta" : seviyeAd, turdaSecen: [], tur: 0, oyunNo: 0, takim: null, bitti: false });
        S.rng = mulberry(hash(S.tohum));
        S.taraflar = [yeniTaraf("İnsan", false, null, lig), yeniTaraf("AI", true, null, lig)];
        const r = S.rng, seviye = typeof seviyeAd === "object" ? seviyeAd : yzSeviye(seviyeAd);
        for (let tur = 0; tur < 5; tur++) {
          S.takim = cek(); if (!S.takim) break;
          S.turdaSecen = [];
          const ilk = (S.tur + S.oyunNo) % 2 === 0 ? 0 : 1;
          [ilk, 1 - ilk].forEach((x) => {
            const taraf = S.taraflar[x];
            if (bosSayisi(taraf) === 0) return;
            if (S.turdaSecen.length === 0 && taraf.atlaHak > 0) { // turun ilk seçimi: değiştirme hakkı
              let atla = null;
              if (taraf.yz) atla = yzAtlamaKarari(taraf, seviye);
              else if (Math.max.apply(null, S.takim.oyuncular.map((o) => o.g)) < esik) atla = r() < 0.5 ? "sezon" : "takim";
              if (atla) {
                const kl = S.takim.kulup, sz = S.takim.sezon, yeniT = atla === "sezon" ? cek((t) => t.kulup === kl) : cek((t) => t.sezon === sz && t.kulup !== kl);
                if (yeniT) { taraf.atlaHak--; S.takim = yeniT; }
              }
            }
            let aday = taraf.yz ? yzAdaylar(taraf, S.takim, seviye, true) : yzAdaylar(taraf, S.takim, { havuz: 1, bes: true, diz: false }, true);
            if (!aday.length) aday = yzAdaylar(taraf, S.takim, taraf.yz ? seviye : { havuz: 1, bes: true, diz: false }, false);
            if (!aday.length) { S.turdaSecen.push(x); return; }
            const sec = taraf.yz ? (seviye.q && r() < seviye.q ? aday[0] : aday[Math.floor(r() * Math.min(seviye.havuz, aday.length))]) : (r() < q ? aday[0] : aday[Math.floor(r() * Math.min(3, aday.length))]);
            if (sec.diz !== taraf.dizilis) taraf.dizilis = sec.diz;
            taraf.bes[sec.i] = { o: sec.o, t: { id: S.takim.id, kulup: S.takim.kulup, ad: S.takim.ad, sezon: S.takim.sezon, logo: S.takim.logo } };
            S.alinan[alinanAnahtar(S.takim, sec.o)] = x; S.turdaSecen.push(x);
          });
          S.tur++;
        }
        if (!S.taraflar.every((t) => t.bes.every(Boolean))) continue;
        const h = S.taraflar.map((t) => hesapK(t)), sr = seriK(h[0], h[1]);
        if (sr.b > sr.a) aiSeri++;
        gI += simuleK(S.taraflar[0], h[0]).filter((m) => m.g).length; gA += simuleK(S.taraflar[1], h[1]).filter((m) => m.g).length;
      }
    } finally { S = eski; }
    return { aiSeri: 100 * aiSeri / n, insanG: gI / n, aiG: gA / n };
  };
  if (/denge-testi/.test(location.search)) window.DengeTesti = function (lig, n, tohum, secici) { // secici "vp": oyuncuyu güç yerine VP'ye bakarak seçer (gizli gücü bilmeyen oyuncu);
    // "bakan": VP'ye ve beşinin sahadaki kurallarına bakar, ileriyi düşünür (boş yerleri düz oyuncunun alacağı türden 5 rastgele örnekle
    // doldurup ortalar), kimyayı bilmez; "saha": aynısı ama VP yerine gizli gücü bilir. Hepsi aynı çarkı görür: bakan / saha − vp = beceri farkı
    const eski = { veri: S.veri, sistem: S.sistem, taraflar: S.taraflar, tohum: S.tohum, sim: S.sim, kaynak: S.kaynak, cekilen: S.cekilen };
    S.veri = window.VERI[lig]; S.sistem = lig === "tbl" ? "ao" : "bes"; S.sim = "klasik"; S.kaynak = "serbest";
    const rng = mulberry(tohum || 1), rng2 = mulberry(99), T = S.veri.takimlar, N = S.veri.mac, minTr = MIN_TR_LIG[lig];
    const enVp = T.map((x) => x.oyuncular.reduce((a, o) => (o.vp > a.vp ? o : a)));
    let top = 0, kus = 0, samp = 0, kare = 0, farkli = 0, kusSampDegil = 0;
    try {
      for (let i = 0; i < n; i++) {
        const taraf = yeniTaraf("Test", false, null, lig), yer = yerlerOf(taraf), bos = [0, 1, 2, 3, 4]; let tr = 0;
        for (let tur = 0; tur < 5; tur++) {
          if (!tur) S.cekilen = {};
          const t = window.cesitliCark ? carkSec(T.filter((x) => !S.cekilen[x.id]), rng) : T[Math.floor(rng() * T.length)], gerek = Math.max(0, minTr - tr) >= 5 - tur; let en = null;
          if (window.cesitliCark) { S.cekilen[t.id] = 1; gecmisEkle(t); } // oyundaki çeşitli çarkla ölçüm
          t.oyuncular.forEach((o) => { if (gerek && !o.tr) return; bos.forEach((b) => { const v = (secici === "vp" ? o.vp || 0 : o.g) * uyumCarpan(o, yer[b]); if (!en || v > en.v) en = { o: o, b: b, v: v }; }); });
          if (secici === "bakan" || secici === "saha") {
            const ornek = [0, 1, 2, 3, 4].map(() => bos.slice(1).map(() => enVp[Math.floor(rng2() * enVp.length)])); en = null;
            t.oyuncular.forEach((o) => {
              if ((gerek && !o.tr) || taraf.bes.some((p) => p && p.o.k === o.k)) return;
              const b = bos.reduce((x, y) => (uyumCarpan(o, yer[y]) > uyumCarpan(o, yer[x]) ? y : x)), x = taraf.bes.slice(); x[b] = { o: o };
              const os = [], uy = []; x.forEach((p, q) => { if (p) { os.push(p.o); uy.push(uyumCarpan(p.o, yer[q])); } });
              const v = ornek.reduce((a, z) => { const h = os.concat(z), u = uy.concat(z.map(() => 1));
                return a + klasikDeger(h, u, null).R + (secici === "bakan" ? h.reduce((c, q, w) => c + (q.vp - q.g) * u[w], 0) : 0); }, 0);
              if (!en || v > en.v) en = { o: o, b: b, v: v };
            });
          }
          if (!en) en = { o: t.oyuncular[0], b: bos[0] };
          taraf.bes[en.b] = { o: en.o, t: { id: t.id, kulup: t.kulup, ad: t.ad, sezon: t.sezon, logo: t.logo } };
          bos.splice(bos.indexOf(en.b), 1); tr += en.o.tr ? 1 : 0;
        }
        S.tohum = "dt" + (tohum || 1) + "_" + i; S.taraflar = [taraf];
        const h = hesapK(taraf), g = simuleK(taraf, h).filter((m) => m.g).length;
        top += g; kare += g * g; if (g === N) kus++;
        const lg = ligSezonu([h]); if (lg.takimlar[0].sampiyon) samp++;
        if (lg.takimlar[0].g !== g) farkli++; if (g === N && !lg.takimlar[0].sampiyon) kusSampDegil++;
      }
    } finally { Object.assign(S, eski); }
    return { ort: top / n, sd: Math.sqrt(kare / n - (top / n) ** 2), kusursuz: 100 * kus / n, sampiyon: 100 * samp / n, ligSezonFarkli: farkli, kusursuzAmaSampiyonDegil: kusSampDegil, egri: egriOnbellek[lig] };
  };
})();
