"""Previsão hidrológica experimental do painel Rios — robô diário (workflow previsao-rios.yml).

O que faz, uma vez por dia (depois da rodada diária da GloFAS na Open-Meteo):
  1. GloFAS (Open-Meteo Flood API, uma chamada para todas as estações): posição da vazão prevista do modelo na
     climatologia do PRÓPRIO modelo (fluvio/previsao_clima.json) -> classe (muito abaixo ... muito acima),
     tendência de 1 a 3 e de 1 a 15 dias e seta de 16 a 30 dias. Nunca publica vazão do GloFAS nem converte em cota.
  2. Regressão montante->jusante (1 a 3 dias, coeficientes em fluvio/previsao_config.json) com as séries horárias
     do ramo fluvio-dados — a mesma conta que o painel faz no navegador de hora em hora. Aqui ela serve para
     GRAVAR a previsão emitida (historico.json) e conferir depois com o que foi medido.
  3. Placar dos últimos 90 dias (erro médio, erro da persistência, % dentro da faixa) por estação e antecedência.
Saída (pasta --saida): previsao.json e historico.json, publicados no ramo dados-previsao-rios por comum/publica_dados.sh.

uso: python fluvio/gerar_previsao.py --fluvio <pasta com fluvio/serie/*.json> --anterior <pasta com o
     previsao.json/historico.json anteriores> --saida <pasta>
     opções de teste: --om-arquivo <resposta salva da Open-Meteo>  --agora AAAA-MM-DDTHH:MM (UTC)
Código de saída: 0 ok; 3 = GloFAS indisponível (os arquivos são gravados com a rodada anterior; o workflow publica
e depois marca a execução como falha, para o disparador avisar).
"""
import argparse, json, math, os, sys, time, datetime as dt
import urllib.request, urllib.parse

AQUI = os.path.dirname(os.path.abspath(__file__))
OM_URL = "https://flood-api.open-meteo.com/v1/flood"
DIAS_HIST = 120          # o histórico guarda 120 dias (o placar usa 90)
DIAS_PLACAR = 90


def carrega(p, padrao=None):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return padrao


def grava(p, obj):
    os.makedirs(os.path.dirname(p) or ".", exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))


# ---------------------------------------------------------------- séries horárias (fluvio-dados/fluvio/serie/<cod>.json)
class Serie:
    """cota horária: t0 em hora local da Bahia (AAAA-MM-DDTHH:MM), passo_h = 1."""
    def __init__(self, j):
        self.t0 = dt.datetime.strptime(j["t0"], "%Y-%m-%dT%H:%M")
        self.p = j.get("passo_h", 1) or 1
        self.c = j.get("cota") or []

    def ultima(self):
        for i in range(len(self.c) - 1, -1, -1):
            if self.c[i] is not None:
                return i
        return None

    def t(self, i):
        return self.t0 + dt.timedelta(hours=i * self.p)

    def media24(self, fim):
        """média das leituras em (fim - 24 h, fim]; exige ao menos 12 leituras."""
        i1 = int(math.floor((fim - self.t0).total_seconds() / 3600 / self.p + 1e-9))
        i0 = i1 - int(round(24 / self.p)) + 1
        vs = [self.c[i] for i in range(max(0, i0), min(len(self.c), i1 + 1)) if self.c[i] is not None]
        return sum(vs) / len(vs) if len(vs) >= 12 / self.p else None


def faixa_q(fx, p):
    i = 0
    while i < 3 and abs(p) >= fx["lim"][i]:
        i += 1
    return fx["q"][i]


def prever_regressao(cfg_e, series, agora_local, idade_max_h=6):
    """Mesma conta do painel (previsao.js, função regressao). Devolve (resultado, motivo)."""
    reg = cfg_e.get("reg")
    if not reg:
        return None, "sem regressão"
    jus = series.get(cfg_e["_c"])
    if not jus:
        return None, "sem série"
    iL = jus.ultima()
    if iL is None:
        return None, "sem leitura"
    T = jus.t(iL)
    if (agora_local - T).total_seconds() / 3600 > idade_max_h:
        return None, "última leitura com mais de %d h" % idade_max_h
    D0 = jus.media24(T)
    if D0 is None:
        return None, "poucas leituras nas últimas 24 h"
    out = {"T": T.strftime("%Y-%m-%dT%H:%M"), "d0": round(D0, 1), "h": {}}
    for hs, r in reg["h"].items():
        H = int(hs)
        mons = [reg["mon"]] + ([reg["afl"]] if r.get("afl") else [])
        xs = [1.0]
        falta = None
        for cod, L in zip(mons, r["L"]):
            s = series.get(cod)
            if not s or s.ultima() is None or (agora_local - s.t(s.ultima())).total_seconds() / 3600 > idade_max_h:
                falta = "montante sem leitura recente"; break
            a = s.media24(T - dt.timedelta(days=L - H)); b = s.media24(T - dt.timedelta(days=L))
            if a is None or b is None:
                falta = "montante com falhas"; break
            xs.append(a - b)
        if falta:
            continue
        Dh = jus.media24(T - dt.timedelta(days=H))
        if Dh is None:
            continue
        xs.append(D0 - Dh)
        p = sum(b * x for b, x in zip(r["b"], xs))
        q = faixa_q(r["faixa"], p)
        out["h"][hs] = {"p": round(p, 1), "q": [round(p + v, 1) for v in q]}
    if not out["h"]:
        return None, "montante sem leitura recente"
    return out, None


# ---------------------------------------------------------------- GloFAS
def busca_glofas(cfg, om_arquivo=None):
    cods = [c for c, e in cfg["estacoes"].items() if e.get("glofas")]
    if om_arquivo:
        j = carrega(om_arquivo)
    else:
        q = urllib.parse.urlencode({
            "latitude": ",".join(str(cfg["estacoes"][c]["glofas"]["la"]) for c in cods),
            "longitude": ",".join(str(cfg["estacoes"][c]["glofas"]["lo"]) for c in cods),
            "daily": "river_discharge,river_discharge_median", "forecast_days": 31, "past_days": 1})
        j = None
        for k in range(4):
            try:
                req = urllib.request.Request(OM_URL + "?" + q, headers={"User-Agent": "inema-rios-previsao/1.0"})
                j = json.loads(urllib.request.urlopen(req, timeout=120).read())
                break
            except Exception as e:  # 429 (limite), 5xx, rede
                print("Open-Meteo: tentativa %d falhou: %s" % (k + 1, str(e)[:200]), flush=True)
                time.sleep(60 * (k + 1))
    if j is None:
        return None
    if isinstance(j, dict):
        j = [j]
    return dict(zip(cods, j))


def pct_de(v, qs, niveis):
    """posição (percentil) do valor nos quantis da climatologia, interpolando entre eles."""
    if v is None:
        return None
    if v <= qs[0]:
        return max(1, round(niveis[0] * v / qs[0])) if qs[0] > 0 else niveis[0]
    if v >= qs[-1]:
        return 99 if v > qs[-1] * 1.5 else 97
    for i in range(len(qs) - 1):
        if qs[i] <= v <= qs[i + 1]:
            f = (v - qs[i]) / (qs[i + 1] - qs[i]) if qs[i + 1] > qs[i] else .5
            return round(niveis[i] + f * (niveis[i + 1] - niveis[i]))
    return None


def classe_pct(p, cortes):
    if p is None:
        return None
    return "muito_abaixo" if p < cortes[0] else "abaixo" if p < cortes[1] else "normal" if p <= cortes[2] else "acima" if p <= cortes[3] else "muito_acima"


def tendencia(serie, i0, i1, sobe, desce, escala):
    """direção da vazão do modelo: média dos dias i0..i1 comparada à do dia 0, r = 1 + (média - Q0) / escala.
    escala = max(Q0, metade da mediana climatológica do dia): em rio intermitente quase seco, variações de
    décimos de m³/s não viram "subida". Só a direção é publicada."""
    q0 = serie[0]
    vs = [x for x in serie[i0:i1 + 1] if x is not None]
    if q0 is None or len(vs) < (i1 - i0 + 1) * .7:
        return None
    esc = max(q0, escala, 1e-3)
    r = 1 + (sum(vs) / len(vs) - q0) / esc
    return "sobe" if r >= sobe else "desce" if r <= desce else "estavel"


def resume_glofas(cfg, clima, resp, hoje_utc):
    """Do dia 15 em diante a previsão da GloFAS passa para a 2ª parte do conjunto do ECMWF (resolução menor) e a
    mediana dos membros salta em direção à climatologia: por isso a tendência "curta" usa os dias 1 a 14 e a seta
    de 16 a 30 dias vem marcada como sazonal quando só acompanha a mudança normal da época (mediana climatológica)."""
    R = cfg["regras"]; niveis = clima["quantis"]; out = {}
    i50 = niveis.index(50)
    for c, j in resp.items():
        d = j.get("daily") or {}
        tempos = d.get("time") or []
        med = d.get("river_discharge_median") or d.get("river_discharge") or []
        if hoje_utc not in tempos:
            continue
        k = tempos.index(hoje_utc)
        s = med[k:k + 31]
        tabela = clima["estacoes"].get(c)
        if not tabela or len(s) < 15:
            continue
        pcts, q50 = [], []
        for i, v in enumerate(s):
            dia = dt.date.fromisoformat(tempos[k + i])
            passo = min(len(tabela) - 1, int(round((dia.timetuple().tm_yday - 1) / clima["passo_dias"])))
            pcts.append(pct_de(v, tabela[passo], niveis)); q50.append(tabela[passo][i50])
        cortes = R["cortes_percentil"]; esc = q50[0] * .5
        tend = lambda a, b: tendencia(s, a, b, R["glofas_sobe"], R["glofas_desce"], esc)
        g = {"pct": pcts[0], "classe": classe_pct(pcts[0], cortes), "t3": tend(1, 3), "t15": tend(1, 14),
             "pct15": pcts[14], "classe15": classe_pct(pcts[14], cortes), "t30": tend(16, 30) if len(s) >= 31 else None}
        if g["t30"] in ("sobe", "desce"):
            r50 = sum(q50[16:31]) / 15 / q50[0] if q50[0] else 1
            g["t30_sazonal"] = (g["t30"] == "sobe" and r50 >= R["glofas_sobe"]) or (g["t30"] == "desce" and r50 <= R["glofas_desce"])
        out[c] = g
    return out


# ---------------------------------------------------------------- histórico e placar
def confere(hist, series):
    """completa o valor observado (média de 24 h no instante-alvo) das previsões já vencidas."""
    for r in hist:
        if r.get("o") is not None:
            continue
        s = series.get(r["c"])
        if not s:
            continue
        T = dt.datetime.strptime(r["t"], "%Y-%m-%dT%H:%M")
        alvo = T + dt.timedelta(days=r["h"])
        u = s.ultima()
        if u is None or s.t(u) < alvo:
            continue
        v = s.media24(alvo)
        if v is not None:
            r["o"] = round(v - r["d0"], 1)


def placar(hist, cfg, agora_local):
    lim = (agora_local - dt.timedelta(days=DIAS_PLACAR)).strftime("%Y-%m-%dT%H:%M")
    out = {}
    for r in hist:
        if r.get("o") is None or r["t"] < lim:
            continue
        if r.get("tipo") == "g15":
            k = out.setdefault(r["c"], {}).setdefault("g15", {"n": 0, "ok": 0})
            obs = "sobe" if r["o"] >= 10 else "desce" if r["o"] <= -10 else "estavel"
            k["n"] += 1; k["ok"] += int(obs == r["dir"])
            continue
        k = out.setdefault(r["c"], {}).setdefault(str(r["h"]), {"n": 0, "ea": 0.0, "ep": 0.0, "d80": 0, "d50": 0})
        k["n"] += 1; k["ea"] += abs(r["o"] - r["p"]); k["ep"] += abs(r["o"])
        k["d80"] += int(r["q"][0] <= r["o"] <= r["q"][3]); k["d50"] += int(r["q"][1] <= r["o"] <= r["q"][2])
    fim = {}
    for c, hs in out.items():
        fim[c] = {}
        for h, k in hs.items():
            if h == "g15":
                fim[c][h] = {"n": k["n"], "acerto": round(100 * k["ok"] / k["n"]) if k["n"] else None}
            else:
                n = k["n"]
                fim[c][h] = {"n": n, "mae": round(k["ea"] / n, 1), "mae_persist": round(k["ep"] / n, 1),
                             "cob80": round(100 * k["d80"] / n), "cob50": round(100 * k["d50"] / n)}
    return fim


def principal():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default=os.path.join(AQUI, "previsao_config.json"))
    ap.add_argument("--clima", default=os.path.join(AQUI, "previsao_clima.json"))
    ap.add_argument("--fluvio", required=True, help="pasta com fluvio/serie/<cod>.json (ramo fluvio-dados)")
    ap.add_argument("--anterior", default=None, help="pasta com previsao.json e historico.json publicados antes")
    ap.add_argument("--saida", required=True)
    ap.add_argument("--om-arquivo", default=None)
    ap.add_argument("--agora", default=None, help="AAAA-MM-DDTHH:MM em UTC (teste)")
    a = ap.parse_args()

    cfg = carrega(a.config); clima = carrega(a.clima)
    agora_utc = dt.datetime.strptime(a.agora, "%Y-%m-%dT%H:%M") if a.agora else dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    agora_local = agora_utc - dt.timedelta(hours=3)
    hoje_utc = agora_utc.date().isoformat()
    ant = carrega(os.path.join(a.anterior, "previsao.json"), {}) if a.anterior else {}
    hist = carrega(os.path.join(a.anterior, "historico.json"), []) if a.anterior else []
    if not isinstance(hist, list):
        hist = []

    # séries horárias das estações cobertas e dos montantes
    precisa = set(cfg["estacoes"])
    for e in cfg["estacoes"].values():
        if e.get("reg"):
            precisa.add(e["reg"]["mon"])
            if e["reg"].get("afl"):
                precisa.add(e["reg"]["afl"])
    series = {}
    for c in precisa:
        j = carrega(os.path.join(a.fluvio, "fluvio", "serie", c + ".json")) or carrega(os.path.join(a.fluvio, "serie", c + ".json"))
        if j and j.get("t0"):
            series[c] = Serie(j)
            if a.agora:   # teste: só o que já tinha sido medido no instante simulado
                s = series[c]; n = int((agora_local - s.t0).total_seconds() // 3600 / s.p) + 1
                s.c = s.c[:max(0, n)]
    print("séries lidas: %d de %d" % (len(series), len(precisa)), flush=True)

    # 1) GloFAS
    resp = busca_glofas(cfg, a.om_arquivo)
    glofas = resume_glofas(cfg, clima, resp, hoje_utc) if resp else {}
    glofas_ok = bool(glofas)
    if glofas_ok:
        rodada, gerado = hoje_utc, agora_utc.strftime("%Y-%m-%dT%H:%MZ")
    else:   # mantém a rodada anterior (o painel avisa e, depois de 2 dias, esconde)
        print("::warning::GloFAS indisponível; mantida a rodada anterior", flush=True)
        rodada, gerado = ant.get("rodada"), ant.get("gerado_em")
        glofas = {c: e.get("glofas") for c, e in (ant.get("estacoes") or {}).items() if e.get("glofas")}

    # 2) regressão: grava a previsão emitida agora
    est_out = {}
    for c, e in cfg["estacoes"].items():
        e = dict(e, _c=c)
        o = {}
        if glofas.get(c):
            o["glofas"] = glofas[c]
        r, motivo = prever_regressao(e, series, agora_local, cfg["regras"]["idade_max_leitura_h"])
        if r:
            o["reg"] = r
            for hs, x in r["h"].items():
                hist.append({"c": c, "t": r["T"], "h": int(hs), "d0": r["d0"], "p": x["p"], "q": x["q"]})
        elif e.get("reg"):
            o["reg_motivo"] = motivo
        if glofas_ok and glofas.get(c) and glofas[c].get("t15") and series.get(c) and series[c].ultima() is not None:
            s = series[c]; T = s.t(s.ultima()); d0 = s.media24(T)
            if d0 is not None and (agora_local - T).total_seconds() / 3600 <= 6:
                hist.append({"c": c, "tipo": "g15", "t": T.strftime("%Y-%m-%dT%H:%M"), "h": 15, "d0": round(d0, 1), "dir": glofas[c]["t15"]})
        est_out[c] = o

    # 3) confere as vencidas, corta o histórico e calcula o placar
    confere(hist, series)
    corte = (agora_local - dt.timedelta(days=DIAS_HIST)).strftime("%Y-%m-%dT%H:%M")
    vistos, h2 = set(), []
    for r in hist:   # sem repetir a mesma previsão (rodadas manuais no mesmo dia)
        k = (r["c"], r.get("tipo", "r"), r["t"], r["h"])
        if r["t"] >= corte and k not in vistos:
            vistos.add(k); h2.append(r)
    hist = sorted(h2, key=lambda r: (r["t"], r["c"], r["h"]))

    out = {"gerado_em": gerado, "executado_em": agora_utc.strftime("%Y-%m-%dT%H:%MZ"), "rodada": rodada, "glofas_ok": glofas_ok,
           "versao_config": cfg.get("versao"), "atribuicao": cfg.get("atribuicao"),
           "estacoes": est_out, "placar": placar(hist, cfg, agora_local), "dias_placar": DIAS_PLACAR}
    grava(os.path.join(a.saida, "previsao.json"), out)
    grava(os.path.join(a.saida, "historico.json"), hist)
    n_reg = sum(1 for o in est_out.values() if o.get("reg"))
    print("previsão: rodada %s, GloFAS %d estações, regressão %d estações, histórico %d registros" % (rodada, len(glofas), n_reg, len(hist)), flush=True)
    if not glofas_ok:
        sys.exit(3)


if __name__ == "__main__":
    principal()
