[English](../README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Português](README.pt.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [简体中文](README.zh-Hans.md)

🌐 **[项目网站](https://kenny3231.github.io/tigertag-home-assistant-third-party/?lang=zh-Hans)**

# tigertag-home-assistant-third-party — Home Assistant 集成

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Kenny3231/tigertag-home-assistant-third-party.svg)](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases)
![Maintenance](https://img.shields.io/maintenance/yes/2026.svg)

> **⚠️ 警告**：本集成是一个**非官方、与 TigerTag Project 无隶属关系**的社区项目。它使用 TigerTag 的公开 API，未获 TigerTag Project 认可、支持或维护。

---

## 关于

本 Home Assistant 集成可将您的 [TigerTag](https://tigertag.io) 耗材料盘库存直接同步到 Home Assistant。

它包括：
- 针对每个料盘的 **HA 集成**（传感器、number 实体）
- 用于直观管理库存的**自定义 Lovelace 卡片**（`tigertag-card`）

---

## 功能

- 📦 **库存同步** — 您的所有 TigerTag 料盘都在 HA 中，实时更新（仅在实时连接中断时完整刷新 + 手动按钮）
- ⚖️ **修改重量** — 直接在卡片中或通过 HA 服务修改剩余重量
- 🔗 **Twin Tag** — 自动合并带 2 个 RFID 芯片的料盘，货架/重量同步到两个 UID
- 🖼️ **产品图片** — TigerTag+ 使用官方照片，普通 TigerTag 使用动态彩色 SVG
- 🗄️ **存放货架** — 为每个料盘指定货架、层（A、B、C…）和位置（1、2、3…）
- 🏭 **Bambu Lab 集成** — 将耗材配置发送到打印机的 AMS，包括您的自定义 Bambu Studio 配置文件，仅在兼容的打印机上提供
- 🧱 **货架视图** — 可视化货架和 AMS、拖放、可锁定的槽位、带警报的温度/湿度传感器
- 🔄 **设置共享** — 货架视图的布局保存在 Home Assistant 中，所有设备保持一致
- 🏆 **社交功能（可选）** — 任务、TigerSquad、奖杯、好友
- 🧊 **3D 工作室 (beta)** — 在侧边栏添加料架、料盘和打印机的 3D 视图。
- 📊 **统计传感器** — 料盘数量、总重量、库存不足、AMS 中的料盘、货架网格
- 🌡️ **打印参数** — 喷嘴/热床温度和烘干参数以属性形式提供
- 🗑️ **自动清理** — 在 TigerTag 应用中删除的料盘会从 HA 中消失
- 🌍 **翻译** — Français, English, Deutsch, Español, Italiano, Nederlands, Polski, Português, Português (Brasil), Русский, Türkçe, 简体中文
- 🔐 **v3 安全机制** — 从不存储密码，Firestore 写入为原子操作并经过校验

---

## 前提条件

- Home Assistant 2024.1 或更高版本
- TigerTag 账户
- 已安装 [HACS](https://hacs.xyz)

### 可选
- 用于发送到 Bambu Lab AMS 的 [ha-bambulab](https://github.com/greghesp/ha-bambulab) 集成

---

## 通过 HACS 安装

### 推荐方式（HACS）

1. 在 Home Assistant 中打开 HACS
2. 点击菜单 ⋮ → **自定义存储库**
3. 添加 URL：`https://github.com/Kenny3231/tigertag-home-assistant-third-party`
4. 类别：**集成**
5. 点击 **TigerTag** → **下载**
6. 重启 Home Assistant

### 手动安装

1. 将 `custom_components/tigertag/` 文件夹复制到您的 `config/custom_components/` 文件夹中
2. 重启 Home Assistant

---

## 配置

### 1. 添加集成

**设置 → 设备与服务 → 添加集成 → TigerTag**

选择身份验证模式：

#### 邮箱 / 密码模式
输入您的 TigerTag 邮箱地址和密码。密码**仅**用于获取
Firebase 会话令牌：它**从不保存**在 Home Assistant 中（自 v3 起）。
如果会话过期，Home Assistant 会显示“需要重新认证”通知。

#### 令牌模式
粘贴使用 GitHub 上提供的 [TigerTag-Token 1.1.0.exe](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases) 应用（源码：[tools/tigertag-token](../tools/tigertag-token)）获取的 Firebase 刷新令牌。此模式下邮箱地址为可选项。

### 2. 选项

**设置 → 设备与服务 → TigerTag → 配置**：

| 选项 | 默认值 | 说明 |
|------|--------|------|
| 刷新间隔 | 5 min | 仅在实时连接中断时使用：否则不会重新读取任何数据。最少 5 分钟（TigerTag 的建议，以限制 Firestore 负载） |
| 库存不足阈值 | 250 g | 供统计传感器和卡片使用 |
| 启用社交和游戏化功能 | 停用 | 任务、TigerSquad、XP、芯片、支持、奖杯、好友、通知（“TigerTag Social”设备） |
| 在侧边栏显示 3D 工作室（测试版） | 启用 | 在侧边栏添加料架、料盘和打印机的 3D 视图。测试功能：可随时在此处关闭。要在仪表板中显示，请使用网页（`iframe`）卡片，URL 为 `/tigertag_3d/index.html`。 |

### 3. 添加 Lovelace 资源（仅 YAML 模式）

这些文件由集成直接提供。在 **YAML 模式**下，请在 `configuration.yaml` 中添加：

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

在 **UI 模式**下，资源会自动注册。

### 4. 将卡片添加到仪表盘

| 卡片 | 内容 |
|------|------|
| `custom:tigertag-card` | 库存：网格、表格、货架和 AMS |
| `custom:tigertag-nfc-card` | 通过 NFC 扫描的料盘 |
| `custom:tigertag-quests-card` | 每日任务（社交选项） |
| `custom:tigertag-trophies-card` | 奖杯图册（社交选项） |
| `custom:tigertag-social-card` | 个人资料、好友、请求、通知（社交选项） |
| `custom:tigertag-squad-card` | TigerSquad 徽章（社交选项） |
| `custom:tigertag-stock-card` | 采购与库存：库存价值、待补货、购物车、清单、TigerScale |

```yaml
type: custom:tigertag-card
grid_options:
  columns: 48
  rows: auto
```

---

<!-- 移动端部分暂时隐藏
## TigerHome NFC 移动应用（Android）

TigerHome NFC Flutter 应用（≥ 1.6.0）在一个私有本地仓库中维护。

1. 在手机上安装 TigerHome NFC 1.6.0 APK。
2. 在 Home Assistant 中打开 TigerTag 卡片 → **QR** 按钮（或 *TigerHome NFC* 面板），为手机命名 → **生成配对二维码**。
3. 在应用中：**配置 → 扫描二维码**（或手动输入代码）。就这样。

之后：将手机放在料盘上 → 打开料盘详情（重量、位置、温度、HueForge TD、
离线解码的芯片内容），如果启用了该选项，Home Assistant 的 TigerTag 卡片会显示同一料盘。

### 安全模型

| 之前（v1/v2） | 现在（v3） |
|---------------|------------|
| HA *长期*令牌（对整个家的**完整管理员**访问权限）在卡片中输入、存储在浏览器的 `localStorage` 中并**以明文写入二维码** | 二维码包含一个 **10 分钟内有效的一次性代码**；应用用它换取**设备令牌** |
| 令牌以明文存储在 Android 首选项中 | 令牌存于 **Android Keystore**（EncryptedSharedPreferences），已停用 Android 备份 |
| 该令牌可访问整个 Home Assistant API | 该令牌**只能**访问 `/api/tigertag/mobile/*`：库存、扫描、重量——仅此而已 |
| 无法撤销 | 设备列表 + 在卡片/面板中**撤销** |
| 二维码库从外部 CDN 加载 | 内置二维码库，由 Home Assistant 提供 |
| — | Home Assistant 仅存储令牌的 **SHA-256**；防暴力破解（429）+ HA 原生 IP 封禁 |
| — | 应用拒绝在**本地网络之外通过 HTTP** 发送令牌（远程访问必须使用 HTTPS） |

开放的 API（身份验证 `Authorization: Bearer ttm1.<id>.<secret>`）：

| 方法 | 路径 | 作用 |
|------|------|------|
| POST | `/api/tigertag/mobile/pair` | 兑换配对代码（无需令牌） |
| GET / DELETE | `/api/tigertag/mobile/device` | 状态 / 由应用取消配对 |
| GET | `/api/tigertag/mobile/inventory` | 料盘列表（twins 已合并） |
| GET | `/api/tigertag/mobile/spool/{uid}` | 单个料盘详情 |
| POST | `/api/tigertag/mobile/scan` | NFC 扫描（在 HA 中打开详情，解析芯片标签） |
| POST | `/api/tigertag/mobile/weight` | 更新重量（含 twin） |
| GET | `/api/tigertag/mobile/states[/{entity_id}]` | `/api/states` 的过滤版本：**仅限** `sensor.tigertag_*` 和 Bambu AMS 槽位 |
| POST | `/api/tigertag/mobile/services/{service}` | 仅限 TigerTag 服务（重量、皮重、货架、AMS、scan、refresh） |
| POST | `/api/tigertag/mobile/bambu_profiles` | 针对某料盘 + 某 AMS 槽位的 Bambu 耗材配置文件 |

---

-->

## 创建的实体

每个 TigerTag 料盘：

| 实体 | 类型 | 说明 |
|------|------|------|
| `sensor.tigertag_{uid}` | Sensor | 可用重量 + 所有属性 |
| `number.tigertag_{uid}` | Number | 可修改的重量 |

### 全局传感器

| 实体 | 说明 |
|------|------|
| `sensor.tigertag_statistiques` | 全局统计 + 货架数据 |
| `sensor.tigertag_a_racheter`, `_valeur_stock` | 补货和库存价值 |
| `sensor.tigertag_listes`, `_panier`, `_favoris`, `_balances` | 清单、购物车、收藏、TigerScale (暂不读取) |
| `sensor.tigertag_quetes`, `_tigersquad`, `_xp`, `_puces`, `_puces_certifiees`, `_soutien`, `_trophees`, `_amis`, `_demandes_ami`, `_notifications` | 社交选项 |

用于自动化的事件（社交选项）：`tigertag_new_trophy`、`tigertag_friend_request`。

### 料盘传感器属性

| 属性 | 说明 |
|------|------|
| `uid` | RFID 芯片的唯一标识符 |
| `brand` | 品牌 |
| `material` | 材料（PLA、PETG、ABS…） |
| `color_name` | 颜色名称 |
| `color_hex` | 十六进制颜色（#rrggbb） |
| `img_url` | 产品图片 URL（TigerTag+） |
| `nozzle_temp_min/max` | 推荐喷嘴温度 |
| `bed_temp_min/max` | 推荐热床温度 |
| `dry_temp` | 烘干温度 |
| `dry_time_hours` | 烘干时长 |
| `ams_location` | Bambu Lab AMS 槽位（例如：`sensor.p2s_ams_1_emplacement_1`） |
| `rack_id` | 货架的 Firestore 标识符 |
| `rack_level` | 货架中的层（从 0 开始的索引，卡片中显示为 A/B/C） |
| `rack_position` | 层内位置（从 0 开始的索引，卡片中显示为 1/2/3） |
| `has_twin` | 料盘带有 2 个 RFID 芯片时为 `true` |
| `twin_uid` | 孪生芯片的 UID |
| `is_plus` | TigerTag+ / TigerData+ 时为 `true` |
| `tier` | `TigerTag`、`TigerTag+`、`TigerTag Init`、`TigerData`、`TigerData+`（官方术语） |
| `td` | HueForge Transmission Distance |
| `message` / `emoji` | 芯片中的自定义消息 |
| `low_stock` | 低于配置阈值时为 `true` |
| `container_weight` | 官方皮重（g） |
| `link_msds/tds/rohs/reach` | 技术数据表链接 |

### 统计传感器属性

| 属性 | 说明 |
|------|------|
| `count_unique` | 唯一料盘数量 |
| `total_weight_kg` | 库存总重量（kg） |
| `count_low_stock` | 低于库存不足阈值的料盘（选项，默认 250 g） |
| `low_stock_uids` | 库存不足的 UID 列表（便于自动化） |
| `count_digital` | TigerData 料盘（无芯片） |
| `racks` | 完整的货架网格及每个料盘的位置 |
| `ui_settings` | 货架视图的共享偏好设置 |
| `live` | TigerTag 更改实时到达时为 `true` |

---

## 可用服务

### `tigertag.update_spool_weight`
更新料盘重量。自动处理 Twin Tag。

```yaml
service: tigertag.update_spool_weight
data:
  uid: "1D01FDF60D1080"
  weight: 750
  container_weight: 0  # 皮重已由卡片扣除
```

### `tigertag.set_spool_rack`
将料盘分配到某个货架、层和位置。自动同步到 Twin Tag。如有冲突，会释放槽位中原有的料盘。

```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: "s532byruI7MAwacTHus0"
  level: 0      # 0 = A 层
  position: 2   # 从 0 开始
```

将料盘从货架上移除：
```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: null
```

### `tigertag.set_bambu_ams_filament`
将耗材配置发送到 Bambu Lab AMS 槽位。自动将料盘从其货架上移除。如果插槽为空，打印机一检测到料盘就会发送设置。

```yaml
service: tigertag.set_bambu_ams_filament
data:
  uid: "1D01FDF60D1080"
  tray_entity_id: "sensor.p2s_ams_1_emplacement_1"
```

### `tigertag.set_printer_slot`
将料盘装入 Tiger Studio 中登记的任意打印机槽位（所有品牌）。自动将料盘从其货架上移除；被替换的料盘会回到原货架位置（如果该位置空闲）。标识符见 `sensor.tigertag_statistiques` 的 `studio_printers` 属性。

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
设置自定义皮重（非官方 masterspool）。

```yaml
service: tigertag.set_spool_tare
data:
  uid: "1D01FDF60D1080"
  tare: 180
```

### `tigertag.set_spool_container`
更换料盘的空盘型号（Masterspool）；皮重随之更新。字段：`uid`、`container_id`（列表见 `sensor.tigertag_statistiques` 的 `containers` 属性）。

### `tigertag.toggle_rack_slot_lock`
锁定或解锁槽位。字段：`rack_id`、`level`（0 = A）、`position`（0 = 1）、`depth`（可选，0 = 前排）。

### `tigertag.fetch_bambu_profiles`
获取 Bambu Lab 打印机为某料盘提供的耗材配置文件。字段：`device_id`、`uid`。

### `tigertag.import_bambu_profiles`
导入 Bambu Studio 的自定义耗材（供卡片使用），并替换之前导入的耗材。字段：`profiles`（Bambu Studio `user` 文件夹中 `.json` 文件的内容）。

### `tigertag.save_ui_settings`
保存货架视图的偏好设置（由卡片使用）。可选字段：`rack_layout`、`env_sensors`、`rack_prefs`、`rack_style`（`gauge` 或 `photo`）。

### `tigertag.refresh`
强制立即刷新库存。

```yaml
service: tigertag.refresh
```

### `tigertag.nfc_scan`
在 TigerTag 卡片中打开某料盘的详情（`tigertag_nfc_scan` 事件）。适合配合
由 Home Assistant 配套应用读取的 NFC 标签使用。

```yaml
service: tigertag.nfc_scan
data:
  uid: "1D01FDF60D1080"
```

> 自 v3 起，所有服务在出错时都会**明确报错**（未知 UID、槽位已锁定、货架超出范围、
> Firestore 写入被拒绝…），而不是忽略错误：卡片会显示提示消息。

---

## 重要业务规则

- **货架 ↔ AMS 互斥**：分配货架会清除 AMS 槽位，反之亦然
- **每个槽位只能放一个料盘**：将料盘分配到已占用的槽位会自动移出原料盘
- **以 Firebase 为准**：出现不同步时，下次刷新始终以 Firestore 数据为准
- **Twin Tag**：所有货架和重量操作都通过**一次 Firestore 原子提交**同步到两个 UID
- **锁定的槽位**：遵循 Tiger Studio Manager 中定义的 `lockedSlots`
- **绝不新建**：对不存在的料盘的写入会被拒绝（`currentDocument.exists`）

---

## 自动化示例

### 库存不足提醒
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

## Lovelace 卡片 — tigertag-card

安装后卡片自动可用。

### 卡片功能
- 三种视图：网格（产品图片或彩色 SVG）、表格（位置、颜色、更新日期）和货架
- 按颜色筛选、补充装 / TD / 收藏徽章、NFC 扫描后自动打开
- 在侧边面板或居中窗口中查看料盘详情，带快捷重量按钮
- 按品牌、材料、颜色、UID 搜索
- 按货架、AMS、库存不足筛选
- 侧边面板：完整详情、修改重量、位置管理
- 选择货架时按层（A/B/C）和位置（1/2/3…）显示 🟢 空闲 / 🔴 占用指示
- 自动检测 Bambu Lab 打印机及其 AMS 料槽
- 自动合并 Twin Tag
- 差量更新显示（悬停时不闪烁）

### 货架视图
- **🎨 余量**或 **🖼️ 照片**模式、3D 阶梯式层板、Bambu Lab 打印机的 AMS / EXT.（放下料盘会打开耗材配置文件选择）
- **⚙️ 选项**菜单：样式、“未归位”区域的位置（上、下、左、右）、显示的统计信息、隐藏的货架、锁定槽位
- **管理货架**：磁吸移动、自动重排避免重叠、按货架和打印机设置颜色
- **传感器与阈值**：按货架、行、纵深、打印机或 AMS 设置温度和湿度、注意 / 警报阈值和视觉效果
- 这些设置保存在 Home Assistant 中并在浏览器之间共享；如果 Home Assistant 尚无设置，会自动采用某个浏览器中的设置

### YAML 配置
```yaml
type: custom:tigertag-card
title: Mon stock de filaments
default_view: racks     # grid（默认）、table 或 racks
panel_mode: drawer      # drawer（侧边面板）或 modal（居中窗口）
nfc_selection: true     # NFC 扫描后打开详情
default_tab: info       # info、weight 或 location
tabs:
  info: true
  weight: true
  location: true
```

---

## 调试

在 `configuration.yaml` 中启用详细日志：

```yaml
logger:
  default: warning
  logs:
    custom_components.tigertag: debug
```

---

## 参与贡献

欢迎贡献！请随时提交 issue 或 pull request。

### 项目结构

```
custom_components/tigertag/
├── __init__.py          # Setup、v3 迁移、前端文件
├── api.py               # Firebase REST 客户端（认证、分页 Firestore、原子提交）
├── services.py          # HA 服务（校验、明确的错误）
├── diagnostics.py       # 诊断（敏感数据已屏蔽）
├── bambu.py             # TigerTag → Bambu Lab AMS 协议转换
├── config_flow.py       # HA 配置界面（email/password 或 token）
├── const.py             # 常量
├── live.py             # Firestore live updates
├── coordinator.py       # DataUpdateCoordinator
├── helpers.py           # 公共函数
├── number.py            # 可修改的重量实体
├── sensor.py            # 传感器实体 + 统计
├── storage.py           # 本地持久化（AMS 槽位、配置文件、参照数据）
├── tigertag-card.js     # 自定义 Lovelace 卡片
├── tigertag-nfc-card.js # “NFC 扫描器”卡片
├── services.yaml        # 服务声明
├── manifest.json        # HACS 清单
└── translations/        # FR/EN/DE/ES/IT/NL/PL/PT/PT-BR/RU/TR/ZH-Hans 翻译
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

### 测试

```bash
pip install pytest-homeassistant-custom-component
pytest            # 迁移、config flow、服务、安全
```

---

## 许可证

本项目采用 **MIT** 许可证。参见 [LICENSE](../LICENSE)。

---

## 免责声明

本项目**独立运作，与** TigerTag Project **无隶属关系**。TigerTag、TigerTag+ 和 TigerTag Studio 商标归各自所有者所有。使用本集成的风险由用户自行承担。作者对任何数据丢失或故障概不负责。

本集成使用 TigerTag 的公开 API。API 可能在不事先通知的情况下变更，从而影响其运行。

---

## 致谢

- [TigerTag Project](https://tigertag.io)，感谢其耗材管理系统
- [greghesp/ha-bambulab](https://github.com/greghesp/ha-bambulab)，感谢 Bambu Lab 集成
- Home Assistant 社区
