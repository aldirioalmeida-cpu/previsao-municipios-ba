# Qualidade do ar (rede CETREL/INEMA)

Painel com o índice de qualidade do ar (IQAr) hora a hora das 15 estações da rede CETREL/INEMA na Região
Metropolitana de Salvador e no Polo de Camaçari, com vento, sinalização de valores acima da OMS e do padrão vigente,
histórico e exportação em CSV.

| Arquivo | O que faz |
|---|---|
| `gerar_ar.py` | Robô (de hora em hora, workflow `qualidade-ar.yml`): lê o MonitorAr e o Open-Meteo, acumula `historico.json` e gera `status.json`. |
| `painel.js` | Painel: `<div id="inema-ar"></div><script src="https://cdn.jsdelivr.net/gh/aldirioalmeida-cpu/previsao-municipios-ba@<commit>/ar/painel.js"></script>` |

## Fontes

- **MonitorAr / MMA** — backend do aplicativo (`https://monitorar-backend.mma.gov.br/v1/estacao/proximas?lat=..&lng=..`),
  sem documentação oficial e sem login. Traz só o **índice** de cada poluente (últimas ~24 h), não a concentração.
  O histórico começa na primeira rodada do robô e cresce a cada hora. Anos completos: dados abertos do MMA
  (dados.mma.gov.br, conjunto "ar-puro-monitorar", CSV anuais a partir de 2022).
- **Open-Meteo** — direção e velocidade do vento a 10 m (modelo) no ponto de cada estação. O MonitorAr não informa a direção.

## Critérios (parecer técnico, 16/12/2026)

- Faixas do IQAr: Orientação Técnica IQAr (MMA, jan/2025, Quadro 1) = Guia Técnico MMA 2026 (Quadro 17), base CONAMA 506/2024.
- Concentração **estimada** invertendo o índice faixa a faixa (erro < 1 µg/m³); sempre mostrada como aproximada.
- Sinalização direta no índice: > 40 = acima do Padrão Final / diretriz da OMS 2021; > 80 = acima do padrão vigente
  (etapa PI-2 da CONAMA 506/2024, desde 01/01/2025); CO: > 40 (já está no Padrão Final, 9 ppm).
- Valores **indicativos e preliminares**: o painel não declara ultrapassagem formal nem episódios críticos
  (CONAMA 518/2026; cabe ao órgão ambiental). Subida brusca (> 50 pontos em 3 h) num índice de média de 24 h ou 8 h
  é marcada como possível falha de medição.
- Pendência: conferir os níveis de Atenção/Alerta/Emergência no Anexo I da CONAMA 518/2026 (campo `atencao_491`).
