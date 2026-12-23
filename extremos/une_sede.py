"""
Junta a previsão da sede (previsao.json, Open-Meteo) com a do município inteiro (extremos.json, grade do ECMWF), para os
cartões e os alertas não se contradizerem. Roda depois dos dois robôs, em atualizar-previsao.yml.

  1. extremos.json: temperatura máxima, umidade mínima e rajada do município passam a ser o pior valor entre a área do município
     (atingido em 10% da área) e a própria sede. Antes um município podia ter 37 °C na sede e nenhum alerta.
  2. previsao.json: cada município ganha "am" = {max, urmin, mm, raj} do município inteiro, por dia, para o cartão dizer
     "em parte do município" quando a sede não atinge o limiar. Só vai quando os dois arquivos têm o mesmo dia.
Se faltar um dos arquivos, ou o extremos.json for velho (mais de 30 h), nada muda.
"""
import datetime as dt, json, os

PASTA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def grava(p, d):
    with open(p + ".tmp", "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(p + ".tmp", p)


def une(prev, ext):
    """altera os dois dicionários; devolve (municípios unidos, valores do município trocados pelos da sede)"""
    em = ext["modelos"]["ecmwf"]["municipios"]
    pos = {d: i for i, d in enumerate(ext["datas"])}
    n = trocas = 0
    for nome, m in prev["municipios"].items():
        m.pop("am", None)
        e = em.get(nome)
        if not e:
            continue
        am = {}
        for campo, pior in (("max", max), ("urmin", min), ("mm", max), ("raj", max)):
            sede, area = m.get(campo) or [], e.get(campo) or []
            lin = []
            for k, d in enumerate(prev["datas"]):
                i = pos.get(d)
                s = sede[k] if k < len(sede) else None
                a = area[i] if i is not None and i < len(area) else None
                v = pior(s, a) if s is not None and a is not None else a
                if campo in ("max", "urmin", "raj") and v is not None and v != a:
                    area[i] = v; trocas += 1
                lin.append(v)
            am[campo] = lin
        m["am"] = am
        n += 1
    ext["sede_unida"] = prev.get("gerado_em")
    return n, trocas


def main():
    ap, ae = os.path.join(PASTA, "previsao.json"), os.path.join(PASTA, "extremos.json")
    if not (os.path.exists(ap) and os.path.exists(ae)):
        print("falta previsao.json ou extremos.json: nada a unir"); return
    prev = json.load(open(ap, encoding="utf-8")); ext = json.load(open(ae, encoding="utf-8"))
    idade = (dt.datetime.now(dt.timezone.utc) - dt.datetime.fromisoformat(ext["gerado_em"])).total_seconds() / 3600
    if idade > 30 or not (ext.get("modelos") or {}).get("ecmwf"):
        print(f"extremos.json com {idade:.0f} h ou sem ECMWF: nada a unir"); return
    n, t = une(prev, ext)
    grava(ap, prev); grava(ae, ext)
    print(f"sede e município unidos em {n} municípios; {t} valores do município passaram a ser os da sede")


if __name__ == "__main__":
    main()
