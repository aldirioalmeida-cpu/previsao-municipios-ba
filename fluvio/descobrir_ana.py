"""
Descoberta: mostra no registro do GitHub o formato dos dados da ANA para a Bahia, sem imprimir credenciais.
Uso: python fluvio/descobrir_ana.py
"""
import collections, datetime as dt, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ana import ANA


def main():
    a = ANA()
    inv = a.get("HidroInventarioEstacoes/v1", {"Unidade Federativa": "BA"})
    flu = [x for x in inv if x.get("Tipo_Estacao") == "Fluviometrica" and str(x.get("Tipo_Estacao_Telemetrica")) == "1"]
    op = [x for x in flu if str(x.get("Operando")) == "1"]
    print(f"fluviométricas telemétricas: {len(flu)} | em operação: {len(op)}")
    print("  operadoras:", dict(collections.Counter(x.get("Operadora_Sigla") for x in op).most_common(10)))
    print("  rios:", dict(collections.Counter(x.get("Rio_Nome") for x in op).most_common(25)))
    print("  sub-bacias:", dict(collections.Counter(x.get("Sub_Bacia_Nome") for x in op).most_common(15)))
    print("  com área de drenagem:", sum(1 for x in op if x.get("Area_Drenagem")))
    cods = [str(x["codigoestacao"]) for x in op]
    hoje = dt.date.today().isoformat()
    com, ult, n = 0, [], 0
    for i in range(0, min(len(cods), 60), 10):
        lote = cods[i:i + 10]
        s = a.get("HidroinfoanaSerieTelemetricaAdotada/v2", {"Codigos_Estacoes": ",".join(lote), "Tipo Filtro Data": "DATA_LEITURA",
                  "Data de Busca (yyyy-MM-dd)": hoje, "Range Intervalo de busca": "HORA_24"})
        n += len(s)
        por = collections.defaultdict(list)
        for x in s:
            if x.get("Cota_Adotada") not in (None, ""):
                por[x["codigoestacao"]].append(x)
        com += len(por)
        for c, xs in por.items():
            xs.sort(key=lambda x: x["Data_Hora_Medicao"])
            ult.append((xs[-1]["Data_Hora_Medicao"], xs[-1]["Data_Atualizacao"], c, xs[-1]["Cota_Adotada"], xs[-1].get("Vazao_Adotada"), len(xs)))
    print(f"telemetria das 60 primeiras (24 h): {n} registros, {com} estações com cota")
    print("  agora UTC:", dt.datetime.utcnow().isoformat(timespec="minutes"))
    for u in sorted(ult)[-8:]:
        print("  última:", u)
    print("  status distintos:", dict(collections.Counter(x.get("Cota_Adotada_Status") for x in s)))
    for cod in ["48020000", cods[0] if cods else None]:
        if not cod:
            continue
        for rota in ("HidroSerieCotas/v1", "HidroSerieVazao/v1"):
            try:
                h = a.get(rota, {"Código da Estação": cod, "Tipo Filtro Data": "DATA_LEITURA",
                          "Data Inicial (yyyy-MM-dd)": "2024-01-01", "Data Final (yyyy-MM-dd)": "2024-12-31"})
                print(f"{rota} {cod} 2024: {len(h)} registros")
                if h:
                    print("  campos:", ", ".join(sorted(h[0].keys())))
                    print("   ", json.dumps(h[0], ensure_ascii=False)[:1500])
            except Exception as e:  # noqa
                print(rota, cod, "falhou:", e)


if __name__ == "__main__":
    main()
