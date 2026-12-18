"""Play-off / play-in (sezon sonu) maçlarının oyuncu toplamları -> veri/playoff.json
Oyuncu güçleri yalnız normal sezondan olsun diye (2026-12-18, kullanıcı: takım sırasından zaten güç veriyoruz, play-off
istatistiği hariç olsun): isle.py bu toplamları TBF'nin sezon toplamlarından çıkarır.
Sezon sonu haftaları TBF hafta listesinde devre_Deger dolu olanlar (Play-in, Playoff Eleme/Çeyrek/Yarı Final, Final Grubu…).
Biten sezonlar bir kez çekilir (önbellek veri/ham); devam eden sezonun sezon sonu yok.
Çalıştırma: python veri/playoff.py"""
import json, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.argv = sys.argv[:1]
sys.path.insert(0, str(Path(__file__).parent))
import cek  # noqa: E402

KOK = Path(__file__).parent
ALAN = {"sn": None, "sayi": "points", "i2": "twoPointShots", "d2": "twoPointShotAttempts", "i3": "threePointShots",
        "d3": "threePointShotAttempts", "is": "freeThrows", "ds": "freeThrowAttempts", "hr": "offensiveRebounds",
        "dr": "defensiveRebounds", "tr": "totalRebounds", "as": "assists", "bl": "blocks", "st": "steals", "tk": "turnovers",
        "fl": "fouls", "vp": "efficiency"}


def saniye(s):
    p = [int(x) for x in str(s or "0:0").split(":") if x.isdigit()]
    return p[0] * 60 + p[1] if len(p) == 2 else (p[0] * 3600 + p[1] * 60 + p[2] if len(p) == 3 else 0)


def sezon(lig, L):
    H = cek.veri(f"/League/get-league-weeks?leagueId={L['faaliyet_ID']}&seasonId={L['sezon_ID']}") or []
    out, mac_say = {}, 0
    for h in H:
        if not h.get("devre_Deger"):
            continue
        for m in cek.veri(f"/Match/get-all-matches-for-filter?ActivityId={L['faaliyet_ID']}&WeekFilter={h['sezon_Hafta']}&Page=1&PageSize=-1") or []:
            if not (m.get("homeTeam") or {}).get("score"):
                continue
            S = cek.veri(f"/Match/mac-istatistik?matchId={m['matchId']}") or {}
            mac_say += 1
            for yan in ("home", "away"):
                tid = str(m[yan + "Team"]["id"])
                for o in (S.get(yan + "TopFive") or []) + (S.get(yan + "BenchPlayers") or []):
                    sn = saniye(o.get("minutesPlayed"))
                    deger = {k: (sn if f is None else (o.get(f) or 0)) for k, f in ALAN.items()}
                    if not sn and not any(v for k, v in deger.items() if k != "sn"):
                        continue  # oynamadı
                    t = out.setdefault(tid, {}).setdefault(str(o["playerId"]), {"n": 0, **{k: 0 for k in ALAN}})
                    t["n"] += 1
                    for k, v in deger.items():
                        t[k] += v
    return f"{lig} {L['sezon']}", {"mac": mac_say, "takimlar": out}


def main():
    isler = []
    for lig in ("bsl", "tbl"):
        for L in json.loads((KOK / f"{lig}_ligler.json").read_text(encoding="utf-8")):
            if L["sezon"] in cek.SEZONLAR[lig] and L["sezon"] != cek.GUNCEL:
                isler.append((lig, L))
    with ThreadPoolExecutor(4) as ex:
        sonuc = dict(ex.map(lambda a: sezon(*a), isler))
    for k in sorted(sonuc):
        print(k, sonuc[k]["mac"], "maç", flush=True)
    (KOK / "playoff.json").write_text(json.dumps(sonuc, ensure_ascii=False, separators=(",", ":"), sort_keys=True), encoding="utf-8")


if __name__ == "__main__":
    main()
