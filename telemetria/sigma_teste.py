"""Teste de acesso à Sigma a partir do servidor de São Paulo (o endereço que ela liberaria). Só à mão (sigma-teste.yml); não grava dados.

Identifica-se como robô, respeita o robots.txt e para na primeira recusa: não insiste nem se passa por navegador.
O registro do GitHub é público: saem só o código da resposta e contagens, nunca o corpo da resposta (pode trazer o IP) nem posição de estação."""
import datetime, os, sys, time, urllib.error, urllib.request, urllib.robotparser

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from windy_conta import carrega_mun, municipio

BASE = os.environ.get("SIGMA_BASE", "https://sigmameteorologia.com")
ROBO = "painel-tempo/1.0"


def pega(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": ROBO}), timeout=60) as r:
        return r.status, r.read(20_000_000).decode("utf-8", "replace")


def recusa(oque, e):
    print(oque, "| resposta:", getattr(e, "code", type(e).__name__), "| servidor:", (e.headers.get("Server") if getattr(e, "headers", None) else None) or "?",
          "| desafio de navegador:", (e.headers.get("cf-mitigated") if getattr(e, "headers", None) else None) or "não informado")
    print("RESULTADO: acesso não liberado; parei aqui.")


def main():
    try:
        rp = urllib.robotparser.RobotFileParser(); rp.parse(pega(BASE + "/robots.txt")[1].splitlines())
    except Exception as e:  # noqa
        return recusa("robots.txt", e)
    if not rp.can_fetch(ROBO, BASE + "/nowcasting/"):
        print("RESULTADO: o robots.txt não permite; parei aqui."); return
    print("robots.txt: permite o endereço das estações")
    h = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=3, minutes=20); M = carrega_mun()
    for rede in ("davis", "wu", "ambient_weather", "wsclima", "weather_flow"):
        time.sleep(2)
        try:
            st, t = pega(f"{BASE}/nowcasting/?station_source={rede}&station_path={h:%Y-%m-%d}%2F{h:%H}00.txt")
        except Exception as e:  # noqa
            return recusa(rede, e)
        n = b = 0
        for l in t.splitlines():
            p = l.split()
            try:
                la, lo = float(p[0]), float(p[1])
            except (ValueError, IndexError):
                continue
            n += 1; b += bool(-18.6 < la < -8.3 and -46.8 < lo < -37.0 and municipio(M, lo, la))
        print(rede, "| resposta:", st, "| estações:", n, "| na Bahia:", b)
    print("RESULTADO: acesso liberado.")


if __name__ == "__main__":
    main()
