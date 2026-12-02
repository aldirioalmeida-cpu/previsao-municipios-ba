"""Aplica a lista de exclusão (periodos_excluidos.csv) aos arquivos do painel (pasta estacoes/) e recalcula
os totais mensais e a cobertura das estações afetadas. Uso: aplica_exclusoes.py <pasta estacoes> <periodos_excluidos.csv>
Roda a cada execução do robô (é idempotente): garante que toda a lista vale para todo o histórico, não só para os
meses baixados. Períodos "em aberto" (data final 2099-12-31) valem até hoje."""
import sys, os, csv, json, calendar, datetime as dt, collections
P, LISTA = sys.argv[1], sys.argv[2]
def ler(n): return json.load(open(os.path.join(P, n), encoding="utf-8"))
def salva(n, o):
    p = os.path.join(P, n)
    with open(p + ".tmp", "w", encoding="utf-8") as f: json.dump(o, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(p + ".tmp", p)

per = collections.defaultdict(list)
for r in csv.DictReader(open(LISTA, encoding="utf-8")):
    per[r["codigo"]].append((dt.date.fromisoformat(r["data_inicial"]), min(dt.date.fromisoformat(r["data_final"]), dt.date.today())))

anos, apagados, meses_mud = {}, 0, collections.defaultdict(set)
for c, lst in per.items():
    for a0, a1 in lst:
        d = a0
        while d <= a1:
            y = d.year
            if y not in anos:
                p = os.path.join(P, "diario", f"{y}.json")
                anos[y] = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else None
            Y = anos[y]
            if Y and c in Y["est"]:
                k = (d - dt.date(y, 1, 1)).days
                arr = Y["est"][c]
                if k < len(arr) and arr[k] is not None:
                    arr[k] = None; apagados += 1; meses_mud[c].add((y, d.month))
            d += dt.timedelta(days=1)
print("valores apagados:", apagados, "| estações afetadas:", len(meses_mud))

MENS = ler("mensal.json")
for c, ms in meses_mud.items():
    reg = MENS["est"].get(c)
    if not reg: continue
    b = int(reg[0][:4]) * 12 + int(reg[0][5:]) - 1
    for (y, m) in ms:
        k = y * 12 + m - 1 - b
        if not 0 <= k < len(reg[1]): continue
        arr = anos[y]["est"][c]; k0 = (dt.date(y, m, 1) - dt.date(y, 1, 1)).days
        vals = [v for v in arr[k0:k0 + calendar.monthrange(y, m)[1]] if v is not None]
        reg[1][k] = round(sum(vals), 1) if vals else None; reg[2][k] = len(vals)
salva("mensal.json", MENS)

EST = ler("estacoes.json")
for e in EST:
    if e["c"] in meses_mud and e["c"] in MENS["est"]:
        e["nd"] = int(sum(MENS["est"][e["c"]][2]))
        tot = (dt.date.fromisoformat(e["fim"]) - dt.date.fromisoformat(e["ini"])).days + 1
        e["cob"] = round(100 * e["nd"] / tot) if tot > 0 else 0
salva("estacoes.json", EST)
for y, Y in anos.items():
    if Y and any(y == yy for ms in meses_mud.values() for yy, _ in ms): salva(f"diario/{y}.json", Y)
INFO = ler("info.json")
INFO["n_registros"] = sum(e["nd"] for e in EST)
INFO["gerado_em"] = dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).isoformat(timespec="minutes")
INFO["exclusoes"] = "Lista da COTIC + análise de consistência de 02/12/2026 (critérios A a I; estações com problema em curso ficam fora até revisão)"
salva("info.json", INFO)
print("anos regravados:", sorted({y for ms in meses_mud.values() for y, _ in ms}))
