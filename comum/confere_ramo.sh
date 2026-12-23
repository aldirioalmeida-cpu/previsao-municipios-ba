#!/usr/bin/env bash
# Proteção do histórico: os robôs que acumulam dados substituem o ramo inteiro a cada rodada. Se o ramo existe no GitHub mas
# os dados dele não vieram (falha de rede, por exemplo), o robô para aqui, em vez de publicar por cima e perder o histórico.
#
# uso: bash comum/confere_ramo.sh <ramo> <arquivo ou pasta que tem de estar na pasta de trabalho>
set -uo pipefail
RAMO="$1"; ALVO="$2"
if [ -e "$ALVO" ]; then echo "$RAMO: histórico presente ($ALVO)"; exit 0; fi
for t in 1 2 3; do
  git ls-remote --exit-code --heads origin "refs/heads/$RAMO" > /dev/null; cod=$?
  if [ "$cod" = "2" ]; then echo "$RAMO: o ramo ainda não existe (primeira execução)"; exit 0; fi      # 2 = consulta feita, ramo não encontrado
  if [ "$cod" = "0" ]; then break; fi
  sleep $((t * 10))
done
echo "::error::$RAMO: o histórico não veio ($ALVO não está na pasta); o robô não roda para não publicar por cima"
exit 1
