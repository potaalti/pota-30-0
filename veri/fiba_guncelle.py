"""Devam eden sezonu TBF'ye gitmeden günceller (2027-01-01, kullanıcı: TBF engelliyken "FIBA'dan çeksen", "Pota Altı App öyle yapıyor").
Kaynak: Pota Altı App'in de okuduğu maç kutuları (tbl-fantezi deposu, origin/main, site/data/mac; canlı skorlar FIBA'dan gelir).
Kutular toplanıp TBF yanıtlarının biçimiyle veri/ham'a yazılır; sonra her zamanki gibi: CEVRIMDISI=1 python veri/isle.py
  python veri/fiba_guncelle.py          yazar
  python veri/fiba_guncelle.py --sina   yazmaz; eldeki TBF toplamlarını aynı sayıda maçtan yeniden üretip farkı gösterir"""
import hashlib, io, json, subprocess, sys, tarfile
from collections import defaultdict
from pathlib import Path

KOK = Path(__file__).resolve().parent
HAM = KOK / "ham"
DEPO = KOK.parent.parent / "tbl-fantezi"
GUNCEL = "2026-2027"
SINA = "--sina" in sys.argv
KIMLIK = {"444994": "202579"}  # kutuda başka kimlikle geçen oyuncu (Ata Kahraman bir maçta "Ata Vatansever"; TBF toplamı Kahraman diyor)


def ham_yol(yol):
    return HAM / (hashlib.md5(yol.encode()).hexdigest() + ".json")


def ham(yol):
    f = ham_yol(yol)
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"yol": yol, "yanit": None}


def maclar():
    subprocess.run(["git", "-C", str(DEPO), "fetch", "-q", "origin"], check=True)
    b = subprocess.run(["git", "-C", str(DEPO), "archive", "origin/main", "site/data/mac"], capture_output=True, check=True).stdout
    with tarfile.open(fileobj=io.BytesIO(b)) as t:
        l = [json.load(t.extractfile(x)) for x in t.getmembers() if x.name.endswith(".json")]
    return sorted((m for m in l if m["durum"] == "bitti"), key=lambda m: (m["tarih"], m["id"]))


def saniye(s):
    p = [int(x) for x in str(s or "0:0").split(":")]
    return p[0] * 60 + p[1] if len(p) == 2 else p[0] * 3600 + p[1] * 60 + p[2]


ALAN = {  # kutu → TBF alan adı kökü
    "sayi": "sayi", "i0": "puan20", "i1": "puan21", "u0": "puan30", "u1": "puan31", "s0": "sA0", "s1": "sA1", "sr": "dr", "hr": "hr", "rib": "tr",
    "ast": "asist", "blk": "blok", "tc": "topCalma", "tk": "topKaybi", "faul": "faul", "vp": "vp"}


def kutudan(o):
    return dict(sayi=o["sayi"], i0=o["iki"][0], i1=o["iki"][1], u0=o["uc"][0], u1=o["uc"][1], s0=o["sa"][0], s1=o["sa"][1], sr=o["sr"], hr=o["hr"], rib=o["rib"],
                ast=o["ast"], blk=o["blk"], tc=o["tc"], tk=o["tk"], faul=o["faul"], vp=o["vp"], pm=int(float(o.get("pm") or 0)), sn=saniye(o["sure"]), ag0=o["iki"][0] + o["uc"][0], ag1=o["iki"][1] + o["uc"][1])


def main():
    hepsi = maclar()
    for lig in ("bsl", "tbl"):
        L = {x["sezon"]: x for x in json.loads((KOK / f"{lig}_ligler.json").read_text(encoding="utf-8"))}[GUNCEL]
        fid, sid = L["faaliyet_ID"], L["sezon_ID"]
        takimlar = ham(f"/Team/get-teams-by-leauge?leaugeId={fid}")["yanit"]["data"]
        pid = {t["teamName"].strip(): t["teamProcessId"] for t in takimlar}
        oyn = defaultdict(list)
        for m in (m for m in hepsi if m["lig"] == lig):
            for a, b in (("ev", "dep"), ("dep", "ev")):
                oyn[m[a]["ad"].strip()].append((m[a], int(m[b]["skor"])))
        bilinmeyen = set(oyn) - set(pid)
        if bilinmeyen or set(pid) - set(oyn):
            sys.exit(f"{lig}: takım adı eşleşmedi {bilinmeyen} / {set(pid) - set(oyn)}")
        fark, yeni, derece = [], [], []
        for ad, l in oyn.items():
            yol = f"/Team/get-team-detail-statistic?TeamProcessId={pid[ad]}&SeasonId={sid}&LeagueId={fid}&prefix={lig}"
            eski = ham(yol); st = eski["yanit"]["data"]
            eo = {str(p["code"]): p for p in st["playersTotal"]}
            if SINA:
                l = l[:st["macSayisiTakim"]]
            top, adlar, n = defaultdict(lambda: defaultdict(int)), {}, defaultdict(int)
            for t, yen in l:
                if sum(o["sayi"] for o in t["oyuncular"]) != int(t["skor"]):
                    print("  UYARI sayı tutmuyor", lig, ad, t["skor"], flush=True)
                for o in t["oyuncular"]:
                    o["id"] = KIMLIK.get(o["id"], o["id"])
                    k = kutudan(o)
                    if k["sn"] <= 0:
                        continue
                    n[o["id"]] += 1; adlar[o["id"]] = o["ad"]
                    for x, v in k.items():
                        top[o["id"]][x] += v
            for i in top:
                if i not in eo:
                    yeni.append((ad, i, adlar[i], n[i]))
            if SINA:
                for i, p in eo.items():
                    if (n.get(i, 0), *(top[i][x] for x in ALAN)) != (p["macSayisi"], *(int(float(p[y + "Toplam"])) for y in ALAN.values())):
                        fark.append((ad, p["firstName"] + " " + p["lastName"], {"mac": (p["macSayisi"], n.get(i, 0)), **{x: (int(float(p[y + "Toplam"])), top[i][x]) for x, y in ALAN.items() if int(float(p[y + "Toplam"])) != top[i][x]}}))
                continue
            T, O = [], []
            for i, x in top.items():
                if not i.isdigit():  # TBF kimliği henüz gelmemiş oyuncu: kimliği gelince girer
                    continue
                e = eo.get(i); p = adlar[i].split(); m = n[i]; yz = lambda a, b: f"{100 * a / b:.2f}" if b else "0.00"
                ortak = {"code": int(i), "oyuncuNo": e["oyuncuNo"] if e else "", "firstName": e["firstName"] if e else " ".join(p[:-1]), "lastName": e["lastName"] if e else p[-1], "macSayisi": m,
                         "ikilikYuzdesi": yz(x["i0"], x["i1"]), "uclukYuzdesi": yz(x["u0"], x["u1"]), "serbestAtisYuzdesi": yz(x["s0"], x["s1"]), "agYuzdesi": yz(x["ag0"], x["ag1"]), "resim": e["resim"] if e else ""}
                sn = round(x["sn"] / m); sz = lambda s: f"{s // 3600:02d}:{s % 3600 // 60:02d}:{s % 60:02d}"
                T.append({**ortak, "sureToplam": sz(x["sn"]), "agBasarili": str(x["ag0"]), "agDeneme": str(x["ag1"]), "oyunaKatki": str(x["pm"]), **{y + "Toplam": str(x[k]) for k, y in ALAN.items()}})
                O.append({**ortak, "sureOrtalama": sz(sn), "agBasarili": f"{x['ag0'] / m:.2f}", "agDeneme": f"{x['ag1'] / m:.2f}", "oyunaKatkiOrtalama": f"{x['pm'] / m:.2f}", **{y + "Ortalama": f"{x[k] / m:.2f}" for k, y in ALAN.items()}})
            sira = {c: j for j, c in enumerate(eo)}
            s = lambda p: (sira.get(str(p["code"]), 99), -p["macSayisi"])
            tk = {k: sum(x[k] for x in top.values()) for k in ALAN}; N = len(l)
            st.update(playersTotal=sorted(T, key=s), playersAverage=sorted(O, key=s), macSayisiTakim=N)
            for k, y in ALAN.items():
                st["teamTotal"][y + "Toplam"] = str(tk[k]); st["teamAverage"][y + "Ortalama"] = f"{tk[k] / N:.2f}"
            g = sum(int(t["skor"]) > y for t, y in l); a = sum(int(t["skor"]) for t, _ in l); y = sum(y for _, y in l)
            derece.append({"takimIslemId": pid[ad], "takimAdi": ad, "o": N, "g": g, "m": N - g, "a": a, "y": y, "puan": N + g})
            ham_yol(yol).write_text(json.dumps(eski, ensure_ascii=False), encoding="utf-8")
        print(lig, "oynanan maç", min(map(len, oyn.values())), "-", max(map(len, oyn.values())), "| eldeki TBF listesinde olmayan:", yeni, flush=True)
        if SINA:
            print("  tutmayan oyuncu", len(fark), *fark[:12], sep="\n   ", flush=True)
            continue
        # sıra: uygulamanın puan durumundaki (ikili averajlı) sıra aynı maç sayısındaysa o, değilse galibiyet oranı ve averaj
        uyg = {r["ad"].strip(): r for r in json.loads((KOK.parent.parent / "pota-alti-app/site/data" / lig / "tablo.json").read_text(encoding="utf-8"))}
        ayni = all(r["takimAdi"] in uyg and (uyg[r["takimAdi"]]["o"], uyg[r["takimAdi"]]["g"]) == (r["o"], r["g"]) for r in derece)
        derece.sort(key=lambda r: uyg[r["takimAdi"]]["sira"] if ayni else (-r["g"] / r["o"], -(r["a"] - r["y"])))
        for j, r in enumerate(derece):
            r["sira"] = j + 1
        yol = f"/League/get-standings-table?LeagueId={fid}&SeasonId={sid}&prefix={lig}"
        d = ham(yol); d["yanit"]["data"] = [{"grup": "", "standings": derece}]
        ham_yol(yol).write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
        print("  sıra kaynağı:", "uygulamanın puan durumu" if ayni else "galibiyet oranı + averaj", [(r["takimAdi"][:12], f"{r['g']}-{r['m']}") for r in derece[:4]], flush=True)


if __name__ == "__main__":
    main()
