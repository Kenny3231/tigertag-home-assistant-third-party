[English](../README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Português](README.pt.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [简体中文](README.zh-Hans.md)

🌐 **[Site](https://kenny3231.github.io/tigertag-home-assistant-third-party/?lang=pt)**

# tigertag-home-assistant-third-party — Integração para Home Assistant

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Kenny3231/tigertag-home-assistant-third-party.svg)](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases)
![Maintenance](https://img.shields.io/maintenance/yes/2026.svg)

> **⚠️ Aviso**: Esta integração é um projeto comunitário **não oficial e não afiliado** ao TigerTag Project. Utiliza a API pública da TigerTag e não é aprovada, apoiada nem mantida pelo TigerTag Project.

---

## Sobre

Esta integração para Home Assistant permite sincronizar o seu inventário de bobinas de filamento [TigerTag](https://tigertag.io) diretamente no Home Assistant.

Inclui:
- Uma **integração HA** (sensores, entidades number) para cada bobina
- Um **cartão Lovelace personalizado** (`tigertag-card`) para gerir visualmente o seu stock

---

## Funcionalidades

- 📦 **Inventário sincronizado** — todas as suas bobinas TigerTag no HA, atualizadas em direto (atualização completa apenas se a ligação em direto falhar + botão manual)
- ⚖️ **Alteração do peso** — altere o peso restante diretamente no cartão ou através de um serviço HA
- 🔗 **Twin Tag** — desduplicação automática das bobinas com 2 chips RFID, propagação de estante/peso aos dois UID
- 🖼️ **Imagens de produto** — foto oficial para as TigerTag+, SVG colorido dinâmico para as TigerTag clássicas
- 🗄️ **Estantes de armazenamento** — atribua cada bobina a uma estante, um nível (A, B, C…) e uma posição (1, 2, 3…)
- 🏭 **Integração Bambu Lab** — envio da configuração do filamento para o AMS da sua impressora, incluindo os seus perfis personalizados do Bambu Studio, propostos apenas nas impressoras compatíveis
- 🧱 **Vista de estantes** — estantes e AMS visuais, arrastar e largar, slots bloqueáveis, sensores de temperatura / humidade com alertas
- 🔄 **Definições partilhadas** — a disposição da vista de estantes é guardada no Home Assistant e é idêntica em todos os seus dispositivos
- 🏆 **Parte social (opção)** — missões, TigerSquad, troféus, amigos
- 🧊 **Oficina 3D (beta)** — Adiciona à barra lateral uma vista 3D das suas estantes, bobinas e impressoras.
- 📊 **Sensor de estatísticas** — número de bobinas, peso total, stock baixo, bobinas no AMS, grelha das estantes
- 🌡️ **Parâmetros de impressão** — temperaturas do bico/mesa e secagem expostas como atributos
- 🗑️ **Limpeza automática** — as bobinas eliminadas na app TigerTag desaparecem do HA
- 🌍 **Traduções** — Français, English, Deutsch, Español, Italiano, Nederlands, Polski, Português, Português (Brasil), Русский, Türkçe, 简体中文
- 🔐 **Segurança v3** — palavra-passe nunca armazenada, escritas no Firestore atómicas e validadas

---

## Pré-requisitos

- Home Assistant 2024.1 ou superior
- Conta TigerTag
- [HACS](https://hacs.xyz) instalado

### Opcional
- Integração [ha-bambulab](https://github.com/greghesp/ha-bambulab) para o envio para o AMS da Bambu Lab

---

## Instalação através do HACS

### Método recomendado (HACS)

1. Abra o HACS no Home Assistant
2. Clique no menu ⋮ → **Repositórios personalizados**
3. Adicione o URL: `https://github.com/Kenny3231/tigertag-home-assistant-third-party`
4. Categoria: **Integração**
5. Clique em **TigerTag** → **Transferir**
6. Reinicie o Home Assistant

### Instalação manual

1. Copie a pasta `custom_components/tigertag/` para a sua pasta `config/custom_components/`
2. Reinicie o Home Assistant

---

## Configuração

### 1. Adicionar a integração

**Definições → Dispositivos e serviços → Adicionar integração → TigerTag**

Escolha o seu modo de autenticação:

#### Modo e-mail / palavra-passe
Introduza o seu endereço de e-mail e a palavra-passe TigerTag. A palavra-passe serve **apenas** para obter
um token de sessão Firebase: **nunca é guardada** no Home Assistant (desde a v3).
Se a sessão expirar, o Home Assistant apresenta uma notificação «Reautenticação necessária».

#### Modo token
Cole o refresh token Firebase obtido com a aplicação [TigerTag-Token 1.1.0.exe](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases) (código-fonte: [tools/tigertag-token](../tools/tigertag-token)) disponível no GitHub. O endereço de e-mail é opcional neste modo.

### 2. Opções

**Definições → Dispositivos e serviços → TigerTag → Configurar**:

| Opção | Predefinição | Descrição |
|-------|--------------|-----------|
| Intervalo de atualização | 5 min | Usado apenas quando a ligação em direto falha: caso contrário, nada é lido de novo. Mínimo 5 min (recomendação da TigerTag para limitar a carga no Firestore) |
| Limite de stock baixo | 250 g | Utilizado pelo sensor de estatísticas e pelos cartões |
| Ativar as funções sociais e de gamificação | desativada | Missões, TigerSquad, XP, chips, apoio, troféus, amigos, notificações (dispositivo «TigerTag Social») |
| Mostrar a oficina 3D na barra lateral (beta) | ativada | Adiciona à barra lateral uma vista 3D das suas estantes, bobinas e impressoras. Função em beta: pode desativá-la aqui a qualquer momento. Para a mostrar num painel, use um cartão de página web (`iframe`) com o URL `/tigertag_3d/index.html`. |

### 3. Adicionar os recursos Lovelace (apenas modo YAML)

Os ficheiros são servidos diretamente pela integração. No **modo YAML**, adicione em `configuration.yaml`:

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

No **modo UI**, o recurso é registado automaticamente.

### 4. Adicionar os cartões ao painel

| Cartão | Conteúdo |
|--------|----------|
| `custom:tigertag-card` | Inventário: grelha, tabela, estantes e AMS |
| `custom:tigertag-nfc-card` | Bobina lida por NFC |
| `custom:tigertag-quests-card` | Missões do dia (opção social) |
| `custom:tigertag-trophies-card` | Álbum de troféus (opção social) |
| `custom:tigertag-social-card` | Perfil, amigos, pedidos, notificações (opção social) |
| `custom:tigertag-squad-card` | Distintivo TigerSquad (opção social) |
| `custom:tigertag-stock-card` | Compras e stock: valor do stock, bobinas a repor, carrinho, listas, TigerScale |

```yaml
type: custom:tigertag-card
grid_options:
  columns: 48
  rows: auto
```

---

<!-- Parte móvel oculta por agora
## Aplicação móvel TigerHome NFC (Android)

A app Flutter TigerHome NFC (≥ 1.6.0) é mantida num repositório local privado.

1. Instale o APK TigerHome NFC 1.6.0 no telemóvel.
2. No Home Assistant, abra o cartão TigerTag → botão **QR** (ou o painel *TigerHome NFC*), dê um nome ao telemóvel → **Gerar QR de emparelhamento**.
3. Na app: **Configuração → Ler QR** (ou código manual). É tudo.

Depois: pouse o telemóvel sobre uma bobina → a ficha abre-se (peso, localização, temperaturas, TD HueForge,
conteúdo do chip descodificado offline) e, se a opção estiver ativa, o cartão TigerTag do Home Assistant mostra a mesma bobina.

### Modelo de segurança

| Antes (v1/v2) | Agora (v3) |
|---------------|------------|
| Token HA de *longa duração* (acesso de **administrador completo** à casa) introduzido no cartão, guardado no `localStorage` do navegador e colocado **em texto simples no QR** | O QR contém um **código de utilização única válido durante 10 min**; a app troca-o por um **token de dispositivo** |
| Token guardado em texto simples nas preferências Android | Token no **Keystore Android** (EncryptedSharedPreferences), cópias de segurança Android desativadas |
| O token abria toda a API do Home Assistant | O token abre **apenas** `/api/tigertag/mobile/*`: inventário, leitura, peso — nada mais |
| Sem revogação | Lista de dispositivos + **revogação** no cartão / no painel |
| Biblioteca QR carregada de um CDN externo | Biblioteca QR incorporada, servida pelo Home Assistant |
| — | O Home Assistant guarda apenas o **SHA-256** do token; anti força bruta (429) + bloqueio de IP nativo do HA |
| — | A app recusa enviar o token em **HTTP fora da rede local** (HTTPS obrigatório à distância) |

API exposta (autenticação `Authorization: Bearer ttm1.<id>.<secret>`):

| Método | Caminho | Função |
|--------|---------|--------|
| POST | `/api/tigertag/mobile/pair` | troca do código de emparelhamento (sem token) |
| GET / DELETE | `/api/tigertag/mobile/device` | estado / desemparelhamento pela app |
| GET | `/api/tigertag/mobile/inventory` | lista das bobinas (twins desduplicados) |
| GET | `/api/tigertag/mobile/spool/{uid}` | ficha de uma bobina |
| POST | `/api/tigertag/mobile/scan` | leitura NFC (abre a ficha no HA, resolve as etiquetas do chip) |
| POST | `/api/tigertag/mobile/weight` | atualização do peso (twin incluído) |
| GET | `/api/tigertag/mobile/states[/{entity_id}]` | equivalente filtrado de `/api/states`: **apenas** `sensor.tigertag_*` e slots AMS Bambu |
| POST | `/api/tigertag/mobile/services/{service}` | apenas serviços TigerTag (peso, tara, estante, AMS, scan, refresh) |
| POST | `/api/tigertag/mobile/bambu_profiles` | perfis de filamento Bambu para uma bobina + um slot AMS |

---

-->

## Entidades criadas

Para cada bobina TigerTag:

| Entidade | Tipo | Descrição |
|----------|------|-----------|
| `sensor.tigertag_{uid}` | Sensor | Peso disponível + todos os atributos |
| `number.tigertag_{uid}` | Number | Peso alterável |

### Sensor global

| Entidade | Descrição |
|----------|-----------|
| `sensor.tigertag_statistiques` | Estatísticas globais + dados das estantes |
| `sensor.tigertag_a_racheter`, `_valeur_stock` | Reabastecimento e valor do stock |
| `sensor.tigertag_listes`, `_panier`, `_favoris`, `_balances` | Listas, cesto, favoritos, TigerScale (não lido por agora) |
| `sensor.tigertag_quetes`, `_tigersquad`, `_xp`, `_puces`, `_puces_certifiees`, `_soutien`, `_trophees`, `_amis`, `_demandes_ami`, `_notifications` | Opção social |

Eventos para as suas automatizações (opção social): `tigertag_new_trophy`, `tigertag_friend_request`.

### Atributos do sensor de bobina

| Atributo | Descrição |
|----------|-----------|
| `uid` | Identificador único do chip RFID |
| `brand` | Marca |
| `material` | Material (PLA, PETG, ABS…) |
| `color_name` | Nome da cor |
| `color_hex` | Cor em hexadecimal (#rrggbb) |
| `img_url` | URL da imagem do produto (TigerTag+) |
| `nozzle_temp_min/max` | Temperaturas do bico recomendadas |
| `bed_temp_min/max` | Temperaturas da mesa recomendadas |
| `dry_temp` | Temperatura de secagem |
| `dry_time_hours` | Duração da secagem |
| `ams_location` | Posição no AMS Bambu Lab (ex.: `sensor.p2s_ams_1_emplacement_1`) |
| `rack_id` | Identificador Firestore da estante |
| `rack_level` | Nível na estante (índice a partir de 0, mostrado como A/B/C no cartão) |
| `rack_position` | Posição no nível (índice a partir de 0, mostrado como 1/2/3 no cartão) |
| `has_twin` | `true` se a bobina tiver 2 chips RFID |
| `twin_uid` | UID do chip gémeo |
| `is_plus` | `true` se TigerTag+ / TigerData+ |
| `tier` | `TigerTag`, `TigerTag+`, `TigerTag Init`, `TigerData`, `TigerData+` (terminologia oficial) |
| `td` | Transmission Distance HueForge |
| `message` / `emoji` | Mensagem livre do chip |
| `low_stock` | `true` abaixo do limite configurado |
| `container_weight` | Tara oficial (g) |
| `link_msds/tds/rohs/reach` | Ligações para as fichas técnicas |

### Atributos do sensor de estatísticas

| Atributo | Descrição |
|----------|-----------|
| `count_unique` | Número de bobinas únicas |
| `total_weight_kg` | Peso total do stock (kg) |
| `count_low_stock` | Bobinas abaixo do limite de stock baixo (opção, 250 g por predefinição) |
| `low_stock_uids` | Lista dos UID com stock baixo (prático para automatizações) |
| `count_digital` | Bobinas TigerData (sem chip) |
| `racks` | Grelha completa das estantes com a posição de cada bobina |
| `ui_settings` | Preferências partilhadas da vista de estantes |
| `live` | `true` quando as alterações da TigerTag chegam em direto |

---

## Serviços disponíveis

### `tigertag.update_spool_weight`
Atualiza o peso de uma bobina. Gere automaticamente as Twin Tags.

```yaml
service: tigertag.update_spool_weight
data:
  uid: "1D01FDF60D1080"
  weight: 750
  container_weight: 0  # tara já subtraída pelo cartão
```

### `tigertag.set_spool_rack`
Atribui uma bobina a uma estante, um nível e uma posição. Propagado automaticamente à Twin Tag. Liberta o ocupante anterior do slot em caso de conflito.

```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: "s532byruI7MAwacTHus0"
  level: 0      # 0 = nível A
  position: 2   # a partir de 0
```

Para retirar uma bobina da estante:
```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: null
```

### `tigertag.set_bambu_ams_filament`
Envia a configuração do filamento para uma posição do AMS Bambu Lab. Retira automaticamente a bobina da sua estante. Se a ranhura estiver vazia, as definições são enviadas assim que a impressora detetar a bobina.

```yaml
service: tigertag.set_bambu_ams_filament
data:
  uid: "1D01FDF60D1080"
  tray_entity_id: "sensor.p2s_ams_1_emplacement_1"
```

### `tigertag.set_printer_slot`
Carrega uma bobina numa ranhura de qualquer impressora declarada no Tiger Studio (todas as marcas). Retira automaticamente a bobina da sua estante; a bobina substituída volta ao seu lugar se este estiver livre. Os identificadores estão no atributo `studio_printers` de `sensor.tigertag_statistiques`.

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
Altera o suporte (Masterspool) de uma bobina; a tara acompanha. Campos: `uid`, `container_id` (lista no atributo `containers` de `sensor.tigertag_statistiques`).

### `tigertag.toggle_rack_slot_lock`
Bloqueia ou desbloqueia um slot. Campos: `rack_id`, `level` (0 = A), `position` (0 = 1), `depth` (opcional, 0 = à frente).

### `tigertag.fetch_bambu_profiles`
Obtém os perfis de filamento propostos pela impressora Bambu Lab para uma bobina. Campos: `device_id`, `uid`.

### `tigertag.import_bambu_profiles`
Importa os filamentos personalizados do Bambu Studio (usados pelo cartão) e substitui os importados anteriormente. Campo: `profiles` (conteúdo dos ficheiros `.json` da pasta `user` do Bambu Studio).

### `tigertag.save_ui_settings`
Guarda as preferências da vista de estantes (utilizado pelo cartão). Campos opcionais: `rack_layout`, `env_sensors`, `rack_prefs`, `rack_style` (`gauge` ou `photo`).

### `tigertag.refresh`
Força uma atualização imediata do inventário.

```yaml
service: tigertag.refresh
```

### `tigertag.nfc_scan`
Abre a ficha de uma bobina nos cartões TigerTag (evento `tigertag_nfc_scan`). Prático com uma
etiqueta NFC lida pela app companheira do Home Assistant.

```yaml
service: tigertag.nfc_scan
data:
  uid: "1D01FDF60D1080"
```

> Desde a v3, todos os serviços **falham explicitamente** (UID desconhecido, slot bloqueado, estante fora dos limites,
> escrita no Firestore recusada…) em vez de ignorarem o erro: o cartão apresenta uma mensagem.

---

## Regras de negócio importantes

- **Estante ↔ AMS exclusivos**: atribuir uma estante apaga a posição AMS, e vice-versa
- **Um só ocupante por slot**: atribuir uma bobina a um slot ocupado expulsa automaticamente o ocupante
- **Firebase tem prioridade**: em caso de dessincronização, os dados do Firestore têm sempre razão na próxima atualização
- **Twin Tag**: todas as operações de estante e peso são propagadas aos dois UID num **único commit atómico do Firestore**
- **Slots bloqueados**: os `lockedSlots` definidos no Tiger Studio Manager são respeitados
- **Nunca há criação**: uma escrita numa bobina inexistente é recusada (`currentDocument.exists`)

---

## Exemplos de automatizações

### Alerta de stock baixo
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

O cartão fica automaticamente disponível após a instalação.

### Funcionalidades do cartão
- Três vistas: grelha (imagem de produto ou SVG colorido), tabela (local, cor, data de atualização) e estantes
- Filtro por cor, distintivos Recarga / TD / Favoritos, abertura automática após uma leitura NFC
- Detalhe de uma bobina em painel lateral ou janela centrada, com botões rápidos de peso
- Pesquisa por marca, material, cor, UID
- Filtros por estante, AMS, stock baixo
- Painel lateral com detalhe completo, alteração do peso, gestão da localização
- Seleção de estante com indicadores 🟢 livre / 🔴 ocupado por nível (A/B/C) e posição (1/2/3…)
- Deteção automática das impressoras Bambu Lab e dos respetivos tabuleiros AMS
- Desduplicação automática das Twin Tags
- Atualização diferencial da apresentação (sem cintilação ao passar o cursor)

### Vista de estantes
- Modos **🎨 Nível** ou **🖼️ Fotos**, prateleiras em escada 3D, AMS / EXT. das impressoras Bambu Lab (largar uma bobina abre a escolha do perfil de filamento)
- Menu **⚙️ Opções**: estilo, posição da zona «Não arrumadas» (em cima, em baixo, à esquerda, à direita), estatísticas apresentadas, estantes ocultas, bloqueio de slots
- **Gerir estantes**: deslocação com alinhamento magnético, reposicionamento automático sem sobreposição, cor por estante e impressora
- **Sensores e limites**: temperatura e humidade por estante, linha, profundidade, impressora ou AMS, limites Atenção / Alerta e efeitos visuais
- Estas definições são guardadas no Home Assistant e partilhadas entre navegadores; as de um navegador são recuperadas automaticamente se o Home Assistant ainda não tiver nenhumas

### Configuração YAML
```yaml
type: custom:tigertag-card
title: Mon stock de filaments
default_view: racks     # grid (predefinição), table ou racks
panel_mode: drawer      # drawer (painel lateral) ou modal (janela centrada)
nfc_selection: true     # abre a ficha após uma leitura NFC
default_tab: info       # info, weight ou location
tabs:
  info: true
  weight: true
  location: true
```

---

## Depuração

Ative os registos detalhados em `configuration.yaml`:

```yaml
logger:
  default: warning
  logs:
    custom_components.tigertag: debug
```

---

## Contribuições

As contribuições são bem-vindas! Não hesite em abrir uma issue ou um pull request.

### Estrutura do projeto

```
custom_components/tigertag/
├── __init__.py          # Setup, migração v3, ficheiros front-end
├── api.py               # Cliente Firebase REST (autenticação, Firestore paginado, commits atómicos)
├── services.py          # Serviços HA (validação, erros explícitos)
├── diagnostics.py       # Diagnósticos (dados sensíveis ocultados)
├── bambu.py             # Tradução TigerTag → protocolo AMS Bambu Lab
├── config_flow.py       # Interface de configuração HA (email/password ou token)
├── const.py             # Constantes
├── live.py             # Firestore live updates
├── coordinator.py       # DataUpdateCoordinator
├── helpers.py           # Funções partilhadas
├── number.py            # Entidades de peso alteráveis
├── sensor.py            # Entidades sensor + estatísticas
├── storage.py           # Persistência local (posições AMS, perfis, referências)
├── tigertag-card.js     # Cartão Lovelace personalizado
├── tigertag-nfc-card.js # Cartão «leitor NFC»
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

## Exclusão de responsabilidade

Este projeto é **independente e não afiliado** ao TigerTag Project. As marcas TigerTag, TigerTag+ e TigerTag Studio são propriedade dos respetivos detentores. A utilização desta integração é feita por conta e risco do utilizador. O autor declina qualquer responsabilidade em caso de perda de dados ou de mau funcionamento.

Esta integração utiliza a API pública da TigerTag. O seu funcionamento pode ser afetado por alterações da API sem aviso prévio.

---

## Agradecimentos

- [TigerTag Project](https://tigertag.io) pelo seu sistema de gestão de filamentos
- [greghesp/ha-bambulab](https://github.com/greghesp/ha-bambulab) pela integração Bambu Lab
- A comunidade Home Assistant
