#!/usr/bin/env bash
# Publica os dados de um robô num ramo próprio ("dados-previsao", "dados-chuva", ...), substituído a cada rodada.
# Assim o histórico do ramo principal não cresce com os JSON de cada atualização.
#
# uso (num passo do GitHub Actions, com env GH_TOKEN: ${{ github.token }}):
#   bash comum/publica_dados.sh dados-previsao previsao.json iuv.json extremos.json agro.json mar.json
#
# O ramo fica com 2 commits: (1) os dados; (2) o mesmo conteúdo + info.json {commit, gerado_em, arvore, arquivos},
# em que "commit" é o commit (1). Os painéis (comum/inema.js) leem só @<ramo>/info.json, que é o único arquivo
# a ter o cache do jsDelivr limpo, e depois os dados em @<commit>/..., que nunca mudam e podem ficar em cache.
# Se os dados forem iguais aos já publicados (mesma "arvore"), nada é enviado.
set -euo pipefail
RAMO="$1"; shift
REPO="${GITHUB_REPOSITORY:?}"
URL="https://x-access-token:${GH_TOKEN:?defina GH_TOKEN}@github.com/${REPO}.git"
ORIG="$(pwd)"
TMP="$(mktemp -d)"
LISTA=(); FALTA=()
for a in "$@"; do
  if [ -e "$a" ]; then
    mkdir -p "$TMP/$(dirname "$a")"
    cp -r "$a" "$TMP/$a"
    LISTA+=("$a")
  else
    FALTA+=("$a")
  fi
done
# arquivo que esta rodada não gerou: fica a versão que já está no ramo, em vez de sumir da publicação
if [ "${#FALTA[@]}" != "0" ] && [ "${#LISTA[@]}" != "0" ]; then
  G="$(mktemp -d)"; git init -q "$G"
  if git -C "$G" fetch -q --depth=1 "$URL" "refs/heads/$RAMO" 2>/dev/null; then
    for a in "${FALTA[@]}"; do
      if git -C "$G" archive FETCH_HEAD "$a" 2>/dev/null | tar -x -C "$TMP" 2>/dev/null && [ -e "$TMP/$a" ]; then
        echo "::warning::$a não foi gerado nesta rodada; mantida a versão já publicada"; LISTA+=("$a")
      else echo "aviso: $a não existe; fica fora do ramo $RAMO"; fi
    done
  else echo "aviso: não existem e ficam fora do ramo $RAMO: ${FALTA[*]}"; fi
  rm -rf "$G"
fi
# nenhum JSON quebrado ou vazio vai ao ar
python3 - "$TMP" <<'PY' || { echo "::error::JSON inválido; nada foi publicado em $RAMO"; exit 1; }
import json, os, sys
ruim = []
for d, _, fs in os.walk(sys.argv[1]):
    for f in fs:
        if f.endswith((".json", ".geojson")):
            p = os.path.join(d, f)
            try:
                with open(p, encoding="utf-8-sig") as a: json.load(a)
            except Exception as e: ruim.append(f"{os.path.relpath(p, sys.argv[1])}: {e}")
print("\n".join(ruim)); sys.exit(1 if ruim else 0)
PY
if [ "${#LISTA[@]}" = "0" ]; then echo "::error::nenhum arquivo para publicar em $RAMO"; exit 1; fi

cd "$TMP"
git init -q
git config user.name  "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git checkout -q --orphan "$RAMO"
git add -A
ARVORE="$(git write-tree)"

# mesmos dados do que já está publicado? então não envia
ANT=""
if git fetch -q --depth=1 "$URL" "refs/heads/$RAMO" 2>/dev/null; then
  ANT="$(git show FETCH_HEAD:info.json 2>/dev/null | python3 -c 'import json,sys; print(json.load(sys.stdin).get("arvore",""))' 2>/dev/null || true)"
fi
if [ "$ANT" = "$ARVORE" ]; then echo "$RAMO: dados iguais aos publicados; nada a fazer"; echo "mudou=false" >> "${GITHUB_OUTPUT:-/dev/null}"; exit 0; fi

QUANDO="$(TZ=America/Bahia date '+%d/%m/%Y %H:%M')"
git commit -q -m "Dados de $RAMO em $QUANDO"
SHA="$(git rev-parse HEAD)"
python3 - "$SHA" "$ARVORE" "${LISTA[@]}" > info.json <<'PY'
import json, os, sys, datetime
sha, arvore, arqs = sys.argv[1], sys.argv[2], sys.argv[3:]
d = {"commit": sha, "arvore": arvore,
     "gerado_em": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
     "arquivos": arqs}
# DADO_ATE_DE=<arquivo.json>: copia dele o campo "dado_ate" (hora da última medição, para a Saúde dos dados)
if os.environ.get("DADO_ATE_DE"):
    try:
        with open(os.environ["DADO_ATE_DE"], encoding="utf-8") as f:
            d["dado_ate"] = json.load(f).get("dado_ate")
    except Exception as e:
        print("aviso: dado_ate não lido:", e, file=sys.stderr)
print(json.dumps(d, ensure_ascii=False))
PY
# cópias do info.json com um nome por faixa de 10 minutos do dia (UTC): i/0.json ... i/143.json. O painel pede a da hora em que abriu,
# que o jsDelivr ainda não tem em cache; assim o dado novo chega mesmo quando ele recusa a limpeza por excesso de pedidos
mkdir -p i
for s in $(seq 0 143); do cp info.json "i/$s.json"; done
git add info.json i
git commit -q -m "info.json: $SHA"

ok=0
for i in 1 2 3; do
  if git push -q -f "$URL" "HEAD:refs/heads/$RAMO"; then ok=1; break; fi
  sleep $((i*10))
done
if [ "$ok" != "1" ]; then echo "::error::não foi possível publicar o ramo $RAMO"; exit 1; fi
echo "$RAMO publicado: dados em $SHA"
echo "mudou=true" >> "${GITHUB_OUTPUT:-/dev/null}"
# SEM_ESPERA=1: ramo lido só por outros robôs, direto do GitHub; não precisa limpar nem esperar o cache do jsDelivr
if [ -n "${SEM_ESPERA:-}" ]; then exit 0; fi

# um único purge: o info.json do ramo (duas vezes, porque logo após o push o jsDelivr ainda pode ver a versão anterior)
# e confere se o CDN já entrega o commit novo; se não, limpa de novo (até 3 vezes a mais)
for espera in 15 90 30 60 60; do
  sleep $espera
  R="$(curl -fsS -m 60 "https://purge.jsdelivr.net/gh/${REPO}@${RAMO}/info.json" || echo "aviso: purge de @$RAMO/info.json falhou")"
  if echo "$R" | grep -q '"throttled": *true'; then echo "aviso: o jsDelivr recusou a limpeza (excesso de pedidos); os painéis usam as cópias i/*.json"; break; fi
  if [ "$espera" = "15" ]; then continue; fi
  sleep 5
  if curl -fsS -m 30 "https://cdn.jsdelivr.net/gh/${REPO}@${RAMO}/info.json" 2>/dev/null | grep -q "$SHA"; then echo "jsDelivr já entrega $SHA"; break; fi
  echo "aviso: o jsDelivr ainda entrega a versão anterior de @$RAMO/info.json"
done
cd "$ORIG"
