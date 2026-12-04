"""
Cliente mínimo da API Hidro Webservice da ANA (https://www.ana.gov.br/hidrowebservice).
Credenciais: variáveis de ambiente ANA_IDENTIFICADOR e ANA_SENHA (segredos do GitHub). O token nunca é impresso.
Só biblioteca padrão.
"""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request

BASE = "https://www.ana.gov.br/hidrowebservice/EstacoesTelemetricas"
UA = "inema-fluviometria/1.0 (github actions)"


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def _acha(obj, chave):
    """procura a primeira ocorrência de uma chave (sem diferenciar maiúsculas) em um JSON aninhado"""
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k.lower() == chave.lower():
                return v
        for v in obj.values():
            r = _acha(v, chave)
            if r is not None:
                return r
    elif isinstance(obj, list):
        for v in obj:
            r = _acha(v, chave)
            if r is not None:
                return r
    return None


class ANA:
    def __init__(self):
        self.ident = os.environ.get("ANA_IDENTIFICADOR", "").strip()
        self.senha = os.environ.get("ANA_SENHA", "").strip()
        if not self.ident or not self.senha:
            raise SystemExit("faltam os segredos ANA_IDENTIFICADOR e ANA_SENHA")
        self.token = None
        self.t_token = 0

    def _req(self, rota, params=None, headers=None, tentativas=4, timeout=120):
        url = f"{BASE}/{rota}"
        if params:
            url += "?" + urllib.parse.urlencode(params, quote_via=urllib.parse.quote)
        h = {"User-Agent": UA, "Accept": "application/json"}
        h.update(headers or {})
        for i in range(tentativas):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=timeout) as r:
                    return json.loads(r.read().decode("utf-8", "replace"))
            except urllib.error.HTTPError as e:
                corpo = e.read()[:300].decode("utf-8", "replace")
                if e.code == 401 and rota != "OAUth/v1" and i == 0:
                    log("  401: renovando o token"); self.autentica(forcar=True)
                    h["Authorization"] = "Bearer " + self.token
                    continue
                if e.code in (400, 404):
                    raise RuntimeError(f"{rota}: HTTP {e.code} {corpo}")
                log(f"  {rota}: HTTP {e.code} (tentativa {i + 1})")
            except Exception as e:  # noqa
                log(f"  {rota}: {type(e).__name__} {str(e)[:120]} (tentativa {i + 1})")
            if i + 1 < tentativas:
                time.sleep(10 * (i + 1))
        raise RuntimeError("falhou: " + rota)

    def autentica(self, forcar=False):
        if self.token and not forcar and time.time() - self.t_token < 50 * 60:
            return
        j = self._req("OAUth/v1", headers={"Identificador": self.ident, "Senha": self.senha})
        tok = _acha(j, "tokenautenticacao") or _acha(j, "token")
        if not tok:
            raise RuntimeError("autenticação sem token; chaves da resposta: " + ", ".join(j.keys() if isinstance(j, dict) else []))
        self.token = tok; self.t_token = time.time()
        log("autenticado na ANA")

    def get(self, rota, params, tentativas=4, timeout=120):
        self.autentica()
        j = self._req(rota, params, headers={"Authorization": "Bearer " + self.token}, tentativas=tentativas, timeout=timeout)
        itens = j.get("items") if isinstance(j, dict) else None
        if itens is None:
            itens = _acha(j, "items") or []
        return itens if isinstance(itens, list) else [itens]
