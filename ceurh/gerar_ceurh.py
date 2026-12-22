"""INEMA — Cadastro Estadual de Usuários de Recursos Hídricos (CEURH): dados do painel ba.gov.br/inema/ceurh.

Fonte: dados abertos do CNARH 40 (ANA/SNIRH), três camadas filtradas pela UF do município (BA):
  sub  outorgas e dispensas estaduais de água subterrânea (poços) — emitidas pelo INEMA
  est  outorgas e dispensas estaduais de água superficial — INEMA
  fed  outorgas federais de água superficial (rios da União, ex.: São Francisco) — ANA
Só Python padrão (sem pip). Uso:
  python3 ceurh/gerar_ceurh.py --saida . --municipios comum/municipios.json [--bruto arquivo.json]

Privacidade: o arquivo publicado NUNCA leva nome completo nem CPF/CNPJ completo.
  - CPF: a ANA já entrega mascarado (***.456.789-**); se vier completo, é mascarado aqui do mesmo jeito.
  - CNPJ: **.411.864/****-** (só os 6 dígitos do meio, como no CPF).
  - Nomes de pessoas físicas (responsável e empreendimento): 1ª palavra inteira; nas demais, só a inicial e "***";
    preposições (DE, DA, DOS...) ficam como estão; números nunca aparecem.
  - Pessoas jurídicas (CNPJ): nome por inteiro (pedido do usuário em 22/12/2026), menos MEI com CPF/CNPJ no nome.
Grava ceurh/usuarios.json (todos os pontos, compacto) e ceurh/mensal.json (uso mês a mês, lido só na ficha).
Se alguma camada falhar, sai com erro e nada é gravado (o ramo de dados fica com a última versão boa)."""
import argparse, datetime as dt, json, os, re, socket, sys, time, unicodedata, urllib.parse, urllib.request

# só IPv4: no GitHub o SNIRH às vezes resolve para um endereço IPv6 sem rota ("Network is unreachable", 22/12/2026)
_gai = socket.getaddrinfo
def _so_ipv4(host, port, family=0, *a, **k):
    r = _gai(host, port, socket.AF_INET, *a, **k)
    return r or _gai(host, port, family, *a, **k)
socket.getaddrinfo = _so_ipv4

CAMADAS = {
    "sub": "https://portal1.snirh.gov.br/server/rest/services/Hosted/outorgas_estaduais_subterraneas/FeatureServer/0",
    "est": "https://portal1.snirh.gov.br/arcgis/rest/services/DADOSABERTOS/outorgas_estaduais_superficial/MapServer/0",
    "fed": "https://portal1.snirh.gov.br/arcgis/rest/services/DADOSABERTOS/outorgas_federais_superficial/MapServer/4",
}
MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
BBOX = (-18.6, -8.3, -46.8, -37.1)   # lat mín, lat máx, lon mín, lon máx (Bahia com folga)


def log(*a):
    print(*a, flush=True)


def baixa_json(u, tent=5):
    for i in range(tent):
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "INEMA-CEURH/1.0"}), timeout=180)
            d = json.load(r)
            if "error" in d:
                raise RuntimeError(d["error"])
            return d
        except Exception as e:  # noqa
            log(f"  falha {i + 1}/{tent}: {e}")
            time.sleep(10 * (i + 1))
    raise RuntimeError("não foi possível ler " + u[:120])


def baixa_camada(url):
    regs, off, passo = [], 0, 2000
    while True:
        q = urllib.parse.urlencode({"where": "ing_sg_ufmunicipio='BA'", "outFields": "*", "returnGeometry": "false",
                                    "orderByFields": "objectid", "resultOffset": off, "resultRecordCount": passo, "f": "json"})
        d = baixa_json(url + "/query?" + q)
        fs = d.get("features") or []
        regs += [f["attributes"] for f in fs]
        if not fs or (len(fs) < passo and not d.get("exceededTransferLimit")):
            break
        off += len(fs)
    total = baixa_json(url + "/query?" + urllib.parse.urlencode({"where": "ing_sg_ufmunicipio='BA'", "returnCountOnly": "true", "f": "json"})).get("count")
    if total is not None and len(regs) != total:
        raise RuntimeError(f"camada incompleta: {len(regs)} de {total}")
    return regs


# ------------------------------------------------------------------ privacidade
MANTER = {"DE", "DA", "DO", "DAS", "DOS", "E", "D", "DI", "DU", "DEL", "&", "-", "/", "LTDA", "LTDA.", "ME", "EPP", "EIRELI", "S.A.", "S.A",
          "S/A", "CIA", "CIA.", "SPE", "MEI", "S/S", "SS", "EI"}


def mascara_nome(s):
    if not s or not str(s).strip():
        return None
    ps = re.split(r"\s+", str(s).strip().upper())
    out, primeira = [], True
    for p in ps:
        if re.search(r"\d", p):            # números no nome (ex.: CPF/CNPJ de MEI): nunca aparecem
            if not out or out[-1] != "***":
                out.append("***")
            continue
        if p in MANTER or not re.search(r"[A-ZÀ-Ý]", p):
            out.append(p); continue
        if primeira:
            out.append(p); primeira = False; continue
        out.append(p[0] + "***")
    return " ".join(out)


def nome_publico(s, tp):
    """pessoa jurídica (CNPJ): nome por inteiro (razão social é pública), a pedido do usuário em 22/12/2026;
    exceto se o nome tiver um número longo (MEI: a razão social leva o CPF ou o CNPJ do titular) -> mascara como pessoa.
    pessoa física ou documento desconhecido: mascarado."""
    if not s or not str(s).strip():
        return None
    if tp == "PJ" and not re.search(r"\d{5,}", re.sub(r"[.\-/\s]", "", str(s))):
        return re.sub(r"\s+", " ", str(s).strip().upper())
    return mascara_nome(s)


def mascara_doc(s):
    if not s:
        return None, None
    s = str(s).strip()
    dig = re.sub(r"\D", "", s)
    if "*" in s:                       # já mascarado pela ANA (CPF)
        m = re.search(r"(\d{3})\.(\d{3})", s)
        return ("***." + m.group(1) + "." + m.group(2) + "-**") if m else "***", "PF"
    if len(dig) == 11:
        return "***." + dig[3:6] + "." + dig[6:9] + "-**", "PF"
    if len(dig) == 14:
        return "**." + dig[2:5] + "." + dig[5:8] + "/****-**", "PJ"
    return "***", None


# ------------------------------------------------------------------ normalização
def sem_acento(s):
    return "".join(c for c in unicodedata.normalize("NFD", s or "") if unicodedata.category(c) != "Mn").upper().strip()


def data_iso(v):
    if v in (None, "", 0):
        return None
    if isinstance(v, (int, float)):
        try:
            return (dt.datetime(1970, 1, 1) + dt.timedelta(milliseconds=v)).date().isoformat()
        except (OverflowError, ValueError):
            return None
    v = str(v).strip()
    m = re.match(r"^(\d{2})/(\d{2})/(\d{4})", v)
    if m:
        return f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", v)
    return m.group(0) if m else None


def tipo_ato(s):
    t = sem_acento(s).lower()
    if not t or t in ("00000",) or re.match(r"^\d", t):
        return "Não informado"
    if "resolu" in t:
        return "Resolução (ANA)"
    if t.startswith("portaria"):
        return "Portaria"
    if "revoga" in t or "cancel" in t:
        return "Revogação ou cancelamento"
    if "pouca express" in t:
        return "Declaração de uso de pouca expressão"
    if "disp" in t or "disepn" in t or "dipens" in t or t in ("declaracao", "dec", "decla"):
        return "Declaração de dispensa"
    if "inexig" in t:
        return "Carta de inexigibilidade"
    if "nout" in t:
        return "Carta de não outorga"
    if "indefer" in t or t == "indeferido":
        return "Indeferimento"
    if "parecer" in t:
        return "Parecer técnico"
    if t.startswith("not"):
        return "Notificação"
    if "regularidade" in t:
        return "Declaração de regularidade"
    if "reserva de disponibilidade" in t:
        return "Reserva de disponibilidade hídrica"
    if "oficio" in t:
        return "Ofício"
    if t.startswith("carta"):
        return "Carta"
    return "Outro"


def grupo_finalidade(f):
    t = sem_acento(f).lower()
    if "irriga" in t:
        return "irr"
    if "abastecimento" in t:
        return "abs"
    if "consumo humano" in t:
        return "hum"
    if "industria" in t or "minera" in t:
        return "ind"
    if "animal" in t or "aquicultura" in t:
        return "ani"
    if "barrag" in t or "reservat" in t or "obras" in t or "hidroel" in t:
        return "bar"
    if "esgot" in t or "efluente" in t or "dilui" in t:
        return "esg"
    return "out"


def num(v, casas=3):
    if v is None or v == "":
        return None
    try:
        x = float(v)
    except (TypeError, ValueError):
        return None
    if x != x:
        return None
    x = round(x, casas)
    return int(x) if x == int(x) else x


def corpo_base(r):
    """nome do trecho na base hidrográfica da ANA, só quando o cadastro informa outro nome e o da base não é genérico"""
    alt, base = (r.get("int_nm_corpohidricoalterado") or "").strip(), (r.get("int_nm_corpohidrico") or "").strip()
    if not alt or not base or re.search(r"sem nome", base, re.I):
        return None
    if sem_acento(re.sub(r"\s+", " ", alt)) == sem_acento(re.sub(r"\s+", " ", base)):
        return None
    return base


class Dic:
    """lista de valores únicos -> índice (para o JSON compacto)"""
    def __init__(self):
        self.v, self.i = [], {}

    def __call__(self, s):
        if s is None or str(s).strip() == "":
            return None
        s = re.sub(r"\s+", " ", str(s).strip())
        if s not in self.i:
            self.i[s] = len(self.v); self.v.append(s)
        return self.i[s]


def carrega_municipios(caminho):
    m = json.load(open(caminho, encoding="utf8"))
    return {sem_acento(x["n"]): x for x in m["f"]}


ALIAS_MUN = {"SANTA TERESINHA": "SANTA TEREZINHA", "MUQUEM DE SAO FRANCISCO": "MUQUEM DO SAO FRANCISCO",
             "LAJEDO DO TABOCAL": "LAJEDO DO TABOCAL", "DIAS D'AVILA": "DIAS D'AVILA", "PAU BRASIL": "PAU BRASIL"}


def gera(bruto, municipios, hoje):
    """hoje: AAAA-MM-DD (horário da Bahia)"""
    MUN = carrega_municipios(municipios)
    d_mun, d_rpga, d_ter, d_corpo, d_fin, d_int, d_sit, d_tpo, d_ato, d_org, d_comite, d_poco, d_aqf, d_op = (Dic() for _ in range(14))
    regs, mensal, qual = [], {}, {"fora_da_bahia": 0, "sem_coordenada": 0, "municipio_sem_par": {}, "sem_vazao": 0, "sem_data_fim": 0,
                                  "fim_indeterminado": 0, "vazao_media_maior_que_maxima": 0, "volume_incoerente": 0, "tipos_de_ato_originais": 0,
                                  "pf": 0, "pj": 0, "doc_desconhecido": 0}
    atos_orig = set()
    camadas_info = {}
    for cam, R in bruto.items():
        camadas_info[cam] = len(R)
        for r in R:
            lat, lon = num(r.get("int_nu_latitude"), 5), num(r.get("int_nu_longitude"), 5)
            if lat is None or lon is None:
                qual["sem_coordenada"] += 1; continue
            if not (BBOX[0] < lat < BBOX[1] and BBOX[2] < lon < BBOX[3]):
                qual["fora_da_bahia"] += 1; continue
            mun = (r.get("ing_nm_municipio") or "").strip()
            km = sem_acento(mun); km = ALIAS_MUN.get(km, km)
            mm = MUN.get(km)
            if not mm:
                qual["municipio_sem_par"][mun] = qual["municipio_sem_par"].get(mun, 0) + 1
            doc, tp = mascara_doc(r.get("emp_nu_cpfcnpj"))
            qual["pf" if tp == "PF" else "pj" if tp == "PJ" else "doc_desconhecido"] += 1
            ini, fim = data_iso(r.get("out_dt_outorgainicial")), data_iso(r.get("out_dt_outorgafinal"))
            if not fim:
                qual["sem_data_fim"] += 1
            elif fim >= "2100":
                qual["fim_indeterminado"] += 1
            vm, vx, va = num(r.get("int_qt_vazaomedia")), num(r.get("int_qt_vazaomaxima")), num(r.get("int_qt_volumeanual"), 1)
            if vm is None and vx is None:
                qual["sem_vazao"] += 1
            if vm is not None and vx is not None and vm > vx * 1.001:
                qual["vazao_media_maior_que_maxima"] += 1
            if va is not None and (vx if vx is not None else vm) is not None and va < (vx if vx is not None else vm):
                qual["volume_menor_que_uma_hora_de_vazao"] = qual.get("volume_menor_que_uma_hora_de_vazao", 0) + 1
            atos_orig.add((r.get("out_tp_ato") or "").strip().lower())
            fin = r.get("tfn_ds") or "Não informada"
            tpo, sit = r.get("tpo_ds"), r.get("tsp_ds")
            # ato sem efeito: revogado, cancelado, suspenso, indeferido ou não outorgável (não vale, mesmo com data futura).
            # "Inválido" no CNARH é quase sempre outorga já vencida ou substituída: só conta como sem efeito se a data
            # final ainda não passou ou se não há data; com data passada fica como vencido (pela data, no painel).
            ts, tt = sem_acento(sit or ""), sem_acento(tpo or "")
            anul = 1 if (tt.startswith(("REVOGA", "CANCEL", "SUSPENS")) or ts in ("INDEFERIDO", "NAO OUTORGAVEL")
                         or (ts == "INVALIDO" and (not fim or fim >= hoje))) else 0
            # dispensa (uso insignificante) sem data final: vale sem prazo
            sprazo = 1 if (not anul and not fim and ts == "USO INSIGNIFICANTE") else None
            # uso mês a mês (vazão m³/h × horas/dia × dias/mês = m³ no mês) — só nas camadas superficiais
            mv = None
            if cam != "sub":
                vals = []
                for m in MESES:
                    q, h, d = r.get(m + "_dad_qt_vazaodia"), r.get(m + "_dad_qt_horas"), r.get(m + "_dad_qt_dia")
                    vals.append(None if q is None else round((q or 0) * (h or 0) * (d or 0)))
                if any(v for v in vals if v):
                    mv = vals
                    s = sum(v or 0 for v in vals)
                    if va and abs(s - va) > .05 * va:
                        qual["volume_incoerente"] += 1
            rid = cam[0] + str(r.get("int_cd") or r.get("objectid"))
            reg = {
                "id": rid, "c": cam, "la": lat, "lo": lon,
                "m": d_mun(mm["n"] if mm else mun.title()),
                "rp": d_rpga(mm.get("rpga")) if mm else None, "te": d_ter(mm.get("ter")) if mm else None,
                "nc": (r.get("int_nu_cnarh") or None),
                "rs": nome_publico(r.get("emp_nm_responsavel"), tp), "em": nome_publico(r.get("emp_nm_empreendimento"), tp),
                "dc": doc, "tp": tp,
                # co: nome informado no cadastro (corpohidricoalterado) ou, sem ele, o do trecho na base hidrográfica da ANA;
                # ch: o da base, quando difere do informado (ex.: "afluente sem nome do rio Guiné" x "Rio Guiné")
                "co": d_corpo(r.get("int_nm_corpohidricoalterado") or r.get("int_nm_corpohidrico")),
                "ch": d_corpo(corpo_base(r)),
                "fi": d_fin(fin), "fg": grupo_finalidade(fin),
                "in": d_int(r.get("tin_ds")), "si": d_sit(sit), "to": d_tpo(tpo),
                "at": d_ato(tipo_ato(r.get("out_tp_ato"))), "na": (str(r.get("out_nu_ato")).strip() if r.get("out_nu_ato") else None),
                "pr": (str(r.get("out_nu_processo")).strip() if r.get("out_nu_processo") else None),
                "di": ini, "df": fim, "an": anul, "sp": sprazo,
                "or": d_org(r.get("org_nm")), "cb": d_comite(r.get("ing_nm_comiteestadual") or r.get("ing_nm_comitefederal")),
                "op": d_op(r.get("tsf_ds")),
                "qm": vm, "qx": vx, "va": va,
            }
            if cam == "sub":
                reg.update({"pt": d_poco(r.get("tnp_ds")), "pf": num(r.get("asb_nu_profundidadefinal"), 1),
                            "qt": num(r.get("tst_vz_estabilizacao"), 2), "ne": num(r.get("tst_nu_ne"), 2), "nd": num(r.get("tst_nu_nd"), 2),
                            "aq": d_aqf(r.get("tap_ds"))})
            regs.append({k: v for k, v in reg.items() if v is not None and v != ""})
            if mv:
                mensal[rid] = mv
    qual["tipos_de_ato_originais"] = len(atos_orig)
    qual["municipio_sem_par"] = dict(sorted(qual["municipio_sem_par"].items(), key=lambda t: -t[1]))
    regs.sort(key=lambda x: (x["c"], x["id"]))
    out = {
        "titulo": "Cadastro Estadual de Usuários de Recursos Hídricos (CEURH) — Bahia",
        "fonte": "CNARH 40 — dados abertos da ANA (SNIRH): outorgas estaduais subterrâneas e superficiais (INEMA) e federais superficiais (ANA) em municípios da Bahia",
        "fontes_url": CAMADAS,
        "gerado_em": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "data_ref": hoje,
        "privacidade": "CPF/CNPJ e nomes de pessoas físicas parcialmente ocultos (LGPD). CPF: ***.456.789-**; CNPJ: **.411.864/****-**; nomes de pessoas: primeira palavra e iniciais; empresas e órgãos: nome por inteiro.",
        "unidades": {"qm": "m³/h", "qx": "m³/h", "va": "m³/ano", "pf": "m", "qt": "m³/h", "ne": "m", "nd": "m", "mensal": "m³/mês"},
        "camadas_baixadas": camadas_info,
        "qualidade": qual,
        "dic": {"m": d_mun.v, "rp": d_rpga.v, "te": d_ter.v, "co": d_corpo.v, "fi": d_fin.v, "in": d_int.v, "si": d_sit.v, "to": d_tpo.v,
                "at": d_ato.v, "or": d_org.v, "cb": d_comite.v, "pt": d_poco.v, "aq": d_aqf.v, "op": d_op.v},
        "n": len(regs),
        "r": regs,
    }
    return out, mensal


def confere_privacidade(out):
    """trava de segurança: nenhum CPF/CNPJ completo pode sair no arquivo"""
    txt = json.dumps(out["r"], ensure_ascii=False)
    if re.search(r"\d{3}\.\d{3}\.\d{3}-\d{2}", txt) or re.search(r"\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2}", txt):
        raise SystemExit("ERRO: documento completo encontrado no arquivo de saída; nada gravado")
    for x in out["r"]:
        for c in ("rs", "em", "dc"):
            v = x.get(c) or ""
            limpo = re.sub(r"[.\-/\s]", "", v)
            if c == "dc":
                ruim = re.search(r"\d{7,}", re.sub(r"\D", "", v))
            elif x.get("tp") == "PJ":          # nome de empresa: pode ter números curtos, nunca um CPF/CNPJ
                ruim = re.search(r"\d{8,}", limpo)
            else:                              # pessoa física: nenhum número
                ruim = re.search(r"\d", v)
            if ruim:
                raise SystemExit(f"ERRO: número suspeito no campo {c} de {x['id']}; nada gravado")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--saida", default=".")
    ap.add_argument("--municipios", default="comum/municipios.json")
    ap.add_argument("--bruto", help="usa um JSON já baixado {sub:[...],est:[...],fed:[...]} em vez de baixar")
    A = ap.parse_args()
    if A.bruto:
        bruto = json.load(open(A.bruto, encoding="utf8"))
    else:
        bruto = {}
        for k, u in CAMADAS.items():
            log("baixando", k)
            bruto[k] = baixa_camada(u)
            log(" ", k, len(bruto[k]), "registros")
    hoje = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=3)).date().isoformat()
    out, mensal = gera(bruto, A.municipios, hoje)
    confere_privacidade(out)
    pasta = os.path.join(A.saida, "ceurh")
    os.makedirs(os.path.join(pasta, "detalhe"), exist_ok=True)
    # arquivo principal por colunas (o painel filtra e soma sobre ele); detalhes da ficha em NPED arquivos (posição % NPED)
    regs = out.pop("r")
    for x in regs:
        if x.get("em") == x.get("rs"):
            x.pop("em", None)
        for c in ("di", "df"):
            if x.get(c):
                x[c] = int(x[c].replace("-", ""))
    out["colunas"] = {c: [x.get(c) for x in regs] for c in PRINC}
    out["nped"] = NPED
    out["detalhe_campos"] = DET + ["mensal"]
    with open(os.path.join(pasta, "usuarios.json"), "w", encoding="utf8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    for k in range(NPED):
        part = {}
        for i in range(k, len(regs), NPED):
            x = regs[i]
            v = [x.get(c) for c in DET] + [mensal.get(x["id"])]
            while v and v[-1] is None:
                v.pop()
            part[x["id"]] = v
        with open(os.path.join(pasta, "detalhe", f"{k:02d}.json"), "w", encoding="utf8") as f:
            json.dump({"campos": DET + ["mensal"], "r": part}, f, ensure_ascii=False, separators=(",", ":"))
    log("gravado:", out["n"], "pontos;", len(mensal), "com uso mensal; qualidade:", json.dumps(out["qualidade"], ensure_ascii=False)[:600])


PRINC = ["id", "c", "la", "lo", "m", "rp", "te", "rs", "em", "dc", "tp", "co", "ch", "fi", "fg", "in", "si", "to", "at", "na", "di", "df", "an", "sp", "or", "qm", "qx", "va"]
DET = ["nc", "pr", "cb", "op", "pt", "pf", "qt", "ne", "nd", "aq"]
NPED = 16


if __name__ == "__main__":
    main()
