"""Chuva das últimas 48 horas, hora a hora: INEMA, INMET, Cemaden e ANA, sem histórico.

Regra do INEMA (24/12/2026): esta chuva serve só para mostrar as últimas horas. A chuva do dia é a do SEIA, que fecha às 9h;
depois do fechamento o que vale é o SEIA. Por isso só ficam guardadas 52 h (as 48 do Modo TV da Sala de Situação e a folga de quem transmite atrasado) e nenhum total diário sai daqui.
INMET e Cemaden: só as estações com chuva recente no SEIA (as outras têm defeito conhecido).

Fontes: INEMA, telemetria/clima/chuva24.json (gravado por gerar_telemetria.py na mesma rodada); INMET, API com token;
Cemaden, PED (consulta das últimas 3 horas; o que falta das 48 h vem da rodada anterior, em cemaden.json); ANA, a série horária que o
robô dos Rios já gravou no ramo fluvio-dados (pasta em ANA_DIR), sem nova consulta à ANA.

Saídas (ramo dados-chuva24):
  telemetria/chuva24/chuva24.json  {"horas": [52 chaves AAAAMMDDHH, UTC, fim da hora], "est": {código: {..., "h": [52 valores em mm]}}}
  telemetria/chuva24/cemaden.json  leituras do Cemaden das últimas horas, para a rodada seguinte
None = sem leitura naquela hora, que é diferente de 0. "desde_9h" = soma parcial desde o último fechamento; "n9" = horas completas com leitura (a que está em curso entra na soma, não na conta).

Segredos (variáveis de ambiente, nunca no código nem no log): INMET_TOKEN; CEMADEN_USUARIO e CEMADEN_SENHA.
Se faltar um segredo ou uma fonte falhar, as outras saem do mesmo jeito e o motivo vai em "erros".
"""
from __future__ import annotations

import datetime as dt
import http.client
import json
import math
import os
import re
import statistics
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import clima  # noqa: E402
import inmet  # noqa: E402

PASTA = os.path.join(AQUI, "chuva24")
SGAA = "https://sgaa.cemaden.gov.br/SGAA/rest/controle-token/tokens"
SWS = "https://sws.cemaden.gov.br/PED/rest/pcds/pcds-dados-recentes"
HORAS = 52                                    # a última está em curso e a leitura pode atrasar 3 h: com 52 sempre há 48 completas
RECENTE = 28                                  # sem leitura nestas últimas horas, a estação não entra
INMET_S = 240                                 # tempo máximo lendo o INMET
log, Falha = inmet.log, inmet.Falha


def le(nome, padrao):
    try:
        with open(os.path.join(AQUI, nome), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return padrao


def motivo(e, segredos):
    """Explicação que o serviço deu para recusar, só se for uma frase curta sem nada do que foi enviado (o registro é público)."""
    try:
        s = e.read(2000).decode("utf-8", "replace")
    except Exception:  # noqa
        return ""
    s = re.sub(r"<[^>]*>", " ", s)
    if "@" in s or any(x and x.lower() in s.lower() for x in segredos):
        return ""
    s = " ".join(re.findall(r"[^\W\d_]+", s))
    return f": {s[:120]}" if s else ""


def pede(url, dados=None, cab=None):
    """GET ou POST em JSON. O erro sai sem endereço nem conteúdo, porque ali podem estar a senha e o token."""
    try:
        req = urllib.request.Request(url, data=json.dumps(dados).encode() if dados is not None else None,
                                     headers={"User-Agent": "robo-tempo-e-clima", "Accept": "application/json",
                                              "Content-Type": "application/json", **(cab or {})})
        with urllib.request.urlopen(req, timeout=60) as r:
            j = json.loads(r.read().decode("utf-8") or "null")
        return json.loads(j) if isinstance(j, str) else j     # o serviço às vezes devolve o JSON dentro de um texto
    except urllib.error.HTTPError as e:
        raise Falha(f"HTTP {e.code}" + (motivo(e, dados.values()) if dados else "")) from None
    except (OSError, ValueError, http.client.HTTPException) as e:
        raise Falha(type(e).__name__) from None


def do_inema(horas):
    d, out = le(os.path.join("clima", "chuva24.json"), {}), {}
    cad = le("estacoes.json", {"goes": [], "celular": []})
    por = {k: next(e for e in cad[r] if e["id"] == i) for (r, i), k in clima.chaves(cad).items()}
    for k, regs in d.get("est", {}).items():
        e = por.get(k)
        if e and any(s in regs for s in horas):
            out[k] = {"rede": "INEMA", "nome": e["nome"], "mun": e["municipio"], "lat": e.get("lat"), "lon": e.get("lon"),
                      "h": [regs[s][1] if s in regs else None for s in horas]}
    if not out:
        raise Falha("sem leitura nas últimas horas")
    return out


def do_inmet(horas, token, mx):
    if not token:
        raise Falha("falta o segredo INMET_TOKEN")
    out, seg, t0 = {}, 0, time.time()
    ini, fim = clima.hora(horas[0]).date(), clima.hora(horas[-1]).date()
    est = [e for e in le("inmet_estacoes.json", {"estacoes": []})["estacoes"] if e.get("chuva24")]
    for e in est:
        if seg >= inmet.SEGUIDAS or time.time() - t0 > INMET_S:
            log("chuva 24 h, INMET: leitura interrompida")
            break
        try:
            linhas = inmet.busca(e["cod"], ini, fim, token)
        except Falha as x:
            if str(x) in ("HTTP 401", "HTTP 403"):
                raise Falha(f"acesso recusado ({x}); confira o segredo INMET_TOKEN") from None
            seg += 1
            continue
        seg = 0
        v = {}
        for o in linhas:
            if not isinstance(o, dict):
                continue
            c = inmet.num(o.get("CHUVA"))
            if c is not None and 0 <= c <= mx:
                v[str(o.get("DT_MEDICAO", "")).replace("-", "") + str(o.get("HR_MEDICAO", "")).zfill(4)[:2]] = round(c, 1)
        if any(s in v for s in horas):
            out[e["cod"]] = {"rede": "INMET", "nome": e["nome"], "mun": e["mun"], "lat": e["lat"], "lon": e["lon"], "h": [v.get(s) for s in horas]}
    if est and not out:
        raise Falha("nenhuma estação com leitura nas últimas horas")
    return out


def nome_ana(s):
    """"Uhe Pedra Do Cavalo" -> "UHE Pedra do Cavalo"."""
    s = re.sub(r"\b(Uhe|Pch|Cgh|Br)\b", lambda m: m.group().upper(), str(s or ""))
    return re.sub(r"(?<=\S )(D[aeo]s?|E)(?= )", lambda m: m.group().lower(), s)


def parada(e, tot):
    """Pluviômetro com 15 dias ou mais de leitura e nenhuma chuva em 30 dias, enquanto os vizinhos (os 4 mais próximos, até 100 km) tiveram
    10 mm ou mais: entupido ou desligado."""
    if e["mm"] > 0 or e["nh"] < 360:
        return False
    km = lambda q: 111.2 * math.hypot(e["la"] - q["la"], (e["lo"] - q["lo"]) * math.cos(math.radians(e["la"])))
    v = [q["mm"] for d, q in sorted(((km(q), q) for q in tot if q is not e), key=lambda z: z[0])[:4] if d <= 100]
    return len(v) >= 3 and statistics.median(v) >= 10


def do_ana(horas, pasta, mx):
    """A série dos Rios guarda a chuva pela hora em que começa, na hora da Bahia: a das 14h vale de 14h a 15h e aqui fica na chave das 15h
    (conferido com o total do dia no SEIA). A hora que ainda não tinha terminado na leitura fica de fora."""
    def abre(*p):
        with open(os.path.join(pasta, *p), encoding="utf-8") as f:
            return json.load(f)
    try:
        lido = dt.datetime.fromisoformat(abre("info.json")["gerado_em"])
        cad = [e for e in abre("estacoes.json") if e.get("la") is not None and e.get("lo") is not None]
    except (OSError, ValueError, KeyError, TypeError) as x:
        raise Falha(f"dados dos Rios não vieram ({type(x).__name__})") from None
    tot = []
    for e in cad:
        try:
            s = abre("serie", e["c"] + ".json")
            h, t0 = s.get("chuva") or [], dt.datetime.fromisoformat(s["t0"]).replace(tzinfo=clima.FUSO)
            tu = dt.datetime.fromisoformat(s["tu"]).replace(tzinfo=clima.FUSO) if s.get("tu") else None
        except (OSError, ValueError, KeyError, TypeError):
            continue
        v = {}
        for i in range(max(0, len(h) - HORAS - 48), len(h)):
            ini = t0 + dt.timedelta(hours=i)
            meia = tu is not None and ini <= tu < ini + dt.timedelta(minutes=45)     # última leitura no meio da hora: ainda falta chuva
            if h[i] is not None and 0 <= h[i] <= mx and ini + dt.timedelta(hours=1) <= lido and not meia:
                v[clima.chave_hora(ini + dt.timedelta(hours=1))] = round(h[i], 1)
        x = [q for q in h if q is not None]
        if any(k in v for k in horas):
            tot.append({**e, "v": v, "mm": sum(x), "nh": len(x)})
    fora = [e["c"] for e in tot if parada(e, tot)]
    if fora:
        log("chuva 24 h, ANA: sem chuva há 30 dias, com chuva nas vizinhas; fora:", fora)
    out = {e["c"]: {"rede": "ANA", "nome": nome_ana(e["n"]), "mun": nome_ana(e["mun"]), "lat": e["la"], "lon": e["lo"], "op": e.get("op"),
                    "h": [e["v"].get(s) for s in horas]} for e in tot if e["c"] not in fora}
    if not out:
        raise Falha("sem leitura nas últimas horas")
    return out


def do_cemaden(horas, usu, sen, mx, ant):
    """ant = {código: {AAAAMMDDHHMM: mm}} da rodada anterior; é atualizado aqui, mesmo quando a consulta falha."""
    cad, erro = {e["cod"]: e for e in le("cemaden_estacoes.json", {"estacoes": []})["estacoes"]}, None
    fim = clima.hora(horas[-1]).strftime("%Y%m%d%H%M")
    try:
        if not (usu and sen):
            raise Falha("faltam os segredos CEMADEN_USUARIO e CEMADEN_SENHA")
        try:
            j = pede(SGAA, {"email": usu, "password": sen})
            token = j.get("token") if isinstance(j, dict) else None
        except Falha as x:
            raise Falha(f"login não aceito ({x})") from None
        if not token:
            raise Falha("o login não devolveu o token")
        linhas = pede(SWS + "?" + urllib.parse.urlencode({"rede": 11, "uf": "BA", "sensor": 10}), cab={"token": token})
        if not isinstance(linhas, list):
            raise Falha("resposta inesperada")
        if not linhas:
            raise Falha("a lista veio vazia")
        aceitas = 0
        for o in linhas:
            if not isinstance(o, dict):
                continue
            c, v = str(o.get("codestacao") or "").upper(), inmet.num(o.get("valor"))
            if c not in cad or o.get("id_sensor") not in (10, "10") or v is None or not 0 <= v <= mx:
                continue
            try:
                q = dt.datetime.strptime(str(o["datahora"])[:16].replace("T", " "), "%Y-%m-%d %H:%M")
            except (KeyError, ValueError):
                continue
            q = q.strftime("%Y%m%d%H%M")
            if q <= fim:                                       # data no futuro: relógio errado
                ant.setdefault(c, {})[q] = round(v, 2)
                aceitas += 1
        if not aceitas:                                        # só os nomes dos campos vão para o registro, nunca os valores
            campos = sorted(map(str, linhas[0]))[:12] if isinstance(linhas[0], dict) else type(linhas[0]).__name__
            raise Falha(f"{len(linhas)} linhas, nenhuma aproveitada; campos: {campos}")
    except Falha as x:
        erro = str(x)
    out = {}
    for c in list(ant):
        soma = {}
        for q, v in list(ant[c].items()):
            s = clima.chave_hora(dt.datetime.strptime(q, "%Y%m%d%H%M").replace(tzinfo=clima.UTC))
            if not horas[0] <= s <= horas[-1]:
                del ant[c][q]                                  # passou da janela: descarta
            else:
                soma[s] = round(soma.get(s, 0) + v, 1)
        if not ant[c] or c not in cad:
            del ant[c]
        elif any(s in soma for s in horas):
            e = cad[c]
            out[c] = {"rede": "CEMADEN", "nome": e["nome"], "mun": e["mun"], "lat": e["lat"], "lon": e["lon"], "h": [soma.get(s) for s in horas]}
    return out, erro


def monta(agora, token, usu, sen, ant, ana=None):
    fim = clima.hora(clima.chave_hora(agora))                  # a última hora ainda está em curso
    horas = [(fim - dt.timedelta(hours=k)).strftime("%Y%m%d%H") for k in range(HORAS - 1, -1, -1)]
    f9 = agora.astimezone(clima.FUSO).replace(hour=9, minute=0, second=0, microsecond=0)
    f9 -= dt.timedelta(days=1) if f9 > agora else dt.timedelta(0)
    mx = clima.CH_MAX
    est, erros = {}, {}
    for nome, f in (("INEMA", lambda: do_inema(horas)), ("INMET", lambda: do_inmet(horas, token, mx)),
                    ("ANA", lambda: do_ana(horas, ana or os.path.join(AQUI, "..", "fluvio"), mx))):
        try:
            est.update(f())
        except Falha as x:
            erros[nome] = str(x)
        except Exception as x:  # noqa                          # dado fora do esperado numa rede não derruba as outras
            erros[nome] = type(x).__name__
    try:
        cem, erro = do_cemaden(horas, usu, sen, mx, ant)
    except Exception as x:  # noqa
        cem, erro = {}, type(x).__name__
    est.update(cem)
    est = {k: e for k, e in est.items() if any(v is not None for v in e["h"][-RECENTE:])}
    if erro:
        erros["CEMADEN"] = erro
    desde = f9.astimezone(clima.UTC).strftime("%Y%m%d%H")
    for e in est.values():
        x = [(s, v) for s, v in zip(horas, e["h"]) if s > desde and v is not None]
        e["desde_9h"], e["n9"] = (round(sum(v for _, v in x), 1), sum(1 for s, _ in x if s < horas[-1])) if x else (None, 0)
    return {"gerado_em": agora.astimezone(clima.FUSO).isoformat(timespec="minutes"), "horas": horas,
            "fechamento": f9.isoformat(timespec="minutes"), "erros": erros, "est": est}


def main():
    ant, g = le(os.path.join("chuva24", "cemaden.json"), {}), lambda n: (os.environ.get(n) or "").strip()
    d = monta(dt.datetime.now(clima.UTC), g("INMET_TOKEN"), g("CEMADEN_USUARIO"), g("CEMADEN_SENHA"), ant, g("ANA_DIR"))
    os.makedirs(PASTA, exist_ok=True)
    clima.Coletor._grava(os.path.join(PASTA, "chuva24.json"), d)
    clima.Coletor._grava(os.path.join(PASTA, "cemaden.json"), ant)
    n = {}
    for e in d["est"].values():
        n[e["rede"]] = n.get(e["rede"], 0) + 1
    log("chuva 24 h:", n)
    for k, v in d["erros"].items():
        log(f"::warning::chuva 24 h, {k}: {v}")


if __name__ == "__main__":
    main()
