"""Ações cuja origem não é dedutível de um consumível negociável."""


def add_services(record, by_name, groups, GGG, DB, WIKI):
    equipment = groups["equipment"]
    sockets = groups["sockets"]
    armour = groups["armour"]
    gems = groups["gem"]
    magic = groups["magic"]
    jewellery = groups["jewellery"]
    currency = {"StackableCurrency"}
    supplies = {"SoulCore"} | currency
    jewels = {"Jewel"}
    tablet = {"TowerAugmentation"}
    wiki_bench = WIKI + "Forgemaster%27s_Bench"
    db_bench = DB + "Reforging_Bench"
    temple = WIKI + "Temple_of_Atziri"
    raw = "https://repoe-fork.github.io/poe2/base_items.min.json"
    notes = "https://pathofexile2.com/community/post/"
    official = dict(available="available", status="CONFIRMED", reason="Ação descrita nas notas da GGG.")
    cross = dict(available="available", status="CROSS_VALIDATED",
                 reason="Fontes convergem sobre a operação. Conferir exceções por estado.")
    pending = dict(reason="Existência documentada. Falta reconfirmar acesso, condições ou saídas na liga.")
    unavailable = dict(available="unavailable", status="UNVERIFIED",
                       reason="Desativação em Expedition. Nenhuma reativação encontrada nas notas ou nos nove hotfixes de 1.0.0.")
    ids = lambda *names: [by_name(name) for name in names]

    yield record("trade.acquire", "Compra da entrada", "acquisition", "Trade", magic | supplies | gems,
                 "Oferta na liga correta. Conferir base, propriedades, preço, disponibilidade e quantidade.",
                 "Inicia com o estado anunciado, mediante compra. A oferta não garante liquidez.",
                 ["https://pathofexile2.com/trade", GGG], mode="choice", **cross)
    yield record("npc.reshape", "Reshape Gems", "gems", "The Hooded One", gems | {"Support Skill Gem"},
                 "Gema gerável por Uncut Gem do tipo e nível correspondentes. Ouro exigido pelo NPC.",
                 "Converte em gema bruta de mesmo tipo e nível. Não presumir preservação de outros atributos.",
                 [GGG], ids=ids("Gold"), mode="deterministic", **official)
    yield record("npc.gamble", "Gamble", "acquisition", "Gambler", equipment,
                 "Ouro e compra disponível. Omen of Gambling altera consumo.",
                 "Gera item desconhecido da categoria comprada. Registrar a revelação.",
                 [WIKI+"Gambling", raw], ids=ids("Gold"), **pending)
    yield record("npc.buy", "Comprar do vendedor", "acquisition", "Vendor", equipment | currency,
                 "Ouro e estoque apresentado pelo vendedor.", "Escolhe oferta observada.",
                 [WIKI+"Disenchanting",raw], ids=ids("Gold"), mode="choice", **pending)
    yield record("npc.sell", "Vender", "exchange", "Vendor", equipment,
                 "Item vendável. Conferir oferta em ouro.", "Transfere item por ouro. Rever Omen of Bartering.",
                 [WIKI+"Disenchanting",raw], mode="observation", **pending)
    for name, output in [("Magic","Transmutation Shard"), ("Rare","Regal Shard"), ("Unique","Chance Shard")]:
        yield record("npc.disenchant."+name.lower(), "Disenchant " + name, "exchange", "Disenchanter",
                     equipment, "Item elegível de raridade "+name+".",
                     "Destrói o item por "+output+(". Conferir quantidade por número de afixos." if name == "Rare" else "."),
                     [WIKI+"Disenchanting", DB+"Currency"], outputId=by_name(output), **pending)
    for material in ("Orb of Transmutation","Orb of Augmentation","Regal Orb","Exalted Orb","Chaos Orb"):
        for before, after in [("Perfect ","Greater "), ("Greater ","")]:
            key = by_name(before+material)
            target = by_name(after+material)
            yield record("npc.split."+key.split("/")[-1], "Disenchant "+before+material, "exchange",
                         "Disenchanter", currency, "Verifique a prévia da variante antes de confirmar.",
                         "Uma unidade vira três de "+after+material+".", [WIKI+"Disenchanting", DB+"Currency"],
                         ids=[key], outputId=target, outputCount=3, mode="deterministic", **pending)
    yield record("salvage.destroy", "Salvage", "salvage", "Salvage Bench",
                 sockets | {"Sceptre","UtilityFlask"} | groups["flask"],
                 "Finding the Forge com Renly. Item elegível com qualidade ou encaixes.",
                 "Consome o item e os Augments. A classe determina o material de qualidade. Encaixes dão Artificer’s Shards.",
                 [GGG,WIKI+"Salvage_Bench"], **pending)
    yield record("bench.reroll", "Reforjar equipamento", "reforge", "Forgemaster’s Bench", equipment | jewels | {"Relic"},
                 "Três identificados da mesma base e raridade admitida. Únicos de mesmo nome. Sem corrupção ou espelho.",
                 "Consome os três. Em regra conserva variante e raridade com menor ilvl de entrada. Rerrola linhas, qualidade e encaixes.",
                 [GGG,wiki_bench], **cross)
    for name, parts in [("Pearlescent Amulet", ["Jade Amulet","Amber Amulet","Lapis Amulet"]),
                        ("Diamond", ["Ruby","Emerald","Sapphire"]),
                        ("Time-Lost Diamond", ["Time-Lost Ruby","Time-Lost Emerald","Time-Lost Sapphire"])]:
        out = by_name(name)
        yield record("bench.special."+out.split("/")[-1], name, "reforge", "Forgemaster’s Bench",
                     {"Amulet"} if name.endswith("Amulet") else jewels,
                     "Três entradas diferentes de mesma raridade permitida e identificadas, sem corrupção ou espelho.",
                     "Consome as três para criar "+name+". Nível e demais propriedades da variante ainda a confirmar.",
                     [db_bench,wiki_bench], ids=ids(*parts), outputId=out, **cross)
    yield record("bench.tablet", "Reforjar Tablet", "reforge", "Forgemaster’s Bench", tablet,
                 "Três Tablets do mesmo tipo e pelo menos mágicos.",
                 "Novas linhas e junção dos usos, com teto informado de dez. Verificar variante.",
                 [wiki_bench,WIKI+"Tablet"], **pending)
    for slug, group, classes in [("greater","Greater Essences",currency),("perfect","Perfect Essences",currency),
                                  ("soul","Soul Cores comuns",{"SoulCore"}),("catalyst","Catalysts",currency),
                                  ("wombgift","Wombgifts",{"BrequelFruit"})]:
        yield record("bench.random."+slug, "Reforjar "+group, "reforge", "Forgemaster’s Bench", classes,
                     "Três unidades permitidas do mesmo tipo.", "Consome três para obter um resultado aleatório da família.",
                     [wiki_bench], **pending)
    yield record("well.reveal", "Revelar e escolher", "desecration", "Well of Souls", equipment | jewels,
                 "Linha desecrada ainda oculta. Acesso ao Well of Souls. Conferir Omen of Abyssal Echoes antes de revelar.",
                 "Observar três opções do mesmo lado e escolher uma. Echoes permite renovar uma vez. Tarifa adicional não confirmada.",
                 [WIKI+"Abyss", DB+"Abyss", DB+"The_Well_of_Souls", DB+"Omen_of_Abyssal_Echoes",
                  "https://www.poe2wiki.net/index.php?title=Desecrated_modifier&oldid=138150", raw],
                 mode="choice", optionCount=3, additionalCostStatus="UNKNOWN", **cross)
    yield record("castle.reforge", "Resolver Forgemarks e Bloodmarks", "castle", "Reforging Bench",
                 equipment | jewels, "Acesso à bancada da liga e item com marca. Distinguir melhoria de tier.",
                 "Processa as marcas para produzir linhas protegidas. Verificar nível, grupo e alternativas por marca.",
                 [GGG,DB+"Conquerors_of_Wraeclast",WIKI+"Forgemark"], **official)
    yield record("castle.treasury", "Conquistar castelo", "castle", "Varric", currency,
                 "Progredir nas missões e abrir o tesouro após a conquista.", "Pode fornecer materiais de marca.",
                 [GGG,DB+"Conquerors_of_Wraeclast"], **official)
    yield record("expedition.recombine", "Recombinator", "recombination", "Expedition", [],
                 "Bancada desativada.", "Operação histórica sem transição permitida no catálogo.",
                 [DB+"Recombinator",DB+"Expedition",GGG], **unavailable)
    yield record("expedition.inscribe", "Inscrever Runeshape", "runeshaping", "Verisium Remnant",
                 supplies | gems | {"Support Skill Gem"}, "Encontro disponível, nível e espaços para completar a inscrição.",
                 "Escolher sequência conforme runas reveladas e concluir o encontro para obter a recompensa.",
                 [WIKI+"Expedition",DB+"Runeshape_Combinations"], mode="choice", **pending)
    yield record("expedition.legacy", "Legado de item único", "augments", "Aldur’s Legacy",
                 equipment, "Único compatível e receita de legado conhecida.",
                 "Destrói o único para gerar o componente. Não reinserir no mesmo único de origem.",
                 [GGG,db_bench], ids=ids("Aldur's Legacy"), **cross)
    yield record("expedition.runeforge", "Runeforging", "runeforging", "Verisium Anvil", armour,
                 "Acesso liberado, base permitida, quantidade de Verisium da receita. Não corrompido, espelhado ou santificado.",
                 "Muda a base e as defesas, incluindo Runic Ward. Preserva modificações da habilidade concedida.",
                 [GGG,DB+"Runeforging",WIKI+"Runeforging"], ids=ids("Verisium"), **cross)
    yield record("expedition.unique", "Unique Runeforging", "runeforging", "Verisium Anvil", groups["weapon"] | armour,
                 "Desbloqueio, único e insumos exatos da versão. Avaliar estágio prévio.",
                 "Transforma a base elegível. Alguns únicos admitem novo estágio ou variantes sorteadas.",
                 [GGG,DB+"Runeforging",WIKI+"Runeforging"], **cross)
    yield record("delirium.instill", "Instil", "instilling", "The Withered Willow", {"Amulet"},
                 "Bancada de Delirium, amuleto elegível e sequência correta de três emoções comuns.",
                 "Aloca a passiva escolhida e substitui a anterior no caso simples. Distinguir amuletos de múltiplas alocações.",
                 [DB+"Diluted_Liquid_Ire",DB+"Liquid_Emotions",WIKI+"Liquid_Emotion"],
                 mode="deterministic", **cross)
    yield record("delirium.raven", "Instil em Raven-Touched", "instilling", "The Withered Willow", {"Helmet"},
                 "Propriedade Raven-Touched ativa e compatibilidade confirmada.",
                 "Permite alocação fora do amuleto. Verificar perda após substituir o componente.",
                 [WIKI+"Liquid_Emotion","https://repoe-fork.github.io/poe2/augments.min.json"], **pending)
    yield record("ritual.favours", "Favours", "acquisition", "Ritual Altar", equipment | supplies | {"Omen"},
                 "Concluir altares e observar ofertas e Tribute.", "Escolher aquisição, adiar ou renovar ofertas disponíveis.",
                 [WIKI+"Ritual", GGG], mode="choice", **pending)
    yield record("breach.mail", "Grasping Mail", "unique-recipes", "The Genesis Tree", {"Ring"},
                 "Receita especial de 60 Breach Rings. Conferir a árvore.",
                 "Produz armadura rara não identificada. A composição dos afixos é desconhecida.",
                 [db_bench,WIKI+"Genesis_Tree"], ids=ids("Breach Ring"), quantity=60, **pending)
    yield record("breach.core", "Origin Core", "combine", "Tower of Origins", {"PinnacleKeyStackable"},
                 "Origin Cradle e Origin Spark no encontro.", "Combina as duas partes em Origin Core.",
                 [db_bench,raw], ids=ids("Origin Cradle","Origin Spark"), outputId=by_name("Origin Core"),
                 mode="deterministic", **cross)
    yield record("unique.taming", "The Taming", "unique-recipes", "Azmerian Ranges", {"Ring"},
                 "Berek's Grip, Berek's Pass e Berek's Respite. Conferir local e acesso.",
                 "Receita candidata de combinação dos três únicos.", [db_bench], **pending)
    yield record("class.prospero", "Prospero’s Coin", "class-specific", "Assassin", {"AssassinCoin"},
                 "Prospero’s Blade alocado na Ascendência.", "Obter e encaixar a moeda. Tiers altos afetados pelo Hotfix 7.",
                 [notes+"4505",DB+"Prosperos_Coin"], **cross)
    yield record("class.legacy", "Runic Meridian Tattoos", "class-specific", "Martial Artist", {"SoulCore"},
                 "Ascendência e componente compatível. Não usar Socket-bound de Aldur’s Legacy.",
                 "Aplica o componente na tatuagem conforme as restrições de personagem.", [GGG], **official)
    yield record("atlas.grant", "Corrupted Precursor Beacon", "acquisition", "Atlas", equipment,
                 "Encontrar a fonte de recompensa e observar ofertas.",
                 "Selecionar recompensa disponível. Armas podem ter a opção garantida of Unmaking.", [GGG], mode="choice", **official)
    yield record("atlas.essence", "Archaic Corruption", "encounter", "Doryani", currency,
                 "Opção de mestre habilitada e corrupção da Essence.", "A opção acrescenta chance de corrupção adicional. Não confundir com corrupção do monstro.",
                 [GGG], **official)
    yield record("atlas.rare-tablet", "Reverse Transcription / Partial Translation", "access", "Atlas", tablet,
                 "Documentar passivas alocadas antes de escolher a ação.",
                 "Modifica disponibilidade de raridade rara e limite de afixos, até quatro com ambas.",
                 [WIKI+"Tablet"], **pending)

    # Salas oferecem uso local, por vezes em alternativa à retirada da currency.
    for slug, name, classes, need, result in [
        ("regal","Regal Workbench",equipment,"Equipamento mágico","Torna raro e acrescenta uma linha."),
        ("alchemy","Alchemy Workbench",equipment,"Equipamento normal ou mágico","Gera raro com quatro linhas aleatórias."),
        ("exalt","Exalted Workbench",equipment,"Equipamento raro com espaço","Adiciona uma linha aleatória."),
        ("quality","Forging Workbench",sockets | {"Sceptre"},"Arma ou armadura permitida","Aumenta qualidade."),
        ("socket","Forging Mechanism",sockets,"Equipamento com capacidade","Adiciona um encaixe de Augment."),
        ("masterwork","Masterwork Forge",sockets | {"Sceptre","Ring","Amulet"},"Qualidade no limite","Supera o teto sob risco de corrupção."),
        ("gemquality","Gemcutting Mechanism",gems,"Gema de habilidade elegível","Aumenta a qualidade."),
        ("gemcorrupt","Gem Corrupter",gems,"Gema já corrompida","Nova alteração ou destruição."),
        ("core","Soul Core Infuser",{"SoulCore"},"Soul Core elegível","Duplica, transforma ou destrói."),
        ("corrupt","Corruption Altar",equipment | jewels,"Item modificável","Corrupção inicial."),
        ("second","Corruption Instiller",equipment | jewels,"Equipamento ou Jewel corrompido","Nova alteração ou destruição."),
        ("limb","Transcension Device",{"IncursionArm","IncursionLeg"},"Acesso ao Flesh Surgeon","Substitui membro, benefício perdido ao morrer."),
        ("morph","Morphology Mechanism",equipment,"Único corrompido","Modifica um único corrompido."),
        ("extract","Extraction Workbench",sockets | {"Sceptre"},"Item com Augments","Destrói o item e recupera componentes não vinculados."),
        ("tablet","Infusão de Tablet",tablet,"Tablet elegível","Alteração imprevisível. Confirmar possibilidade de perda.")]:
        yield record("temple."+slug, name, "temple", "Temple of Atziri", classes,
                     need+". Sala, dispositivo e uso disponíveis.", result, [temple], **pending)

    for slug, name, classes, effect in [
        ("king","Head of the King", "MapFragment","Entregar a Aoife em Caer Tarth."),
        ("breach","Breachlord Sac","MapFragment","Entregar ao Dreamer no Monastery of the Keepers."),
        ("audience","An Audience with the King","MapFragment","Revelar Crux of Nothingness no Atlas."),
        ("kulemak","Kulemak's Invitation","MapFragment","Acessar o encontro em Well of Souls."),
        ("raven","Raven's Reflection","MapFragment","Levar ao espelho em The Withered Willow."),
        ("triskelion","The Triskelion Reforged","MapFragment","Falar com Makoru, seguir para Fallen Star."),
        ("vault","Idol of Estazunti","MapFragment","Usar com Waystone para acessar Sealed Vault."),
        ("origin","Origin Core","PinnacleKeyStackable","Transportar até o topo de Tower of Origins.")]:
        yield record("access."+slug, name, "access", "Atlas", {classes},
                     "Desbloqueio de acesso, sem atribuir preço ao encontro.", effect, [raw], ids=ids(name), **pending)
    for slug, names, target in [
        ("sevira",["Sevira's First Signet","Sevira's Second Signet","Sevira's Third Signet"], "Sanguar Sanctuary"),
        ("trial",["Cowardly Fate","Deadly Fate","Victorious Fate"], "Trialmaster"),
        ("crisis",["Ancient Crisis Fragment","Faded Crisis Fragment","Weathered Crisis Fragment"],"The Burning Monolith"),
        ("calamity",["Primary Calamity Fragment","Secondary Calamity Fragment","Tertiary Calamity Fragment"],"The Burning Monolith")]:
        yield record("access."+slug, target+" — "+slug, "access", "Encontro",
                     {"MapFragment" if slug=="trial" else "PinnacleKeyStackable"},
                     "Local e componentes desta variante.", "Acesso ao encontro. Não estima a chance das recompensas.",
                     [raw],ids=ids(*names), **pending)

    for slug, name, class_id, place, requirement, result, page in [
        ("reliquary", "Reliquary Key", "VaultKey", "Reliquary Vault", "Chave compatível no Atlas.",
         "Consome a chave e abre portais para o cofre com recompensa específica da variante.",
         [WIKI+"Reliquary_Key", DB+"Twilight_Reliquary_Key"]),
        ("barya", "Djinn Barya", "ItemisedSanctum", "Trial of the Sekhemas", "Moeda de prova no Relic Altar.",
         "Acesso à prova. A área da moeda condiciona o número de andares.",
         [WIKI+"Djinn_Barya",DB+"Djinn_Barya"]),
        ("ultimatum", "Inscribed Ultimatum", "UltimatumKey", "Temple of Chaos", "Inscrição com nível de área adequado.",
         "Acessa Trial of Chaos, com quantidade de salas condicionada à entrada.",
         [WIKI+"Inscribed_Ultimatum",DB+"Inscribed_Ultimatum"]),
        ("breachstone", "Breachstone", "Breachstone", "Atlas", "Breachstone disponível.",
         "Revela Breach Strongholds no Atlas.", [raw, DB+"Breachstone"]),
        ("logbook", "Expedition Logbook", "Expedition2Logbooks", "Atlas", "Nó de Logbook Expedition. Conferir Saga ativa.",
         "Consome o Logbook para revelar a expedição.", [raw,DB+"Expedition"])]:
        yield record("access."+slug, name, "access", place, {class_id}, requirement, result, page, **pending)
