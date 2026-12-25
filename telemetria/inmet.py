"""Temperatura, umidade e vento das estações do INMET na Bahia, direto da API do INMET (com token).

As 86 do cadastro do SEIA, inclusive as fechadas (decisão do INEMA, 24/12/2026), listadas em telemetria/inmet_estacoes.json:
50 automáticas (hora a hora, desde 2000) e 36 convencionais (só o valor do dia, desde 1961). São séries separadas: o
aparelho e o jeito de medir são diferentes, e juntá-las criaria degraus que não são do clima.
A chuva fica de fora: a diária é a do SEIA (fechamento às 9h) e a das últimas 24 h está em telemetria/chuva24.py.
Mesmas regras de telemetria/clima.py, para as redes poderem ser comparadas.

Saídas (ramo dados-inmet):
  telemetria/inmet/horas.json      automáticas: valores por hora dos últimos 35 dias; e até onde a busca do passado chegou
  telemetria/inmet/dia/AAAA.json   automáticas: um resumo por estação e dia (0h às 24h, hora da Bahia); nunca é apagado
  telemetria/inmet/conv/AAAA.json  convencionais: por estação, uma lista por medida com um valor por dia do ano (1º/1 = primeiro)
O passado é buscado aos poucos, do ano mais recente para trás, entre os anos "de" e "ate" de cada estação.

Segredo (variável de ambiente, nunca no código nem no log): INMET_TOKEN. Sem ele o robô avisa e não faz nada.
"""
from __future__ import annotations

import datetime as dt
import http.client
import json
import os
import sys
import time
import urllib.error
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
import clima  # noqa: E402

URL = "https://apitempo.inmet.gov.br/token/estacao/{tipo}{ini}/{fim}/{cod}/{token}"
PASTA = os.path.join(AQUI, "inmet")
PASSADO_S = int(os.environ.get("INMET_PASSADO_S", "480"))    # tempo máximo, por rodada, buscando anos anteriores
RECENTE_S = 360                                             # tempo máximo, por rodada, lendo os últimos dias
SEGUIDAS = 3                                                # falhas seguidas para considerar o serviço fora do ar
A_CADA_H = 0.8                                              # com o passado completo, só lê se a última leitura tem mais que isto
CONV = {"tx": ("TEMP_MAX", "temp_ar"), "tn": ("TEMP_MIN", "temp_ar"), "tm": ("TEMP_MED", "temp_ar"),
        "ur": ("UMID_MED", "umidade"), "vv": ("VEL_VENTO_MED", "vento")}
MEDIDAS = {"tx": "temperatura máxima (°C)", "tn": "temperatura mínima (°C)", "tm": "temperatura média (°C)",
           "ur": "umidade média (%)", "vv": "vento médio (m/s)"}


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, file=sys.stderr, flush=True)


def num(x):
    try:
        v = float(str(x).replace(",", ".").strip())
    except ValueError:
        return None
    return v if v == v and abs(v) < 9000 else None           # 9999 = falha, na convenção do INMET


class Falha(Exception):
    """Erro de consulta, já sem o endereço (que contém o token)."""


def busca(cod: str, ini: dt.date, fim: dt.date, token: str, tipo: str = "") -> list:
    """tipo "" = leituras por hora; "diaria/" = resumo do dia feito pelo INMET (no máximo 1 ano por pedido)."""
    erro = "?"
    for tent in range(3):
        try:
            req = urllib.request.Request(URL.format(tipo=tipo, ini=ini, fim=fim, cod=cod, token=token),
                                         headers={"User-Agent": "robo-tempo-e-clima"})
            with urllib.request.urlopen(req, timeout=30) as r:
                txt = r.read().decode("utf-8")
            j = json.loads(txt) if txt.strip() else []       # 204 = sem dado no período
            if isinstance(j, list):
                return j
            erro = "resposta inesperada"
        except urllib.error.HTTPError as e:
            erro = f"HTTP {e.code}"
            if e.code in (401, 403):
                break                                        # token recusado: insistir não adianta
        except (OSError, ValueError, http.client.HTTPException) as e:   # só o nome do erro: o texto pode trazer o endereço com o token
            erro = type(e).__name__
        time.sleep(5 * (tent + 1))
    raise Falha(erro) from None


class Inmet:
    def __init__(self, pasta: str, faixas: dict):
        self.pasta = pasta
        self.c = clima.Coletor.__new__(clima.Coletor)         # só para usar os mesmos limites de temperatura, umidade e vento
        self.c.val, self.c.faixas = num, faixas
        d = clima.Coletor._le(os.path.join(pasta, "horas.json"))
        self.h, self.marcas, self.gerado = d.get("est", {}), d.get("marcas", {}), d.get("gerado_em")
        self.pub = {"dia": set(d.get("anos", [])), "conv": set(d.get("anos_conv", []))}
        self.anos, self.mudou = {"dia": {}, "conv": {}}, 0

    def ano(self, sub: str, a: str) -> dict:
        if a not in self.anos[sub]:
            p = os.path.join(self.pasta, sub, a + ".json")
            if a in self.pub[sub] and not os.path.exists(p):
                raise FileNotFoundError(f"{sub}/{a}.json já existe no ramo, mas não veio")
            self.anos[sub][a] = clima.Coletor._le(p) or ({"campos": clima.CAMPOS_DIA, "est": {}} if sub == "dia" else
                                                         {"medidas": MEDIDAS, "est": {}})
        return self.anos[sub][a]["est"]

    # ---------- automáticas ----------
    def registro(self, o: dict):
        """Linha da API -> (chave da hora, registro no formato de clima.py) ou None. HR_MEDICAO é o fim da hora, em UTC."""
        try:
            s = dt.datetime.strptime(o["DT_MEDICAO"] + str(o["HR_MEDICAO"]).zfill(4)[:2], "%Y-%m-%d%H").strftime("%Y%m%d%H")
        except (KeyError, ValueError, TypeError):
            return None
        t = self.c._trio(o.get("TEM_INS"), o.get("TEM_MAX"), o.get("TEM_MIN"), "temp_ar")
        u = self.c._trio(o.get("UMD_INS"), o.get("UMD_MAX"), o.get("UMD_MIN"), "umidade")
        v, g, r = (self.c._ok(o.get(k), f) for k, f in (("VEN_VEL", "vento"), ("VEN_DIR", "direcao"), ("VEN_RAJ", "vento")))
        if v is not None and r is not None and r < v:
            r = None
        if t[0] is None and u[0] is None and v is None and r is None:
            return None
        return s, [1, t[0] or 0, int(t[0] is not None), t[1], t[2], u[0] or 0, int(u[0] is not None), u[1], u[2], v, g, r]

    def guarda(self, cod: str, regs: dict, so_ano: str | None = None):
        """Resume os dias de regs. Um dia já guardado só é trocado por outro com pelo menos as mesmas horas."""
        por = {}
        for s, r in regs.items():
            por.setdefault(clima.dia_local(s), {})[s] = r
        for d, rs in por.items():
            novo = clima.Coletor._resume(rs)
            if novo is None or (so_ano and d[:4] != so_ano):
                continue
            e = self.ano("dia", d[:4]).setdefault(cod, {})
            ant = e.get(d[5:])
            if ant is None or (novo != ant and novo[0] + novo[6] + novo[10] >= ant[0] + ant[6] + ant[10]):
                e[d[5:]] = novo
                self.mudou += 1

    # ---------- convencionais ----------
    def guarda_conv(self, cod: str, linhas: list):
        """Valor do dia já calculado pelo INMET. Leitura vazia não apaga valor guardado (a máxima chega depois da mínima)."""
        for o in linhas:
            try:
                d = dt.date.fromisoformat(o["DT_MEDICAO"])
            except (KeyError, ValueError, TypeError):
                continue
            v = {k: self.c._ok(o.get(n), f) for k, (n, f) in CONV.items()}
            if v["tx"] is not None and v["tn"] is not None and v["tx"] < v["tn"]:
                v["tx"] = v["tn"] = v["tm"] = None           # máxima menor que a mínima: não dá para saber qual está errada
            if all(x is None for x in v.values()):
                continue
            e, n = self.ano("conv", str(d.year)).setdefault(cod, {}), d.timetuple().tm_yday - 1
            for k, x in v.items():
                if x is None:
                    continue
                s = e.setdefault(k, [])
                s.extend([None] * (n + 1 - len(s)))
                x = round(x) if k == "ur" else round(x, 1)
                if s[n] != x:
                    s[n] = x
                    self.mudou += 1
            # a máxima e a mínima podem chegar em rodadas diferentes: confere o dia como ficou
            q = {k: e[k][n] if k in e and n < len(e[k]) else None for k in ("tx", "tn", "tm")}
            if q["tx"] is not None and q["tn"] is not None and q["tx"] < q["tn"]:
                fora = ("tx", "tn", "tm")
            elif q["tm"] is not None and ((q["tx"] is not None and q["tm"] > q["tx"]) or (q["tn"] is not None and q["tm"] < q["tn"])):
                fora = ("tm",)
            else:
                fora = ()
            for k in fora:
                if q[k] is not None:
                    e[k][n] = None

    # ---------- buscas ----------
    def recente(self, est, token, agora):
        """Lê os últimos dias. Devolve (falhas, quantas responderam). As lidas há mais tempo vão primeiro: se o tempo acabar, a fila roda."""
        lim = clima.chave_hora(agora - dt.timedelta(days=clima.DIAS))
        hoje, falhas, ok, seg, t0 = agora.astimezone(clima.UTC).date(), [], 0, 0, time.time()
        lido = self.marcas.setdefault("lido", {})
        for e in sorted(est, key=lambda e: lido.get(e["cod"], "")):
            if seg >= SEGUIDAS or time.time() - t0 > RECENTE_S:
                log(f"INMET: leitura interrompida ({'falhas seguidas' if seg >= SEGUIDAS else 'tempo esgotado'}); {ok} de {len(est)} estações lidas")
                break
            cod, conv = e["cod"], e["tipo"] == "convencional"
            regs = {} if conv else self.h.setdefault(cod, {})
            ult = max(regs) if regs else lim                  # convencional: sempre a janela toda, porque há dado que chega semanas depois
            ini = max(clima.hora(lim).date(), min(clima.hora(ult).date(), hoje) - dt.timedelta(days=2))
            try:
                linhas = busca(cod, ini, hoje, token, "diaria/" if conv else "")
            except Falha as x:
                if str(x) in ("HTTP 401", "HTTP 403"):
                    raise
                falhas.append(f"{cod} ({x})")
                seg += 1
                continue
            seg, ok, lido[cod] = 0, ok + 1, agora.strftime("%Y%m%d%H%M")
            if conv:
                self.guarda_conv(cod, linhas)
                continue
            regs.update(q for q in map(self.registro, linhas) if q)
            for s in [s for s in regs if s < lim]:
                del regs[s]
            self.guarda(cod, regs)                            # o dia cortado no começo da janela não troca o completo: ver guarda()
        return falhas, ok

    def falta(self, est, este):
        """[(ano, estação)] do passado ainda por buscar. marcas["passado"][cod] = próximo ano; abaixo de "de" = terminou."""
        m = self.marcas.setdefault("passado", {})
        return [(m.get(e["cod"], e.get("ate", este)), e) for e in est if m.get(e["cod"], e.get("ate", este)) >= e["de"]]

    def repete(self, est, hoje):
        """Anos que vieram sem nenhuma linha: consultados de novo, em outro dia, antes de aceitar que não há dado. "" = confirmado."""
        z = self.marcas.setdefault("vazios", {})
        return [(int(a), e) for e in est for a, d in z.get(e["cod"], {}).items() if d and d < hoje.isoformat()]

    def passado(self, est, token, agora):
        este, hoje, t0, n = agora.astimezone(clima.FUSO).year, agora.astimezone(clima.UTC).date(), time.time(), 0
        pulados, seg, vazios = set(), 0, 0
        # as convencionais são rápidas e as mais longas: vão antes. Dentro de cada rede, todas avançam juntas, ano a ano
        while time.time() - t0 < PASSADO_S and seg < SEGUIDAS:
            pend = self.falta(est, este)
            fila = [q for q in (pend or self.repete(est, hoje)) if q[1]["cod"] not in pulados]
            if not fila:
                break
            a, e = max(fila, key=lambda q: (q[1]["tipo"] == "convencional", q[0]))
            cod = e["cod"]
            try:
                if e["tipo"] == "convencional":
                    partes = [busca(cod, dt.date(a, 1, 1), min(dt.date(a, 12, 31), hoje), token, "diaria/")]
                    self.guarda_conv(cod, partes[0])
                else:                                         # vai até 1º/1 do ano seguinte: horas que fecham 31/12
                    partes = [busca(cod, ini, min(fim, hoje), token) for ini, fim in
                              ((dt.date(a, 1, 1), dt.date(a, 6, 30)), (dt.date(a, 7, 1), dt.date(a + 1, 1, 1))) if ini <= hoje]
                    self.guarda(cod, dict(q for p in partes for q in map(self.registro, p) if q), str(a))
            except Falha as x:
                if str(x) in ("HTTP 401", "HTTP 403"):
                    raise
                log(f"INMET: {cod}, ano {a}: {x}; fica para outra rodada")
                pulados.add(cod)                              # um ano com erro não pode travar as outras estações
                seg += 1
                continue
            seg, n = 0, n + 1
            z = self.marcas.setdefault("vazios", {}).setdefault(cod, {})
            if all(partes):
                z.pop(str(a), None)
            else:                                             # veio vazio (o ano ou um semestre): pode ser falha passageira
                z[str(a)] = "" if pend == [] else hoje.isoformat()
                vazios += 1
            if pend:
                self.marcas["passado"][cod] = a - 1
            time.sleep(.5)
        if n:
            log(f"INMET: {n} anos do passado em {time.time() - t0:.0f} s; faltam {sum(a - e['de'] + 1 for a, e in self.falta(est, este))}; vazios {vazios}")

    def grava(self, agora, fonte="INMET"):
        for sub, anos in self.anos.items():
            os.makedirs(os.path.join(self.pasta, sub), exist_ok=True)
            for a, j in anos.items():
                clima.Coletor._grava(os.path.join(self.pasta, sub, a + ".json"), j)
        clima.Coletor._grava(os.path.join(self.pasta, "horas.json"), {
            "gerado_em": agora.astimezone(clima.FUSO).isoformat(timespec="minutes"), "fonte": fonte, "marcas": self.marcas,
            "anos": sorted(self.pub["dia"] | set(self.anos["dia"])), "anos_conv": sorted(self.pub["conv"] | set(self.anos["conv"])),
            "campos": ["bits", "soma_t", "n_t", "t_max", "t_min", "soma_ur", "n_ur", "ur_max", "ur_min", "vento", "direcao", "rajada"],
            "est": {k: v for k, v in self.h.items() if v}})


def main():
    token = (os.environ.get("INMET_TOKEN") or "").strip()
    if not token:
        log("::warning::INMET: falta o segredo INMET_TOKEN; nada foi lido")
        return
    with open(os.path.join(AQUI, "inmet_estacoes.json"), encoding="utf-8") as f:
        est = json.load(f)["estacoes"]
    with open(os.path.join(AQUI, "limites.json"), encoding="utf-8") as f:
        x = Inmet(PASTA, json.load(f)["faixas"])
    agora = dt.datetime.now(clima.UTC)
    este, ativas = agora.astimezone(clima.FUSO).year, [e for e in est if e["ativa"]]
    if x.gerado and not x.falta(est, este):
        if (agora - dt.datetime.fromisoformat(x.gerado)).total_seconds() < A_CADA_H * 3600:
            log("INMET: lido há pouco; fica para uma próxima rodada")
            return
    try:
        falhas, ok = x.recente(ativas, token, agora)
    except Falha as e:
        log(f"::warning::INMET: acesso recusado ({e}); confira o segredo INMET_TOKEN")
        return
    if not ok:
        log(f"::warning::INMET: nenhuma estação respondeu: {falhas[:1]}")
        return
    try:
        x.passado(est, token, agora)
    except Falha as e:
        log(f"INMET: o passado continua na próxima rodada ({e})")
    x.grava(agora)
    log("INMET OK", {"automaticas": sum(1 for v in x.h.values() if v), "valores_novos": x.mudou, "falhas": falhas})


if __name__ == "__main__":
    main()
