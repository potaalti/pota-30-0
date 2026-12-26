"""cek.py'nin önbelleğe aldığı TBF yanıtlarından oyun verisini üretir: site/veri/bsl.js ve site/veri/tbl.js.
Kullanım: python veri/isle.py [ham_klasor]

Her takım-sezon: ad, logo, gerçek normal sezon derecesi, oyuncular (sezon ortalamaları, uyruk, boy, mevki, güç).
Güç (g): VP ortalaması, az maç oynayanlarda yedek seviyesine çekilir ve sezonun VP ölçeğine göre normalleştirilir.
Takım gücünden galibiyet oranına giden eğri, gerçek takımların ilk beşlerinden (en çok süre alan 5) uydurulur."""
import json, math, os, re, sys, unicodedata, urllib.parse
from difflib import SequenceMatcher
from pathlib import Path

import cek  # noqa: E402  (önbellek okuma; ağ isteği yalnız önbellekte olmayanlar için)

KOK = Path(__file__).resolve().parent
SITE = KOK.parent / "site" / "veri"
YEDEK = 5.0          # az maç oynayanların çekildiği güç
GUVEN_MAC = 6        # bu kadar maçta güvenin yarısı (2026-12-18 kullanıcı: az maç oynayan bir tık daha az cezalansın, 8 → 6; geri test aynı)
TAM_SAYILAN_PAY = 0.5  # takımının maçlarının bu payını oynayan, güçte tam sezon oynamış sayılır (2026-12-25 kullanıcı: "yarısından az oynarsa
                       # ceza verelim"); altında oynadığı maç / bu pay, yani ceza yarıda sıfırdan başlayıp yavaşça büyür, basamak yok
EN_AZ_MAC = 6         # kadroda görünmek için en az maç
# TBF bu sezonlarda yalnız sayı tutmuş (dakika, ribaund, asist yok): oyuna alınmaz
EKSIK_SEZON = {("bsl", "2004-2005"), ("bsl", "2006-2007")}
BETA = float(os.environ.get("BETA", "1.0"))  # takım payının (TAKIM_PAYI) çarpanı
# Ağırlıklar geri testle seçildi (2026-11-17, veri/test_sonucu.json): BETA 0,6 → 1,0 takım değiştirenlerde tahmini
# BSL 0,56 → 0,60, TBL 0,46 → 0,49 yaptı. GAMMA (verimlilik) tahmini iyileştirmedi, 0'da bırakıldı.
GAMMA = float(os.environ.get("GAMMA", "0"))  # verimlilik katkısı: (TS% − sezon ortalaması) × 2 × şut hacmi
# Top kullanımı (2026-12-15, kullanıcı: "dengeli 5 kurmak yeteri kadar ödüllendirilmiyor"; 2026-12-18 ince ölçüm, kullanıcı konuyu
# Claude'a bıraktı). Güç VP'den gelir; VP topu çok kullananın ürettiğini sayar, ama beşte top paylaşılır. Ölçüm (biten sezonlar,
# gerçek ilk beşler; takımın kendi sırasından gelen güç payı ÇIKARILARAK sızıntısız, yedeklerin gücü ve kullanımı SABİT tutularak,
# çünkü ilk beşi topu çok kullanan takımın yedeği zayıf oluyor ve bu ayrılmazsa etki iki katı görünüyor):
#   ilk beşin toplam kullanımındaki her birim güç biriminde BSL 0,38-0,43, TBL 0,59-0,60 götürüyor; doğrusal (eşik üstü
#   diklik ya da en çok kullananın payı ek bir şey açıklamıyor). Oyuncu düzeyinde bir birim kullanımın getirdiği güç BSL 0,37,
#   TBL 0,47: yani beşte, topu fazla kullanmaktan gelen gücün neredeyse tamamı boşa gidiyor.
#   Takım değiştiren oyuncularla dürüst ölçüm (ölçüm gürültüsü düzeltilmiş) TBL −0,78/1,15 ≈ 0,68, aynı yönde.
# Oyuncu başına: güç −= KUL_GUC × (kullanım − referans) × güven; referans ilk beşlerin oyuncu başı ortalaması (KUL_REF 11,85),
# az oynayanda dakikayla küçülür (KUL_DK × dk): yedekler az top kullandığı için artı almasın (yedek sabitken ölçümde bu
# referans düz referans kadar iyi: BSL R² 0,673 / 0,674, TBL 0,672 / 0,689). Ortam değişkeni KUL_GUC tek sayı (iki lig) verilirse onu kullanır.
# Ceza güvenle (maç sayısı) çarpılır; ilk beş oyuncularının güveni ortalama ~0,78-0,79 olduğu için katsayı hedef / 0,79:
# düzenli oynayan oyuncuda etkisi BSL ~0,39, TBL ~0,59 (2026-12-18, ölçülen değerlere kalibre).
# Aynı gün GUVEN_MAC 8 → 6: ilk beşin ortalama güveni ~%6 arttı (0,77 → 0,815), etkin ceza değişmesin diye katsayılar / 1,06.
KUL_GUC_LIG = {"bsl": 0.47, "tbl": 0.71}
if os.environ.get("KUL_GUC"):
    KUL_GUC_LIG = {k: float(os.environ["KUL_GUC"]) for k in KUL_GUC_LIG}
KUL_REF, KUL_DK = 11.85, 0.44
# Kullanım cezasının tavanı (2026-12-25, kullanıcı: "Salyers ile Jones arasında 2 misli güç farkı olamaz"): güvenle çarpılmadan önce en çok
# bu kadar güç düşülür. Salyers (Renault 2003-04, VP 19,3) 5,4 ceza yiyip ortalama ilk beş oyuncusunun altında kalıyordu. Uçtaki sertliğin
# gerçeğe uyuma katkısı yok denecek kadar az: önceki sezon gücü → galibiyet BSL r 0,708 → 0,707, TBL 0,514 → 0,513.
KUL_TAVAN = {"bsl": 3.0, "tbl": 6.0}
# Takım payı (2026-12-25; kullanıcı güç hesabının tamamını Claude'a bıraktı, "benim verdiğim sıralama sistemine bağlı kalmak zorunda
# değilsin"). Lig sırası tablosu (SIRA_PAYI, 2026-11-26) yerine takımın seviyesi: maç başı sayı farkı (averaj) ile galibiyet oranı yarı yarıya.
#   seviye = 0,5 × averaj + 0,5 × GALIBIYET_AVERAJ × (galibiyet oranı − 0,5);  pay = max(-8, seviye) × puan × yıldız kısması + sabit
# * Neden galibiyet de var: yalnız averajla, az farkla çok kazanan kadrolar fazla düşüyordu (Fener 2024-25, 27-3 ama averaj +8,6: ilk beşi
#   388 takım içinde 123.). GALIBIYET_AVERAJ: galibiyet oranını averajla aynı yayılıma getirir (ölçülen BSL 36,3, TBL 35,1).
# * Neden averaj: sıra tablosunda komşu sıralar arasında uçurum vardı (BSL 2. → 3. 40 dakikada 3,6 güç) ve en güçlü 100 oyuncunun 72'si ilk iki sıradandı.
# * Tahmin sınavı (önceki sezonun kadrosu → bu sezonun averajı; takımın eski seviyesi sabit, sezon dışarıda bırakarak): BSL 0,604 → 0,630
#   (fark %90 aralığı [+0,012, +0,040]; yalnız averajla 0,624), TBL 0,347 → 0,351 ([-0,010, +0,017], yani aynı). Aralıklar çok sayıda aday denendiği için iyimser.
# * Alt sınır -8: sınırsızken ezilen takımların oyuncusu eksi güce iniyordu (İTÜ 2005-06, averaj ~-27); -8'in altı tahmine bir şey katmıyor.
# * Üst sınır yok: büyük averajı kısmak (tanh) şampiyon seviyesini sıkıştırıyordu, maçların %93'ünü kazanan takıma eğri %80 veriyordu.
# * Yıldız kısması yalnız artı averajda: VP'den gelen gücü ilk beş ortalamasının (ort) üstünde olana iyi takımın payı daha az, altında
#   olana daha çok işler (1 - yildiz × sapma/ss, 0,4-1,6 arası). İyi takımın sıradan oyuncusu geniş rotasyonda VP'sinden değerli;
#   yıldızın üretimi zaten VP'sinde. Eksi averajda ölçülen bir faydası yok.
# * Dakika çarpanı yok (önce en az 28 dk sayılıyordu): payı oyuncunun süresiyle çarpmak BSL'de tahmini bozuyor, TBL'de fark etmiyor.
# * sabit: ilk beş oyuncusunun ortalama gücü eskisiyle aynı kalsın; kural puanlarının güce göre ağırlığı değişmesin.
# * puan bir tık büyüyünce (+0,05) tahmin çok az iyileşiyor, ama oyun zorlaşıyor ve çarktan gelen takım kararı eziyor; bilerek küçük.
TAKIM_PAYI = {"bsl": {"puan": 0.35, "yildiz": 0.3, "sabit": 1.24, "ort": 11.0, "ss": 3.1},
              "tbl": {"puan": 0.30, "yildiz": 0.3, "sabit": 1.02, "ort": 11.2, "ss": 4.2}}
AVERAJ_ALT = -8.0
GALIBIYET_KARISIM, GALIBIYET_AVERAJ = 0.5, 36.0


def takim_seviyesi(tk):
    """Averaj ile galibiyet oranının karışımı, averaj biriminde (maç başı sayı farkı). Derecesi olmayan takımda yalnız averaj."""
    try:
        g, m = map(int, (tk.get("gercek") or "").split("-"))
    except ValueError:
        return tk["net"]
    if g + m == 0:
        return tk["net"]
    return (1 - GALIBIYET_KARISIM) * tk["net"] + GALIBIYET_KARISIM * GALIBIYET_AVERAJ * (g / (g + m) - 0.5)


def takim_payi(lig, seviye, ozu):
    """Takımın seviyesinden (takim_seviyesi) oyuncunun gücüne eklenen pay (güvenle çarpılmadan önce). ozu: oyuncunun VP'den gelen gücü."""
    e = TAKIM_PAYI[lig]
    kisma = min(1.6, max(0.4, 1 - e["yildiz"] * (ozu - e["ort"]) / e["ss"])) if seviye > 0 else 1.0
    return e["puan"] * max(AVERAJ_ALT, seviye) * kisma + e["sabit"]


# Top kullanımı çakışması: güç sabitken ilk beşin toplam kullanımı (şut + 0,44 serbest atış + top kaybı) arttıkça galibiyet
# düşüyor (birim başına ~0,5 güç; BSL ve TBL'de aynı yönde). Gerçek ilk beşlerin üst %10'unu aşan her birim cezalı
# (2026-11-18: üst çeyrekten yükseltildi). Ceza en çok KULLANIM_SINIR: veride ~79'un üstünde neredeyse takım yok
# (eşik + ~11 birim ≈ −5,5), ötesi kanıtsız; beş skorer yan yana tek başına takımı çökertmesin.
KULLANIM_KATSAYI = 0.5   # alt taraf ("Şut yaratan yok") birim başına
KULLANIM_UST_KATSAYI = 1.0  # "Top yetmiyor": basamak başına ceza (2026-11-20 kullanıcı: 0,75 → 1)
# 2026-11-20 kullanıcı: "Top yetmiyor" iki lig için aynı 67,5'ten başlar, basamaklı: her 1,5 birimlik basamak −0,75
# (67,5–69 −0,75, 69–70,5 −1,5, 70,5–72 −2,25 …). Önce lige göre (BSL 67,5 / TBL 67,8) birim başına −0,5, sonra −0,75.
KULLANIM_UST_SABIT = 71.0  # 2026-11-20 kullanıcı: 67,5 → 70 → 71 (basamaklar 71–72,5 −1, 72,5–74 −2 …)
KULLANIM_BASAMAK = 1.5


def kullanim_cezasi(kul):
    if kul <= KULLANIM_UST_SABIT:
        return 0.0
    return math.ceil((kul - KULLANIM_UST_SABIT) / KULLANIM_BASAMAK - 1e-9) * KULLANIM_UST_KATSAYI
KULLANIM_SINIR = 5.0  # Top yetmiyor en çok −5 (2026-11-20 kullanıcı; önce tavan yoktu)
# Cezasız bant (2026-11-19, kullanıcı: BSL 58–67): eşiğin (gerçek ilk beşlerin üst çeyreği, BSL 63,7) 0,9105 ile 1,0518
# katı arası; üstünü aşan her birim "Top yetmiyor", altında kalan her birim "Şut yaratan yok" −0,5 güç.
# BSL 58,5–67,5, TBL 58,8–67,8 (kullanıcı; önce ±%7: 59,2–68,2, sonra 58–67).
KULLANIM_ALT_ORAN, KULLANIM_UST_ORAN = 58.5 / 63.7, 67.5 / 63.7
# Oyun eğrisi: gerçek takımlardan uydurulan eğri bu kat dikleştirilir (2026-11-18, kullanıcıyla: gerçekçi eğri iyi
# kurulan beşi ~%70'te tutuyordu). Zayıf beşler neredeyse aynı kalır, güçlüler daha çok kazanır. 1 = gerçekçi.
OYUN_DIKLIK = 1.0  # klasik sistemde eğri dikleştirilmez; kolaylık KLASIK_KOLAY ile
# Klasik sistem ~%6-7 kolay (2026-11-18, kullanıcı; önce %10 denendi, fazla geldi): eğrinin ortası bu kadar güç aşağı
# kayar; akıllı kurulan beşin (her tur en yüksek güç × mevki uyumu) ortalama galibiyeti ~%6-7 artar.
# Kullanım bandı (±%7) tek başına güçle kurulan beşi BSL'de 20,1 → 21,0, TBL'de 20,6 → 21,1 yapıyor; kalan kayma toplamı
# ~%6-7'de tutar: BSL → ~21,45 / 30 (+%6,7), TBL → ~21,9 / 32 (+%6,5).
# 2026-11-20: averaj eğrisinden (AVERAJ_EGRI) sonra oyun düne göre ~%17 kolaylaştı; kullanıcı ~%12 istedi: güçle kurulan
# beş BSL 20,1 → ~22,5 / 30, TBL 20,6 → ~23,1 / 32 (Lig modu da ~22,7 / ~23,1).
# 2026-11-20 (sonra): eksenler kalkıp baremler değişince BSL %3, TBL %7'ye indi; kullanıcı BSL %7,5, TBL %10 istedi:
# güçle kurulan beş BSL 20,1 → ~21,6 / 30, TBL 20,6 → ~22,7 / 32 (Lig modu da aynı seviyede).
# 2026-11-20 (son): kolaylık önce kuralların değerlerinden gelir (lig sırasına göre güçler, artı/eksiler); kalan küçük
# fark bu kaydırmayla tamamlanır (kullanıcı: BSL ~%7,5, TBL ~%10). Oyunda hiçbir yerde yazmaz.
KLASIK_KOLAY = {"bsl": 0.85, "tbl": 0.75}
# Tek lig (2026-11-19): sezon gerçek takımlara karşı ikili oynanınca rakiplerin güç dağılımı yüzünden güçle kurulan beş
# BSL 21,5 → 20,7, TBL 22,0 → 21,5 oluyordu; kurulan beşe bu kadar güç eklenince kolaylık yine ~%6-7.
KLASIK_LIG_EK = {"bsl": 2.8, "tbl": 1.8}
# Maç motoru (site/motor.js): motorun beklenen farkları gerçek takımlarınkinden dar; galibiyet oranlarına sıralama
# eşleştirmesiyle bakıldığında lig başına bu kat açılınca gerçeğe oturuyor (2026-11-18 ölçümü).
MOTOR_GERCEK = {"bsl": 1.03, "tbl": 0.94}  # rol sinerjisiyle birlikte yeniden ölçüldü (2026-11-18)
# Oyun ayarı (yalnız kurulan beşler): farklar ×1,15, beşin oyuncuları en az 34 dk oynar (en çok %35 fazla), rol sinerjisi
# ×2. Taslak ölçümü (BSL, ortalama galibiyet / 30): VP'ye göre 20,7, skora göre 17,4, rolleri tamamlayarak 21,8; en iyi
# %10'un 30-0 şansı VP'de ~%6, rolleri tamamlayanda ~%10. Sinerji beşlerin %80'inde −3…+14 sayı/maç arası
# (×3'te AI'nın rolleri tam beşi +19 buluyordu: yeteneği bastırıyordu).
MOTOR_OYUN = {"bsl": 1.15, "tbl": 1.15}
MOTOR_OYUN_DAKIKA = 34
MOTOR_OYUN_SINERJI = 2
# Maç motoru (site/motor.js) için oyuncunun maç başı ham kutu istatistikleri. Dönem farkı sezonun lig ortalamasına
# bölünüp bütün sezonların ortalamasıyla çarpılarak giderilir; isabet yüzdeleri az denemede lig ortalamasına çekilir.
MOTOR_ALAN = [("a2", "puan21Ortalama"), ("m2", "puan20Ortalama"), ("a3", "puan31Ortalama"), ("m3", "puan30Ortalama"),
              ("fa", "sA1Ortalama"), ("fm", "sA0Ortalama"), ("or", "hrOrtalama"), ("dr", "drOrtalama"), ("as", "asistOrtalama"),
              ("st", "topCalmaOrtalama"), ("bl", "blokOrtalama"), ("tk", "topKaybiOrtalama"), ("pf", "faulOrtalama")]
MOTOR_SIRA = ["dk"] + [k for k, _ in MOTOR_ALAN]
ISABET_GUVEN = {"m2": ("a2", 60), "m3": ("a3", 60), "fm": ("fa", 40)}  # bu kadar denemede yarı yarıya lig ortalamasına çekilir


def motor_vektor(o, Ls, La):
    m = o.pop("_m")
    if m["or"] + m["dr"] <= 0 and o["rb"] > 0:  # hücum/savunma ayrımı yoksa lig oranıyla böl
        pay = Ls["or"] / max(1e-9, Ls["or"] + Ls["dr"])
        m["or"], m["dr"] = o["rb"] * pay, o["rb"] * (1 - pay)
    cikis = {}
    for k, _ in MOTOR_ALAN:
        if k not in ISABET_GUVEN:
            cikis[k] = m[k] * (La[k] / Ls[k] if Ls[k] > 0 else 1.0)
    if Ls["or"] <= 1e-6:  # BSL 2008-09: TBF hücum ribaundunu tutmamış, savunma alanında toplam var → toplamı lig oranıyla böl
        toplam_rb = (m["or"] + m["dr"]) * (La["or"] + La["dr"]) / max(1e-9, Ls["or"] + Ls["dr"])
        pay = La["or"] / (La["or"] + La["dr"])
        cikis["or"], cikis["dr"] = toplam_rb * pay, toplam_rb * (1 - pay)
    for mm, (a, K) in ISABET_GUVEN.items():
        ps, pa = Ls[mm] / max(1e-9, Ls[a]), La[mm] / max(1e-9, La[a])
        yuzde = (m[mm] * o["mac"] + K * ps) / (m[a] * o["mac"] + K)
        cikis[mm] = cikis[a] * max(0.0, min(1.0, yuzde - ps + pa))
    return [round(o["dk"], 1)] + [round(cikis[k], 2) for k, _ in MOTOR_ALAN]


# Roller (Basketball GM'nin beceri etiketlerinden esinle): oyuncunun 40 dakikaya vurulmuş, dönem farkı giderilmiş, az
# maçta lig ortalamasına çekilmiş istatistiğinden altı rol puanı (0-1). Düzenli oyuncuların (15+ dk) üst çeyreği 0,5,
# üst %10'u ~0,9 alır. Motor beşteki rol sayılarından sinerji hesaplar (site/motor.js).
ROLLER = ["sut", "ok", "ic", "pota", "cevre", "rib"]


def rol_ham(r40):
    p3, p3L = r40["m3"] / max(0.1, r40["a3"]), r40["_p3L"]
    return {"sut": r40["m3"] * max(0.7, min(1.3, p3 / p3L)), "ok": r40["as"] - 0.3 * r40["tk"], "ic": r40["m2"] + 0.4 * r40["fm"],
            "pota": r40["bl"] + 0.1 * r40["dr"], "cevre": r40["st"], "rib": r40["or"] + r40["dr"]}


def rol_hesapla(takimlar, La):
    p3L = La["m3"] / La["a3"]

    def r40(o):
        m = dict(zip(MOTOR_SIRA, o["m"])); dk = max(1.0, m["dk"]); w = o["mac"] / (o["mac"] + GUVEN_MAC)
        x = {k: w * m[k] / dk * 40 + (1 - w) * La[k] * 40 for k in MOTOR_SIRA if k != "dk"}
        x["_p3L"] = p3L
        return x
    ham = [(o, rol_ham(r40(o))) for t in takimlar for o in t["oyuncular"]]
    duzenli = [h for o, h in ham if o["dk"] >= 15]
    esik = {}
    for k in ROLLER:
        v = sorted(h[k] for h in duzenli)
        esik[k] = (v[int(0.75 * len(v))], max(1e-6, v[int(0.9 * len(v))] - v[int(0.75 * len(v))]))

    def puan(h):
        return [round(1 / (1 + math.exp(-2.2 * (h[k] - esik[k][0]) / esik[k][1])), 2) for k in ROLLER]
    for o, h in ham:
        o["r"] = puan(h)
    ort = {k: La[k] * 40 for k in MOTOR_SIRA if k != "dk"}
    ort["_p3L"] = p3L
    return puan(rol_ham(ort))


def sayi(x):
    try:
        return float(str(x).replace(",", "."))
    except (TypeError, ValueError):
        return 0.0


def dakika(s):
    p = [int(x) for x in str(s or "0:0").split(":") if x.isdigit()]
    if len(p) == 3:
        return p[0] * 60 + p[1] + p[2] / 60
    if len(p) == 2:
        return p[0] + p[1] / 60
    return 0.0


def atis_sayisi(p):
    """Atışlardan çıkan sayı (toplam kaydından): 2 × ikilik + 3 × üçlük + serbest atış isabeti."""
    return 2 * sayi(p.get("puan20Toplam")) + 3 * sayi(p.get("puan30Toplam")) + sayi(p.get("sA0Toplam"))


def ayrinti_payi(st):
    """Takımın maçlarından ayrıntısı (dakika, atış, ribaund…) tutulmuş olanların payı; sorun yoksa 1.
    TBF bazı eski sezonlarda (BSL 2000-01: 14 takımın 10'u, 2001-02: 6, 2003-04: 4; 2026-12-04'te bulundu) play-off
    maçlarında yalnız sayı tutmuş: o maçlarda dakika ve öbür istatistikler yok, VP sayıya eşit; ortalamalar ise bütün maçlara
    bölündüğü için sayı dışındaki her şey %10-25 düşük, şut yüzdesi şişik çıkıyordu. Ayrıntılı maç sayısı = takımın
    toplam dakikası / 200 (5 × 40); atıştan çıkan sayının toplam sayıya oranı da aynı payı veriyor (takım takım denetlendi)."""
    P = st.get("playersTotal") or []
    mac = max((int(p.get("macSayisi") or 0) for p in P), default=0)
    say = sum(sayi(p.get("sayiToplam")) for p in P)
    if not mac or not say:
        return 1.0
    ayrintili = sum(dakika(p.get("sureToplam")) for p in P) / 200
    if ayrintili > mac - 1 or sum(atis_sayisi(p) for p in P) / say > 0.98:
        return 1.0
    return max(0.3, ayrintili / mac)


# Play-off / play-in maçları oyuncu istatistiklerinden çıkarılır (2026-12-18, kullanıcı: "takım sırasına göre ekstra güç veriyoruz,
# istatistikler play-off hariç olsun"). Toplamlar veri/playoff.py ile çekilir (veri/playoff.json); TBF'nin sezon toplamından düşülüp
# normal sezon maçlarına bölünür. Eski sezonlarda (BSL 2000-04) play-off'ta yalnız sayı tutulduğu için bu, ayrıntısız maç sorununu
# da ortadan kaldırır (ayrinti_payi değiştirilmiş toplamlardan hesaplanır).
PLAYOFF_YOL = KOK / "playoff.json"
PLAYOFF = json.loads(PLAYOFF_YOL.read_text(encoding="utf-8")) if PLAYOFF_YOL.exists() else {}
PO_ALAN = [("sureToplam", "sureOrtalama", "sn"), ("sayiToplam", "sayiOrtalama", "sayi"), ("puan20Toplam", "puan20Ortalama", "i2"),
           ("puan21Toplam", "puan21Ortalama", "d2"), ("puan30Toplam", "puan30Ortalama", "i3"), ("puan31Toplam", "puan31Ortalama", "d3"),
           ("sA0Toplam", "sA0Ortalama", "is"), ("sA1Toplam", "sA1Ortalama", "ds"), ("drToplam", "drOrtalama", "dr"),
           ("hrToplam", "hrOrtalama", "hr"), ("trToplam", "trOrtalama", "tr"), ("asistToplam", "asistOrtalama", "as"),
           ("blokToplam", "blokOrtalama", "bl"), ("topCalmaToplam", "topCalmaOrtalama", "st"), ("topKaybiToplam", "topKaybiOrtalama", "tk"),
           ("faulToplam", "faulOrtalama", "fl"), ("vpToplam", "vpOrtalama", "vp")]
po_sayac = {"oyuncu": 0, "eksi": 0}


def sure_metni(sn):
    sn = max(0, int(round(sn)))
    return f"{sn // 3600:02d}:{sn % 3600 // 60:02d}:{sn % 60:02d}"


def playoff_cikar(st, lig, s, tid):
    """TBF takım istatistiğinden (playersTotal + playersAverage) o takımın sezon sonu maçlarını düşer."""
    po = ((PLAYOFF.get(f"{lig} {s}") or {}).get("takimlar") or {}).get(str(tid))
    if not po or not st:
        return st
    st = json.loads(json.dumps(st))
    ort = {p.get("code"): p for p in st.get("playersAverage") or []}
    for T in st.get("playersTotal") or []:
        x = po.get(str(T.get("code")))
        A = ort.get(T.get("code"))
        if not x or A is None:
            continue
        n = int(T.get("macSayisi") or 0) - x["n"]
        po_sayac["oyuncu"] += 1
        # TBF maç kayıtlarında VP (efficiency) 2011-12 öncesi boş; sezon toplamındaki VP bu formülle birebir aynı, onunla hesaplanır
        x = {**x, "vp": x["sayi"] + x["tr"] + x["as"] + x["st"] + x["bl"] - (x["d2"] + x["d3"] - x["i2"] - x["i3"]) - (x["ds"] - x["is"]) - x["tk"]}
        for tf, af, k in PO_ALAN:
            if tf == "sureToplam":
                v = dakika(T.get(tf)) * 60 - x[k]
            else:
                v = sayi(T.get(tf)) - x[k]
            if v < -0.5:
                po_sayac["eksi"] += 1
            v = max(0.0, v)
            T[tf] = sure_metni(v) if tf == "sureToplam" else str(v)
            A[af] = sure_metni(v / n) if tf == "sureToplam" and n > 0 else str(v / n if n > 0 else 0)
        for tf, af, ks in (("agBasarili", "agBasarili", ("i2", "i3")), ("agDeneme", "agDeneme", ("d2", "d3"))):
            v = max(0.0, sayi(T.get(tf)) - sum(x[k] for k in ks))
            T[tf] = str(v); A[af] = str(v / n if n > 0 else 0)
        T["macSayisi"] = A["macSayisi"] = max(0, n)
    return st


def guven_mac(o, tk):
    """Güçteki güven için maç sayısı: maçların yarısını (TAM_SAYILAN_PAY) oynayan tam sezon sayılır, en çok takımın normal sezon maçı kadar. Sezon ortalamaları play-off'u da içeriyor (TBF
    takım istatistiği; geri testte yalnız normal sezondan iyi), ama play-off'a kalan oyuncu fazladan maçla daha az büzülüyor ve
    takım payını daha büyük çarpanla alıyordu: ilk beşte ortalama TBL +0,17, BSL +0,28 güç, en çok +1,8 (2026-12-18, kullanıcı:
    düzeltelim). Normal sezon maç sayısı puan tablosundan (gercek "g-m")."""
    try:
        n = sum(int(x) for x in (tk.get("gercek") or "").split("-"))
    except ValueError:
        n = 0
    return min(o["mac"] / TAM_SAYILAN_PAY, n) if n else o["mac"]


def oyuncu_ayrinti(pt, ayr):
    """Oyuncunun ayrıntılı maç payı ve ayrıntısız maçlardaki sayısı. Pay, atışlardan çıkan sayının toplam sayısına oranı;
    az sayı atanda takımın payına doğru 50 sayılık çekimle (hücum ribaundu doldurmadaki gibi)."""
    if not pt:
        return ayr, 0.0
    say, atis = sayi(pt.get("sayiToplam")), atis_sayisi(pt)
    return min(1.0, max(0.3, (atis + 50 * ayr) / (say + 50))), max(0.0, say - atis)


def buyuk(s, turkce=True):
    """Büyük harf; Türkçe adlarda i→İ, yabancı adlarda i→I."""
    s = s or ""
    return (s.replace("i", "İ").replace("ı", "I") if turkce else s).upper().strip()


# ---- Wikidata eşleştirme (veri/wikidata.py çıktısı) ----
# Beş mevki: 1 oyun kurucu, 2 şutör gard, 3 kısa forvet, 4 uzun forvet, 5 pivot
WD_MEVKI = {"point guard": [1], "shooting guard": [2], "combo guard": [1, 2], "guard": [1, 2], "swingman": [2, 3],
            "small forward": [3], "power forward": [4], "forward": [3, 4], "center": [5], "centre": [5]}


def sade(ad):
    """Karşılaştırma için: Türkçe harfler ASCII'ye, aksanlar atılır, yalnız harf ve boşluk, büyük harf."""
    ad = (ad or "").replace("ı", "i").replace("İ", "I")
    ad = unicodedata.normalize("NFKD", ad).encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Z ]", " ", ad.upper()).split()


def wikidata_dizini():
    yol = KOK / "wikidata" / "oyuncular.json"
    dizin = {}
    if yol.exists():
        for w in json.loads(yol.read_text(encoding="utf-8")):
            if w.get("dob"):
                dizin.setdefault(w["dob"], []).append(w)
    return dizin


def wikidata_bul(dizin, ad, dogum):
    """Aynı doğum tarihli adaylar içinde adı en çok benzeyeni döndürür (yoksa None)."""
    if not dogum or dogum.startswith("0001") or dogum[:10] not in dizin:
        return None
    t = sade(ad)
    en_iyi, puan = None, 0.0
    for w in dizin[dogum[:10]]:
        for wad in (w.get("ad"), w.get("trad")):
            wt = sade(wad)
            if not wt or not t:
                continue
            ortak = sum(1 for x in t if len(x) >= 3 and x in wt)
            benzer = SequenceMatcher(None, " ".join(t), " ".join(wt)).ratio()
            p = ortak + benzer
            if (ortak >= 1 or benzer >= 0.7) and p > puan:
                en_iyi, puan = w, p
    return en_iyi


def mevki_sayisi(boy, rib, ast, bl, u3, dk):
    """Tahmini mevki numarası (1-5, kesirli). Katsayılar, Wikidata'da mevkisi yazılı 4.358 oyuncu-sezona en küçük kareler
    ile uyduruldu (2026-11-17). Boylu model: isabet %85, ortalama 1,46 mevki; yalnız istatistik: %83, 1,93 mevki."""
    log_oran = math.log2(ast / (rib + 0.5) + 0.01)
    if boy:
        x = -18.2653 + 0.1048 * boy - 0.2342 * log_oran + 0.3277 * bl - 0.0821 * u3
    else:
        x = 1.2464 - 0.4618 * log_oran + 0.4371 * bl - 0.1641 * u3 + 0.2125 * rib / max(dk, 5) * 30
    return max(1.0, min(5.0, x))


def mevki(boy, rib, ast, bl, u3, dk, wd_mevkiler=None):
    """Oynayabildiği mevkiler (1-5 listesi) ve kaynağı (w: Wikidata, b: boy + istatistik, o: yalnız istatistik).
    Wikidata'da yazılı mevkiler aynen; tahminde sınırdakilere komşu mevki de eklenir (yalnız istatistikle her zaman)."""
    if wd_mevkiler:
        m = sorted({x for ad in wd_mevkiler for x in WD_MEVKI.get(ad, [])})
        if m:
            return m, "w"
    x = mevki_sayisi(boy, rib, ast, bl, u3, dk)
    k = max(1, min(5, int(round(x))))
    komsu = k + (1 if x > k else -1)
    m = {k}
    if (not boy or abs(x - k) > 0.25) and 1 <= komsu <= 5:   # boysuzda her zaman komşu mevki de
        m.add(komsu)
    return sorted(m), ("b" if boy else "o")


# Beşin karakteri (oyun tasarımı tercihi; veriyle sınandığında galibiyeti güce ek olarak açıklamadı):
# - Hücum ve savunma eksenleri: beş, gerçek ilk beşlerin ortancasından ne kadar iyi/kötüyse (çeyrekler arası açıklık
#   birimiyle) EKSEN_KATSAYI kadar artı/eksi alır, en çok ±EKSEN_SINIR. Bir eksende çok iyi olan, diğerindeki eksiyi kapatabilir.
# - Rol eksikliği: asist ya da ribaund gerçek ilk beşlerin en alt %10'unun altındaysa eksik birim başına ceza.
# 2026-11-20 (kullanıcı: her barem bir kez hesaplansın): eksenler kaldırıldı. Bileşenleri (top çalma, ribaund, asist,
# top kaybı) zaten kendi baremlerinde, sayı da VP'de sayılıyordu; üçlük ve blok 2026-11-19'dan beri yalnız uyum
# kurallarında. Önceki tanım: Hücum = sy + 1,5×as − tk, Savunma = 2×st + 0,5×rb.
EKSENLER = {}
EKSEN_KATSAYI, EKSEN_SINIR = 3.0, 4.0
# Rol eksikliği: beşin TOPLAMI gerçek ilk beşlerin alt %10'unun altındaysa eksik birim başına ceza. Asist toplamdan bakılır:
# topu birden çok oyuncu paylaşabilir (2026-11-18, kullanıcı önerisi; eski "kimse ≥3 asist yapmıyor −3" kuralının yerine).
DENGE = {"rb": 0.6, "as": 1.5}  # 2026-11-20 kullanıcı: Top paylaşımı zayıf 1,0 → 1,5
# Sabit rol eşikleri (alt %10 yerine): 2026-11-20 kullanıcı: "Ribaund alan yok" 23'ten başlasın (önce BSL 17,1 / TBL 18,4;
# oyunda kurulan beşler hiç o kadar düşmüyordu), az da olsa cezalandırsın.
ROL_ESIK_SABIT = {"rb": 23.0}

# Uyum kuralları (oyun tasarımı; 2026-11-17'de gerçek ilk beşlerle sınandı: güç sabitken hiçbiri galibiyeti artırmadı,
# bazıları ters yönde çıktı; NBA'deki benzer oyunlar gibi oyun hissi için). Her kural: oyuncu koşulları (hepsi sağlanmalı),
# bunu sağlayan oyuncu sayısı en_az / en_cok sınırına uyarsa puan. Toplam sınırı yok (2026-11-20 kullanıcı: "sınırı kaldır";
# ±5 tavanı Hücum/Savunma satırındaki uyum kurallarını da sayıp Takım uyumu satırında kırmızı çip gösteriyordu).
# 2026-11-19 (kullanıcı): uyum kuralları başka kuralın baktığı istatistiğe bakmaz. Asist (asist baremi), top çalma, top
# kaybı, ribaund, top kullanımı, şut verimi ve VP (oyuncu gücü) kendi kurallarında; uyum yalnız blok, üçlük ve mevkiye bakar.
# Çıkanlar: "Oyun kurucu var" (asist), "Yıldız ikilisi" (VP). "Boyalı alan kalabalık" ribaund yerine mevkiye bakar.
UYUM = [
    {"ad": "Pota koruyucu var", "aciklama": "biri ≥1,3 blok", "kosul": [["bl", ">=", 1.3]], "en_az": 1, "puan": 2},  # 2026-11-20 kullanıcı: 1,2 → 1,3
    {"ad": "Pota boş", "aciklama": "kimse ≥0,5 blok yapmıyor", "kosul": [["bl", ">=", 0.5]], "en_cok": 0, "puan": -2},  # 2026-11-20 kullanıcı: 0,6 → 0,5
    # 2026-11-20 kullanıcı: eşik 1,2 → 1,35 üçlük; kademeli: 3 şutör +2, 4 şutör +3, 5 şutör +4
    {"ad": "Dış şut bol", "aciklama": "≥1,35 üçlük atan 3 kişi +2, 4 kişi +3, 5 kişi +4", "kosul": [["u3", ">=", 1.35]], "en_az": 3, "puan": 2,
     "kademe": [[3, 2], [4, 3], [5, 4]]},
    {"ad": "Şutör yok", "aciklama": "kimse ≥1,2 üçlük atmıyor", "kosul": [["u3", ">=", 1.2]], "en_cok": 0, "puan": -3},
    {"ad": "Boyalı alan kalabalık", "aciklama": "en az 3 uzun (mevki 4-5) üçlük atmıyor (<0,3)", "kosul": [["uz", ">=", 1], ["u3", "<", 0.3]], "en_az": 3, "puan": -3},
]
UYUM_SINIR = None  # eskiden 5.0


def uyum_kurallari(oyuncular):
    """Sağlanan uyum kuralları ve toplam etkisi (UYUM_SINIR verilirse ±sınır)."""
    tutan, toplam_ = [], 0
    for k in UYUM:
        n = sum(1 for o in oyuncular if all((o.get(a) or 0) >= e if op == ">=" else (o.get(a) or 0) < e for a, op, e in k["kosul"]))
        if ("en_az" in k and n >= k["en_az"]) or ("en_cok" in k and n <= k["en_cok"]):
            tutan.append(k)
            toplam_ += kademe_puani(k, n)
    return tutan, (toplam_ if UYUM_SINIR is None else max(-UYUM_SINIR, min(UYUM_SINIR, toplam_)))


def kademe_puani(k, n):
    """Kademeli kuralda (ör. Dış şut bol) n oyuncuya düşen puan; kademesizde sabit puan."""
    p = k["puan"]
    for esik, puan in k.get("kademe", []):
        if n >= esik:
            p = puan
    return p


def toplam(oyuncular, k):
    return sum(p.get(k) or 0 for p in oyuncular)


def eksen_degeri(oyuncular, ad):
    return sum(c * toplam(oyuncular, k) for k, c in EKSENLER[ad]["formul"].items())


def esikler(takimlar):
    """Gerçek ilk beşlerden (en çok süre alan 5): rol eşikleri (alt %10) ve eksenlerin ortanca / çeyrekler arası açıklığı."""
    ilk5 = [t["oyuncular"][:5] for t in takimlar]
    e = {"rol": {}, "eksen": {}}
    v = sorted(toplam(b, "kul") for b in ilk5)
    e["kullanim"] = round(v[3 * len(v) // 4], 1)
    for k in DENGE:
        v = sorted(toplam(b, k) for b in ilk5)
        e["rol"][k] = ROL_ESIK_SABIT.get(k, round(v[len(v) // 10], 1))
    for ad in EKSENLER:
        v = sorted(eksen_degeri(b, ad) for b in ilk5)
        e["eksen"][ad] = {"med": round(v[len(v) // 2], 2), "iqr": round(v[3 * len(v) // 4] - v[len(v) // 4], 2)}
    return e


def denge(oyuncular, esik):
    """Hücum/savunma artı-eksisi + uyum kuralları + ribaund eksikliği cezası (güç puanı cinsinden)."""
    d = 0.0
    for ad, ek in esik["eksen"].items():
        z = (eksen_degeri(oyuncular, ad) - ek["med"]) / ek["iqr"]
        d += max(-EKSEN_SINIR, min(EKSEN_SINIR, EKSEN_KATSAYI * z))
    d -= sum(max(0.0, esik["rol"][k] - toplam(oyuncular, k)) * c for k, c in DENGE.items())
    kul = toplam(oyuncular, "kul")
    d -= min(KULLANIM_SINIR, kullanim_cezasi(kul))
    # alt bant ("Şut yaratan yok") 2026-11-20'de kaldırıldı (kullanıcı)
    return d + uyum_kurallari(oyuncular)[1]


def mevki_tutarla(cikti):
    """Tahmini mevkiyi oyuncu başına teke indirir (iki ligin bütün sezonlarının dakika × maç ağırlıklı ortalamasından),
    sonra veri/mevki_duzeltme.json'daki elle düzeltmeleri uygular (kaynak 'e')."""
    toplam_ = {}
    # devam eden sezon yalnız başka sezonu olmayan oyuncuların tahmininde kullanılır (eski sezonlardaki mevkiler kaymasın)
    eskiden = {o["k"] for takimlar in cikti.values() for t in takimlar if not t.get("devam") for o in t["oyuncular"]}
    for takimlar in cikti.values():
        for t in takimlar:
            for o in t["oyuncular"]:
                if o["pk"] == "w" or (t.get("devam") and o["k"] in eskiden):
                    continue
                a = toplam_.setdefault(o["k"], {"w": 0.0, "rb": 0.0, "as": 0.0, "bl": 0.0, "u3": 0.0, "dk": 0.0, "boy": None})
                w = o["dk"] * o["mac"]
                a["w"] += w
                for k in ("rb", "as", "bl", "u3", "dk"):
                    a[k] += o[k] * w
                a["boy"] = a["boy"] or o["boy"]
    tek = {}
    for k, a in toplam_.items():
        w = a["w"] or 1.0
        tek[k] = mevki(a["boy"], a["rb"] / w, a["as"] / w, a["bl"] / w, a["u3"] / w, a["dk"] / w)
    yol = KOK / "mevki_duzeltme.json"
    duzeltme = {int(k): v for k, v in json.loads(yol.read_text(encoding="utf-8")).items() if not k.startswith("_")} if yol.exists() else {}
    degisen = 0
    for takimlar in cikti.values():
        for t in takimlar:
            for o in t["oyuncular"]:
                if o["k"] in tek:
                    if o["p"] != tek[o["k"]][0]:
                        degisen += 1
                    o["p"], o["pk"] = tek[o["k"]]
                d = duzeltme.get(o["k"])
                if d:
                    o["p"], o["pk"] = sorted(d["p"]), "e"
                    if d.get("boy"):
                        o["boy"] = d["boy"]
    print("Mevki: tahminler oyuncu başına teke indi (" + str(degisen) + " oyuncu-sezon değişti); elle düzeltme:", len(duzeltme), "oyuncu", flush=True)


LOGO_GENEL = {"logo", "logosu", "yeni", "renkli", "beyaz", "zemin", "kopya", "copy", "basketbol", "basket", "spor", "kulubu",
              "kulup", "belediye", "belediyesi", "belediyespor", "buyuksehir", "orjinal", "cmyk", "png", "jpg", "gif", "jpeg", "fsbin"}


def _kelimeler(x):
    x = urllib.parse.unquote(x or "").replace("ı", "i").replace("İ", "I")
    x = unicodedata.normalize("NFKD", x).encode("ascii", "ignore").decode().lower()
    return {k for k in re.findall(r"[a-z]{4,}", x) if k not in LOGO_GENEL}


def _ad_bicimleri(ad):
    """Takım adı kelimeleri iki biçimde: Türkçe harfler sadeleşmiş (bahcesehir) ve düşmüş (baheehir); dosya adlarında ikisi de var."""
    a = (ad or "").lower().replace("ı", "i").replace("i̇", "i")
    sade = unicodedata.normalize("NFKD", a).encode("ascii", "ignore").decode()
    dusuk = re.sub(r"[^a-z ]", "", "".join(ch if ch.isascii() else "" for ch in a))
    return {k for k in re.findall(r"[a-z]{6,}", sade + " " + dusuk) if k not in LOGO_GENEL}


def _dosya_metni(url):
    x = urllib.parse.unquote((url or "").rsplit("/", 1)[-1]).replace("ı", "i").replace("İ", "I")
    return re.sub(r"[^a-z]", "", unicodedata.normalize("NFKD", x).encode("ascii", "ignore").decode().lower())


def vatandaslik_uygula(cikti):
    """TBF profili bugünkü uyruğu verir; sonradan vatandaş olanlar her sezonda Türk görünür. veri/vatandaslik.json'daki
    sezon aralıkları dışında bu oyuncular yabancı sayılır (2026-11-19, kullanıcı)."""
    yol = KOK / "vatandaslik.json"
    if not yol.exists():
        return
    liste = {int(k): v for k, v in json.loads(yol.read_text(encoding="utf-8")).items() if not k.startswith("_")}
    degisen = 0
    for takimlar in cikti.values():
        for t in takimlar:
            for o in t["oyuncular"]:
                v = liste.get(o["k"])
                if not v:
                    continue
                turk = any(a <= t["sezon"] and (b is None or t["sezon"] <= b) for a, b in v["turk"])
                if o["tr"] != (1 if turk else 0):
                    degisen += 1
                o["tr"] = 1 if turk else 0
                o["ulke"] = "TÜRKİYE" if turk else v.get("ulke")
                o["ad"] = v["ad"] if turk else v.get("ad_yabanci", v["ad"])
    print("Vatandaşlık:", len(liste), "oyuncu,", degisen, "oyuncu-sezon yabancıya döndü", flush=True)


def logo_yerel(cikti):
    """TBF logolarının sitedeki küçük kopyası (2026-12-26): veri/logo_yerel.json {"<TBF adresi>": "<dosya>"} → site/logo/t/<dosya>.webp.
    Listede olmayan (yeni) logo TBF adresiyle kalır; oyun onu TBF'den, açılmazsa logo/<kulüp>.webp'den gösterir."""
    yol = KOK / "logo_yerel.json"
    esle = json.loads(yol.read_text(encoding="utf-8")) if yol.exists() else {}
    kalan = set()
    for t in (t for l in cikti.values() for t in l):
        f = esle.get(t["logo"])
        if f and (SITE.parent / "logo" / "t" / (f + ".webp")).exists():
            t["logo"] = "logo/t/" + f + ".webp"
        elif t["logo"]:
            kalan.add(t["logo"])
    print("Logo: sitede kopyası olmayan", len(kalan), "adres", *sorted(kalan)[:10], flush=True)


def logo_duzelt(cikti):
    """TBF bazı eski sezonlarda kulübün başka dönemine ya da başka kulübe ait logoyu veriyor (ör. Banvit sezonlarında
    "bandirma-bk-logo", Bandırma Kırmızı'da "Sigortam.net"). Kural: logo dosyasının adındaki bir kelime başka bir takımın
    adında geçiyor ama o sezonun takım adında geçmiyorsa logo yanlış sayılır; yerine aynı kulübün aynı adlı en yakın sezonunun
    doğru logosu konur, yoksa logo boş kalır (oyun baş harfleri gösterir). veri/logo_duzeltme.json elle düzeltmedir:
    {"<takım-sezon id>": "<logo adresi ya da boş>"} ve her kuralın önüne geçer."""
    yol = KOK / "logo_duzeltme.json"
    elle = {k: v for k, v in json.loads(yol.read_text(encoding="utf-8")).items() if not k.startswith("_")} if yol.exists() else {}
    hepsi = [t for takimlar in cikti.values() for t in takimlar]
    ad_kelimeleri = set().union(*(_ad_bicimleri(t["ad"]) for t in hepsi))
    def yanlis(t):
        metin = _dosya_metni(t["logo"])
        a = (t["ad"] or "").lower().replace("ı", "i").replace("i̇", "i")
        sade = unicodedata.normalize("NFKD", a).encode("ascii", "ignore").decode()
        dusuk = "".join(ch if ch.isascii() else "" for ch in a)  # dosya adlarında Türkçe harf düşmüş olabilir (KARIYAKA)
        kendi = set(re.findall(r"[a-z]{4,}", sade + " " + dusuk)) - LOGO_GENEL
        if any(k[:5] in metin for k in kendi):  # dosya adı kendi adından bir kelime içeriyorsa doğru sayılır
            return False
        return any(k in metin for k in ad_kelimeleri)
    duzelen, bos = 0, 0
    for t in hepsi:
        if t["id"] in elle:
            t["logo"] = elle[t["id"]]; continue
        if not t["logo"] or not yanlis(t):
            continue
        yil = int(t["sezon"][:4])
        adaylar = [x for x in hepsi if x["kulup"] == t["kulup"] and x["ad"] == t["ad"] and x["logo"] and not yanlis(x) and x["id"] != t["id"]]
        eski = t["logo"]
        if adaylar:
            t["logo"] = min(adaylar, key=lambda x: abs(int(x["sezon"][:4]) - yil))["logo"]; duzelen += 1
        else:
            t["logo"] = ""; bos += 1
        if os.environ.get("LOGO_RAPOR"):
            print("  logo:", t["lig"], t["sezon"], t["ad"], "|", urllib.parse.unquote(eski.rsplit("/", 1)[-1])[-40:], "→", urllib.parse.unquote(t["logo"].rsplit("/", 1)[-1])[-40:] or "(baş harf)")
    print("Logo: yanlış görünen", duzelen + bos, "takım-sezon;", duzelen, "en yakın doğru logoyla değişti,", bos, "boş (baş harf); elle:", len(elle), flush=True)


def geri_test(cikti, esik=None):
    """Dürüst sınama: takımın gerçek galibiyet oranını, ilk beşinin (en çok süre alan 5) ÖNCEKİ sezondaki güçlerinden tahmin et.
    Oyun oyuncuları başka takımlarla birleştirdiği için asıl ölçü budur. 'transfer': yalnız önceki sezon başka kulüpte olanlar.
    En az 2 oyuncusu önceki sezonda bulunan takımlar; eksik oyuncular bulunanların ortalamasıyla doldurulur. Sonuç: veri/test_sonucu.json"""
    def korelasyon(x, y):
        n = len(x); mx, my = sum(x) / n, sum(y) / n
        sx = math.sqrt(sum((a - mx) ** 2 for a in x)); sy = math.sqrt(sum((b - my) ** 2 for b in y))
        return sum((a - mx) * (b - my) for a, b in zip(x, y)) / (sx * sy) if sx and sy else 0.0
    sonuc = {"BETA": BETA, "GAMMA": GAMMA, "tarih": "2026-11-17"}
    for lig, takimlar in cikti.items():
        sezonlar = sorted({t["sezon"] for t in takimlar})
        onceki = {s: sezonlar[i - 1] for i, s in enumerate(sezonlar) if i > 0}
        deger = {}
        for t in takimlar:
            for o in t["oyuncular"]:
                k = (o["k"], t["sezon"])
                if k not in deger or o["dk"] * o["mac"] > deger[k][2]:
                    deger[k] = (o["g"], t["kulup"], o["dk"] * o["mac"], o)
        for ad, transfer in (("herkes", False), ("transfer", True)):
            x, y = [], []
            for t in takimlar:
                if t["sezon"] not in onceki or not t["gercek"] or t.get("devam"):
                    continue
                v = []
                for o in t["oyuncular"][:5]:
                    d = deger.get((o["k"], onceki[t["sezon"]]))
                    if d and not (transfer and d[1] == t["kulup"]):
                        v.append(d[0])
                if len(v) < 2:
                    continue
                g, m = map(int, t["gercek"].split("-"))
                x.append(sum(v) / len(v) * 5); y.append(g / (g + m))
            sonuc[f"{lig}_{ad}"] = {"r": round(korelasyon(x, y), 3), "n": len(x)}
        if esik:  # tam takım gücü (denge, uyum, kullanım dahil): ilk beşin beşi de önceki sezonda bulunan takımlar
            x, y = [], []
            for t in takimlar:
                if t["sezon"] not in onceki or not t["gercek"] or t.get("devam"):
                    continue
                d = [deger.get((o["k"], onceki[t["sezon"]])) for o in t["oyuncular"][:5]]
                if not all(d):
                    continue
                bes = [z[3] for z in d]
                g, m = map(int, t["gercek"].split("-"))
                x.append(sum(z[0] for z in d) + denge(bes, esik[lig])); y.append(g / (g + m))
            if len(x) > 2:
                sonuc[f"{lig}_tam"] = {"r": round(korelasyon(x, y), 3), "n": len(x)}
    print("Geri test (önceki sezon gücü → bu sezon galibiyet oranı):",
          ", ".join(f"{k} r={v['r']} (n={v['n']})" for k, v in sonuc.items() if isinstance(v, dict)), flush=True)
    (KOK / "test_sonucu.json").write_text(json.dumps(sonuc, ensure_ascii=False, indent=1), encoding="utf-8")
    return sonuc


def hr_doldur(cikti):
    """Hücum ribaundu eksik sezonlar (2026-12-04, kullanıcıyla): TBF, BSL 2008-09'da hiç, 2009-10'da neredeyse hiç, 2010-11'de
    üçte ikisi kadar tutmuş (hücum / toplam ribaund oranı öbür sezonlarda 0,27-0,32; bunlarda 0 · 0,01 · 0,21). Oranı sezonların
    ortancasından 5 MAD'den fazla düşük sezonlarda her oyuncunun hücum ribaundu, toplam ribaundu × kendi oranı olarak yazılır.
    Kendi oranı: tam tutulmuş sezonlarındaki (iki ligde) hücum / toplam ribaund; ribaundu az olanınki en uzun mevkisinin
    oranına çekilir (50 ribaundluk önsel). İkinci şans kuralı ve gerçek takımların gücü bu sezonlarda da çalışsın diye."""
    import statistics
    eksik = set()
    for lig, takimlar in cikti.items():
        top = {}
        for t in takimlar:
            x = top.setdefault(t["sezon"], [0.0, 0.0])
            for o in t["oyuncular"]:
                x[0] += o["hr"] * o["mac"]; x[1] += o["rb"] * o["mac"]
        oran = {s_: (a / b if b else 0.0) for s_, (a, b) in top.items()}
        med = statistics.median(oran.values()); mad = max(0.005, statistics.median(abs(v - med) for v in oran.values()))
        eksik |= {(lig, s_) for s_, v in oran.items() if v < med - 5 * mad}
    kisi, mevki_ = {}, {}
    for lig, takimlar in cikti.items():
        for t in takimlar:
            if (lig, t["sezon"]) in eksik:
                continue
            for o in t["oyuncular"]:
                for d, a in ((kisi, o["k"]), (mevki_, max(o["p"]))):
                    x = d.setdefault(a, [0.0, 0.0]); x[0] += o["hr"] * o["mac"]; x[1] += o["rb"] * o["mac"]
    m_oran = {a: h / r for a, (h, r) in mevki_.items() if r}
    hepsi = sum(h for h, _ in mevki_.values()) / max(1e-9, sum(r for _, r in mevki_.values()))
    n = 0
    for lig, takimlar in cikti.items():
        for t in takimlar:
            if (lig, t["sezon"]) not in eksik:
                continue
            for o in t["oyuncular"]:
                h, r = kisi.get(o["k"], (0.0, 0.0))
                oran = (h + 50 * m_oran.get(max(o["p"]), hepsi)) / (r + 50)
                o["hr"] = round(o["rb"] * oran, 1); n += 1
    print("Hücum ribaundu dolduruldu:", ", ".join(f"{l} {s_}" for l, s_ in sorted(eksik)) or "yok", f"({n} oyuncu-sezon)", flush=True)


def main():
    profiller = {}
    wd_dizin = wikidata_dizini()
    wd_esles = {}
    isabet = []
    ornek = []
    cikti = {}
    kalibrasyon = []
    esik = {}
    motor_lig = {}
    for lig, sezonlar in cek.SEZONLAR.items():
        ligler = {x["sezon"]: x for x in json.loads((KOK / f"{lig}_ligler.json").read_text(encoding="utf-8"))}
        kayitlar = []
        lig_top = {k: 0.0 for k in MOTOR_SIRA}
        for s in sezonlar:
            sezon_top = {k: 0.0 for k in MOTOR_SIRA}
            L = ligler[s]
            fid, sid = L["faaliyet_ID"], L["sezon_ID"]
            tablo = cek.veri(f"/League/get-standings-table?LeagueId={fid}&SeasonId={sid}&prefix={lig}") or []
            derece = {}
            # birden çok tablo varsa takımın en çok maçlı kaydı alınır (2026-12-04, kullanıcı: Sakarya TBL 2016-17'de 5-1 görünüyordu;
            # TBF orada normal sezondan sonra 4 takımlı "Playoff Final Grubu" da veriyor, sonuncu öncekinin üzerine yazılıyordu)
            for grup in tablo:
                for r in grup.get("standings") or []:
                    o = r["o"] or (r["g"] + r["m"]) or 1
                    if r["takimIslemId"] in derece and derece[r["takimIslemId"]]["o"] >= o:
                        continue
                    derece[r["takimIslemId"]] = {"g": r["g"], "m": r["m"], "sira": r["sira"], "o": o, "net": (sayi(r["a"]) - sayi(r["y"])) / o}
            takimlar = cek.veri(f"/Team/get-teams-by-leauge?leaugeId={fid}") or []
            sezon_kayit = []
            if (lig, s) in EKSIK_SEZON:
                takimlar = []
            for t in takimlar:
                st = cek.veri(f"/Team/get-team-detail-statistic?TeamProcessId={t['teamProcessId']}&SeasonId={sid}&LeagueId={fid}&prefix={lig}") or {}
                st = playoff_cikar(st, lig, s, t["teamProcessId"])
                ayr = ayrinti_payi(st)
                toplamlar = {p.get("code"): p for p in st.get("playersTotal") or []}
                oyuncular = []
                for p in st.get("playersAverage") or []:
                    if p["code"] not in profiller:
                        pr = (cek.veri(f"/Player/get-player-detail-profile-and-career-info/{p['code']}") or {}).get("playerProfile") or {}
                        profiller[p["code"]] = pr
                    pr = profiller[p["code"]]
                    mac = int(p.get("macSayisi") or 0)
                    dk = dakika(p.get("sureOrtalama"))
                    ham_m = {k: sayi(p.get(f)) for k, f in MOTOR_ALAN}
                    for k in ham_m:
                        sezon_top[k] += ham_m[k] * mac
                    sezon_top["dk"] += dk * mac
                    # yalnız sayısı tutulan maçlar (ayrinti_payi): sayı dışındaki ortalamalar ayrıntılı maçlara bölünür (ayp = pay)
                    ayp, ayrintisiz_say = oyuncu_ayrinti(toplamlar.get(p["code"]), ayr) if ayr < 1 else (1.0, 0.0)
                    ayro = lambda alan: sayi(p.get(alan)) / ayp
                    dk /= ayp
                    if mac < EN_AZ_MAC or dk < 4:  # az oynayanlar kadroda gösterilmez (kullanıcı isteği, 2026-11-17)
                        continue
                    rb, ast = ayro("trOrtalama"), ayro("asistOrtalama")
                    if p["code"] not in wd_esles:
                        wd_esles[p["code"]] = wikidata_bul(wd_dizin, pr.get("fullName") or f"{p.get('firstName', '')} {p.get('lastName', '')}", pr.get("birthDate"))
                    wd = wd_esles[p["code"]]
                    boy = pr.get("height") or (wd or {}).get("boy") or None
                    bl, u3 = ayro("blokOrtalama"), ayro("puan30Ortalama")
                    mk, mk_kaynak = mevki(boy, rb, ast, bl, u3, dk, (wd or {}).get("mevkiler"))
                    if wd and wd.get("mevkiler"):  # tahmin isabetini Wikidata'ya karşı ölç
                        tah, _ = mevki(boy, rb, ast, bl, u3, dk)
                        tah_boysuz, _ = mevki(None, rb, ast, bl, u3, dk)
                        isabet.append((bool(set(tah) & set(mk)), bool(set(tah_boysuz) & set(mk)), len(tah), len(tah_boysuz), bool(boy)))
                        ornek.append({"boy": boy, "rb": rb, "as": ast, "bl": bl, "u3": u3, "dk": dk, "m": mk})
                    sy = sayi(p.get("sayiOrtalama"))
                    oyuncular.append({
                        "k": p["code"], "ad": buyuk(f"{p.get('firstName', '')} {p.get('lastName', '')}", buyuk(pr.get("country")) == "TÜRKİYE"),
                        "tr": 1 if buyuk(pr.get("country")) == "TÜRKİYE" else 0, "ulke": buyuk(pr.get("country")) or None,
                        "boy": boy, "mac": mac, "dk": round(dk, 1),
                        "sy": round(sy, 1), "rb": round(rb, 1), "as": round(ast, 1),
                        "st": round(ayro("topCalmaOrtalama"), 1), "bl": round(bl, 1),
                        "tk": round(ayro("topKaybiOrtalama"), 1),
                        "fga": round(ayro("agDeneme"), 2), "fta": round(ayro("sA1Ortalama"), 2),
                        # serbest atış isabet/deneme, hücum ribaundu, faul (maç başı): Çizgi sağlam / titrek, İkinci şans, Faul sorunu (2026-11-27)
                        "sa": round(ayro("sA0Ortalama"), 2), "sd": round(ayro("sA1Ortalama"), 2),
                        "hr": round(ayro("hrOrtalama"), 1), "fl": round(ayro("faulOrtalama"), 1),
                        # VP: ayrıntısız maçlarda VP = sayı; onlar düşülüp ayrıntılı maçlara bölünür
                        "u3": round(u3, 1), "vp": round((sayi(p.get("vpOrtalama")) * mac - ayrintisiz_say) / (mac * ayp) if ayp < 1 else sayi(p.get("vpOrtalama")), 1),
                        "p": mk, "pk": mk_kaynak, "_m": ham_m, "uz": 1 if max(mk) >= 4 else 0,
                        # şut yüzdesi için ayrıntılı maçlardaki sayı (atışlarla aynı maçlardan)
                        **({"_syd": (sy * mac - ayrintisiz_say) / (mac * ayp)} if ayp < 1 else {}),
                    })
                if len(oyuncular) < 5:
                    continue
                oyuncular.sort(key=lambda o: -o["dk"] * o["mac"])
                d = derece.get(t["teamProcessId"])
                sezon_kayit.append({"id": f"{lig}{s[2:4]}{s[7:9]}-{t['teamProcessId']}", "lig": lig, "sezon": f"{s[:4]}-{s[7:9]}", "kulup": t.get("teamId"),
                                    **({"devam": 1} if s == cek.GUNCEL else {}),
                                    "ad": buyuk(t["teamName"]), "logo": t.get("teamLogoUrl") or "",
                                    "gercek": f"{d['g']}-{d['m']}" if d else None, "sira": d["sira"] if d else None,
                                    "net": round(d["net"], 1) if d else 0,
                                    "oyuncular": oyuncular})
            # şut verimliliği (TS%) ve top kullanımı; sezonun lig ortalaması TS%'ine göre verim katkısı
            hacim = lambda o: o["fga"] + 0.44 * o["fta"]
            pay_ = sum(o["sy"] * o["mac"] for tk in sezon_kayit for o in tk["oyuncular"])
            payda = sum(2 * hacim(o) * o["mac"] for tk in sezon_kayit for o in tk["oyuncular"]) or 1
            ts_sezon = pay_ / payda
            for tk in sezon_kayit:
                for o in tk["oyuncular"]:
                    o["ts"] = round(o.pop("_syd", o["sy"]) / (2 * hacim(o)), 3) if hacim(o) > 0 else None
                    o["kul"] = round(hacim(o) + o["tk"], 1)
                    o["verim"] = round(((o["ts"] or ts_sezon) - ts_sezon) * 2 * hacim(o), 2)  # ortalama isabete göre maç başı fazla sayı
            # güç: güvenle büzülmüş VP; sezon ölçeği sonradan normalleştirilir
            for tk in sezon_kayit:
                for o in tk["oyuncular"]:
                    m_ = guven_mac(o, tk)
                    o["_ham"] = (m_ * o["vp"] + GUVEN_MAC * YEDEK) / (m_ + GUVEN_MAC)
            ilk5 = [sum(o["_ham"] for o in tk["oyuncular"][:5]) for tk in sezon_kayit]
            if sezon_kayit:
                Ls = {k: sezon_top[k] / max(1e-9, sezon_top["dk"]) for k in MOTOR_SIRA if k != "dk"}
                if s != cek.GUNCEL:  # devam eden sezon lig ortalamalarına girmez
                    for k in MOTOR_SIRA:
                        lig_top[k] += sezon_top[k]
                kayitlar.append((s, sezon_kayit, sum(ilk5) / len(ilk5), Ls))
            print(lig, s, len(sezon_kayit), "takım", flush=True)

        if not kayitlar:
            continue
        biten = [k for k in kayitlar if k[0] != cek.GUNCEL] or kayitlar
        genel = sum(k[2] for k in biten) / len(biten)  # sezon ölçeğinin hedefi biten sezonlardan (değerler değişmesin)
        La = {k: lig_top[k] / max(1e-9, lig_top["dk"]) for k in MOTOR_SIRA if k != "dk"}
        dk_or = sum(sum(o["dk"] * o["mac"] for tk in sk for o in tk["oyuncular"]) for _, sk, _, L_ in kayitlar if L_["or"] > 1e-6)
        if dk_or:  # hücum ribaundu ortalaması yalnız onu tutan sezonlardan
            for k in ("or", "dr"):
                La[k] = sum(L_[k] * sum(o["dk"] * o["mac"] for tk in sk for o in tk["oyuncular"])
                            for _, sk, _, L_ in kayitlar if L_["or"] > 1e-6) / dk_or
        motor_lig[lig] = {"sira": MOTOR_SIRA, "L": {k: round(v, 5) for k, v in La.items()}, "diklik": MOTOR_GERCEK[lig], "oyunDiklik": MOTOR_OYUN[lig],
                          "oyunDakika": MOTOR_OYUN_DAKIKA, "oyunSinerji": MOTOR_OYUN_SINERJI}
        esik[lig] = esikler([tk for s_, sk, _, _ in kayitlar if s_ != cek.GUNCEL for tk in sk])  # devam eden sezon eşiklere girmez
        print(lig, "denge eşikleri", esik[lig], flush=True)
        takimlar_hepsi = []
        for s, sezon_kayit, ort, Ls in kayitlar:
            olcek = genel / ort
            for tk in sezon_kayit:
                seviye = takim_seviyesi(tk)
                for o in tk["oyuncular"]:
                    guven = guven_mac(o, tk) / (guven_mac(o, tk) + GUVEN_MAC)
                    o["m"] = motor_vektor(o, Ls, La)
                    o["nt"] = round(max(-8.0, tk["net"]) * o["dk"] / 40 * guven, 2)  # takım averajından dakika payı (sayı/maç)
                    ozu = o.pop("_ham") * olcek
                    kul_payi = min(KUL_TAVAN[lig], KUL_GUC_LIG[lig] * ((o["kul"] or 0) - min(KUL_REF, KUL_DK * o["dk"])))
                    o["g"] = round(ozu + (BETA * takim_payi(lig, seviye, ozu) + GAMMA * o["verim"] - kul_payi) * guven, 2)
                bes = tk["oyuncular"][:5]
                R = sum(o["g"] for o in bes) + denge(bes, esik[lig])
                if tk["gercek"] and not tk.get("devam"):  # galibiyet eğrisi yalnız biten sezonlardan
                    g, m = map(int, tk["gercek"].split("-"))
                    if g + m >= 10:
                        kalibrasyon.append((lig, R, g / (g + m)))
                takimlar_hepsi.append(tk)
        motor_lig[lig]["roller"] = ROLLER
        motor_lig[lig]["rolOrt"] = rol_hesapla(takimlar_hepsi, La)
        cikti[lig] = takimlar_hepsi

    mevki_tutarla(cikti)
    vatandaslik_uygula(cikti)
    for takimlar_ in cikti.values():  # uzun (mevki 4-5): "Boyalı alan kalabalık" kuralı için, kesinleşen mevkiden
        for t in takimlar_:
            for o in t["oyuncular"]:
                o["uz"] = 1 if max(o["p"]) >= 4 else 0
    hr_doldur(cikti)
    logo_duzelt(cikti)
    logo_yerel(cikti)
    geri_test(cikti, esik)

    # galibiyet eğrisi: p = 1 / (1 + exp(-(R - orta) / olcek)). Güç ölçümündeki gürültü eğimi düzleştirmesin diye
    # sıralama eşleştirmesiyle uydurulur: k. en güçlü ilk beş, k. en yüksek galibiyet oranıyla eşlenir.
    parametreler = {}
    for lig in cikti:
        ham_nokta = [(R, w) for l, R, w in kalibrasyon if l == lig]
        r_ham = [R for R, _ in ham_nokta]
        if len(ham_nokta) > 2:
            ort_r, ort_w = sum(r_ham) / len(r_ham), sum(w for _, w in ham_nokta) / len(ham_nokta)
            kov = sum((R - ort_r) * (w - ort_w) for R, w in ham_nokta)
            sr = math.sqrt(sum((R - ort_r) ** 2 for R in r_ham)); sw = math.sqrt(sum((w - ort_w) ** 2 for _, w in ham_nokta))
            print(lig, "ilk beş gücü ~ galibiyet oranı korelasyonu", round(kov / (sr * sw), 3), flush=True)
        nokta = list(zip(sorted(r_ham), sorted(w for _, w in ham_nokta)))
        en_iyi = None
        for orta10 in range(200, 1200, 5):
            for olcek10 in range(10, 300, 2):
                orta, olcek = orta10 / 10, olcek10 / 10
                hata = sum((w - 1 / (1 + math.exp(-(R - orta) / olcek))) ** 2 for R, w in nokta)
                if en_iyi is None or hata < en_iyi[0]:
                    en_iyi = (hata, orta, olcek)
        Rler = sorted(R for R, _ in nokta)
        parametreler[lig] = {"orta": en_iyi[1], "olcek": en_iyi[2], "n": len(nokta),
                             "rmse": round(math.sqrt(en_iyi[0] / len(nokta)), 3), "Rmax": round(Rler[-1], 1), "Rmed": round(Rler[len(Rler) // 2], 1)}
        print(lig, parametreler[lig], flush=True)

    bulunan = [w for w in wd_esles.values() if w]
    print("Wikidata eşleşmesi:", len(bulunan), "/", len(wd_esles), "oyuncu;", sum(1 for w in bulunan if w["mevkiler"]), "mevkili,",
          sum(1 for w in bulunan if w["boy"]), "boylu", flush=True)
    boylu = [i for i in isabet if i[4]]
    if isabet:
        print("Mevki tahmini, Wikidata'ya göre isabet (tahmin kümesi gerçek mevkilerden birini içeriyor):",
              f"boy+istatistik %{100 * sum(i[0] for i in boylu) / max(1, len(boylu)):.0f} (ort. {sum(i[2] for i in boylu) / max(1, len(boylu)):.2f} mevki),",
              f"yalnız istatistik %{100 * sum(i[1] for i in isabet) / len(isabet):.0f} (ort. {sum(i[3] for i in isabet) / len(isabet):.2f} mevki)", flush=True)
    if os.environ.get("MEVKI_ORNEK"):
        Path(os.environ["MEVKI_ORNEK"]).write_text(json.dumps(ornek), encoding="utf-8")
    SITE.mkdir(parents=True, exist_ok=True)
    mac_sayisi = {"bsl": 30, "tbl": 32}
    for takimlar in cikti.values():  # yalnız ara hesap için gereken alanlar dosyaya yazılmaz
        for t in takimlar:
            for o in t["oyuncular"]:
                for k in ("fga", "fta", "verim", "mk", "m", "r", "_syd"):  # m, r: kaldırılan maç motorunun (2026-12-04'te veriden de çıktı)
                    o.pop(k, None)
    for lig, takimlar in cikti.items():
        veri = {"lig": lig, "mac": mac_sayisi[lig], "egri": dict(parametreler[lig], olcekGercek=parametreler[lig]["olcek"], diklik=OYUN_DIKLIK,
                                                                   olcek=round(parametreler[lig]["olcek"] / OYUN_DIKLIK, 2),
                                                                   ortaGercek=parametreler[lig]["orta"], kolay=KLASIK_KOLAY[lig], ligEk=KLASIK_LIG_EK[lig],
                                                                   orta=round(parametreler[lig]["orta"] - KLASIK_KOLAY[lig], 2)), "esik": esik[lig], "denge": DENGE,
                "eksenler": EKSENLER, "eksenKatsayi": EKSEN_KATSAYI, "eksenSinir": EKSEN_SINIR,
                "uyum": UYUM, "uyumSinir": UYUM_SINIR, "kullanimKatsayi": KULLANIM_KATSAYI, "kullanimUstKatsayi": KULLANIM_UST_KATSAYI, "kullanimSinir": KULLANIM_SINIR, "kullanimAlt": round(esik[lig]["kullanim"] * KULLANIM_ALT_ORAN, 1), "kullanimUst": KULLANIM_UST_SABIT, "kullanimBasamak": KULLANIM_BASAMAK,
                "takimlar": takimlar}
        (SITE / f"{lig}.js").write_text("window.VERI=window.VERI||{};window.VERI." + lig + "=" + json.dumps(veri, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
        oy = sum(len(t["oyuncular"]) for t in takimlar)
        tr = sum(o["tr"] for t in takimlar for o in t["oyuncular"])
        print(lig, len(takimlar), "takım-sezon,", oy, "oyuncu-sezon,", tr, "Türk;", (SITE / f"{lig}.js").stat().st_size // 1024, "KB", flush=True)


if __name__ == "__main__":
    main()
