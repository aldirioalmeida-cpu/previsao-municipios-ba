"""Traz os nomes das estações particulares da Sigma para o INEMA avaliar. Só à mão (sigma-nomes.yml); não grava nem publica dados.

O registro do GitHub é público e os nomes podem trazer fazendas e pessoas: a lista sai cifrada para a chave pública abaixo, cuja chave
particular fica só com quem pediu (RSA-KEM de 3072 bits, HMAC-SHA256 em contador e código de autenticação). No registro, só contagens.
Usa as mesmas regras de sigma.py: robô identificado, robots.txt respeitado e parada na primeira recusa."""
import base64, datetime as dt, hashlib, hmac, json, secrets, sys, time, zlib, os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sigma  # noqa: E402

N = int("c4b8693b99f62925150cc5f10724c9b6503fee0282bcc9759843265eedcce4b1aae2cd600d3f7d4565edbbbe28685509ad3b09eabf90d7effef4c3c802a152f4adceea589fc8750a130ca09f614369cfb4015e557caedad468c4e313ea6461760de09713b7693bbdce88447e9238459a18f798599325fdaa7fb006717ff5c425d8014db5619018f7e1f83470aac45e4f10f1c6b838c931e071bf63d05690e75eab753eb6783fb0e40d2e76bb116432dc2ede37f786b3e8c67be84cb8dc94a9037e805e8568fd82f9e0ae0573f503bb72694e86e3ba2154848bce7c56163d5526ba9abb75539d23b06179930ec70a35c8076b92c77b681e0aa3f5accee00134d1fbbc6cee5d667da9236d3ec2bde7761ed7f06d38d7b646f80c1bb39a0aeb5b6b9f7e5b916180143f6047bb19921133351e935aa36aa6fc8987a14d95c76cb9b5611d51bf8f5d891c8aff8afbfa60fec5451f265173aa6905999b6cafa1864c3e424461ad63d149b9837fe5bb85677c1f52cef11e661e46237aedace4a059979d", 16)
E = 65537


def fluxo(chave, n):
    s = b""
    i = 0
    while len(s) < n:
        s += hmac.new(chave, i.to_bytes(8, "big"), hashlib.sha256).digest(); i += 1
    return s[:n]


def cifra(dados):
    r = secrets.randbelow(N - 2) + 2
    k = hashlib.sha512(r.to_bytes(384, "big")).digest()
    c = bytes(a ^ b for a, b in zip(dados, fluxo(k[:32], len(dados))))
    cab = pow(r, E, N).to_bytes(384, "big")
    return cab + hmac.new(k[32:], cab + c, hashlib.sha256).digest() + c


def main():
    try:
        sigma.permitido()
        h0 = (dt.datetime.now(dt.timezone.utc).replace(tzinfo=None) - dt.timedelta(hours=4, minutes=10)).replace(minute=0, second=0, microsecond=0)
        nomes = {}
        for rede in sigma.REDES:
            for atras in (0, 6, 12, 24):
                h = h0 - dt.timedelta(hours=atras)
                time.sleep(sigma.PAUSA)
                for linha in sigma.pega(f"{sigma.BASE}/nowcasting/?station_source={rede}&station_path={h:%Y-%m-%d}%2F{h:%H}00.txt").splitlines():
                    p = linha.split()
                    try:
                        la, lo = float(p[0]), float(p[1])
                    except (ValueError, IndexError):
                        continue
                    if len(p) >= 32 and -18.6 < la < -8.3 and -46.8 < lo < -37.0:
                        nomes.setdefault(sigma.codigo(rede, p[2]), [rede, p[31].replace("_", " ")[:90]])
    except (sigma.Recusa, sigma.inmet.Falha) as e:
        print("::error::Sigma:", e); sys.exit(1)
    b = base64.b64encode(cifra(zlib.compress(json.dumps(nomes, ensure_ascii=False).encode(), 9))).decode()
    t = [b[i:i + 3500] for i in range(0, len(b), 3500)]
    print("estações na região:", len(nomes), "| partes:", len(t))
    if len(t) > 10:
        print("::error::lista grande demais"); sys.exit(1)
    for i, x in enumerate(t, 1):
        print(f"::notice::LISTA {i}/{len(t)} {x}")


if __name__ == "__main__":
    main()
