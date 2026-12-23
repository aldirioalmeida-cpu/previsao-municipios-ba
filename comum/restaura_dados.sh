#!/usr/bin/env bash
# Traz para a pasta de trabalho a versão mais recente dos dados publicados nos ramos de dados ("dados-chuva",
# "dados-previsao", ...). Desde 08/12/2026 os robôs não gravam mais os dados no ramo principal: o que está no main
# é uma cópia antiga. Os robôs que partem dos próprios dados anteriores (séries acumuladas, calibração, rodada já
# publicada) ou que leem os dados de outro robô chamam este script logo depois do checkout.
#
# uso: bash comum/restaura_dados.sh dados-previsao dados-chuva ...
#      (sem argumentos: todos os ramos de dados)
# Nunca interrompe o robô: se um ramo não existir ou falhar, avisa e segue com o que houver na pasta.
set -uo pipefail
RAMOS=("$@")
if [ "${#RAMOS[@]}" = "0" ]; then
  RAMOS=(dados-previsao dados-chuva dados-clima dados-enos dados-secas dados-risco dados-vegetacao dados-zarc)
fi
# "git archive" chamado de uma subpasta só empacota aquela pasta do ramo: tem de rodar na raiz do repositório
RAIZ="$(git rev-parse --show-toplevel)"
for RAMO in "${RAMOS[@]}"; do
  if git fetch -q --depth=1 origin "+refs/heads/$RAMO:refs/remotes/origin/$RAMO" 2>/dev/null; then
    if git -C "$RAIZ" archive "refs/remotes/origin/$RAMO" | tar -x --exclude=./info.json --exclude=info.json -C .; then
      echo "$RAMO: dados restaurados ($(git rev-parse --short "refs/remotes/origin/$RAMO"))"
    else
      echo "::warning::$RAMO: não foi possível extrair os dados"
    fi
  else
    echo "::warning::ramo $RAMO não encontrado; ficam os arquivos da pasta"
  fi
done
exit 0
