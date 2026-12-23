"""
Histórico diário das cotas do painel Rios (fluvio/hist/<cod>.json): formato compacto em disco e limpeza dos valores
impossíveis. Usado por atualizar_ana.py. Só biblioteca padrão.

Formato em blocos (desde 23/12/2026): as séries ficam em blocos de dias seguidos, [["AAAA-MM-DD",[v,v,null,v,...]],...], em vez
de {"AAAA-MM-DD": v}. O ramo fluvio-dados tinha 62 MB e o jsDelivr recusa pacotes acima de 50 MB.
  diario   cota média do dia (cm), já limpa: é o que o painel desenha e o que entra nos percentis
  vazao    vazão média do dia (m³/s), sem os dias retirados da cota
  fora     {motivo: blocos com o valor original} dos dias retirados ou corrigidos; fora_q: a vazão desses dias
Nada se perde: le() devolve a série original (diario + fora), e a limpeza é refeita a cada gravação.

Regra de limpeza (testada em 385 mil dias de 35 estações boas: 0,014% de falsos positivos), a partir de 1996:
  metros   13 estações da CHESF mandaram metros no lugar de centímetros de 30/09/2020 a 31/05/2021: ×100 (corrigido)
  escala   a mais de 1.500 cm da mediana dos últimos 700 dias válidos (e os dias em que a unidade mudou no meio)
  regua    30 dias ou mais seguidos nessa situação: a estação mudou de referência (cota local x altitude), não é erro
           de leitura. A referência que vale é a dos últimos 60 dias válidos, quando eles já estão todos nela
  codigo   6666, 7777, 8888, 9999...: códigos de falha
  zero     cai de mais de 30 cm para perto de zero de um dia para o outro (rio que seca devagar passa)
  pico     um dia que se afasta dos dois vizinhos mais de 500 cm (lago: 150 cm) e volta
  travado  só na telemetria: 15 dias ou mais com a mesma média, em 0,1 cm
Degrau de régua (zero da régua que muda) NÃO é corrigido aqui: precisa de tabela conferida, estação por estação.
"""
import datetime as dt, json, os, statistics

FORMATO = 4                 # mudar a regra ou o formato: somar 1 (o robô regrava todos os arquivos na execução seguinte)
DESDE = "1996-01-01"        # a limpeza vale para o período dos percentis
LIM_ESCALA = 1500           # cm
CODIGOS = {6666, 7777, 8888, 9998, 9999, 99998, 99999}
METROS = set("45470900 46150001 46360001 47771000 48570000 49210070 49210080 52370010 52568080 52570100 52697080 52698000 52811100".split())
METROS_INI, METROS_FIM, METROS_MISTO = "2020-09-30", "2021-05-31", ("2020-09-29", "2021-06-01")


def _n(d):
    return dt.date.fromisoformat(d).toordinal()


def blocos(dic):
    """{dia: valor} -> [[1º dia, [v, v, ...]], ...]. Falhas de até 3 dias ficam como null dentro do bloco."""
    out, ult = [], None
    for d in sorted(dic):
        o, v = _n(d), dic[d]
        if v is None:
            continue
        v = int(v) if float(v).is_integer() else v
        if ult is not None and o - ult <= 4:
            out[-1][1].extend([None] * (o - ult - 1)); out[-1][1].append(v)
        else:
            out.append([d, [v]])
        ult = o
    return out


def dias(x):
    """desfaz blocos(); aceita também o formato antigo {dia: valor}"""
    if not x:
        return {}
    if isinstance(x, dict):
        return dict(x)
    out = {}
    for d0, vs in x:
        o = _n(d0)
        for i, v in enumerate(vs):
            if v is not None:
                out[dt.date.fromordinal(o + i).isoformat()] = v
    return out


def _json(p):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except Exception:  # noqa
        return {"anos": [], "sem": [], "diario": {}}


def le(p, estrito=False):
    """histórico com a série ORIGINAL (sem limpeza), para acrescentar dados e regravar com salva().
    estrito: arquivo ilegível é erro, em vez de história vazia (para não regravar por cima)"""
    if estrito:
        with open(p, encoding="utf-8") as f:
            json.load(f)
    h = _json(p)
    di, vz = dias(h.get("diario")), dias(h.get("vazao"))
    for x in (h.pop("fora", None) or {}).values():
        di.update(dias(x))
    vz.update(dias(h.pop("fora_q", None)))
    h["diario"] = dict(sorted(di.items()))
    if vz or "vazao" in h:
        h["vazao"] = dict(sorted(vz.items()))
    h.pop("f", None)
    return h


def le_limpo(p):
    """histórico com a série já limpa (a mesma que o painel desenha)"""
    h = _json(p)
    h["diario"] = dias(h.get("diario")); h["vazao"] = dias(h.get("vazao"))
    return h


def atual(p):
    """o arquivo já está no formato e na regra atuais?"""
    try:
        with open(p, encoding="utf-8") as f:
            return f.read(8).startswith('{"f":%d,' % FORMATO)
    except OSError:
        return False


def limpa(bruto, tipo, cod, tele):
    """bruto {dia: cota}; tipo da estação (tipo_estacao); tele(dia) = veio da telemetria?
    Devolve (limpo, fora): fora = {motivo: {dia: valor original}}."""
    ds = sorted(d for d in bruto if d >= DESDE)
    v = [float(bruto[d]) for d in ds]
    n, lago, m, o = len(ds), tipo == "reservatorio", [""] * len(ds), [_n(d) for d in ds]
    metros = set()
    if cod in METROS:
        resto = [x for x, d in zip(v, ds) if not METROS_INI <= d <= METROS_FIM and d not in METROS_MISTO]
        med = statistics.median(resto) if resto else None
        for i, d in enumerate(ds):
            if METROS_INI <= d <= METROS_FIM and not (med and v[i] > .5 * med):      # já em cm: não mexe
                v[i] = round(v[i] * 100, 1); metros.add(i)
            elif d in METROS_MISTO:
                m[i] = "escala"
    if n:
        med = statistics.median(v)
        for i in range(n):
            if v[i] in CODIGOS and not (lago and abs(v[i] - med) < LIM_ESCALA):
                m[i] = "codigo"
        rec = [v[i] for i in range(n) if not m[i]][-700:]
        mr = statistics.median(rec) if rec else med
        ult60 = rec[-60:]
        if len(ult60) >= 30:                    # a régua mudou e a série recente já está toda na referência nova
            mu = statistics.median(ult60)
            if abs(mu - mr) > LIM_ESCALA and sum(abs(x - mu) <= LIM_ESCALA for x in ult60) >= .9 * len(ult60):
                mr = mu
        for i in range(n):
            if not m[i] and abs(v[i] - mr) > LIM_ESCALA:
                m[i] = "escala"
        i = 0
        while i < n:                            # sequência longa e coerente fora da escala = outra referência da régua
            if m[i] != "escala":
                i += 1; continue
            j = i
            while j + 1 < n and m[j + 1] == "escala" and abs(v[j + 1] - v[j]) <= LIM_ESCALA:
                j += 1
            if j - i + 1 >= 30:
                for k in range(i, j + 1):
                    m[k] = "regua"
            i = j + 1
        ult = None
        for i in range(n):
            if m[i]:
                continue
            if ult is not None and ult > 30 and -1 < v[i] <= max(.5, .06 * ult):
                m[i] = "zero"; continue
            ult = v[i]
        lp = 150 if lago else 500
        ix = [i for i in range(n) if not m[i]]
        for a, b, c in zip(ix, ix[1:], ix[2:]):
            if o[c] - o[a] <= 6 and abs(v[b] - v[a]) > lp and abs(v[b] - v[c]) > lp and abs(v[a] - v[c]) < lp / 2:
                m[b] = "pico"
        ix = [i for i in range(n) if not m[i] and tele(ds[i])]
        i = 0
        while i < len(ix):
            j = i
            while j + 1 < len(ix) and v[ix[j + 1]] == v[ix[i]] and o[ix[j + 1]] - o[ix[j]] <= 2:
                j += 1
            if j - i + 1 >= 15:
                for k in ix[i:j + 1]:
                    m[k] = "travado"
            i = j + 1
    limpo = {d: x for d, x in bruto.items() if d < DESDE}
    fora = {}
    for i, d in enumerate(ds):
        if m[i]:
            fora.setdefault(m[i], {})[d] = bruto[d]
        else:
            limpo[d] = v[i]
            if i in metros:
                fora.setdefault("metros", {})[d] = bruto[d]
    return limpo, fora


def outra_regua(p, cota):
    """a leitura atual está fora da escala da série limpa (a régua mudou de referência)? Então o percentil não vale"""
    v = [x for d, x in sorted(dias(_json(p).get("diario")).items()) if d >= DESDE][-700:]
    return bool(v) and abs(cota - statistics.median(v)) > LIM_ESCALA


def salva(p, h, tipo, tele, percentis):
    """h com a série original; grava a versão limpa, os percentis dela e, à parte, o que foi retirado"""
    cod = os.path.basename(p)[:-5]
    limpo, fora = limpa(h["diario"], tipo, cod, tele)
    ruins = {d for k, x in fora.items() if k != "metros" for d in x}
    vz = h.get("vazao") or {}
    out = {"f": FORMATO}
    out.update({k: x for k, x in h.items() if k not in ("f", "diario", "vazao", "pct", "fora", "fora_q")})
    out["pct"] = percentis(limpo)
    out["diario"] = blocos(limpo)
    if "vazao" in h:
        out["vazao"] = blocos({d: x for d, x in vz.items() if d not in ruins})
    if fora:
        out["fora"] = {k: blocos(x) for k, x in sorted(fora.items())}
        q = {d: x for d, x in vz.items() if d in ruins}
        if q:
            out["fora_q"] = blocos(q)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p + ".tmp", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(p + ".tmp", p)
    return len(ruins), len(fora.get("metros") or {})
