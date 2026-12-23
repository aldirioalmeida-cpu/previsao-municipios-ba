"""
Painel agrometeorológico da Bahia — gera agro.json para os 417 municípios (sede), 7 dias.

Fonte: Open-Meteo (melhor modelo disponível para cada variável), fuso America/Bahia.
  - Evapotranspiração de referência (ET0 FAO-56) diária, mm
  - Chuva diária prevista, mm  ->  balanço hídrico = chuva - ET0
  - Umidade do solo 0-7 cm e 7-28 cm (m³/m³), média do dia
  - Pulverização, hora a hora nas 24 h do dia:
      hora boa = sem chuva na hora (< 0,1 mm) nem nas 4 seguintes (< 0,5 mm no total), vento a 2 m de 3 a 10 km/h,
      umidade >= 55%, temperatura <= 30 °C e sem inversão térmica (ar a 80 m mais quente que a 2 m em 0,5 °C ou mais)
      0 Favorável (>= 4 h boas) | 1 Razoável (2-3 h) | 2 Desfavorável (1 h) | 3 Crítico (nenhuma)
      e a maior janela contínua de horas boas (ex.: "03h–07h"). "pv": uma letra por hora com o motivo.
  - Calor no rebanho: índice de temperatura e umidade, ITU = (1,8 T + 32) - (0,55 - 0,0055 UR)(1,8 T - 26)
      classes: 0 conforto (< 75) | 1 alerta (75-78) | 2 perigo (79-83) | 3 emergência (>= 84)
Só biblioteca padrão do Python.
"""
import csv, json, os, sys, time, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone

PASTA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARQ_MUN = os.path.join(PASTA, "dados", "municipios_ba.csv")
URL = "https://api.open-meteo.com/v1/forecast"
DIAS = 7
LOTE = 100
FUSO = timezone(timedelta(hours=-3))
DIARIAS = ["et0_fao_evapotranspiration", "precipitation_sum", "temperature_2m_max", "temperature_2m_min"]


def normaliza(s):
    import unicodedata
    s = unicodedata.normalize("NFD", str(s)).encode("ascii", "ignore").decode().upper()
    return " ".join("".join(c if c.isalnum() else " " for c in s).split())


def climatologia():
    """Do monitoramento da chuva (CHIRPS, mesmo repositório): normal mensal 1991–2020 de cada município (mm)
    e dias seguidos sem chuva (< 1 mm) até o último dia observado. Sem os arquivos, devolve vazio."""
    nm, seco, ate = {}, {}, None
    try:
        with open(os.path.join(PASTA, "chuva", "mensal.json"), encoding="utf-8") as f:
            men = json.load(f)
        y0, m0 = int(men["inicio"][:4]), int(men["inicio"][5:7]) - 1
        for i, nome in enumerate(men["mun"]):
            serie, out = men["v"][i], []
            for mes in range(12):
                vals = []
                for y in range(1991, 2021):
                    j = (y - y0) * 12 + (mes - m0)
                    if 0 <= j < len(serie) and serie[j] is not None:
                        vals.append(serie[j])
                out.append(round(sum(vals) / len(vals), 1) if len(vals) >= 20 else None)
            nm[normaliza(nome)] = out
    except Exception as e:  # noqa
        print("  sem normais mensais:", e, file=sys.stderr)
    try:
        with open(os.path.join(PASTA, "chuva", "diario.json"), encoding="utf-8") as f:
            dia = json.load(f)
        L = max(j for j, t in enumerate(dia["tipo"]) if t != "-")
        ate = (datetime.strptime(dia["inicio"], "%Y-%m-%d") + timedelta(days=L)).strftime("%Y-%m-%d")
        for i, nome in enumerate(dia["mun"]):
            n = 0
            for j in range(L, -1, -1):
                v = dia["v"][i][j]
                if v is not None and v < 1:
                    n += 1
                else:
                    break
            seco[normaliza(nome)] = n
    except Exception as e:  # noqa
        print("  sem chuva diária observada:", e, file=sys.stderr)
    return nm, seco, ate


def dias_secos(muns, seco, seco_ate, hoje):
    """Dias seguidos sem chuva (< 1 mm) até ontem, contados de trás para a frente. O CHIRPS atrasa cerca de uma semana: os dias
    entre o último dele e ontem vêm da mediana das estações do município (rede do INEMA/SEIA e parceiros, ramo estacoes-dados)
    e, onde não há estação com dado no dia, da análise do Open-Meteo. Devolve {município: (dias, "e" ou "m")} e a data final."""
    ontem = hoje - timedelta(days=1)
    if not seco_ate:
        return {}, None
    ini = datetime.strptime(seco_ate, "%Y-%m-%d").date() + timedelta(days=1)
    dias = [ini + timedelta(days=k) for k in range((ontem - ini).days + 1)]
    if len(dias) > 20:
        print("  dias secos: CHIRPS parado há mais de 20 dias; sem a contagem até ontem", file=sys.stderr)
        return {}, None
    est = {}                                     # {município: {dia: [mm, ...]}}
    raw = "https://raw.githubusercontent.com/%s/estacoes-dados/estacoes/" % os.environ.get("GITHUB_REPOSITORY", "aldirioalmeida-cpu/previsao-municipios-ba")

    def pega(url):
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "inema-agro/1.0 (github actions)"}), timeout=120) as r:
            return json.load(r)
    try:
        cad = {e["c"]: normaliza(e.get("mun")) for e in pega(raw + "estacoes.json")}
        for ano in sorted({d.year for d in dias}):
            for c, v in pega(raw + f"diario/{ano}.json")["est"].items():
                for d in dias:
                    j = d.timetuple().tm_yday - 1
                    if d.year == ano and c in cad and j < len(v) and v[j] is not None:
                        est.setdefault(cad[c], {}).setdefault(d, []).append(v[j])
    except Exception as e:  # noqa
        print("  dias secos: sem as estações:", e, file=sys.stderr)
    mod = {}                                     # {município: {dia: mm}} do modelo, só para quem não tem estação em algum dos dias
    falta = [m for m in muns if any(not (est.get(normaliza(m[0])) or {}).get(d) for d in dias)]
    try:
        for i in range(0, len(falta), LOTE):
            lote = falta[i:i + LOTE]
            q = {"latitude": ",".join(f"{m[1]:.4f}" for m in lote), "longitude": ",".join(f"{m[2]:.4f}" for m in lote),
                 "daily": "precipitation_sum", "timezone": "America/Bahia", "past_days": len(dias) + 1, "forecast_days": 1}
            r = pega(URL + "?" + urllib.parse.urlencode(q))
            for (nome, _la, _lo), x in zip(lote, r if isinstance(r, list) else [r]):
                mod[normaliza(nome)] = {datetime.strptime(t, "%Y-%m-%d").date(): v for t, v in zip(x["daily"]["time"], x["daily"]["precipitation_sum"])}
            time.sleep(5)
    except Exception as e:  # noqa
        print("  dias secos: sem o modelo:", e, file=sys.stderr)
    out = {}
    for nome, _la, _lo in muns:
        k = normaliza(nome); n = ne = 0; seca = True
        for d in reversed(dias):
            xs = sorted((est.get(k) or {}).get(d) or [])
            v = (xs[len(xs) // 2] + xs[(len(xs) - 1) // 2]) / 2 if xs else (mod.get(k) or {}).get(d)
            if v is None:
                n = None; break                  # dia sem nenhuma fonte: não inventa a sequência
            if v >= 1:
                seca = False; break
            n += 1; ne += bool(xs)
        if n is None or (seca and k not in seco):
            continue
        out[k] = (n + (seco[k] if seca else 0), "e" if ne * 2 >= max(1, len(dias)) else "m")
    print(f"  dias secos até {ontem}: {len(out)} municípios, {sum(1 for x in out.values() if x[1] == 'e')} com estações")
    return out, ontem.isoformat()


HORARIAS = ["temperature_2m", "temperature_80m", "relative_humidity_2m", "wind_speed_10m", "precipitation", "soil_moisture_0_to_7cm", "soil_moisture_7_to_28cm"]


def baixar(lote, tentativas=4):
    q = {"latitude": ",".join(f"{m[1]:.4f}" for m in lote), "longitude": ",".join(f"{m[2]:.4f}" for m in lote),
         "daily": ",".join(DIARIAS), "hourly": ",".join(HORARIAS), "timezone": "America/Bahia", "forecast_days": DIAS}
    url = URL + "?" + urllib.parse.urlencode(q)
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "inema-agro/1.0 (github actions)"})
            with urllib.request.urlopen(req, timeout=120) as r:
                d = json.load(r)
            d = d if isinstance(d, list) else [d]
            if len(d) != len(lote):
                raise RuntimeError(f"esperava {len(lote)} pontos, recebi {len(d)}")
            return d
        except Exception as e:  # noqa
            print(f"  erro ({e}); nova tentativa", file=sys.stderr)
            time.sleep(15 * (i + 1))
    raise RuntimeError("Open-Meteo não respondeu")


def r1(v):
    return None if v is None else round(v, 1)


V2 = 0.748   # vento a 2 m = 0,748 x vento a 10 m (FAO-56, eq. 47)


def pulveriza(h):
    """Uma letra por hora: "." boa | "c" chuva na hora ou nas 4 seguintes | "i" inversão térmica | "v" vento forte | "f" vento fraco
    | "s" ar seco ou quente | "-" sem dado. Quando há mais de um motivo, vale o primeiro desta ordem."""
    T, U, V, P = h["temperature_2m"], h["relative_humidity_2m"], h["wind_speed_10m"], h["precipitation"]
    A = h.get("temperature_80m") or [None] * len(T)
    out = []
    for i in range(len(T)):
        if None in (T[i], U[i], V[i], P[i]):
            out.append("-"); continue
        v = V[i] * V2
        noite = i % 24 >= 18 or i % 24 < 6
        if P[i] >= 0.1 or sum(x or 0 for x in P[i + 1:i + 5]) >= 0.5:
            c = "c"
        elif (A[i] - T[i] >= 0.5) if A[i] is not None else noite:   # sem a temperatura a 80 m, a noite não conta como hora boa
            c = "i"
        elif v > 10:
            c = "v"
        elif v < 3:
            c = "f"
        elif U[i] < 55 or T[i] > 30:
            c = "s"
        else:
            c = "."
        out.append(c)
    return "".join(out)


def manejo(cod):
    """Classe, número de horas boas e maior janela contínua das 24 h de um dia (cod = as letras do dia)."""
    if len(cod) < 24 or cod.count("-") > 3:
        return None, 0, None
    n = cod.count(".")
    classe = 0 if n >= 4 else 1 if n >= 2 else 2 if n == 1 else 3
    melhor, ini, atual = 0, None, 0
    for j, c in enumerate(cod):
        atual = atual + 1 if c == "." else 0
        if atual > melhor:
            melhor, ini = atual, j - atual + 1
    return classe, n, f"{ini:02d}h–{ini + melhor:02d}h" if melhor else None


def itu(h):
    """Índice de temperatura e umidade de cada hora."""
    return [None if t is None or u is None else (1.8 * t + 32) - (0.55 - 0.0055 * u) * (1.8 * t - 26)
            for t, u in zip(h["temperature_2m"], h["relative_humidity_2m"])]


def classe_itu(x):
    x = round(x)
    return 0 if x < 75 else 1 if x < 79 else 2 if x < 84 else 3


def media(lst):
    v = [x for x in lst if x is not None]
    return round(sum(v) / len(v), 3) if v else None


def main():
    with open(ARQ_MUN, encoding="utf-8") as f:
        muns = [(r["nome"], float(r["latitude"]), float(r["longitude"])) for r in csv.DictReader(f)]
    saida, datas = {}, None
    nm, seco, seco_ate = climatologia()
    seco_o, obs_ate = dias_secos(muns, seco, seco_ate, datetime.now(FUSO).date())
    for i in range(0, len(muns), LOTE):
        lote = muns[i:i + LOTE]
        print(f"Baixando {i + 1}-{i + len(lote)}...", flush=True)
        for (nome, la, lo), r in zip(lote, baixar(lote)):
            d, h = r["daily"], r["hourly"]
            datas = datas or d["time"]
            m = {"et0": [], "chuva": [], "bal": [], "sm1": [], "sm2": [], "man": [], "horas": [], "jan": [],
                 "tmax": [r1(x) for x in d.get("temperature_2m_max", [])], "tmin": [r1(x) for x in d.get("temperature_2m_min", [])],
                 "c": [round(la, 4), round(lo, 4)]}
            k_n = normaliza(nome)
            if k_n in nm:
                m["nm"] = nm[k_n]
            if k_n in seco:
                m["seco"] = seco[k_n]
            if k_n in seco_o:
                m["seco_o"], m["seco_f"] = seco_o[k_n]
            pv, tu = pulveriza(h), itu(h)
            m["pv"] = pv
            m["ic"] = "".join("-" if x is None else str(classe_itu(x)) for x in tu)
            m["it"], m["ih"], m["ia"] = [], [], []         # ITU máximo, horas em perigo ou emergência, horas de alívio (ITU até 72)
            for k in range(len(d["time"])):
                q = [x for x in tu[k * 24:(k + 1) * 24] if x is not None]
                bom = len(q) >= 21
                m["it"].append(round(max(q)) if bom else None)
                m["ih"].append(sum(round(x) >= 79 for x in q) if bom else None)
                m["ia"].append(sum(round(x) <= 72 for x in q) if bom else None)
                et0, ch = d["et0_fao_evapotranspiration"][k], d["precipitation_sum"][k]
                m["et0"].append(r1(et0)); m["chuva"].append(r1(max(0.0, ch)) if ch is not None else None)
                m["bal"].append(r1(ch - et0) if ch is not None and et0 is not None else None)
                m["sm1"].append(media(h["soil_moisture_0_to_7cm"][k * 24:(k + 1) * 24]))
                m["sm2"].append(media(h["soil_moisture_7_to_28cm"][k * 24:(k + 1) * 24]))
                c, n, jan = manejo(pv[k * 24:(k + 1) * 24])
                m["man"].append(c); m["horas"].append(n); m["jan"].append(jan)
            saida[nome] = m
        time.sleep(20)
    if len(saida) != len(muns):
        raise SystemExit(f"incompleto: {len(saida)} de {len(muns)}")
    doc = {"gerado_em": datetime.now(FUSO).isoformat(timespec="minutes"), "datas": datas,
           "fonte": "Open-Meteo (melhor modelo disponível), na sede de cada município",
           "regra_manejo": "Hora boa (24 h): sem chuva na hora nem nas 4 seguintes, vento a 2 m de 3 a 10 km/h, umidade ≥ 55%, "
                           "temperatura ≤ 30 °C e sem inversão térmica. "
                           "Favorável: 4 h ou mais; Razoável: 2–3 h; Desfavorável: 1 h; Crítico: nenhuma.",
           "seco_ate": seco_ate, "obs_ate": obs_ate,
           "municipios": saida}
    destino = os.path.join(PASTA, "agro.json")
    with open(destino + ".tmp", "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(destino + ".tmp", destino)
    print(f"OK: agro.json ({os.path.getsize(destino) // 1024} KB, {len(saida)} municípios, {datas[0]} a {datas[-1]})")


if __name__ == "__main__":
    main()
