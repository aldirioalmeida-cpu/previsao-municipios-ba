"""Previsão hidrológica experimental do painel Rios — calibração (rodar à mão, raramente).

Gera dois arquivos estáticos, gravados no ramo principal ao lado deste script:
  fluvio/previsao_config.json  estações cobertas, nível (A confiável / B indicativa), pares montante->jusante,
                               coeficientes da regressão de 1 a 3 dias, resíduos P10/P25/P75/P90 por faixa
                               de variação prevista, célula GloFAS de cada estação e o resultado dos testes.
                               Lido pelo painel (fluvio/previsao.js) e pelo robô (fluvio/gerar_previsao.py).
  fluvio/previsao_clima.json   climatologia da própria GloFAS (Open-Meteo, 2000-2026) por dia do ano, em
                               quantis da vazão do modelo: só o robô usa (o painel nunca mostra vazão do GloFAS).

Regressão (diária, como no estudo de 21/12/2026):
  y  = D_jus(t+H) - D_jus(t)                    variação da cota média diária a jusante em H dias
  x1 = D_mon(t-L+H) - D_mon(t-L), L >= H        variação já medida a montante (o que está "descendo o rio")
  x2 = D_jus(t) - D_jus(t-H)                    tendência recente da própria estação
  y ~ b0 + b1*x1 [+ b1'*x1' de um afluente] + b2*x2
Teste honesto ("só o passado"): ajuste 2000-2016, teste 2017-2026. A faixa vem dos resíduos fora da amostra
(validação deixando um ano de fora), separados por tamanho da variação prevista (a incerteza cresce nas cheias).
Os coeficientes publicados são reajustados com 2000-2026.

uso: python fluvio/calibrar_previsao.py --hist fluvio/hist_ana.json.gz --om-cache <pasta com om_<cod>_cel.json>
     (sem --om-cache, baixa as séries da Open-Meteo, 1 chamada por estação, com pausa)
"""
import argparse, gzip, json, os, sys, time, datetime as dt
import urllib.request, urllib.parse
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))

# ---------------------------------------------------------------- estações cobertas (decisões de 22/12/2026)
# nivel A: faixa em cm (regressão); B: só tendência (faixa hachurada, sem linha central, sem cm)
# mon: montante principal; afl: afluente testado (entra só se melhorar o teste); glofas: mostra percentil/tendência
ESTACOES = {
    "45298000": dict(nivel="B", grupo="São Francisco", mon=None, glofas=True,
                     nota="Sem estação a montante em Minas Gerais na rede do painel: só a tendência do GloFAS. Passa a confiável quando houver montante (ex.: Manga, 44500000)."),
    "45480000": dict(nivel="A", grupo="São Francisco", mon="45298000", afl=None, glofas=True),
    "46360000": dict(nivel="A", grupo="São Francisco", mon="45480000", afl="45960001", glofas=True),
    "46998000": dict(nivel="A", grupo="São Francisco", mon="46360000", afl="46902000", glofas=True),
    "51240000": dict(nivel="B", grupo="Paraguaçu", mon=None, glofas=True),
    "51280000": dict(nivel="B", grupo="Paraguaçu", mon="51240000", glofas=True),
    "46650000": dict(nivel="B", grupo="Rio Grande", mon=None, glofas=True),
    "46902000": dict(nivel="B", grupo="Rio Grande", mon=None, glofas=True),
    "50465000": dict(nivel="B", grupo="Itapicuru", mon=None, glofas=True),
    "50520000": dict(nivel="B", grupo="Itapicuru", mon="50465000", glofas=True),
    "50595000": dict(nivel="B", grupo="Itapicuru", mon="50520000", glofas=True),
    # ampliação de 22/12/2026 (pedido do usuário): só a tendência da GloFAS, nas estações de rio com leitura no painel que
    # passaram no mesmo teste contra a vazão medida de 2000 a 2026 (glofas.py/glofas_ext.py): correlação diária >= 0,6,
    # anomalia mensal >= 0,55, cheias acompanhadas >= 6 em 10 e alarmes falsos <= 0,32. Ficaram de fora 22 das 32 testadas
    # fora da lista acima (bacias pequenas do oeste, Juazeiro abaixo de Sobradinho, Pardo alto, Real, Pojuca, Inhambupe etc.).
    "45960001": dict(nivel="B", grupo="Rio Corrente", mon=None, glofas=True,
                     nota="Só a tendência da GloFAS, sem a faixa de 1 a 3 dias. No teste com a vazão medida de 2000 a 2026, o modelo acompanhou as cheias em 6 de cada 10 casos."),
    "46870000": dict(nivel="B", grupo="Rio Grande", mon=None, glofas=True,
                     nota="Só a tendência da GloFAS, sem a faixa de 1 a 3 dias. No teste com a vazão medida de 2000 a 2026, o modelo acompanhou as cheias em 6 de cada 10 casos."),
    "53880000": dict(nivel="B", grupo="Pardo", mon=None, glofas=True,
                     nota="Só a tendência da GloFAS, sem a faixa de 1 a 3 dias. No teste com a vazão medida de 2000 a 2026, o modelo acompanhou as cheias em 7 de cada 10 casos."),
    "53950000": dict(nivel="B", grupo="Pardo", mon=None, glofas=True,
                     nota="Só a tendência da GloFAS, sem a faixa de 1 a 3 dias. No teste com a vazão medida de 2000 a 2026, o modelo acompanhou as cheias em 7 de cada 10 casos."),
    "54945000": dict(nivel="B", grupo="Jequitinhonha", mon=None, glofas=True,
                     nota="Só a tendência da GloFAS, sem a faixa de 1 a 3 dias. No teste com a vazão medida de 2000 a 2026, o modelo acompanhou as cheias em 8 de cada 10 casos. A estação fica logo abaixo da UHE Itapebi: a operação da usina muda o nível rapidamente e não entra no modelo."),
}
# célula GloFAS v4 (0,05°) escolhida pela área de drenagem (estudo glofas.py de 21/12): centro devolvido pela API
CELULAS = {
    "45298000": (-14.325, -43.825), "45480000": (-13.275, -43.475), "46360000": (-11.575, -43.325), "46998000": (-11.075, -43.175),
    "51240000": (-12.975, -41.025), "51280000": (-12.775, -40.275), "46650000": (-11.725, -44.575), "46902000": (-11.325, -43.875),
    "50465000": (-10.975, -39.675), "50520000": (-11.075, -38.925), "50595000": (-11.725, -37.875),
    "45960001": (-13.275, -43.975), "46870000": (-11.225, -43.975), "53880000": (-15.625, -39.575), "53950000": (-15.575, -39.375),
    "54945000": (-15.925, -39.575),
}
HS = (1, 2, 3)
FIM_TREINO = "2016-12-31"
QS = (10, 25, 75, 90)
QCLIMA = (5, 10, 25, 50, 75, 90, 95)


def carrega_hist(p):
    with gzip.open(p, "rt", encoding="utf-8") as f:
        return json.load(f)["est"]


def serie_diaria(H, c):
    d = {k: v for k, v in (H.get(c, {}).get("cota") or {}).items() if k >= "2000" and v is not None and 0 <= v < 5000}
    if not d: return None, None
    t0 = dt.date(2000, 1, 1); t1 = max(dt.date.fromisoformat(k) for k in d)
    n = (t1 - t0).days + 1
    a = np.full(n, np.nan)
    for k, v in d.items(): a[(dt.date.fromisoformat(k) - t0).days] = v
    return t0, a


def alinha(series, t0, n):
    out = []
    for s0, a in series:
        b = np.full(n, np.nan)
        if a is not None:
            k = (s0 - t0).days
            i0, i1 = max(0, k), min(n, k + len(a))
            if i1 > i0: b[i0:i1] = a[i0 - k:i1 - k]
        out.append(b)
    return out


def montagem(D, Us, H, Ls):
    """matriz [1, x1..., x2] e alvo y para todos os dias t possíveis (NaN onde faltar dado)."""
    n = len(D); t = np.arange(n)
    ok_t = (t - max([H] + list(Ls)) >= 0) & (t + H < n)
    tt = t[ok_t]
    y = D[tt + H] - D[tt]
    cols = [np.ones(len(tt))]
    for U, L in zip(Us, Ls): cols.append(U[tt - L + H] - U[tt - L])
    cols.append(D[tt] - D[tt - H])
    X = np.c_[tuple(cols)]
    ok = np.isfinite(y) & np.all(np.isfinite(X), axis=1)
    return tt[ok], X[ok], y[ok]


def ajusta(X, y):
    return np.linalg.lstsq(X, y, rcond=None)[0]


def residuos_loyo(tt, X, y, anos):
    """resíduos fora da amostra: cada ano previsto com coeficientes ajustados sem ele."""
    r = np.full(len(y), np.nan); p = np.full(len(y), np.nan)
    for a in np.unique(anos):
        s = anos == a
        if s.sum() < 30 or (~s).sum() < 300: continue
        b = ajusta(X[~s], y[~s]); p[s] = X[s] @ b; r[s] = y[s] - p[s]
    ok = np.isfinite(r)
    return p[ok], r[ok], ok


def faixas(p, r):
    """quantis dos resíduos por faixa de |variação prevista| (limites nos quantis 50/80/95 de |p|)."""
    a = np.abs(p)
    lim = [float(np.percentile(a, q)) for q in (50, 80, 95)]
    bordas = [0.0] + lim + [1e9]
    qs = []
    for i in range(4):
        s = (a >= bordas[i]) & (a < bordas[i + 1])
        if s.sum() < 60: s = np.ones(len(a), bool) if i == 0 else prev
        qs.append([round(float(np.percentile(r[s], q)), 1) for q in QS]); prev = s
    return dict(lim=[round(x, 1) for x in lim], q=qs)


def aplica_faixa(fx, p):
    i = 0
    while i < 3 and abs(p) >= fx["lim"][i]: i += 1
    return fx["q"][i]


def calibra_par(H_, jus, mon, afl, anos_dia, t0, n):
    D, U1, U2 = alinha([serie_diaria(H_, jus), serie_diaria(H_, mon), serie_diaria(H_, afl) if afl else (t0, None)], t0, n)
    dias = np.array([t0 + dt.timedelta(days=int(i)) for i in range(n)])
    fim = (dt.date.fromisoformat(FIM_TREINO) - t0).days
    res = {}
    for H in HS:
        # escolhe a defasagem L de cada montante pelo erro no treino (2000-2016)
        def melhor_L(U):
            best = None
            for L in range(H, H + 7):
                tt, X, y = montagem(D, [U], H, [L])
                tr = tt <= fim
                if tr.sum() < 500: continue
                b = ajusta(X[tr], y[tr]); e = float(np.mean(np.abs(y[tr] - X[tr] @ b)))
                if best is None or e < best[0]: best = (e, L)
            return best
        b1 = melhor_L(U1)
        if not b1: res[H] = None; continue
        Us, Ls = [U1], [b1[1]]
        usa_afl = False
        if afl:
            b2 = melhor_L(U2)
            if b2:
                # entra o afluente se reduzir o erro fora da amostra (validação por ano, só no treino) em >= 3%
                def mae_cv(Us_, Ls_):
                    tt, X, y = montagem(D, Us_, H, Ls_); tr = tt <= fim
                    an = np.array([dias[i].year for i in tt[tr]])
                    _, r, _ = residuos_loyo(tt[tr], X[tr], y[tr], an)
                    return float(np.mean(np.abs(r))), int(tr.sum())
                m1, n1 = mae_cv([U1], Ls); m2, n2 = mae_cv([U1, U2], Ls + [b2[1]])
                if m2 <= 0.97 * m1 and n2 >= 0.8 * n1: Us, Ls, usa_afl = [U1, U2], Ls + [b2[1]], True
        tt, X, y = montagem(D, Us, H, Ls)
        an = np.array([dias[i].year for i in tt])
        tr, te = tt <= fim, tt > fim
        # ---- teste "só o passado": coeficientes e faixa só com 2000-2016; avalia 2017-2026
        b_tr = ajusta(X[tr], y[tr])
        p_cv, r_cv, _ = residuos_loyo(tt[tr], X[tr], y[tr], an[tr])
        fx_tr = faixas(p_cv, r_cv)
        pt = X[te] @ b_tr; ot = y[te]
        q = np.array([aplica_faixa(fx_tr, v) for v in pt])
        dentro80 = (ot >= pt + q[:, 0]) & (ot <= pt + q[:, 3]); dentro50 = (ot >= pt + q[:, 1]) & (ot <= pt + q[:, 2])
        grandes = np.abs(ot) >= np.percentile(np.abs(ot), 90)
        teste = dict(periodo="%s a %s" % (dias[tt[te][0]].isoformat(), dias[tt[te][-1]].isoformat()), n=int(te.sum()),
                     mae=round(float(np.mean(np.abs(ot - pt))), 1), mae_persist=round(float(np.mean(np.abs(ot))), 1),
                     mae_tend=round(float(np.mean(np.abs(ot - X[te][:, -1]))), 1),
                     mae_grandes=round(float(np.mean(np.abs(ot[grandes] - pt[grandes]))), 1), mae_persist_grandes=round(float(np.mean(np.abs(ot[grandes]))), 1),
                     cob80=round(100 * float(np.mean(dentro80))), cob50=round(100 * float(np.mean(dentro50))),
                     largura80=round(float(np.mean(q[:, 3] - q[:, 0])), 1),
                     acerto_dir=round(100 * float(np.mean(np.sign(np.round(pt / 5)) == np.sign(np.round(ot / 5))))))
        # ---- coeficientes publicados: 2000-2026; faixa dos resíduos fora da amostra (deixando um ano de fora)
        b = ajusta(X, y)
        p_all, r_all, _ = residuos_loyo(tt, X, y, an)
        res[H] = dict(L=Ls, afl=usa_afl, b=[round(float(v), 4) for v in b], faixa=faixas(p_all, r_all), teste=teste, n=int(len(y)))
        print("  H=%d L=%s afl=%s b=%s | teste %s: MAE %.1f x persist %.1f (tend %.1f) | cheias %.1f x %.1f | cob80 %d%% cob50 %d%% larg %.1f cm | dir %d%%" % (
            H, Ls, usa_afl, res[H]["b"], teste["periodo"], teste["mae"], teste["mae_persist"], teste["mae_tend"], teste["mae_grandes"], teste["mae_persist_grandes"],
            teste["cob80"], teste["cob50"], teste["largura80"], teste["acerto_dir"]), flush=True)
    return res


def om_serie(c, la, lo, cache):
    nome = os.path.join(cache, "om_%s_cel.json" % c) if cache else None
    if nome and os.path.exists(nome):
        j = json.load(open(nome, encoding="utf-8"))
    else:
        q = urllib.parse.urlencode(dict(latitude=la, longitude=lo, daily="river_discharge", start_date="2000-01-01", end_date="2026-02-28"))
        req = urllib.request.Request("https://flood-api.open-meteo.com/v1/flood?" + q, headers={"User-Agent": "inema-rios/1.0"})
        j = json.loads(urllib.request.urlopen(req, timeout=180).read()); time.sleep(8)
        if nome: json.dump(j, open(nome, "w", encoding="utf-8"))
    return j["daily"]["time"], j["daily"]["river_discharge"], (j["latitude"], j["longitude"])


def clima_glofas(tempos, vals):
    """quantis da vazão do modelo para cada passo de 5 dias do ano (janela de +-15 dias, todos os anos)."""
    doy = np.array([dt.date.fromisoformat(t).timetuple().tm_yday for t in tempos]); v = np.array([np.nan if x is None else x for x in vals], float)
    ok = np.isfinite(v); doy, v = doy[ok], v[ok]
    out = []
    for d0 in range(1, 366, 5):
        dif = np.abs(((doy - d0 + 182) % 365) - 182)
        s = v[dif <= 15]
        out.append([float("%.3g" % np.percentile(s, q)) for q in QCLIMA])
    return out


def principal():
    ap = argparse.ArgumentParser()
    ap.add_argument("--hist", default=os.path.join(AQUI, "hist_ana.json.gz"))
    ap.add_argument("--om-cache", default=None)
    ap.add_argument("--saida", default=AQUI)
    a = ap.parse_args()
    H_ = carrega_hist(a.hist)
    t0 = dt.date(2000, 1, 1); n = max(len(serie_diaria(H_, c)[1]) for c in ESTACOES if serie_diaria(H_, c)[1] is not None)
    cfg = {"versao": dt.date.today().isoformat(), "descricao": "Previsão hidrológica experimental (painel Rios). Gerado por fluvio/calibrar_previsao.py.",
           # rodada da GloFAS: normal até 30 h (rodada diária + folga); com aviso até 72 h (2 dias de atraso); depois oculta
           "regras": {"idade_max_leitura_h": 6, "rodada_normal_h": 30, "rodada_oculta_h": 72, "limiar_tend_cm": 5,
                      "glofas_sobe": 1.15, "glofas_desce": 0.87, "cortes_percentil": [10, 25, 75, 90]},
           "atribuicao": "GloFAS/Copernicus EMS via Open-Meteo, CC BY 4.0", "estacoes": {}}
    clima = {"descricao": "Quantis (P5, P10, P25, P50, P75, P90, P95) da vazão diária da GloFAS v4 (Open-Meteo, modelo seamless, 2000-01 a 2026-02) "
                          "a cada 5 dias do ano (dia 1, 6, 11, ...), janela de +-15 dias. Uso interno do robô: o painel não mostra vazão do GloFAS.",
             "quantis": list(QCLIMA), "passo_dias": 5, "estacoes": {}}
    for c, e in ESTACOES.items():
        print(c, e["grupo"], "nível", e["nivel"], flush=True)
        ec = {"nivel": e["nivel"], "grupo": e["grupo"]}
        if e.get("nota"): ec["nota"] = e["nota"]
        if e.get("mon"):
            r = calibra_par(H_, c, e["mon"], e.get("afl"), None, t0, n)
            ec["reg"] = {"mon": e["mon"], "afl": e.get("afl") if any(r[h] and r[h]["afl"] for h in HS) else None,
                         "h": {str(h): r[h] for h in HS if r[h]}}
        if e.get("glofas"):
            la, lo = CELULAS[c]
            tempos, vals, (la_api, lo_api) = om_serie(c, la, lo, a.om_cache)
            ec["glofas"] = {"la": round(la_api, 4), "lo": round(lo_api, 4)}
            clima["estacoes"][c] = clima_glofas(tempos, vals)
        cfg["estacoes"][c] = ec
    json.dump(cfg, open(os.path.join(a.saida, "previsao_config.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(clima, open(os.path.join(a.saida, "previsao_clima.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("ok:", os.path.join(a.saida, "previsao_config.json"))


if __name__ == "__main__":
    principal()
