"""Desempenho da rede telemétrica do INEMA -> telemetria/status.json (painel de uso interno).

PCDs GOES: mensagens pelo DDS da NOAA (telemetria/dds.py). PCDs celulares (DualBase): arquivos horários no FTP do INEMA.
Guarda um histórico por hora (telemetria/historico.json, ramo dados-telemetria) e a cada rodada só busca o que é novo.

Segredos (variáveis de ambiente, nunca no código): DDS_USUARIO, DDS_SENHA, DDS_HOST (opcional);
FTP_USUARIO, FTP_SENHA, FTP_HOST (opcional). Sem eles a parte correspondente só testa se o servidor responde.
O FTP do INEMA só aceita conexões do Brasil: nos servidores do GitHub (EUA) a parte celular falha com aviso;
para ela, rode este script numa máquina no Brasil (ver README).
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
import dds  # noqa: E402

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
HIST = os.path.join(AQUI, "historico.json")
SAIDA = os.path.join(AQUI, "status.json")
DIAS = 35                      # histórico guardado
UTC = dt.timezone.utc
FUSO = dt.timezone(dt.timedelta(hours=-3))
METEO = {"Meteorológica Hobeco", "Meteorológica Campbell"}
PLUVIO = {"Pluviométrica Campbell"}
FTP_PASTA = "/FTPCONSULTA/PCD-PLU"


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, file=sys.stderr, flush=True)


def norm(s):
    s = unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().upper()
    return re.sub(r"[^A-Z0-9]", "", s)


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


def le_goes(m: dds.Mensagem, tipo: str):
    """(tensão V, chuva mm) de uma mensagem; None onde o formato não é conhecido."""
    f = campos(m.dados.decode("ascii", "replace"))
    if tipo in METEO and len(f) >= 7:
        return num(f[3]), num(f[6])                  # ID DDMMAAAA HHMMSS VOLT TINT UINT PRECIP ...
    if tipo in PLUVIO and len(f) >= 9 and len(f) % 9 == 0:
        blocos = [f[i:i + 9] for i in range(0, len(f), 9)]   # 15 min cada: VOLT TINT PRECIP ...
        ch = [num(b[2]) for b in blocos]
        return num(blocos[-1][0]), (None if any(c is None for c in ch) else round(sum(ch), 2))
    return None, None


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


def junta(reg: dict, t: str, bom: bool, sinal, volt, chuva):
    """Um registro por hora: [nº de mensagens, boa (0/1), sinal, tensão, chuva]. Mensagens repetidas na mesma hora
    (retransmissões, duplicadas) não somam chuva de novo: vale a primeira boa."""
    v = reg.get(t)
    if v is None:
        reg[t] = [1, int(bom), sinal, volt, chuva]
        return
    v[0] += 1
    if bom and not v[1]:
        reg[t] = [v[0], 1, sinal, volt, chuva]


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
            volt, chuva = le_goes(m, tipos[m.endereco])
            junta(h["goes"].setdefault(m.endereco, {}), slot(m.hora), m.falha in "G?", m.sinal, volt, chuva)
        total += len(msgs)
        log(f"  lote {i // 20 + 1}: {len(msgs)} mensagens")
    log(f"GOES: {total} mensagens")
    if not incompleto:
        h["ate"]["goes"] = slot(agora)


# ---------------- celulares / FTP ----------------
ARQ_RE = re.compile(r"_TABELA_(\d{10})\.txt$", re.I)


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
        ult = h["ate"].get("celular")
        desde = (dt.datetime.strptime(ult, "%Y%m%d%H").replace(tzinfo=UTC) - dt.timedelta(hours=3)) if ult \
            else agora - dt.timedelta(days=30)
        lidos = 0
        for e in est:
            pasta = pastas.get(norm(e["id"]))
            if not pasta:
                continue
            reg = h["celular"].setdefault(e["id"], {})
            try:
                nomes = ftp.nlst(pasta)
            except ftplib.all_errors:
                continue
            for n in sorted(nomes):
                m = ARQ_RE.search(n)
                if not m:
                    continue
                # o nome traz AAMMDDHHmm (pode estar em hora local); margem de 4 h para não perder arquivo
                t = dt.datetime.strptime(m.group(1), "%y%m%d%H%M").replace(tzinfo=UTC)
                if t < desde - dt.timedelta(hours=4):
                    continue
                buf = io.BytesIO()
                for tent in range(3):            # o arquivo da hora corrente pode estar sendo gravado
                    try:
                        ftp.retrbinary(f"RETR {n if '/' in n else pasta + '/' + n}", buf.write)
                        break
                    except ftplib.error_perm:
                        buf = io.BytesIO(); time.sleep(1.5)
                lidos += 1
                for linha in buf.getvalue().decode("latin-1").splitlines():
                    try:
                        r = next(csv.reader([linha]))
                        quando = dt.datetime.strptime(r[0].strip(), "%Y-%m-%d %H:%M:%S").replace(tzinfo=UTC)
                    except (StopIteration, ValueError, IndexError):
                        continue
                    volt, chuva = (num(r[2]) if len(r) > 2 else None), (num(r[11]) if len(r) > 11 else None)
                    s = slot(quando)
                    v = reg.get(s)
                    if v is None:
                        reg[s] = [1, 1, None, volt, chuva]
                    else:                          # várias leituras (10 em 10 min) na mesma hora: soma a chuva
                        v[0] += 1
                        v[3] = volt if volt is not None else v[3]
                        v[4] = None if (v[4] is None or chuva is None) else round(v[4] + chuva, 2)
        h["ate"]["celular"] = slot(agora)
        log(f"celular: {lidos} arquivos lidos")
    except Exception as e:  # noqa
        erros["celular"] = f"FTP: {type(e).__name__}: {e}"[:300]
    finally:
        try:
            ftp.quit()
        except Exception:  # noqa
            pass


# ---------------- indicadores ----------------
def chirps_por_municipio():
    """Chuva diária do CHIRPS por município (dados-chuva/chuva/diario.json), para comparar com os pluviômetros."""
    try:
        with open(os.path.join(RAIZ, "chuva", "diario.json"), encoding="utf-8") as f:
            d = json.load(f)
    except (OSError, ValueError):
        return None
    d0 = dt.date.fromisoformat(d["inicio"])
    datas = [(d0 + dt.timedelta(days=j)).isoformat() for j in range(len(d["tipo"]))]
    return {"datas": datas, "mun": {norm(n): d["v"][i] for i, n in enumerate(d["mun"])}}


def intervalo(horas_ok: list[str]) -> int:
    """Intervalo de transmissão (h) mais comum entre as horas com mensagem boa."""
    ts = sorted(dt.datetime.strptime(t, "%Y%m%d%H") for t in horas_ok)
    gaps = [round((b - a).total_seconds() / 3600) for a, b in zip(ts, ts[1:])]
    gaps = [g for g in gaps if 1 <= g <= 24]
    if len(gaps) < 5:
        return 1
    return max(set(gaps), key=gaps.count)


def resumo(rede, e, reg, agora, ch):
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

    def soma_chuva(h):
        lim = slot(agora - dt.timedelta(hours=h))
        xs = [v[4] for t, v in reg.items() if t >= lim and v[1] and v[4] is not None]
        return round(sum(xs), 1) if xs else None

    ruins7 = sum(1 for t, v in reg.items() if t >= slot(agora - dt.timedelta(days=7)) and not v[1])
    volts = [(t, v[3]) for t, v in sorted(reg.items()) if v[3] is not None and 5 < v[3] < 20]
    sinais = [v[2] for t, v in sorted(reg.items()) if v[2] is not None]
    chuva_hs = [t for t, v in reg.items() if v[1] and (v[4] or 0) > 0]
    # série diária (hora da Bahia) dos últimos 30 dias
    dias = [(agora.astimezone(FUSO).date() - dt.timedelta(days=k)) for k in range(29, -1, -1)]
    por_dia = {d.isoformat(): [0, None, None] for d in dias}       # [horas com msg boa, chuva, tensão mínima]
    for t, v in reg.items():
        d = dt.datetime.strptime(t, "%Y%m%d%H").replace(tzinfo=UTC).astimezone(FUSO).date().isoformat()
        if d not in por_dia or not v[1]:
            continue
        p = por_dia[d]
        p[0] += 1
        if v[4] is not None:
            p[1] = round((p[1] or 0) + v[4], 1)
        if v[3] is not None and 5 < v[3] < 20:
            p[2] = v[3] if p[2] is None else min(p[2], v[3])
    esp_dia = 24 // iv
    serie = {"tx": [min(100, round(100 * por_dia[d.isoformat()][0] / esp_dia)) for d in dias],
             "chuva": [por_dia[d.isoformat()][1] for d in dias],
             "volt": [por_dia[d.isoformat()][2] for d in dias]}

    alertas = []
    if ult_dt is None:
        alertas.append("sem transmissão em 30 dias")
    elif atraso > 24:
        alertas.append("sem transmissão há mais de 24 h")
    elif atraso > 3 * iv:
        alertas.append("transmissão atrasada")
    if ult_dt is not None and pct(24 * 7) < 80:
        alertas.append("menos de 80% das transmissões em 7 dias")
    if volts and volts[-1][1] < 11.8:
        alertas.append("bateria baixa")
    # pluviômetro suspeito: CHIRPS do município com bastante chuva nos 15 dias e a estação transmitindo sem registrar chuva
    suspeita = None
    tem_chuva = any(v[4] is not None for v in reg.values())
    if ch and tem_chuva:
        serie_m = ch["mun"].get(norm(e["municipio"]))
        if serie_m:
            fim = dt.date.fromisoformat(ch["datas"][-1])
            jan = [(fim - dt.timedelta(days=k)).isoformat() for k in range(15)]
            sat = sum((serie_m[ch["datas"].index(d)] or 0) for d in jan if d in ch["datas"])
            est_mm, cobertas = 0.0, 0
            for d in jan:
                for hh in range(24):
                    t = (dt.datetime.fromisoformat(d) + dt.timedelta(hours=hh + 3)).strftime("%Y%m%d%H")
                    v = reg.get(t)
                    if v and v[1]:
                        cobertas += 1
                        est_mm += v[4] or 0
            if cobertas >= 0.8 * 15 * 24 / iv and sat >= 20 and est_mm < 0.1 * sat:
                suspeita = {"satelite_mm": round(sat), "estacao_mm": round(est_mm, 1), "ate": ch["datas"][-1]}
                alertas.append("pluviômetro suspeito (satélite viu chuva, estação não)")
    return {
        "rede": rede, "id": e["id"], "cod": e.get("cod"), "nome": e["nome"], "municipio": e["municipio"],
        "tipo": e.get("tipo"), "lat": e.get("lat"), "lon": e.get("lon"),
        "ultima": ult_dt.isoformat().replace("+00:00", "Z") if ult_dt else None,
        "atraso_h": round(atraso, 1) if atraso is not None else None, "intervalo_h": iv,
        "pct24": pct(24) if ult else 0, "pct7": pct(24 * 7) if ult else 0, "pct30": pct(24 * 30) if ult else 0,
        "ruins7": ruins7, "sinal": sinais[-1] if sinais else None,
        "volt": volts[-1][1] if volts else None, "volt_min7": min((x for t, x in volts if t >= slot(agora - dt.timedelta(days=7))), default=None),
        "mede_chuva": tem_chuva, "chuva24": soma_chuva(24), "chuva7": soma_chuva(24 * 7), "chuva30": soma_chuva(24 * 30),
        "ultima_chuva": (dt.datetime.strptime(max(chuva_hs), "%Y%m%d%H").replace(tzinfo=UTC).isoformat().replace("+00:00", "Z")
                         if chuva_hs else None),
        "suspeita": suspeita, "alertas": alertas, "serie": serie,
    }


def main():
    with open(os.path.join(AQUI, "estacoes.json"), encoding="utf-8") as f:
        EST = json.load(f)
    h = carrega_hist()
    erros = {}
    busca_goes(h, EST["goes"], erros)
    busca_celular(h, EST["celular"], erros)
    poda(h)
    with open(HIST, "w", encoding="utf-8") as f:
        json.dump(h, f, separators=(",", ":"))
    agora = dt.datetime.now(UTC)
    ch = chirps_por_municipio()
    est = [resumo("goes", e, h["goes"].get(e["id"], {}), agora, ch) for e in EST["goes"]]
    est += [resumo("celular", e, h["celular"].get(e["id"], {}), agora, ch) for e in EST["celular"]]
    dias = [(agora.astimezone(FUSO).date() - dt.timedelta(days=k)).isoformat() for k in range(29, -1, -1)]
    doc = {"gerado_em": agora.astimezone(FUSO).isoformat(timespec="minutes"), "dias": dias, "erros": erros,
           "atualizado_ate": h["ate"], "chirps_ate": ch["datas"][-1] if ch else None, "estacoes": est}
    with open(SAIDA, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    log("OK", {"estacoes": len(est), "com_alerta": sum(1 for e in est if e["alertas"]), "erros": erros})


if __name__ == "__main__":
    main()
