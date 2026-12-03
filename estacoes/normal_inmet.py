"""
Normal climatológica mensal do INMET interpolada para a Bahia (grades Surfer 7 enviadas pela Meteorologia do INEMA,
uma por mês, em estacoes/normal_inmet/Climatologia_<Mês>.grd). Substitui a normal CHIRPS no painel "Chuva nas estações".

normais(pasta) -> função f(lon, lat) que devolve as 12 normais (mm) no ponto, ou None se faltar algum mês.
O valor é o da célula que contém o ponto; fora da grade (estações na divisa) usa a célula válida mais próxima até
~0,15°. Valores negativos da interpolação viram 0.
"""
import os, struct
import numpy as np

MESES = ["Janeiro", "Fevereiro", "Marco", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro",
         "Novembro", "Dezembro"]


def le_grd(arq):
    b = open(arq, "rb").read()
    p, g, z = 0, None, None
    while p < len(b):
        tag, n = struct.unpack_from("<4sI", b, p); p += 8
        if tag == b"GRID":
            nr, nc = struct.unpack_from("<ii", b, p)
            x0, y0, dx, dy, _zmin, _zmax, _rot, blank = struct.unpack_from("<8d", b, p + 8)
            g = dict(nr=nr, nc=nc, x0=x0, y0=y0, dx=dx, dy=dy, blank=blank)
        elif tag == b"DATA":
            z = np.frombuffer(b, "<f8", g["nr"] * g["nc"], p).reshape(g["nr"], g["nc"]).copy()
            z[z >= g["blank"] * 0.999] = np.nan
        p += n
    return g, z


def normais(pasta):
    grades = []
    for m in MESES:
        arq = os.path.join(pasta, f"Climatologia_{m}.grd")
        if not os.path.exists(arq):
            return None
        grades.append(le_grd(arq))
    g = grades[0][0]
    Z = np.stack([np.clip(z, 0, None) for _, z in grades])          # 12 × linhas × colunas
    valido = np.all(np.isfinite(Z), axis=0)
    ii, jj = np.nonzero(valido)
    raio = int(round(0.15 / g["dx"]))

    def no_ponto(lon, lat):
        j = int(round((lon - g["x0"]) / g["dx"])); i = int(round((lat - g["y0"]) / g["dy"]))
        if 0 <= i < g["nr"] and 0 <= j < g["nc"] and valido[i, j]:
            a, b = i, j
        else:
            d = (ii - i) ** 2 + (jj - j) ** 2; k = int(np.argmin(d))
            if d[k] > raio ** 2:
                return None
            a, b = ii[k], jj[k]
        return [round(float(v), 1) for v in Z[:, a, b]]
    return no_ponto
