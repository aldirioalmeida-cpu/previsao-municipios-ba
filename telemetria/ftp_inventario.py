"""Inventário do FTP do INEMA (só leitura): que pastas e arquivos existem, desde quando, em que formato e a que velocidade baixam.

Serve para planejar a busca do passado de temperatura e umidade das estações celulares. Não grava nada: o resultado sai no log.
O log do GitHub é público: nenhuma linha mostra usuário, senha, IP, nº de série ou operadora. Segredos: FTP_USUARIO, FTP_SENHA, FTP_HOST.
"""
from __future__ import annotations

import collections
import ftplib
import io
import os
import re
import sys
import threading
import time

RAIZES = ["/FTPCONSULTA", "/FTPCONSULTA/PCD-PLU"]
PASTA = "/FTPCONSULTA/PCD-PLU"
DATA_RE = re.compile(r"_(\d{10})\.\w+$")
IP_RE = re.compile(r"\d{1,3}(\.\d{1,3}){3}")


def conecta():
    f = ftplib.FTP()
    f.connect(os.environ.get("FTP_HOST") or "webfiles.inema.ba.gov.br", 21, timeout=40)
    f.login(os.environ["FTP_USUARIO"], os.environ["FTP_SENHA"])
    f.set_pasv(True)
    return f


def nome(n):
    return n.rsplit("/", 1)[-1]


def molde(n, cod):
    """IT-PR-04_TABELA_2611010000.txt -> <cod>_TABELA_9999999999.txt"""
    return re.sub(r"\d", "9", nome(n).replace(cod, "<cod>"))


def le(f, caminho):
    b = io.BytesIO()
    f.retrbinary("RETR " + caminho, b.write)
    return b.getvalue()


def mostra(txt):
    """Primeiras linhas, só os 14 primeiros campos (sem nº de série, IP e operadora, que vêm depois)."""
    for l in txt.decode("latin-1").splitlines()[:3]:
        c = l.split(",")
        print(f"      [{len(c)} campos] " + IP_RE.sub("IP", ",".join(c[:14])))


def velocidade(arqs, n):
    fila, feitos, falhas, tam, trava = list(arqs), [0], [0], [0], threading.Lock()

    def trabalha():
        try:
            f = conecta()
        except Exception as e:  # noqa
            with trava:
                falhas[0] += 1
            print(f"      conexão recusada ({type(e).__name__})")
            return
        while True:
            with trava:
                if not fila:
                    break
                a = fila.pop()
            try:
                b = le(f, a)
                with trava:
                    feitos[0] += 1
                    tam[0] += len(b)
            except Exception:  # noqa
                with trava:
                    falhas[0] += 1
        try:
            f.quit()
        except Exception:  # noqa
            pass

    t0 = time.time()
    ts = [threading.Thread(target=trabalha) for _ in range(n)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    s = time.time() - t0
    print(f"  {n:2d} conexões: {feitos[0]} arquivos em {s:.1f} s = {feitos[0] / s:.1f}/s, {tam[0] / 1024:.0f} KB, {falhas[0]} falhas", flush=True)


def main():
    try:
        f = conecta()
    except Exception as e:  # noqa
        sys.exit(f"não conectou: {type(e).__name__}")                        # sem o texto: pode trazer o usuário
    print("== pastas")
    for r in RAIZES[:1]:
        try:
            for p in sorted(f.nlst(r)):
                print("  ", p)
        except ftplib.all_errors as e:
            print("  ", r, type(e).__name__)
    print("== estações")
    total, porano, prova = 0, collections.Counter(), []
    for p in sorted(f.nlst(PASTA)):
        p = p if "/" in p else PASTA + "/" + p
        cod, t0 = nome(p), time.time()
        try:
            arqs = f.nlst(p)
        except ftplib.all_errors as e:
            print(f"  {cod}: não listou ({type(e).__name__})")
            if not isinstance(e, ftplib.error_perm):
                f = conecta()
            continue
        arqs = [a if "/" in a else p + "/" + a for a in arqs]
        dat = sorted((m.group(1), a) for a in arqs for m in [DATA_RE.search(a)] if m)
        anos = collections.Counter("20" + d[:2] for d, _ in dat)
        porano.update(anos)
        total += len(arqs)
        print(f"  {cod}: {len(arqs)} arquivos em {time.time() - t0:.1f} s; {dat[0][0] if dat else '-'} a {dat[-1][0] if dat else '-'}; "
              + " ".join(f"{a}:{n}" for a, n in sorted(anos.items())), flush=True)
        mol = collections.Counter(molde(a, cod) for a in arqs)
        if len(mol) > 1 or not dat:
            print("     nomes:", dict(mol.most_common(8)))
            outros = [a for a in arqs if not DATA_RE.search(a)]
            if outros:
                print("     sem data no nome:", [nome(a) for a in outros[:6]])
        if dat:                                                               # um arquivo por ano: o formato pode ter mudado
            visto = set()
            for d, a in dat:
                if d[:2] not in visto:
                    visto.add(d[:2])
                    try:
                        b = le(f, a)
                        print(f"    {nome(a)} {len(b)} bytes")
                        mostra(b)
                    except ftplib.all_errors as e:
                        print(f"    {nome(a)}: {type(e).__name__}")
            if len(dat) > len(prova):
                prova = [a for _, a in dat]
    print("== total", total, dict(sorted(porano.items())))
    try:
        f.quit()
    except Exception:  # noqa
        pass
    print("== velocidade")
    for i, n in enumerate((1, 4, 8)):
        velocidade(prova[i * 240:(i + 1) * 240][: 40 if n == 1 else 240], n)


if __name__ == "__main__":
    main()
