"""Passado de temperatura e umidade das estações celulares (2017 em diante), dos arquivos horários do FTP do INEMA.

São uns 1,25 milhão de arquivos pequenos: baixa com várias conexões, um pouco por rodada, e continua de onde parou. A chuva não é
lida (decisão do INEMA, 26/12/2026: vale a do SEIA). Este programa só junta as leituras por hora; o resumo do dia, sem os valores
suspeitos, é feito por telemetria/passado_dia.py.

Saídas (ramo dados-ftp):
  telemetria/passado/estado.json        o que já foi lido: {pasta: {"meses": [AAMM...], "arquivos": n, "faltou": n, "codigos": {...}}}
  telemetria/passado/hora/<COD>.csv.gz  uma linha por hora: AAAAMMDDHH (relógio da estação, fim da hora), formato, leituras,
                                        temperatura do ar (n, média, máx., mín.), umidade do ar (idem), par interno (n, temp., umid.)
Formatos: A = TAB30m (2017 e 2018, valor a cada 30 min, sem máx. e mín.); B = TABELA (10 min).
No A, os dois pares de temperatura e umidade vêm sem nome; aqui o primeiro é tratado como o do ar e o segundo como o interno.

Uma rodada termina sozinha antes de :25 e de :55, para não atrasar os robôs que dividem o servidor (rede telemétrica e SEIA).
O log do GitHub é público: nada de usuário, senha, IP, nº de série ou operadora. Segredos: FTP_USUARIO, FTP_SENHA, FTP_HOST.
"""
from __future__ import annotations

import collections
import concurrent.futures as cf
import csv
import datetime as dt
import ftplib
import gzip
import io
import json
import os
import re
import sys
import threading
import time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from clima import UR_PISO  # noqa: E402

PASTA = "/FTPCONSULTA/PCD-PLU"
SAIDA = os.path.join(AQUI, "passado")
CONEXOES = int(os.environ.get("FTP_CONEXOES", "16"))
LOTE = 3000                                    # arquivos por vez: menos que isto, as conexões ficam paradas à espera do último
NOME_RE = re.compile(r"_(TABELA|TAB30m)_(\d{10})\.txt$", re.I)
PARADAS = (25, 55)                             # minutos em que outro robô vai precisar do servidor
NAN_RE = re.compile(r"^[-+]?(NAN|INF|INFINITY)$|^-?9{4,6}(\.0+)?$|^[/*?]*$", re.I)
CAB = "hora,formato,leituras,n_t,t,t_max,t_min,n_ur,ur,ur_max,ur_min,n_int,t_int,ur_int"
local = threading.local()


def prazo(agora: dt.datetime) -> float:
    """Segundos até a próxima parada, já com a folga de publicar."""
    m = agora.minute + agora.second / 60
    if any(p <= m < p + 3 for p in PARADAS):                                 # o outro robô está para começar (chamado aos :27 e :57)
        return 0
    return min((p - m) % 60 for p in PARADAS) * 60 - 100


def conecta():
    f = ftplib.FTP()
    f.connect(os.environ.get("FTP_HOST") or "webfiles.inema.ba.gov.br", 21, timeout=40)
    f.login(os.environ["FTP_USUARIO"], os.environ["FTP_SENHA"])
    f.set_pasv(True)
    return f


def baixa(caminho: str, fim: float):
    """Conteúdo do arquivo; None = o servidor diz que não existe; False = não deu nesta rodada."""
    for t in range(3):
        if time.time() > fim:
            return False
        try:
            if getattr(local, "f", None) is None:
                local.f = conecta()
            b = io.BytesIO()
            local.f.retrbinary("RETR " + caminho, b.write)
            return b.getvalue()
        except ftplib.error_perm as e:
            if str(e)[:3] == "550":
                return None
            local.f = None
        except Exception:  # noqa
            local.f = None
        time.sleep(1 + 2 * t)
    return False


# ---------------- leitura ----------------
def val(x):
    x = x.replace('"', "").strip()
    if NAN_RE.match(x):
        return None
    try:
        return float(x)
    except ValueError:
        return None


def t_ok(v):
    return v if v is not None and 0 < v <= 45 else None


def u_ok(v):
    return v if v is not None and UR_PISO <= v <= 100 else None


def trio(m, mx, mn, ok, lim):
    """(média, máx., mín.) coerentes dos 10 minutos; None quando a leitura não serve. Mesmas regras de clima.py."""
    a, b, c = ok(m), ok(mx), ok(mn)
    if ok is u_ok and c is None and mn is not None:
        return None                                                          # a mínima caiu a ~0: o registro todo é suspeito
    if a is None and b is not None and c is not None:
        a = (b + c) / 2
    if a is None:
        return None
    b, c = a if b is None else b, a if c is None else c
    if not (c - .15 <= a <= b + .15) or b - c > lim:
        return None
    return a, max(a, b), min(a, c)


def linha(r, tipo):
    """(formato, trio da temperatura, trio da umidade, temperatura interna, umidade interna, código escrito na linha)"""
    if tipo == "TAB30M":
        i = 2 + max(0, len(r) - 9)                                           # versão com um campo a mais logo depois da chuva
        v = [val(x) for x in r[i:i + 4]] + [None] * 4
        t, u = trio(v[0], None, None, t_ok, 12), trio(v[1], None, None, u_ok, 60)
        return "A", t, u, t_ok(v[2]), u_ok(v[3]), None
    i = 3 if val(r[1]) is not None else 2                                    # TIMESTAMP, [RECORD], código, bateria...
    v = [val(x) for x in r[i + 1:i + 9]] + [None] * 8
    return "B", trio(v[2], v[3], v[4], t_ok, 12), trio(v[5], v[6], v[7], u_ok, 60), t_ok(v[0]), u_ok(v[1]), r[i - 1].strip()


def soma(textos, agora, codigos):
    """[(tipo, bytes)] -> {hora: registro}. A mesma leitura pode vir em dois arquivos: vale uma vez."""
    vistos = {}
    for tipo, b in textos:
        for r in csv.reader(io.StringIO(b.decode("latin-1").replace("\0", ""))):
            if len(r) < 6:
                continue
            try:
                q = dt.datetime.strptime(r[0].strip(), "%Y-%m-%d %H:%M:%S")
                x = linha(r, tipo)
            except (ValueError, IndexError):
                continue
            if not dt.datetime(2017, 1, 1) <= q <= agora + dt.timedelta(hours=1):       # relógio errado
                continue
            if x[5]:
                codigos[x[5]] += 1
            vistos[q] = x
    H = {}
    for q, (f, t, u, ti, ui, _) in vistos.items():
        h = q.replace(minute=0, second=0)
        s = (h if q == h else h + dt.timedelta(hours=1)).strftime("%Y%m%d%H")
        r = H.setdefault(s, [f, 0, [], [], [], []])
        r[1] += 1
        for i, z in ((2, t), (3, u), (4, ti), (5, ui)):
            if z is not None:
                r[i].append(z)
    out, md = {}, lambda v: round(sum(v) / len(v), 2)
    for s, (f, n, T, U, I, J) in H.items():
        o = [f, n]
        for v in (T, U):
            o += [len(v), md([x[0] for x in v]), round(max(x[1] for x in v), 2), round(min(x[2] for x in v), 2)] if v else [0, "", "", ""]
        out[s] = [str(x) for x in o + [len(I), md(I) if I else "", md(J) if J else ""]]
    return out


def le_horas(cod):
    p = os.path.join(SAIDA, "hora", cod + ".csv.gz")
    if not os.path.exists(p):
        return {}
    with gzip.open(p, "rt", encoding="utf-8") as f:
        return {l.split(",", 1)[0]: l.rstrip("\n").split(",")[1:] for l in f if l[0].isdigit()}


def grava_horas(cod, H):
    p = os.path.join(SAIDA, "hora", cod + ".csv.gz")
    os.makedirs(os.path.dirname(p), exist_ok=True)
    txt = CAB + "\n" + "".join(f"{s},{','.join(r)}\n" for s, r in sorted(H.items()))
    with open(p + ".tmp", "wb") as f, gzip.GzipFile("", "wb", 9, f, mtime=0) as z:       # sem a hora: igual se nada mudou
        z.write(txt.encode())
    os.replace(p + ".tmp", p)


def melhor(a, b):
    """Hora que apareceu em dois meses de arquivos (virada do mês, envio atrasado): fica a que tem mais leituras."""
    return b if a is None or int(b[1]) >= int(a[1]) else a


# ---------------- rodada ----------------
def main():
    agora = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    sobra = float(os.environ.get("FTP_SEGUNDOS") or prazo(agora))
    if sobra < 150:
        print(f"passado: outro robô vai usar o servidor daqui a pouco ({sobra:.0f} s); fica para a próxima rodada")
        return
    fim = time.time() + sobra
    p_est = os.path.join(SAIDA, "estado.json")
    estado = {"pastas": {}}
    if os.path.exists(p_est):
        with open(p_est, encoding="utf-8") as f:
            estado = json.load(f)
    if estado.get("terminou"):
        print("passado: já terminou")
        return
    P, t0, total, mudou = estado["pastas"], time.time(), 0, {}
    try:
        f = conecta()
        pastas = sorted({n.rsplit("/", 1)[-1] for n in f.nlst(PASTA)})
    except Exception as e:  # noqa
        sys.exit(f"não conectou: {type(e).__name__} {str(e)[:3] if str(e)[:3].isdigit() else ''}")      # o texto pode trazer o usuário
    lista, pend, i = [], [], 0                                               # pend: [(pasta, AAMM, [(tipo, caminho)])]
    abertas = [c for c in pastas if not P.get(c, {}).get("fim")]
    falhou = 0

    def enche():
        """Lista as próximas pastas até ter um lote de arquivos."""
        nonlocal i, f
        while i < len(abertas) and sum(len(x[2]) for x in pend) < LOTE and time.time() < fim:
            c, i = abertas[i], i + 1
            try:
                arqs = f.nlst(f"{PASTA}/{c}")
            except ftplib.error_perm:
                arqs = []
            except Exception:  # noqa
                f = conecta()
                arqs = f.nlst(f"{PASTA}/{c}")
            e = P.setdefault(c, {"meses": [], "arquivos": 0, "faltou": 0, "codigos": {}})
            por = {}
            for n in arqs:
                m = NOME_RE.search(n)
                if m:
                    por.setdefault(m.group(2)[:4], []).append((m.group(1).upper(), f"{PASTA}/{c}/" + n.rsplit("/", 1)[-1]))
            e["no_servidor"] = sum(map(len, por.values()))
            falta = [m for m in sorted(por) if m not in e["meses"]]
            if not falta:
                e["fim"] = True
            pend.extend((c, m, por[m]) for m in falta)

    with cf.ThreadPoolExecutor(CONEXOES) as ex:
        while time.time() < fim:
            enche()
            if not pend:
                break
            lote, n = [], 0
            while pend and n < LOTE:
                lote.append(pend.pop(0))
                n += len(lote[-1][2])
            fut = [[(t, ex.submit(baixa, a, fim)) for t, a in arqs] for _, _, arqs in lote]
            for (c, m, arqs), fs in zip(lote, fut):
                r = [(t, x.result()) for t, x in fs]
                if any(b is False for _, b in r):                            # acabou o tempo ou o servidor falhou: o mês fica para a próxima
                    falhou += 1
                    continue
                e = P[c]
                cods = collections.Counter(e["codigos"])
                novo = soma([(t, b) for t, b in r if b], agora, cods)
                H = mudou.setdefault(c, None) or le_horas(c)
                for s, x in novo.items():
                    H[s] = melhor(H.get(s), x)
                mudou[c] = H
                e["codigos"] = dict(cods.most_common(8))
                e["meses"] = sorted(e["meses"] + [m])
                e["faltou"] += sum(b is None for _, b in r)
                e["arquivos"] += len(arqs)
                total += len(arqs)
            for c in {x[0] for x in lote}:
                if P[c]["arquivos"] >= P[c]["no_servidor"]:
                    P[c]["fim"] = True
            if falhou > 40:
                break
    for c, H in mudou.items():
        grava_horas(c, H)
    s = time.time() - t0
    estado["terminou"] = i >= len(abertas) and all(P[c].get("fim") for c in pastas)
    estado["lidos"] = sum(e["arquivos"] for e in P.values())
    os.makedirs(SAIDA, exist_ok=True)
    with open(p_est, "w", encoding="utf-8") as g:
        json.dump(estado, g, ensure_ascii=False, indent=1)
    print(f"passado: {total} arquivos em {s:.0f} s ({total / max(s, 1):.0f}/s), {falhou} meses adiados; {estado['lidos']} no total; "
          f"pastas prontas: {sum(bool(e.get('fim')) for e in P.values())} de {len(pastas)}" + ("; TERMINOU" if estado["terminou"] else ""))


if __name__ == "__main__":
    main()
