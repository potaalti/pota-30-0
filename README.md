# Pota Altı 30-0

BSL ve TBL için takım+sezon çevirmeli beş kurma oyunu. Pota Altı uygulamasından ayrı bir depo.

Yayın: **https://pota-30-0.web.app** (Firebase Hosting; `.github/workflows/firebase.yml`, gizli ayar
`FIREBASE_SERVICE_ACCOUNT` — Admin SDK hizmet hesabına "Firebase Hosting Admin" rolü verildi). GitHub Pages
(https://potaalti.github.io/pota-30-0/, `.github/workflows/yayin.yml`) de yayınlanır ama oraya gelen web.app'e yönlenir:
aynı sitenin kökünde Pota Altı uygulaması kurulu olduğundan Chrome oyunu ayrı uygulama olarak kurdurmuyordu. Çevrim içi 2 kişilik odalar Firebase Realtime Database (`pota-30-0` projesi) kullanır.

## Uygulama (PWA)

Telefonda "Uygulamayı yükle" (Android/Chrome düğmesi) ya da Safari → Paylaş → "Ana Ekrana Ekle" (iPhone) ile kurulur.
`site/manifest.webmanifest` (kimlik ve kapsam yalnız `/pota-30-0/`), `site/sw.js` (ağ öncelikli önbellek; tek başına ve
vs AI internetsiz oynanır), simgeler `site/simge-*.png` (`veri/simge.ps1` ile üretilir). Aynı sitede kökte kurulu Pota Altı
uygulamasından ayrı bir uygulamadır; kapsamı daha dar olduğu için bu klasörün sayfalarını kendi servis çalışanı denetler.

## Oynamak

Yayındaki adresi aç ya da yerelde `site/` klasörünü bir HTTP sunucusuyla sun (ör. `python -m http.server -d site`);
veri `site/veri/*.js` içinde gömülü. Ham TBF önbelleği (`veri/ham/`, 44 MB) depoda yok, `veri/cek.py` ile yeniden çekilir.

- Her turda rastgele bir takım-sezon çıkar (ör. FENERBAHÇE 2016-17). Kadrodan bir oyuncu seç, beşte bir yere koy.
- Mevki sistemi lige göre: **BSL** beş mevki, **TBL** yalnız Arka (1-2-3) / Ön (4-5) — TBL'de mevki verisi zayıf
  (Wikidata kapsamı %31). TBL'de iki tarafa da uyan (mevkileri 3 ve 4'ü kapsayan) oyuncu cezasız her yere konur, mevki
  dışı ×0,7 (2026-11-20'ye kadar ×0,88). TBL oyuncu-sezonları: 1.501 Arka, 623 Ön, 432 ikisi birden. (2026-11-20, kullanıcı: önce Arka 1-2 / Ön 3-5
  idi; kısa forvetler yanlışlıkla öndeydi.)
- BSL'de beş mevki: 1 oyun kurucu, 2 şutör, 3 kısa forvet, 4 uzun forvet, 5 pivot. Her oyun 1-2-3-4-5 ile başlar; sahadaki bir yere
  basılı tutunca o yerin mevkisi değiştirilir (2026-12-25; önce düğme sırasıydı). İzinli beşliler: 1-2-3-4-5, 1-1-2-4-5, 1-2-2-4-5,
  1-1-3-4-5, 1-3-3-4-5, 1-1-2-3-5, 1-2-2-3-5, 1-2-3-3-5, 1-2-3-4-4; sezon oynanana kadar değiştirilebilir. Komşu mevki ×0,92, daha uzağı
  ×0,7 (2026-11-20'ye kadar ×0,80). TBL'de Kısa / Uzun: 2 Kısa 3 Uzun ya da 3 Kısa 2 Uzun düğmeleri.
- En az 1 Türk (BSL) / 3 Türk (TBL), aynı oyuncu bir kez, her takım-sezondan bir oyuncu.
- Bir "başka takım" (yeni takım-sezon) ve bir "başka sezon" (aynı kulübün başka sezonu; kulüp kimliği TBF teamId) hakkı.
- Sonuç: kayıt, harf notu (A+ … F), en iyi seçim, en büyük zayıflık, döküm.
- **vs AI**: sen ve AI sırayla seçersiniz (AI seçerken onun beşi 2,5 sn sahada görünür) (her tur ilk seçen değişir), alınan oyuncu rakibe kalmaz.
  Havuz: her tur çark ya da seçilen tek takım-sezon (ör. Fenerbahçe 2016-17; ikiniz de o kadrodan 5'er oyuncu).
  Zorluk: Kolay (en iyi 6 aday arasından rastgele), Orta (3), Zor (her zaman en iyisi; güç × mevki uyumu).
  Beşler dolunca iki sezon oynanır, ardından 7 maçlık karşılıklı seri (olasılık iki takım gücünün farkından).
- **2 kişi**: iki oyuncu, vs AI ile aynı kurallar.
  - *Ayrı telefonlar* (varsayılan): biri "Oda kur" der, 5 harflik kodu ya da `?oda=KOD` bağlantısını atar, öbürü katılır.
    Her hamle (çark, seçim, diziliş) Firebase Realtime Database'deki odaya yazılır; iki telefon aynı hamle listesini aynı
    sırayla uygular (`site/baglanti.js`, `oyun.js` içindeki "çevrim içi oda" bölümü). Sayfa yenilenirse liste baştan uygulanır.
    Sonuç iki telefonda da aynı çıkar (odanın tohumu ortak). `site/firebase-ayar.js` boşken yalnız aynı tarayıcının
    sekmeleri arasında çalışır (yerel test). Veritabanı kuralları: `firebase-kurallar.json` (anonim giriş gerekir;
    yalnız odadaki iki kişi hamle yazar, yazılan hamle değişmez).
    Sıra kimdeyse saha onun beşini gösterir: rakibin seçimini izlersin, dokunduğu oyuncu ("X bakıyor") ve konabileceği
    yerler canlı görünür (oyuncular/{i}/bakiyor alanı). Beşler dolunca sonuç iki telefonda da kendiliğinden açılır;
    "Rövanş" aynı odada yeni oyun başlatır (ilk seçen sırayla değişir, oda skoru tutulur), "Odadan çık" odayı bırakır.
  - *Bu cihazda*: aynı telefonda sırayla; sıra kimdeyse saha onun beşini gösterir.
- **AI seviyeleri** (2026-11-19, yeniden):
  - Kolay: yalnız oyuncunun gücüne bakar (güç × mevki uyumu), en iyi 5 aday arasından rastgele; diziliş sabit, atlama yok.
  - Orta: beşin bütününe bakar: adayı beşe koyunca beşin değeri (Klasik: güç + eksenler + uyum + rol eksikliği + kullanım
    bandı; Maç motoru: beklenen sayı farkı; boş yerler gerçek ilk beşlerin ortalama oyuncusu). En iyi 2 arasından seçer,
    iki dizilişi de dener (gerekirse 3 Arka 2 Ön'e geçer), gelen kadro çok kötüyse atlama hakkını kullanır.
  - Zor: Orta gibi ama hep en iyisini alır; gelen kadronun en iyi seçeneği, rastgele 12 kadronun (başka takım ya da aynı
    kulübün başka sezonu) ortalamasından belirgin kötüyse (Klasik 2,5 güç, motor 1,2 sayı) atlar.
  - Ölçüm (Klasik, AI tek başına 150 beş, maç başı olasılık × 30): Kolay ~15,6, Orta ~21,6, Zor ~23,5 galibiyet (eski Zor
    21,9). Zor oyunların ~%90'ında atlama hakkını kullanıyor, ~1/3'ünde diziliş değiştiriyor.
- **Top çalma baremi** (ikili seri: 1'e 1 ve AI'ya karşı): bir beşin maç başı toplam top çalması gerçek ilk beşlerin üst
  çeyreğinde (BSL 5,4) ve rakibin toplam top kaybı da üst çeyrekte (BSL 9,7) ise çalıcılar rakibi cezalandırır:
  baskı = (çalma − barem) + (rakibin kaybı − barem); Klasik'te +1 + 1,5 × baskı güç (en çok 5), Maç motorunda rakibin top
  kaybı oranı +%1 + %1 × baskı (en çok %4). Seri satırında yazılır.
- **Baremler** (her maçta, gerçek takımlara karşı sezon dahil; 2026-11-19, kullanıcı: "aralıklar dar"). Eşikler gerçek ilk
  beşlerin (en çok süre alan 5) dağılımından: artı en iyi ~%15'lik dilime, eksi en kötü ~%15'lik dilime, arası nötr.
  | Barem | BSL | TBL | Klasik (güç) | Maç motoru |
  |---|---|---|---|---|
  | Top çalma (≥, %85 dilimi) | 5,8 | 5,5 | +1 + 1,5 × fark, en çok +4 | rakibin top kaybı +%0,8…%3 |
  | Top kaybı (≥, kullanıcı: 10) | 10 | 10 | −(1 + 1,5 × fark), en çok −4 | kendi top kaybı +%0,8…%3 |
  | Efektif şut üst (≥ TS%, %85) | %61,1 | %59,7 | +0,5 + 0,5 × fark, en çok +2 | isabet +%0,3…%1,2 |
  | Efektif şut alt (< TS%, %15) | %54,1 | %53,0 | −(0,5 + 0,5 × fark), en çok −2 | isabet −%0,3…%1,2 |
  | Asist üst (≥, %85) | 14,6 | 15,8 | +1 + 0,5 × fark, en çok +3 | isabet +%0,3…%1 |
  | Asist alt (<, %10; "Top paylaşımı zayıf") | 9,0 | 10,3 | eksik her asist −1 | (motorda sürekli) |
  | Ribaund alt (<, %10; "Ribaund alan yok") | 17,1 | 18,4 | eksik her ribaund −0,6 | (motorda sürekli) |
  | Top kullanımı cezasız aralık (kullanıcı) | 58,5–67,5 | 58,8–67,8 | dışında her birim −0,5 | (motorda şut yaratma) |
  Efektif şut ekranda görünmez, güce gizlice işler (kullanıcı). Efektif şut = gerçek şut yüzdesi (TS% = toplam sayı / 2 × (şut + 0,44 × serbest atış)); gerçek ilk beşlerde güç sabitken
  1 TS puanı ~1,2 güce denk (galibiyeti açıklama BSL %64,6 → %66,5), oyunda bilerek daha küçük.
  Taslaklarda tetiklenme (BSL, güçle kurulan beş): top çalma %34, top kaybı ~%40, efektif şut üst %37 / alt ~%0, asist üst %23.
- **Dünden bugüne zorluk (Klasik, aynı taslaklar, ortalama galibiyet / 30)**: 2026-11-18 başındaki sistem → bugün;
  güçle kurulan beş BSL 20,3 → Sezon 21,7 (+%6,9) / Lig 21,4 (+%5,7); VP'yle 20,0 → 21,4 (+%7,2) / 21,2 (+%6,2); skorerle
  17,4 → 18,8 (+%8,1) / 18,9 (+%8,9). TBL: güç 20,6 → 22,0 (+%6,9 / +%6,9), skorer 18,1 → 19,8 (+%9,3) / 20,0 (+%10,7).
- **Oyun türü** (üstte "Sezon / Lig + play-off"; Serbest, vs AI ve 2 kişide; çevrim içi odada kuranın seçimi):
  Sezon = 30 (TBL 32) maçlık sezon (Klasik: eğriden, motor: gerçek takımlara karşı fikstür), ikili modda 7 maçlık seri.
  Lig + play-off = aşağıdaki tek lig, ardından ilk 8 play-off: çeyrek ve yarı final 5 maç (3 alan), final 7 maç (4 alan),
  üst sıradaki 2-2-1 / 2-2-1-1-1 evinde; eşleşme 1-8 / 4-5 ve 2-7 / 3-6. İkili modda daha ileri giden (eşitse lig galibiyeti
  çok olan) kazanır, 7 maçlık seri oynanmaz.
- **Tarihî lig** (2026-11-19, kullanıcı): tablodaki her sırada o sırayı gerçekten almış bir takım-sezon (BSL'nin bütün
  sezonlarından; kulüp tekrar etmez). Kurulan beş(ler) bu takımlarla ikişer maç yapar (iki kişide birbirleriyle de ikişer);
  sıra, galibiyet oranının gerçek liglerde tipik geldiği sıradır (o sıranın ortanca oranı). Kalan sıralar gerçek sıralarıyla
  dolar; galibiyet-mağlubiyetleri gerçek kayıt değil, o sıranın tipik oranından ve sıralamayla tutarlı üretilir (averaj gerçek).
  Play-off ilk 8 arasında gerçek güçlerle (Klasik: güç, motor: kutu istatistikleri) oynanır; sıra eşleşmeyi ve sahayı belirler.
  İki kişide lig kutusunda normal sezon kayıtları ve sıralar, aranızdaki iki lig maçı ve play-off'ta karşılaştıysanız seri.
  (Aynı gün önce tek gerçek sezonun takımları denendi.)
- **Lig fikstürü**: Kurulan beş(ler) + rastgele gerçek takımlar (BSL 16,
  TBL 17 takım), çift devreli fikstür (çember yöntemi; tek sayıda takımda her devre biri dinlenir). vs AI ve 2 kişide iki beş
  aynı ligde, birbirleriyle de iki maç yapar; 7 maçlık seri ayrıca oynanır. Klasik'te maç: iki beşin gücü farkından eğri
  (+ maçtan maça oynama), Maç motorunda top top maç; gerçek takımlar kendi aralarında da oynar. Sonuçta lig tablosu
  (G, M, averaj) ve maç maç rakipler. Klasik'te rakiplerin güç dağılımı güçle kurulan beşi ~0,5-0,8 galibiyet geriye
  çekiyordu; kurulan beşe lig maçlarında BSL 2,8, TBL 1,8 güç eklenir (`egri.ligEk`), kolaylık yine ~%6-7.
- İki taraflı modlarda (vs AI, 2 kişi) her oyuncunun oyun başına 1 atlama hakkı var: "Başka takım" ya da "Başka sezon"
  (tek takım-sezon havuzunda yok). Hak yalnız turun ilk seçimini yapacak oyuncunundur: turda biri seçtikten sonra
  ikinci seçen kadroyu değiştiremez (2026-11-18, kullanıcı isteği).
- Günlük mod şimdilik kapalı (kodu duruyor; `oyun.js` MODLAR ve `index.html` düğmesi).
- Beş tamamlanınca sezon simüle edilir: BSL 30 maç (hedef 30-0), TBL 32 maç (hedef 32-0).
- **Günlük**: herkese aynı tohum (Türkiye tarihi + lig) → aynı takım-sezon sırası; sonuç tarayıcıda saklanır, paylaşılabilir metin kopyalanır.
- **Serbest**: sınırsız. Kadroda yalnız en az 6 maç oynamış oyuncular var (`veri/isle.py` EN_AZ_MAC). **Gizli** modda sayı/ribaund/asist/VP ve dakika gizlenir.

## İki simülasyon: Klasik ve Maç motoru

Üstteki seçiciyle (`ayar.sim`, tarayıcıda saklanır; varsayılan Klasik). Çevrim içi odada simülasyonu odayı kuran seçer
(oda ayarında `sim`), katılanın seçimi ona uyar.

- **Klasik** (2026-11-17 sistemi, kullanıcı isteğiyle geri geldi): oyuncu gücü + hücum/savunma eksenleri + uyum kuralları +
  rol eksikliği (beşin toplam asisti ve toplam ribaundu gerçek ilk beşlerin alt %10'unun altındaysa eksik birim başına ceza)
  + top kullanımı → galibiyet eğrisi. Ayrıntısı aşağıda "Güç modeli (Klasik)".
  Top kullanımı bandı (2026-11-18, kullanıcı): eşik (gerçek ilk beşlerin üst çeyreği, BSL 63,7, TBL 64,0) ±%7 cezasız
  (BSL 59,2–68,2, TBL 59,5–68,5); üstünü aşan her birim "Top yetmiyor", altında kalan her birim "Şut yaratan yok" −0,5 güç.
  Eğri bantla yeniden uyduruldu (BSL orta 53,5 ölçek 20,4; TBL 56,5 / 26,4; hata 0,024 → 0,020, 0,030 → 0,026).
  Oyun ~%6-7 kolay: bant tek başına güçle kurulan beşi BSL 20,1 → 21,0, TBL 20,6 → 21,1 yapıyor; eğrinin ortası ayrıca BSL'de
  1,5, TBL'de 3,5 güç kayar (`KLASIK_KOLAY`, `egri.ortaGercek` uydurulan değer): BSL ~21,45 / 30, TBL ~21,9 / 32.
- **Maç motoru**: aşağıda.

## Güç modeli (Klasik)

- Oyuncu gücü = o sezonki VP ortalaması; az maç oynayanlar yedek seviyesine (5) çekilir: `(m×VP + 6×5) / (m + 6)`;
  takımının maçlarının yarısını oynayan tam sezon sayılır (`m = min(takım maçı, 2 × oynadığı maç)`, 2026-12-25).
  Sezonlar arası VP ölçeği farkı, her sezonun ortalama ilk beş gücüne göre normalleştirilir.
- **Takım payı, bugünkü hâli (2026-12-25):** `max(−8, seviye) × puan × yıldız kısması + sabit` (`TAKIM_PAYI`, `takim_payi`); seviye = averaj ile galibiyet oranı yarı yarıya, averaj biriminde; her sayısı
  BSL 0,35, TBL 0,30 güç, dakika çarpanı yok. Lig sırası tablosunun (`SIRA_PAYI`) yerine geçti; gerekçe ve ölçümler `veri/isle.py`'de.
  Aşağıdaki maddeler bu payın geçmişidir.
- (Eski) Buna takımın maç başı sayı averajından dakika payı eklenirdi: `sayılan(averaj) × dk/40` (2026-11-17'ye kadar `0,6 × averaj`,
  sonra geri testle `1,0 × averaj`, alt sınır −8).
  2026-11-20 (kullanıcı: "liderler ödüllendirilsin, geri kalan çok öldürülmesin") averaj ligine göre bir eğriden geçer
  (`AVERAJ_EGRI`): averaj ≥ 0 iken `c + p×averaj + q×max(0, averaj−k)`, eksiyken `c + s×max(−12, averaj)`;
  BSL c 1,5 p 0,55 q 0,5 k 4 s 0,35, TBL c 1,8 p 0,2 q 1,1 k 6 s 0,3. 10 VP'li oyuncunun gücü takımının sırasına göre:

  | Takımın sırası | BSL önce → şimdi | TBL önce → şimdi |
  |---|---|---|
  | Lider | 14,1 → 14,1 | 13,1 → 12,5 |
  | 2.-4. | 12,2 → 12,2 | 11,7 → 11,0 |
  | 5.-8. | 9,5 → 10,0 | 10,0 → 10,1 |
  | Orta sıra | 7,2 → 9,0 | 7,6 → 9,3 |
  | Son iki | 5,2 → 8,0 | 5,4 → 8,6 |

  Bu bir oyun tercihi: kötü takımların oyuncuları gerçekte daha az kazandırıyor, geri test biraz düştü (önceki sezon gücü →
  sonraki sezon galibiyet: BSL 0,716 → 0,668, takım değiştiren 0,600 → 0,558; TBL 0,551 → 0,507, 0,494 → 0,440).
  Galibiyet eğrisi dikleşti (BSL ölçek 20,4 → 15,0) ve oyun düne göre ~%17 kolaylaştı; kullanıcı isteğiyle ~%12'ye çekildi:
  kaydırma BSL −1,25, TBL −0,5 (güçle kurulan beş BSL ~22,5 / 30, TBL ~23,1 / 32; Lig modu da aynı seviyede).
  Yalnız VP ile ilk beş gücü gerçek galibiyet oranını zayıf açıklıyordu (korelasyon 0,20: kötü takımlarda VP şişiyor);
  averaj payıyla 0,84 (BSL) / 0,84 (TBL).
- Mevki dışı yerleşim ×0,7 (2026-11-20'ye kadar ×0,88).
- Hücum/savunma eksenleri 2026-11-20'de kaldırıldı (kullanıcı: her barem bir kez hesaplansın). Hücum = sayı + 1,5×asist −
  top kaybı, Savunma = 2×top çalma + 0,5×ribaund idi; bileşenlerinin hepsi kendi bareminde, sayı da VP'de sayılıyordu.
  Kaldırınca ilk beş gücü ~ galibiyet korelasyonu BSL 0,69 → 0,80, TBL 0,68 → 0,75 oldu (eksenler gürültü katıyordu).
  - Rol eksikliği: beşin toplam asisti ya da toplam ribaundu gerçek ilk beşlerin en alt %10'unun altındaysa (BSL 9,0 / 17,1;
    TBL 10,3 / 18,4) eksik her asist −1, her ribaund −0,6 güç ("Top paylaşımı zayıf", "Ribaund alan yok"). Asiste toplamdan
    bakılır: topu birden çok oyuncu paylaşabilir (eski "kimse ≥3 asist yapmıyor −3" kuralı kaldırıldı).
- Uyum kuralları (oyun hissi için; toplam sınırı yok — 2026-11-20'ye kadar ±5, kullanıcı kaldırttı: tavan Hücum/Savunma
  satırındaki uyum kurallarını da sayıp kesintiyi Takım uyumu satırında kırmızı "Uyum sınırı" çipi olarak gösteriyordu;
  galibiyet eğrisi değişmedi, hiçbir gerçek ilk beş sınıra takılmıyordu): pota koruyucu var (biri ≥1,3 blok; 2026-11-20'ye kadar 1,2) +2, pota boş (kimse ≥0,5 blok yapmıyor; 2026-11-20'ye kadar 0,6) −2,
  dış şut bol (≥1,35 üçlük atan 3 kişi +2, 4 kişi +3, 5 kişi +4; 2026-11-20'ye kadar 3 kişi ≥1,2 üçlük, sabit +2), şutör yok (kimse ≥1,2 üçlük atmıyor) −3, boyalı alan kalabalık (en az 3 uzun —
  mevki 4-5 — üçlük atmıyor, <0,3) −3. 2026-11-20 (kullanıcı: uyum kuralları tekil kurallarla çakışmasın): yalnız tek tek
  oyunculara bakan, başka hiçbir kuralın ölçmediği şeyler kaldı. "Oyun kurucu var" (asist baremi ve "Top paylaşımı zayıf"
  zaten ölçüyor) ve "Yıldız ikilisi" (VP zaten güçte) çıktı; "boyalı alan kalabalık" ribaund yerine mevkiye bakıyor (ribaund
  "Ribaund alan yok"ta). Zorluk değişmedi (güçle kurulan beş BSL 21,5/30, TBL 22,1/32).
  Sonuçta bütün artı/eksiler puanı ve açıklamasıyla üç başlıkta görünür (2026-11-20, kullanıcı; efektif şut hariç, o gizli):
  **Hücum** (asist baremi, top paylaşımı zayıf, top kaybı baremi, top yetmiyor, şut yaratan yok, dış şut bol, şutör yok,
  boyalı alan kalabalık), **Savunma** (top çalma baremi, ribaund alan yok, pota koruyucu var, pota boş), **Takım uyumu**
  (yerli omurga, kulüp ruhu, eski takım arkadaşları).
- Kadro kimyası (2026-11-20, kullanıcı; takım uyumunun içinde, eksisi yok): yerli omurga +2 (BSL en az 2 — 2026-11-25 kullanıcı, önce 3 —, TBL en az 4
  Türk; önce +1), kulüp ruhu +1, eski takım arkadaşları +1; kulüp ruhu (aynı kulübün farklı sezonlarından üç seçim),
  eski takım arkadaşları (üç oyuncu kariyerlerinin bir sezonunda aynı kadroda oynamış; hangi takımdan seçildikleri fark
  etmez). Yalnız kurulan beşlere işler; gerçek takımlar ve galibiyet eğrisi bunlarsız. Tek takım-sezon havuzunda kulüp ruhu
  ve takım arkadaşları sayılmaz. Rastgele draftta nadir (her biri ~%0-3), bilerek kovalanabilir; zorluk değişmedi.
  Gerçek ilk beşlerle sınandığında (güç sabitken) hiçbiri galibiyeti artırmadı; bazıları ters yönde çıktı (ör. iki yıldızlı
  ya da elit oyun kuruculu beşler aynı güçteki öbürlerinden biraz az kazanmış: kötü takımlarda istatistik şişmesi).
  Eklenince ilk beş gücü ~ galibiyet korelasyonu BSL 0,76 → 0,72, TBL 0,79 → 0,76. Hücum/savunma ekseni sınırı ±4'e indi.
- Top kullanımı (Kul = şut denemesi + 0,44×serbest atış denemesi + top kaybı, maç başı): beşin toplamı gerçek ilk beşlerin
  üst çeyreğinin (BSL 63,7, TBL 64,0) ±%7 bandı dışındaysa her birim −0,5 güç ("Top yetmiyor" / "Şut yaratan yok"). Veriyle desteklenen tek takım kuralı:
  güç sabitken ilk beş kullanımı arttıkça galibiyet düşüyor (BSL −0,0052, TBL −0,0043 galibiyet oranı / birim; güç katsayısı 0,0095).
- Şut isabeti (TS%) her sezon için hesaplanır ve oyuncu satırının ipucunda görünür; güce eklenmedi (geri testte tahmini
  iyileştirmedi, VP kaçan şutları zaten düşüyor).
- Tablolarda sayı, ribaund, asist, top çalma, blok, top kaybı ve VP gösterilir; top kaybı simülasyona yalnız VP içinden girer.
- Takım gücü → maç başı galibiyet olasılığı: gerçek takımların ilk beşleri (en çok süre alan 5) ile gerçek normal sezon
  galibiyet oranı arasına uydurulan lojistik eğri (`veri/isle.py`, sonuç `egri` alanında).

## Maç motoru (`site/motor.js`, 2026-11-18)

Sezon, gerçek takımlara karşı sahiplik sahiplik oynanan maçlarla simüle edilir.

- **Oyuncular**: o sezonki maç başı kutu istatistikleri (TBF): iki/üç sayılık deneme ve isabet, serbest atış, hücum ve
  savunma ribaundu, asist, top çalma, blok, top kaybı, faul; gerçek dakikasıyla oynar. Dönem farkı giderilir (her istatistik
  sezonun lig ortalamasına bölünüp bütün sezonların ortalamasıyla çarpılır), isabet yüzdeleri az denemede lig ortalamasına
  çekilir, az maç oynayanın bütün istatistiği `maç/(maç+8)` ağırlıkla lig ortalamasına çekilir. BSL 2008-09'da TBF hücum
  ribaundunu tutmamış: toplam ribaund lig oranıyla bölünür. Veri: `veri/isle.py` → oyuncu başına `m` (sıra `motor.sira`) ve `nt`.
- **Takım** = beş + kalan dakikada (200 − beşin dakikası) lig ortalaması yedekler. Mevki dışı (×0,92 / ×0,8; TBL Arka/Ön
  ×0,88): ribaund, asist, top çalma, blok yarı oranda azalır, top kaybı artar, isabet `(1−uyum)×15` puan düşer.
- **Hücum**: top kaybı (rakibin top çalması lig ortalamasından fazlaysa artar) → serbest atış (rakibin faulü artırır) →
  iki ya da üç sayılık şut. İki sayılık isabeti rakibin bloğu düşürür; takımın asist oranı (isabetlerin asistli payı) lig
  ortalamasından 0,1 fazlaysa isabet +1,2 puan. Kaçan şutta hücum ribaundu iki takımın ribaundu karşılaştırılarak (log5)
  belirlenir; alınırsa hücum sürer.
- **Şut yaratma**: takımın doğal top kullanımı (şut + 0,44×serbest atış + top kaybı) lig ortalamasının altındaysa eksik
  her %10 için isabet −6 puan (zorlama şutlar); üstündeyse şutlar paylaşılır, şut yaratan oyuncular zor şutları da soktuğu
  için her %10 için +2 puan (en çok %50 fazlaya kadar).
- **Takım katkısı**: oyuncunun takımının sayı averajından dakika payı (`averaj × dk/40 × maç/(maç+8)`, beş için toplam/5),
  ×1,5 sayı olarak eklenir: kutuya yansımayan savunma ve uyum. Gerçek takımlarda önceki sezonun en güçlü tek göstergesi.
- **Roller ve sinerji** (Basketball GM'nin beceri etiketlerinden esinle): her oyuncuya 40 dakikaya vurulmuş istatistiğinden
  altı rol puanı (0-1): şutör (isabetli üçlük), oyun kurucu (asist − 0,3 × top kaybı), içeri skorer (ikilik + serbest atış),
  pota koruyucu (blok + savunma ribaundu), top çalan, ribaundçu. Düzenli oyuncuların (15+ dk) üst çeyreği 0,5, üst %10'u
  ~0,9 (`veri/isle.py` rol_hesapla; oyuncu başına `r`). Beşteki rol sayıları azalan getiriyle (her rolün ilk oyuncusu çok,
  sonrakiler daha az; şutörde iki) hücum, savunma ve ribaund sinerjisi verir; gerçek ilk beşlerin ortalamasından sapma
  isabeti (hücum: kendi, savunma: rakibin) ve hücum ribaundu payını kaydırır. Bütün takımlara (rakiplere de) uygulanır.
- **Maç**: lig ortalaması ~74 hücum (±4), beraberlikte uzatma; iç sahada +3 sayı. Lig ortalaması takımlar kendi aralarında
  BSL 78,2 sayı, 16,8 asist, 33,4 ribaund, 12,3 top kaybı üretir (gerçek lig ortalaması 79,2 / 16,8 / 31,5 / 12,2).
- **Sınama**: önceki sezon verisiyle kurulan gerçek ilk beşin bu sezonki galibiyet oranıyla korelasyonu BSL ~0,70, TBL ~0,45
  (eski güç modeli 0,75 / 0,57; sinerjisiz ve şut yaratma artısız motor 0,76 / 0,46). Rol sinerjisi tahmini biraz düşürüyor:
  gerçek takımlarda rol kuralları galibiyeti ayrıca açıklamıyor (eski uyum kurallarında da öyleydi); oyun hissi için var.
  Motorun farkları lig başına gerçek galibiyet oranlarına sıralama eşleştirmesiyle oturtulur (`motor.diklik`: BSL 1,03, TBL 0,94).
- **Oyun ayarı** (yalnız kurulan beşler; `motor.oyunDiklik` 1,15, `oyunDakika` 34, `oyunSinerji` 2): farklar ×1,15,
  beşin oyuncuları en az 34 dakika oynar (gerçek dakikasından en çok %35 fazla), rol sinerjisi ×2. Taslak ölçümü (her tur
  rastgele takım-sezon, ortalama galibiyet): BSL'de VP'ye göre kuran 20,7 / 30, skora göre 17,4, rolleri tamamlayarak 21,8;
  en iyi %10'un 30-0 şansı VP'de ~%6, rolleri tamamlayanda ~%10. TBL (32 maç): 21,8 / 17,8 / 22,8, 32-0 ~%2 / ~%4.
  Sinerji beşlerin %80'inde −3…+14 sayı/maç. (Aynı gün denenip bırakılanlar: kullanım fazlasına −0,55 artı, üst uç açılması,
  dört alanlı denge ödülü; yerlerini rol sinerjisi aldı.)
- **Rakipler**: ligin bütün gerçek takımları (en çok süre alan beşi + lig ortalaması yedek). Sezonda N/2 farklı takım,
  her biriyle bir iç saha bir deplasman. İkili modda iki beş 2-2-1-1-1 düzeninde 7 maçlık seri oynar.
- **Ekran**: kadro listesinde oyuncunun güçlü rolleri (en çok 3), sahanın altında beşin rol durumu (ör. "Şutör 0,9/2",
  "Pota koruyucu ✓"). Sonuçta ortalama rakibe beklenen fark ve bu fikstürde beklenen galibiyet, oyuncu katkısı (yerine aynı
  dakikada lig ortalaması bir oyuncu konsa fark ne kadar düşerdi), roller ve sinerjinin sayı katkısı (hücum / savunma /
  ribaund); kapalı bölümlerde sezonun simüle kutu istatistikleri, maç maç rakipler ve bütün etkenlerin dökümü.
- AI seçimini motorla yapar: her aday için o yere konunca beşin beklenen farkı (boş yerler lig ortalaması).
- Eski güç değeri (`g`: büzülmüş VP + averaj payı) veride duruyor; geri test (`veri/test_sonucu.json`) onu ölçer.

## Mevki

- Mevki TBF'de yok. Önce Wikidata'daki mevkiler (point guard 1, shooting guard 2, small forward 3, power forward 4,
  center 5; guard 1-2, forward 3-4). Yoksa doğrusal tahmin (Wikidata'lı 4.358 oyuncu-sezona uyduruldu):
  boy varsa `-18,27 + 0,1048×boy − 0,234×log2(asist/(rib+0,5)) + 0,328×blok − 0,082×üçlük`, yoksa
  `1,246 − 0,462×log2(oran) + 0,437×blok − 0,164×üçlük + 0,2125×(rib/dk×30)`. En yakın mevki; boyluda kesir 0,25'ten
  büyükse, boysuzda her zaman komşu mevki de eklenir. İsabet (tahmin kümesi gerçek mevkilerden birini içeriyor):
  boylu %85 (ortalama 1,46 mevki), boysuz %84 (1,98 mevki). Rozetin üstüne gelince mevkinin kaynağı görünür.
  Tahmin oyuncu başına bir kez yapılır: iki ligdeki bütün sezonlarının (dakika × maç ağırlıklı) ortalamasından; böylece
  aynı oyuncu sezona göre farklı mevkide görünmez.
- Elle düzeltme: `veri/mevki_duzeltme.json` (anahtar TBF oyuncu numarası, `p` mevkiler, isteğe bağlı `boy`). Her kaynağın
  önüne geçer; sonra `CEVRIMDISI=1 python veri/isle.py`. İlk kayıt: Hakan Yapar 4-5.

## Geri test

`veri/isle.py` her çalışmada modeli dürüst biçimde sınar ve `veri/test_sonucu.json`'a yazar: takımın gerçek galibiyet oranı,
ilk beşinin (en çok süre alan 5) ÖNCEKİ sezondaki güçlerinden tahmin edilir (oyun da oyuncuları başka takımlarla birleştirir).

| BETA (averaj payı) | BSL herkes | BSL takım değiştiren | TBL herkes | TBL takım değiştiren |
|---|---|---|---|---|
| 0,6 (eski) | 0,655 | 0,560 | 0,532 | 0,457 |
| **1,0 (şimdi)** | **0,716** | **0,601** | **0,559** | **0,493** |
| 1,5 | 0,741 | 0,608 | 0,573 | 0,517 |

Karşılaştırma: ham VP ile BSL 0,34. Aynı sezon içinde ölçülen 0,85-0,88 abartılıdır (takım averajı sonucu zaten içerir).
`tam` satırı (kurallar dahil tam takım gücü) yalnız beşin beşi de önceki sezonda bulunan takımlarla, örneklem küçük (22 / 13).

## Veri

Kaynak: TBF resmi API (`https://www.tbf.org.tr/api`).

| Lig | Sezonlar | Not |
|---|---|---|
| BSL | 2001-02 … 2025-26: 23 sezon, 358 takım-sezon, 5.047 oyuncu-sezon | 2004-05 ve 2006-07'de TBF yalnız sayı tutmuş (dakika/ribaund/asist yok) → oyunda yok. 2007-08'de bir takımın istatistiği TBF'den alınamadı. TBF lig listesi 1966-67'ye kadar iniyor; 2000-01 ve öncesi denenmedi |
| TBL | 2015-16 … 2025-26: 11 sezon, 188 takım-sezon, 2.691 oyuncu-sezon | TBF'de TBL sayfası 2015-16'dan başlıyor |

Mevki ve boy için Wikidata (CC0): `python veri/wikidata.py` → `veri/wikidata/oyuncular.json` (25.512 basketbolcu:
Türkiye kulübünde oynamış olanlar + 1960 sonrası doğumlu, boyu ya da mevkisi bilinenler). Wikidata'nın kendi sorgu
hizmeti arızadayken aynı veriyi sunan QLever (Freiburg Üniversitesi) kullanıldı. TBF oyuncusu ile aynı doğum tarihli ve adı
benzeyen Wikidata kaydı eşlenir: 2.614 tekil oyuncunun 1.450'si bulundu (1.342 mevkili, 1.382 boylu).

| | Mevki kaynağı: Wikidata | boy + istatistik | yalnız istatistik |
|---|---|---|---|
| BSL (5.047 oyuncu-sezon) | 3.528 | 478 | 1.041 |
| TBL (2.691 oyuncu-sezon) | 830 | 339 | 1.522 |

Proballers.com kullanılmadı: robots.txt dosyası Claude dahil yapay zekâ ajanlarını tüm siteden yasaklıyor. Uyruk profilden gelir
(TÜRKİYE = Türk oyuncu). Profil bugünkü uyruğu verdiği için sonradan vatandaş olanlar her sezonda Türk görünüyordu;
`veri/vatandaslik.json` bu oyuncuların Türk sayıldığı sezonları tutar (2026-11-19: Shane Larkin, Scottie Wilbekin, Malachi Flynn,
Ercan Osmani, Ali Muhammed/Bobby Dixon, Mert/Preston Shumpert). Sezon ortasında vatandaş olan bir sonraki sezondan Türk sayılır;
Larkin ve Wilbekin 2023 yazında yerli statüsünü kaybettiği için sonraki sezonlarda yabancıdır. Yabancı sezonlarda eski ad
(Bobby Dixon, Preston Shumpert) gösterilir. Elle mevki düzeltmeleri `veri/mevki_duzeltme.json`'da.

Kullanılan uçlar:
- `/League/get-standings-table?LeagueId=&SeasonId=&prefix=` → gerçek derece
- `/Team/get-teams-by-leauge?leaugeId=` → takımlar (teamProcessId)
- `/Team/get-team-detail-statistic?TeamProcessId=&SeasonId=&LeagueId=&prefix=` → oyuncu sezon ortalamaları (normal sezon + play-off)
- `/Player/get-player-detail-profile-and-career-info/{oyuncuId}` → uyruk, boy
- Lig/sezon numaraları: `veri/bsl_ligler.json`, `veri/tbl_ligler.json` (tbf.org.tr lig sayfasının Nuxt verisinden)

Yeniden üretmek:

```
python veri/cek.py     # önbellekli çekim (veri/ham), ~4000 istek, 0,3 sn arayla; önbellekte olanı atlar
python veri/isle.py    # site/veri/bsl.js ve tbl.js
```

`veri/ham/` 2026-11-17'de çekilmiş ham TBF yanıtlarını tutar (44 MB, 3.746 dosya). Ağa çıkmadan yeniden üretmek için
`CEVRIMDISI=1 python veri/isle.py`.

## Akıllı oyuncu farkı ve beş dal (2026-12-25)

Kullanıcı: "insanlar beşine bakınca blok, top çalma, ribaund, üçlük, onlara bakıp seçim yapsınlar". Beşin toplam ribaundu, bloğu, top
çalması, asisti ve üçlüğü üç basamaklı barem (`DALLAR`), iki ligde de +1 / +3 / +5 (`P_DAL`). Dış şut bol +2 / +4 / +5 (`DIS_PUAN`),
Boyalı alan kalabalık −3 / −4 / −5 (`P_BOYALI`, 0,5 üçlüğün altı). Seçim panosunda ve telefonda panelin tepesinde toplamlar yazar. Şansa /
çarka bağlı kimya 0,5 / 1 / 1,5 (`P_SANS`). "Pota koruyucu var" yerine Blok baremi geldi. Üst basamağa 8-14 puan veren ayarlar denendi,
kullanıcı "çok keskin" buldu; fark hedefi 1,5 civarı.

`?denge-testi`: `DengeTesti(lig, n, tohum, "bakan")` VP'ye ve sahadaki kurallara bakan, `"saha"` gizli gücü de bilen oyuncu (ikisi de kimyayı
bilmez, ileriyi düşünür), `"vp"` düz oyuncu. 4.000'er beş; yenilgisiz sezon ihtimali maç maç hesaplandı (parantezde yayındaki 20261218g):

| | BSL ortalama | BSL 30-0 | TBL ortalama | TBL 32-0 |
|---|---|---|---|---|
| vp | 20,21 (20,22) | %0,24 (0,37) | 21,90 (21,71) | %0,22 (0,22) |
| bakan | 21,52 (20,79) | %0,45 (0,44) | 22,65 (21,92) | %0,26 (0,22) |
| saha | 21,88 (21,43) | %0,52 (0,58) | 23,30 (23,09) | %0,39 (0,36) |

Seri etkisi (üst üste galibiyette +3 puana kadar) yenilgisiz sezonu tek başına ~2,5 katına çıkarıyor, ortalamayı değiştirmiyor.

### Dengeli beş düzeni (2026-12-25)

Kullanıcı: "dengeli beş kuran, yani beşine bakan, normal kişiden en az 1 galibiyet fazla alsın; galibiyetler çok sıkışan yerlerde olmasın"
(bu iş için ortalama galibiyet ve 30-0 / 32-0 hedefine bakılmadı). Yukarıdaki tablo bu düzenden öncesi.

- **Dengeli beş** (`K.denge`, `yeterliDallar`): beş daldan kaçının toplamı yeterli; 3 dal +2, 4 dal +4, 5 dal +5. Panoda `Dengeli beş 3/5`.
- Ribaund ve Blok baremi zorlaştı, Top çalma, Asist, Üçlük kolaylaştı; Çizgi sağlam +1,5 / +2 / +3; Boyalı alan kalabalık −2,5 / −4 / −5.
- **Yayılım:** `dik` 1,2, eğri `sabit` gücün (kurulan ortalama beş: BSL 75, TBL 73,5) etrafında dikleşir; ortalama beş aynı ihtimalde kalır.
  Elle konan bir zorluk ayarı: eğri `dik` 1'de zaten gerçek takımların galibiyet dağılımına uyuyor.
- **Play-off desteği** (`po`): 40 × (galibiyet oranı − orta) güç; TBL'de ortanın altında 20 ×. Orta BSL 0,59 → 0,68, TBL 0,79 → 0,88:
  yeni kurallar ve yayılım şampiyonluğu artırıyordu, orta eski yüzdeleri tutar (kullanıcı: "şampiyonluk yüzdeleri çok değişmesin").

2.700'er beş, beş başına 4 sezon (parantezde önceki düzen). `usta`: `saha` + kötü turda değiştirme hakkı; TBL'de ortalaması gerçek
oyuncularınkine denk (11-18 Aralık sayacı: 540 lig sezonu, 23,4 galibiyet, %25 şampiyon; BSL 101 sezon, 20,9, %27).

| | BSL ortalama | BSL şampiyon | BSL 30-0 | TBL ortalama | TBL şampiyon | TBL 32-0 |
|---|---|---|---|---|---|---|
| vp | 20,3 (20,3) | %23 (25) | %0,8 (0,3) | 21,9 (21,7) | %14 (14) | %0,7 (0,2) |
| bakan | 22,4 (21,6) | %35 (34) | %1,7 (0,4) | 23,1 (22,4) | %19 (18) | %0,9 (0,3) |
| usta | 23,0 (22,1) | %42 (39) | %2,2 (0,6) | 24,3 (23,6) | %25 (23) | %1,9 (0,6) |

## Oda, çark ve güncelleme (2027-01-01, kullanıcı)

- **Kendi kadron:** odada "Kadrom" paneli ve sahada elle açılan beş, başkaları çevirip seçerken açık kalır; sıra sana gelince seçime döner,
  sıran geçince kadron geri gelir (`besGoster`, `panelKadrom`).
- **Hazır:** sezon da yeni oyun da herkes hazır deyince başlar (önce çoğunluktu). Biri gidip oda kilitlenmesin diye çoğunluk hazırken 2 dakika
  geçince hazır olanlar "Beklemeden oyna"yı görür (`bekleme` hamlesi). Eski odalarda (`ayar.herkes` yok) çoğunluk kuralı sürer.
- **Çeşitli çark:** rastgele seçilen takım-sezonun gücüne yakın olanlar arasından, cihazdaki son 60 çevirmede az çıkan kulüp öne alınır (`carkSec`).
  75 çevirmede farklı kulüp BSL 31 → 42, TBL 42 → 56. DengeTesti (4000 sezon): galibiyet BSL −0,15/−0,26, TBL −0,04/−0,08; şampiyonluk 0-2 puan az.
  Ölçmek için `window.cesitliCark = true`, sonra `DengeTesti(...)`.
- **Yeni sürüm bildirimi:** açık sayfa 3 dakikada bir ve öne gelince yeni sürüme bakar; odada ya da boş ekranda kendisi yenilenir, oyunun
  ortasında tam ekran bildirim çıkar (`surumYokla`, `surumUygula`).
- **Son sezon TBF'siz güncellenir:** `python veri/fiba_guncelle.py` (Pota Altı App'in maç kutuları; `--sina` TBF toplamlarıyla karşılaştırır), sonra
  `CEVRIMDISI=1 python veri/isle.py`. `veri/cek.py` artık ortak TBF frenini kullanır, engelde o anda durur.

## Seçim panosu (2026-12-25)

Seçerken yalnız beşin beş toplamı (renksiz) ve eksiler (ihtiyaçlar, Dikkat) görünür. Artı kuralların göstergesi yok: Dengeli beş sayacı ve
dalların rengi bir gün denendi, kullanıcı kaldırttı ("bakıp bakıp 5 yaparlar, bilginin önemi kalmaz"). Tutan kurallar sezon sonunda görünür.

## Logolar

2026-12-26: bütün dönem logoları (424 adres, 282 ayrı resim) TBF'den bir kez indirildi, 112 px webp olarak `site/logo/t/` içinde; veri
doğrudan bunları gösterir, TBF engeli oyunu etkilemez. Eşleme `veri/logo_yerel.json` (TBF adresi → dosya), `veri/isle.py` uygular. Yeni gelen
logo listede yoksa TBF adresiyle kalır (isle.py "sitede kopyası olmayan" diye yazar) ve aşağıdaki yedek düzen çalışır. Asıl boyutlar ve
okunur adlı kopyalar kullanıcının bilgisayarında: `Documents/tbl-fantezi/logolar`.

Dönemin logosu TBF'den gelir. Açılmazsa `site/logo/<kulüp numarası>.webp` (2026-27'nin 32 takımı, pota-alti-app'teki kopyalardan; BSL
takım-sezonlarının ~%68'i, TBL'nin ~%44'i), o da yoksa baş harfler. TBF'den üç logo üst üste gelmezse o sayfada bir daha sorulmaz.

## Barem değerleri (2026-11-20, kullanıcıyla)

546 gerçek ilk beşte güç sabitken her kuralın etkisi ölçüldü (`veri/` dışında, betik oturum notlarında). Kullanıcının kararıyla:
Top paylaşımı zayıf eksik her asist −1 → −1,5; Top yetmiyor her birim −0,5 → −0,75 (Şut yaratan yok −0,5 kaldı);
efektif şut en çok ±2 → ±1,5; Pota koruyucu var ≥1,3 blok; Dış şut bol 3 kişi ≥1,35 üçlük; Yerli omurga +2; Pota boş ≥0,5 blok.
Asist baremi +1'den başlar, fazla her asist +0,5, en çok +2,5 (önce +3). Ribaund alan yok eşiği sabit 23 ribaund (önce gerçek ilk
beşlerin alt %10'u: BSL 17,1 / TBL 18,4; oyunda kurulan beşlerde hiç tutmuyordu).
"Şut yaratan yok" (top kullanımı alt sınırı) kaldırıldı (2026-11-20, kullanıcı): oyunda neredeyse hiç tutmuyordu, gerçek takımların
yarısını cezalandırıp ters çalışıyordu. Kaldırınca ilk beş gücü ~ galibiyet korelasyonu BSL 0,77 → 0,84, TBL 0,72 → 0,77.
Top yetmiyor basamaklı (2026-11-20, kullanıcı): iki lig için aynı, 71'den başlar (önce 67,5, sonra 70), her 1,5 birimlik basamak −1 (önce −0,75)
(67,5–69 −0,75, 69–70,5 −1,5, 70,5–72 −2,25 …). En çok −5. Oyunda kurulan beşlerin ~%58'inde çıkar, çıkınca ortalama −3,2.
Ayrı bir kolaylık kaydırması yok (2026-11-20, kullanıcı): kolaylık yalnız kuralların değerlerinden gelir.

Maç motoru seçeneği kaldırıldı (2026-11-20, kullanıcı): oyun yalnız Klasik oynanır; kayıtlı eski "motor" ayarı ve motorla
kurulmuş eski odalar da Klasik'e döner. `site/motor.js` kodda duruyor ama hiçbir yerden açılmıyor.
Değiştirme hakkı (2026-11-20, kullanıcı): tek oyuncuda da başka takım / başka sezon toplam 1 hak (önce ayrı ayrı 1'er); beşin
altında "Değiştirme hakkı N" çipi.

## Sayaç (2026-11-20, kullanıcı)

Firebase Realtime Database'de `sayac/` altında yalnız sayılar tutulur; kim olduğu, IP, cihaz kimliği yok. Kural her yola yalnız
eski değerin 1 fazlasının yazılmasına izin verir; silme yasak. Okuma yalnız sahibin Google hesabına açık. Yerel deneme
(localhost / 127.0.0.1) sayılmaz. Kurallar yayın akışıyla gitmez: değişince Firebase konsolunda Realtime Database → Kurallar'a
elle yapıştırılır (önce kurallar, sonra kod: yeni yollar eski kurala takılırsa o istekteki bütün sayılar reddedilir).

- **Açılış** (tarayıcı oturumunda bir kez): `toplam/acilis`, `gun/<gün>/acilis`; cihaz `gun/<gün>/c/<tel|pc>_<uygulama|tarayici>`.
- **Kişi, kimliksiz:** tarayıcı ilk kez açtıysa `toplam/yeni` + `gun/<gün>/yeni`; o gün ilk kez açtıysa `gun/<gün>/tekil`
  (localStorage'da yalnız ilk gün ve son gün tarihi).
- **Oyun** (her sezon oynatma; ayar değişince yeniden çizim, kayıttan dönüş ve odaya yeniden bağlanma sayılmaz; odada bir kez,
  odayı kuran telefondan): `toplam/oyna`, `gun/<gün>/oyna`, `kirilim/<lig_mod_tür>`, `gun/<gün>/k/<lig_mod_tür>`.
- **Sonuç** (insan tarafı başına; 2 kişide ikisi, odada her telefon kendi tarafı): `gun/<gün>/s/<lig_tür_galibiyet>`;
  30-0 (TBL 32-0) ise `toplam/otuz` + `gun/<gün>/otuz`, play-off'u kazandıysa `toplam/sampiyon` + `gun/<gün>/sampiyon`.
  Şampiyonluk lig lig `gun/<gün>/sp/<bsl|tbl>` (20 Kasım akşamından beri; sayfada BSL ve TBL oranları ayrı).

**Sayaç sayfası** (`site/sayac.html`, oyundan bağlantı yok, arama motorlarına kapalı): Google ile giriş; tarih aralığı
(7 / 30 / 90 gün / hepsi) bütün sayfayı süzer. Kutucuklar (yeni kişi, açılış, oyun, 30-0), gün gün çizgi grafik (kişi, açılış,
oyun), "Ne, nerede oynanıyor" (lig, mod, tür, cihaz; birleşim tablosu kapalı), "Sonuçlar" (30-0, şampiyonluk oranı, ortalama
galibiyet, BSL ve TBL galibiyet dağılımı) ve günlük tablo (kapalı). Canlı güncellenir; `?ornek` ile örnek veriyle açılır.
Okuma izni `firebase-kurallar.json` → `sayac/.read` satırındaki hesap kimliğiyle. Seri renkleri koyu zemin için doğrulanmış:
kişi #8f7ae8, açılış #2fa4ab, oyun #df7128.

**Önbellek:** sayfalar (`/`, `*.html`) `no-cache` gider; tarayıcı her açılışta güncel mi diye sorar (değişmediyse 304). Önceden
Firebase varsayılanı 1 saatti ve yayından sonra eski sayfa bir saate kadar görünebiliyordu.

## Dönem, başka takım, 2026-27 (2026-11-20, kullanıcı)

- **Dönem seçimi:** BSL'de 2000'ler / 2010'lar / 2020'ler, TBL'de 2010'lar / 2020'ler; birden çoğu birlikte seçilebilir, en az
  biri açık kalır (`donem:<lig>` tarayıcıda saklanır). Çark (ve başka takım / başka sezon) yalnız seçili dönemlerin
  takım-sezonlarından çeker; lig tablosundaki rakipler ve "tek takım-sezon" listesi bütün yıllardan. Odada dönemi odayı kuran
  seçer (`odalar/<kod>/ayar/donem`; eski odalarda yok → hepsi).
- **Başka takım** artık aynı sezondan başka bir kulüp getirir (önce bütün takım-sezonlardan rastgele çekiyordu); **başka
  sezon** aynı kulübün başka sezonu. AI'nın atlama kararı da buna göre.
- **2026-27 (devam eden sezon):** `veri/cek.py`'de `GUNCEL = "2026-2027"`; bu sezonun puan tablosu, takım listesi ve takım
  istatistikleri her çalıştırmada TBF'den yeniden çekilir. Haftalık güncelleme: `GUNCEL_YALNIZ=1 python veri/cek.py` sonra
  `CEVRIMDISI=1 python veri/isle.py`. Takım-sezonlar `devam: 1` ile işaretli; çarkta "devam ediyor", derece "şu ana kadar".
  Devam eden sezon galibiyet eğrisine, denge eşiklerine, sezon ölçeği hedefine, lig ortalamalarına, geri teste ve lig +
  play-off tablosuna girmez (değerler biten sezonlardan; zorluk değişmez). Az maç oynayanlar güvenle kısılır (en az 6 maç).
- **Kullanım çipi:** beşin altında "Kullanım N" (beşteki oyuncuların top kullanımı toplamı; Gizli modda yok). Eşik yazılmaz;
  sonuçta "Top yetmiyor" yalnız değeriyle görünür, sebebi (kullanım, 71, basamak) hiçbir yerde yazılmaz.

