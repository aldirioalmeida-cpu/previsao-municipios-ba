"""
Descoberta (uma vez): mostra no registro do GitHub o formato dos dados da ANA para a Bahia, sem imprimir credenciais.
Uso: python fluvio/descobrir_ana.py
"""
import collections, datetime as dt, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ana import ANA


def amostra(itens, n=2):
    for x in itens[:n]:
        print("   ", json.dumps(x, ensure_ascii=False)[:900])


def main():
    a = ANA()
    inv = a.get("HidroInventarioEstacoes/v1", {"Unidade Federativa": "BA"})
    print(f"INVENTÁRIO BA: {len(inv)} estações")
    if inv:
        print("  campos:", ", ".join(sorted(inv[0].keys())))
        amostra(inv, 3)
        for campo in inv[0].keys():
            vals = collections.Counter(str(x.get(campo)) for x in inv)
            if 1 < len(vals) <= 12:
                print(f"  {campo}: {dict(vals.most_common(12))}")
    # estações com telemetria
    tele = [x for x in inv if x.get("Data_Periodo_Telemetrica_Inicio")]
    print(f"com telemetria: {len(tele)}")
    os.makedirs("saida", exist_ok=True)
    json.dump(inv, open("saida/inventario_ba.json", "w", encoding="utf-8"), ensure_ascii=False)
    cods = [str(x.get("codigoestacao") or x.get("Codigo_Estacao") or "") for x in tele][:10]
    hoje = dt.date.today().isoformat()
    try:
        s = a.get("HidroinfoanaSerieTelemetricaAdotada/v2", {"Codigos_Estacoes": ",".join(c for c in cods if c),
                  "Tipo Filtro Data": "DATA_LEITURA", "Data de Busca (yyyy-MM-dd)": hoje, "Range Intervalo de busca": "DIAS_2"})
        print(f"TELEMETRIA ({len(cods)} estações, 2 dias): {len(s)} registros")
        if s:
            print("  campos:", ", ".join(sorted(s[0].keys())))
            amostra(s, 4)
            por = collections.Counter(x.get("codigoestacao") for x in s)
            print("  registros por estação:", dict(por))
            com_cota = collections.Counter(x.get("codigoestacao") for x in s if x.get("Cota_Adotada") not in (None, ""))
            print("  com cota:", dict(com_cota))
    except Exception as e:  # noqa
        print("telemetria falhou:", e)
    if cods:
        try:
            h = a.get("HidroSerieCotas/v1", {"Código da Estação": cods[0], "Tipo Filtro Data": "DATA_LEITURA",
                      "Data Inicial (yyyy-MM-dd)": "2024-01-01", "Data Final (yyyy-MM-dd)": "2024-12-31"})
            print(f"HISTÓRICO DE COTAS ({cods[0]}, 2024): {len(h)} registros")
            if h:
                print("  campos:", ", ".join(sorted(h[0].keys())))
                amostra(h, 1)
        except Exception as e:  # noqa
            print("histórico de cotas falhou:", e)


if __name__ == "__main__":
    main()
