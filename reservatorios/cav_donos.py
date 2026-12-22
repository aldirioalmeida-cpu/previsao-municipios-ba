"""Gera, a partir das planilhas de curvas cota–área–volume (CAV) enviadas pelo INEMA/COCSB em 22/12/2026, dois arquivos
usados pelo robô e pelo painel de Reservatórios:

  reservatorios/curvas_donos.json  curva cota -> volume (hm³) do operador (CERB, DNOCS) de cada açude; o robô calcula o
                                   volume e o % de cada leitura do SAR pela cota, com esta curva (decisão do usuário em
                                   22/12/2026: "vamos utilizar as curvas dos donos, aplique elas em todas").
  reservatorios/referencias.json   volumes e cotas de referência do "Relatório de Monitoramento de Barragem, Precipitação e
                                   Previsão do Tempo" e do "Informativo Barragens nº 35" (COCSB/INEMA, 14/12/2026).

Capacidade (100 %): o volume máximo operacional publicado no informativo; sem informativo, o volume na soleira do
sangradouro da planilha do DNOCS; sem soleira, a capacidade do SAR.

Uso (as planilhas não ficam no repositório):
  python reservatorios/cav_donos.py <pasta das planilhas> <atual.json do painel> <geral.py (leitor das planilhas)> <pasta de saída>
"""
import sys, json, os

U, ATUAL, GERAL, PASTA = sys.argv[1:5]
sys.argv = ["x", U, ATUAL, os.path.join(PASTA, "_cav.tmp")]
exec(open(GERAL, encoding="utf8").read().split("# ---------- comparação")[0])   # SARN, DONO, interp, cota_de_vol, ARQ

PLAN = {"maio24": "Açudes BA - CAV - maio de 2024.xlsx", "jun25": "CAV de Açudes BA - junho 2025.xlsx",
        "cerb": "CAVS Barragens Cerb.xlsx", "cocsb": "RESPOSTA-006-COCSB-COMON (CAV) BARRAGENS.xlsx",
        "embasa": "RESPOSTA - EMBASA TMSB - Curva CAV - Barragem.xlsx", "codevasf": "CAV Estreito e Cova da Mandioca atual.xlsx"}


def _planilhas_novas():
    """curvas que não passam pelo leitor geral: Embasa (cota, m³) e Codevasf atual (cota de 1 em 1 cm, hm³ na 5ª coluna)"""
    import glob, pandas as pd
    def acha(p):
        f = sorted(glob.glob(os.path.join(U, p)))
        if not f:
            raise SystemExit(f"planilha não encontrada: {p}")
        return f[-1]
    x = pd.read_excel(acha("*EMBASA_TMSB*Curva_CAV*.xlsx"), sheet_name=None, header=None)
    for aba, nome in (("Ipitanga I", "Ipitanga I"),):
        pts = []
        for _, r in x[aba].iterrows():
            try: pts.append((float(r[0]), float(r[1]) / 1e6))
            except (TypeError, ValueError): pass
        DONO.setdefault(nome, []).append({"fonte": "embasa", "aba": aba, "pts": pts, "notaveis": {}})
    x = pd.read_excel(acha("*CAV_Estreito_e_Cova_da_Mandioca_atual*.xlsx"), sheet_name=None, header=None)
    for aba, nome in (("CAV COVA MANDIOCA", "Cova da Mandioca"), ("CAV ESTREITO", "Estreito")):
        pts = []
        for _, r in x[aba].iloc[1:].iterrows():
            try: pts.append((float(r[0]), float(r[4])))
            except (TypeError, ValueError): pass
        DONO.setdefault(nome, []).append({"fonte": "codevasf", "aba": aba, "pts": pts, "notaveis": {}})


_planilhas_novas()
# cod: (nome no painel, planilha, aba, dono, cota máx. operacional, cota mín. operacional)  — cotas do Informativo nº 35
CURVA = {
    "12007": ("Adustina", "jun25", "ADUSTINA (2)", "DNOCS", None, None),
    "12008": ("Água Fria II", "jun25", "Água Fria II", "DNOCS", None, None),
    "12020": ("Anagé", "jun25", "Anagé (2)", "DNOCS", 412.00, 385.00),
    "12022": ("Andorinha II", "jun25", "Andorinha II", "DNOCS", None, None),
    "12024": ("Apertado", "cerb", "CAV Apertado", "CERB", 1017.00, 1003.15),
    "12026": ("Araci", "jun25", "Araci", "DNOCS", None, None),
    "12040": ("Bandeira de Melo", "cerb", "CAV B. de Melo", "CERB", 298.70, 289.00),
    "12119": ("Ceraíma", "jun25", "Ceraíma", "CODEVASF", 515.00, 498.60),
    "12121": ("Champrão", "jun25", "Champrão (2)", "DNOCS", 700.00, 694.00),
    "12129": ("Cocorobó", "jun25", "Cocorobó", "DNOCS", None, None),
    "12541": ("Cristalândia", "jun25", "Cristalândia", "DNOCS", None, None),
    "12136": ("Cova da Mandioca", "codevasf", "CAV COVA MANDIOCA", "CODEVASF", 496.00, 479.00),   # máximo e mínimo da planilha
    "12176": ("Estreito", "codevasf", "CAV ESTREITO", "CODEVASF", 496.00, 484.00),
    "12213": ("Ipitanga I", "embasa", "Ipitanga I", "EMBASA", 29.30, 23.00),
    "12189": ("França", "cerb", "CAV Franca", "CERB", 513.5, 501.00),
    "12540": ("Gasparino", "cerb", "CAV Gasparino", "CERB", 206.00, None),
    "12258": ("Luiz Vieira (Brumado)", "jun25", "Brumado", "DNOCS", 1026.00, 999.00),
    "PGUCV": ("Pedra do Cavalo", "cerb", "CAV PDC", "CERB", None, 106.00),   # 124 m é o maximorum, não a cota máx. operacional
    "12322": ("Pedras Altas", "cerb", "CAV Pedras Altas", "CERB", 360.00, 347.05),
    "12332": ("Pindobaçu", "cerb", "CAV Pindobaçu", "CERB", 465.00, 431.28),
    "12333": ("Pinhões", "jun25", "Pinhões", "DNOCS", 395.00, 390.00),
    "12354": ("Ponto Novo", "cerb", "CAV Ponto Novo", "CERB", 360.30, 352.40),
    "12344": ("Poço do Magro", "jun25", "Poço do Magro", "CODEVASF", 519.00, 503.00),
    "12374": ("Riacho do Paulo", "jun25", "Riacho do Paulo", "DNOCS", None, None),
    "12382": ("Rômulo Campos (Jacurici)", "jun25", "Jacurici", "DNOCS", 337.00, 323.84),
    "12411": ("São José do Jacuípe", "cerb", "CAV SJ", "CERB", 386.00, 364.00),
    "12468": ("Tremedal", "jun25", "Tremedal (2)", "DNOCS", 392.00, 376.42),
    "12472": ("Truvisco", "jun25", "Truvisco (2)", "DNOCS", 626.00, 608.45),
    "12491": ("Zabumbão", "jun25", "Zabumbão", "DNOCS", None, None),
}
# sem curva do dono aplicável: Morrinhos e Sohen (cota do SAR em outro referencial), Quicé (planilha com volumes em m³
# misturados; igual à do SAR), Serrote (SAR sem cota); Embasa, Chesf (Pedra), Codevasf (Cova da Mandioca, Mirorós): sem planilha.
NAO = {"12284": "cota do SAR em outro referencial (cerca de 284 m abaixo do da planilha do DNOCS)",
       "12442": "cota do SAR em outro referencial", "12362": "planilha com volumes em m³ misturados (a curva coincide com a do SAR)",
       "12434": "o SAR não informa a cota deste açude"}

# volume máximo operacional (100 %) publicado no Informativo nº 35 (França: com fusegate). Ceraíma fica de fora: o
# informativo publica 58 hm³, acima do topo da curva da Codevasf (51,09 hm³ na cota máxima operacional de 515 m)
VMAX_INF = {"12020": 255.63, "12024": 108.69, "12040": 111.59, "12121": 5.98, "12189": 33.17, "12540": 48.62,
            "12258": 105.00, "12322": 38.45, "12332": 16.88, "12333": 15.22, "12354": 38.94, "12344": 37.00, "12382": 146.819,
            "12411": 357.00, "12468": 23.75, "12472": 38.95, "12213": 6.14}
NOTA_R = {"12354": "Ponto Novo tem fusegates: o 100% é o volume máximo operacional com fusegate (50,55 hm³); sem fusegate, o máximo é 38,94 hm³.",
          "12189": "França tem fusegates: o 100% é o volume máximo operacional com fusegate.",
          "12136": "Curva atual da Codevasf (2025): o máximo é 496,00 m (131,48 hm³); o Informativo publica 126,01 hm³ em 496,28 m, da curva anterior.",
          "12213": "A curva da Embasa vai até 30 m (6,93 hm³); a capacidade do SAR/ANA (4,88 hm³) fica abaixo do volume máximo operacional publicado (6,14 hm³ em 29,30 m)."}
# açudes com fusegate: 100% = volume máximo operacional com fusegate (COCSB/INEMA; Ponto Novo informado pelo INEMA em 22/12/2026)
FUSE = {"12189": 33.17, "12354": 50.55}
cad = {r["cod"]: r for r in json.load(open(ATUAL, encoding="utf8"))["reservatorios"]}
cur = {}
for cod, (nome, fonte, aba, dono, cmax, cmin) in CURVA.items():
    cands = [d for d in DONO.get(nome, []) if d["fonte"] == fonte and d["aba"].strip() == aba]
    if not cands:
        raise SystemExit(f"{nome}: aba {aba} não encontrada em {fonte}")
    d = max(cands, key=lambda d: (d["pts"][-1][0], len(d["pts"])))        # bloco mais completo da aba
    pts = [(c, v) for c, v in d["pts"]]
    if len(pts) > 300:      # curva de 1 em 1 cm (Ceraíma): fica de 10 em 10 cm, com o último ponto
        pts = pts[::10] + ([pts[-1]] if (len(pts) - 1) % 10 else [])
    if any(b[1] < a[1] - 1e-6 for a, b in zip(pts, pts[1:])):
        raise SystemExit(f"{nome}: curva com volume caindo")
    sol = d["notaveis"].get("soleira")
    vpub = VMAX_INF.get(cod)
    vcm = interp(pts, cmax) if cmax is not None else None
    aviso = None
    if cod == "PGUCV":
        cap, ref, tipo = cad[cod]["capacidade_hm3"], "não usado: o % é o do volume útil do ONS", "ons"
    elif cod in FUSE:
        cap, ref, tipo = FUSE[cod], "volume máximo operacional com fusegate (COCSB/INEMA)", "vmax_fg"
    elif vpub is not None and (vcm is None or abs(vpub - vcm) / vpub <= .02):
        cap, ref, tipo = vpub, "volume máximo operacional publicado no Informativo Barragens nº 35 (COCSB/INEMA)", "vmax_inf"
    elif vcm is not None:
        # o valor publicado não bate com a curva do próprio operador na cota máxima operacional: vale a curva
        cap, ref, tipo = vcm, f"volume da curva do operador na cota máxima operacional ({cmax:.2f} m)".replace(".", ","), "cmax"
        if vpub is not None:
            aviso = (f"o Informativo Barragens publica {vpub:.2f} hm³ como volume máximo operacional; a curva do operador dá "
                     f"{vcm:.2f} hm³ na cota máxima operacional de {cmax:.2f} m").replace(".", ",")
    elif sol is not None and interp(pts, sol) is not None:
        cap, ref, tipo = interp(pts, sol), f"volume da curva na soleira do sangradouro ({sol:.2f} m)".replace(".", ","), "soleira"
    else:
        cap, ref, tipo = cad[cod]["capacidade_hm3"], "capacidade do SAR/ANA", "sar"
    c100 = cota_de_vol(pts, cap) if tipo == "vmax_fg" else None if tipo == "ons" else cmax if tipo in ("vmax_inf", "cmax") and cmax is not None else sol if tipo == "soleira" else cota_de_vol(pts, cap)
    cur[cod] = {"nome": nome, "dono": dono, "planilha": PLAN[fonte] + ", aba " + aba, "cap_hm3": round(cap, 3), "cap_ref": ref,
                "cap_tipo": tipo, "cota100": None if c100 is None else round(c100, 2), "aviso": aviso, "nota": NOTA_R.get(cod),
                "cap_sar": cad[cod].get("capacidade_hm3"), "cota_max_op": cmax, "cota_min_op": cmin,
                "vmin_op": None if cmin is None or interp(pts, cmin) is None else round(interp(pts, cmin), 3),
                "pts": [[round(c, 3), round(v, 4)] for c, v in pts]}
    print(f"{cod} {nome:26s} {dono:8s} {len(pts):4d} pts {pts[0][0]}–{pts[-1][0]} m | cap {cap:9.3f} (SAR {cad[cod].get('capacidade_hm3')}) | {ref}")
json.dump({"descricao": "Curvas cota-volume dos operadores (CERB, DNOCS, Codevasf) usadas no painel de Reservatórios no lugar da curva do SAR/ANA.",
           "fonte": "Planilhas CAV enviadas pelo INEMA/COCSB em 22/12/2026 (" + "; ".join(PLAN.values()) + ")",
           "sem_curva": NAO, "curvas": cur},
          open(os.path.join(PASTA, "curvas_donos.json"), "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))

# ---------------------------------------------------------------- referências (relatório e informativo de 14/12/2026)
DOC = "Relatório de Monitoramento de Barragem, Precipitação e Previsão do Tempo e Informativo Barragens nº 35 (COCSB/INEMA, 14/12/2026)"
A1, A2, A3 = "Cota de alerta 01", "Cota de alerta 02", "Cota de alerta 03"
REF = {   # cod: [(chave, rótulo, volume publicado (hm³), cota publicada)]
    "12024": [("vmax", "Volume máximo operacional", 108.69, None)],
    "12040": [("vmax", "Volume máximo operacional", 111.59, None), ("vmin_df", "Volume mínimo – descarga de fundo", 5.03, None)],
    "12189": [("vmax_fg", "Volume máximo operacional com fusegate", 33.17, 513.5), ("vmax", "Volume máximo operacional sem fusegate", 24.19, None),
              ("vmin_df", "Volume mínimo – descarga de fundo", 0.3, None),
              ("a1", A1 + " (2 anos)", 6.10, None), ("a2", A2 + " (1 ano)", 3.51, None), ("a3", A3 + " (6 meses)", 2.22, None)],
    "PGUCV": [("maxmax", "Volume máximo maximorum", 5329.88, 124.00), ("vmin_comp", "Volume mínimo (comportas)", 2765.65, None),
              ("a1", A1 + " (15 meses)", 3608.51, None), ("a2", A2 + " (1 ano)", 3534.19, None), ("a3", A3 + " (6 meses)", 3375.11, None),
              # Regra Operativa Provisória da UHE Pedra do Cavalo (INEMA, dez/2019) e níveis característicos
              ("nmaxn", "Nível de água máximo normal", None, 120.00),
              ("cheia_dm", "Limite para o volume de espera de cheias, dezembro a março (novembro 119,0 m; abril 119,5 m)", None, 114.50),
              ("faixa_a", "Regra operativa: abaixo de 113,5 m, vazão média de 12 m³/s (40 m³/s por 7,2 h)", None, 113.50),
              ("faixa_b", "Regra operativa: abaixo de 112,5 m, vazão média de 3 m³/s (40 m³/s por 1,8 h)", None, 112.50)],
    "12411": [("vmax", "Volume máximo operacional", 357.00, None), ("vmin_df", "Volume mínimo – descarga de fundo", 7.50, None),
              ("a1", A1 + " (2 anos)", 41.57, None), ("a2", A2 + " (1 ano)", 24.50, None), ("a3", A3 + " (6 meses)", 16.00, None)],
    "12322": [("vmax", "Volume máximo operacional", 38.45, None), ("vmin_df", "Volume mínimo – descarga de fundo", 0.04, None)],
    "12332": [("vmax", "Volume máximo operacional", 16.88, None), ("vmin_df", "Volume mínimo – descarga de fundo", 0.02, None),
              ("a1", A1 + " (2 anos)", 12.79, None), ("a2", A2 + " (1 ano)", 6.57, None), ("a3", A3 + " (6 meses)", 3.46, None)],
    "12354": [("vmax_fg", "Volume máximo operacional com fusegate", 50.55, None), ("vmax", "Volume máximo operacional sem fusegate", 38.94, None), ("vmin_df", "Volume mínimo – descarga de fundo", 4.67, None),
              ("a1", A1 + " (2 anos)", 20.88, None), ("a2", A2 + " (1 ano)", 12.26, None), ("a3", A3 + " (6 meses)", 7.96, None)],
    "12382": [("vmax", "Volume máximo operacional", 146.819, None), ("vmin_df", "Volume mínimo – descarga de fundo", 2.343, None)],
    "12020": [("vmax", "Volume máximo operacional", 255.63, None), ("vmin_df", "Volume mínimo – descarga de fundo", 8.73, None), ("ana", "Cota de alerta (ANA)", 71.31, None)],
    "12121": [("vmax", "Volume máximo operacional", 5.98, None), ("vmin_df", "Volume mínimo – descarga de fundo", 0.70, None)],
    "12258": [("vmax", "Volume máximo operacional", 105.00, None), ("vmin_df", "Volume mínimo – descarga de fundo", 5.53, None), ("ana", "Cota de alerta (ANA)", 15.31, None)],
    "12284": [("vmax", "Volume máximo operacional", 3.11, None)],
    "12320": [("vmax", "Volume máximo operacional", 1640.00, 228.00)],
    "12468": [("vmax", "Volume máximo operacional", 23.75, None), ("vmin", "Volume mínimo", 0.71, None), ("ana", "Cota de alerta (ANA)", 5.45, None)],
    "12472": [("vmax", "Volume máximo operacional", 38.95, None), ("vmin_df", "Volume mínimo – descarga de fundo", 0.95883, None), ("ana", "Cota de alerta (ANA)", 8.4295, None)],
    "12119": [("vmax", "Volume máximo operacional", 58.00, None)],
    "12136": [("vmax", "Volume máximo operacional", 126.01, 496.28), ("comporta_canal", "Soleira da comporta do canal (Codevasf)", None, 491.27),
              ("soleira_canal", "Soleira do canal (Codevasf)", None, 488.50)],
    "12176": [("vmax", "Volume máximo (Codevasf)", None, 496.00), ("comporta_canal", "Soleira da comporta do canal (Codevasf)", None, 491.27),
              ("soleira_canal", "Soleira do canal (Codevasf)", None, 488.50)],
    "12279": [("vmax", "Volume máximo operacional", 158.40, 532.00)],
    "12333": [("vmax", "Volume máximo operacional", 15.22, None)],
    "12344": [("vmax", "Volume máximo operacional", 37.00, None)],
    "12540": [("vmax", "Volume máximo operacional", 48.62, None)],
    "12127": [("vmax", "Volume máximo operacional", 2.34, 58.00)],
    "12213": [("vmax", "Volume máximo operacional", 6.14, 29.30)],
    "12214": [("vmax", "Volume máximo operacional", 4.60, 60.50)],
    "12238": [("vmax", "Volume máximo operacional", 19.0, 16.00), ("adufa_inf", "Volume da adufa inferior", 10.2, None)],
    "12239": [("vmax", "Volume máximo operacional", 137.50, 30.50), ("vmin_comp", "Volume mínimo (comportas)", 59.0, None), ("adufa_inf", "Volume da adufa inferior", 42.7, None)],
    "12338": [("vmax", "Volume máximo operacional", 2.34, 11.08)],
    "12394": [("vmax", "Volume máximo operacional", 241.0, 20.00), ("vmin_comp", "Volume mínimo (comportas)", 133.0, None), ("adufa_inf", "Volume da adufa inferior", 115.3, None)],
}
COTAS = {"12279": (532.00, 502.00), "12127": (58.00, 54.00), "12214": (60.50, 48.43),
         "12238": (16.00, 14.50), "12239": (30.50, 24.90), "12338": (11.08, 9.00), "12394": (20.00, 16.00), "12320": (228.00, 205.00)}   # Morrinhos fora: cotas da COCSB noutro referencial que o do SAR
PEND = {"PGUCV": "volume da adufa superior (só no gráfico do relatório, sem valor no texto)",
        "12320": "estados hidrológicos verde, amarelo e vermelho (alocação de água ANA/INEMA, Resolução Conjunta 591/2017; só no gráfico do relatório)"}
ref = {}
for cod, lst in REF.items():
    c = cur.get(cod)
    pts = c["pts"] if c else None
    nome = c["nome"] if c else cad[cod]["nome"]
    sar = SARN.get(nome)
    cmax, cmin = (c["cota_max_op"], c["cota_min_op"]) if c else COTAS.get(cod, (None, None))
    out = []
    for k, rot, v, cota in lst + ([("cmin", "Cota mínima operacional", None, cmin)] if cmin is not None else []):
        if cota is None and v is not None:
            cota = cota_de_vol(pts, v) if pts else (cota_de_vol(sar, v) if sar else None)
        r = {"k": k, "n": rot}
        if k == "vmax" and cod not in FUSE and cmax is not None and pts and interp(pts, cmax) is not None:
            vc = interp(pts, cmax)
            if v is not None and abs(v - vc) / v > .02:      # publicado diverge da curva na cota máx.: linha pela curva
                r["n"] = rot + f" (publicado: {v:.2f} hm³)".replace(".", ",")
                v = vc
            cota = cmax
        if v is None and cota is not None:
            v = interp(pts, cota) if pts else (interp(sar, cota) if sar else None)
        if v is not None:
            r["v"] = round(v, 4 if v < 10 else 2)
        if cota is not None:
            r["cota"] = round(cota, 2)
        out.append(r)
    ref[cod] = {"nome": nome, "cota_max_op": cmax, "cota_min_op": cmin, "refs": out}
    vm = next((r.get("v") for r in out if r["k"] == "vmax"), None)
    if not c and vm and cad[cod].get("capacidade_hm3") and abs(vm - cad[cod]["capacidade_hm3"]) / vm > .03:
        ref[cod]["aviso"] = (f"o volume máximo operacional publicado pela COCSB/INEMA ({vm:.2f} hm³) difere da capacidade do SAR/ANA "
                             f"usada no painel ({cad[cod]['capacidade_hm3']:.2f} hm³)").replace(".", ",")
    if cod in PEND:
        ref[cod]["pendente"] = PEND[cod]
    print(cod, nome, "|", "; ".join(f"{r['k']} {r.get('v')} hm³ @ {r.get('cota')}" for r in out))
json.dump({"fonte": DOC, "nota": "Volumes como publicados pela COCSB/INEMA (curvas dos operadores). Cota: a publicada ou a da curva do operador para o volume publicado.",
           "reservatorios": ref}, open(os.path.join(PASTA, "referencias.json"), "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
