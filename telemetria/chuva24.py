"""Chuva das últimas 24 horas, hora a hora: INEMA, INMET e Cemaden, sem histórico.

Regra do INEMA (24/12/2026): esta chuva serve só para mostrar as últimas horas. A chuva do dia é a do SEIA, que fecha às 9h;
depois do fechamento o que vale é o SEIA. Por isso nada com mais de 24 h fica guardado e nenhum total diário sai daqui.
INMET e Cemaden: só as estações com chuva recente no SEIA (as outras têm defeito conhecido).

Fontes: INEMA, telemetria/clima/chuva24.json (gravado por gerar_telemetria.py na mesma rodada); INMET, API com token;
Cemaden, PED (consulta das últimas 3 horas; o que falta das 24 h vem da rodada anterior, em cemaden.json).

Saídas (ramo dados-chuva24):
  telemetria/chuva24/chuva24.json  {"horas": [24 chaves AAAAMMDDHH, UTC, fim da hora], "est": {código: {..., "h": [24 valores em mm]}}}
  telemetria/chuva24/cemaden.json  leituras do Cemaden das últimas 24 h, para a rodada seguinte
None = sem leitura naquela hora, que é diferente de 0. "desde_9h" = soma parcial desde o último fechamento; "n9" = horas com leitura.

Segredos (variáveis de ambiente, nunca no código nem no log): INMET_TOKEN; CEMADEN_USUARIO e CEMADEN_SENHA.
Se faltar um segredo ou uma fonte falhar, as outras saem do mesmo jeito e o motivo vai em "erros".
"""
from __future__ import annotations

import datetime as dt
import json
import os
import sys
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
log, Falha = inmet.log, inmet.Falha


def le(nome, padrao):
    try:
        with open(os.path.join(AQUI, nome), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return padrao


def pede(url, dados=None, cab=None):
    """GET ou POST em JSON. O erro sai sem endereço nem conteúdo, porque ali podem estar a senha e o token."""
    try:
        req = urllib.request.Request(url, data=json.dumps(dados).encode() if dados is not None else None,
                                     headers={"User-Agent": "robo-tempo-e-clima", "Accept": "application/json",
                                              "Content-Type": "application/json", **(cab or {})})
        with urllib.request.urlopen(req, timeout=120) as r:
            j = json.loads(r.read().decode("utf-8") or "null")
        return json.loads(j) if isinstance(j, str) else j     # o serviço às vezes devolve o JSON dentro de um texto
    except urllib.error.HTTPError as e:
        raise Falha(f"HTTP {e.code}") from None
    except (OSError, ValueError) as e:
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
    return out


def do_inmet(horas, token, mx):
    if not token:
        raise Falha("falta o segredo INMET_TOKEN")
    out, falhas = {}, 0
    ini, fim = clima.hora(horas[0]).date(), clima.hora(horas[-1]).date()
    est = [e for e in le("inmet_estacoes.json", {"estacoes": []})["estacoes"] if e.get("chuva24")]
    for e in est:
        try:
            linhas = inmet.busca(e["cod"], ini, fim, token)
        except Falha as x:
            if str(x) in ("HTTP 401", "HTTP 403"):
                raise Falha(f"acesso recusado ({x}); confira o segredo INMET_TOKEN") from None
            falhas += 1
            continue
        v = {}
        for o in linhas:
            c = inmet.num(o.get("CHUVA"))
            if c is not None and 0 <= c <= mx:
                v[str(o.get("DT_MEDICAO", "")).replace("-", "") + str(o.get("HR_MEDICAO", "")).zfill(4)[:2]] = round(c, 1)
        if any(s in v for s in horas):
            out[e["cod"]] = {"rede": "INMET", "nome": e["nome"], "mun": e["mun"], "lat": e["lat"], "lon": e["lon"], "h": [v.get(s) for s in horas]}
    if est and falhas == len(est):
        raise Falha("nenhuma estação respondeu")
    return out


def do_cemaden(horas, usu, sen, mx, ant):
    """ant = {código: {AAAAMMDDHHMM: mm}} da rodada anterior; é atualizado aqui, mesmo quando a consulta falha."""
    cad, erro = {e["cod"]: e for e in le("cemaden_estacoes.json", {"estacoes": []})["estacoes"]}, None
    try:
        if not (usu and sen):
            raise Falha("faltam os segredos CEMADEN_USUARIO e CEMADEN_SENHA")
        try:
            token = (pede(SGAA, {"email": usu, "password": sen}) or {}).get("token")
        except Falha as x:
            raise Falha(f"login não aceito ({x})") from None
        if not token:
            raise Falha("o login não devolveu o token")
        linhas = pede(SWS + "?" + urllib.parse.urlencode({"rede": 11, "uf": "BA", "sensor": 10}), cab={"token": token})
        if not isinstance(linhas, list):
            raise Falha("resposta inesperada")
        for o in linhas:
            c, v = str(o.get("codestacao") or "").upper(), inmet.num(o.get("valor"))
            if c not in cad or o.get("id_sensor") not in (10, "10") or v is None or not 0 <= v <= mx:
                continue
            try:
                q = dt.datetime.strptime(str(o["datahora"])[:16].replace("T", " "), "%Y-%m-%d %H:%M")
            except (KeyError, ValueError):
                continue
            ant.setdefault(c, {})[q.strftime("%Y%m%d%H%M")] = round(v, 2)
    except Falha as x:
        erro = str(x)
    out = {}
    for c in list(ant):
        soma = {}
        for q, v in list(ant[c].items()):
            s = clima.chave_hora(dt.datetime.strptime(q, "%Y%m%d%H%M").replace(tzinfo=clima.UTC))
            if s < horas[0]:
                del ant[c][q]                                  # passou de 24 h: descarta
            else:
                soma[s] = round(soma.get(s, 0) + v, 1)
        if not ant[c] or c not in cad:
            del ant[c]
        elif any(s in soma for s in horas):
            e = cad[c]
            out[c] = {"rede": "CEMADEN", "nome": e["nome"], "mun": e["mun"], "lat": e["lat"], "lon": e["lon"], "h": [soma.get(s) for s in horas]}
    return out, erro


def monta(agora, token, usu, sen, ant):
    fim = clima.hora(clima.chave_hora(agora))                  # a última hora ainda está em curso
    horas = [(fim - dt.timedelta(hours=k)).strftime("%Y%m%d%H") for k in range(23, -1, -1)]
    f9 = agora.astimezone(clima.FUSO).replace(hour=9, minute=0, second=0, microsecond=0)
    f9 -= dt.timedelta(days=1) if f9 > agora else dt.timedelta(0)
    mx = le("limites.json", {})["faixas"]["chuva"]["max"]
    est, erros = {}, {}
    for nome, f in (("INEMA", lambda: do_inema(horas)), ("INMET", lambda: do_inmet(horas, token, mx))):
        try:
            est.update(f())
        except Falha as x:
            erros[nome] = str(x)
    cem, erro = do_cemaden(horas, usu, sen, mx, ant)
    est.update(cem)
    if erro:
        erros["CEMADEN"] = erro
    desde = f9.astimezone(clima.UTC).strftime("%Y%m%d%H")
    for e in est.values():
        x = [v for s, v in zip(horas, e["h"]) if s > desde and v is not None]
        e["desde_9h"], e["n9"] = (round(sum(x), 1), len(x)) if x else (None, 0)
    return {"gerado_em": agora.astimezone(clima.FUSO).isoformat(timespec="minutes"), "horas": horas,
            "fechamento": f9.isoformat(timespec="minutes"), "erros": erros, "est": est}


def main():
    ant, g = le(os.path.join("chuva24", "cemaden.json"), {}), lambda n: (os.environ.get(n) or "").strip()
    d = monta(dt.datetime.now(clima.UTC), g("INMET_TOKEN"), g("CEMADEN_USUARIO"), os.environ.get("CEMADEN_SENHA") or "", ant)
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
