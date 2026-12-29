"""Makes the Portugal-Portuguese table (i18n/pt.json) from the Brazilian one (i18n/br.json): spelling and everyday words."""
import json, re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent / "i18n"
W = [  # Brazil -> Portugal (whole words, case kept)
    ("registros", "registos"), ("registro", "registo"), ("registrar-se", "registar-se"), ("registre-se", "registe-se"), ("registrá-lo", "registá-lo"),
    ("registrados", "registados"), ("registrado", "registado"), ("registrar", "registar"), ("Registre", "Registe"), ("registre", "registe"),
    ("contatos", "contactos"), ("contato", "contacto"), ("contate", "contacte"), ("câmera", "câmara"), ("baixar", "transferir"), ("Baixe", "Transfira"),
    ("excluir", "eliminar"), ("Excluir", "Eliminar"), ("salvar", "guardar"), ("Salvar", "Guardar"), ("salvos", "guardados"), ("Salve", "Guarde"),
    ("arquivo", "ficheiro"), ("celular", "telemóvel"), ("Busque", "Pesquise"), ("Buscar", "Pesquisar"), ("buscar", "pesquisar"),
    ("Carregando…", "A carregar…"), ("compartilhados", "partilhados"), ("compartilhado", "partilhado"), ("Compartilhe", "Partilhe"),
    ("compartilhar", "partilhar"), ("Compartilhar", "Partilhar"), ("curtidas", "gostos"), ("senha", "palavra-passe"), ("Senha", "Palavra-passe"), ("usuários", "utilizadores"),
    ("usuário", "utilizador"), ("Clima para voar", "Meteorologia para voar"), ("o clima", "a meteorologia"), ("clima", "meteorologia"),
    ("Previsão do tempo", "Meteorologia"), ("time", "equipa"), ("ônibus", "autocarro"), ("trem", "comboio"), ("tela", "ecrã"),
    ("chip", "cartão SIM"), ("Patrimônio", "Património"), ("Mônaco", "Mónaco"), ("Gênova", "Génova"), ("Colônia", "Colónia"),
    ("Tchéquia", "Chéquia"), ("tcheco", "checo"), ("Irã", "Irão"), ("Quênia", "Quénia"), ("polonês", "polaco"), ("Amsterdã", "Amesterdão"),
    ("Munique", "Munique"), ("Gizé", "Gizé"), ("Alfândega", "Alfândega"), ("ônus", "ónus"), ("econômico", "económico"), ("prêmio", "prémio"),
    ("Mais de", "Mais de"), ("dá para", "é possível"), ("Dá para", "É possível"), ("dá para voar", "é possível voar"),
    ("Formação", "Formação"), ("Entre em contato", "Contacte"), ("Fale com o", "Contactar o"), ("de graça", "gratuitamente"),
    ("Grátis", "Grátis"), ("Teste", "Teste"), ("Turim", "Turim"), ("Medalhas", "Medalhas"), ("Minhas medalhas", "As minhas medalhas"),
    ("Meus drones", "Os meus drones"), ("Meus alertas", "Os meus alertas"), ("nosso servidor", "o nosso servidor"), ("Minhas viagens", "As minhas viagens"), ("Meus dados", "Os meus dados"), ("Minha conta", "A minha conta"),
    ("meus dados", "os meus dados"), ("minha conta", "a minha conta"), ("meu drone", "o meu drone"), ("seu drone", "o seu drone"),
    ("Sua checklist", "A sua checklist"), ("Sua viagem", "A sua viagem"), ("Seus direitos", "Os seus direitos"), ("Ainda não verificamos", "Ainda não verificámos"),
    ("Moçambique", "Moçambique"), ("Vietnã", "Vietname"), ("Cingapura", "Singapura"), ("Madagascar", "Madagáscar"),
    ("ação", "ação"), ("aplicativo", "aplicação"), ("eletrônico", "eletrónico"), ("eletrônica", "eletrónica"), ("Passe o mouse", "Passe o rato"), ("mouse", "rato"), ("polícia", "polícia"), ("app", "app"), ("Detalhes", "Detalhes"), ("rodada", "ronda"), ("multa", "coima"),
]
br = json.loads((R / "br.json").read_text(encoding="utf-8"))
out = {}
for k, v in br.items():
    for a, b in W:
        if a != b:
            v = re.sub(r"(?<![\wÀ-ÿ])" + re.escape(a) + r"(?![\wÀ-ÿ])", b, v)
    v = re.sub(r"\bestá ([a-zà-ú]+)ndo\b", lambda m: "está a " + m.group(1) + "r", v)
    for a2, b2 in [("precisa se ", "precisa de se "), ("precisam se ", "precisam de se "), ("em outro", "noutro"), ("em outra", "noutra"),
                   ("em um ", "num "), ("em uma ", "numa "), ("para você", "para si"), ("cobre você", "o cobre"), ("manter você conectado", "mantê-lo com sessão iniciada"),
                   ("no exterior", "no estrangeiro"), ("prédios", "edifícios"), ("banco de dados", "base de dados"), ("esportes", "desporto"),
                   ("shows", "concertos"), ("Baixar", "Transferir"), ("Câmera", "Câmara"), ("conectado", "ligado"), ("Entre com", "Inicie sessão com"),
                   ("Contato", "Contacto"), ("Registro", "Registo"), ("Excluir", "Eliminar")]:
        v = re.sub(r"(?<![\wÀ-ÿ])" + re.escape(a2.strip()) + (r"(?![\wÀ-ÿ])" if not a2.endswith(" ") else " "), b2.strip() + (" " if a2.endswith(" ") else ""), v)
    v = {"Entrar": "Iniciar sessão", "Sair": "Terminar sessão"}.get(v, v)
    v = re.sub(r"(^|[.!?] )Você ([a-zà-ú])", lambda m: m.group(1) + m.group(2).upper(), v)
    v = re.sub(r"\bSe você ", "Se ", v)
    v = re.sub(r" você (?=[a-zà-ú])", " ", v)
    def art(m):
        before = v[:m.start()].split()
        prev = before[-1].lower() if before else ""
        if prev in ("o", "a", "os", "as", "do", "no", "ao", "da", "na", "dos", "nos", "das", "nas", "pelo", "pela", "num", "numa", "à", "aos", "às"):
            return m.group(1)
        return {"seu": "o seu", "sua": "a sua", "seus": "os seus", "suas": "as suas"}[m.group(1)]
    v = re.sub(r"\b(seu|sua|seus|suas)\b", art, v)
    v = re.sub(r"(^|[.!?] )([oa]s?) (seu|sua|seus|suas)\b", lambda m: m.group(1) + m.group(2).capitalize() + " " + m.group(3), v)
    v = re.sub(r"\b(os|as|o|a) \1 (seus|suas|seu|sua)\b", r"\1 \2", v)
    out[k] = v
(R / "pt.json").write_text(json.dumps(out, ensure_ascii=False, indent=0, sort_keys=True), encoding="utf-8")
print(len(out))
