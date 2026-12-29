"""Estações particulares da Bahia (Davis, Weather Underground, Ambient Weather, WS Clima e WeatherFlow), lidas da Sigma Meteorologia.

Uso autorizado pela Sigma, segundo o INEMA (29/12/2026). O robô roda no servidor de São Paulo, identifica-se sempre como robô, respeita
o robots.txt e PARA se for recusado: a recusa fica guardada e ele não volta a consultar até RETOMA ser alterado aqui por uma pessoa.

São estações de casas, fazendas e empresas: não se guarda nem se mostra o nome nem o código de origem, e a posição é arredondada (cerca
de 1 km). O registro do GitHub é público: só contagens. O histórico delas fica à parte (decisão do INEMA, 29/12/2026): serve só ao painel
Tempo nas estações e nunca entra nas médias, nos recordes nem na chuva oficial, que é a do SEIA.

Arquivo da Sigma: um por rede e hora da Bahia; HH00 traz a última leitura feita entre HH:00 e HH:59. Colunas (conferidas em 29/12/2026
com telemetria/sigma_teste.py): 0 lat, 1 lon, 2 código, 3 data e hora, 4 temperatura, 7 umidade, 16 vento, 17 direção, 18 rajada (km/h),
20 chuva da hora, 26 e 27 máxima e mínima do dia, 30 maior rajada do dia. Falta = -999.9.

Saída (ramo dados-particulares): telemetria/particulares/
  dia/AAAA.json    {código: {MM-DD: resumo do dia, da 0h às 24h, na ordem de clima.CAMPOS_DIA}}
  chuva/AAAA.json  {código: {MM-DD: [mm, horas com leitura]}}, das 9h do dia anterior às 9h do dia, como no SEIA
  horas.json       as últimas 75 horas:
  est   {código neutro: {mun, n, rede, lat, lon}}; n numera as estações de cada município e não muda
  regs  {código: {AAAAMMDDHH (UTC, fim da hora): [temp, umid, vento, direção, rajada (m/s), chuva, máx. do dia, mín. do dia, rajada do dia]}}
"""
from __future__ import annotations

import datetime as dt
import hashlib
import http.client
import json
import os
import sys
import time
import urllib.error
import urllib.request
import urllib.robotparser

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import clima  # noqa: E402
import inmet  # noqa: E402
import windy_conta as geo  # noqa: E402   (só as funções de município e distância)

BASE = os.environ.get("SIGMA_BASE", "https://sigmameteorologia.com")
PAUSA = float(os.environ.get("SIGMA_PAUSA", "1.5"))
PASTA = os.path.join(AQUI, "particulares")
ROBO = "painel-tempo/1.0"
REDES = {"davis": "Davis", "wu": "Weather Underground", "ambient_weather": "Ambient Weather", "wsclima": "WS Clima", "weather_flow": "WeatherFlow"}
RETOMA = "2026-12-29"                          # recusa anterior a esta data não vale mais: só mude com nova autorização
GUARDA = 75                                    # horas guardadas: as 72 do painel e folga
POR_RODADA = 26                                # horas lidas por rodada, no máximo; as mais novas primeiro
FOLGA = 10                                     # minutos depois do fim da hora para dar o arquivo por completo
log = inmet.log


class Recusa(Exception):
    """A Sigma não quer a consulta: não insistir."""


def pega(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": ROBO}), timeout=60) as r:
            return r.read(20_000_000).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            raise Recusa(f"HTTP {e.code}") from None
        raise inmet.Falha(f"HTTP {e.code}") from None
    except (OSError, http.client.HTTPException) as e:
        raise inmet.Falha(type(e).__name__) from None


def permitido():
    rp = urllib.robotparser.RobotFileParser()
    try:
        rp.parse(pega(BASE + "/robots.txt").splitlines())
    except inmet.Falha as e:
        if str(e) != "HTTP 404":               # sem robots.txt não há restrição; outra falha: não consulta nesta rodada
            raise
        return
    if not rp.can_fetch(ROBO, BASE + "/nowcasting/"):
        raise Recusa("robots.txt")


def codigo(rede, ident):
    return "P" + hashlib.sha1(f"{rede}:{ident}".encode()).hexdigest()[:6].upper()


def leitura(p, ok):
    """Colunas de uma linha -> registro, com os mesmos limites das outras redes; None se nada serve."""
    f = lambda i, tipo, k=1.0: None if (x := inmet.num(p[i])) is None or x < -900 else ok(x / k, tipo)
    a = lambda x, c=1: None if x is None else round(x, c)
    t, u, v, d, r = f(4, "temp_ar"), f(7, "umidade"), f(16, "vento", 3.6), f(17, "direcao"), f(18, "vento", 3.6)
    c = inmet.num(p[20])
    c = c if c is not None and 0 <= c <= clima.CH_MAX else None
    if r is not None and v is not None and r < v:
        r = None
    if t is None and u is None and v is None and c is None:
        return None
    return [a(t), a(u, 0), a(v), a(d, 0) if v else None, a(r), a(c), a(f(26, "temp_ar")), a(f(27, "temp_ar")), a(f(30, "vento", 3.6))]


def le_hora(rede, h, ok, est, mun):
    """Lê o arquivo de uma rede na hora h (Bahia). Devolve {código: registro} e completa o cadastro."""
    out = {}
    for linha in pega(f"{BASE}/nowcasting/?station_source={rede}&station_path={h:%Y-%m-%d}%2F{h:%H}00.txt").splitlines():
        p = linha.split()
        try:
            la, lo, q = float(p[0]), float(p[1]), dt.datetime.strptime(p[3], "%Y-%m-%d_%H:%M")
            if not (-18.6 < la < -8.3 and -46.8 < lo < -37.0) or not dt.timedelta(0) <= q - h < dt.timedelta(hours=1) or len(p) < 32:
                continue                       # longe da Bahia, ou leitura velha repetida no arquivo da hora
            r = leitura(p, ok)
        except (ValueError, IndexError):
            continue
        k = codigo(rede, p[2])
        if r is None:
            continue
        lug = [round(la, 2), round(lo, 2)]
        if k not in est or [est[k]["lat"], est[k]["lon"]] != lug:
            m = mun(lo, la)
            if not m:
                continue
            n = est[k]["n"] if k in est and est[k]["mun"] == m else 1 + max((e["n"] for e in est.values() if e["mun"] == m), default=0)
            est[k] = {"mun": m, "n": n, "rede": rede, "lat": lug[0], "lon": lug[1]}
        out[k] = r
    return out


def registros(regs):
    """{código: {hora: registro no formato de clima.py}}. A leitura é uma por hora; quando a máxima, a mínima ou a rajada do dia muda de
    uma hora para a seguinte, o extremo foi nessa hora. Assim não importa se a estação zera o dia em outro horário."""
    out = {}
    for k, hs in regs.items():
        o = out[k] = {}
        for s, r in hs.items():
            t, u, v, d, raj, _, mx, mn, rd = r
            a = hs.get((clima.hora(s) - dt.timedelta(hours=1)).strftime("%Y%m%d%H"))
            tx = tn = t
            if a and clima.dia_local(s) == clima.dia_local((clima.hora(s) - dt.timedelta(hours=1)).strftime("%Y%m%d%H")):
                if t is not None and None not in (mx, a[6]) and mx > a[6] and t < mx <= t + 8:
                    tx = mx
                if t is not None and None not in (mn, a[7]) and mn < a[7] and t - 8 <= mn < t:
                    tn = mn
                if None not in (rd, a[8]) and rd > a[8] and rd >= max(raj or 0, v or 0):
                    raj = rd
            if t is not None or u is not None or v is not None or raj is not None:
                o[s] = [1, t or 0, int(t is not None), tx, tn, u or 0, int(u is not None), u, u, v, d, raj]
    return out


def dia_chuva(s):
    """Dia pluviométrico da hora s: o que fecha às 9h. A hora que termina às 9h é a última; a que termina às 10h já é do dia seguinte."""
    return (clima.hora(s).astimezone(clima.FUSO) + dt.timedelta(hours=15, seconds=-1)).date()


def fecha(regs, agora, anos):
    """Resume os dias já terminados e guarda. Um dia guardado só é trocado por outro com pelo menos as mesmas horas (como em clima.py).
    anos = os que já têm arquivo no ramo: se um deles não veio, falha, para não publicar por cima um histórico vazio."""
    ag, novos = agora.astimezone(clima.FUSO), {}
    for k, hs in registros(regs).items():
        por = {}
        for s, r in hs.items():
            por.setdefault(clima.dia_local(s), {})[s] = r
        for d, rs in por.items():
            if d < ag.date().isoformat() and (r := clima.Coletor._resume(rs)):
                novos.setdefault(("dia", d[:4]), []).append((k, d[5:], r, r[0] + r[6] + r[10]))
    for k, hs in regs.items():
        por = {}
        for s, r in hs.items():
            if r[5] is not None:
                por.setdefault(dia_chuva(s), []).append(r[5])
        for d, v in por.items():
            if ag >= dt.datetime(d.year, d.month, d.day, 9, tzinfo=clima.FUSO):
                novos.setdefault(("chuva", str(d.year)), []).append((k, f"{d:%m-%d}", [round(sum(v), 1), len(v)], len(v)))
    tot = {"dia": lambda q: q[0] + q[6] + q[10], "chuva": lambda q: q[1]}
    mudou = 0
    for (sub, a), L in novos.items():
        p = os.path.join(PASTA, sub, a + ".json")
        if f"{sub}/{a}" in anos and not os.path.exists(p):
            raise FileNotFoundError(f"{sub}/{a}.json já existe no ramo, mas não veio")
        j = clima.Coletor._le(p) or {"est": {}}
        for k, d, r, n in L:
            e = j["est"].setdefault(k, {})
            if d not in e or (n >= tot[sub](e[d]) and r != e[d]):
                e[d], mudou = r, mudou + 1
        os.makedirs(os.path.dirname(p), exist_ok=True)
        clima.Coletor._grava(p, j)
    return sorted({*anos, *(f"{s}/{a}" for s, a in novos)}), mudou


def repetidas(est, regs):
    """Códigos a esconder: a mesma estação cadastrada em duas redes (perto e com as mesmas leituras). Fica a que tem mais horas."""
    fora, ks = set(), sorted((k for k in regs if k in est), key=lambda k: (-len(regs[k]), list(REDES).index(est[k]["rede"]), k))
    for i, a in enumerate(ks):
        for b in ks[i + 1:] if a not in fora else ():
            if b in fora or geo.km((est[a]["lat"], est[a]["lon"]), (est[b]["lat"], est[b]["lon"])) > 3:
                continue
            c = [(regs[a][s], regs[b][s]) for s in regs[a].keys() & regs[b].keys()]
            c = [(x, y) for x, y in c if None not in (x[0], y[0], x[1], y[1])]
            iguais = sum(abs(x[0] - y[0]) <= .3 and abs(x[1] - y[1]) <= 2 for x, y in c)
            if len(c) >= 6 and iguais >= .9 * len(c):
                fora.add(b)
    return fora


def main():
    agora = dt.datetime.now(clima.UTC)
    j = clima.Coletor._le(os.path.join(PASTA, "horas.json"))
    est, regs, lidas = j.get("est", {}), j.get("regs", {}), set(j.get("lidas", []))
    rec = j.get("recusa")
    if rec and rec["em"] >= RETOMA:
        log(f"::warning::Sigma: consulta suspensa desde a recusa de {rec['em']} ({rec['motivo']})")
        return
    with open(os.path.join(AQUI, "limites.json"), encoding="utf-8") as f:
        ok = inmet.Inmet(PASTA, json.load(f)["faixas"]).c._ok
    M = geo.carrega_mun()
    h0 = agora.astimezone(clima.FUSO).replace(minute=0, second=0, microsecond=0, tzinfo=None)
    chave = lambda h: (h + dt.timedelta(hours=4)).strftime("%Y%m%d%H")       # fim da hora, em UTC
    falta = [h for h in (h0 - dt.timedelta(hours=i) for i in range(72)) if chave(h) not in lidas][:POR_RODADA]
    falhas, seguidas, lidos, recusa = 0, 0, 0, None
    try:
        permitido()
        for h in falta:
            s, boa = chave(h), True
            for rede in REDES:
                time.sleep(PAUSA)
                try:
                    z = le_hora(rede, h, ok, est, lambda lo, la: geo.municipio(M, lo, la))
                except inmet.Falha as e:
                    if str(e) == "HTTP 404":                                 # arquivo ainda não criado (ou, se antigo, que nunca existiu)
                        boa = boa and h <= h0 - dt.timedelta(hours=3)
                        continue
                    falhas, seguidas, boa = falhas + 1, seguidas + 1, False
                    if seguidas >= 3 or str(e) == "HTTP 429":                # fora do ar ou pedindo calma: tenta na próxima rodada
                        raise
                    continue
                seguidas, lidos = 0, lidos + 1
                for k, r in z.items():
                    regs.setdefault(k, {})[s] = r
            if boa and agora >= clima.hora(s) + dt.timedelta(minutes=FOLGA):
                lidas.add(s)
    except Recusa as e:
        recusa = {"em": agora.astimezone(clima.FUSO).date().isoformat(), "motivo": str(e)}
        log(f"::warning::Sigma: recusado ({e}); parei e não volto a consultar")
    except inmet.Falha as e:
        log(f"::warning::Sigma: leitura interrompida ({e}); tento na próxima rodada")
    lim = (agora - dt.timedelta(hours=GUARDA)).strftime("%Y%m%d%H")
    regs = {k: v for k, v in ((k, {s: r for s, r in v.items() if s > lim}) for k, v in regs.items()) if v}
    ger = agora.astimezone(clima.FUSO).isoformat(timespec="minutes") if lidos else j.get("gerado_em")
    os.makedirs(PASTA, exist_ok=True)
    anos, dias = fecha(regs, agora, j.get("anos", []))
    clima.Coletor._grava(os.path.join(PASTA, "horas.json"), {"gerado_em": ger, "fonte": "Sigma Meteorologia", "recusa": recusa, "anos": anos, "lidas": sorted(s for s in lidas if s > lim),
                                                             "campos": ["temp", "umid", "vento", "direcao", "rajada", "chuva", "max_dia", "min_dia", "rajada_dia"], "est": est, "regs": regs})
    log("Sigma:", {"arquivos_lidos": lidos, "falhas": falhas, "estacoes": len(regs), "horas_completas": len(lidas), "dias_atualizados": dias})


if __name__ == "__main__":
    main()
