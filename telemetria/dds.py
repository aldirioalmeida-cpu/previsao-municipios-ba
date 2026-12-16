"""Cliente DDS (DCP Data Service) para os LRGS da NOAA: mensagens das PCDs GOES.

Protocolo sobre TCP (porta 16003), mensagens "FAF0" + tipo (1 byte) + tamanho (5 dígitos) + corpo.
Tipos usados: m = hello autenticado, g = critério de busca, n = bloco de mensagens, b = tchau, ? = erro.
Baseado no app Monitor de PCDs do INEMA (autenticação e cabeçalho DOMSAT, já testados lá) e na especificação
DDS v14 / OpenDCS (critério de busca e leitura em bloco).
"""
from __future__ import annotations

import datetime as dt
import hashlib
import socket
import struct
import time
from dataclasses import dataclass

SYNC = b"FAF0"
PORTA = 16003
FIM_DO_INTERVALO = "35"      # DUNTIL: acabaram as mensagens do intervalo pedido
SEM_MENSAGEM_AGORA = "11"    # DMSGTIMEOUT: nada novo por enquanto
EXIGE_SHA256 = "55"          # DSTRONGREQUIRED

FALHA = {"G": "boa", "?": "erro de paridade", "W": "canal errado", "D": "duplicada", "A": "endereço corrigido",
         "B": "endereço inválido", "T": "fora do horário", "U": "muito fora do horário", "M": "ausente",
         "I": "endereço inválido", "N": "falta na tabela de plataformas", "Q": "medições ruins"}


class ErroDDS(Exception):
    pass


class ErroAutenticacao(ErroDDS):
    pass


@dataclass
class Mensagem:
    endereco: str
    hora: dt.datetime          # UTC
    falha: str                 # G, ?, W, ...
    sinal: int | None          # força do sinal (dBm), 2 dígitos
    desvio_freq: str
    qualidade: str             # N normal, F razoável, P ruim
    canal: str
    dados: bytes


def _msg(tipo: bytes, corpo: bytes) -> bytes:
    if len(corpo) > 99999:
        raise ErroDDS("corpo acima de 99999 bytes")
    return SYNC + tipo + f"{len(corpo):05d}".encode() + corpo


def _recebe_exato(s: socket.socket, n: int) -> bytes:
    buf = bytearray()
    while len(buf) < n:
        parte = s.recv(n - len(buf))
        if not parte:
            raise ErroDDS("o servidor fechou a conexão")
        buf.extend(parte)
    return bytes(buf)


def _recebe(s: socket.socket) -> tuple[bytes, bytes]:
    cab = _recebe_exato(s, 10)
    if cab[:4] != SYNC:
        raise ErroDDS(f"cabeçalho inválido: {cab!r}")
    n = int(cab[5:10])
    return cab[4:5], (_recebe_exato(s, n) if n else b"")


def _erro(corpo: bytes) -> tuple[str, str]:
    p = corpo[1:].decode("ascii", "replace").split(",", 2)
    return p[0].strip(), (p[2].strip() if len(p) > 2 else "")


def _juliano(t: dt.datetime) -> str:
    return t.strftime("%y%j%H%M%S")


def autenticador(usuario: str, senha: str, quando: dt.datetime, algo: str) -> str:
    """Como no OpenDCS: hash preliminar SEMPRE SHA-1; só o externo muda (SHA-1 ou SHA-256)."""
    u, p = usuario.encode("ascii"), senha.encode("ascii")
    pre = hashlib.sha1(u + p + u + p).digest()
    t = struct.pack(">I", int(quando.timestamp()))
    h = hashlib.sha1 if algo == "sha1" else hashlib.sha256
    return h(u + pre + t + u + pre + t).hexdigest().upper()


def _hora(s: str) -> dt.datetime:
    yy, jjj = int(s[0:2]), int(s[2:5])
    return (dt.datetime(2000 + yy if yy < 70 else 1900 + yy, 1, 1, tzinfo=dt.timezone.utc)
            + dt.timedelta(days=jjj - 1, hours=int(s[5:7]), minutes=int(s[7:9]), seconds=int(s[9:11])))


def separa_bloco(corpo: bytes) -> list[Mensagem]:
    """Um bloco 'n' traz várias mensagens seguidas: cabeçalho DOMSAT de 37 bytes + dados (tamanho no cabeçalho)."""
    out, i = [], 0
    while i + 37 <= len(corpo):
        c = corpo[i:i + 37]
        try:
            n = int(c[32:37])
            sinal = c[20:22].decode("ascii")
            out.append(Mensagem(endereco=c[0:8].decode("ascii").upper(), hora=_hora(c[8:19].decode("ascii")),
                                falha=c[19:20].decode("ascii"), sinal=int(sinal) if sinal.isdigit() else None,
                                desvio_freq=c[22:24].decode("ascii"), qualidade=c[25:26].decode("ascii"),
                                canal=c[26:29].decode("ascii"), dados=corpo[i + 37:i + 37 + n]))
        except (ValueError, UnicodeDecodeError) as e:
            raise ErroDDS(f"bloco mal formado na posição {i}: {e}")
        i += 37 + n
    return out


class SessaoDDS:
    def __init__(self, host: str, usuario: str, senha: str, porta: int = PORTA, timeout: float = 60):
        self.host, self.porta, self.usuario, self.senha, self.timeout = host, porta, usuario, senha, timeout
        self.s: socket.socket | None = None

    def __enter__(self):
        self.conecta()
        return self

    def __exit__(self, *a):
        self.fecha()

    def conecta(self):
        ultimo = None
        for tentativa in range(2):
            try:
                self.s = socket.create_connection((self.host, self.porta), timeout=self.timeout)
                self.s.settimeout(self.timeout)
                for algo in ("sha1", "sha256"):
                    agora = dt.datetime.now(dt.timezone.utc)
                    corpo = f"{self.usuario} {_juliano(agora)} {autenticador(self.usuario, self.senha, agora, algo)}"
                    self.s.sendall(_msg(b"m", corpo.encode("ascii")))
                    tipo, resp = _recebe(self.s)
                    if tipo == b"m" and not resp.startswith(b"?"):
                        return
                    cod, expl = _erro(resp)
                    if cod == EXIGE_SHA256 and algo == "sha1":
                        continue
                    self.fecha()
                    raise ErroAutenticacao(f"{self.host}: autenticação recusada (código {cod}: {expl})")
            except ErroAutenticacao:
                raise
            except (OSError, ErroDDS) as e:
                ultimo = e
                self.fecha()
                if tentativa == 0:
                    time.sleep(2)
        raise ErroDDS(f"sem comunicação com {self.host}:{self.porta}: {ultimo}")

    def fecha(self):
        if self.s:
            try:
                self.s.sendall(_msg(b"b", b""))
            except OSError:
                pass
            try:
                self.s.close()
            except OSError:
                pass
        self.s = None

    def criterio(self, enderecos: list[str], desde: dt.datetime, ate: dt.datetime | None = None):
        """Busca por lista de PCDs num intervalo UTC (formato LRGS aaaa/ddd hh:mm:ss)."""
        f = lambda t: t.astimezone(dt.timezone.utc).strftime("%Y/%j %H:%M:%S")
        linhas = [f"DAPS_SINCE: {f(desde)}", f"DAPS_UNTIL: {f(ate) if ate else 'now'}"]
        linhas += [f"DCP_ADDRESS: {e.upper()}" for e in enderecos]
        corpo = b" " * 50 + ("\n".join(linhas) + "\n").encode("ascii")
        self.s.sendall(_msg(b"g", corpo))
        tipo, resp = _recebe(self.s)
        if resp.startswith(b"?"):
            cod, expl = _erro(resp)
            raise ErroDDS(f"critério recusado (código {cod}: {expl})")

    def mensagens(self, limite_s: float = 900) -> tuple[list[Mensagem], bool]:
        """Lê blocos até o fim do intervalo. Devolve (mensagens, completo)."""
        out, t0, vazios = [], time.time(), 0
        while time.time() - t0 < limite_s:
            self.s.sendall(_msg(b"n", b""))
            tipo, resp = _recebe(self.s)
            if resp.startswith(b"?"):
                cod, expl = _erro(resp)
                if cod == FIM_DO_INTERVALO:
                    return out, True
                if cod == SEM_MENSAGEM_AGORA and vazios < 5:
                    vazios += 1
                    time.sleep(1)
                    continue
                raise ErroDDS(f"erro na leitura (código {cod}: {expl})")
            vazios = 0
            out.extend(separa_bloco(resp))
        return out, False
