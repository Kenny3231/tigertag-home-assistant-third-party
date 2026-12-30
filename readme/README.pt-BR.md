[English](../README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Português](README.pt.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [简体中文](README.zh-Hans.md)

🌐 **[Site](https://kenny3231.github.io/tigertag-home-assistant-third-party/?lang=pt-BR)**

# tigertag-home-assistant-third-party — Integração para o Home Assistant

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Kenny3231/tigertag-home-assistant-third-party.svg)](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases)
![Maintenance](https://img.shields.io/maintenance/yes/2026.svg)

> **⚠️ Aviso**: Esta integração é um projeto comunitário **não oficial e não afiliado** ao TigerTag Project. Ela usa a API pública da TigerTag e não é endossada, apoiada nem mantida pelo TigerTag Project.

---

## Sobre

Esta integração para o Home Assistant permite sincronizar o seu inventário de carretéis de filamento [TigerTag](https://tigertag.io) diretamente no Home Assistant.

Ela inclui:
- Uma **integração HA** (sensores, entidades number) para cada carretel
- Um **cartão Lovelace personalizado** (`tigertag-card`) para gerenciar visualmente o seu estoque

---

## Funcionalidades

- 📦 **Inventário sincronizado** — todos os seus carretéis TigerTag no HA, atualizados ao vivo (atualização completa somente se a conexão ao vivo cair + botão manual)
- ⚖️ **Alteração de peso** — altere o peso restante diretamente pelo cartão ou por um serviço HA
- 🔗 **Twin Tag** — desduplicação automática dos carretéis com 2 chips RFID, propagação de estante/peso para os dois UIDs
- 🖼️ **Imagens de produto** — foto oficial para os TigerTag+, SVG colorido dinâmico para os TigerTag clássicos
- 🗄️ **Estantes de armazenamento** — atribua cada carretel a uma estante, um nível (A, B, C…) e uma posição (1, 2, 3…)
- 🏭 **Integração Bambu Lab** — envio da configuração do filamento para o AMS da sua impressora, incluindo seus perfis personalizados do Bambu Studio, oferecidos apenas em impressoras compatíveis
- 🧱 **Visualização de estantes** — estantes e AMS visuais, arrastar e soltar, slots bloqueáveis, sensores de temperatura / umidade com alertas
- 🔄 **Configurações compartilhadas** — o layout da visualização de estantes é salvo no Home Assistant e é idêntico em todos os seus dispositivos
- 🏆 **Parte social (opção)** — missões, TigerSquad, troféus, amigos
- 🧊 **Oficina 3D (beta)** — Adiciona à barra lateral uma visão 3D das suas estantes, carretéis e impressoras.
- 📊 **Sensor de estatísticas** — número de carretéis, peso total, estoque baixo, carretéis no AMS, grade das estantes
- 🌡️ **Parâmetros de impressão** — temperaturas do bico/mesa e secagem expostas como atributos
- 🗑️ **Limpeza automática** — os carretéis excluídos no app TigerTag desaparecem do HA
- 🌍 **Traduções** — Français, English, Deutsch, Español, Italiano, Nederlands, Polski, Português, Português (Brasil), Русский, Türkçe, 简体中文
- 🔐 **Segurança v3** — senha nunca armazenada, gravações no Firestore atômicas e validadas

---

## Pré-requisitos

- Home Assistant 2024.1 ou superior
- Conta TigerTag
- [HACS](https://hacs.xyz) instalado

### Opcional
- Integração [ha-bambulab](https://github.com/greghesp/ha-bambulab) para o envio ao AMS da Bambu Lab

---

## Instalação via HACS

### Método recomendado (HACS)

1. Abra o HACS no Home Assistant
2. Clique no menu ⋮ → **Repositórios personalizados**
3. Adicione a URL: `https://github.com/Kenny3231/tigertag-home-assistant-third-party`
4. Categoria: **Integração**
5. Clique em **TigerTag** → **Baixar**
6. Reinicie o Home Assistant

### Instalação manual

1. Copie a pasta `custom_components/tigertag/` para a sua pasta `config/custom_components/`
2. Reinicie o Home Assistant

---

## Configuração

### 1. Adicionar a integração

**Configurações → Dispositivos e serviços → Adicionar integração → TigerTag**

Escolha o seu modo de autenticação:

#### Modo e-mail / senha
Informe o seu endereço de e-mail e a senha da TigerTag. A senha serve **apenas** para obter
um token de sessão do Firebase: ela **nunca é salva** no Home Assistant (desde a v3).
Se a sessão expirar, o Home Assistant exibe uma notificação “Reautenticação necessária”.

#### Modo token
Cole o refresh token do Firebase obtido com o aplicativo [TigerTag-Token 1.1.0.exe](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases) (código-fonte: [tools/tigertag-token](../tools/tigertag-token)) disponível no GitHub. O endereço de e-mail é opcional neste modo.

### 2. Opções

**Configurações → Dispositivos e serviços → TigerTag → Configurar**:

| Opção | Padrão | Descrição |
|-------|--------|-----------|
| Intervalo de atualização | 5 min | Usado somente quando a conexão ao vivo cai: caso contrário, nada é lido novamente. Mínimo de 5 min (recomendação da TigerTag para limitar a carga no Firestore) |
| Limite de estoque baixo | 250 g | Usado pelo sensor de estatísticas e pelos cartões |
| Ativar recursos sociais e de gamificação | desativada | Missões, TigerSquad, XP, chips, apoio, troféus, amigos, notificações (dispositivo “TigerTag Social”) |
| Mostrar a oficina 3D na barra lateral (beta) | ativada | Adiciona à barra lateral uma visão 3D das suas estantes, carretéis e impressoras. Recurso beta: você pode desativá-lo aqui a qualquer momento. Para exibi-la em um painel, use um cartão de página web (`iframe`) com a URL `/tigertag_3d/index.html`. |

### 3. Adicionar os recursos Lovelace (somente modo YAML)

Os arquivos são servidos diretamente pela integração. No **modo YAML**, adicione em `configuration.yaml`:

```yaml
lovelace:
  resources:
    - url: /local/tigertag-card.js
      type: module
    - url: /local/tigertag-nfc-card.js
      type: module
    - url: /local/tigertag-quests-card.js
      type: module
    - url: /local/tigertag-trophies-card.js
      type: module
    - url: /local/tigertag-social-card.js
      type: module
    - url: /local/tigertag-squad-card.js
      type: module
    - url: /local/tigertag-stock-card.js
      type: module
```

No **modo UI**, o recurso é registrado automaticamente.

### 4. Adicionar os cartões ao painel

| Cartão | Conteúdo |
|--------|----------|
| `custom:tigertag-card` | Inventário: grade, tabela, estantes e AMS |
| `custom:tigertag-nfc-card` | Carretel escaneado por NFC |
| `custom:tigertag-quests-card` | Missões do dia (opção social) |
| `custom:tigertag-trophies-card` | Álbum de troféus (opção social) |
| `custom:tigertag-social-card` | Perfil, amigos, solicitações, notificações (opção social) |
| `custom:tigertag-squad-card` | Selo TigerSquad (opção social) |
| `custom:tigertag-stock-card` | Compras e estoque: valor do estoque, carretéis a repor, carrinho, listas, TigerScale |

```yaml
type: custom:tigertag-card
grid_options:
  columns: 48
  rows: auto
```

---

<!-- Parte mobile oculta por enquanto
## Aplicativo móvel TigerHome NFC (Android)

O app Flutter TigerHome NFC (≥ 1.6.0) é mantido em um repositório local privado.

1. Instale o APK TigerHome NFC 1.6.0 no celular.
2. No Home Assistant, abra o cartão TigerTag → botão **QR** (ou o painel *TigerHome NFC*), dê um nome ao celular → **Gerar QR de pareamento**.
3. No app: **Configuração → Escanear QR** (ou código manual). Só isso.

Depois: coloque o celular sobre um carretel → a ficha é aberta (peso, localização, temperaturas, TD HueForge,
conteúdo do chip decodificado offline) e, se a opção estiver ativa, o cartão TigerTag do Home Assistant mostra o mesmo carretel.

### Modelo de segurança

| Antes (v1/v2) | Agora (v3) |
|---------------|------------|
| Token HA de *longa duração* (acesso de **administrador completo** à casa) digitado no cartão, armazenado no `localStorage` do navegador e colocado **em texto puro no QR** | O QR contém um **código de uso único válido por 10 min**; o app o troca por um **token de dispositivo** |
| Token armazenado em texto puro nas preferências do Android | Token no **Keystore do Android** (EncryptedSharedPreferences), backups do Android desativados |
| O token abria toda a API do Home Assistant | O token abre **somente** `/api/tigertag/mobile/*`: inventário, leitura, peso — nada mais |
| Sem revogação | Lista de dispositivos + **revogação** no cartão / no painel |
| Biblioteca QR carregada de um CDN externo | Biblioteca QR embutida, servida pelo Home Assistant |
| — | O Home Assistant armazena apenas o **SHA-256** do token; proteção contra força bruta (429) + banimento de IP nativo do HA |
| — | O app se recusa a enviar o token por **HTTP fora da rede local** (HTTPS obrigatório remotamente) |

API exposta (autenticação `Authorization: Bearer ttm1.<id>.<secret>`):

| Método | Caminho | Função |
|--------|---------|--------|
| POST | `/api/tigertag/mobile/pair` | troca do código de pareamento (sem token) |
| GET / DELETE | `/api/tigertag/mobile/device` | estado / despareamento pelo app |
| GET | `/api/tigertag/mobile/inventory` | lista dos carretéis (twins desduplicados) |
| GET | `/api/tigertag/mobile/spool/{uid}` | ficha de um carretel |
| POST | `/api/tigertag/mobile/scan` | leitura NFC (abre a ficha no HA, resolve os rótulos do chip) |
| POST | `/api/tigertag/mobile/weight` | atualização do peso (twin incluído) |
| GET | `/api/tigertag/mobile/states[/{entity_id}]` | equivalente filtrado de `/api/states`: **somente** `sensor.tigertag_*` e slots AMS Bambu |
| POST | `/api/tigertag/mobile/services/{service}` | somente serviços TigerTag (peso, tara, estante, AMS, scan, refresh) |
| POST | `/api/tigertag/mobile/bambu_profiles` | perfis de filamento Bambu para um carretel + um slot AMS |

---

-->

## Entidades criadas

Para cada carretel TigerTag:

| Entidade | Tipo | Descrição |
|----------|------|-----------|
| `sensor.tigertag_{uid}` | Sensor | Peso disponível + todos os atributos |
| `number.tigertag_{uid}` | Number | Peso editável |

### Sensor global

| Entidade | Descrição |
|----------|-----------|
| `sensor.tigertag_statistiques` | Estatísticas globais + dados das estantes |
| `sensor.tigertag_a_racheter`, `_valeur_stock` | Reposição e valor do estoque |
| `sensor.tigertag_listes`, `_panier`, `_favoris`, `_balances` | Listas, carrinho, favoritos, TigerScale (não lido por enquanto) |
| `sensor.tigertag_quetes`, `_tigersquad`, `_xp`, `_puces`, `_puces_certifiees`, `_soutien`, `_trophees`, `_amis`, `_demandes_ami`, `_notifications` | Opção social |

Eventos para as suas automações (opção social): `tigertag_new_trophy`, `tigertag_friend_request`.

### Atributos do sensor de carretel

| Atributo | Descrição |
|----------|-----------|
| `uid` | Identificador único do chip RFID |
| `brand` | Marca |
| `material` | Material (PLA, PETG, ABS…) |
| `color_name` | Nome da cor |
| `color_hex` | Cor em hexadecimal (#rrggbb) |
| `img_url` | URL da imagem do produto (TigerTag+) |
| `nozzle_temp_min/max` | Temperaturas de bico recomendadas |
| `bed_temp_min/max` | Temperaturas de mesa recomendadas |
| `dry_temp` | Temperatura de secagem |
| `dry_time_hours` | Duração da secagem |
| `ams_location` | Posição no AMS Bambu Lab (ex.: `sensor.p2s_ams_1_emplacement_1`) |
| `rack_id` | Identificador Firestore da estante |
| `rack_level` | Nível na estante (índice a partir de 0, exibido como A/B/C no cartão) |
| `rack_position` | Posição no nível (índice a partir de 0, exibido como 1/2/3 no cartão) |
| `has_twin` | `true` se o carretel tiver 2 chips RFID |
| `twin_uid` | UID do chip gêmeo |
| `is_plus` | `true` se TigerTag+ / TigerData+ |
| `tier` | `TigerTag`, `TigerTag+`, `TigerTag Init`, `TigerData`, `TigerData+` (terminologia oficial) |
| `td` | Transmission Distance HueForge |
| `message` / `emoji` | Mensagem livre do chip |
| `low_stock` | `true` abaixo do limite configurado |
| `container_weight` | Tara oficial (g) |
| `link_msds/tds/rohs/reach` | Links para as fichas técnicas |

### Atributos do sensor de estatísticas

| Atributo | Descrição |
|----------|-----------|
| `count_unique` | Número de carretéis únicos |
| `total_weight_kg` | Peso total do estoque (kg) |
| `count_low_stock` | Carretéis abaixo do limite de estoque baixo (opção, 250 g por padrão) |
| `low_stock_uids` | Lista dos UIDs com estoque baixo (prático para automações) |
| `count_digital` | Carretéis TigerData (sem chip) |
| `racks` | Grade completa das estantes com a posição de cada carretel |
| `ui_settings` | Preferências compartilhadas da visualização de estantes |
| `live` | `true` quando as alterações da TigerTag chegam ao vivo |

---

## Serviços disponíveis

### `tigertag.update_spool_weight`
Atualiza o peso de um carretel. Gerencia automaticamente os Twin Tags.

```yaml
service: tigertag.update_spool_weight
data:
  uid: "1D01FDF60D1080"
  weight: 750
  container_weight: 0  # tara já subtraída pelo cartão
```

### `tigertag.set_spool_rack`
Atribui um carretel a uma estante, um nível e uma posição. Propagado automaticamente ao Twin Tag. Libera o ocupante anterior do slot em caso de conflito.

```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: "s532byruI7MAwacTHus0"
  level: 0      # 0 = nível A
  position: 2   # a partir de 0
```

Para retirar um carretel da estante:
```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: null
```

### `tigertag.set_bambu_ams_filament`
Envia a configuração do filamento para uma posição do AMS Bambu Lab. Retira automaticamente o carretel da sua estante. Se o slot estiver vazio, as configurações são enviadas assim que a impressora detectar o carretel.

```yaml
service: tigertag.set_bambu_ams_filament
data:
  uid: "1D01FDF60D1080"
  tray_entity_id: "sensor.p2s_ams_1_emplacement_1"
```

### `tigertag.set_printer_slot`
Carrega um carretel em um slot de qualquer impressora cadastrada no Tiger Studio (todas as marcas). Retira automaticamente o carretel da sua estante; o carretel substituído volta ao seu lugar se ele estiver livre. Os identificadores estão no atributo `studio_printers` de `sensor.tigertag_statistiques`.

```yaml
service: tigertag.set_printer_slot
data:
  uid: "1D01FDF60D1080"
  brand: "creality"
  printer_id: "YOUR_PRINTER_ID"
  unit_id: "cfs_0"
  slot_index: 0   # 0-based
```

### `tigertag.set_spool_tare`
Define uma tara personalizada (masterspool não oficial).

```yaml
service: tigertag.set_spool_tare
data:
  uid: "1D01FDF60D1080"
  tare: 180
```

### `tigertag.set_spool_container`
Altera o suporte (Masterspool) de um carretel; a tara acompanha. Campos: `uid`, `container_id` (lista no atributo `containers` de `sensor.tigertag_statistiques`).

### `tigertag.toggle_rack_slot_lock`
Bloqueia ou desbloqueia um slot. Campos: `rack_id`, `level` (0 = A), `position` (0 = 1), `depth` (opcional, 0 = na frente).

### `tigertag.fetch_bambu_profiles`
Obtém os perfis de filamento oferecidos pela impressora Bambu Lab para um carretel. Campos: `device_id`, `uid`.

### `tigertag.import_bambu_profiles`
Importa os filamentos personalizados do Bambu Studio (usados pelo cartão) e substitui os importados anteriormente. Campo: `profiles` (conteúdo dos arquivos `.json` da pasta `user` do Bambu Studio).

### `tigertag.save_ui_settings`
Salva as preferências da visualização de estantes (usado pelo cartão). Campos opcionais: `rack_layout`, `env_sensors`, `rack_prefs`, `rack_style` (`gauge` ou `photo`).

### `tigertag.refresh`
Força uma atualização imediata do inventário.

```yaml
service: tigertag.refresh
```

### `tigertag.nfc_scan`
Abre a ficha de um carretel nos cartões TigerTag (evento `tigertag_nfc_scan`). Prático com uma
etiqueta NFC lida pelo app complementar do Home Assistant.

```yaml
service: tigertag.nfc_scan
data:
  uid: "1D01FDF60D1080"
```

> Desde a v3, todos os serviços **falham explicitamente** (UID desconhecido, slot bloqueado, estante fora dos limites,
> gravação no Firestore recusada…) em vez de ignorar o erro: o cartão exibe uma mensagem.

---

## Regras de negócio importantes

- **Estante ↔ AMS exclusivos**: atribuir uma estante apaga a posição no AMS, e vice-versa
- **Um único ocupante por slot**: atribuir um carretel a um slot ocupado ejeta automaticamente o ocupante
- **Firebase tem prioridade**: em caso de dessincronização, os dados do Firestore sempre prevalecem na próxima atualização
- **Twin Tag**: todas as operações de estante e peso são propagadas aos dois UIDs em **um único commit atômico do Firestore**
- **Slots bloqueados**: os `lockedSlots` definidos no Tiger Studio Manager são respeitados
- **Nunca há criação**: uma gravação em um carretel inexistente é recusada (`currentDocument.exists`)

---

## Exemplos de automações

### Alerta de estoque baixo
```yaml
automation:
  trigger:
    platform: numeric_state
    entity_id: sensor.tigertag_statistiques
    attribute: count_low_stock
    above: 0
  action:
    service: notify.mobile_app
    data:
      message: "{{ state_attr('sensor.tigertag_statistiques', 'count_low_stock') }} bobine(s) en stock faible !"
```

---

## Cartão Lovelace — tigertag-card

O cartão fica disponível automaticamente após a instalação.

### Funcionalidades do cartão
- Três visualizações: grade (imagem de produto ou SVG colorido), tabela (local, cor, data de atualização) e estantes
- Filtro por cor, selos Refil / TD / Favoritos, abertura automática após uma leitura NFC
- Detalhes de um carretel em painel lateral ou janela centralizada, com botões rápidos de peso
- Busca por marca, material, cor, UID
- Filtros por estante, AMS, estoque baixo
- Painel lateral com detalhes completos, alteração de peso, gerenciamento de localização
- Seleção de estante com indicadores 🟢 livre / 🔴 ocupado por nível (A/B/C) e posição (1/2/3…)
- Detecção automática das impressoras Bambu Lab e de suas bandejas AMS
- Desduplicação automática dos Twin Tags
- Atualização diferencial da exibição (sem piscar ao passar o cursor)

### Visualização de estantes
- Modos **🎨 Nível** ou **🖼️ Fotos**, prateleiras em escada 3D, AMS / EXT. das impressoras Bambu Lab (soltar um carretel abre a escolha do perfil de filamento)
- Menu **⚙️ Opções**: estilo, posição da área “Não guardados” (em cima, embaixo, à esquerda, à direita), estatísticas exibidas, estantes ocultas, bloqueio de slots
- **Gerenciar estantes**: movimentação com encaixe magnético, reposicionamento automático sem sobreposição, cor por estante e impressora
- **Sensores e limites**: temperatura e umidade por estante, linha, profundidade, impressora ou AMS, limites Atenção / Alerta e efeitos visuais
- Essas configurações são salvas no Home Assistant e compartilhadas entre navegadores; as de um navegador são recuperadas automaticamente se o Home Assistant ainda não tiver nenhuma

### Configuração YAML
```yaml
type: custom:tigertag-card
title: Mon stock de filaments
default_view: racks     # grid (padrão), table ou racks
panel_mode: drawer      # drawer (painel lateral) ou modal (janela centralizada)
nfc_selection: true     # abre a ficha após uma leitura NFC
default_tab: info       # info, weight ou location
tabs:
  info: true
  weight: true
  location: true
```

---

## Depuração

Ative os logs detalhados em `configuration.yaml`:

```yaml
logger:
  default: warning
  logs:
    custom_components.tigertag: debug
```

---

## Contribuições

Contribuições são bem-vindas! Fique à vontade para abrir uma issue ou um pull request.

### Estrutura do projeto

```
custom_components/tigertag/
├── __init__.py          # Setup, migração v3, arquivos front-end
├── api.py               # Cliente Firebase REST (autenticação, Firestore paginado, commits atômicos)
├── services.py          # Serviços HA (validação, erros explícitos)
├── diagnostics.py       # Diagnósticos (dados sensíveis mascarados)
├── bambu.py             # Tradução TigerTag → protocolo AMS Bambu Lab
├── config_flow.py       # Interface de configuração HA (email/password ou token)
├── const.py             # Constantes
├── live.py             # Firestore live updates
├── coordinator.py       # DataUpdateCoordinator
├── helpers.py           # Funções compartilhadas
├── number.py            # Entidades de peso editáveis
├── sensor.py            # Entidades sensor + estatísticas
├── storage.py           # Persistência local (posições AMS, perfis, referências)
├── tigertag-card.js     # Cartão Lovelace personalizado
├── tigertag-nfc-card.js # Cartão “leitor NFC”
├── services.yaml        # Declaração dos serviços
├── manifest.json        # Manifesto HACS
└── translations/        # Traduções FR/EN/DE/ES/IT/NL/PL/PT/PT-BR/RU/TR/ZH-Hans
    ├── fr.json
    ├── en.json
    ├── de.json
    ├── es.json
    ├── it.json
    ├── nl.json
    ├── pl.json
    ├── pt.json
    ├── pt-BR.json
    ├── ru.json
    ├── tr.json
    └── zh-Hans.json
```

### Testes

```bash
pip install pytest-homeassistant-custom-component
pytest            # migração, config flow, serviços, segurança
```

---

## Licença

Este projeto está sob a licença **MIT**. Consulte [LICENSE](../LICENSE).

---

## Isenção de responsabilidade

Este projeto é **independente e não afiliado** ao TigerTag Project. As marcas TigerTag, TigerTag+ e TigerTag Studio são propriedade de seus respectivos titulares. O uso desta integração é por conta e risco do usuário. O autor se isenta de qualquer responsabilidade em caso de perda de dados ou mau funcionamento.

Esta integração usa a API pública da TigerTag. Seu funcionamento pode ser afetado por mudanças na API sem aviso prévio.

---

## Agradecimentos

- [TigerTag Project](https://tigertag.io) pelo seu sistema de gerenciamento de filamentos
- [greghesp/ha-bambulab](https://github.com/greghesp/ha-bambulab) pela integração Bambu Lab
- A comunidade do Home Assistant
