"""
Verifica se já saiu uma rodada (00Z ou 12Z) mais nova que a dos mapas publicados, completa nos três modelos.

Usa a mesma regra do gerar_mapas.py: a rodada está "disponível" num modelo quando já existe o último passo
de que os mapas precisam (5 dias locais completos). Só biblioteca padrão; termina em segundos.

Saída (para o $GITHUB_OUTPUT do workflow):
  rodar=true|false
Também roda quando a rodada publicada ficou sem os acumulados de 10 e 15 dias (os arquivos finais do GFS e do ECMWF saem
cerca de 1 h depois dos 5 dias) e eles já estão disponíveis. O gerar_mapas.py importa daqui passo_longo e longo_disponivel.
Uso: python rodada_nova.py [--publicada AAAA-MM-DDTHHZ]   (sem --publicada, lê o info.json do ramo "mapas")
"""
import argparse, datetime as dt, json, sys, urllib.request

REPO = "aldirioalmeida-cpu/previsao-municipios-ba"
UA = {"User-Agent": "inema-meteorologia-mapas/1.0 (github actions)"}
NDIAS = 5


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def existe(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA, method="HEAD"), timeout=30) as r:
            return r.status == 200
    except Exception:
        return False


def ultimo_passo(ciclo):
    primeiro = (3 - ciclo.hour) % 24 or 24          # 00h local (03 UTC) do 1º dia completo
    return primeiro + 24 * (NDIAS - 1) + 24


def disponivel(modelo, c):
    p = ultimo_passo(c)
    d, h, dh = c.strftime("%Y%m%d"), c.strftime("%H"), c.strftime("%Y%m%d%H")
    if modelo == "ecmwf":
        # os mesmos três servidores do gerar_mapas.py
        return any(existe(f"{b}/{d}/{h}z/ifs/0p25/oper/{d}{h}0000-{p}h-oper-fc.index")
                   for b in ("https://storage.googleapis.com/ecmwf-open-data", "https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com", "https://data.ecmwf.int/forecasts"))
    if modelo == "gfs":
        return existe(f"https://nomads.ncep.noaa.gov/pub/data/nccf/com/gfs/prod/gfs.{d}/{h}/atmos/gfs.t{h}z.pgrb2.0p25.f{p:03d}.idx")
    # estrutura do open data do DWD desde dez/2026 (a antiga .../icon/grib/HH/... foi desativada)
    base = "https://opendata.dwd.de/weather/nwp/v1/m/icon/p"
    r = c.strftime("%Y-%m-%dT%H") + "%3A00"
    return (existe(f"{base}/T_2M/r/{r}/s/PT{p:03d}H00M.grib2") and
            existe(f"{base}/CLAT/r/{r}/s/PT000H00M.grib2"))


def passo_longo(modelo, c, n):
    """Passo (h) que fecha n dias locais completos. Depois de 144 h o ECMWF só tem saídas de 6 em 6 h, até 360 h."""
    p = ((3 - c.hour) % 24 or 24) + 24 * n
    if modelo == "ecmwf":
        p = min(p if (p <= 144 or p % 6 == 0) else p + 3, 360)
    return p


def longo_disponivel(modelo, c, n=15):
    """O arquivo que fecha o acumulado de n dias já existe? (o ICON só vai a 7 dias)"""
    if modelo not in ("ecmwf", "gfs"):
        return False
    p = passo_longo(modelo, c, n); d, h, dh = c.strftime("%Y%m%d"), c.strftime("%H"), c.strftime("%Y%m%d%H")
    if modelo == "ecmwf":
        return any(existe(f"{b}/{d}/{h}z/ifs/0p25/oper/{dh}0000-{p}h-oper-fc.index")
                   for b in ("https://storage.googleapis.com/ecmwf-open-data", "https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com", "https://data.ecmwf.int/forecasts"))
    return existe(f"https://nomads.ncep.noaa.gov/pub/data/nccf/com/gfs/prod/gfs.{d}/{h}/atmos/gfs.t{h}z.pgrb2.0p25.f{p:03d}.idx")


def sem_longo():
    """Modelos cuja rodada publicada no dia a dia está sem o acumulado de 15 dias porque o arquivo ainda não existia.
    Se ele já existia e mesmo assim falhou (longo_havia), não insiste: senão o robô rodaria de hora em hora."""
    try:
        url = f"https://raw.githubusercontent.com/{REPO}/mapas/info.json"
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
            M = json.load(r).get("modelos") or {}
    except Exception as e:
        log("info.json publicado não lido:", e)
        return {}
    return {m: x["rodada"] for m, x in M.items() if m in ("ecmwf", "gfs") and x.get("rodada")
            and "15" not in (x.get("acumulados") or {}) and not x.get("longo_havia")}


def publicadas():
    """Rodada publicada de cada modelo (info.json do dia a dia e curto.json do curto prazo: vale a mais velha)."""
    pub = {}
    for arq in ("info.json", "curto.json"):
        try:
            url = f"https://raw.githubusercontent.com/{REPO}/mapas/{arq}"
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                for m, x in (json.load(r).get("modelos") or {}).items():
                    if x.get("rodada") and (m not in pub or x["rodada"] < pub[m]):
                        pub[m] = x["rodada"]
        except Exception as e:
            log(arq, "publicado não lido:", e)
    return pub


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--publicada")
    a = ap.parse_args()
    # Desde 16/12/2026: roda quando QUALQUER modelo tem rodada mais nova que a publicada dele (antes esperava os três).
    # Não fixa a rodada: cada trabalho escolhe a mais nova do seu modelo.
    pub = publicadas()
    if a.publicada:
        pub = {m: a.publicada for m in ("ecmwf", "gfs", "icon")}
    agora = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None, minute=0, second=0, microsecond=0)
    base = agora.replace(hour=12 if agora.hour >= 12 else 0)
    novos = []
    for m in ("ecmwf", "gfs", "icon"):
        p = dt.datetime.strptime(pub[m], "%Y-%m-%dT%HZ") if pub.get(m) else None
        for i in range(3):
            c = base - dt.timedelta(hours=12 * i)
            if p and c <= p:
                break
            if disponivel(m, c):
                novos.append(f"{m} {c:%d/%m %HZ}")
                break
    if not novos and not a.publicada:
        for m, r in sem_longo().items():
            c = dt.datetime.strptime(r, "%Y-%m-%dT%HZ")
            # rodada com mais de 14 h: a próxima já está chegando (e, se algo falhar sempre, não repete sem fim)
            if (agora - c).total_seconds() <= 14 * 3600 and longo_disponivel(m, c):
                novos.append(f"{m} {r} (faltavam os acumulados de 10 e 15 dias)")
    log("publicadas:", pub or "nenhuma", "| novas:", novos or "nenhuma")
    print("rodar=" + ("true" if novos else "false"))


if __name__ == "__main__":
    main()
