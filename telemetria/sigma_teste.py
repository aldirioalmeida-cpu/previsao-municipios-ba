"""Sonda da Sigma, só à mão (sigma-teste.yml): confere o acesso e o significado das colunas, que vêm sem título. Não grava dados.

Roda no servidor de São Paulo, identifica-se como robô, respeita o robots.txt e para na primeira recusa.
O registro do GitHub é público: saem só contagens e medianas, nunca posição, nome ou código de estação, nem o corpo de uma resposta de erro."""
import collections, datetime as dt, json, os, statistics, sys, time, urllib.error, urllib.request, urllib.robotparser

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from windy_conta import carrega_mun, km, municipio

BASE = os.environ.get("SIGMA_BASE", "https://sigmameteorologia.com")
PAUSA = float(os.environ.get("SIGMA_PAUSA", "1.5"))
REPO = os.environ.get("GITHUB_REPOSITORY", "aldirioalmeida-cpu/previsao-municipios-ba")
ROBO = "painel-tempo/1.0"
PART = ("davis", "wu", "ambient_weather", "wsclima", "weather_flow")


def pega(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": ROBO}), timeout=60) as r:
        return r.read(20_000_000).decode("utf-8", "replace")


def num(x):
    try:
        v = float(x)
    except ValueError:
        return None
    return v if v > -900 else None


def le(rede, h):
    """[(lat, lon, id, hora da leitura, colunas)] do arquivo da hora h (hora da Bahia)."""
    time.sleep(PAUSA); out = []
    for l in pega(f"{BASE}/nowcasting/?station_source={rede}&station_path={h:%Y-%m-%d}%2F{h:%H}00.txt").splitlines():
        p = l.split()
        try:
            out.append((float(p[0]), float(p[1]), p[2], dt.datetime.strptime(p[3], "%Y-%m-%d_%H:%M"), p))
        except (ValueError, IndexError):
            continue
    return out


def med(v):
    return round(statistics.median(v), 2) if v else None


def chuva(rede, H, n):
    """Em que janela a soma da coluna base bate com cada coluna? Mostra a parte das estações com chuva em que bate."""
    R = {}
    for i in range(n):
        for la, lo, k, q, p in le(rede, H - dt.timedelta(hours=i)):
            R.setdefault(k, {})[q.replace(minute=0)] = p
    print(f"{rede}: {len(R)} estações em {n} horas")
    for b in (20, 21):
        for c in range(21, 26):
            res = {}
            for j in (1, 2, 3, 6, 12, 24):
                if j > n:
                    continue
                ok = tot = 0
                for ds in R.values():
                    for q0 in sorted(ds)[-3:]:
                        q = [ds.get(q0 - dt.timedelta(hours=i)) for i in range(j)]
                        if any(x is None or len(x) < 31 for x in q):
                            continue
                        s, a = [num(x[b]) for x in q], num(q[0][c])
                        if a is None or any(x is None for x in s) or max(a, sum(s)) < 1:
                            continue
                        tot += 1; ok += abs(a - sum(s)) <= max(.3, .1 * a)
                if tot:
                    res[f"{j}h"] = f"{round(100 * ok / tot)}% de {tot}"
            print(f"  coluna {c} x soma da coluna {b}:", res)
    return R


def main():
    try:
        rp = urllib.robotparser.RobotFileParser(); rp.parse(pega(BASE + "/robots.txt").splitlines())
        if not rp.can_fetch(ROBO, BASE + "/nowcasting/"):
            print("RESULTADO: o robots.txt não permite; parei aqui."); return
        agora = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None) - dt.timedelta(hours=3)
        H = (agora - dt.timedelta(hours=1)).replace(minute=0, second=0, microsecond=0)
        I = chuva("inmet", H, 25)
        with urllib.request.urlopen(f"https://raw.githubusercontent.com/{REPO}/dados-chuva24/telemetria/chuva24/chuva24.json", timeout=60) as r:
            N = json.load(r)
        for c in range(20, 26):                                  # a coluna da hora, contra a chuva do INMET que já temos (hora final em UTC)
            for desl in (-1, 0, 1):
                ok = tot = 0
                for k, ds in I.items():
                    e = N["est"].get(k)
                    for q, p in ds.items() if e else ():
                        s = (q + dt.timedelta(hours=3 + desl)).strftime("%Y%m%d%H")
                        a = num(p[c]) if len(p) > c else None; b = e["h"][N["horas"].index(s)] if s in N["horas"] else None
                        if a is not None and b is not None and max(a, b) >= .4:
                            tot += 1; ok += abs(a - b) <= .25
                print(f"INMET nosso x coluna {c}, deslocamento {desl} h: {ok} de {tot}")
        D = chuva("davis", H, 7)
        M = carrega_mun(); mun, P = {}, []
        for rede in PART:
            for la, lo, k, q, p in le(rede, H):
                m = municipio(M, lo, la) if -18.6 < la < -8.3 and -46.8 < lo < -37.0 else None
                if m:
                    P.append((la, lo, rede, q, p)); mun[m] = mun.get(m, 0) + 1
        print("particulares na Bahia:", len(P), "| municípios:", len(mun), "| por rede:", dict(collections.Counter(x[2] for x in P)))
        print("  tamanho das linhas:", dict(collections.Counter(len(x[4]) for x in P)))
        print("  idade da leitura no fim da hora, min: mediana", med([(H + dt.timedelta(hours=1) - x[3]).total_seconds() / 60 for x in P]), "| mais de 60:", sum((H + dt.timedelta(hours=1) - x[3]).total_seconds() > 3600 for x in P))
        for c, n in ((4, "temp"), (7, "umidade"), (16, "vento"), (17, "direção"), (18, "rajada"), (20, "c20"), (21, "c21"), (22, "c22"), (23, "c23"), (24, "c24"), (25, "c25"), (26, "máx. do dia"), (27, "mín. do dia"), (29, "umid. mín."), (30, "rajada do dia")):
            v = [y for y in (num(x[4][c]) for x in P if len(x[4]) > c) if y is not None]
            print(f"  {n}: {len(v)} com valor | menor {min(v, default=None)} | mediana {med(v)} | maior {max(v, default=None)}")
        perto = [(a, b) for i, a in enumerate(P) for b in P[i + 1:] if km(a[:2], b[:2]) < .3]
        print("pares a menos de 300 m:", len(perto), "| em redes diferentes:", sum(a[2] != b[2] for a, b in perto), "| mesma temperatura (0,5 °C):", sum(None not in (num(a[4][4]), num(b[4][4])) and abs(num(a[4][4]) - num(b[4][4])) <= .5 for a, b in perto))
        for h in (0, 1, 6):                                      # a máxima do dia zera à meia-noite daqui?
            L = le("davis", H.replace(hour=h) if H.hour >= h else H.replace(hour=h) - dt.timedelta(days=1)); z = [(num(p[26]) - num(p[4])) for *_, p in L if len(p) > 30 and num(p[26]) is not None and num(p[4]) is not None and num(p[26]) < 60]
            f = [num(p[25]) for *_, p in L if len(p) > 30 and num(p[25]) is not None]
            print(f"Davis às {h}h59: máxima do dia menos temperatura: mediana {med(z)} | acima de 5 °C: {sum(x > 5 for x in z)} de {len(z)} | coluna 25 acima de zero: {sum(x > 0 for x in f)} de {len(f)}")
    except urllib.error.HTTPError as e:
        print("resposta:", e.code, "| RESULTADO: recusado; parei aqui."); return
    print("RESULTADO: sonda completa.")


if __name__ == "__main__":
    main()
