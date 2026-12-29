"""Conta as estações abertas da Windy (stations.windy.com, licença Open) dentro da Bahia. Roda só à mão (windy-conta.yml) e não grava dados.

O registro do GitHub é público: aqui só saem contagens por município, tipo e variável, nunca nome, dono, código ou posição da estação.
A chave vem do segredo WINDY_KEY e vai no cabeçalho, para não aparecer em endereço nem em mensagem de erro."""
import collections, json, math, os, statistics, sys, time, urllib.error, urllib.request

BASE = os.environ.get("WINDY_BASE", "https://stations.windy.com/api/v2/opendata/station")
CHAVE = os.environ.get("WINDY_KEY", "").strip()
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
PAUSA = float(os.environ.get("WINDY_PAUSA", "0.4"))


def pega(url, tent=3):
    for i in range(tent):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"windy-api-key": CHAVE, "Accept": "application/json", "User-Agent": "painel-tempo/1.0"}), timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (401, 403, 404) or i == tent - 1:
                raise
        except Exception:  # noqa
            if i == tent - 1:
                raise
        time.sleep(5 * (i + 1))


def dentro(x, y, anel):
    d = False; j = len(anel) - 1
    for i in range(len(anel)):
        (xi, yi), (xj, yj) = anel[i][:2], anel[j][:2]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            d = not d
        j = i
    return d


def carrega_mun():
    M = []
    for f in json.load(open(os.path.join(RAIZ, "extremos", "municipios_ba.geojson"), encoding="utf-8"))["features"]:
        p, g = f["properties"], f["geometry"]
        nome = next((p[k] for k in ("nome", "NM_MUN", "name", "n") if p.get(k)), "?")
        for pol in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]):
            xs, ys = [c[0] for c in pol[0]], [c[1] for c in pol[0]]
            M.append((nome, min(xs), max(xs), min(ys), max(ys), pol))
    return M


def municipio(M, lon, lat):
    for nome, x0, x1, y0, y1, pol in M:
        if x0 <= lon <= x1 and y0 <= lat <= y1 and dentro(lon, lat, pol[0]) and not any(dentro(lon, lat, h) for h in pol[1:]):
            return nome
    return None


def km(a, b):
    return 111.2 * math.hypot(a[0] - b[0], (a[1] - b[1]) * math.cos(math.radians((a[0] + b[0]) / 2)))


def nossas():
    u = f"https://raw.githubusercontent.com/{os.environ.get('GITHUB_REPOSITORY', 'aldirioalmeida-cpu/previsao-municipios-ba')}/dados-tempo/telemetria/tempo/agora.json"
    with urllib.request.urlopen(u, timeout=60) as r:
        cad = json.load(r)["cad"]
    return [(c["lat"], c["lon"]) for c in cad.values() if c.get("lat") is not None and c.get("rede") in ("INEMA", "INMET", "AEROPORTO") and not c.get("fechada") and not c.get("conv")]


def main():
    if not CHAVE:
        sys.exit("Falta o segredo WINDY_KEY.")
    M = carrega_mun()
    # conferência: o catálogo inteiro (ligadas e desligadas), para saber se um zero na Bahia é zero mesmo
    for st in ("online", "offline"):
        P, pg, n = [], 0, 1
        while pg < n and pg < 400:
            j = pega(f"{BASE}?status={st}&page={pg}"); n = int(j["pagination"]["totalPages"]) + 1; P += j["data"]; pg += 1; time.sleep(PAUSA)   # totalPages é o número da última página, contando do zero
            if not j["data"]:
                break
        C = [(float(e["lat"]), float(e["lon"])) for e in P if e.get("lat") is not None and e.get("lon") is not None]
        print(st, "| lidas:", len(P), "de", j["pagination"]["totalItems"], "| com posição:", len(C), "| América do Sul (caixa):", sum(-56 < a < 13 and -82 < o < -34 for a, o in C),
              "| caixa do Brasil:", sum(-34 < a < 5.5 and -74 < o < -34 for a, o in C), "| dentro da Bahia:", sum(bool(municipio(M, o, a)) for a, o in C),
              "| a mais próxima de Salvador, km:", round(min((km(c, (-12.97, -38.5)) for c in C), default=-1)),
              "| última leitura das da Bahia, por ano:", dict(collections.Counter(str(e.get("last_observation_time") or "nunca")[:4] for e in P if e.get("lat") is not None and e.get("lon") is not None and municipio(M, float(e["lon"]), float(e["lat"])))))
    L, pag, tot = [], 0, 1
    while pag < tot and pag < 400:
        j = pega(f"{BASE}?status=online&page={pag}")
        tot = int(j["pagination"]["totalPages"]) + 1
        if pag == 0:
            print("catálogo:", j["pagination"]["totalItems"], "estações ligadas no mundo,", tot, "páginas")
        L += [(float(e["lat"]), float(e["lon"]), str(e["id"]), str(e.get("station_type") or "não informado"), bool(e.get("operator_text") or e.get("operator_url")))
              for e in j["data"] if e.get("lat") is not None and e.get("lon") is not None and -18.6 < float(e["lat"]) < -8.3 and -46.8 < float(e["lon"]) < -37.0]
        pag += 1; time.sleep(PAUSA)
    B = [(e, m) for e in L for m in [municipio(M, e[1], e[0])] if m]
    print("na caixa em volta da Bahia:", len(L), "| dentro da Bahia:", len(B))
    if not B:
        return
    print("por município:", dict(collections.Counter(m for _, m in B).most_common()))
    print("com crédito pedido ou informado pelo dono:", sum(e[4] for e, _ in B))
    V, novas, falhas, meds, tipos = collections.Counter(), collections.Counter(), 0, [], collections.Counter()
    try:
        N = nossas()
    except Exception as e:  # noqa
        N = []; print("sem a lista das nossas estações:", type(e).__name__)
    agora = time.time()
    for e, m in B[:300]:
        try:
            d = pega(f"{BASE}/{e[2]}/observation?fromTs={int(agora - 86400)}")["data"]
        except Exception as x:  # noqa
            falhas += 1; print("leitura falhou:", type(x).__name__, getattr(x, "code", "")); time.sleep(PAUSA); continue
        ts = d.get("ts") or []
        rec = [i for i, t in enumerate(ts) if agora - t / (1000 if t > 1e11 else 1) <= 10800]
        if rec:
            V["com leitura nas últimas 3 h"] += 1
        for v in ("temp", "rh", "wind", "wind_gust", "pressure", "precip_1h", "solar_radiation"):
            x = d.get(v) or []
            if any(i < len(x) and x[i] is not None for i in rec):
                V[v] += 1
        t = [y for y in (d.get("temp") or []) if y is not None]
        if t:
            t = [y - 273.15 if y > 150 else y for y in t]; meds.append((max(t), min(t)))
            tipos["Davis" if "davis" in e[3].lower() else "outra marca"] += 1
        if N and any(i < len(d.get("temp") or []) and d["temp"][i] is not None for i in rec):
            k = min(km((e[0], e[1]), n) for n in N)
            novas["a mais de 20 km das nossas" if k > 20 else "de 5 a 20 km" if k > 5 else "a menos de 5 km"] += 1
        time.sleep(PAUSA)
    print("variáveis com valor nas últimas 3 h:", dict(V), "| leituras que falharam:", falhas)
    print("marcas:", dict(tipos)); print("com temperatura, distância até a nossa mais próxima:", dict(novas))
    if meds:
        print("máximas de 24 h: mediana %.1f, menor %.1f, maior %.1f °C" % (statistics.median(a for a, _ in meds), min(a for a, _ in meds), max(a for a, _ in meds)))
        print("mínimas de 24 h: mediana %.1f, menor %.1f, maior %.1f °C" % (statistics.median(b for _, b in meds), min(b for _, b in meds), max(b for _, b in meds)))
        print("com máxima fora de 15 a 43 °C:", sum(not 15 <= a <= 43 for a, _ in meds))


if __name__ == "__main__":
    main()
