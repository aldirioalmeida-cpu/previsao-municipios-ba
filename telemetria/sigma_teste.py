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
    """O que é cada acumulado? Compara com a soma da coluna 20 em cada janela, e o aumento de cada acumulado de uma hora para a outra com a coluna 20."""
    R = {}
    for i in range(n):
        h = H - dt.timedelta(hours=i)
        for la, lo, k, q, p in le(rede, h):
            if len(p) > 30 and q - h < dt.timedelta(hours=1) and h - q <= dt.timedelta(hours=1):
                R.setdefault(k, {})[h] = [num(x) for x in p[20:26]]
    print(f"{rede}: {len(R)} estações em {n} horas")
    jan = {f"{j}h": (lambda h, j=j: j) for j in (1, 2, 3, 6, 9, 10, 12, 15, 18, 20, 23, 24)}
    jan["desde 0h"], jan["desde 21h"], jan["desde 9h"] = (lambda h: h.hour + 1), (lambda h: (h.hour - 21) % 24 + 1), (lambda h: (h.hour - 9) % 24 + 1)
    for c in range(1, 6):
        res = []
        for nome, f in jan.items():
            ok = tot = 0
            for ds in R.values():
                s = [ds.get(H - dt.timedelta(hours=i)) for i in range(f(H))]
                if f(H) > n or any(x is None or x[0] is None for x in s) or s[0][c] is None or max(s[0][c], sum(x[0] for x in s)) < 1:
                    continue
                tot += 1; ok += abs(s[0][c] - sum(x[0] for x in s)) <= max(.4, .1 * s[0][c])
            if tot:
                res.append((ok / tot, f"{nome}: {ok} de {tot}"))
        print(f"  coluna {20 + c}, as 4 janelas que mais batem:", " | ".join(x for _, x in sorted(res, reverse=True)[:4]))
        pares = [(ds[h], ds[h - dt.timedelta(hours=1)], h.hour) for ds in R.values() for h in ds if h - dt.timedelta(hours=1) in ds]
        g = [(a[c] - b[c], a[0], hh) for a, b, hh in pares if None not in (a[c], b[c], a[0])]
        ch = [(d, a) for d, a, _ in g if a >= 1 and d >= 0]
        su = [(d, a) for d, a, _ in g if d >= 1]
        cai = collections.Counter(hh for d, _, hh in g if d < -.05)
        print(f"     quando a coluna 20 tem 1 mm ou mais ({len(ch)}), o aumento bate em {sum(abs(d - a) <= max(.4, .1 * a) for d, a in ch)}; quando sobe 1 mm ou mais ({len(su)}), a coluna 20 bate em {sum(abs(d - a) <= max(.4, .1 * d) for d, a in su)} e está zerada em {sum(a == 0 for _, a in su)}")
        print("     diminui nas horas:", dict(sorted(cai.items())))
    return R

def main():
    try:
        rp = urllib.robotparser.RobotFileParser(); rp.parse(pega(BASE + "/robots.txt").splitlines())
        if not rp.can_fetch(ROBO, BASE + "/nowcasting/"):
            print("RESULTADO: o robots.txt não permite; parei aqui."); return
        agora = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None) - dt.timedelta(hours=3)
        H = (agora - dt.timedelta(hours=1)).replace(minute=0, second=0, microsecond=0)
        for rede in ("inmet", "davis", "wu"):
            chuva(rede, H, 25)
    except urllib.error.HTTPError as e:
        print("resposta:", e.code, "| RESULTADO: recusado; parei aqui."); return
    print("RESULTADO: sonda completa.")


if __name__ == "__main__":
    main()
