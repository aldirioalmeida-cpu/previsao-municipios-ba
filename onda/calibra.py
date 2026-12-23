"""Calibração da previsão da onda do São Francisco (onda/config.json). Roda fora do GitHub, quando for preciso refazer.

Para cada estação da Bahia e antecedência h (1 a 8 dias): mudança do nível em h dias = soma de coeficientes x mudanças diárias
recentes (até 7 dias atrás) da própria estação e das de montante. Regressão ridge sobre médias diárias.
Teste: treino até 30/06/2024, teste de 01/07/2024 em diante. A antecedência só entra se o erro médio no teste for pelo menos
40% menor que o de repetir o nível de hoje. A faixa vem dos erros do teste, por tamanho da mudança prevista.
Uso: python onda/calibra.py <pasta>   com diario10.json (Minas) e hist/<código>.json (Bahia, formato de fluvio/historico.py)
"""
import datetime as dt
import json
import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(AQUI), "fluvio"))
import historico   # noqa: E402

MG, BA = ["43200000", "44200000"], ["45298000", "45480000", "46360000", "46998000"]
ORDEM, K, H, LAMBDA = MG + BA, 7, 8, 30.0
INI, CORTE = dt.date(2019, 12, 1), dt.date(2024, 7, 1)


def serie(cod, P):
    if cod in MG:
        d = {k: v[0] for k, v in json.load(open(os.path.join(P, "onda", "diario10.json"), encoding="utf-8"))[cod].items() if v[1] >= 4}      # nos anos antigos há dias com 4 leituras
    else:
        d = historico.le_limpo(os.path.join(P, "hist", cod + ".json"))["diario"]
    n = (dt.date.today() - INI).days
    v = np.array([d.get((INI + dt.timedelta(i)).isoformat(), np.nan) for i in range(n)], float)
    dv = np.diff(v, prepend=np.nan)
    dv[np.abs(dv) > 150] = np.nan          # troca de régua ou leitura errada
    return v, dv


def main():
    P = sys.argv[1]
    S = {c: serie(c, P) for c in ORDEM}
    n = len(S[ORDEM[0]][0]); datas = [INI + dt.timedelta(i) for i in range(n)]
    ic = datas.index(CORTE)
    cfg = {"gerado_em": dt.date.today().isoformat(), "k": K, "treino": [INI.isoformat(), CORTE.isoformat()], "est": {}}
    for a in BA:
        mont = ORDEM[:ORDEM.index(a) + 1]
        X = np.column_stack([np.concatenate([np.full(k, np.nan), S[c][1][:n - k]]) for c in mont for k in range(K)])
        cfg["est"][a] = {"mont": mont, "h": {}}
        for h in range(1, H + 1):
            y = np.full(n, np.nan)
            soma = np.array([S[a][1][i + 1:i + h + 1].sum() if i + h < n else np.nan for i in range(n)])     # soma das mudanças: ignora troca de régua
            y[:] = soma
            ok = np.isfinite(X).all(1) & np.isfinite(y)
            tr = ok.copy(); tr[ic - h:] = False
            te = ok.copy(); te[:ic] = False

            def ajusta(m):
                A, b = X[m], y[m]
                return np.linalg.solve(A.T @ A + LAMBDA * np.eye(A.shape[1]), A.T @ b)
            w = ajusta(tr); p = X[te] @ w; e = y[te] - p
            mae, per = np.abs(e).mean(), np.abs(y[te]).mean()
            g = np.abs(y[te]) >= 15 * h ** .5
            lim = [float(np.quantile(np.abs(p), q)) for q in (.5, .85)]
            faixas = []
            for lo, hi in ((0, lim[0]), (lim[0], lim[1]), (lim[1], 1e9)):
                m = (np.abs(p) >= lo) & (np.abs(p) < hi)
                faixas.append([round(float(np.quantile(e[m], q)), 1) for q in (.1, .25, .75, .9)])
            j = np.digitize(np.abs(p), lim); F = np.array(faixas)
            cob = int(round(100 * float(((e >= F[j, 0]) & (e <= F[j, 3])).mean())))
            usa = mae <= .6 * per
            print(a, "h", h, "n", int(tr.sum()), int(te.sum()), "erro %.1f repetir %.1f grandes %.1f/%.1f" % (mae, per, np.abs(e[g]).mean() if g.any() else 0, np.abs(y[te][g]).mean() if g.any() else 0), "USA" if usa else "-")
            if usa:
                cfg["est"][a]["h"][str(h)] = {"b": [round(float(x), 4) for x in ajusta(ok)], "lim": [round(x, 1) for x in lim], "q": faixas,
                                              "teste": {"n": int(te.sum()), "erro": round(float(mae), 1), "repetir": round(float(per), 1), "cob80": cob}}
    json.dump(cfg, open(os.path.join(AQUI, "config.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
