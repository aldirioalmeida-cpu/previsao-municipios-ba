"""Tendência climática (1 a 3 meses) para a Bahia — robô do painel do INEMA.

Fontes (todas abertas, sem chave):
  * NMME (North American Multi-Model Ensemble, NOAA/CPC): probabilidades por tercil (abaixo / perto / acima do normal),
    já ajustadas pela skill, e anomalias da média do conjunto de cada modelo. FTP do CPC, lido por partes (HTTP Range).
  * ECMWF SEAS5 (mensal, até 7 meses) e EC46 (semanal, 6 semanas) pela API sazonal do Open-Meteo (média do conjunto).
  * Skill do NMME: previsões retrospectivas (hindcasts, 1991 em diante) do mesmo mês de início, verificadas contra
    a chuva observada (PREC/L, NOAA/CPC) e a temperatura observada (GHCN-CAMS), via OPeNDAP da NOAA PSL.
  * Copernicus C3S: precisa de chave do CDS (variável de ambiente CDSAPI_KEY); sem chave, o painel avisa que está pendente.

Uso:
  python clima/gerar_tendencia.py            -> clima/tendencia.json (e a skill do mês de início, se ainda não existir)
  python clima/gerar_tendencia.py --skill    -> refaz a skill do mês de início atual
  python clima/gerar_tendencia.py --pesos    -> clima/pesos.json (frações de cada pixel em cada município, território,
                                                RPGA e região; precisa de shapely; só muda se a malha mudar)
"""
import os, sys, re, json, time, math, calendar, datetime as dt
import numpy as np, requests

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import nc3

CPC = "https://ftp.cpc.ncep.noaa.gov/NMME/"
PSL = "https://psl.noaa.gov/thredds/dodsC/Datasets/"
OM = "https://seasonal-api.open-meteo.com/v1/forecast"
UA = {"User-Agent": "INEMA-tendencia-climatica/1.0"}

# grade do NMME (1°): centros de -8 a -19 (latitude, de norte a sul) e de -47 a -37 (longitude)
GN = dict(lat0=-8.0, lon0=-47.0, d=1.0, ny=12, nx=11)
# grade dos pontos do SEAS5/EC46 (0,5°): centros de -8,5 a -18,5 e de -46,5 a -37,5
GS = dict(lat0=-8.5, lon0=-46.5, d=0.5, ny=21, nx=19)
VARS = {"prate": "chuva", "tmp2m": "temperatura"}
MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
ABREV = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]
ANO_SKILL0, CLIM = 1991, (1991, 2020)
N_BOOT, N_ACASO = 20000, 2000      # reamostragens da verificação por área; sorteios do teste contra o acaso


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def grava(obj, caminho):
    """Gravação atômica (arquivo temporário + troca), para nunca deixar um JSON pela metade."""
    tmp = caminho + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, caminho)


def get(url, tent=4, **kw):
    to = kw.pop("timeout", 120)
    for i in range(tent):
        try:
            r = requests.get(url, timeout=to, headers=UA, **kw)
            r.raise_for_status()
            return r
        except Exception as e:
            if i == tent - 1:
                raise
            log("  tentando de novo:", url[:90], e)
            time.sleep(5 * 2 ** i)


def add_mes(a, m, k):
    t = a * 12 + (m - 1) + k
    return t // 12, t % 12 + 1


def r1(x, nd=1):
    return None if x is None or not np.isfinite(x) else round(float(x), nd)


def lista(a, nd=1):
    return [r1(v, nd) for v in np.asarray(a, dtype="f8").ravel()]


# ---------------------------------------------------------------- NMME (tempo real)
def nmme_inicio():
    t = get(CPC + "realtime_anom/ENSMEAN/").text
    ini = sorted(set(re.findall(r'href="(\d{10})/"', t)))[-1]
    return int(ini[:4]), int(ini[4:6]), ini


def recorte(arq, var, alvo):
    """Linhas de -8 a -19 e colunas de 313 a 323 (lon 0..359) da grade global de 1° (lat 90 -> -90)."""
    lat = arq.tudo("lat")
    i0 = int(np.argmin(np.abs(lat - GN["lat0"])))
    desc = lat[0] > lat[-1]
    if not desc:
        raise ValueError("latitude crescente inesperada")
    x = arq.linhas(var, (alvo,), i0, i0 + GN["ny"])
    c0 = int(round(GN["lon0"] % 360))
    x = x[:, c0:c0 + GN["nx"]].astype("f8")
    x[(x < -1e5) | (x > 1e5)] = np.nan
    return x


def horizontes(a, m):
    h = []
    for k in range(3):
        aa, mm = add_mes(a, m, k)
        h.append(dict(id="m%d" % (k + 1), tipo="mes", lead=k, meses=["%04d-%02d" % (aa, mm)],
                      nome="%s de %d" % (MESES[mm - 1].capitalize(), aa) + (" (mês corrente, já iniciado)" if k == 0 else ""),
                      curto="%s/%s" % (ABREV[mm - 1], str(aa)[2:])))
    for k in range(2):
        ms = [add_mes(a, m, k + j) for j in range(3)]
        h.append(dict(id="t%d" % (k + 1), tipo="tri", lead=k, meses=["%04d-%02d" % x for x in ms],
                      nome="%s a %s" % (MESES[ms[0][1] - 1].capitalize(), MESES[ms[2][1] - 1] + " de %d" % ms[2][0]),
                      curto="".join(ABREV[x[1] - 1][0] for x in ms)))
    return h


def soma100(pb, pn, pa):
    """Arredonda as três probabilidades (em %) para inteiros que somam 100 (método do maior resto)."""
    P = np.stack([pb, pn, pa]); ok = np.all(np.isfinite(P), 0)
    Pn = np.where(ok, P / np.where(ok, P.sum(0), 1) * 100, np.nan)
    base = np.floor(np.nan_to_num(Pn)); resto = np.nan_to_num(Pn) - base
    falta = (100 - base.sum(0)).astype(int)
    ordem = np.argsort(-resto, 0)
    for r in range(3):
        idx = ordem[r]
        add = (falta > r)
        np.put_along_axis(base, idx[None], np.take_along_axis(base, idx[None], 0) + add[None], 0)
    base[:, ~ok] = np.nan
    return base[0], base[1], base[2]


def nmme_previsao(a, m, ini, H, sk=None):
    ym = "%04d%02d" % (a, m)
    out = {"inicio": "%04d-%02d" % (a, m), "rodada": ini}
    pasta = get(CPC + "realtime_anom/ENSMEAN/%s/" % ini).text
    for v in VARS:
        modelos = sorted(set(re.findall(r'href="([\w.]+)\.%s\.%s\.ENSMEAN\.anom\.nc"' % (v, ym), pasta)) - {"NMME"})
        out.setdefault("modelos", modelos); out.setdefault("modelos_var", {})[v] = modelos
        pm = nc3.Arq(CPC + "prob/netcdf/%s.%s.prob.adj.mon.nc" % (v, ym))
        ps = nc3.Arq(CPC + "prob/netcdf/%s.%s.prob.adj.seas.nc" % (v, ym))
        an = nc3.Arq(CPC + "realtime_anom/ENSMEAN/%s/NMME.%s.%s.ENSMEAN.anom.nc" % (ini, v, ym))
        mods = {}
        for md in modelos:
            try:
                mods[md] = nc3.Arq(CPC + "realtime_anom/ENSMEAN/%s/%s.%s.%s.ENSMEAN.anom.nc" % (ini, md, v, ym))
            except Exception as e:
                log("  modelo sem arquivo:", md, v, e)
        fator = []  # anomalia: mm/s -> mm no mês (chuva); K -> °C (temperatura)
        for k in range(5):
            aa, mm = add_mes(a, m, k)
            fator.append(86400.0 * calendar.monthrange(aa, mm)[1] if v == "prate" else 1.0)
        anm = [recorte(an, "fcst", k) * fator[k] for k in range(5)]
        anmod = {md: [recorte(f, "fcst", k) * fator[k] for k in range(5)] for md, f in mods.items()}
        dv = {}
        for h in H:
            if h["tipo"] == "mes":
                arq, t = pm, h["lead"]
                meses = [h["lead"]]
            else:
                arq, t = ps, h["lead"]
                meses = [h["lead"] + j for j in range(3)]
            pb, pn, pa = soma100(*(recorte(arq, nm, t) * 100 for nm in ("prob_below", "prob_norm", "prob_above")))
            if v == "prate":
                A = sum(anm[j] for j in meses)
                Am = {md: sum(x[j] for j in meses) for md, x in anmod.items()}
            else:
                A = sum(anm[j] for j in meses) / len(meses)
                Am = {md: sum(x[j] for j in meses) / len(meses) for md, x in anmod.items()}
            # concordância: quantos modelos têm anomalia do mesmo sinal da média do conjunto E maior que 1/4 do
            # desvio-padrão observado (anomalias menores são tratadas como "perto do normal"); modelo sem dado não conta.
            dp = None
            if sk and sk.get(v, {}).get("px", {}).get(h["id"]):
                dp = np.array([np.nan if x is None else x for x in sk[v]["px"][h["id"]]["dp"]], dtype="f8").reshape(A.shape)
            lim = 0.25 * dp if dp is not None else np.zeros_like(A)
            if Am:
                M = np.array(list(Am.values()))
                valido = np.isfinite(M)
                mesmo = valido & (np.sign(M) == np.sign(A)[None]) & (np.abs(M) > np.nan_to_num(lim, nan=0)[None])
                conc = mesmo.sum(0).astype("f8"); nval = valido.sum(0).astype("f8")
                conc[~np.isfinite(A)] = np.nan
                if dp is not None:
                    conc[np.abs(A) <= np.nan_to_num(lim, nan=0)] = 0
            else:
                conc = np.full_like(A, np.nan); nval = np.full_like(A, np.nan)
            dv[h["id"]] = dict(pb=lista(pb, 0), pn=lista(pn, 0), pa=lista(pa, 0), an=lista(A, 1 if v == "tmp2m" else 0),
                               conc=lista(conc, 0), nmod=lista(nval, 0), mod={md: lista(x, 1 if v == "tmp2m" else 0) for md, x in Am.items()})
        out[v] = dv
        log("  NMME", v, "ok:", len(mods), "modelos")
    return out


# ---------------------------------------------------------------- observações (OPeNDAP da PSL) e skill do NMME
def opendap(arq, var, t0, t1, la0, la1, lo0, lo1):
    url = PSL + arq + ".ascii?%s.%s[%d:1:%d][%d:1:%d][%d:1:%d]" % (var, var, t0, t1, la0, la1, lo0, lo1)
    txt = get(url, timeout=300).text
    corpo = txt.split("---------------------------------------------", 1)[-1]
    linhas = [l for l in corpo.splitlines() if l.startswith("[")]
    vals = []
    for l in linhas:
        _, resto = l.split(",", 1)
        vals.extend(float(x) for x in resto.split(","))
    nt, ny, nx = t1 - t0 + 1, la1 - la0 + 1, lo1 - lo0 + 1
    x = np.array(vals, dtype="f8").reshape(nt, ny, nx)
    x[(x < -1e5) | (x > 1e5)] = np.nan
    return x


def observado(v, ano_fim):
    """Médias mensais observadas na grade de 1° do NMME (média dos 4 pixels de 0,5° de cada célula), 1991..ano_fim."""
    arq, var = ("precl/0.5deg/precip.mon.mean.0.5x0.5.nc", "precip") if v == "prate" else ("ghcncams/air.mon.mean.nc", "air")
    lat_n = GN["lat0"] + 0.5 - 0.25          # primeira linha de 0,5° dentro da primeira célula (-7.75)
    la0 = int(round((89.75 - lat_n) / 0.5)); la1 = la0 + 2 * GN["ny"] - 1
    lo0 = int(round(((GN["lon0"] % 360) - 0.5 + 0.25 - 0.25) / 0.5)); lo1 = lo0 + 2 * GN["nx"] - 1
    t0 = (ANO_SKILL0 - 1948) * 12; t1 = (ano_fim - 1948) * 12 + 11
    dds = get(PSL + arq + ".dds").text
    nt = int(re.search(r"time = (\d+)", dds).group(1))
    t1 = min(t1, nt - 1)
    x = opendap(arq, var, t0, t1, la0, la1, lo0, lo1)
    if v == "tmp2m" and np.nanmean(x) > 100:
        x = x - 273.15
    # máscara fixa: só entram pixels de 0,5° com dado em pelo menos 95% dos meses (a série de cada célula não muda de
    # composição ao longo do tempo); a célula de 1° precisa de pelo menos 2 desses pixels
    fixo = np.isfinite(x).mean(0) >= 0.95
    x = np.where(fixo[None], x, np.nan)
    x = x.reshape(x.shape[0], GN["ny"], 2, GN["nx"], 2)
    n = fixo.reshape(GN["ny"], 2, GN["nx"], 2).sum((1, 3))
    with np.errstate(invalid="ignore"):
        x = np.nanmean(x, (2, 4))
    x[:, n < 2] = np.nan
    meses = [(ANO_SKILL0 + i // 12, i % 12 + 1) for i in range(x.shape[0])]
    log("  observado", v, x.shape, "até %d-%02d" % meses[-1])
    return {k: x[i] for i, k in enumerate(meses)}


def matrizes(pesos):
    """Matrizes (unidades x células de 1°) com a fração de área de cada célula em cada unidade."""
    nc = GN["ny"] * GN["nx"]; W = {"px": None}
    for e in ("mun", "ti", "rpga", "reg"):
        M = np.zeros((len(pesos["n"][e]), nc))
        for u, lst in enumerate(pesos["n"][e]):
            for k, w in lst:
                M[u, k] = w
        W[e] = M
    return W


def agrega(x, M):
    """Média ponderada por área (ignora células sem dado; exige metade da área coberta)."""
    if M is None:
        return x
    ok = np.isfinite(x)
    num = np.nan_to_num(x) @ M.T; den = ok.astype("f8") @ M.T
    with np.errstate(invalid="ignore", divide="ignore"):
        r = num / den
    r[den < 0.5] = np.nan
    return r


def verifica(P, O, anos, nmeses, dias, v, rng):
    """P: (anos, 3, itens) probabilidades 0–1; O: (anos, itens) observado. Devolve RPSS, significância (bootstrap),
    acerto (empates = 1/k), normal, desvio-padrão e máscara de estação seca."""
    anos = np.array(anos)
    ref = (anos >= CLIM[0]) & (anos <= CLIM[1])
    Oc = O[ref]
    q1, q2 = np.nanpercentile(Oc, 100 / 3, 0), np.nanpercentile(Oc, 200 / 3, 0)
    fator = dias if v == "prate" else 1.0           # mm/dia -> mm no período
    normal = np.nanmean(Oc, 0) * (fator if v == "prate" else 1)
    dp = np.nanstd(Oc, 0, ddof=1) * (fator if v == "prate" else 1)
    if v == "prate":
        zeros = np.nanmean(Oc < 0.05, 0)               # < ~1,5 mm no mês
        seco = (normal / nmeses < 10) | (q2 - q1 < 1e-6) | (zeros > 1 / 3)
    else:
        seco = np.zeros(O.shape[1], bool)
    ob = (O < q1).astype("f8"); oa = (O > q2).astype("f8"); on = 1 - ob - oa
    pb, pn, pa = P[:, 0], P[:, 1], P[:, 2]
    ok = np.isfinite(O) & np.isfinite(pb) & np.isfinite(pa)
    rf = np.where(ok, (pb - ob) ** 2 + (pb + pn - ob - on) ** 2, np.nan)
    rc = np.where(ok, (1 / 3 - ob) ** 2 + (2 / 3 - ob - on) ** 2, np.nan)
    mx = np.nanmax(np.stack([pb, pn, pa]), 0)
    emp = np.stack([np.abs(pb - mx) < 1e-6, np.abs(pn - mx) < 1e-6, np.abs(pa - mx) < 1e-6])
    cat_o = np.stack([ob, on, oa]) > 0.5
    hit = np.where(ok, (emp & cat_o).sum(0) / np.maximum(emp.sum(0), 1), np.nan)
    n = ok.sum(0)
    with np.errstate(invalid="ignore", divide="ignore"):
        rpss = 1 - np.nansum(rf, 0) / np.nansum(rc, 0)
        acerto = 100 * np.nansum(hit, 0) / n
        # bootstrap por ano (mesmos anos sorteados para todos os itens)
        # N_BOOT reamostragens: com 1.000, o nº de áreas "confiáveis" mudava de 1 a 9 conforme o sorteio (dez–fev, 23/12/2026)
        W = np.array([np.bincount(rng.integers(0, len(anos), len(anos)), minlength=len(anos)) for _ in range(N_BOOT)], "f8")
        p05 = np.nanpercentile(1 - (W @ np.nan_to_num(rf)) / (W @ np.nan_to_num(rc)), 5, 0)
    sig = (p05 > 0) & (n >= 15)
    rpss[n < 15] = np.nan; acerto[n < 15] = np.nan
    rpss[seco] = np.nan; acerto[seco] = np.nan; sig[seco] = False
    return dict(rpss=lista(rpss, 2), sig=[int(x) for x in sig], acerto=lista(acerto, 0), normal=lista(normal, 0 if v == "prate" else 1),
                dp=lista(dp, 0 if v == "prate" else 2), seco=[int(x) for x in seco], nmin=int(n[n > 0].min()) if (n > 0).any() else 0)




def contra_o_acaso(P, O, anos, sig, naBA, rng):
    """O número de áreas "confiáveis" da Bahia passa do que a sorte daria? (significância de campo)
    Embaralha os anos observados N_ACASO vezes, com a mesma ordem para todas as células (assim a semelhança entre vizinhas é
    mantida), repete em cada sorteio o MESMO teste de verifica() (bootstrap: 5% inferior do RPSS acima de zero) e conta quantas
    células passariam. O período tem sinal quando o número real passa do que acontece em 95% dos sorteios. Decidido com o usuário em
    23/12/2026: antes o painel dizia "confiável" célula a célula, mesmo quando eram tão poucas quanto a sorte daria.
    sig: resultado de verifica() por célula (já sem as da estação seca)."""
    anos = np.array(anos); ref = (anos >= CLIM[0]) & (anos <= CLIM[1]); Y = len(anos)
    usa = naBA & np.array([x is not None for x in sig["rpss"]]) & (np.isfinite(O) & np.isfinite(P[:, 0]) & np.isfinite(P[:, 2])).all(0)
    n = int(usa.sum())
    if n < 5 or Y < 15:
        return None
    O = O[:, usa]; Oc = O[ref]
    q1, q2 = np.nanpercentile(Oc, 100 / 3, 0), np.nanpercentile(Oc, 200 / 3, 0)
    b1 = (O < q1).astype("f8"); b2 = (O <= q2).astype("f8")         # observado acumulado: abaixo; abaixo ou normal
    a, b = P[:, 0][:, usa], (P[:, 0] + P[:, 1])[:, usa]             # previsto acumulado
    rc = (1 / 3 - b1) ** 2 + (2 / 3 - b2) ** 2
    W = np.array([np.bincount(rng.integers(0, Y, Y), minlength=Y) for _ in range(1000)], "f8")     # reamostragens dos anos
    cont = np.empty(N_ACASO, int)
    for k in range(N_ACASO):
        o = rng.permutation(Y)
        rf = (a - b1[o]) ** 2 + (b - b2[o]) ** 2
        cont[k] = int((np.percentile(1 - (W @ rf) / (W @ rc[o]), 5, axis=0) > 0).sum())
    real = int(np.array(sig["sig"])[usa].sum()); lim = int(np.ceil(np.percentile(cont, 95)))
    return {"n": real, "de": n, "media_acaso": round(float(cont.mean()), 1), "lim": lim, "p": round(float((cont >= real).mean()), 3), "ok": real > lim}


def skill_nmme(m_ini, H, pesos):
    """Skill das previsões por tercil do NMME para o mês de início m_ini, por célula de 1° e por unidade
    (município, território, RPGA, região), verificando a previsão agregada contra a observação agregada.
    Usa as probabilidades SEM o ajuste do CPC (arquivos prob.mon/prob.seas): o ajuste "adj" é calibrado com os
    próprios hindcasts, e verificá-lo nos mesmos anos superestimaria a skill. Resultado: estimativa conservadora."""
    pasta = "%02d0100" % m_ini
    lst = get(CPC + "prob/historical/%s/" % pasta).text
    anos = sorted({int(y) for y in re.findall(r"ENSMEAN\.prate\.(\d{4})%02d\.prob\.mon\.nc" % m_ini, lst)})
    anos = [y for y in anos if y >= ANO_SKILL0]
    W = matrizes(pesos)
    rng = np.random.default_rng(20261207)
    naBA = np.zeros(GN["ny"] * GN["nx"], bool)                # células de 1° que tocam algum município da Bahia
    for lst in pesos["n"]["mun"]:
        for k, _w in lst:
            naBA[k] = True
    out = {"mes_inicio": m_ini, "metodo": "RPSS (probabilidades sem ajuste, verificação por unidade), bootstrap de anos, acerto com empates = 1/k",
           "periodo_ref": "%d–%d" % CLIM, "obs": {"prate": "PREC/L 0,5° (NOAA/CPC)", "tmp2m": "GHCN-CAMS 0,5° (NOAA)"}}
    out["campo"] = {}
    for v in VARS:
        obs = observado(v, anos[-1] + 1)
        res = {e: {} for e in W}; out["campo"][v] = {}
        for h in H:
            meses = [h["lead"]] if h["tipo"] == "mes" else [h["lead"] + j for j in range(3)]
            dias = sum(calendar.monthrange(2001, add_mes(2001, m_ini, k)[1])[1] for k in meses)
            Ps, Os, As = [], [], []
            for y in anos:
                alvo = [add_mes(y, m_ini, k) for k in meses]
                if any(t not in obs for t in alvo):
                    continue
                o = sum(obs[t] for t in alvo) / len(alvo)
                f = CPC + "prob/historical/%s/ENSMEAN.%s.%04d%02d.prob.%s.nc" % (pasta, v, y, m_ini, "mon" if h["tipo"] == "mes" else "seas")
                pr = None
                for tent in range(3):
                    try:
                        a = nc3.Arq(f, cab=8192)
                        pr = [recorte(a, nm, h["lead"]) for nm in ("prob_below", "prob_norm", "prob_above")]
                        break
                    except Exception as e:
                        log("  hindcast %d %s %s: %s" % (y, v, h["id"], str(e)[:80])); time.sleep(5)
                if pr is None:
                    continue
                pr = np.array(pr)
                if np.nanmax(pr) > 1.5:
                    pr = pr / 100
                Ps.append(pr.reshape(3, -1)); Os.append(o.ravel()); As.append(y)
            P = np.array(Ps); O = np.array(Os)
            for e, M in W.items():
                Pe = np.stack([agrega(P[:, c], M) for c in range(3)], 1) if M is not None else P
                Oe = agrega(O, M)
                res[e][h["id"]] = verifica(Pe, Oe, As, len(meses), dias, v, rng)
            c = contra_o_acaso(P, O, As, res["px"][h["id"]], naBA, np.random.default_rng(20261223))
            if c:
                out["campo"][v][h["id"]] = c
                log("  %s %s contra o acaso: %d de %d células com sinal; por sorte, %.1f em média e até %d em 95%% das vezes -> %s" % (v, h["id"], c["n"], c["de"], c["media_acaso"], c["lim"], "há sinal" if c["ok"] else "SEM SINAL"))
            r = res["px"][h["id"]]
            log("  skill %s %s: %d anos; RPSS>0 significativo em %d de %d células" % (v, h["id"], len(As), sum(r["sig"]), sum(1 for x in r["rpss"] if x is not None)))
        out[v] = res
        out["anos"] = "%d–%d" % (anos[0], anos[-1])
    return out


# ---------------------------------------------------------------- ECMWF SEAS5 / EC46 (Open-Meteo)
def om_get(params, tent=4):
    """Open-Meteo com retentativa e espera crescente (429/5xx/conexão)."""
    ult = None
    for i in range(tent):
        try:
            r = requests.get(OM, params=params, headers=UA, timeout=120)
            if r.status_code == 200:
                return r
            ult = IOError("HTTP %d: %s" % (r.status_code, r.text[:200]))
            if r.status_code == 400:  # parâmetro inválido: não adianta repetir
                raise ult
        except IOError as e:
            if "HTTP 400" in str(e):
                raise
            ult = e
        except Exception as e:
            ult = e
        time.sleep(10 * 2 ** i)
    raise ult


def om_rodada(modelo):
    """hora em que a rodada mais nova do modelo entrou no Open-Meteo (não conta como consulta); None se não der para saber"""
    try:
        r = requests.get("https://api.open-meteo.com/data/%s/static/meta.json" % modelo, headers=UA, timeout=30)
        return int(r.json()["last_run_availability_time"])
    except Exception as e:
        log("rodada de", modelo, "não lida:", e)
        return None


# O SEAS5 sai uma vez por mês e era baixado todo dia: sozinho, perto de um terço das consultas gratuitas ao Open-Meteo.
# Agora só quando há rodada nova; as semanas do EC46, no máximo a cada 3 dias.
DIAS_EC46 = 3


def seas5(H, pontos, velho=None):
    """Média do conjunto do SEAS5 (mensal) e do EC46 (semanal) nos pontos de 0,5° que tocam a Bahia.
    velho = o resultado anterior, quando a rodada mensal é a mesma: reaproveita os meses e baixa só as semanas."""
    out = {"status": "ok", "pontos": len(pontos)}
    mensal = {}; semanal = {}; un = {}
    lotes = [pontos[i:i + 60] for i in range(0, len(pontos), 60)]
    for nlote, lote in enumerate(lotes):
        base = dict(latitude=",".join("%.2f" % p[1] for p in lote), longitude=",".join("%.2f" % p[2] for p in lote))
        if not velho:
            r = om_get(dict(base, monthly="precipitation_mean,precipitation_anomaly,temperature_2m_mean,temperature_2m_anomaly",
                            models="ecmwf_seas5_ensemble_mean"))
            js = r.json(); js = js if isinstance(js, list) else [js]
            for p, j in zip(lote, js):
                mensal[p[0]] = j.get("monthly", {}); un.update(j.get("monthly_units", {}))
        try:
            r = om_get(dict(base, weekly="precipitation_anomaly,precipitation_anomaly_gt0,temperature_2m_anomaly,temperature_2m_anomaly_gt0",
                            models="ecmwf_ec46_ensemble_mean"), tent=2)
            js = r.json(); js = js if isinstance(js, list) else [js]
            for p, j in zip(lote, js):
                semanal[p[0]] = j.get("weekly", {}); un.update({"sem_" + k: v for k, v in j.get("weekly_units", {}).items()})
        except Exception as e:
            out["aviso_semanal"] = str(e)[:200]
        time.sleep(1)
    out["unidades"] = un
    out["referencia"] = "anomalias em relação à climatologia do próprio modelo (hindcasts do ECMWF)"
    N = GS["ny"] * GS["nx"]
    tempos = next((d.get("time") for d in mensal.values() if d.get("time")), [])
    por_dia = "day" in str(un.get("precipitation_mean", "")) or "/d" in str(un.get("precipitation_mean", ""))
    def dias_mes(t):
        y, mm = int(t[:4]), int(t[5:7]); return calendar.monthrange(y, mm)[1]
    idx_mes = {t[:7]: i for i, t in enumerate(tempos)}
    out["inicio"] = tempos[0][:7] if tempos else None
    for v, (km, ka) in {"prate": ("precipitation_mean", "precipitation_anomaly"), "tmp2m": ("temperature_2m_mean", "temperature_2m_anomaly")}.items():
        dv = {}
        for h in H:
            ii = [idx_mes.get(mm) for mm in h["meses"]]
            if any(i is None for i in ii):
                continue
            A = np.full(N, np.nan); Mn = np.full(N, np.nan)
            for k, d in mensal.items():
                try:
                    a = [d[ka][i] for i in ii]; mn = [d[km][i] for i in ii]
                    if None in a or None in mn:
                        continue
                    if v == "prate" and por_dia:
                        a = [x * dias_mes(tempos[i]) for x, i in zip(a, ii)]; mn = [x * dias_mes(tempos[i]) for x, i in zip(mn, ii)]
                    A[k] = sum(a) if v == "prate" else sum(a) / len(a)
                    Mn[k] = sum(mn) if v == "prate" else sum(mn) / len(mn)
                except (KeyError, IndexError, TypeError):
                    pass
            dv[h["id"]] = dict(an=lista(A, 1 if v == "tmp2m" else 0), media=lista(Mn, 1 if v == "tmp2m" else 0))
        out[v] = dv
    if velho:
        out["inicio"] = velho.get("inicio"); out["unidades"] = dict(velho.get("unidades") or {}, **un)
        for v in ("prate", "tmp2m"):
            out[v] = {h: x for h, x in velho[v].items() if not re.fullmatch(r"s\d", h)}
    # semanas 1 a 4 do EC46
    tsem = next((d.get("time") for d in semanal.values() if d.get("time")), [])
    out["semanas"] = tsem[:4]
    for v, (ka, kp) in {"prate": ("precipitation_anomaly", "precipitation_anomaly_gt0"), "tmp2m": ("temperature_2m_anomaly", "temperature_2m_anomaly_gt0")}.items():
        for s in range(min(4, len(tsem))):
            A = np.full(N, np.nan); P = np.full(N, np.nan)
            for k, d in semanal.items():
                try:
                    if d.get(ka) and d[ka][s] is not None: A[k] = d[ka][s]
                    if d.get(kp) and d[kp][s] is not None: P[k] = d[kp][s]
                except (IndexError, TypeError):
                    pass
            out[v]["s%d" % (s + 1)] = dict(an=lista(A, 1), p0=lista(P, 0))
    return out


# ---------------------------------------------------------------- pesos (pixel -> município, território, RPGA, região)
def gerar_pesos():
    from shapely.geometry import shape, Point
    from shapely.ops import unary_union
    from shapely.prepared import prep
    from shapely.strtree import STRtree
    camadas = {"mun": "extremos/municipios_ba.geojson", "ti": "focos/ti_ba.geojson", "rpga": "mapas/rpga_ba.geojson", "reg": "mapas/regioes_ba.geojson"}
    out = {"grades": {"n": GN, "s": GS}, "nomes": {}, "n": {}, "s": {}}
    geoms = {}
    for c, f in camadas.items():
        g = json.load(open(os.path.join(RAIZ, f), encoding="utf-8"))
        geoms[c] = [shape(ft["geometry"]).buffer(0) for ft in g["features"]]
        out["nomes"][c] = [ft["properties"]["nome"] for ft in g["features"]]
        if c == "mun":
            out["cod_mun"] = [ft["properties"].get("cod") for ft in g["features"]]
    ba = unary_union(geoms["mun"])
    minx, miny, maxx, maxy = ba.bounds
    passo = 0.025
    xs = np.arange(math.floor(minx / passo) * passo + passo / 2, maxx, passo)
    ys = np.arange(math.floor(miny / passo) * passo + passo / 2, maxy, passo)
    arvores = {c: (STRtree(gs), [prep(x) for x in gs]) for c, gs in geoms.items()}
    cont = {g: {c: [dict() for _ in geoms[c]] for c in geoms} for g in ("n", "s")}
    frac = {g: np.zeros(G["ny"] * G["nx"]) for g, G in (("n", GN), ("s", GS))}
    tot = 0
    for y in ys:
        for x in xs:
            pt = Point(x, y)
            achou = {}
            for c, (arv, preps) in arvores.items():
                for i in arv.query(pt):
                    if preps[int(i)].contains(pt):
                        achou[c] = int(i); break
            if "mun" not in achou:
                continue
            tot += 1
            for g, G in (("n", GN), ("s", GS)):
                r = int(round((G["lat0"] - y) / G["d"])); cc = int(round((x - G["lon0"]) / G["d"]))
                if not (0 <= r < G["ny"] and 0 <= cc < G["nx"]):
                    continue
                k = r * G["nx"] + cc
                frac[g][k] += 1
                for c, i in achou.items():
                    d = cont[g][c][i]; d[k] = d.get(k, 0) + 1
    # fração de cada pixel dentro da Bahia (pontos amostrados / pontos possíveis na célula)
    for g, G in (("n", GN), ("s", GS)):
        por_celula = (G["d"] / passo) ** 2 * math.cos(math.radians(12.5)) ** 0
        out[g]["frac"] = [round(min(1.0, v / por_celula), 3) for v in frac[g]]
        for c in geoms:
            lst = []
            for i, d in enumerate(cont[g][c]):
                if not d:  # unidade menor que a amostragem: usa o pixel do ponto representativo
                    q = geoms[c][i].representative_point()
                    r = int(round((G["lat0"] - q.y) / G["d"])); cc = int(round((q.x - G["lon0"]) / G["d"]))
                    d = {r * G["nx"] + cc: 1}
                s = sum(d.values()) or 1
                lst.append([[k, round(v / s, 4)] for k, v in sorted(d.items())])
            out[g][c] = lst
    out["pontos_s"] = [k for k, v in enumerate(out["s"]["frac"]) if v > 0]
    grava(out, os.path.join(AQUI, "pesos.json"))
    log("pesos.json:", tot, "pontos amostrados;", len(out["pontos_s"]), "pontos do SEAS5")


# ---------------------------------------------------------------- principal
def main():
    if "--pesos" in sys.argv:
        gerar_pesos(); return
    pesos = json.load(open(os.path.join(AQUI, "pesos.json"), encoding="utf-8"))
    p = os.path.join(AQUI, "tendencia.json"); ps = os.path.join(AQUI, "skill_nmme.json")
    antigo = {}
    if os.path.exists(p):
        try:
            antigo = json.load(open(p, encoding="utf-8"))
        except Exception:
            pass
    sk = json.load(open(ps, encoding="utf-8")) if os.path.exists(ps) else {}
    saida = {"gerado": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "grades": {"n": GN, "s": GS}}

    # 1) NMME: rodada mais recente; se falhar, mantém a anterior INTEIRA (horizontes e mês de início juntos)
    nm = None
    try:
        a, m, ini = nmme_inicio()
        H = horizontes(a, m)
        log("NMME: rodada", ini, "->", [h["nome"] for h in H])
        nm = nmme_previsao(a, m, ini, H, sk.get(str(m)))
    except Exception as e:
        log("NMME falhou:", e)
        if not antigo.get("nmme"):
            raise
        nm = antigo["nmme"]; nm["aviso"] = "Mantida a rodada anterior do NMME: o servidor da NOAA não respondeu."
        H = antigo["horizontes"]; a, m = int(nm["inicio"][:4]), int(nm["inicio"][5:7])
    saida["horizontes"] = H
    pa_, pm_ = add_mes(a, m, 1)
    saida["proxima"] = "%02d/%02d/%d" % (10, pm_, pa_)

    # 2) skill (cache por mês de início); se acabou de ser calculada, refaz a concordância com o desvio-padrão observado
    if "--skill" in sys.argv or str(m) not in sk or "px" not in sk[str(m)].get("prate", {}) or "campo" not in sk[str(m)]:
        log("calculando a skill do NMME para início em", MESES[m - 1])
        try:
            sk[str(m)] = skill_nmme(m, H, pesos)
            grava(sk, ps)
            if not nm.get("aviso"):
                nm = nmme_previsao(a, m, nm["rodada"], H, sk[str(m)])
        except Exception as e:
            log("skill falhou:", e)
    saida["nmme"] = nm
    saida["skill_nmme"] = sk.get(str(m))

    # 3) ECMWF SEAS5 / EC46 nos mesmos horizontes
    pontos = []
    for k in pesos["pontos_s"]:
        r, c = divmod(k, GS["nx"])
        pontos.append((k, GS["lat0"] - r * GS["d"], GS["lon0"] + c * GS["d"]))
    velho5 = antigo.get("seas5") or {}
    rod, hoje_ = om_rodada("ecmwf_seas5"), dt.date.today()
    serve = velho5.get("status") == "ok" and not velho5.get("aviso") and antigo.get("horizontes") == H and rod is not None and velho5.get("rodada_em") == rod
    try:
        sem_ok = serve and velho5.get("semanas") and velho5.get("ec46_em") and (hoje_ - dt.date.fromisoformat(velho5["ec46_em"])).days < DIAS_EC46
        if sem_ok:
            saida["seas5"] = velho5
            log("SEAS5: mesma rodada; nada a baixar do Open-Meteo")
        else:
            x = seas5(H, pontos, velho5 if serve else None)
            x["rodada_em"] = rod
            if not x.get("aviso_semanal"):
                x["ec46_em"] = hoje_.isoformat()
            saida["seas5"] = x
        log("SEAS5 ok", saida["seas5"].get("inicio"))
    except Exception as e:
        log("SEAS5 falhou:", e)
        velho = antigo.get("seas5", {})
        if velho.get("status") == "ok" and antigo.get("horizontes") == H:
            saida["seas5"] = velho; saida["seas5"]["aviso"] = "Mantida a rodada anterior do SEAS5: a API do Open-Meteo não respondeu."
        else:
            saida["seas5"] = {"status": "indisponivel", "msg": "A API sazonal do Open-Meteo não respondeu nesta atualização.", "erro": str(e)[:160]}
    saida["c3s"] = {"status": "pendente" if not os.environ.get("CDSAPI_KEY") else "configurado",
                    "msg": "Para incluir os 8 centros do Copernicus C3S (com skill pelos hindcasts 1993–2016) é preciso uma chave gratuita do Climate Data Store."}
    sem_data = lambda d: {k: v for k, v in d.items() if k != "gerado"}
    if antigo and sem_data(antigo) == json.loads(json.dumps(sem_data(saida), ensure_ascii=False)):
        log("nenhum dado mudou: tendencia.json mantido"); return
    grava(saida, p)
    log("tendencia.json gravado (%d kB)" % (os.path.getsize(p) // 1024))


if __name__ == "__main__":
    main()
