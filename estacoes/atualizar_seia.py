"""
Robô do painel "Chuva nas estações": busca no SEIA (monitoramento hidrometeorológico, acesso público) a chuva diária
de todas as estações dos últimos 7 dias (até hoje, se já passou das 9h, quando o dia pluviométrico fecha) e atualiza os arquivos lidos pela página.

Uso: python estacoes/atualizar_seia.py --dados <pasta com estacoes/> --chuva chuva/mensal.json --exclusoes estacoes/periodos_excluidos.csv

- O total do dia fecha às 9h: antes disso o dia de hoje é ignorado (ainda incompleto).
- Remove os períodos da lista de exclusão da COTIC e valores negativos ou acima de 400 mm/dia.
- Atualiza diario/AAAA.json, mensal.json, estacoes.json (inclui estações novas, associadas às camadas pela
  coordenada) e info.json (com o horário da busca no SEIA).
- Normal climatológica de cada estação: grades mensais do INMET interpoladas (estacoes/normal_inmet), no ponto da estação.
Requer: requests, openpyxl, shapely (numpy vem com o shapely).
"""
import argparse, calendar, csv, datetime as dt, io, json, os, re, sys, time, unicodedata
import requests, openpyxl
from shapely.geometry import Point, Polygon
from shapely.strtree import STRtree

BASE = "http://monitoramento.seia.ba.gov.br"
EXPORT = BASE + "/paginas/hidrometeorologico/pluviometrico/export.xhtml"
HDR_AJAX = {"Faces-Request": "partial/ajax", "X-Requested-With": "XMLHttpRequest",
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"}
CHARTS = ["strChartDiario", "strChartMensalAnual", "strChartMaximaMensal", "strChartDiasChuva",
          "strChartAnual", "strChartMaximaAnual", "strChartDiasChuvaAnual"]
FUSO = dt.timezone(dt.timedelta(hours=-3))
LIMITE = 400.0
PRAZO_S = 32 * 60          # tempo máximo tentando baixar do SEIA
DIAS = 7                   # dias buscados a cada execução; dados mais antigos não mudam
HORA_FECHA = 9             # hora (Bahia) em que fecha o total do dia no SEIA


def log(*a):
    print(dt.datetime.now(FUSO).strftime("%H:%M:%S"), *a, flush=True)


def viewstate(html):
    m = re.search(r'name="javax\.faces\.ViewState"[^>]*value="([^"]+)"', html)
    return m.group(1) if m else None


class Sessao:
    """Mesmo caminho de uma pessoa no site: acesso público -> Pluviométrico -> Todos -> Diária -> período -> XLS."""
    def __init__(self):
        self.s = requests.Session()
        self.s.headers["User-Agent"] = "Mozilla/5.0 (INEMA meteorologia; painel de chuva)"
        r = self.s.get(BASE + "/login.xhtml", timeout=90)
        self.s.post(BASE + "/login.xhtml", data={"j_idt5": "j_idt5", "j_idt5:j_idt6": "Acessar",
                                                  "javax.faces.ViewState": viewstate(r.text)}, timeout=90)
        r = self.s.get(EXPORT, timeout=90)
        self.vs = viewstate(r.text)
        if not self.vs:
            raise IOError("sem ViewState")
        self.ajax("formExporter:comboPesquisa", "formExporter:gridCombos formExporter:gridResolucao "
                  "formExporter:gridGrafico formExporter:grigRelatorio formExporter:gridPeriodo",
                  {"formExporter:comboPesquisa_input": "Todos"})
        self.ajax("formExporter:resolucao", "formExporter:gridBtVisualizar formExporter:gridTipoMensal "
                  "formExporter:gridTipoAnual formExporter:gridPeriodo formExporter:gridGrafico",
                  {"formExporter:comboPesquisa_input": "Todos", "formExporter:j_idt130_input": "",
                   "formExporter:resolucao": "1"})

    def ajax(self, src, render, extra):
        d = {"javax.faces.partial.ajax": "true", "javax.faces.source": src, "javax.faces.partial.execute": src,
             "javax.faces.partial.render": render, "javax.faces.behavior.event": "change",
             "javax.faces.partial.event": "change", "formExporter": "formExporter", "javax.faces.ViewState": self.vs}
        d.update(extra)
        r = self.s.post(EXPORT, data=d, headers=HDR_AJAX, timeout=120)
        if "<error>" in r.text:
            raise IOError("erro no ajax " + src)

    def form(self, d0, d1):
        d = {"formExporter": "formExporter", "javax.faces.ViewState": self.vs,
             "formExporter:comboPesquisa_input": "Todos", "formExporter:j_idt130_input": "",
             "formExporter:resolucao": "1", "formExporter:dataInicial_input": d0.strftime("%d/%m/%Y"),
             "formExporter:dataFinal_input": d1.strftime("%d/%m/%Y")}
        for k in CHARTS:
            d["formExporter:" + k] = ""
        return d

    def periodo(self, d0, d1):
        d = self.form(d0, d1)
        d.update({"javax.faces.partial.ajax": "true", "javax.faces.source": "formExporter:btVisualizar",
                  "javax.faces.partial.execute": "@all", "javax.faces.partial.render": "formExporter:grigRelatorio",
                  "formExporter:btVisualizar": "formExporter:btVisualizar"})
        r = self.s.post(EXPORT, data=d, headers=HDR_AJAX, stream=True, timeout=900)
        first = next(r.iter_content(4096), b""); r.close()
        if b"<error>" in first or (b"dtModelCab" not in first and b"grigRelatorio" not in first):
            raise IOError("erro do servidor no Visualizar")
        x = self.form(d0, d1); x["formExporter:j_idt172"] = ""
        r = self.s.post(EXPORT, data=x, timeout=900)
        if not r.content.startswith(b"PK"):
            raise IOError("o XLS não veio")
        return r.content


def baixa_periodo(d0, d1):
    """Baixa a planilha diária do período; repete até o prazo (o servidor do SEIA falha com frequência)."""
    sess, t0, tent = None, time.time(), 0
    while time.time() - t0 < PRAZO_S:
        tent += 1
        try:
            if sess is None:
                sess = Sessao()
            c = sess.periodo(d0, d1)
            log(f"{d0} a {d1}: OK ({len(c) // 1024} KB, tentativa {tent})")
            return c
        except Exception as e:  # noqa
            log(f"{d0} a {d1}: tentativa {tent} falhou ({type(e).__name__}: {str(e)[:100]})")
            sess = None
            time.sleep(min(20 * tent, 120))
    return None


def le_planilha(conteudo):
    """-> {codigo: {"meta": {...}, "v": {AAAA-MM-DD: valor ou None}}}"""
    wb = openpyxl.load_workbook(io.BytesIO(conteudo), read_only=True, data_only=True)
    ws = wb.worksheets[0]
    linhas = ws.iter_rows(values_only=True)
    cab = None
    for row in linhas:
        if row and row[0] is not None and str(row[0]).strip().startswith("Esta"):
            cab = [str(c).strip() if c is not None else "" for c in row]
            break
    if not cab:
        raise ValueError("cabeçalho não encontrado")
    idx = {c: i for i, c in enumerate(cab)}
    datas = [(i, dt.datetime.strptime(c, "%d/%m/%y").date().isoformat()) for i, c in enumerate(cab) if re.fullmatch(r"\d{2}/\d{2}/\d{2}", c)]
    out = {}
    for row in linhas:
        if not row or row[0] is None or not str(row[0]).strip():
            continue
        nome = str(row[0]).strip()
        cod = nome.split(" - ", 1)[-1].strip() if " - " in nome else nome
        def campo(k):
            i = idx.get(k); return row[i] if i is not None and i < len(row) else None
        v = {}
        for i, d in datas:
            x = row[i] if i < len(row) else None
            if x is None or (isinstance(x, str) and not x.strip()):
                v[d] = None; continue
            try:
                v[d] = float(str(x).replace(",", "."))
            except ValueError:
                v[d] = None
        out[cod] = {"meta": {"estacao": nome, "lat": campo("Latitude"), "lon": campo("Longitude"), "municipio": campo("Município")}, "v": v}
    return out


def norm(s):
    s = unicodedata.normalize("NFD", str(s)).encode("ascii", "ignore").decode().upper()
    return " ".join("".join(c if c.isalnum() else " " for c in s).split())


def tipo(c):
    if c[:1] == "A" and c[1:].isdigit(): return "INMET automática"
    if c.isdigit(): return "ANA/INMET convencional"
    if c[-1:].isalpha() and c[:-1].isdigit(): return "CEMADEN"
    return "PCD / posto INEMA"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dados", required=True); ap.add_argument("--chuva", required=True); ap.add_argument("--exclusoes", required=True)
    A = ap.parse_args()
    PASTA = os.path.join(A.dados, "estacoes")
    agora = dt.datetime.now(FUSO); hoje = agora.date()
    # o dia pluviométrico do SEIA fecha às 9h: depois das 9h o total de hoje já está completo; antes, vai até ontem
    ultimo = hoje if agora.hour >= HORA_FECHA else hoje - dt.timedelta(days=1)
    ini = ultimo - dt.timedelta(days=DIAS - 1)
    log(f"período: {ini} a {ultimo} ({DIAS} dias)")

    conteudo = baixa_periodo(ini, ultimo)
    if conteudo is None:
        sys.exit("O SEIA não respondeu dentro do prazo; nada foi alterado.")
    dados = le_planilha(conteudo)
    dias = [ini + dt.timedelta(days=k) for k in range((ultimo - ini).days + 1)]
    planilhas = sorted({(d.year, d.month) for d in dias})     # meses tocados pelo período

    # exclusões da COTIC
    excl = {}
    with open(A.exclusoes, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            excl.setdefault(r["codigo"].strip(), []).append((r["data_inicial"], r["data_final"]))
    def excluido(c, d):
        return any(a <= d <= b for a, b in excl.get(c, ()))

    def carrega(nome, padrao=None):
        p = os.path.join(PASTA, nome)
        if not os.path.exists(p): return padrao
        with open(p, encoding="utf-8") as f: return json.load(f)
    def salva(nome, obj):
        p = os.path.join(PASTA, nome); os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p + ".tmp", "w", encoding="utf-8") as f: json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        os.replace(p + ".tmp", p)

    EST = carrega("estacoes.json", []); POR = {e["c"]: e for e in EST}
    MENS = carrega("mensal.json", {"est": {}})
    INFO = carrega("info.json", {})
    ANOS = {}
    def ano(a):
        if a not in ANOS:
            ANOS[a] = carrega(f"diario/{a}.json") or {"ano": a, "dias": 0, "est": {}}
        return ANOS[a]

    # proteção: planilha vazia ou com muito menos estações e valores que o que já temos para os mesmos dias não é aplicada
    tem_est, tem_val = 0, 0
    for c in {c for a in {d.year for d in dias} for c in ano(a)["est"]}:
        vs = [ano(d.year)["est"].get(c, []) for d in dias]
        k = sum(1 for d, arr in zip(dias, vs) if (d - dt.date(d.year, 1, 1)).days < len(arr) and arr[(d - dt.date(d.year, 1, 1)).days] is not None)
        tem_val += k; tem_est += k > 0
    vem_val = sum(1 for r in dados.values() for d in dias if r["v"].get(d.isoformat()) is not None); vem_est = sum(any(r["v"].get(d.isoformat()) is not None for d in dias) for r in dados.values())
    log(f"período: já temos {tem_est} estações e {tem_val} valores; vieram {vem_est} e {vem_val}")
    if not vem_val or (tem_val > 200 and (vem_val < .5 * tem_val or vem_est < .5 * tem_est)):
        sys.exit("A planilha do SEIA veio vazia ou muito incompleta; nada foi alterado.")

    # aplica os dias baixados (só os dias do período; o resto do histórico fica como está)
    novos, n_val, n_excl = {}, 0, 0
    for a in sorted({d.year for d in dias}):
        Y = ano(a); ini_ano = dt.date(a, 1, 1)
        fim_ano = min(dt.date(a, 12, 31), ultimo)
        Y["dias"] = max(Y["dias"], (fim_ano - ini_ano).days + 1)
        for arr in Y["est"].values():
            arr.extend([None] * (Y["dias"] - len(arr)))
        for c, reg in dados.items():
            if c not in Y["est"]:
                Y["est"][c] = [None] * Y["dias"]
            arr = Y["est"][c]
            for d in dias:
                if d.year != a or d.isoformat() not in reg["v"]: continue
                v = reg["v"][d.isoformat()]
                veio = v is not None
                if v is not None and (v < 0 or v > LIMITE or excluido(c, d.isoformat())):
                    v = None; n_excl += 1
                if not veio: continue        # célula vazia não apaga o que já estava gravado
                arr[(d - ini_ano).days] = None if v is None else round(v, 1)
                if v is not None: n_val += 1
            if c not in POR and c not in novos:
                novos[c] = reg["meta"]
    log(f"{len(dados)} estações na planilha")
    log(f"valores válidos nos dias baixados: {n_val} | removidos (exclusão COTIC ou fora do limite): {n_excl}")

    # totais mensais dos meses baixados
    def idx_mes(s): return int(s[:4]) * 12 + int(s[5:7]) - 1
    for (a, m) in planilhas:
        Y = ANOS[a]; ini = dt.date(a, 1, 1); k0 = (dt.date(a, m, 1) - ini).days
        ndm = calendar.monthrange(a, m)[1]; mes = f"{a}-{m:02d}"
        for c, arr in Y["est"].items():
            vals = [x for x in arr[k0:k0 + ndm] if x is not None]
            reg = MENS["est"].get(c)
            if reg is None:
                if not vals: continue
                MENS["est"][c] = reg = [mes, [], []]
            i = idx_mes(mes) - idx_mes(reg[0])
            if i < 0:   # mês antes do início registrado: estende para trás
                reg[1][:0] = [None] * -i; reg[2][:0] = [0] * -i; reg[0] = mes; i = 0
            while len(reg[1]) <= i: reg[1].append(None); reg[2].append(0)
            reg[1][i] = round(sum(vals), 1) if vals else None
            reg[2][i] = len(vals)
    MENS["fim"] = ultimo.isoformat()[:7]

    # estações novas: associa às camadas pela coordenada
    if novos:
        def localizador(nome):
            j = carrega(f"camadas/{nome}.json")
            itens = []
            for f in (j or {}).get("f", []):
                for anel in f["g"]:
                    try:
                        itens.append((f["n"], Polygon(anel)))
                    except Exception:  # noqa
                        pass
            arv = STRtree([g for _, g in itens]) if itens else None
            def acha(pt):
                if arv is None: return None
                for i in arv.query(pt):
                    if itens[i][1].covers(pt): return itens[i][0]
                i = arv.nearest(pt)
                return itens[i][0] if itens[i][1].distance(pt) < 0.05 else None
            return acha
        LOC = {k: localizador(k) for k in ["municipios", "territorios", "rpga", "regioes", "bacias", "biomas", "semiarido"]}
        cm = json.load(open(A.chuva, encoding="utf-8")); y0, m0 = int(cm["inicio"][:4]), int(cm["inicio"][5:7]) - 1
        NORMAL = {}
        for i, nome in enumerate(cm["mun"]):
            s = cm["v"][i]; nm = []
            for mes in range(12):
                vs = [s[j] for y in range(1991, 2021) for j in [(y - y0) * 12 + mes - m0] if 0 <= j < len(s) and s[j] is not None]
                nm.append(round(sum(vs) / len(vs), 1) if len(vs) >= 20 else None)
            NORMAL[norm(nome)] = nm
        for c, meta in novos.items():
            try:
                la, lo = float(str(meta["lat"]).replace(",", ".")), float(str(meta["lon"]).replace(",", "."))
            except (TypeError, ValueError):
                log("estação nova sem coordenada, ignorada:", c); continue
            pt = Point(lo, la); mun = LOC["municipios"](pt) or (meta["municipio"] or "")
            e = {"c": c, "n": meta["estacao"], "la": round(la, 5), "lo": round(lo, 5), "tipo": tipo(c), "mun": mun,
                 "ter": LOC["territorios"](pt), "rpga": LOC["rpga"](pt), "reg": LOC["regioes"](pt), "bac": LOC["bacias"](pt),
                 "bio": LOC["biomas"](pt), "semi": bool(LOC["semiarido"](pt)), "ini": None, "fim": None, "nd": 0, "cob": 0,
                 "nm": NORMAL.get(norm(mun))}
            EST.append(e); POR[c] = e
        log("estações novas:", len(novos))

    # início, fim, dias com dado e cobertura de cada estação
    for e in EST:
        reg = MENS["est"].get(e["c"])
        if not reg: continue
        e["nd"] = int(sum(reg[2]))
        i0 = next((i for i, x in enumerate(reg[2]) if x), None); i1 = next((i for i in range(len(reg[2]) - 1, -1, -1) if reg[2][i]), None)
        if i0 is None: continue
        base = idx_mes(reg[0])
        def data_mes(i, primeiro):
            t = base + i; a, m = t // 12, t % 12 + 1
            Y = ano(a)   # carrega uma vez por ano (fica em ANOS)
            arr = Y["est"].get(e["c"]); k0 = (dt.date(a, m, 1) - dt.date(a, 1, 1)).days; ndm = calendar.monthrange(a, m)[1]
            ks = range(k0, k0 + ndm) if primeiro else range(k0 + ndm - 1, k0 - 1, -1)
            for k in ks:
                if arr and k < len(arr) and arr[k] is not None: return (dt.date(a, 1, 1) + dt.timedelta(days=k)).isoformat()
            return f"{a}-{m:02d}-01"
        if not e.get("ini"): e["ini"] = data_mes(i0, True)
        e["fim"] = data_mes(i1, False)
        total = (dt.date.fromisoformat(e["fim"]) - dt.date.fromisoformat(e["ini"])).days + 1
        e["cob"] = round(100 * e["nd"] / total) if total > 0 else 0
    # normal climatológica: INMET interpolada, lida no ponto de cada estação (substitui a CHIRPS média do município)
    aqui = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, aqui)
    from normal_inmet import normais
    nf = normais(os.path.join(aqui, "normal_inmet"))
    if nf:
        sem = 0
        for e in EST:
            e["nm"] = nf(e["lo"], e["la"]) if e.get("lo") is not None and e.get("la") is not None else None
            sem += e["nm"] is None
        INFO["normal"] = "INMET 1991–2020, interpolada e lida no ponto da estação"
        log(f"normal INMET aplicada; estações sem normal (fora da grade): {sem}")
    else:
        log("normal INMET incompleta (falta algum mês em estacoes/normal_inmet): mantém a normal anterior")
    EST.sort(key=lambda e: e["n"])

    for a in sorted({a for a, m in planilhas}):   # só os anos que mudaram
        salva(f"diario/{a}.json", ANOS[a])
    salva("mensal.json", MENS)
    salva("estacoes.json", EST)
    fim = max(e["fim"] for e in EST if e.get("fim"))
    anos = sorted(set(INFO.get("anos", [])) | set(ANOS))
    INFO.update({"gerado_em": agora.isoformat(timespec="minutes"), "atualizado_seia": agora.isoformat(timespec="minutes"),
                 "meses_atualizados": [f"{a}-{m:02d}" for a, m in sorted(planilhas)], "fim": fim, "anos": anos,
                 "n_estacoes": len(EST), "n_registros": sum(e["nd"] for e in EST)})
    INFO.setdefault("inicio", min(e["ini"] for e in EST if e.get("ini")))
    salva("info.json", INFO)
    log(f"OK: dados até {fim}; {len(EST)} estações")
    with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a") as f:
        f.write("anos=" + " ".join(str(a) for a in sorted({a for a, m in planilhas})) + "\n")


if __name__ == "__main__":
    main()
