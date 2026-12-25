"""Desempenho da rede telemétrica do INEMA -> telemetria/status.json (painel de uso interno).

PCDs GOES: mensagens pelo DDS da NOAA (telemetria/dds.py). PCDs celulares (DualBase): arquivos horários no FTP do INEMA.
Guarda um histórico por hora (telemetria/historico.json, ramo dados-telemetria) e a cada rodada só busca o que é novo.

Segredos (variáveis de ambiente, nunca no código): DDS_USUARIO, DDS_SENHA, DDS_HOST (opcional);
FTP_USUARIO, FTP_SENHA, FTP_HOST (opcional). Sem eles a parte correspondente só testa se o servidor responde.
O FTP do INEMA só aceita conexões do Brasil: o workflow roda no servidor próprio em São Paulo (sp-seia).
Sensores: faixas aceitas por tipo em telemetria/limites.json (NaN e valores fora da faixa viram alerta).
Chuva: só a soma das leituras da estação (24 h, 7 e 30 dias), sem comparação com satélite.
Temperatura, umidade e vento das CL e PR: valores por hora e resumo por dia em telemetria/clima/ (telemetria/clima.py).
"""
from __future__ import annotations

import csv
import datetime as dt
import ftplib
import io
import json
import os
import re
import sys
import time
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import clima  # noqa: E402
import dds  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
HIST = os.path.join(AQUI, "historico.json")
SAIDA = os.path.join(AQUI, "status.json")
DIAS = 35                      # histórico guardado
UTC = dt.timezone.utc
FUSO = dt.timezone(dt.timedelta(hours=-3))
METEO = {"Meteorológica Hobeco", "Meteorológica Campbell"}
# pluviométricas da Ativa (Porto Sul, código LE-PR-xx): mesma ordem da Campbell, em blocos de 10 min
PLUVIO = {"Pluviométrica Campbell", "Pluviométrica Ativa (Porto Sul)"}
FTP_PASTA = "/FTPCONSULTA/PCD-PLU"
FTP_LIMITE_S = int(os.environ.get("FTP_LIMITE_S", "1200"))   # tempo máximo lendo o FTP por rodada
FTP_PASSADO_S = int(os.environ.get("FTP_PASSADO_S", "480"))  # tempo máximo, por rodada, buscando o passado de temperatura e umidade
GOES_PASSADO_S = int(os.environ.get("GOES_PASSADO_S", "480"))   # idem, na NOAA (só até completar os 30 dias)
CLIMA = None                   # coletor de temperatura, umidade e vento; None = desligado nesta rodada


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, file=sys.stderr, flush=True)


def ao_clima(rede, *a):
    """Entrega a leitura ao coletor; uma mensagem estranha não pode parar o painel da rede."""
    if CLIMA is None:
        return
    try:
        getattr(CLIMA, rede)(*a)
    except Exception as e:  # noqa
        CLIMA.falhas += 1
        if CLIMA.falhas <= 3:
            log(f"clima: leitura ignorada em {a[0]} ({type(e).__name__}: {e})")


def norm(s):
    s = unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().upper()
    return re.sub(r"[^A-Z0-9]", "", s)


HORAS_H = 72          # janela da série hora a hora (bateria e transmissões) no detalhe da estação


def slot(t: dt.datetime) -> str:
    return t.astimezone(UTC).strftime("%Y%m%d%H")


def num(x):
    try:
        v = float(str(x).replace('"', "").strip())
        return v if v == v else None
    except ValueError:
        return None


# ---------------- leitura do conteúdo das mensagens (formatos do app do INEMA) ----------------
def campos(txt: str) -> list[str]:
    txt = txt.replace('"', "")
    return [c for c in (txt.split(";") if ";" in txt else txt.split()) if c != ""]


# ---------------- qualidade dos sensores (faixas em telemetria/limites.json) ----------------
with open(os.path.join(AQUI, "limites.json"), encoding="utf-8") as _f:
    LIM = json.load(_f)
FAIXAS = LIM["faixas"]
NAN_RE = re.compile(r"^[-+]?(NAN|INF|INFINITY)$|^-?9{4,6}(\.0+)?$|^[/*?]+$", re.I)
# nomes de colunas (tabelas Campbell dos celulares) -> tipo de sensor
NOME_SENSOR = [(re.compile(r"batt|volt|bat_", re.I), "bateria"), (re.compile(r"ptemp|panel|_int|interna", re.I), "temp_interna"),
               (re.compile(r"airt|temp|_tc|tar", re.I), "temp_ar"), (re.compile(r"(^|_)rh|umid|ur_", re.I), "umidade"),
               (re.compile(r"rain|prec|chuva|pluv", re.I), "chuva")]
# meteorológicas Hobeco e Campbell (GOES), uma leitura por mensagem; ordem informada pelo INEMA em 16/12/2026:
# ID DDMMAAAA HHMMSS, depois os campos abaixo (índice 0 = ID). A radiação refletida só existe em poucas estações.
METEO_CAMPOS = [(3, "Bateria", "bateria"), (4, "Temperatura interna", "temp_interna"), (5, "Umidade interna", "umidade"),
                (6, "Chuva", "chuva"),
                (7, "Temperatura do ar", "temp_ar"), (8, "Temperatura do ar (máx.)", "temp_ar"), (9, "Temperatura do ar (mín.)", "temp_ar"),
                (10, "Umidade do ar", "umidade"), (11, "Umidade do ar (máx.)", "umidade"), (12, "Umidade do ar (mín.)", "umidade"),
                (13, "Ponto de orvalho", "orvalho"), (14, "Ponto de orvalho (máx.)", "orvalho"), (15, "Ponto de orvalho (mín.)", "orvalho"),
                (16, "Pressão atmosférica", "pressao"),
                (17, "Velocidade do vento", "vento"), (18, "Direção do vento", "direcao"), (19, "Rajada do vento", "vento"),
                (20, "Temperatura do solo 10 cm", "temp_solo"), (21, "Temperatura do solo 30 cm", "temp_solo"), (22, "Temperatura do solo 50 cm", "temp_solo"),
                (23, "Umidade do solo 10 cm", "umid_solo"), (24, "Umidade do solo 30 cm", "umid_solo"), (25, "Umidade do solo 50 cm", "umid_solo"),
                (26, "Radiação solar incidente", "radiacao"), (27, "Radiação solar refletida", "radiacao")]
PLUVIO_CAMPOS = [("Bateria", "bateria"), ("Temperatura interna", "temp_interna"), ("Chuva", "chuva"),
                 ("Temperatura média", "temp_ar"), ("Temperatura máxima", "temp_ar"), ("Temperatura mínima", "temp_ar"),
                 ("Umidade média", "umidade"), ("Umidade máxima", "umidade"), ("Umidade mínima", "umidade")]


BARRAS = re.compile(r"^/+$")


def eh_nan(txt) -> bool:
    t = str(txt).replace('"', "").strip()
    return t == "" or bool(NAN_RE.match(t))


def val(txt):
    """Número da leitura, ou None se for NaN/-9999/vazio."""
    return None if eh_nan(txt) else num(txt)


# temperatura e umidade (e o ponto de orvalho, calculado delas) vêm da mesma sonda: um alerta só por sonda
SONDAS = [(re.compile(r"^(Temperatura|Umidade) interna"), "Sensor de temperatura e umidade interna"),
          (re.compile(r"^(Temperatura|Umidade)( do ar| média| máxima| mínima)|^Ponto de orvalho"), "Sensor de temperatura e umidade do ar"),
          (re.compile(r"^(Temperatura|Umidade) do solo"), "Sensor de solo (temperatura e umidade, 10/30/50 cm)")]


def checa(prob: dict, nome: str, tipo, txt, barra_ok=False):
    """Anota em prob[nome] = [motivo, valor] quando o sensor não tem leitura (NaN) ou sai da faixa do seu tipo.
    tipo None: sensor de formato desconhecido, só checa NaN (sem ler valor vazio como falha).
    Leituras da mesma sonda (SONDAS) viram um item só; NaN tem prioridade sobre fora da faixa."""
    for rx, sonda in SONDAS:
        if rx.search(nome):
            nome = sonda
            break
    if nome in prob:
        sub = {}
        checa(sub, "x", tipo, txt, barra_ok)
        if sub and sub["x"][0] == "nan" and prob[nome][0] != "nan":
            prob[nome] = sub["x"]
        return
    t = str(txt).replace('"', "").strip()
    if barra_ok and BARRAS.match(t):   # "//////" nas GOES: canal sem dado, não conta como falha (pedido do INEMA)
        return
    if tipo is None:
        if t and NAN_RE.match(t):
            prob[nome] = ["nan", t, None]
        return
    if eh_nan(t):
        prob[nome] = ["nan", t or "vazio", tipo]
        return
    v, fx = num(t), FAIXAS.get(tipo)
    if v is None or not fx:
        return
    if v > fx["max"]:
        prob[nome] = ["alto", v, tipo]
    elif v < fx["min"]:
        prob[nome] = ["baixo", v, tipo]


def le_goes(m: dds.Mensagem, tipo: str):
    """(tensão V, chuva mm, problemas) de uma mensagem; None onde o formato não é conhecido."""
    f = campos(m.dados.decode("ascii", "replace"))
    prob = {}
    if tipo in METEO and len(f) >= 7:                 # ID DDMMAAAA HHMMSS VOLT TINT UINT PRECIP ...
        for i, nome, tp in METEO_CAMPOS:
            if i < len(f):
                checa(prob, nome, tp, f[i], True)
        for i in range(len(METEO_CAMPOS) + 3, len(f)):  # campos além dos conhecidos: só NaN
            checa(prob, f"campo {i + 1}", None, f[i], True)
        return val(f[3]), val(f[6]), prob
    if tipo in PLUVIO and len(f) >= 9 and len(f) % 9 == 0:
        blocos = [f[i:i + 9] for i in range(0, len(f), 9)]   # 15 min cada: VOLT TINT PRECIP TMED TMAX TMIN URMED URMAX URMIN
        for b in blocos:
            for (nome, tp), x in zip(PLUVIO_CAMPOS, b):
                checa(prob, nome, tp, x, True)
        ch = [val(b[2]) for b in blocos]
        return val(blocos[-1][0]), (None if any(c is None for c in ch) else round(sum(ch), 2)), prob
    for i, x in enumerate(f):                          # formato desconhecido (hidrológicas, projetos): só NaN
        checa(prob, f"campo {i + 1}", None, x, True)
    return None, None, prob


# ---------------- histórico ----------------
def carrega_hist():
    try:
        with open(HIST, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {"goes": {}, "celular": {}, "ate": {}}


def poda(h):
    lim = slot(dt.datetime.now(UTC) - dt.timedelta(days=DIAS))
    for rede in ("goes", "celular"):
        for k, s in h[rede].items():
            h[rede][k] = {t: v for t, v in s.items() if t >= lim}


def junta(reg: dict, t: str, bom: bool, sinal, volt, chuva, prob):
    """Um registro por hora: [nº de mensagens, boa (0/1), sinal, tensão, chuva, problemas dos sensores].
    Mensagens repetidas na mesma hora (retransmissões, duplicadas): vale a primeira boa. A chuva fica guardada no
    histórico para a futura área de precipitação; este painel não a mostra."""
    v = reg.get(t)
    if v is None:
        reg[t] = [1, int(bom), sinal, volt, chuva, prob or None]
        return
    v[0] += 1
    if bom and not v[1]:
        reg[t] = [v[0], 1, sinal, volt, chuva, prob or None]


# ---------------- GOES / DDS ----------------
def busca_goes(h, est, erros):
    host = os.environ.get("DDS_HOST") or "cdadata.wcda.noaa.gov"
    usu, sen = os.environ.get("DDS_USUARIO"), os.environ.get("DDS_SENHA")
    if not (usu and sen):
        try:
            with dds.SessaoDDS(host, "teste_sem_conta", "x", timeout=20):
                pass
        except dds.ErroAutenticacao:
            erros["goes"] = f"faltam as credenciais do DDS (o servidor {host} respondeu; cadastre DDS_USUARIO e DDS_SENHA)"
        except Exception as e:  # noqa
            erros["goes"] = f"servidor {host} não respondeu: {e}"
        return
    agora = dt.datetime.now(UTC)
    tipos = {e["id"]: e["tipo"] for e in est}
    ids = list(tipos)
    ult = h["ate"].get("goes")
    desde = max(agora - dt.timedelta(days=30), dt.datetime.strptime(ult, "%Y%m%d%H").replace(tzinfo=UTC)
                - dt.timedelta(hours=6)) if ult else agora - dt.timedelta(days=30)
    log(f"GOES: {len(ids)} PCDs desde {desde:%d/%m %H}h UTC em {host}")
    total, incompleto = 0, False
    for i in range(0, len(ids), 20):                     # lotes de 20 PCDs: rodadas menores no servidor
        lote = ids[i:i + 20]
        try:
            with dds.SessaoDDS(host, usu, sen, timeout=90) as s:
                s.criterio(lote, desde, agora)
                msgs, ok = s.mensagens(limite_s=600)
        except dds.ErroAutenticacao as e:
            erros["goes"] = str(e)
            return
        except Exception as e:  # noqa
            erros["goes"] = f"lote {i // 20 + 1}: {e}"
            incompleto = True
            continue
        incompleto |= not ok
        for m in msgs:
            if m.endereco not in tipos:
                continue
            volt, chuva, prob = le_goes(m, tipos[m.endereco])
            junta(h["goes"].setdefault(m.endereco, {}), slot(m.hora), m.falha in "G?", m.sinal, volt, chuva, prob)
            if m.falha == "G":                           # paridade ruim pode trocar um dígito: fora do histórico
                ao_clima("chuva", "goes", m.endereco, m.hora, chuva)
                ao_clima("goes", m.endereco, m.hora, m.dados.decode("ascii", "replace"))
        total += len(msgs)
        log(f"  lote {i // 20 + 1}: {len(msgs)} mensagens")
    log(f"GOES: {total} mensagens")
    if not incompleto:
        h["ate"]["goes"] = slot(agora)
    if CLIMA is not None and not CLIMA.marcas.get("goes_passado"):
        passado_goes(host, usu, sen, agora)


def passado_goes(host, usu, sen, agora):
    """Uma vez só: os 30 dias que a NOAA guarda, para temperatura, umidade e vento. Se um lote falhar, repete na próxima rodada."""
    ids = [i for r, i in CLIMA.ch if r == "goes"]
    feitos, t0 = CLIMA.marcas.setdefault("goes_lotes", []), time.time()
    for i in range(0, len(ids), 10):
        lote = ids[i:i + 10]
        if set(lote) <= set(feitos):
            continue
        if time.time() - t0 > GOES_PASSADO_S:
            log(f"clima: passado GOES continua na próxima rodada ({len(feitos)} de {len(ids)} estações)")
            return
        try:
            with dds.SessaoDDS(host, usu, sen, timeout=90) as s:
                s.criterio(lote, agora - dt.timedelta(days=30), agora)
                msgs, ok = s.mensagens(limite_s=300)
        except Exception as e:  # noqa
            log(f"clima: passado GOES, lote {i // 10 + 1}: {type(e).__name__}: {e}")
            return
        for m in msgs:
            if m.falha == "G":
                ao_clima("goes", m.endereco, m.hora, m.dados.decode("ascii", "replace"))
        log(f"clima: passado GOES, lote {i // 10 + 1}: {len(msgs)} mensagens, completo={ok}")
        if not ok:
            return
        feitos.extend(lote)
    CLIMA.marcas["goes_passado"] = slot(agora)
    CLIMA.marcas.pop("goes_lotes", None)


# ---------------- celulares / FTP ----------------
ARQ_RE = re.compile(r"_TABELA_(\d{10})\.txt$", re.I)


def tipo_por_nome(nome: str):
    for rx, tp in NOME_SENSOR:
        if rx.search(nome):
            return tp
    return None


# Tabela "TABELA" das DualBase (Campbell CR300/CR350), registro de 10 min, conferida em 16/12/2026 (IT-PR-04):
# TIMESTAMP, [RECORD], código, e depois os campos abaixo, na ordem. Os arquivos atuais vêm sem cabeçalho e sem RECORD;
# quando o RECORD aparece (2º campo numérico), tudo anda uma posição.
CEL_CAMPOS = [  # (nome no cabeçalho TOA5, nome no painel, tipo de sensor: faixa em limites.json; None = texto, não checa)
    ("Tensao_Bateria_Min", "Bateria", "bateria"),
    ("TemperaturaInterna_Avg", "Temperatura interna", "temp_interna"),
    ("UmidadeInterna_Avg", "Umidade interna", "umidade"),
    ("TemperaturadoAr", "Temperatura do ar", "temp_ar"),
    ("TemperaturadoAr_Max", "Temperatura do ar (máx.)", "temp_ar"),
    ("TemperaturadoAr_Min", "Temperatura do ar (mín.)", "temp_ar"),
    ("UmidadedoAr", "Umidade do ar", "umidade"),
    ("UmidadedoAr_Max", "Umidade do ar (máx.)", "umidade"),
    ("UmidadedoAr_Min", "Umidade do ar (mín.)", "umidade"),
    ("PLU_chuvaInst_mm_Tot", "Chuva", "chuva"),
    ("Sensor_PortaACU", "Porta do abrigo", "porta"),
    ("CorrenteMED_Avg", "Corrente", "corrente"),
    ("SerialNumber", "Nº de série", None),
    ("IPAtual", "IP", None),
    ("OperadoraCelular", "Operadora", None),
    ("QualidadeSinal", "Qualidade do sinal", None),
    ("VersaoPrograma", "Versão do programa", None),
]
CEL_POR_NOME = {norm(c[0]): c for c in CEL_CAMPOS}


def le_celular(r: list, nomes):
    """(tensão, chuva, qualidade do sinal, problemas) de uma linha da tabela DualBase.
    Com cabeçalho, acha cada campo pelo nome; sem ele, pela posição (CEL_CAMPOS)."""
    prob, achados = {}, {}
    if nomes and len(nomes) == len(r):
        for i, nome in enumerate(nomes):
            k = norm(nome.split(".")[-1]).rstrip("_")
            c = CEL_POR_NOME.get(k)
            if c:
                achados[c[0]] = r[i]
            elif i >= 2 and not re.search(r"record|codigo|timestamp", nome, re.I):   # coluna nova: tenta pelo nome
                tp = tipo_por_nome(nome)
                checa(prob, nome, tp, r[i])
    else:
        ini = 3 if len(r) > 2 and num(r[1]) is not None else 2   # TIMESTAMP, [RECORD], código
        for j, c in enumerate(CEL_CAMPOS):
            if ini + j < len(r):
                achados[c[0]] = r[ini + j]
        for i in range(ini + len(CEL_CAMPOS), len(r)):              # campos além do conhecido: só NaN
            checa(prob, f"campo {i + 1}", None, r[i])
    for chave, nome, tp in CEL_CAMPOS:
        if tp and chave in achados:
            checa(prob, nome, tp, achados[chave])
    sinal = str(achados.get("QualidadeSinal", "")).replace('"', "").strip() or None
    return val(achados.get("Tensao_Bateria_Min", "")), val(achados.get("PLU_chuvaInst_mm_Tot", "")), sinal, prob


def busca_celular(h, est, erros):
    host = os.environ.get("FTP_HOST") or "webfiles.inema.ba.gov.br"
    usu, sen = os.environ.get("FTP_USUARIO"), os.environ.get("FTP_SENHA")
    try:
        ftp = ftplib.FTP()
        ftp.connect(host, 21, timeout=25)
    except Exception as e:  # noqa
        erros["celular"] = (f"FTP {host} não aceitou a conexão deste servidor ({type(e).__name__}). "
                            "O FTP só aceita conexões do Brasil: rode a parte celular numa máquina no Brasil.")
        return
    if not (usu and sen):
        erros["celular"] = f"faltam as credenciais do FTP (o servidor {host} respondeu; cadastre FTP_USUARIO e FTP_SENHA)"
        ftp.close()
        return
    try:
        ftp.login(usu, sen)
        ftp.set_pasv(True)
        pastas = {norm(p.rsplit("/", 1)[-1]): p for p in ftp.nlst(FTP_PASTA)}
        agora = dt.datetime.now(UTC)
        ini = (agora - dt.timedelta(days=30)).strftime("%y%m%d%H%M")
        marca = h.setdefault("ate_cel", {})          # último arquivo lido de cada estação (AAMMDDHHmm do nome)
        t0, lidos, feitas, faltam = time.time(), 0, 0, []
        # as estações mais atrasadas primeiro; cada rodada tem um limite de tempo e a próxima continua de onde parou
        for e in sorted(est, key=lambda x: marca.get(x["id"], "")):
            pasta = pastas.get(norm(e["id"]))
            if not pasta:
                continue
            if time.time() - t0 > FTP_LIMITE_S:
                faltam.append(e["id"])
                continue
            reg = h["celular"].setdefault(e["id"], {})
            try:
                arqs = ftp.nlst(pasta)
            except ftplib.all_errors:
                continue
            desde = max(ini, marca.get(e["id"], ""))
            if CLIMA is not None:                      # daqui para trás é trabalho de passado_celular
                CLIMA.marcas.setdefault("cel_passado", {}).setdefault(e["id"], desde)
            tocados = set()                            # horas já refeitas nesta rodada (reler um arquivo não soma de novo)
            for n in sorted(arqs, key=lambda x: (ARQ_RE.search(x) or [None, ""])[1]):
                m = ARQ_RE.search(n)
                if not m or m.group(1) < desde:        # relê o último arquivo lido (pode ter crescido)
                    continue
                if time.time() - t0 > FTP_LIMITE_S:
                    faltam.append(e["id"])
                    break
                buf = io.BytesIO()
                for tent in range(3):                  # o arquivo da hora corrente pode estar sendo gravado
                    try:
                        ftp.retrbinary(f"RETR {n if '/' in n else pasta + '/' + n}", buf.write)
                        break
                    except ftplib.error_perm:
                        buf = io.BytesIO(); time.sleep(1.5)
                lidos += 1
                cab = None                             # cabeçalho da tabela Campbell (linha que começa por TIMESTAMP)
                for linha in buf.getvalue().decode("latin-1").splitlines():
                    try:
                        r = next(csv.reader([linha]))
                    except StopIteration:
                        continue
                    if r and r[0].strip().upper() == "TIMESTAMP":
                        cab = [c.strip() for c in r]
                        continue
                    try:
                        quando = dt.datetime.strptime(r[0].strip(), "%Y-%m-%d %H:%M:%S").replace(tzinfo=UTC)
                    except (ValueError, IndexError):
                        continue
                    volt, chuva, sinal, prob = le_celular(r, cab)
                    ao_clima("celular", e["id"], quando, r, cab, num)
                    ao_clima("chuva", "celular", e["id"], quando, chuva)
                    s = slot(quando)
                    v = reg.get(s)
                    if v is None or s not in tocados:  # primeira leitura desta hora nesta rodada: refaz a hora
                        reg[s] = [1, 1, sinal, volt, chuva, prob or None]
                        tocados.add(s)
                    else:                              # várias leituras (10 em 10 min) na mesma hora: soma a chuva
                        v[0] += 1
                        v[2] = sinal or v[2]           # qualidade do sinal: vale a do último registro que a trouxe
                        v[3] = volt if volt is not None else v[3]
                        v[4] = None if (v[4] is None or chuva is None) else round(v[4] + chuva, 2)
                        if prob:
                            v[5] = {**(v[5] or {}), **prob}
                marca[e["id"]] = m.group(1)
            feitas += 1
        log(f"celular: {lidos} arquivos de {feitas} estações em {time.time() - t0:.0f} s; faltaram {len(faltam)}")
        if faltam:
            erros["celular"] = (f"leitura do FTP em andamento: {len(faltam)} estações ainda sem o histórico completo "
                                "(o robô continua na próxima rodada)")
        else:
            h["ate"]["celular"] = slot(agora)
            if CLIMA is not None:                      # só quando a leitura normal está em dia
                try:
                    passado_celular(ftp, est, pastas, ini)
                except Exception as e:  # noqa         # a leitura normal terminou: não é erro da rede
                    log(f"clima: o passado das celulares continua na próxima rodada ({type(e).__name__})")
    except Exception as e:  # noqa                     # só o código: o texto do servidor pode trazer o nome do usuário
        cod = str(e)[:3]
        erros["celular"] = f"FTP: {type(e).__name__}" + (f" {cod}" if cod.isdigit() else "")
    finally:
        try:
            ftp.quit()
        except Exception:  # noqa
            pass


def passado_celular(ftp, est, pastas, ini):
    """Temperatura e umidade dos arquivos já lidos antes de o histórico existir: do mais novo ao mais antigo, até 30 dias,
    um pouco por rodada. CLIMA.marcas["cel_passado"][id] = nome do arquivo mais antigo já lido; "" = terminou."""
    marca, t0, lidos = CLIMA.marcas.setdefault("cel_passado", {}), time.time(), 0
    for e in sorted(est, key=lambda x: marca.get(x["id"], ""), reverse=True):
        pasta, ate = pastas.get(norm(e["id"])), marca.get(e["id"], "")
        if not pasta or not ate or time.time() - t0 > FTP_PASSADO_S:
            continue
        try:
            arqs = [(m.group(1), n) for n in ftp.nlst(pasta) for m in [ARQ_RE.search(n)] if m and ini <= m.group(1) < ate]
        except ftplib.error_perm:
            continue
        for nome, n in sorted(arqs, reverse=True):
            if time.time() - t0 > FTP_PASSADO_S:
                break
            buf = io.BytesIO()
            try:
                ftp.retrbinary(f"RETR {n if '/' in n else pasta + '/' + n}", buf.write)
            except ftplib.error_perm:
                marca[e["id"]] = nome
                continue
            lidos, cab = lidos + 1, None
            for r in csv.reader(buf.getvalue().decode("latin-1").splitlines()):
                if r and r[0].strip().upper() == "TIMESTAMP":
                    cab = [c.strip() for c in r]
                    continue
                try:
                    quando = dt.datetime.strptime(r[0].strip(), "%Y-%m-%d %H:%M:%S").replace(tzinfo=UTC)
                except (ValueError, IndexError):
                    continue
                ao_clima("celular", e["id"], quando, r, cab, num)
            marca[e["id"]] = nome
        else:
            marca[e["id"]] = ""
    if lidos:
        log(f"clima: {lidos} arquivos do passado em {time.time() - t0:.0f} s; faltam {sum(1 for v in marca.values() if v)} estações")


# ---------------- indicadores ----------------
def intervalo(horas_ok: list[str]) -> int:
    """Intervalo de transmissão (h) mais comum entre as horas com mensagem boa."""
    ts = sorted(dt.datetime.strptime(t, "%Y%m%d%H") for t in horas_ok)
    gaps = [round((b - a).total_seconds() / 3600) for a, b in zip(ts, ts[1:])]
    gaps = [g for g in gaps if 1 <= g <= 24]
    if len(gaps) < 5:
        return 1
    return max(set(gaps), key=gaps.count)


def resumo(rede, e, reg, agora):
    horas = sorted(t for t, v in reg.items() if v[1])
    iv = intervalo(horas[-24 * 7:]) if horas else 1
    ult = horas[-1] if horas else None
    ult_dt = dt.datetime.strptime(ult, "%Y%m%d%H").replace(tzinfo=UTC) if ult else None
    atraso = (agora - ult_dt).total_seconds() / 3600 - 1 if ult_dt else None   # o slot é o início da hora

    def pct(h):
        lim = slot(agora - dt.timedelta(hours=h))
        rec = len({t for t in horas if t >= lim})
        esp = max(1, h // iv)
        return round(min(100, 100 * rec / esp))

    def chuva_ok(x):                                   # negativa ou acima do limite/hora é falha do sensor:
        return x is not None and 0 <= x <= FAIXAS["chuva"]["max"]   # fica só na coluna Sensores, fora da soma

    def soma_chuva(h):                                 # soma simples das leituras válidas da própria estação
        lim = slot(agora - dt.timedelta(hours=h))
        xs = [v[4] for t, v in reg.items() if t >= lim and v[1] and chuva_ok(v[4])]
        return round(sum(xs), 1) if xs else None

    lim7, lim24 = slot(agora - dt.timedelta(days=7)), slot(agora - dt.timedelta(hours=24))
    ruins7 = sum(1 for t, v in reg.items() if t >= lim7 and not v[1])
    volts = [(t, v[3]) for t, v in sorted(reg.items()) if v[3] is not None and 5 < v[3] < 20]
    sinais = [(t, v[2]) for t, v in sorted(reg.items()) if v[2] not in (None, "")]   # GOES: dBm; celular: qualidade

    # sensores sem leitura (NaN) ou fora da faixa nos últimos 7 dias: um item por sensor e motivo
    sens = {}
    for t, v in sorted(reg.items()):
        if t < lim7 or not v[1] or len(v) < 6 or not v[5]:
            continue
        for nome, x in v[5].items():
            motivo, valor = x[0], x[1]
            if rede == "goes" and isinstance(valor, str) and BARRAS.match(valor):
                continue                               # registros antigos com "//////" (agora ignorado)
            s = sens.setdefault((nome, motivo), {"sensor": nome, "motivo": motivo, "tipo": x[2] if len(x) > 2 else None,
                                                 "horas7": 0})
            s["horas7"] += 1
            s["valor"], s["ultimo"] = valor, t
    sensores = []
    for s in sens.values():
        s["agora"] = s["ultimo"] >= lim24
        s["ultimo"] = dt.datetime.strptime(s["ultimo"], "%Y%m%d%H").replace(tzinfo=UTC).isoformat().replace("+00:00", "Z")
        sensores.append(s)
    sensores.sort(key=lambda s: (not s["agora"], -s["horas7"]))

    # série diária (hora da Bahia) dos últimos 30 dias: transmissões, menor tensão, horas com sensor com problema
    dias = [(agora.astimezone(FUSO).date() - dt.timedelta(days=k)) for k in range(29, -1, -1)]
    por_dia = {d.isoformat(): [0, None, 0] for d in dias}
    for t, v in reg.items():
        d = dt.datetime.strptime(t, "%Y%m%d%H").replace(tzinfo=UTC).astimezone(FUSO).date().isoformat()
        if d not in por_dia or not v[1]:
            continue
        p = por_dia[d]
        p[0] += 1
        if v[3] is not None and 5 < v[3] < 20:
            p[1] = v[3] if p[1] is None else min(p[1], v[3])
        if len(v) > 5 and v[5]:
            p[2] += 1
    esp_dia = 24 // iv
    serie = {"tx": [min(100, round(100 * por_dia[d.isoformat()][0] / esp_dia)) for d in dias],
             "volt": [por_dia[d.isoformat()][1] for d in dias],
             "sensor": [por_dia[d.isoformat()][2] for d in dias]}
    # série hora a hora das últimas HORAS_H horas (para ver o ciclo da bateria e quando a transmissão falha):
    # volt_h = tensão de cada hora (None se não veio); tx_h = "1"/"0" por hora (mensagem boa ou não)
    hs = [slot(agora - dt.timedelta(hours=k)) for k in range(HORAS_H - 1, -1, -1)]
    serie["volt_h"] = [(lambda v: v[3] if v and v[1] and v[3] is not None and 5 < v[3] < 20 else None)(reg.get(t)) for t in hs]
    serie["tx_h"] = "".join("1" if reg.get(t) and reg[t][1] else "0" for t in hs)

    alertas = []
    if ult_dt is None:
        alertas.append("sem transmissão em 30 dias")
    elif atraso > 24:
        alertas.append("sem transmissão há mais de 24 h")
    elif atraso > 3 * iv:
        alertas.append("transmissão atrasada")
    if ult_dt is not None and pct(24 * 7) < 80:
        alertas.append("menos de 80% das transmissões em 7 dias")
    lim48 = slot(agora - dt.timedelta(hours=48))
    if volts and volts[-1][1] < LIM["bateria_baixa_v"]:
        alertas.append("bateria baixa")
    elif any(x < LIM["bateria_baixa_v"] for t, x in volts if t >= lim48):
        alertas.append("bateria baixou nas últimas 48 h")
    nan = sorted({s["sensor"] for s in sensores if s["agora"] and s["motivo"] == "nan"})
    fora = sorted({s["sensor"] for s in sensores if s["agora"] and s["motivo"] != "nan"})
    if nan:
        alertas.append("sem leitura (NaN): " + ", ".join(nan))
    if fora:
        alertas.append("fora do padrão: " + ", ".join(fora))
    return {
        "rede": rede, "id": e["id"], "cod": e.get("cod"), "nome": e["nome"], "municipio": e["municipio"],
        "tipo": e.get("tipo"), "lat": e.get("lat"), "lon": e.get("lon"),
        "ultima": ult_dt.isoformat().replace("+00:00", "Z") if ult_dt else None,
        "atraso_h": round(atraso, 1) if atraso is not None else None, "intervalo_h": iv,
        "pct24": pct(24) if ult else 0, "pct7": pct(24 * 7) if ult else 0, "pct30": pct(24 * 30) if ult else 0,
        "ruins7": ruins7, "sinal": sinais[-1][1] if sinais else None,
        "sinal_em": dt.datetime.strptime(sinais[-1][0], "%Y%m%d%H").replace(tzinfo=UTC).isoformat().replace("+00:00", "Z") if sinais else None,
        "volt": volts[-1][1] if volts else None,
        "volt_min7": min((x for t, x in volts if t >= lim7), default=None),
        "volt_min48": min((x for t, x in volts if t >= slot(agora - dt.timedelta(hours=48))), default=None),
        "mede_chuva": any(chuva_ok(v[4]) for v in reg.values()),
        "chuva24": soma_chuva(24), "chuva7": soma_chuva(24 * 7), "chuva30": soma_chuva(24 * 30),
        "sensores": sensores, "n_sensor": len(nan) + len(fora), "alertas": alertas, "serie": serie,
    }

def main():
    global CLIMA
    with open(os.path.join(AQUI, "estacoes.json"), encoding="utf-8") as f:
        EST = json.load(f)
    h = carrega_hist()
    pasta = os.path.join(AQUI, "clima")
    try:
        if h.get("clima") and not os.path.exists(os.path.join(pasta, "horas.json")):
            raise FileNotFoundError("o histórico de temperatura já existe, mas não veio do ramo de dados")
        CLIMA = clima.Coletor(pasta, EST, FAIXAS, val, campos, CEL_CAMPOS, norm)
    except Exception as e:  # noqa
        log(f"::warning::clima desligado nesta rodada: {type(e).__name__}: {e}")
    if CLIMA is not None and h.get("clima_falhou", 0) >= 2:   # rodadas seguidas sem gravar: o que foi lido nelas precisa ser relido
        CLIMA.marcas.setdefault("cel_passado", {}).update(h.get("ate_cel", {}))
        if h["clima_falhou"] > 6:
            CLIMA.marcas.pop("goes_passado", None)
            CLIMA.marcas.pop("goes_lotes", None)
        log(f"clima: {h['clima_falhou']} rodadas sem gravar; relendo o que faltou")
    erros, gravou = {}, False
    busca_goes(h, EST["goes"], erros)
    busca_celular(h, EST["celular"], erros)
    poda(h)
    if CLIMA is not None:
        try:
            log("clima:", CLIMA.fecha(dt.datetime.now(UTC)))
            h["clima"], gravou = 1, True
        except Exception as e:  # noqa
            log(f"::warning::clima não gravado nesta rodada: {type(e).__name__}: {e}")
    h["clima_falhou"] = 0 if gravou else h.get("clima_falhou", 0) + 1
    with open(HIST, "w", encoding="utf-8") as f:
        json.dump(h, f, separators=(",", ":"))
    agora = dt.datetime.now(UTC)
    est = [resumo("goes", e, h["goes"].get(e["id"], {}), agora) for e in EST["goes"]]
    est += [resumo("celular", e, h["celular"].get(e["id"], {}), agora) for e in EST["celular"]]
    dias = [(agora.astimezone(FUSO).date() - dt.timedelta(days=k)).isoformat() for k in range(29, -1, -1)]
    ini_h = dt.datetime.strptime(slot(agora - dt.timedelta(hours=HORAS_H - 1)), "%Y%m%d%H").replace(tzinfo=UTC)
    doc = {"gerado_em": agora.astimezone(FUSO).isoformat(timespec="minutes"), "dias": dias, "erros": erros,
           "horas_ini": ini_h.isoformat().replace("+00:00", "Z"), "horas_n": HORAS_H,
           "atualizado_ate": h["ate"], "limites": LIM, "estacoes": est}
    with open(SAIDA, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    log("OK", {"estacoes": len(est), "com_alerta": sum(1 for e in est if e["alertas"]), "erros": erros})


if __name__ == "__main__":
    main()
