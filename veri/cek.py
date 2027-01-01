"""TBF resmi API'sinden oyun verisini çeker. Ham yanıtlar önbelleğe (varsayılan: veri/ham) yazılır, tekrar çalıştırınca
çekilmiş istekler atlanır. Devam eden sezonun (GUNCEL) puan tablosu, takım listesi ve takım istatistikleri her çalıştırmada
yeniden çekilir (haftalık güncelleme); yalnız onu yenilemek için: GUNCEL_YALNIZ=1 python veri/cek.py
Kullanım: python veri/cek.py [ham_klasor]"""
import json, os, sys, time, hashlib, urllib.error
from pathlib import Path

KOK = Path(__file__).resolve().parent
HAM = Path(sys.argv[1]) if len(sys.argv) > 1 else KOK / "ham"
HAM.mkdir(parents=True, exist_ok=True)
API = "https://www.tbf.org.tr/api"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"
# BSL 2000-01 2026-12-04'te eklendi (TBF'de tam istatistik var; önce 2001-02'den başlıyordu)
SEZONLAR = {"bsl": [f"{y}-{y+1}" for y in range(2000, 2027)], "tbl": [f"{y}-{y+1}" for y in range(2015, 2027)]}
# TBF freni (2027-01-01): bu bilgisayardaki bütün betiklerin ortak freni (pota-alti-app/veri/tbf_fren.py, kayıt ~/.pota-tbf).
# 403'te 2 saat hiç gidilmez ve iş o anda durur; fren bulunamazsa çekilmez ki yeniden engel yenmesin.
sys.path.insert(1, str(KOK.parent.parent / "pota-alti-app" / "veri"))
try:
    import tbf_fren
except ImportError:
    tbf_fren = None
GUNCEL = "2026-2027"  # devam eden sezon (2026-11-20 kullanıcı: oyuna katıldı, haftalık güncellenir)


def getir(yol, taze=False):
    """taze: önbellekte olsa da yeniden çek (devam eden sezon; CEVRIMDISI'nda önbellek kullanılır)."""
    dosya = HAM / (hashlib.md5(yol.encode()).hexdigest() + ".json")
    if dosya.exists() and not (taze and not os.environ.get("CEVRIMDISI")):
        return json.loads(dosya.read_text(encoding="utf-8"))
    if os.environ.get("CEVRIMDISI"):  # yalnız önbellek: eksik istek boş döner
        return {"yol": yol, "yanit": None}
    for deneme in range(4):
        try:
            if tbf_fren is None:
                sys.exit("tbf_fren.py bulunamadı (pota-alti-app/veri): TBF'ye frensiz gidilmez")
            veri = tbf_fren.getir(API + yol, {"User-Agent": UA, "Accept": "application/json", "Referer": "https://www.tbf.org.tr/"})
            dosya.write_text(json.dumps({"yol": yol, "yanit": veri}, ensure_ascii=False), encoding="utf-8")
            return {"yol": yol, "yanit": veri}
        except (tbf_fren.TbfKapali if tbf_fren else ()) as e:
            sys.exit(f"TBF kapalı: {e}")  # eldeki veriye dokunulmaz
        except urllib.error.HTTPError as e:
            if e.code in (400, 404):
                dosya.write_text(json.dumps({"yol": yol, "yanit": None, "hata": e.code}), encoding="utf-8")
                return {"yol": yol, "yanit": None}
            time.sleep(2 * (deneme + 1))
        except Exception:  # noqa: BLE001
            time.sleep(2 * (deneme + 1))
    print("ALINAMADI", yol, flush=True)
    return {"yol": yol, "yanit": None}


def veri(yol, taze=False):
    y = getir(yol, taze)["yanit"]
    return (y or {}).get("data") if isinstance(y, dict) else None


def main():
    oyuncular = set()
    for lig, sezonlar in SEZONLAR.items():
        ligler = {x["sezon"]: x for x in json.loads((KOK / f"{lig}_ligler.json").read_text(encoding="utf-8"))}
        for s in sezonlar:
            if os.environ.get("GUNCEL_YALNIZ") and s != GUNCEL:
                continue
            L = ligler[s]
            fid, sid = L["faaliyet_ID"], L["sezon_ID"]
            taze = s == GUNCEL
            veri(f"/League/get-standings-table?LeagueId={fid}&SeasonId={sid}&prefix={lig}", taze)
            takimlar = veri(f"/Team/get-teams-by-leauge?leaugeId={fid}", taze) or []
            for t in takimlar:
                st = veri(f"/Team/get-team-detail-statistic?TeamProcessId={t['teamProcessId']}&SeasonId={sid}&LeagueId={fid}&prefix={lig}", taze) or {}
                for p in st.get("playersAverage") or []:
                    oyuncular.add(p["code"])
            print(lig, s, len(takimlar), "takım; toplam oyuncu", len(oyuncular), flush=True)
    for i, kod in enumerate(sorted(oyuncular)):
        veri(f"/Player/get-player-detail-profile-and-career-info/{kod}")
        if i % 200 == 0:
            print("profil", i, "/", len(oyuncular), flush=True)
    print("BİTTİ", flush=True)


if __name__ == "__main__":
    main()
