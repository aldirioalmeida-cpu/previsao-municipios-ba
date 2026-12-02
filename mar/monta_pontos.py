"""Monta mar/pontos.json: praias principais de cada município litorâneo da Bahia (coordenadas do OpenStreetMap)
e, onde o OSM não tem praia, um ponto na orla do município. Para cada ponto, procura a célula de mar mais próxima
com dados no modelo de ondas/nível do mar (Open-Meteo Marine) e calcula a referência da maré (z0) com 92 dias."""
import json, sys, time, urllib.parse, urllib.request
from shapely.geometry import shape, Point
from shapely.ops import unary_union, nearest_points

AQ = sys.argv[1]
mun = json.load(open(sys.argv[2], encoding="utf-8")); oc = json.load(open(sys.argv[3], encoding="utf-8"))
osm = json.load(open(AQ + "/praias_osm.json", encoding="utf-8")); lit = json.load(open(AQ + "/litoraneos.json", encoding="utf-8"))
oceano = unary_union([shape(f["geometry"]) for f in oc["features"]])
geo = {f["properties"]["nome"]: shape(f["geometry"]).buffer(0) for f in mun["features"]}

# praias principais (nome no OSM -> nome exibido); ordem = importância
ESCOLHA = {
 "Jandaíra": [("Ponta do Saco", "Praia da Ponta do Saco")],
 "Conde": [("Praia Sitio do Conde", "Praia do Sítio do Conde"), ("Praia de Baixio", "Praia de Baixio")],
 "Esplanada": [("Praaia da Subauma", "Praia de Subaúma")],
 "Entre Rios": [("Praia Naturismo Massarandupio", "Praia de Massarandupió"), ("Praia da Barra", "Praia de Porto de Sauípe")],
 "Mata de São João": [("Praia do Forte", "Praia do Forte"), ("Praia de Santo Antônio", "Praia de Santo Antônio")],
 "Camaçari": [("Praia de Guarajuba", "Praia de Guarajuba"), ("Praia de Jauá", "Praia de Jauá"), ("Praia Do Jacuipe", "Praia de Barra do Jacuípe")],
 "Lauro de Freitas": [("Praia de Ipitanga", "Praia de Ipitanga"), ("Praia do Buraquinho", "Praia do Buraquinho")],
 "Salvador": [("Praia do Porto da Barra", "Porto da Barra"), ("Praia de Ondina", "Praia de Ondina"), ("Praia da Pituba", "Praia da Pituba"),
              ("Praia de Piatã", "Praia de Piatã"), ("Praia de Itapuã", "Praia de Itapuã"), ("Praia do Flamengo", "Praia do Flamengo"),
              ("Praia da Ribeira", "Praia da Ribeira"), ("Praia de Boa Viagem", "Praia da Boa Viagem")],
 "Madre de Deus": [("Praia dos Tubarões", "Praia dos Tubarões")],
 "Maragogipe": [("Praia da Barra do Paraguaçu", "Praia da Barra do Paraguaçu")],
 "Salinas da Margarida": [("Praia de Monte Cristo", "Praia de Monte Cristo")],
 "Itaparica": [("Praia de Ponta de Areia", "Praia de Ponta de Areia"), ("Praia de Amoreiras", "Praia de Amoreiras")],
 "Vera Cruz": [("Praia de Mar Grande", "Praia de Mar Grande"), ("Praia da Penha", "Praia da Penha"), ("Praia de Barra do Gil", "Praia de Barra do Gil"),
               ("Praia de Conceição", "Praia de Conceição")],
 "Jaguaripe": [("Praia do Garcez", "Praia do Garcez")],
 "Valença": [("Praia de Guaibim", "Praia de Guaibim")],
 "Cairu": [("Primeira Praia", "Morro de São Paulo – Primeira Praia"), ("Segunda Praia", "Morro de São Paulo – Segunda Praia"),
           ("Quarta Praia", "Morro de São Paulo – Quarta Praia"), ("Praia de Garapuá", "Praia de Garapuá"), ("Praia Morere", "Boipeba – Praia de Moreré"),
           ("Tassimirim", "Boipeba – Praia de Tassimirim"), ("Cueira", "Boipeba – Praia da Cueira")],
 "Maraú": [("Praia do Bombaça", "Praia do Bombaça"), ("Praia dos Três Coqueiros", "Praia dos Três Coqueiros")],
 "Itacaré": [("Praia da Concha", "Praia da Concha"), ("Praia da Tiririca", "Praia da Tiririca"), ("Praia do Resende", "Praia do Resende"),
             ("Praia de Itacarezinho", "Praia de Itacarezinho"), ("Praia de Jeribucassu", "Praia de Jeribucaçu")],
 "Uruçuca": [("Praia Pé de Serra", "Serra Grande – Praia Pé de Serra")],
 "Ilhéus": [("Praia de Olivença", "Praia de Olivença"), ("Praia do Cururupe", "Praia do Cururupe"), ("Praia dos Milagres", "Praia dos Milagres"),
            ("Praia dos Coqueiros", "Praia dos Coqueiros"), ("Praia de Ilhéus", "Praia da Avenida (Ilhéus)"), ("Praia Ponta do Ramo", "Praia da Ponta do Ramo")],
 "Una": [("Praia de Lençóis", "Praia de Lençóis"), ("Praia do Acuipe", "Praia do Acuípe")],
 "Canavieiras": [("Praia da Costa", "Praia da Costa"), ("Praia de Atalaia", "Praia de Atalaia")],
 "Santa Cruz Cabrália": [("Praia de Santo André", "Praia de Santo André"), ("Praia Mutari", "Praia de Mutari"), ("Praia Arakakai", "Praia de Arakakaí")],
 "Porto Seguro": [("Praia do Mutá", "Praia do Mutá"), ("Praia do Mucugê", "Arraial d'Ajuda – Praia do Mucugê"), ("Praia de Pitinga", "Praia de Pitinga"),
                  ("Praia de Araçaípe", "Praia de Araçaípe"), ("Praia dos Nativos", "Trancoso – Praia dos Nativos"), ("Praia do Espelho", "Praia do Espelho"),
                  ("Praia de Caraíva", "Praia de Caraíva")],
 "Prado": [("Praia Novo Prado", "Praia do Novo Prado"), ("Praia de Japara Grande", "Praia de Japara Grande"), ("Praia das Ostras", "Praia das Ostras")],
 "Nova Viçosa": [("Praia Pontal da Barra", "Praia do Pontal da Barra"), ("Praia Lugar Comum", "Praia Lugar Comum")],
 "Mucuri": [("Praia Coqueiral", "Praia do Coqueiral"), ("Praia dos Lençóis", "Praia dos Lençóis")],
}
# municípios sem praia no OSM: ponto na orla (nome exibido)
ORLA = {"Santo Amaro": "Orla de Santo Amaro", "São Francisco do Conde": "Orla de São Francisco do Conde", "Candeias": "Orla de Candeias",
        "Simões Filho": "Orla de Simões Filho", "Saubara": "Praias de Saubara", "Cachoeira": "Estuário do Paraguaçu (Cachoeira)",
        "Taperoá": "Orla de Taperoá", "Nilo Peçanha": "Orla de Nilo Peçanha", "Ituberá": "Orla de Ituberá", "Igrapiúna": "Orla de Igrapiúna",
        "Camamu": "Baía de Camamu", "Belmonte": "Praia de Belmonte", "Alcobaça": "Praia de Alcobaça", "Caravelas": "Praia de Caravelas"}

pts = []
for m in [l["nome"] for l in lit]:
    for nosm, nome in ESCOLHA.get(m, []):
        c = [o for o in osm if o["mun"] == m and o["nome"] == nosm]
        if not c: print("não achei no OSM:", m, nosm); continue
        pts.append({"n": nome, "mun": m, "la": c[0]["lat"], "lo": c[0]["lon"], "fonte": "OSM"})
    if m in ORLA or not ESCOLHA.get(m):
        g = geo[m]; costa = g.boundary.intersection(oceano.buffer(0.003))
        p = nearest_points(costa, g.representative_point())[0] if not costa.is_empty else g.representative_point()
        pts.append({"n": ORLA.get(m, "Orla de " + m), "mun": m, "la": round(p.y, 5), "lo": round(p.x, 5), "fonte": "orla"})

# célula de mar com dados mais próxima + z0 (92 dias de nível do mar)
def marinho(lats, lons):
    q = {"latitude": ",".join(f"{x:.4f}" for x in lats), "longitude": ",".join(f"{x:.4f}" for x in lons),
         "hourly": "sea_level_height_msl,wave_height", "past_days": 92, "forecast_days": 1, "timezone": "America/Bahia"}
    r = json.load(urllib.request.urlopen("https://marine-api.open-meteo.com/v1/marine?" + urllib.parse.urlencode(q), timeout=120))
    return r if isinstance(r, list) else [r]

DESL = [(0, 0), (0, 0.04), (0.03, 0.04), (-0.03, 0.04), (0, 0.08), (0.05, 0.08), (-0.05, 0.08), (0, 0.15), (0.1, 0.15), (-0.1, 0.15), (0, 0.25)]
for p in pts:
    p["ok"] = False
pend = list(pts)
for dla, dlo in DESL:
    if not pend: break
    for i in range(0, len(pend), 50):
        lote = pend[i:i + 50]
        rs = marinho([p["la"] + dla for p in lote], [p["lo"] + dlo for p in lote])
        for p, r in zip(lote, rs):
            sl = [v for v in r["hourly"]["sea_level_height_msl"] if v is not None]
            hs = [v for v in r["hourly"]["wave_height"] if v is not None]
            if len(sl) > 24 * 80 and hs:
                p.update(ok=True, mla=round(p["la"] + dla, 4), mlo=round(p["lo"] + dlo, 4), z0=round(-min(sl), 2))
        time.sleep(1)
    pend = [p for p in pts if not p["ok"]]
    print(f"deslocamento {dla},{dlo}: faltam {len(pend)}")
for p in pend: print("SEM DADO:", p["mun"], p["n"])
out = [{k: p[k] for k in ("n", "mun", "la", "lo", "mla", "mlo", "z0", "fonte")} for p in pts if p["ok"]]
for i, p in enumerate(out): p["id"] = i
json.dump(out, open(sys.argv[4], "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(len(out), "pontos em", len({p['mun'] for p in out}), "municípios")
