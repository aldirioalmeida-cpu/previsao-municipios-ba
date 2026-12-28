"""Temperatura, umidade e vento das PCDs do INEMA: valores por hora e resumo por dia.

Usado por gerar_telemetria.py, que entrega aqui cada mensagem (GOES) e cada linha (celulares) que lê. Entram só as
meteorológicas (CL) e as pluviométricas (PR); hidrológicas e barragens ficam de fora (decisão do INEMA, 24/12/2026).
A chuva não entra no resumo: o valor do dia é o do SEIA, com fechamento às 9h. Só as últimas horas ficam, para telemetria/chuva24.py.

Saídas (ramo dados-telemetria):
  telemetria/clima/horas.json      valores por hora dos últimos 35 dias e até onde a leitura do passado chegou
  telemetria/clima/chuva24.json    chuva por hora das últimas 52 h {estação: {hora: [bits, mm]}}; o que passa disso é apagado
  telemetria/clima/dia/AAAA.json   um resumo por estação e dia (0h às 24h, hora da Bahia); nunca é apagado
Sensores com defeito confirmado: telemetria/clima_fora.json (estação -> "temp_umid", "temp", "umid" e/ou "vento"). O que estiver ali não entra
e sai do que já foi guardado; "ate" (AAAA-MM-DD), quando o sensor for trocado, volta a aceitar os dias seguintes.
Hora: a chave AAAAMMDDHH (UTC) é o FIM da hora, isto é, 2026122420 vale de 19h01 a 20h00 UTC.
Estação: a chave é o código (CL/PR), não o transmissor, que pode mudar de lugar. Código repetido leva "@transmissor".
"""
from __future__ import annotations

import datetime as dt
import json
import math
import os

UTC = dt.timezone.utc
FUSO = dt.timezone(dt.timedelta(hours=-3))
DIAS = 35
METEO = {"Meteorológica Hobeco", "Meteorológica Campbell"}
PLUVIO = {"Pluviométrica Campbell", "Pluviométrica Ativa (Porto Sul)"}
CEL = {"Pluviométrica DualBase"}
# registro da hora: [leituras já somadas (bits), soma T, n T, T máx, T mín, soma UR, n UR, UR máx, UR mín, vento, direção, rajada]
UR_PISO = 5          # umidade abaixo disto é falha da sonda (várias caem a ~0% de madrugada, com o ar quase saturado): descarta
CH_MAX = 150         # chuva de uma hora (mm) acima disto é falha; entre 80 e 150 o painel mostra em conferência
BITS, ST, NT, TX, TN, SU, NU, UX, UN, VV, VD, VR = range(12)
CAMPOS_DIA = ["horas_t", "t_med", "t_max", "hora_t_max", "t_min", "hora_t_min", "horas_ur", "ur_med", "ur_min", "hora_ur_min",
              "horas_vento", "vento_med", "rajada", "dir_rajada", "hora_rajada", "suspeito"]


def chave_hora(t: dt.datetime) -> str:
    """Fim da hora a que a leitura feita em t pertence (20:00 fica em 20; 20:10 fica em 21)."""
    t = t.astimezone(UTC)
    f = t.replace(minute=0, second=0, microsecond=0)
    return (f if t == f else f + dt.timedelta(hours=1)).strftime("%Y%m%d%H")


def hora(k: str) -> dt.datetime:
    return dt.datetime.strptime(k, "%Y%m%d%H").replace(tzinfo=UTC)


def dia_local(k: str) -> str:
    return (hora(k) - dt.timedelta(minutes=1)).astimezone(FUSO).date().isoformat()


def chaves(est: dict) -> dict:
    """{(rede, id): chave da estação} das que entram no histórico."""
    todas = [(r, e) for r in ("goes", "celular") for e in est[r] if e["tipo"] in METEO | PLUVIO | CEL]
    cods = [str(e.get("cod") or e["id"]).upper() for _, e in todas]
    out = {}
    for (r, e), c in zip(todas, cods):
        out[(r, e["id"])] = c if cods.count(c) == 1 or r == "celular" else f"{c}@{e['id']}"
    return out


class Coletor:
    def __init__(self, pasta: str, est: dict, faixas: dict, val, campos, cel_campos, norm):
        self.pasta, self.faixas, self.val, self.campos, self.norm = pasta, faixas, val, campos, norm
        self.cel_campos = [c[0] for c in cel_campos]
        self.cel_nome = {norm(c[0]): c[0] for c in cel_campos}
        self.ch = chaves(est)
        self.tipo = {(r, e["id"]): e["tipo"] for r in ("goes", "celular") for e in est[r]}
        d = self._le(os.path.join(pasta, "horas.json"))
        self.h = d.get("est", {})
        self.marcas = d.get("marcas", {})
        self.ch24 = self._le(os.path.join(pasta, "chuva24.json")).get("est", {})
        self.anos = set(d.get("anos", []))
        self.falhas = 0
        self.fora = self._le(os.path.join(os.path.dirname(os.path.abspath(__file__)), "clima_fora.json")).get("estacoes", {})

    def _limpa(self, k, dia, r, i_tu, i_t, i_u, i_v, vazio):
        """Apaga do registro r o que a lista de sensores com defeito manda desconsiderar naquele dia."""
        x = self.fora.get(k)
        if x and dia <= (x.get("ate") or "9999"):
            for s, ii in (("temp_umid", i_tu), ("temp", i_t), ("umid", i_u), ("vento", i_v)):
                for i in ii if s in x["sensores"] else ():
                    r[i] = vazio.get(i)
        return r

    @staticmethod
    def _le(p):
        """{} só quando o arquivo não existe; arquivo ilegível interrompe, para não apagar o histórico."""
        if not os.path.exists(p):
            return {}
        with open(p, encoding="utf-8") as f:
            return json.load(f)

    # ---------- limites ----------
    def _ok(self, txt, tipo):
        v = self.val(txt)
        fx = self.faixas[tipo]
        if v is None or not (fx["min"] <= v <= fx["max"]):
            return None
        if tipo == "umidade" and v < UR_PISO:
            return None
        return None if v == 0 and tipo == "temp_ar" else v                   # 0 exato é sonda desligada

    def _trio(self, med, mx, mn, tipo):
        """(média, máx., mín.) coerentes; None no que faltar. Se a ordem não fecha, descarta os três."""
        a, b, c = self._ok(med, tipo), self._ok(mx, tipo), self._ok(mn, tipo)
        if tipo == "umidade" and c is None and (self.val(mn) is not None or a is None):
            return None, None, None                                          # a mínima da hora caiu a ~0: a hora toda é suspeita
        if a is None and b is not None and c is not None:
            a = (b + c) / 2
        if a is None:
            return None, None, None
        b, c = a if b is None else b, a if c is None else c
        lim = 12 if tipo == "temp_ar" else 60                                # variação máxima aceita dentro da hora
        if not (c - .15 <= a <= b + .15) or b - c > lim:
            return None, None, None
        return a, max(a, b), min(a, c)

    # ---------- soma ----------
    def _junta(self, k, quando, bit, t, u, vento=(None, None, None)):
        est = self.h.setdefault(k, {})
        s = chave_hora(quando)
        r = est.get(s)
        if r is None:
            r = est[s] = [0, 0, 0, None, None, 0, 0, None, None, None, None, None]
        if r[BITS] & bit:                                                    # leitura repetida: retransmissão ou arquivo relido
            return
        if t[0] is None and u[0] is None and vento[0] is None and vento[2] is None:
            if not r[BITS]:
                del est[s]
            return
        r[BITS] |= bit
        for (m, mx, mn), so, n, x, i in ((t, ST, NT, TX, TN), (u, SU, NU, UX, UN)):
            if m is None:
                continue
            r[so] = round(r[so] + m, 2)
            r[n] += 1
            r[x] = round(mx if r[x] is None else max(r[x], mx), 2)
            r[i] = round(mn if r[i] is None else min(r[i], mn), 2)
        for i, v in zip((VV, VD, VR), vento):
            if v is not None:
                r[i] = round(v, 1)

    # ---------- entradas ----------
    def goes(self, ident: str, quando: dt.datetime, texto: str):
        k = self.ch.get(("goes", ident))
        if not k:
            return
        tipo, f = self.tipo[("goes", ident)], self.campos(texto)
        base = quando.astimezone(UTC).replace(minute=0, second=0, microsecond=0)   # a mensagem traz a hora que acabou de fechar
        if tipo in METEO and len(f) >= 13:
            v = (self._ok(f[17], "vento"), self._ok(f[18], "direcao"), self._ok(f[19], "vento")) if len(f) > 19 else (None,) * 3
            if v[0] is not None and v[2] is not None and v[2] < v[0]:
                v = (v[0], v[1], None)                                       # rajada menor que o vento médio: descarta
            self._junta(k, base, 1, self._trio(f[7], f[8], f[9], "temp_ar"), self._trio(f[10], f[11], f[12], "umidade"), v)
        elif tipo in PLUVIO and len(f) >= 9 and len(f) % 9 == 0:
            for i in range(0, len(f), 9):
                b = f[i:i + 9]
                self._junta(k, base, 1 << (i // 9), self._trio(b[3], b[4], b[5], "temp_ar"), self._trio(b[6], b[7], b[8], "umidade"))

    def celular(self, ident: str, quando: dt.datetime, r: list, cab, num):
        k = self.ch.get(("celular", ident))
        if not k:
            return
        a = {}
        if cab and len(cab) == len(r):
            for n, x in zip(cab, r):
                c = self.cel_nome.get(self.norm(n.split(".")[-1]).rstrip("_"))
                if c:
                    a[c] = x
        else:
            ini = 3 if len(r) > 2 and num(r[1]) is not None else 2
            a = {c: r[ini + j] for j, c in enumerate(self.cel_campos) if ini + j < len(r)}
        g = lambda n: a.get(n, "")
        t = self._trio(g("TemperaturadoAr"), g("TemperaturadoAr_Max"), g("TemperaturadoAr_Min"), "temp_ar")
        u = self._trio(g("UmidadedoAr"), g("UmidadedoAr_Max"), g("UmidadedoAr_Min"), "umidade")
        self._junta(k, quando, 1 << (quando.minute // 10), t, u)

    def chuva(self, rede: str, ident: str, quando: dt.datetime, mm):
        """Chuva de uma mensagem GOES (a hora que fechou) ou de uma linha de celular (10 min)."""
        k = self.ch.get((rede, ident))
        if not k or mm is None or not 0 <= mm <= CH_MAX:
            return
        goes = rede == "goes"
        s = chave_hora(quando.astimezone(UTC).replace(minute=0, second=0, microsecond=0) if goes else quando)
        bit = 1 if goes else 1 << (quando.minute // 10)
        r = self.ch24.setdefault(k, {}).setdefault(s, [0, 0])
        if not r[0] & bit:                                                   # leitura repetida não soma de novo
            r[0] |= bit
            r[1] = round(r[1] + mm, 2)

    # ---------- resumo do dia ----------
    @staticmethod
    def _resume(regs: dict):
        """regs {hora: registro} de um dia -> lista na ordem de CAMPOS_DIA (None sem leitura)."""
        hl = lambda s: ((hora(s).astimezone(FUSO).hour + 23) % 24) + 1       # 1 a 24, fim da hora na Bahia
        T = [(s, r) for s, r in sorted(regs.items()) if r[NT]]
        U = [(s, r) for s, r in sorted(regs.items()) if r[NU]]
        V = [(s, r) for s, r in sorted(regs.items()) if r[VV] is not None]
        R = [(s, r) for s, r in sorted(regs.items()) if r[VR] is not None]
        if not (T or U or V or R):
            return None
        o = dict.fromkeys(CAMPOS_DIA)
        o["horas_t"], o["horas_ur"], o["horas_vento"], o["suspeito"] = len(T), len(U), len(V), 0
        if T:
            x, n = max(T, key=lambda q: q[1][TX]), min(T, key=lambda q: q[1][TN])
            o["t_med"] = round(sum(r[ST] / r[NT] for _, r in T) / len(T), 1)
            o["t_max"], o["hora_t_max"], o["t_min"], o["hora_t_min"] = x[1][TX], hl(x[0]), n[1][TN], hl(n[0])
            amp = x[1][TX] - n[1][TN]
            perto = lambda s, z: s != z and abs(hora(s) - hora(z)) <= dt.timedelta(hours=1)
            vx, vn = [abs(r[TX] - x[1][TX]) for s, r in T if perto(s, x[0])], [abs(r[TN] - n[1][TN]) for s, r in T if perto(s, n[0])]
            # para conferência, sem apagar: sensor travado, amplitude impossível, recorde ou pico isolado
            o["suspeito"] = int((len(T) >= 18 and amp < .5) or amp > 28 or x[1][TX] > 43 or n[1][TN] < 3
                                or (bool(vx) and min(vx) > 5) or (bool(vn) and min(vn) > 5))
        if U:
            n = min(U, key=lambda q: q[1][UN])
            o["ur_med"] = round(sum(r[SU] / r[NU] for _, r in U) / len(U))
            o["ur_min"], o["hora_ur_min"] = round(n[1][UN]), hl(n[0])
        if V:
            o["vento_med"] = round(sum(r[VV] for _, r in V) / len(V), 1)
        if R:
            x = max(R, key=lambda q: q[1][VR])
            if x[1][VR] > 0 or (V and len(R) < 12):                          # zero o dia todo, ou sem vento médio: anemômetro parado
                o["rajada"], o["dir_rajada"], o["hora_rajada"] = x[1][VR], x[1][VD], hl(x[0])
        return [o[c] for c in CAMPOS_DIA]

    def fecha(self, agora: dt.datetime):
        """Grava as horas e atualiza os dias. Um dia já guardado só é trocado por outro com pelo menos as mesmas horas."""
        lim = chave_hora(agora - dt.timedelta(days=DIAS))
        fut = chave_hora(agora + dt.timedelta(hours=1))
        anos, mudou = {}, 0
        for k, regs in self.h.items():
            for s in [s for s in regs if s < lim or s > fut]:
                del regs[s]
            por = {}
            for s, r in regs.items():
                self._limpa(k, dia_local(s), r, range(ST, UN + 1), (ST, NT, TX, TN), (SU, NU, UX, UN), (VV, VD, VR), {ST: 0, NT: 0, SU: 0, NU: 0})
                if r[UN] is not None and r[UN] < UR_PISO:                     # guardado antes desta regra
                    r[SU], r[NU], r[UX], r[UN] = 0, 0, None, None
                por.setdefault(dia_local(s), {})[s] = r
            for d, rs in por.items():
                novo = self._resume(rs)
                if novo is None:
                    continue
                a = d[:4]
                if a not in anos:
                    p = os.path.join(self.pasta, "dia", a + ".json")
                    if a in self.anos and not os.path.exists(p):
                        raise FileNotFoundError(f"dia/{a}.json já existe no ramo, mas não veio")
                    anos[a] = self._le(p) or {"campos": CAMPOS_DIA, "est": {}}
                e = anos[a]["est"].setdefault(k, {})
                ant = e.get(d[5:])
                total = lambda q: q[0] + q[6] + q[10]
                velha = ant is not None and ant[8] is not None and ant[8] < UR_PISO   # ur_min guardada antes da regra: refaz
                if ant is None or velha or (total(novo) >= total(ant) and novo != ant):
                    e[d[5:]] = novo
                    mudou += 1
        # o que já estava guardado das estações com defeito
        c = {n: i for i, n in enumerate(CAMPOS_DIA)}
        tu, vt = [*range(c["horas_t"], c["hora_ur_min"] + 1), c["suspeito"]], range(c["horas_vento"], c["hora_rajada"] + 1)
        te, um = [*range(c["horas_t"], c["hora_t_min"] + 1), c["suspeito"]], range(c["horas_ur"], c["hora_ur_min"] + 1)
        for a in sorted(self.anos | set(anos)) if self.fora else ():
            j = anos.get(a) or self._le(os.path.join(self.pasta, "dia", a + ".json"))
            for k in set(self.fora) & set(j.get("est", {})):
                for d, r in list(j["est"][k].items()):
                    self._limpa(k, f"{a}-{d}", r, tu, te, um, vt, {c["horas_t"]: 0, c["horas_ur"]: 0, c["horas_vento"]: 0, c["suspeito"]: 0})
                    if not (r[c["horas_t"]] or r[c["horas_ur"]] or r[c["horas_vento"]] or r[c["rajada"]] is not None):
                        del j["est"][k][d]
                if not j["est"][k]:
                    del j["est"][k]
            if j:
                anos[a] = j
        self.h = {k: v for k, v in self.h.items() if v}
        os.makedirs(os.path.join(self.pasta, "dia"), exist_ok=True)
        for a, j in anos.items():
            self._grava(os.path.join(self.pasta, "dia", a + ".json"), j)
        l24 = chave_hora(agora - dt.timedelta(hours=52))                     # 48 h e a folga de quem transmite atrasado
        self.ch24 = {k: v for k, v in ((k, {s: r for s, r in v.items() if l24 < s <= fut}) for k, v in self.ch24.items()) if v}
        self._grava(os.path.join(self.pasta, "chuva24.json"), {"campos": ["bits", "mm"], "est": self.ch24})
        self._grava(os.path.join(self.pasta, "horas.json"), {
            "gerado_em": agora.astimezone(FUSO).isoformat(timespec="minutes"), "marcas": self.marcas, "anos": sorted(self.anos | set(anos)),
            "campos": ["bits", "soma_t", "n_t", "t_max", "t_min", "soma_ur", "n_ur", "ur_max", "ur_min", "vento", "direcao", "rajada"],
            "est": self.h})
        return {"estacoes": len(self.h), "dias_atualizados": mudou, "falhas": self.falhas}

    @staticmethod
    def _grava(p, obj):
        with open(p + ".tmp", "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        os.replace(p + ".tmp", p)
