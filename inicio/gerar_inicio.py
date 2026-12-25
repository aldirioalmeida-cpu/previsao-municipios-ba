"""Resumo da página inicial de Tempo e Clima -> inicio/resumo.json (poucas dezenas de kB)

A página inicial não baixa mais os arquivos grandes de cada robô: este script junta, a cada hora, só o que ela mostra:
  mun     previsão de hoje e amanhã nos 417 municípios (cidade, Open-Meteo/ECMWF) + nível automático e risco de fogo
  alertas alertas automáticos de hoje e amanhã por tipo (mesmos limiares do painel de alertas) e risco de fogo
  focos   focos de calor nas últimas 24 h (satélite de referência do INPE) e nas 24 h anteriores
  chuva   maiores chuvas do último dia pluviométrico do SEIA (9h a 9h); só entra o que passar de 5 mm
  rios    situação das estações fluviométricas pelas cotas do boletim da Sala de Situação
  seca    último mapa do Monitor de Secas (% da área da Bahia por classe)
  clima   fase do ENOS e tendência de chuva do próximo mês (NMME)
Cada parte é independente: se uma fonte falhar, o robô tenta de novo; se não der, repete a parte do resumo anterior enquanto
ela ainda vale (REPETE); só depois disso a parte sai nula e a página mostra "indisponível" nela.
Uso: python inicio/gerar_inicio.py   (na raiz do repositório; lê os dados publicados pelos outros robôs)
"""
import datetime
import http.client
import json
import math
import os
import sys
import time
import unicodedata
import urllib.error
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.environ.get("GITHUB_REPOSITORY", "aldirioalmeida-cpu/previsao-municipios-ba")
RAW = "https://raw.githubusercontent.com/%s/" % REPO
SAIDA = os.path.join(RAIZ, "inicio", "resumo.json")
LIMIAR_CHUVA = 5.0          # mm em 24 h: abaixo disso, "sem chuva significativa na rede de monitoramento"
BA = datetime.timezone(datetime.timedelta(hours=-3))
AGORA = datetime.datetime.now(BA)
ERROS = {}


ESPERAS = (3, 8, 20, 40)    # s entre as tentativas: o servidor de arquivos do GitHub às vezes responde 503 por alguns segundos
ESPERA_MAX = 240            # s de espera somados na rodada inteira, para uma queda longa não estourar o tempo do robô
_esperou = [0]


def baixar(url):
    """lê um JSON; tenta de novo quando o servidor falha (429, 5xx, sem conexão, resposta cortada); 404 não se repete"""
    for t in range(len(ESPERAS) + 1):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "inema-inicio"}), timeout=120) as f:
                return json.load(f)
        except urllib.error.HTTPError as e:
            if e.code != 429 and e.code < 500:
                raise
            erro = e
        except (OSError, http.client.HTTPException, ValueError) as e:
            erro = e
        if t == len(ESPERAS) or _esperou[0] + ESPERAS[t] > ESPERA_MAX:
            raise erro
        _esperou[0] += ESPERAS[t]
        time.sleep(ESPERAS[t])


def ler(ramo, arq):
    """arquivo do ramo de dados do robô; se o ramo ainda não existir, do ramo principal; em teste, da pasta local"""
    local = os.environ.get("INICIO_LOCAL")
    if local:
        p = os.path.join(local, arq.replace("/", "__"))
        if os.path.exists(p):
            with open(p, encoding="utf-8") as f:
                return json.load(f)
    for r in ([ramo] if ramo else []) + ["main"]:
        try:
            return baixar(RAW + r + "/" + arq)
        except Exception as e:
            print("aviso: %s@%s: %s" % (arq, r, e), file=sys.stderr)
            if getattr(e, "code", None) != 404:     # o servidor falhou, não é que o ramo não exista
                raise RuntimeError("%s: %s" % (arq, e))
    raise RuntimeError("não encontrei " + arq)


def parte(nome):
    def deco(fn):
        def roda(*a):
            try:
                return fn(*a)
            except Exception as e:
                ERROS[nome] = "%s: %s" % (type(e).__name__, e)
                print("aviso: parte %s ficou de fora: %s" % (nome, ERROS[nome]), file=sys.stderr)
                return None
        return roda
    return deco


def chave(s):
    s = unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().lower()
    s = "".join(c for c in s if c.isalnum())
    return {"ibirapoa": "ibirapua", "lafayette": "lafaiete"}.get(s, s)


HOJE = AGORA.date().isoformat()
AMANHA = (AGORA.date() + datetime.timedelta(days=1)).isoformat()
# três dias: se o resumo atrasar (o agendamento do GitHub às vezes pula horas), o "amanhã" da página
# continua existindo no dia seguinte, porque a página procura as datas pelo calendário e não pela posição
DIAS = [HOJE, AMANHA, (AGORA.date() + datetime.timedelta(days=2)).isoformat()]
ND = len(DIAS)

# ------------------------------------------------------------------ alertas automáticos (mesmos critérios de alertas/painel.js)
VARS = {   # campo, limiares, sobe
    "chuva24": ("mm", (40, 80, 150), True),
    "chuva6": ("mm6", (30, 40, 60), True),
    "temp": ("max", (36, 37, 41), True),
    "ic": ("ic", (38, 40, 44), True),   # atenção ≥ 38, alerta ≥ 41, máximo ≥ 45 °C (desde 08/12/2026)
    "umid": ("urmin", (30, 20, 12), False),
    "vento": ("raj", (60, 80, 120), True),
}
TIPOS = [  # tipo mostrado na página -> variáveis do painel
    ("chuva", "Chuva forte", ["chuva24", "chuva6"], "mm"),
    ("tempestade", "Tempestade", ["trov"], ""),
    ("calor", "Calor", ["temp"], "°C"),
    ("indcalor", "Índice de calor", ["ic"], "°C"),
    ("umidade", "Umidade baixa", ["umid"], "%"),
    ("vento", "Vento forte", ["vento"], "km/h"),
]


def nivel(k, x):
    if x is None:
        return None
    campo, l, sobe = VARS[k]
    v = math.floor(x + 0.5)     # igual ao Math.round do painel de alertas (o round do Python arredonda 80,5 para 80)
    if sobe:
        return 3 if v > l[2] else 2 if v > l[1] else 1 if v >= l[0] else 0
    return 3 if v < l[2] else 2 if v <= l[1] else 1 if v <= l[0] else 0


@parte("previsao")
def previsao():
    p = ler("dados-previsao", "previsao.json")
    datas = p["datas"]
    out = {}
    for nome, m in p["municipios"].items():
        dias = []
        for d in DIAS:
            if d not in datas:
                dias.append(None)
                continue
            i = datas.index(d)
            nuv = m.get("n") or []
            dias.append([m["min"][i], m["max"][i], m["mm"][i], m["c"][i], m["urmin"][i], m.get("uv", [None] * 7)[i],
                         nuv[i] if i < len(nuv) else None])   # nebulosidade média do dia (%), do modelo
        out[chave(nome)] = (nome, m.get("ll"), dias)
    return {"gerado_em": p.get("gerado_em"), "mun": out}


@parte("alertas")
def alertas():
    e = ler("dados-previsao", "extremos.json")
    m = e["modelos"]["ecmwf"]["municipios"]
    datas = e["datas"]
    por_mun, valores = {}, {}
    dias = []
    for di, d in enumerate(DIAS):
        if d not in datas:
            dias.append(None)
            continue
        i = datas.index(d)
        tipos = {}
        for tid, tnome, ks, un in TIPOS:
            lista = []
            for nome, x in m.items():
                best, val, kb = 0, None, None
                for k in ks:
                    if k == "trov":
                        a = x.get("trov")
                        n = None if not a or a[i] is None else int(round(a[i]))
                        v = x.get("cape", [None] * 7)[i]
                    else:
                        a = x.get(VARS[k][0])
                        v = a[i] if a else None
                        n = nivel(k, v)
                    if n and n > best:
                        best, val, kb = n, v, k
                if best:
                    lista.append((best, val, nome, kb))
                    por_mun.setdefault(chave(nome), [{} for _ in DIAS])[di][tid] = best
                    if tid in ("calor", "umidade") and val is not None:
                        valores.setdefault(chave(nome), [{} for _ in DIAS])[di][tid] = math.floor(val + 0.5)
            lista.sort(key=lambda t: (-t[0], -(t[1] or 0) if tid != "umidade" else (t[1] or 0)))
            cont = [0, 0, 0, 0]
            for t in lista:
                cont[t[0]] += 1
            # 4º item: unidade própria quando o nível veio da chuva em 6 h (o valor não é o total do dia)
            tipos[tid] = {"nome": tnome, "un": un, "cont": cont[1:],
                          "top": [[nm, None if v is None else round(v, 1), n] + (["mm em 6 h"] if kb == "chuva6" else []) for n, v, nm, kb in lista[:3]]}
        dias.append({"data": d, "tipos": tipos})
    return {"rodada": e["modelos"]["ecmwf"].get("rodada"), "gerado_em": e.get("gerado_em"), "dias": dias, "por_mun": por_mun, "valores": valores}


@parte("fogo")
def fogo():
    r = ler("dados-risco", "risco/risco.json")
    datas = r["datas"]
    dias, por_mun = [], {}
    for di, d in enumerate(DIAS):
        if d not in datas:
            dias.append(None)
            continue
        i = datas.index(d)
        lista = []
        for j, nome in enumerate(r["mun"]):
            c = r["classe"][j][i]
            if c is None:
                continue
            n = {2: 1, 3: 2, 4: 3}.get(int(c), 0)      # Alto = atenção, Muito alto = alerta, Extremo = alerta máximo
            if n:
                lista.append((n, int(c), nome))
                por_mun.setdefault(chave(nome), [{} for _ in DIAS])[di]["fogo"] = n
        lista.sort(key=lambda t: -t[1])
        cont = [0, 0, 0, 0]
        for n, _, _ in lista:
            cont[n] += 1
        dias.append({"data": d, "cont": cont[1:], "top": [[nm, r["classes"][c], n] for n, c, nm in lista[:3]],
                     "tipo": "previsto" if r["tipo"][i] == "p" else "observado"})
    return {"gerado_em": r.get("gerado_em"), "classes": r["classes"], "dias": dias, "por_mun": por_mun}


@parte("focos")
def focos():
    meta = ler("focos", "meta.json")
    g = datetime.datetime.fromisoformat(meta["gerado_em"])
    t1 = g.astimezone(datetime.timezone.utc).replace(tzinfo=None)
    d0ref = None
    anos = sorted({(t1 - datetime.timedelta(hours=48)).year, t1.year})
    pts = []
    for y in anos:
        arr = ler("focos", "pontos_ref_%d.json" % y)
        pts.append(arr)
    ref = ler("focos", "ref.json")
    d0ref = datetime.date.fromisoformat(ref["d0"])
    munn = meta["municipios"]
    # O satélite de referência passa uma vez à tarde e o INPE publica horas depois. Entre a hora da passagem de ontem e a chegada da
    # de hoje, as "últimas 24 h" ficavam vazias e o cartão mostrava 0 focos. Por isso, se a última passagem com foco tem até 36 h, a conta é
    # a do dia dela (UTC; a passagem é sempre entre 17h e 20h UTC) contra a do dia anterior. Mais que isso, não houve foco mesmo.
    ult_ref = None
    for arr in pts:
        for p in arr:
            d = d0ref + datetime.timedelta(days=p[2])
            t = datetime.datetime(d.year, d.month, d.day, p[3] // 100, p[3] % 100)
            if t <= t1 and (ult_ref is None or t > ult_ref):
                ult_ref = t
    if ult_ref and t1 - ult_ref <= datetime.timedelta(hours=36):
        t1 = ult_ref.replace(hour=23, minute=59)
        g = ult_ref.replace(tzinfo=datetime.timezone.utc)
    janelas = [(t1 - datetime.timedelta(hours=24), t1), (t1 - datetime.timedelta(hours=48), t1 - datetime.timedelta(hours=24))]
    cont = [0, 0]
    por = {}
    for arr in pts:
        for p in arr:
            d = d0ref + datetime.timedelta(days=p[2])
            t = datetime.datetime(d.year, d.month, d.day, p[3] // 100, p[3] % 100)
            for k, (a, b) in enumerate(janelas):
                if a < t <= b:
                    cont[k] += 1
                    if k == 0:
                        por[p[4]] = por.get(p[4], 0) + 1
    top = sorted(por.items(), key=lambda t: -t[1])[:3]
    u = meta.get("ultimo_foco_utc")
    ult = None
    if u:
        ult = (datetime.datetime.strptime(u, "%Y-%m-%d %H%M").replace(tzinfo=datetime.timezone.utc).astimezone(BA)).strftime("%Y-%m-%dT%H:%M")
    # focos do mês até hoje x o mesmo período (dia 1 até o mesmo dia) nos anos anteriores da série de referência
    mes = None
    try:
        hoje = t1.date()
        ini = hoje.replace(day=1)
        cur = 0
        for arr in pts:
            for p in arr:
                if ini <= d0ref + datetime.timedelta(days=p[2]) <= hoje:
                    cur += 1
        cpos = {c: i for i, c in enumerate(ref["campos"])}
        anos = {}
        for ln in ref["linhas"]:
            d = d0ref + datetime.timedelta(days=ln[cpos["dia"]])
            if d.year < hoje.year and d.month == hoje.month and d.day <= hoje.day:
                anos[d.year] = anos.get(d.year, 0) + ln[cpos["focos"]]
        a0 = int(meta["anos_ref"][0]) if meta.get("anos_ref") else min(anos or [hoje.year])
        serie = sorted(anos.get(y, 0) for y in range(a0, hoje.year))
        if len(serie) >= 10:
            q = lambda f: serie[min(len(serie) - 1, int(round(f * (len(serie) - 1))))]
            mes = {"n": cur, "ate": hoje.isoformat(), "media": round(sum(serie) / len(serie)),
                   "p": [q(.25), q(.75), q(.9), serie[-1]], "anos": [a0, hoje.year - 1]}
    except Exception as e:
        ERROS["focos_mes"] = str(e)
    return {"ate": g.astimezone(BA).strftime("%Y-%m-%dT%H:%M"), "n": cont[0], "ant": cont[1], "mun": len(por),
            "top": [[munn[i][0], n] for i, n in top], "ultimo": ult, "satelite": meta.get("sat_ref"), "mes": mes,
            "por_mun": {chave(munn[i][0]): n for i, n in por.items()}}


def _fluvio():
    info = ler("fluvio-dados", "fluvio/info.json")
    try:
        est = baixar(RAW + info["commit"] + "/fluvio/estacoes.json")
    except Exception:
        est = ler("fluvio-dados", "fluvio/estacoes.json")
    try:        # o que está fora do comum (fluvio/resume_perguntas.py); some se o robô dos rios ainda não gerou
        exc = baixar(RAW + (info.get("commit") or "fluvio-dados") + "/fluvio/perguntas.json")["est"]
        for s in est:
            s["exc"] = exc.get(s["c"], {}).get("exc")
    except Exception as e:
        print("aviso: fluvio/perguntas.json: %s" % e, file=sys.stderr)
    return est


def idade_h(t):
    try:
        return (AGORA.replace(tzinfo=None) - datetime.datetime.fromisoformat(t[:16])).total_seconds() / 3600
    except Exception:
        return 1e9


@parte("chuva")
def chuva():
    """chuva do último dia pluviométrico completo do SEIA (o mesmo do painel "Chuva nas estações"): o total do dia D
    vai das 9h de D-1 às 9h de D (horário da Bahia); o robô do SEIA só publica o dia D depois das 9h de D"""
    info = ler("estacoes-dados", "estacoes/info.json")
    base = (info["commit"] + "/") if info.get("commit") else "estacoes-dados/"
    fim = datetime.date.fromisoformat(info["fim"])
    try:
        dia = baixar(RAW + base + "estacoes/diario/%d.json" % fim.year)
        cad = baixar(RAW + base + "estacoes/estacoes.json")
    except Exception:
        dia = ler("estacoes-dados", "estacoes/diario/%d.json" % fim.year)
        cad = ler("estacoes-dados", "estacoes/estacoes.json")
    i = fim.timetuple().tm_yday - 1
    nomes = {s["c"]: s for s in cad}
    rec = []
    for c, v in dia["est"].items():
        if i < len(v) and v[i] is not None:
            s = nomes.get(c, {})
            n = (s.get("n") or c).replace(" - " + c, "").strip()
            rec.append((round(v[i], 1), n, s.get("mun")))
    fortes = sorted([r for r in rec if r[0] >= LIMIAR_CHUVA], key=lambda r: -r[0])
    ini = fim - datetime.timedelta(days=1)
    pm = {}     # maior chuva medida por município (para a faixa "seu município")
    for mm, _, mun in rec:
        if mun:
            k = chave(mun)
            pm[k] = max(pm.get(k, 0), mm)
    # destaques: só a estação de maior valor de cada município, para a lista não repetir o mesmo município
    top, vistos = [], set()
    for mm, n, mun in fortes:
        k = chave(mun) if mun else "est:" + n
        if k in vistos:
            continue
        vistos.add(k)
        top.append([n, mun, mm])
    return {"limiar": LIMIAR_CHUVA, "n_est": len(rec), "n_acima": len(fortes), "n_mun_acima": len(vistos), "por_mun": pm,
            "top": top[:5],
            "max": max(rec)[0] if rec else None,
            "ini": ini.isoformat() + "T09:00", "fim": fim.isoformat() + "T09:00",
            "rede": "estações pluviométricas do SEIA/INEMA"}


@parte("rios")
def rios(est):
    refs = ler(None, "fluvio/cotas_referencia.json")["estacoes"]
    ordem = ["emergencia", "alerta", "atencao", "normal", "seca", "semref", "semdado"]
    cont = {k: 0 for k in ordem}
    dest = []
    tend = {"sobe": 0, "estavel": 0, "desce": 0}
    pm = {}     # pior situação por município (para a faixa "seu município")
    for s in est:
        if s.get("cota") is None or idade_h(s.get("t")) > 24:
            sit = "semdado"
        else:
            r = refs.get(s["c"])
            v = s["cota"]
            if not r:
                sit = "semref"
            elif r.get("emergencia") is not None and v >= r["emergencia"]:
                sit = "emergencia"
            elif r.get("alerta") is not None and v >= r["alerta"]:
                sit = "alerta"
            elif r.get("atencao") is not None and v >= r["atencao"]:
                sit = "atencao"
            elif r.get("estiagem") is not None and v < r["estiagem"]:
                sit = "seca"
            else:
                sit = "normal"
        cont[sit] += 1
        if sit in ("emergencia", "alerta", "atencao"):
            dest.append([ordem.index(sit), s["n"], s.get("rio"), s.get("mun"), sit, s.get("d24"), s.get("tend")])
        recente = idade_h(s.get("t")) <= 6
        # tendência nas últimas 6 h (variação de ±5 cm, mesma regra do painel Rios), no mesmo conjunto da régua
        if sit not in ("semdado", "semref") and s.get("tend") in tend and recente and not s.get("obs"):   # sem usina, maré e leitura em verificação
            tend[s["tend"]] += 1
        if s.get("mun") and sit not in ("semdado", "semref"):
            k = chave(s["mun"])
            grav = ["emergencia", "alerta", "atencao", "seca", "normal"]
            if k not in pm or grav.index(sit) < grav.index(pm[k][0]):
                pm[k] = [sit, s.get("rio") or s["n"], s.get("tend") if recente and not s.get("obs") else None]
    dest.sort(key=lambda t: t[0])
    # fora do comum: só pela vazão (não depende da régua), do mais raro para o menos raro
    exc = sorted((s for s in est if (s.get("exc") or {}).get("k") == "q"), key=lambda s: (-s["exc"]["g"], -s["exc"]["a"]))
    return {"exc": [[s["n"], s.get("rio"), s.get("mun"), s["exc"]["t"], s["exc"]["v"], s["c"]] for s in exc[:3]], "n_exc": len(exc), "cont": cont, "destaque": [d[1:] for d in dest[:5]], "subindo": tend["sobe"], "tend": tend, "tend_h": 6, "n": len(est), "por_mun": pm}


@parte("mar")
def mar():
    """ondas e vento no litoral nas próximas 72 h (robô mar/gerar_mar.py) e, por município do litoral, marés e ondas de hoje/amanhã.
    Ressaca (indicativo): ondas de 2,5 m ou mais com vento de 39 km/h ou mais (Beaufort 6) na mesma hora."""
    m = ler("dados-previsao", "mar.json")
    ini = datetime.datetime.fromisoformat(m["inicio"][:16])
    agora = AGORA.replace(tzinfo=None)
    h0 = max(0, int((agora - ini).total_seconds() // 3600))
    h1 = min(m["horas"], h0 + 72)
    hora = lambda i: (ini + datetime.timedelta(hours=i)).strftime("%Y-%m-%dT%H:%M")
    mx, res = None, {}
    pm = {}
    for p in m["pontos"]:
        c = m["celulas"][p["c"]]
        for i in range(h0, h1):
            hs = c["hs"][i] if i < len(c["hs"]) else None
            if hs is None:
                continue
            hs /= 100
            if not mx or hs > mx[0]:
                mx = (hs, p["n"], p["mun"], i)
            v = p["v"][i] if i < len(p.get("v") or []) else None
            if hs >= 2.5 and v is not None and v >= 39:
                res.setdefault(p["mun"], i)
        k = chave(p["mun"])
        if k in pm:
            continue
        # marés de 1 h atrás até 30 h à frente, horário da Bahia
        mares = [[(ini + datetime.timedelta(hours=e[0])).strftime("%Y-%m-%dT%H:%M"), round(e[1], 1), e[2]]
                 for e in c["mares"] if h0 - 1 <= e[0] <= h0 + 30]
        dias = []
        for d in range(ND):
            a = int((datetime.datetime.combine(AGORA.date() + datetime.timedelta(days=d), datetime.time()) - ini).total_seconds() // 3600)
            vals = [x for x in c["hs"][max(0, a):max(0, a + 24)] if x is not None]
            dias.append(round(max(vals) / 100, 1) if vals else None)
        pm[k] = {"n": p["n"], "m": mares, "hs": dias, "agua": c.get("agua")}
    return {"gerado_em": m.get("gerado_em"), "h": h1 - h0,
            "max": mx and {"hs": round(mx[0], 1), "n": mx[1], "mun": mx[2], "t": hora(mx[3])},
            "ressaca": sorted(res, key=lambda k: res[k])[:4], "ressaca_t": hora(min(res.values())) if res else None,
            "por_mun": pm}


@parte("vegetacao")
def vegetacao():
    """saúde da vegetação (VHI, NOAA STAR) na última semana: % da área do estado com estresse e área por classe de VHI"""
    v = ler("dados-vegetacao", "vegetacao/semanal.json")
    area = v["area"]
    thr = [10, 20, 30, 40, 60]

    def semana(j):
        tot = est = sev = 0.0
        cls = [0.0] * 6
        for i, a in enumerate(area):
            x = v["vhi"][i][j] if j < len(v["vhi"][i]) else None
            if x is None or not a:
                continue
            tot += a
            est += a * (v["est"][i][j] or 0)
            sev += a * (v["sev"][i][j] or 0)
            cls[sum(1 for t in thr if x >= t)] += a
        if tot < .5 * sum(a for a in area if a):
            return None
        return {"est": round(est / tot), "sev": round(sev / tot), "cls": [round(100 * c / tot, 1) for c in cls]}

    j = len(v["semanas"]) - 1
    while j > 0 and semana(j) is None:
        j -= 1
    s = semana(j)
    a4 = semana(j - 4) if j >= 4 else None
    a52 = semana(j - 52) if j >= 52 else None
    s.update({"sem": v["semanas"][j], "data": v["datas"][j], "est4": a4 and a4["est"], "est52": a52 and a52["est"]})
    return s


@parte("seca")
def seca():
    s = ler("dados-secas", "secas/secas.json")
    i = min(len(s["meses"]), len(s["estado"])) - 1
    return {"mes": s["meses"][i]["m"], "pub": s["meses"][i].get("pub"), "pct": s["estado"][i],
            "classes": ["Sem seca", "Fraca (S0)", "Moderada (S1)", "Grave (S2)", "Extrema (S3)", "Excepcional (S4)"]}


@parte("clima")
def clima():
    out = {}
    try:
        e = ler("dados-enos", "enos.json")
        st = (e.get("situacao") or {}).get("status", "")
        # status do CPC/NOAA: "X Watch" = vigilância (ainda neutro), "X Advisory" = em curso,
        # "Final X Advisory" = evento encerrado (volta a neutro), "Not Active"/"ENSO-neutral" = neutro
        fase = "El Niño" if "El Ni" in st else "La Niña" if "La Ni" in st else None
        sl = st.lower()
        sit = "neutro" if not fase else "encerrado" if "final" in sl else "em_curso" if "advisory" in sl else "vigilancia" if "watch" in sl else "neutro"
        out["enos"] = fase if sit == "em_curso" else "Neutro"
        out["enos_sit"] = sit
        if fase and sit in ("vigilancia", "encerrado"):
            out["enos_ref"] = fase          # fase em vigilância ou que acabou de terminar
        out["enos_txt"] = st
        # intensidade pelo último trimestre do RONI, índice oficial do CPC/NOAA desde 01/02/2026 (o ONI não entra aqui:
        # os dois dão números e classes diferentes). Faixas do CPC: fraco 0,5, moderado 1,0, forte 1,5, muito forte 2,0 °C.
        tris = ["DJF", "JFM", "FMA", "MAM", "AMJ", "MJJ", "JJA", "JAS", "ASO", "SON", "OND", "NDJ"]
        mes3 = ["dez", "jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez", "jan"]
        for nome in ("roni",):
            s = e.get(nome) or []
            if not s:
                continue
            tri, ano, v = s[-1][0], s[-1][1], float(s[-1][2])
            a = abs(v)
            cls = "muito forte" if a >= 2 else "forte" if a >= 1.5 else "moderado" if a >= 1 else "fraco" if a >= .5 else ""
            sinal = 1 if v > 0 else -1
            if out["enos"] != "Neutro" and cls and sinal == (1 if out["enos"] == "El Niño" else -1):
                fem = {"fraco": "fraca", "moderado": "moderada"}
                out["enos_int"] = fem.get(cls, cls) if out["enos"] == "La Niña" else cls
            i = tris.index(tri) if tri in tris else 0
            out["enos_idx"] = {"nome": nome.upper(), "v": round(v, 2), "per": mes3[i] + "–" + mes3[i + 2] + "/" + str(ano)}
            break
    except Exception as ex:
        ERROS["enos"] = str(ex)
    # tendência de chuva: independente do ENOS (uma falha aqui não derruba o cartão do Pacífico)
    try:
        t = ler("dados-clima", "clima/tendencia.json")
        fr = (ler(None, "clima/pesos.json").get("n") or {}).get("frac") or []
        H = next((h for h in t["horizontes"] if h["id"] == "m2"), t["horizontes"][0])
        N = t["nmme"]["prate"][H["id"]]
        cnt, tot = {"b": 0, "n": 0, "a": 0, "s": 0}, 0
        for c, pb in enumerate(N["pb"]):
            w = fr[c] if c < len(fr) else 0
            pa = N["pa"][c]
            if not w or pb is None or pa is None:
                continue
            pn = N["pn"][c] if N.get("pn") and c < len(N["pn"]) else None
            if pn is None:
                pn = 100 - pb - pa
            tot += w
            mx = max(pb, pn, pa)
            k = "s" if mx < 40 else "b" if mx == pb else "a" if mx == pa else "n"
            cnt[k] += w
        dom = max(cnt, key=lambda k: cnt[k]) if tot else None
        out["tend"] = {"mes": H.get("nome", "").split(" (")[0], "dom": dom, "pct": round(100 * cnt[dom] / tot) if dom else None}
        # o robô da tendência testa se os acertos do modelo no estado passam do que a sorte daria; se não, o cartão não aponta cenário
        campo = (((t.get("skill_nmme") or {}).get("campo") or {}).get("prate") or {}).get(H["id"])
        if dom and campo and campo.get("ok") is False:
            out["tend"].update({"dom": "s", "pct": 100, "sinal": False})
    except Exception as ex:
        ERROS["tendencia"] = "%s: %s" % (type(ex).__name__, ex)
    if not out:
        raise RuntimeError("ENOS e tendência indisponíveis")
    return out


REPETE = {"focos": 6, "chuva": 24, "rios": 3, "seca": 72, "clima": 72, "mar": 12, "vegetacao": 72}   # por quantas horas repetir


def completa(out):
    """partes que falharam agora: repete as do resumo publicado antes, se ainda valem; "reuso" diz de quando são"""
    faltam = [k for k in REPETE if out[k] is None]
    c = out["clima"] or {}
    pedacos = [k for k in ("enos", "tend") if out["clima"] is not None and k not in c]
    bloco = not out["mun"] or out["alertas"] is None or out["fogo"] is None
    if not (faltam or pedacos or bloco):
        return
    try:
        ant = ler("dados-inicio", "inicio/resumo.json")
    except Exception as e:
        print("aviso: sem o resumo anterior: %s" % e, file=sys.stderr)
        return
    velho = ant.get("reuso") or {}
    reuso = {}

    def vale(k, horas):
        de = velho.get(k) or ant["gerado_em"]
        if idade_h(de) > horas:
            return False
        reuso[k] = de
        return True
    for k in faltam:
        if ant.get(k) is not None and vale(k, REPETE[k]):
            out[k] = ant[k]
    for k in pedacos:
        a = {x: v for x, v in (ant.get("clima") or {}).items() if x.startswith(k)}
        if a and vale(k, REPETE["clima"]):
            c.update(a)
    # previsão, alertas e fogo andam juntos (o nível de cada município sai dos três) e só servem no mesmo dia
    if bloco and ant.get("datas") == out["datas"] and ant.get("mun") and ant.get("alertas") and ant.get("fogo") and vale("previsao", 12):
        for k in ("mun", "previsao_em", "alertas", "fogo"):
            out[k] = ant[k]
    if reuso:
        out["reuso"] = reuso
        print("aviso: partes repetidas do resumo anterior: %s" % ", ".join("%s (%s)" % x for x in reuso.items()), file=sys.stderr)


def main():
    prev = previsao()
    al = alertas()
    fg = fogo()
    try:
        est = _fluvio()
    except Exception as e:
        ERROS["fluvio"] = str(e)
        est = None
    ch = chuva()
    rs = rios(est) if est is not None else None
    # municípios: nome, posição (para "usar minha localização") e hoje/amanhã
    # [mín, máx, mm, código, UR mín., UV, nível, {tipo: nível}, nebulosidade %, {tipo: valor}] (o que é novo vai no fim para não mudar
    # os índices antigos). O último só aparece quando a sede, mostrada no cartão, não atinge o nível do alerta: traz o valor
    # previsto no município, para o cartão dizer "em parte do município"
    mun = []
    if prev:
        for k, (nome, ll, dias) in sorted(prev["mun"].items(), key=lambda t: t[1][0]):
            lin = [nome, [round(ll[0], 3), round(ll[1], 3)] if ll else None]
            for di in range(ND):
                tipos = {}
                for fonte in (al, fg):
                    if fonte:
                        tipos.update(fonte["por_mun"].get(k, [{}] * ND)[di])
                d = dias[di]
                parc = {}
                if d is not None and al:
                    v = (al.get("valores") or {}).get(k, [{}] * ND)[di]
                    for tid, var, sede in (("calor", "temp", d[1]), ("umidade", "umid", d[4])):
                        if tid in v and sede is not None and nivel(var, sede) < tipos.get(tid, 0):
                            parc[tid] = v[tid]
                lin.append(None if d is None else d[:6] + [max(tipos.values()) if tipos else 0, tipos] + d[6:7] + ([parc] if parc else []))
            mun.append(lin)
    for f in (al, fg):
        if f:
            f.pop("por_mun", None); f.pop("valores", None)
    out = {"v": 1, "gerado_em": AGORA.strftime("%Y-%m-%dT%H:%M-03:00"), "datas": DIAS,
           "previsao_em": prev and prev["gerado_em"], "mun": mun, "alertas": al, "fogo": fg,
           "focos": focos(), "chuva": ch, "rios": rs, "seca": seca(), "clima": clima(),
           "mar": mar(), "vegetacao": vegetacao(), "erros": ERROS}
    completa(out)
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    tmp = SAIDA + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, SAIDA)
    tam = os.path.getsize(SAIDA)
    print("inicio/resumo.json: %d kB, %d municípios, partes com erro: %s" % (tam // 1024, len(mun), ", ".join(ERROS) or "nenhuma"))
    if tam > 120 * 1024:
        print("::error::resumo grande demais (%d kB)" % (tam // 1024))
        sys.exit(1)


if __name__ == "__main__":
    main()
