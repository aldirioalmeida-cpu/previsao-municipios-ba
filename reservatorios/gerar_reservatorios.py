"""
Reservatórios da Bahia — robô do painel "Reservatórios" (Tempo e Clima / INEMA).

Fontes
  SAR/ANA   Sistema de Acompanhamento de Reservatórios (açudes do Nordeste, BA):
            · situação atual: https://www.ana.gov.br/sar/restportal/api/retornaMedicoes?data=<Tue Dec 22 2026>&siglaUf=BA&tipoSistema=1
            · série histórica de cada reservatório: https://www.ana.gov.br/sar0/Medicao (tabela HTML; código do reservatório)
            "Volume (%)" do SAR = volume / capacidade (volume TOTAL, não o volume útil).
  Curvas    reservatorios/curvas_donos.json (cav_donos.py, planilhas CAV da COCSB/INEMA): nos açudes com curva do operador
            (CERB, DNOCS, Codevasf), volume = curva do operador na cota lida pelo SAR e % = volume / volume máximo
            operacional do Informativo Barragens (COCSB/INEMA); a série guardada continua a do SAR (cota, volume, %).
            Pedra do Cavalo: % do volume útil do ONS e volume (hm³) pela curva da CERB.
  ONS       dados abertos (bucket ons-aws-prod-opendata, dataset dados_hidrologicos_di, DADOS_HIDROLOGICOS_RES_<ano>.csv):
            Sobradinho (SFSOBR), Itaparica/Luiz Gonzaga (SFLGON) e Pedra do Cavalo (PGUCV): % do volume útil, cota,
            afluência e defluência diárias.
  Chuva     (opcional) chuva/diario.json e chuva/mensal.json do ramo dados-chuva (CHIRPS por município): chuva na bacia
            de contribuição de cada reservatório, ponderada pela área de cada município (cadastro: municipios_bacia).

Saídas (pasta --dados, publicadas no ramo dados-reservatorios)
  reservatorios/atual.json        situação de todos (o painel lê primeiro): última leitura, faixa, idade, variação 7/30 dias,
                                  mesma data em anos anteriores, totais por RPGA, previsão estatística (só os aprovados),
                                  chuva na bacia.
  reservatorios/serie/<cod>.json  série diária completa de cada reservatório (o painel lê só a do reservatório aberto).

Estado: as próprias séries (restauradas do ramo antes de rodar). NUNCA apaga histórico: as leituras novas são somadas às
antigas (a mesma data é substituída pela leitura mais recente da fonte). Se uma fonte falhar, fica o último dado bom.
Primeira rodada (ou reservatório sem série): carga completa desde 1980 (SAR) / 1995 (ONS), aos poucos, dentro do tempo
máximo (--tempo-max-min); o que não couber fica para a rodada seguinte.

Previsão estatística (fase 2, hidrólogo): variações de volume dos anos anteriores na mesma época (janela de ±1 mês),
aplicadas ao volume atual, com alargamento "conformal" calibrado nos erros passados do próprio reservatório.
Só é publicada para reservatórios com ≥ 10 anos de série e que batem a persistência ("fica como está") em ≥ 10 % de
erro médio (média de 1 a 3 meses) com cobertura da faixa de 80 % ≥ 75 % na validação (só com dados anteriores a cada
emissão). Horizonte de 1 a 3 meses; nunca a partir de leitura com mais de 7 dias.

Só biblioteca padrão do Python (sem pip).
uso: python3 reservatorios/gerar_reservatorios.py [--dados .] [--sem-rede] [--semente-sar sar_hist.json] [--semente-ons ons.csv]
"""
import argparse
import bisect
import csv
import datetime as dt
import html
import io
import json
import math
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

FUSO = dt.timezone(dt.timedelta(hours=-3))
UA = {"User-Agent": "Mozilla/5.0 (robo INEMA reservatorios)"}
SAR_API = "https://www.ana.gov.br/sar/restportal/api/retornaMedicoes?data={data}&siglaUf=BA&tipoSistema=1"
SAR_HIST = ("https://www.ana.gov.br/sar0/Medicao?dropDownListEstados=6&dropDownListReservatorios={cod}"
            "&dataInicial={ini}&dataFinal={fim}&button=Buscar")
ONS_CSV = "https://ons-aws-prod-opendata.s3.amazonaws.com/dataset/dados_hidrologicos_di/DADOS_HIDROLOGICOS_RES_{ano}.csv"
ONS_COD = ("SFSOBR", "SFLGON", "PGUCV")

# açudes que pararam no SAR mas têm régua na telemetria da ANA (ramo fluvio-dados, robô dos rios), na mesma referência de
# altitude: conferido nos dias em comum, diferença mediana de 0,00 m (França, 1.971 dias; Poço do Magro, 163 dias).
# Araci fica de fora: falta confirmar a referência da régua.
TELE = {"12189": "51460200", "12344": "45299200"}
IDADE_ATUAL, IDADE_DEFASADA = 7, 30          # dias: até 7 atual; 8–30 defasado (hachurado); > 30 parado (fora dos totais)
JANELA_VAR = 3                               # variação 7/30 dias: leitura mais próxima da data-alvo, ± 3 dias
JANELA_MESMA_DATA = 7                        # mesma data em anos anteriores: ± 7 dias
REVISAO_DIAS = 45                            # SAR: relê os últimos 45 dias de cada reservatório (leituras digitadas com atraso)


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def norm(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def baixa(url, tempo=90, tentativas=3, dados=None):
    """GET (ou POST) com novas tentativas e espera crescente; devolve bytes ou levanta a última exceção."""
    ult = None
    for t in range(tentativas):
        try:
            req = urllib.request.Request(url, data=dados, headers=UA)
            with urllib.request.urlopen(req, timeout=tempo) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001 — a ANA dá 503/504 e tempo esgotado com frequência
            ult = e
            log(f"  tentativa {t + 1}/{tentativas} falhou: {type(e).__name__}: {str(e)[:120]}")
            if isinstance(e, urllib.error.HTTPError) and e.code == 404:
                break
            time.sleep(5 * (t + 1) ** 2)
    raise ult


def num_br(v):
    """'1.640,00' -> 1640.0; '-' / '' -> None"""
    v = (v or "").strip()
    if not re.search(r"\d", v):
        return None
    if "," in v:
        v = v.replace(".", "").replace(",", ".")
    try:
        return float(v)
    except ValueError:
        return None


def num_pt(v):
    """número da API (ponto decimal, '-' sem dado)"""
    try:
        return float(str(v).replace(",", "."))
    except (TypeError, ValueError):
        return None


def d_iso(s):
    """'21/12/2026' -> '2026-12-21'"""
    s = (s or "").strip()
    m = re.match(r"(\d{2})/(\d{2})/(\d{4})", s)
    return f"{m.group(3)}-{m.group(2)}-{m.group(1)}" if m else None


def dia(s):
    return dt.date.fromisoformat(s)


def soma_meses(d, k):
    m = d.month - 1 + k
    y = d.year + m // 12
    m = m % 12 + 1
    ult = [31, 29 if (y % 4 == 0 and (y % 100 != 0 or y % 400 == 0)) else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
    return dt.date(y, m, min(d.day, ult))


def quantil(xs, q):
    """quantil com interpolação linear (igual ao padrão do numpy)"""
    xs = sorted(xs)
    if not xs:
        return None
    p = (len(xs) - 1) * q
    i = int(math.floor(p))
    j = min(i + 1, len(xs) - 1)
    return xs[i] + (xs[j] - xs[i]) * (p - i)


def r1(x, c=1):
    return None if x is None else round(x, c)


# ------------------------------------------------------------------ séries (estado)
class Serie:
    """Série diária de um reservatório: {data ISO: [valores...]} na ordem de self.campos."""

    def __init__(self, cod, fonte, campos, caminho):
        self.cod, self.fonte, self.campos, self.caminho = cod, fonte, campos, caminho
        self.dados = {}
        self.mudou = False
        if os.path.exists(caminho):
            try:
                j = json.load(open(caminho, encoding="utf-8"))
                if j.get("campos") == ["d"] + campos:
                    for lin in j.get("s", []):
                        self.dados[lin[0]] = lin[1:]
            except Exception as e:  # noqa: BLE001
                # arquivo corrompido: não sobrescreve (guarda cópia) e segue sem ele
                log(f"  {cod}: série ilegível ({e}); cópia em {caminho}.ruim")
                try:
                    os.replace(caminho, caminho + ".ruim")
                except OSError:
                    pass

    def poe(self, d, vals):
        if d is None or all(v is None for v in vals):
            return
        ant = self.dados.get(d)
        # não troca um valor bom por um vazio (a fonte às vezes devolve a linha sem volume)
        novo = [v if v is not None else (ant[i] if ant else None) for i, v in enumerate(vals)]
        if ant != novo:
            self.dados[d] = novo
            self.mudou = True

    def salva(self):
        if not self.mudou and os.path.exists(self.caminho):
            return
        os.makedirs(os.path.dirname(self.caminho), exist_ok=True)
        lin = [[d] + v for d, v in sorted(self.dados.items())]
        doc = {"cod": self.cod, "fonte": self.fonte, "campos": ["d"] + self.campos, "n": len(lin),
               "ini": lin[0][0] if lin else None, "fim": lin[-1][0] if lin else None, "s": lin}
        tmp = self.caminho + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
        os.replace(tmp, self.caminho)

    def valores(self, campo):
        """[(date, valor)] ordenado, só datas com o campo preenchido"""
        i = self.campos.index(campo)
        return [(dia(d), v[i]) for d, v in sorted(self.dados.items()) if v[i] is not None]


# ------------------------------------------------------------------ SAR
def sar_atual(hoje):
    """lista da API retornaMedicoes (última leitura de cada reservatório da BA até a data)"""
    data = hoje.strftime("%a %b %d %Y")  # 'Tue Dec 22 2026' (formato que o portal do SAR envia)
    raw = baixa(SAR_API.format(data=urllib.parse.quote(data)), tempo=90, tentativas=4)
    lst = json.loads(raw.decode("utf-8-sig"))
    if not isinstance(lst, list) or not lst:
        raise ValueError("resposta vazia da API do SAR")
    return lst


ROW = re.compile(r'coluna_4">([^<]*)</td>\s*<td class="text-center coluna_3">([^<]*)</td>\s*<td class="text-center coluna_5">([^<]*)</td>'
                 r'\s*<td class="text-center coluna_6">([^<]*)</td>\s*<td class="text-center coluna_7">([^<]*)<')


def sar_historico(cod, ini, fim, tempo=150):
    """[(data ISO, cota, volume, %, capacidade)] da tabela do sar0 entre ini e fim (datas)"""
    u = SAR_HIST.format(cod=cod, ini=urllib.parse.quote(ini.strftime("%d/%m/%Y")), fim=urllib.parse.quote(fim.strftime("%d/%m/%Y")))
    x = baixa(u, tempo=tempo, tentativas=3).decode("utf-8", "replace")
    if "coluna_7" not in x and "Registros" not in x:
        raise ValueError("página do SAR sem a tabela de registros")
    out = []
    for cap, cota, vol, pct, d in ROW.findall(x):
        out.append((d_iso(html.unescape(d)), num_br(cota), num_br(vol), num_br(pct), num_br(cap)))
    return out


def cotas_telemetria(pasta, est):
    """{data ISO: cota (m)} da telemetria da ANA: última leitura de cada dia nas séries horárias do robô dos rios (cm)"""
    base, out = os.path.join(pasta, "fluvio"), {}
    arqs = [os.path.join(base, "mensal", m, est + ".json") for m in sorted(os.listdir(os.path.join(base, "mensal")))] if os.path.isdir(os.path.join(base, "mensal")) else []
    for p in arqs + [os.path.join(base, "serie", est + ".json")]:
        if not os.path.exists(p):
            continue
        j = json.load(open(p, encoding="utf-8"))
        t0 = dt.datetime.strptime(j["t0"], "%Y-%m-%dT%H:%M")
        for k, v in enumerate(j.get("cota") or []):
            if v is not None:
                out[(t0 + dt.timedelta(hours=k * (j.get("passo_h") or 1))).date().isoformat()] = round(v / 100, 2)
    return out


# ------------------------------------------------------------------ ONS
def ons_ano(ano):
    """{cod: {data: [cota, %VU, afluência, defluência]}} de um ano do arquivo do ONS"""
    raw = baixa(ONS_CSV.format(ano=ano), tempo=300, tentativas=3)
    out = {c: {} for c in ONS_COD}
    rd = csv.reader(io.StringIO(raw.decode("utf-8", "replace")), delimiter=";")
    cab = next(rd)
    ix = {k: cab.index(k) for k in ("id_reservatorio", "din_instante", "val_nivelmontante", "val_volumeutilcon",
                                    "val_vazaoafluente", "val_vazaodefluente")}
    for r in rd:
        if len(r) <= ix["val_vazaodefluente"]:
            continue
        c = r[ix["id_reservatorio"]].strip()
        if c not in out:
            continue
        d = r[ix["din_instante"]][:10]
        f = lambda k: num_pt(r[ix[k]]) if r[ix[k]].strip() else None  # noqa: E731
        out[c][d] = [f("val_nivelmontante"), f("val_volumeutilcon"), f("val_vazaoafluente"), f("val_vazaodefluente")]
    return out


# ------------------------------------------------------------------ cálculos
def sem_picos(pares, lim=10.0, viz=5.0, dias=5):
    """tira leituras isoladas que fogem das vizinhas (erro de digitação no SAR: um dia com 30 % entre dois com 60 %).
    Só sai a leitura que difere mais de `lim` p.p. das duas vizinhas (até `dias` dias), estando as vizinhas próximas entre si."""
    out = []
    for i, (d, v) in enumerate(pares):
        if 0 < i < len(pares) - 1:
            (da, va), (db, vb) = pares[i - 1], pares[i + 1]
            if (d - da).days <= dias and (db - d).days <= dias and abs(va - vb) < viz and \
                    abs(v - va) > lim and abs(v - vb) > lim and (v - va) * (v - vb) > 0:
                continue
        out.append((d, v))
    return out


class Busca:
    """procura a leitura mais próxima de uma data numa série [(date, v)]"""

    def __init__(self, pares):
        self.d = [p[0] for p in pares]
        self.v = [p[1] for p in pares]
        self.o = [x.toordinal() for x in self.d]

    def perto(self, alvo, tol):
        if not self.o:
            return None
        t = alvo.toordinal()
        i = bisect.bisect_left(self.o, t)
        best = None
        for j in (i - 1, i):
            if 0 <= j < len(self.o) and abs(self.o[j] - t) <= tol:
                if best is None or abs(self.o[j] - t) < abs(self.o[best] - t):
                    best = j
        return None if best is None else (self.d[best], self.v[best])


def variacao(busca, d0, v0, dias, vol=None, vol0=None):
    p = busca.perto(d0 - dt.timedelta(days=dias), JANELA_VAR)
    if not p:
        return {"lacuna": True}
    o = {"pp": r1(v0 - p[1], 2), "ref": p[0].isoformat()}
    if vol is not None and vol0 is not None:
        q = vol.perto(p[0], 0)
        if q:
            o["hm3"] = r1(vol0 - q[1], 2)
    return o


def mesma_data(busca, d0, v0):
    vals = []
    for y in range(busca.d[0].year if busca.d else d0.year, d0.year):
        try:
            alvo = dt.date(y, d0.month, min(d0.day, 28) if d0.month == 2 and d0.day == 29 else d0.day)
        except ValueError:
            continue
        p = busca.perto(alvo, JANELA_MESMA_DATA)
        if p:
            vals.append((p[1], y))
    if not vals:
        return None
    vs = sorted(v for v, _ in vals)
    mn = min(vals); mx = max(vals)
    o = {"n": len(vals), "ini": min(y for _, y in vals), "fim": max(y for _, y in vals),
         "min": r1(mn[0]), "amin": mn[1], "med": r1(quantil(vs, .5)), "max": r1(mx[0]), "amax": mx[1]}
    if len(vals) >= 10:
        o["pctl"] = round(100 * sum(1 for v in vs if v <= v0) / len(vs))
    return o


class Curva:
    """curva cota -> volume (hm³) do operador do açude (reservatorios/curvas_donos.json, gerado por cav_donos.py).
    Volume na cota por interpolação linear; abaixo do 1º ponto, o volume do 1º ponto; acima do último, prolonga o último
    trecho. Cota implausível (mais de 3 m abaixo da curva ou mais de 4 m acima da cota de 100%): sem volume."""

    def __init__(self, c):
        self.pts = c["pts"]
        self.c = [p[0] for p in self.pts]
        self.cap = c["cap_hm3"]
        self.teto = (c.get("cota100") or self.c[-1]) + 4.0
        self.info = {k: c[k] for k in ("dono", "planilha", "cap_ref", "cap_tipo", "cota100", "aviso", "nota") if c.get(k) is not None}

    def ok(self, cota):
        return cota is not None and cota > 0 and self.c[0] - 3 <= cota <= self.teto

    def vol(self, cota):
        if not self.ok(cota):
            return None
        if cota <= self.c[0]:
            return self.pts[0][1]
        i = min(max(bisect.bisect_left(self.c, cota), 1), len(self.c) - 1)
        (c0, v0), (c1, v1) = self.pts[i - 1], self.pts[i]
        return max(0.0, v0 + (v1 - v0) * (cota - c0) / (c1 - c0)) if c1 > c0 else v1


def cotas_ruins(dados, lim=1.5, conc=1.0, gap=62):
    """datas com cota isolada (digitação): difere mais de `lim` m das duas vizinhas (até `gap` dias), que concordam entre si"""
    xs = [(dia(d), v[0]) for d, v in sorted(dados.items()) if v[0] and v[0] > 0]
    return {xs[i][0].isoformat() for i in range(1, len(xs) - 1)
            if (xs[i][0] - xs[i - 1][0]).days <= gap and (xs[i + 1][0] - xs[i][0]).days <= gap
            and abs(xs[i - 1][1] - xs[i + 1][1]) < conc and abs(xs[i][1] - xs[i - 1][1]) > lim and abs(xs[i][1] - xs[i + 1][1]) > lim}


def pelo_dono(s, cv):
    """série [(date, %), (date, hm³)] do açude pela curva do operador. Cota implausível ou isolada: o dia sai. Dia sem
    cota: a cota vem do volume do SAR pela relação cota–volume do próprio SAR (pares da série) e então vai à curva do
    operador; sem cota e sem volume (ou volume 0 sem cota, que o SAR grava quando falta o dado): sem dado.
    Devolve também as datas cuja cota veio do volume do SAR."""
    ruins = cotas_ruins(s.dados)
    rel = sorted((v, c) for d, (c, v, _p) in s.dados.items() if d not in ruins and c and c > 0 and v and cv.ok(c))
    vs = [r[0] for r in rel]
    pct, vol, sar = [], [], set()
    for d, (cota, v_sar, _p) in sorted(s.dados.items()):
        if d in ruins:
            continue
        if cota and cota > 0:
            v = cv.vol(cota)
            if v is None:
                continue
        elif v_sar and len(rel) > 20:
            i = bisect.bisect_left(vs, v_sar)
            if not 0 < i < len(vs):
                continue
            (v0, c0), (v1, c1) = rel[i - 1], rel[i]
            v = cv.vol(c0 + (c1 - c0) * (v_sar - v0) / (v1 - v0) if v1 > v0 else c0)
            if v is None:
                continue
            sar.add(d)
        else:
            continue
        dd = dia(d)
        vol.append((dd, v))
        pct.append((dd, 100 * v / cv.cap))
    return pct, vol, sar

def faixa(p):
    if p is None:
        return None
    return "mb" if p <= 10 else "b" if p < 30 else "mod" if p < 50 else "med" if p < 70 else "a" if p < 90 else "ch" if p <= 100 else "ac"


# ---------- previsão estatística (validação mensal + emissão diária)
def mensal(busca):
    """{(ano, mês): valor} com a leitura mais próxima do dia 1º (± 7 dias)"""
    out = {}
    if not busca.d:
        return out
    for y in range(busca.d[0].year, busca.d[-1].year + 1):
        for m in range(1, 13):
            p = busca.perto(dt.date(y, m, 1), 7)
            if p:
                out[(y, m)] = p[1]
    return out


def soma_ym(y, m, k):
    m2 = m - 1 + k
    return (y + m2 // 12, m2 % 12 + 1)


def valida(busca, horizontes=(1, 2, 3), minimo=5):
    """Validação só com o passado (cada emissão usa apenas anos cujo alvo é anterior à data de emissão):
    método B (variações do mesmo mês ± 1 mês) contra a persistência, e fatores k de alargamento (80 % e 50 %)."""
    M = mensal(busca)
    if not M:
        return None
    anos_cont = {}
    for (y, _m) in M:
        anos_cont[y] = anos_cont.get(y, 0) + 1
    anos = sum(1 for n in anos_cont.values() if n >= 6)
    yrs = sorted(anos_cont)
    top_all = max(M.values())
    res = {"anos": anos, "ganho": [], "cob80": [], "k80": [], "k50": [], "n": []}
    for hz in horizontes:
        recs = []
        for (y, m), v0 in sorted(M.items()):
            tgt = soma_ym(y, m, hz)
            if tgt not in M:
                continue
            dl = []
            for yy in yrs:
                for mm in ((m - 2) % 12 + 1, m, m % 12 + 1):
                    a = (yy, mm); b = soma_ym(yy, mm, hz)
                    if a in M and b in M and b <= (y, m):
                        dl.append(M[b] - M[a])
            if len(dl) < minimo * 3:
                continue
            top = max(v for kk, v in M.items() if kk <= (y, m))
            f = [min(max(v0 + x, 0), top) for x in dl]
            recs.append(((y, m), M[tgt], v0, quantil(f, .5), quantil(f, .1), quantil(f, .9), quantil(f, .25), quantil(f, .75)))
        if len(recs) < 24:
            res["ganho"].append(None); res["cob80"].append(None); res["k80"].append(None); res["k50"].append(None); res["n"].append(len(recs))
            continue
        mae_p = sum(abs(r[2] - r[1]) for r in recs) / len(recs)
        mae_b = sum(abs(r[3] - r[1]) for r in recs) / len(recs)
        cov = []
        for i, r in enumerate(recs):
            past = [q for q in recs if soma_ym(*q[0], hz) <= r[0]]
            if len(past) < 24:
                continue
            k = max(1.0, quantil([sc80(q) for q in past], .8))
            lo = max(0, r[3] - k * (r[3] - r[4])); hi = min(top_all, r[3] + k * (r[5] - r[3]))
            cov.append(lo <= r[1] <= hi)
        res["ganho"].append(round(100 * (1 - mae_b / mae_p)) if mae_p > 0 else None)
        res["cob80"].append(round(100 * sum(cov) / len(cov)) if cov else None)
        res["k80"].append(round(max(1.0, quantil([sc80(q) for q in recs], .8)), 3))
        res["k50"].append(round(max(1.0, quantil([sc50(q) for q in recs], .5)), 3))
        res["n"].append(len(recs))
    g = [x for x in res["ganho"] if x is not None]
    c = [x for x in res["cob80"] if x is not None]
    motivo = None
    if anos < 10:
        motivo = f"série curta ({anos} anos com dados; são precisos 10)"
    elif len(g) < len(horizontes) or len(c) < len(horizontes):
        motivo = "dados mensais insuficientes para validar"
    elif sum(g) / len(g) < 10:
        motivo = f"não supera a persistência (ganho médio de {round(sum(g) / len(g))} %; é preciso 10 %)"
    elif min(g) < 5:
        motivo = f"não supera a persistência em todos os horizontes (ganho de {min(g)} % em {horizontes[g.index(min(g))]} mês(es))"
    elif min(c) < 75:
        motivo = f"faixa mal calibrada (cobertura de {min(c)} % para 80 % nominal)"
    res["ok"] = motivo is None
    if motivo:
        res["motivo"] = motivo
    return res


def sc80(q):
    e = q[1] - q[3]
    hw = (q[5] - q[3]) if e >= 0 else (q[3] - q[4])
    return abs(e) / max(hw, 0.5)


def sc50(q):
    e = q[1] - q[3]
    hw = (q[7] - q[3]) if e >= 0 else (q[3] - q[6])
    return abs(e) / max(hw, 0.5)


def preve(busca, d0, v0, val, horizontes=(1, 2, 3)):
    """faixas para d0 + h meses: variações dos anos anteriores entre (data − 30, data, data + 30 dias) e + h meses"""
    # limite superior: o máximo já observado, mas sem passar de 100 % (acima disso é vertimento ou capacidade
    # desatualizada, que a faixa não deve prever), a não ser que o volume atual já esteja acima
    top = max(min(max(busca.v), 100.0), v0)
    out = []
    for i, hz in enumerate(horizontes):
        dl = []
        for y in range(busca.d[0].year, d0.year + 1):
            for desl in (-30, 0, 30):
                try:
                    a = dt.date(y, d0.month, min(d0.day, 28)) + dt.timedelta(days=desl)
                except ValueError:
                    continue
                b = soma_meses(a, hz)
                if b > d0:
                    continue
                pa = busca.perto(a, 5); pb = busca.perto(b, 5)
                if pa and pb:
                    dl.append(pb[1] - pa[1])
        if len(dl) < 15 or val["k80"][i] is None:
            return None
        f = [min(max(v0 + x, 0), top) for x in dl]
        med = quantil(f, .5)
        k8, k5 = val["k80"][i], val["k50"][i]
        out.append({"h": hz, "d": soma_meses(d0, hz).isoformat(), "p50": r1(med),
                    "p10": r1(max(0, med - k8 * (med - quantil(f, .1)))), "p90": r1(min(top, med + k8 * (quantil(f, .9) - med))),
                    "p25": r1(max(0, med - k5 * (med - quantil(f, .25)))), "p75": r1(min(top, med + k5 * (quantil(f, .75) - med))),
                    "n": len(dl)})
    return out


# ---------- chuva na bacia
class Chuva:
    def __init__(self, pasta, municipios):
        self.ok = False
        try:
            self.men = json.load(open(os.path.join(pasta, "chuva", "mensal.json"), encoding="utf-8"))
            self.dia = json.load(open(os.path.join(pasta, "chuva", "diario.json"), encoding="utf-8"))
            nomes = {f["cod"]: f["n"] for f in json.load(open(municipios, encoding="utf-8"))["f"]}
        except Exception as e:  # noqa: BLE001
            log("chuva na bacia: sem os dados do ramo dados-chuva (", type(e).__name__, ")")
            return
        im = {norm(n): i for i, n in enumerate(self.men["mun"])}
        idd = {norm(n): i for i, n in enumerate(self.dia["mun"])}
        self.ix = {c: (im.get(norm(n)), idd.get(norm(n))) for c, n in nomes.items()}
        y0, m0 = map(int, self.men["inicio"].split("-"))
        self.meses = [soma_ym(y0, m0, k) for k in range(len(self.men["v"][0]))]
        self.fim = dia(self.dia["fim"])
        self.ok = True

    def normal_mun(self, i):
        """chuva normal mensal 1991–2020 (12 valores) de um município"""
        s = [[] for _ in range(12)]
        for k, (y, m) in enumerate(self.meses):
            if 1991 <= y <= 2020 and self.men["v"][i][k] is not None:
                s[m - 1].append(self.men["v"][i][k])
        return [sum(x) / len(x) if x else None for x in s]

    def bacia(self, pesos):
        if not self.ok or not pesos:
            return None
        nd = len(self.dia["v"][0])
        tot = {30: 0.0, 90: 0.0}; nor = [0.0] * 12; w = 0.0
        for cod, p in pesos:
            im, idd = self.ix.get(cod, (None, None))
            if im is None or idd is None:
                continue
            serie = self.dia["v"][idd]
            if any(x is None for x in serie[nd - 90:]):
                continue
            nm = self.normal_mun(im)
            if any(x is None for x in nm):
                continue
            w += p
            for n in (30, 90):
                tot[n] += p * sum(serie[nd - n:])
            for k in range(12):
                nor[k] += p * nm[k]
        if w < 0.5:          # menos da metade da bacia (na Bahia) com dado: não mostra
            return None
        tot = {k: v / w for k, v in tot.items()}
        nor = [v / w for v in nor]

        def normal_periodo(n):
            s = 0.0
            for j in range(n):
                d = self.fim - dt.timedelta(days=j)
                ult = (soma_meses(dt.date(d.year, d.month, 1), 1) - dt.timedelta(days=1)).day
                s += nor[d.month - 1] / ult
            return s
        n30, n90 = normal_periodo(30), normal_periodo(90)
        anual = sum(nor)
        chuvosa = [k + 1 for k in range(12) if nor[k] >= anual / 12]
        return {"ate": self.fim.isoformat(), "c30": r1(tot[30]), "c90": r1(tot[90]), "n30": r1(n30), "n90": r1(n90),
                "a30": round(100 * tot[30] / n30) if n30 >= 5 else None, "a90": round(100 * tot[90] / n90) if n90 >= 5 else None,
                "normal": [r1(x) for x in nor], "chuvosa": chuvosa, "cobre": round(w, 2)}


# ------------------------------------------------------------------ principal
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dados", default=".", help="pasta onde ficam reservatorios/atual.json e reservatorios/serie/")
    ap.add_argument("--cadastro", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "reservatorios.json"))
    ap.add_argument("--curvas", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "curvas_donos.json"),
                    help="curvas cota-volume dos operadores (sem o arquivo, usa o volume e o %% do SAR)")
    ap.add_argument("--chuva", default=".", help="pasta com chuva/mensal.json e chuva/diario.json (ramo dados-chuva)")
    ap.add_argument("--telemetria", default=".", help="pasta com fluvio/serie e fluvio/mensal (ramo fluvio-dados)")
    ap.add_argument("--municipios", default="comum/municipios.json")
    ap.add_argument("--sem-rede", action="store_true", help="não consulta as fontes (só recalcula a partir das séries)")
    ap.add_argument("--semente-sar", help="sar_hist.json do estudo (carga inicial local, sem baixar)")
    ap.add_argument("--semente-ons", help="CSV do ONS já filtrado (carga inicial local)")
    ap.add_argument("--tempo-max-min", type=float, default=25, help="tempo máximo para cargas completas nesta rodada")
    ap.add_argument("--hoje", help="AAAA-MM-DD (testes)")
    a = ap.parse_args()
    t0 = time.time()
    agora = dt.datetime.now(FUSO)
    hoje = dia(a.hoje) if a.hoje else agora.date()
    cad = json.load(open(a.cadastro, encoding="utf-8"))["reservatorios"]
    CURVAS = {}
    try:
        CURVAS = {c: Curva(v) for c, v in json.load(open(a.curvas, encoding="utf-8"))["curvas"].items()}
        log(f"curvas dos operadores: {len(CURVAS)} açudes")
    except Exception as e:  # noqa: BLE001
        log("sem curvas dos operadores (", type(e).__name__, "): volume e % do SAR")
    pasta = os.path.join(a.dados, "reservatorios")
    pserie = os.path.join(pasta, "serie")
    os.makedirs(pserie, exist_ok=True)

    # estado anterior (para manter o último dado bom das fontes)
    ant = {}
    try:
        ant = json.load(open(os.path.join(pasta, "atual.json"), encoding="utf-8"))
    except Exception:  # noqa: BLE001
        pass
    fontes = ant.get("fontes") or {}

    S = {}
    for r in cad:
        campos = ["cota", "pct", "afl", "defl"] if r["fonte"] == "ONS" else ["cota", "vol", "pct"]
        S[r["cod"]] = Serie(r["cod"], r["fonte"], campos, os.path.join(pserie, r["cod"] + ".json"))
    log(f"{len(cad)} reservatórios; séries existentes: {sum(1 for s in S.values() if s.dados)}")

    # ---- sementes locais (só testes / carga inicial manual)
    if a.semente_sar:
        h = json.load(open(a.semente_sar, encoding="utf-8"))
        for c, v in h.items():
            if c in S:
                for d, cota, vol, pct, cap in v["s"]:
                    S[c].poe(d, [cota, vol, pct])
        log("semente SAR carregada")
    if a.semente_ons:
        for row in csv.reader(open(a.semente_ons, encoding="utf-8"), delimiter=";"):
            if row[0] == "id_subsistema" or len(row) < 18:
                continue
            c = row[5].strip()
            if c in S:
                f = lambda x: num_pt(x) if x.strip() else None  # noqa: E731
                S[c].poe(row[9][:10], [f(row[10]), f(row[12]), f(row[13]), f(row[17])])
        log("semente ONS carregada")

    # ---- SAR
    sar_cad = [r for r in cad if r["fonte"] == "SAR"]
    fs = fontes.get("sar") or {}
    if not a.sem_rede:
        # 1) situação atual (uma consulta)
        try:
            lst = sar_atual(hoje)
            por_nome = {norm(x.get("reservatorio")): x for x in lst if x.get("reservatorio")}
            n = 0
            for r in sar_cad:
                x = por_nome.get(norm(r.get("nome_sar") or r["nome"]))
                if not x:
                    continue
                d = d_iso(x.get("data"))
                if d and dia(d) <= hoje:
                    S[r["cod"]].poe(d, [num_pt(x.get("cota")), num_pt(x.get("volume")), num_pt(x.get("volumeUtil"))])
                    n += 1
            fs.update({"api_ok": agora.isoformat(timespec="minutes"), "api_n": n})
            fs.pop("api_erro", None)
            log(f"SAR (API): {n} reservatórios com leitura")
        except Exception as e:  # noqa: BLE001
            fs["api_erro"] = f"{agora.isoformat(timespec='minutes')}: {type(e).__name__}: {str(e)[:160]}"
            log("SAR (API) falhou; fica o último dado bom:", fs["api_erro"])
        # 2) série histórica: carga completa de quem não tem série; revisão dos últimos dias dos demais
        falhas = 0
        for r in sar_cad:
            s = S[r["cod"]]
            completa = len(s.dados) < 30
            if completa and (time.time() - t0) / 60 > a.tempo_max_min:
                log(f"  {r['cod']} {r['nome']}: carga completa fica para a próxima rodada (tempo)")
                continue
            if falhas >= 6:
                log("  SAR (histórico): muitas falhas seguidas; o resto fica para a próxima rodada")
                break
            ini = dt.date(1980, 1, 1) if completa else hoje - dt.timedelta(days=REVISAO_DIAS)
            try:
                linhas = sar_historico(r["cod"], ini, hoje, tempo=240 if completa else 90)
                for d, cota, vol, pct, cap in linhas:
                    if d and dia(d) <= hoje:
                        s.poe(d, [cota, vol, pct])
                falhas = 0
                if completa:
                    log(f"  {r['cod']} {r['nome']}: carga completa, {len(linhas)} leituras")
            except Exception as e:  # noqa: BLE001
                falhas += 1
                log(f"  {r['cod']} {r['nome']}: histórico falhou ({type(e).__name__})")
            time.sleep(1.0)
        fs["hist_ok"] = agora.isoformat(timespec="minutes") if falhas < 6 else fs.get("hist_ok")
    fontes["sar"] = fs

    # ---- telemetria da ANA, só nos dias que o SAR não tem (o SAR manda sempre que tiver leitura)
    for cod, est in TELE.items():
        cv, s = CURVAS.get(cod), S.get(cod)
        if not cv or s is None:
            continue
        try:
            n = 0
            for d, cota in cotas_telemetria(a.telemetria, est).items():
                ant_d = s.dados.get(d)
                if dia(d) <= hoje and cv.ok(cota) and (ant_d is None or (ant_d[1] is None and ant_d[2] is None)):
                    s.poe(d, [cota, None, None]); n += 1
            log(f"telemetria da ANA: {cod} (estação {est}), {n} dias")
        except Exception as e:  # noqa: BLE001
            log(f"telemetria da ANA: {cod} falhou ({type(e).__name__}: {e})")

    # ---- ONS
    fo = fontes.get("ons") or {}
    if not a.sem_rede:
        anos = [hoje.year]
        if hoje.month <= 3:   # o ONS revisa dezembro, e o arquivo do ano novo demora a aparecer
            anos.insert(0, hoje.year - 1)
        if any(len(S[c].dados) < 1000 for c in ONS_COD):
            anos = list(range(1995, hoje.year + 1))     # carga completa (uma vez)
        ok = 0
        for y in anos:
            if (time.time() - t0) / 60 > a.tempo_max_min + 5:
                log("ONS: tempo esgotado; o resto fica para a próxima rodada"); break
            try:
                dd = ons_ano(y)
                for c, linhas in dd.items():
                    for d, v in linhas.items():
                        if dia(d) <= hoje:
                            S[c].poe(d, v)
                ok += 1
            except Exception as e:  # noqa: BLE001
                if y == hoje.year and hoje.month <= 2 and "404" in str(e):
                    log(f"ONS: o arquivo de {y} ainda não existe"); ok += 1; continue
                fo["erro"] = f"{agora.isoformat(timespec='minutes')}: {y}: {type(e).__name__}: {str(e)[:160]}"
                log("ONS falhou:", fo["erro"])
        if ok:
            fo["ok"] = agora.isoformat(timespec="minutes")
            if ok == len(anos):
                fo.pop("erro", None)
        log(f"ONS: {ok}/{len(anos)} arquivo(s) lido(s)")
    fontes["ons"] = fo

    for s in S.values():
        s.salva()

    # ---- chuva na bacia (opcional)
    chuva = Chuva(a.chuva, a.municipios)

    # ---- situação de cada reservatório
    saida = []
    for r in cad:
        s = S[r["cod"]]
        ons = r["fonte"] == "ONS"
        o = {k: r.get(k) for k in ("cod", "nome", "fonte", "municipio", "rpga", "rio", "bacia_sar", "lat", "lon", "coord",
                                   "capacidade_hm3", "volume_util_hm3", "volume_morto_hm3", "area_km2", "operador", "finalidade", "federal")}
        o = {k: v for k, v in o.items() if v is not None}
        if s.dados:
            o["ini"] = min(s.dados)
        cv = CURVAS.get(r["cod"])
        if cv and not ons:
            # açude com curva do operador: volume pela cota (curva do dono) e % sobre a capacidade dessa curva
            pct, vols, dias_sar = pelo_dono(s, cv)
            pct = sem_picos(pct)
            vol_de = {d: v for d, v in vols}
            o["cap_sar"] = o.get("capacidade_hm3")
            o["capacidade_hm3"] = r1(cv.cap, 2)
            o["curva"] = cv.info
        else:
            pct = sem_picos(s.valores("pct"))
        if not pct:
            o["est"] = "sem"
            saida.append(o)
            continue
        bp = Busca(pct)
        d0, v0 = pct[-1]
        lin = s.dados[d0.isoformat()]
        idade = (hoje - d0).days
        u = {"d": d0.isoformat(), "pct": r1(v0, 2), "cota": r1(lin[0], 2) if lin[0] and lin[0] > 0 else None}   # o SAR grava 0 quando não há cota
        bv = None
        if ons:
            vu, vm, vmax = r.get("volume_util_hm3"), r.get("volume_morto_hm3"), r.get("capacidade_hm3")
            if cv:
                # Pedra do Cavalo: % do volume útil do ONS; volume (hm³) pela curva da CERB na cota do ONS
                vc = [(d, cv.vol(s.dados[d.isoformat()][0])) for d, _ in pct]
                vc = [(d, v) for d, v in vc if v is not None]
                pv = {d: p for d, p in pct}
                par = [(pv[d], v) for d, v in vc if d in pv]
                if len(par) > 30:      # reta volume (curva da CERB) × % do volume útil (ONS): volumes de 0% e de 100%
                    n = len(par); sx = sum(a for a, _ in par); sy = sum(b for _, b in par)
                    sxx = sum(a * a for a, _ in par); sxy = sum(a * b for a, b in par)
                    b = (n * sxy - sx * sy) / (n * sxx - sx * sx); a0 = (sy - b * sx) / n
                    o["vol_util_curva"] = [r1(a0, 0), r1(a0 + 100 * b, 0)]
                if vc and vc[-1][0] == d0:
                    u["vol"] = r1(vc[-1][1], 1)
                bv = Busca(vc) if vc else None
                o["curva"] = cv.info
            elif vu and vm is not None and vmax:
                u["vol"] = r1(vm + v0 / 100 * vu, 1)
                u["pcap"] = r1(100 * u["vol"] / vmax, 1)
                bv = Busca([(d, (vm + v / 100 * vu)) for d, v in pct])
            for campo, nome in (("afl", "afl7"), ("defl", "defl7")):
                xs = [v for d, v in s.valores(campo) if (d0 - d).days < 7]
                if xs:
                    u[nome] = r1(sum(xs) / len(xs), 0)
        elif cv:
            u["vol"] = r1(vol_de[d0], 2)
            u["vol_sar"] = r1(lin[1], 2)
            if r["cod"] in TELE and lin[1] is None and lin[2] is None:
                u["tele"] = TELE[r["cod"]]  # cota da telemetria da ANA (o SAR não tem leitura nesse dia)
            if d0.isoformat() in dias_sar:
                u["sem_cota"] = True        # leitura sem cota válida: volume do SAR
            bv = Busca(vols)
        else:
            u["vol"] = r1(lin[1], 2)
            vols = s.valores("vol")
            bv = Busca(vols) if vols else None
        o["u"] = u
        o["idade"] = idade
        o["est"] = "atual" if idade <= IDADE_ATUAL else "defasado" if idade <= IDADE_DEFASADA else "parado"
        o["fx"] = faixa(v0)
        o["v7"] = variacao(bp, d0, v0, 7, bv, u.get("vol"))
        o["v30"] = variacao(bp, d0, v0, 30, bv, u.get("vol"))
        md = mesma_data(bp, d0, v0)
        if md:
            o["md"] = md
        o["max_obs"] = r1(max(bp.v), 1)
        # previsão
        val = valida(bp)
        if val:
            o["val"] = val
            if val["ok"] and o["est"] == "atual":
                p = preve(bp, d0, v0, val)
                if p:
                    o["prev"] = p
        # chuva na bacia
        # (só com a maior parte da bacia na Bahia: a chuva por município do projeto cobre apenas a BA)
        cb = chuva.bacia(r.get("municipios_bacia")) if (r.get("bacia_fora_ba") or 0) <= 0.5 else None
        if cb:
            o["chuva"] = cb
            if r.get("bacia_fora_ba"):
                cb["fora_ba"] = r["bacia_fora_ba"]
        saida.append(o)

    # ---- totais (só SAR, % da capacidade; soma de volumes / soma de capacidades; sem os parados)
    def total(lst):
        ok = [x for x in lst if x.get("u") and x["est"] in ("atual", "defasado") and x["u"].get("vol") is not None and x.get("capacidade_hm3")]
        cap = sum(x["capacidade_hm3"] for x in ok); vol = sum(x["u"]["vol"] for x in ok)
        t = {"n": len(ok), "fora": len(lst) - len(ok), "vol": r1(vol, 1), "cap": r1(cap, 1), "pct": r1(100 * vol / cap, 1) if cap else None}
        # mesma conta 30 dias antes (só com quem tem a leitura de referência)
        par = [x for x in ok if x["v30"].get("hm3") is not None]
        if par and len(par) == len(ok):
            v_ant = sum(x["u"]["vol"] - x["v30"]["hm3"] for x in par)
            t["pct30"] = r1(100 * v_ant / cap, 1)
        return t
    sar_out = [x for x in saida if x["fonte"] == "SAR"]
    totais = {"estado": total(sar_out), "rpga": []}
    for rp in sorted({x.get("rpga") for x in sar_out if x.get("rpga")}):
        t = total([x for x in sar_out if x.get("rpga") == rp]); t["rpga"] = rp
        totais["rpga"].append(t)

    ult_sar = max((x["u"]["d"] for x in sar_out if x.get("u")), default=None)
    ult_ons = max((x["u"]["d"] for x in saida if x["fonte"] == "ONS" and x.get("u")), default=None)
    fontes["sar"]["ultima_leitura"] = ult_sar
    fontes["ons"]["ultima_leitura"] = ult_ons
    doc = {
        "gerado_em": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "hoje": hoje.isoformat(),
        "fontes": fontes,
        "faixas": [["mb", "Muito baixo", None, 10], ["b", "Baixo", 10, 30], ["mod", "Moderado", 30, 50], ["med", "Médio", 50, 70],
                   ["a", "Alto", 70, 90], ["ch", "Cheio", 90, 100], ["ac", "Acima da capacidade", 100, None]],
        "regras": {"idade_atual": IDADE_ATUAL, "idade_defasada": IDADE_DEFASADA, "janela_var": JANELA_VAR, "janela_mesma_data": JANELA_MESMA_DATA},
        "totais": totais,
        "reservatorios": saida,
    }
    with open(os.path.join(pasta, "atual.json.tmp"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(os.path.join(pasta, "atual.json.tmp"), os.path.join(pasta, "atual.json"))
    nprev = sum(1 for x in saida if x.get("prev"))
    log(f"OK: {len(saida)} reservatórios, SAR até {ult_sar}, ONS até {ult_ons}, total SAR {totais['estado']['pct']} %, "
        f"{nprev} com previsão, {sum(1 for x in saida if x.get('chuva'))} com chuva na bacia, {round(time.time() - t0)} s")
    if not any(x.get("u") for x in saida):
        sys.exit("nenhum reservatório com dado: não publica")


if __name__ == "__main__":
    main()
