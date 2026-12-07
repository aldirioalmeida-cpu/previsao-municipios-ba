"""Leitura parcial de arquivos netCDF-3 (clássico/64-bit offset) por HTTP Range: lê só o cabeçalho
e as fatias (linhas de latitude) que interessam, sem baixar o arquivo inteiro."""
import struct, time, numpy as np, requests

TIPOS = {1: ("b", 1), 2: ("c", 1), 3: (">i2", 2), 4: (">i4", 4), 5: (">f4", 4), 6: (">f8", 8)}
S = requests.Session()
S.headers["User-Agent"] = "INEMA-tendencia-climatica/1.0"


class SemRange(IOError):
    pass


def _get(url, a, b, tent=4):
    for i in range(tent):
        try:
            r = S.get(url, headers={"Range": "bytes=%d-%d" % (a, b - 1)}, timeout=120, stream=True)
            if r.status_code == 206:
                c = r.content
                if len(c) >= b - a:
                    return c[:b - a]
                raise IOError("resposta curta (%d de %d bytes)" % (len(c), b - a))
            if r.status_code == 200:  # servidor ignorou o Range: não baixa o arquivo inteiro sem querer
                r.close()
                raise SemRange("o servidor ignorou o pedido parcial (Range): " + url)
            raise IOError("HTTP %s" % r.status_code)
        except SemRange:
            raise
        except Exception:
            if i == tent - 1:
                raise
            time.sleep(3 * 2 ** i)  # espera crescente: 3, 6, 12 s
    return None


class _Leitor:
    """Lê o cabeçalho sob demanda, buscando mais bytes quando o cabeçalho for maior que o pedaço inicial."""
    def __init__(self, url, cab):
        self.url, self.h, self.p = url, _get(url, 0, cab), 0

    def _garante(self, n):
        while self.p + n > len(self.h):
            novo = _get(self.url, len(self.h), len(self.h) * 2)
            if not novo:
                raise IOError("cabeçalho incompleto")
            self.h += novo

    def bytes(self, n):
        self._garante(n); b = self.h[self.p:self.p + n]; self.p += n; return b

    def i4(self):
        return struct.unpack(">i", self.bytes(4))[0]

    def i8(self):
        return struct.unpack(">q", self.bytes(8))[0]


class Arq:
    def __init__(self, url, cab=16384):
        self.url = url
        L = _Leitor(url, cab)
        mag = L.bytes(4)
        if mag[:3] != b"CDF":
            raise IOError("não é netCDF-3: " + url)
        self.ver = mag[3]
        if self.ver not in (1, 2):
            raise IOError("versão de netCDF não suportada (%d): %s" % (self.ver, url))

        def nome():
            n = L.i4(); s = L.bytes((n + 3) // 4 * 4)[:n].decode("latin-1"); return s

        def attrs():
            L.i4(); n = L.i4(); out = {}
            for _ in range(n):
                k = nome(); t = L.i4(); m = L.i4(); tp, sz = TIPOS[t]
                raw = L.bytes((m * sz + 3) // 4 * 4)[:m * sz]
                out[k] = raw.decode("latin-1") if t == 2 else np.frombuffer(raw, tp)
            return out

        self.nrec = L.i4()
        L.i4(); n = L.i4(); self.dims = []
        for _ in range(n):
            self.dims.append((nome(), L.i4()))
        self.attrs = attrs()
        L.i4(); n = L.i4(); self.vars = {}
        for _ in range(n):
            nm = nome(); nd = L.i4(); ids = [L.i4() for _ in range(nd)]; at = attrs(); t = L.i4(); vs = L.i4()
            off = L.i8() if self.ver == 2 else L.i4()
            shp = [self.dims[i][1] for i in ids]
            self.vars[nm] = dict(dims=[self.dims[i][0] for i in ids], shape=shp, tipo=TIPOS[t][0], tam=TIPOS[t][1],
                                 off=off, attrs=at, vsize=vs, rec=(len(shp) > 0 and shp[0] == 0))
        # tamanho de um registro = soma dos vsize (já alinhados a 4 bytes) das variáveis de registro
        self.recsize = sum(v["vsize"] for v in self.vars.values() if v["rec"])

    def _limpa(self, nm, x):
        x = x.astype("f8")
        at = self.vars[nm]["attrs"]
        for k in ("_FillValue", "missing_value"):
            if k in at and not isinstance(at[k], str):
                for f in np.atleast_1d(at[k]):
                    x[np.isclose(x, float(f))] = np.nan
        x[(x < -1e20) | (x > 1e20)] = np.nan
        return x

    def tudo(self, nm):
        v = self.vars[nm]
        assert not v["rec"]
        n = int(np.prod(v["shape"])) if v["shape"] else 1
        b = _get(self.url, v["off"], v["off"] + n * v["tam"])
        return self._limpa(nm, np.frombuffer(b, v["tipo"]).reshape(v["shape"]))

    def linhas(self, nm, idx0, i0, i1):
        """var[idx0..., i0:i1, :] — fatia contígua de linhas (penúltima dimensão) com todos os índices iniciais fixos.
        idx0: tupla com os índices das dimensões antes das duas últimas (registro incluído, se houver)."""
        v = self.vars[nm]; shp = list(v["shape"]); ny, nx = shp[-2], shp[-1]
        if v["rec"]:
            rec = idx0[0]; resto = idx0[1:]; inner = shp[1:-2]
            base = v["off"] + rec * self.recsize
        else:
            resto = idx0; inner = shp[:-2]; base = v["off"]
        k = 0
        for i, n in zip(resto, inner):
            k = k * n + i
        a = base + (k * ny + i0) * nx * v["tam"]
        b = a + (i1 - i0) * nx * v["tam"]
        return self._limpa(nm, np.frombuffer(_get(self.url, a, b), v["tipo"]).reshape(i1 - i0, nx))
