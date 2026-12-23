"""Onda do São Francisco -> onda/onda.json (ramo dados-onda), de hora em hora

Acompanha a cheia ou a vazante descendo o rio, de Pirapora (MG) a Barra (BA), antes do lago de Sobradinho:
  - nível de cada estação (média de 24 h) nos últimos 60 dias;
  - viradas (pico ou fundo) de cada estação e a passagem da mesma virada nas estações seguintes;
  - previsão do nível de 1 a 8 dias nas estações da Bahia, pelas mudanças já medidas rio acima (onda/config.json, onda/calibra.py).
Fonte: ANA. Primeiro a API nova (a mesma do robô dos rios, com os segredos ANA_IDENTIFICADOR e ANA_SENHA); a estação que não vier é
pedida ao serviço público, sem senha. Se nada responder, vale o que já estava gravado e, nas da Bahia, a série do robô dos rios.
Uso: python onda/gerar_onda.py   (na raiz do repositório)
"""
import datetime as dt
import json
import os
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = "https://raw.githubusercontent.com/%s/" % os.environ.get("GITHUB_REPOSITORY", "aldirioalmeida-cpu/previsao-municipios-ba")
URL = "https://telemetriaws1.ana.gov.br/ServiceANA.asmx/DadosHidrometeorologicos?codEstacao={c}&dataInicio={i}&dataFim={f}"
# código, cidade, UF, latitude, longitude, horas que a onda leva desde a estação anterior e a folga para mais ou para menos
# (mediana e metade da faixa de 80% das viradas de nov/2025 a dez/2026: 21 a 62 casos por trecho)
EST = [("41135000", "Pirapora", "MG", -17.36, -44.94, None, None),
       ("43200000", "São Romão", "MG", -16.37, -45.07, 40, 15),
       ("44200000", "São Francisco", "MG", -15.95, -44.87, 18, 6),
       ("45298000", "Carinhanha", "BA", -14.30, -43.77, 62, 11),
       ("45480000", "Bom Jesus da Lapa", "BA", -13.26, -43.44, 38, 6),
       ("46360000", "Morpará", "BA", -11.56, -43.28, 67, 13),
       ("46998000", "Barra", "BA", -11.09, -43.14, 21, 13)]
DIAS, SALTO, VIRADA = 60, 150, 12.0       # dias mostrados; diferença impossível entre horas vizinhas (cm); subida ou descida mínima de uma virada (cm)
BA = dt.timezone(dt.timedelta(hours=-3))
AGORA = dt.datetime.now(BA).replace(tzinfo=None, minute=0, second=0, microsecond=0)
T0 = AGORA - dt.timedelta(days=DIAS + 9)
N = int((AGORA - T0).total_seconds() // 3600) + 1


def baixa(url, espera=90):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "painel-rios"}), timeout=espera) as r:
        return r.read()


def anterior():
    try:
        c = json.loads(baixa(RAW + "dados-onda/info.json"))["commit"]
        return json.loads(baixa(RAW + c + "/onda/onda.json"))["horas"]
    except Exception as e:
        print("sem dados anteriores:", e)
        return {}


def api_nova(V):
    """completa V com as últimas 24 h (ou mais, para quem está sem dado há mais tempo) das 7 estações num só pedido"""
    sys.path.insert(0, os.path.join(RAIZ, "fluvio"))
    from ana import ANA
    api, cods = ANA(), [e[0] for e in EST]

    def pede(lote, dia, faixa):
        n = 0
        for r in api.get("HidroinfoanaSerieTelemetricaAdotada/v2", {"Codigos_Estacoes": ",".join(lote), "Tipo Filtro Data": "DATA_LEITURA",
                         "Data de Busca (yyyy-MM-dd)": dia.isoformat(), "Range Intervalo de busca": faixa}, tentativas=2, timeout=100):
            try:
                c, h, v = str(r.get("codigoestacao")), str(r["Data_Hora_Medicao"])[:13].replace("T", " "), float(str(r["Cota_Adotada"]).replace(",", "."))
            except (KeyError, TypeError, ValueError):
                continue
            if c in V and -200 < v < 2500:
                L.setdefault(c, {}).setdefault(h, []).append(v); n += 1
        return n
    L = {}
    print("API nova, 24 h: %d leituras" % pede(cods, AGORA.date(), "HORA_24"))
    # passado: quem tem menos de 40 dias gravados busca tudo; quem ficou mais de um dia sem dado, a última semana
    ontem = (AGORA - dt.timedelta(hours=26)).strftime("%Y-%m-%d %H")
    novas = [c for c in cods if len(V[c]) < 24 * 40]
    atras = [c for c in cods if c not in novas and max(V[c]) < ontem]
    if atras:
        pede(atras, AGORA.date(), "DIAS_7")
    for k in range(3 if novas else 0):
        for a in range(0, len(novas), 3):
            try:
                print("  passado, janela %d: %d leituras" % (k + 1, pede(novas[a:a + 3], AGORA.date() - dt.timedelta(days=29 * k), "DIAS_30")))
            except Exception as e:
                print("  passado:", e, file=sys.stderr)
    for c, h in L.items():
        for k, v in h.items():
            V[c][k] = round(sum(v) / len(v), 1)


def da_ana(c, ini, fim):
    """{hora: [níveis]} do serviço público; pedidos de até 30 dias"""
    out = {}
    while ini <= fim:
        f = min(fim, ini + dt.timedelta(days=29))
        for k in range(2):
            try:
                x = ET.fromstring(baixa(URL.format(c=c, i=ini.strftime("%d/%m/%Y"), f=f.strftime("%d/%m/%Y")), 70))
                break
            except Exception as e:
                if k == 1:
                    raise
                print("  %s: %s; tentando de novo" % (c, e), file=sys.stderr)
                time.sleep(8)
        for tb in x.iter():
            if tb.tag.endswith("DadosHidrometereologicos"):
                d = {q.tag.split("}")[-1]: (q.text or "").strip() for q in tb}
                try:
                    out.setdefault(d["DataHora"][:13], []).append(float(d["Nivel"].replace(",", ".")))
                except (KeyError, ValueError):
                    pass
        ini = f + dt.timedelta(days=1)
    return out


def media24(v):
    """média das últimas 24 horas, com pelo menos 12 horas de dado"""
    out = []
    for i in range(len(v)):
        q = [x for x in v[max(0, i - 23):i + 1] if x is not None]
        out.append(sum(q) / len(q) if len(q) >= 12 else None)
    return out


def limpa(v):
    """tira leituras soltas: longe mais de SALTO da mediana das 25 horas em volta"""
    out = list(v)
    for i, x in enumerate(v):
        if x is None:
            continue
        q = sorted(y for y in v[max(0, i - 12):i + 13] if y is not None)
        if abs(x - q[len(q) // 2]) > SALTO:
            out[i] = None
    return out


def viradas(m):
    """[índice, nível, "p" pico ou "f" fundo] das viradas confirmadas (o nível já voltou VIRADA cm)"""
    out, lado, k = [], 0, None
    hi = lo = None
    for i, x in enumerate(m):
        if x is None:
            continue
        if hi is None:
            hi = lo = (i, x); continue
        if x > hi[1]:
            hi = (i, x)
        if x < lo[1]:
            lo = (i, x)
        if lado >= 0 and hi[1] - x >= VIRADA:
            out.append([hi[0], hi[1], "p"]); lado = -1; lo = (i, x); hi = (i, x)
        elif lado <= 0 and x - lo[1] >= VIRADA:
            out.append([lo[0], lo[1], "f"]); lado = 1; hi = (i, x); lo = (i, x)
    return out[1:] if out and out[0][0] == 0 else out


def previsao(cfg, M, cod):
    """previsão da mudança em 1 a 8 dias a partir da última hora com dado em todas as estações usadas"""
    e = cfg["est"].get(cod)
    if not e or not e["h"]:
        return None
    K = cfg["k"]
    for T in range(N - 1, N - 13, -1):          # até 12 h atrás
        x = []
        for c in e["mont"]:
            for k in range(K):
                a, b = M[c][T - 24 * k], M[c][T - 24 * (k + 1)]
                x.append(None if a is None or b is None else a - b)
        if None in x or M[cod][T] is None:
            continue
        out = []
        for h, q in sorted(e["h"].items(), key=lambda t: int(t[0])):
            p = sum(a * b for a, b in zip(q["b"], x))
            f = q["q"][0 if abs(p) < q["lim"][0] else 1 if abs(p) < q["lim"][1] else 2]
            out.append([int(h), round(p, 1), round(p + f[0], 1), round(p + f[3], 1), round(p + f[1], 1), round(p + f[2], 1)])   # dias, previsto, faixa de 80%, faixa de 50%
        return {"t": hora(T), "n0": round(M[cod][T], 1), "h": out}
    return None


def hora(i):
    return (T0 + dt.timedelta(hours=i)).strftime("%Y-%m-%dT%H:00")


def main():
    cfg = json.load(open(os.path.join(RAIZ, "onda", "config.json"), encoding="utf-8"))
    refs = json.load(open(os.path.join(RAIZ, "fluvio", "cotas_referencia.json"), encoding="utf-8"))["estacoes"]
    ant, V, M, falhas = anterior(), {}, {}, []
    try:
        fl = json.loads(baixa(RAW + "fluvio-dados/fluvio/info.json"))["commit"]
    except Exception:
        fl = None
    piso = T0.strftime("%Y-%m-%d %H")
    for c, *_ in EST:
        V[c] = {k: v for k, v in (ant.get(c) or {}).items() if k >= piso}
    try:
        api_nova(V)
    except (Exception, SystemExit) as e:
        print("aviso: API nova da ANA: %s" % e, file=sys.stderr)
    fora = 0                                    # serviço público fora do ar: desiste depois de duas estações seguidas sem resposta
    for c, nome, uf, *_ in EST:
        h = V[c]
        if (not h or max(h) < (AGORA - dt.timedelta(hours=5)).strftime("%Y-%m-%d %H") or len(h) < 24 * 40) and fora < 2:
            try:
                ini = T0.date() if len(h) < 24 * 40 else (AGORA - dt.timedelta(days=3)).date()
                for k, v in da_ana(c, ini, AGORA.date()).items():
                    h[k] = round(sum(v) / len(v), 1)
                fora = 0
            except Exception as e:
                fora += 1; print("aviso: %s sem resposta do serviço público: %s" % (nome, e), file=sys.stderr)
        if uf == "BA" and fl:                   # completa com o robô dos rios
            try:
                s = json.loads(baixa(RAW + fl + "/fluvio/serie/%s.json" % c)); t = dt.datetime.fromisoformat(s["t0"])
                for i, x in enumerate(s["cota"]):
                    if x is not None:
                        h.setdefault((t + dt.timedelta(hours=i)).strftime("%Y-%m-%d %H"), x)
            except Exception as e:
                print("aviso: série de %s: %s" % (nome, e), file=sys.stderr)
        if not h or max(h) < (AGORA - dt.timedelta(hours=8)).strftime("%Y-%m-%d %H"):
            falhas.append(nome)
        M[c] = media24(limpa([h.get((T0 + dt.timedelta(hours=i)).strftime("%Y-%m-%d %H")) for i in range(N)]))
    if sum(any(x is not None for x in M[c][-30:]) for c in M) < 4:
        raise SystemExit("::error::menos de 4 estações com leitura recente; fica a versão anterior")
    est, vir = [], {}
    corte = N - 1 - 24 * DIAS
    for c, nome, uf, la, lo, atraso, folga in EST:
        m = M[c]; u = next((i for i in range(N - 1, -1, -1) if m[i] is not None), None)
        vir[c] = [v for v in viradas(m) if v[0] >= corte]
        r = refs.get(c) or {}
        est.append({"c": c, "n": nome, "uf": uf, "la": la, "lo": lo, "atraso": atraso, "folga": folga,
                    "t": u is not None and hora(u) or None, "m": u is not None and round(m[u], 1) or None,
                    "d1": round(m[u] - m[u - 24], 1) if u and u >= 24 and m[u - 24] is not None else None,
                    "d7": round(m[u] - m[u - 168], 1) if u and u >= 168 and m[u - 168] is not None else None,
                    "cotas": {k: r.get(k) for k in ("estiagem", "atencao", "alerta", "emergencia") if r.get(k) is not None},
                    "s": {"t0": hora(corte), "p": 3, "v": [None if x is None else round(x) for x in m[corte::3]]},
                    "vir": [[hora(i), round(x), k] for i, x, k in vir[c]], "prev": previsao(cfg, M, c)})
    # cada virada de São Romão ou São Francisco seguida rio abaixo: medida quando há virada do mesmo tipo dentro da folga; senão, a hora esperada
    ondas = []
    ord_ = [e[0] for e in EST[1:]]
    usadas = {c: set() for c in ord_}
    for a in range(2):
        for i0, x0, tipo in vir[ord_[a]]:
            if i0 in usadas[ord_[a]]:
                continue
            passos, i, soma = [[ord_[a], hora(i0), round(x0), "medido"]], i0, 0
            usadas[ord_[a]].add(i0)
            for q in range(a + 1, len(ord_)):
                atraso, folga = EST[q + 1][5], EST[q + 1][6]
                i += atraso; soma = round((soma ** 2 + folga ** 2) ** .5)      # folgas independentes somam em quadratura
                cand = [v for v in vir[ord_[q]] if v[2] == tipo and v[0] not in usadas[ord_[q]] and abs(v[0] - i) <= max(18, 2 * soma)]
                if cand:
                    v = min(cand, key=lambda v: abs(v[0] - i)); usadas[ord_[q]].add(v[0])
                    passos.append([ord_[q], hora(v[0]), round(v[1]), "medido"]); i, soma = v[0], 0
                elif i + soma >= N - 1 - 24:          # ainda vai passar (ou acabou de passar e a virada não se confirmou)
                    passos.append([ord_[q], hora(i), soma, "esperado"])
                else:
                    passos.append([ord_[q], None, None, "sem"])
            if sum(p[3] == "medido" for p in passos) > 1 or passos[-1][3] == "esperado":     # virada vista só na primeira cidade: não é onda
                ondas.append({"tipo": tipo, "p": passos})
    ondas.sort(key=lambda o: o["p"][0][1], reverse=True)
    doc = {"gerado_em": dt.datetime.now(BA).strftime("%Y-%m-%dT%H:%M-03:00"), "dado_ate": max(e["t"] for e in est if e["t"]), "falhas": falhas,
           "est": est, "ondas": ondas[:14], "teste_desde": cfg["treino"][1], "teste": {c: {h: q["teste"] for h, q in e["h"].items()} for c, e in cfg["est"].items()}, "horas": V}
    with open(os.path.join(RAIZ, "onda", "onda.json"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print("onda.json: dado até %s, %d ondas, sem resposta: %s" % (doc["dado_ate"], len(ondas), ", ".join(falhas) or "nenhuma"))


if __name__ == "__main__":
    main()
