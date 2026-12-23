"""Marcas das estações de rio para o painel (fluvio/estacoes.json, campo "obs"): explicam oscilações que não são cheia.

  usina  nível controlado por usina hidrelétrica: reservatório ou trecho logo abaixo de UHE/PCH/CGH (pelo nome e tipo), mais a
         lista de marcas_estacoes.json. As estações que levam nome de usina mas medem o rio acima dela (ex.: "Uhe Sobradinho
         Montante 2", em Ibotirama) NÃO entram: ali uma subida pode ser cheia de verdade.
  mare   influência da maré (lista em marcas_estacoes.json)
  capt   influência de captação de água rio acima (lista em marcas_estacoes.json)
  verif  leitura em verificação: o padrão não parece o de um rio. NÃO afirma defeito; só o operador confirma.

A marca só tira a estação do destaque "subindo" e da "maior subida" e acrescenta uma ressalva na ficha: o nível, a situação e os
alertas de cheia continuam aparecendo. As de "verif" são recalculadas a cada rodada e somem quando a leitura volta ao normal.
marcas_estacoes.json: {"ativo": true|false, "estacoes": {"<código>": {"k": "usina"|"mare"|"capt"|"verif"|"ok", "m": "texto"}}}
("ok" = nunca marcar esta estação). Só Python padrão."""
import datetime as dt, math, re

USINA = re.compile(r"\b(UHES?|PCHS?|CGHS?)\b", re.I)
TEXTO = {"usina": "nível controlado por usina: sobe e desce com a operação",
         "mare": "influência da maré: sobe e desce todos os dias",
         "capt": "influência de captação rio acima: sobe e desce com a retirada de água"}


def _pontos(s):
    return [(k, v) for k, v in enumerate((s or {}).get("cota") or []) if v is not None]


def valores_repetidos(p):
    """poucos valores fixos que se alternam (ex.: 100 cm às 7 h e 32 cm às 17 h, por semanas)"""
    if len(p) < 14 or p[-1][0] - p[0][0] < 7 * 24:
        return None
    vs = sorted({v for _k, v in p})
    trocas = sum(1 for a, b in zip(p, p[1:]) if a[1] != b[1])
    if 2 <= len(vs) <= 3 and vs[-1] - vs[0] >= 20 and trocas >= .5 * (len(p) - 1):
        return "repete sempre os mesmos valores (" + " e ".join(f"{v:g}" for v in vs) + " cm)"
    return None


def ritmo_do_sol(s, tipo):
    """cai todo dia no meio do dia e volta à noite (sensor afetado pelo sol). Só em estação de rio: abaixo de usina é operação."""
    if tipo != "rio":
        return None
    t0 = dt.datetime.strptime(s["t0"], "%Y-%m-%dT%H:%M"); dias = {}
    for k, v in _pontos(s)[-14 * 24:]:
        t = t0 + dt.timedelta(hours=k); dias.setdefault(t.date(), []).append((v, t.hour))
    dias = [d for d in dias.values() if len(d) >= 20]
    if len(dias) < 7:
        return None
    bons = 0
    for d in dias:
        mn, mx = min(d), max(d); noite = [v for v, h in d if h <= 5]
        if mx[0] - mn[0] >= 30 and 9 <= mn[1] <= 15 and noite and min(noite) - mn[0] >= .6 * (mx[0] - mn[0]):
            bons += 1
    return "cai todos os dias no meio do dia e volta à noite" if bons >= .8 * len(dias) else None


def parada(s, vizinhas):
    """mesmo valor exato há 7 dias ou mais, enquanto choveu na estação ou o mesmo rio variou perto dali (vizinhas)"""
    p = _pontos(s)
    if len(p) < 10:
        return None
    k = len(p) - 1
    while k > 0 and p[k - 1][1] == p[-1][1]:
        k -= 1
    ini, fim = p[k][0], p[-1][0]
    if fim - ini < 7 * 24 or len(p) - k < 10:
        return None
    ch = sum(v for v in (s.get("chuva") or [])[ini:fim + 1] if v)
    t0 = dt.datetime.strptime(s["t0"], "%Y-%m-%dT%H:%M"); a, b = t0 + dt.timedelta(hours=ini), t0 + dt.timedelta(hours=fim)
    varia = 0
    for z in vizinhas:
        z0 = dt.datetime.strptime(z["t0"], "%Y-%m-%dT%H:%M")
        vs = [v for q, v in _pontos(z) if a <= z0 + dt.timedelta(hours=q) <= b]
        if len(vs) >= 10:
            varia = max(varia, max(vs) - min(vs))
    if ch < 30 and varia < 20:
        return None                                        # pode ser água parada de verdade
    return f"parada no mesmo valor há {(fim - ini) // 24} dias, mesmo com " + ("chuva na estação" if ch >= 30 else "variação em estação próxima do mesmo rio")


def km(a, b):
    y = math.radians((a["la"] + b["la"]) / 2)
    return 111.2 * math.hypot(a["la"] - b["la"], (a["lo"] - b["lo"]) * math.cos(y))


def marca(e, s, vizinhas, cfg):
    """{"k", "m"} ou None. e = cadastro (c, n, tipo, la, lo); s = série horária; vizinhas = [(cadastro, série)] do mesmo rio"""
    m = (cfg.get("estacoes") or {}).get(e["c"]) or {}
    if m.get("k") == "ok":
        return None
    if m.get("k") == "verif":
        return {"k": "verif", "m": m.get("m") or "padrão incomum"}
    if s and s.get("t0"):
        usina = m.get("k") == "usina"
        porque = valores_repetidos(_pontos(s)) or (None if usina or m.get("k") in ("mare", "capt") else ritmo_do_sol(s, e.get("tipo"))) or (
            None if e.get("tipo") == "reservatorio" else parada(s, [z for v, z in vizinhas if v.get("tipo") != "reservatorio" and km(e, v) <= 40
                                                                    and z and z.get("t0") and not valores_repetidos(_pontos(z))]))
        if porque:
            return {"k": "verif", "m": porque}
    k = m.get("k") or ("usina" if USINA.search(e.get("n") or "") and e.get("tipo") in ("jusante", "reservatorio") else None)
    return {"k": k, "m": m.get("m") or TEXTO[k]} if k else None
