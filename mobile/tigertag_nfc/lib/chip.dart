// Décodage hors-ligne d'une puce TigerTag (NTAG213/215/216).
//
// Référence normative : TigerTag-RFID-Guide §2 « Data Structure ».
// Toutes les valeurs multi-octets sont en big-endian ; la charge utile
// occupe les pages 0x04 à 0x27 (80 octets de données + 64 de signature).
import 'dart:convert';
import 'dart:typed_data';

enum ChipKind { tigerTag, tigerTagPlus, init, unknown }

class TigerChip {
  TigerChip._(this.uid, this._d);

  /// UID de la puce (7 octets pour un NTAG21x).
  final Uint8List uid;
  final ByteData _d;

  static const idTigerTagInit = 0x6C41A2E1;
  static const idTigerTag = 0x5BF59264;
  static const idTigerTagPlus = 0xBC0FCB97;
  static const idProductMaker = 0xFFFFFFFF;

  /// [payload] = contenu lu à partir de la page 0x04 (au moins 80 octets).
  static TigerChip parse(Uint8List uid, Uint8List payload) {
    if (payload.length < 80) {
      throw const FormatException('Puce trop courte pour un TigerTag');
    }
    return TigerChip._(Uint8List.fromList(uid), ByteData.sublistView(payload));
  }

  String get uidHex =>
      uid.map((b) => b.toRadixString(16).padLeft(2, '0')).join().toUpperCase();

  int _u8(int o) => _d.getUint8(o);
  int _u16(int o) => _d.getUint16(o);
  int _u24(int o) => (_d.getUint8(o) << 16) | (_d.getUint8(o + 1) << 8) | _d.getUint8(o + 2);
  int _u32(int o) => _d.getUint32(o);

  int get idTigerTagValue => _u32(0);
  int get idProduct => _u32(4);
  int get idMaterial => _u16(8);
  int get idAspect1 => _u8(10);
  int get idAspect2 => _u8(11);
  int get idType => _u8(12);
  int get idDiameter => _u8(13);
  int get idBrand => _u16(14);
  int get colorArgb1 => (_u8(19) << 24) | (_u8(16) << 16) | (_u8(17) << 8) | _u8(18);
  int get measure => _u24(20);
  int get idUnit => _u8(23);
  int get nozzleMin => _u16(24);
  int get nozzleMax => _u16(26);
  int get dryTemp => _u8(28);
  int get dryTimeHours => _u8(29);
  int get bedMin => _u8(30);
  int get bedMax => _u8(31);
  int get timestamp => _u32(32);
  int? get colorArgb2 => _rgb(36);
  int? get colorArgb3 => _rgb(40);
  int get measureAvailable => _u24(76);

  /// Transmission Distance HueForge (0.1 – 100.0), null si non définie.
  double? get td {
    final raw = _u16(44);
    return raw >= 1 && raw <= 1000 ? raw / 10 : null;
  }

  /// Message libre (28 octets UTF-8 max, emoji autorisés).
  String get message {
    final bytes = Uint8List.sublistView(_d, 48, 76);
    final end = bytes.indexOf(0);
    return utf8.decode(end < 0 ? bytes : bytes.sublist(0, end), allowMalformed: true).trim();
  }

  /// Date de fabrication (secondes depuis le 01/01/2000 UTC) — sert aussi
  /// d'identifiant d'appairage des twin tags.
  DateTime? get manufacturedAt =>
      timestamp == 0 ? null : DateTime.utc(2000).add(Duration(seconds: timestamp));

  bool get isSigned {
    if (_d.lengthInBytes < 144) return false;
    for (var i = 80; i < 144; i++) {
      if (_d.getUint8(i) != 0) return true;
    }
    return false;
  }

  ChipKind get kind {
    switch (idTigerTagValue) {
      case idTigerTagInit:
        return ChipKind.init;
      case idTigerTagPlus:
        return ChipKind.tigerTagPlus;
      case idTigerTag:
        return (idProduct != 0 && idProduct != idProductMaker) ? ChipKind.tigerTagPlus : ChipKind.tigerTag;
      default:
        return ChipKind.unknown;
    }
  }

  String get kindLabel => switch (kind) {
        ChipKind.tigerTag => 'TigerTag',
        ChipKind.tigerTagPlus => 'TigerTag+',
        ChipKind.init => 'TigerTag Init',
        ChipKind.unknown => 'Puce inconnue',
      };

  bool get isTigerTag => kind != ChipKind.unknown;

  // Tables minimales embarquées (les libellés complets viennent de HA).
  String? get typeLabel => const {142: 'Filament', 173: 'Résine'}[idType];
  String? get diameterLabel => const {56: '1.75 mm', 221: '2.85 mm'}[idDiameter];
  String get measureLabel {
    final unit = const {21: 'g', 35: 'kg', 79: 'L', 62: 'cl'}[idUnit] ?? '';
    return '$measure $unit'.trim();
  }

  /// Identifiants envoyés à Home Assistant pour obtenir les libellés.
  Map<String, int> toApiJson() => {
        'id_tigertag': idTigerTagValue,
        'id_product': idProduct,
        'id_brand': idBrand,
        'id_material': idMaterial,
        'id_aspect1': idAspect1,
        'id_aspect2': idAspect2,
        'id_type': idType,
        'id_diameter': idDiameter,
        'id_unit': idUnit,
      };

  int? _rgb(int o) {
    final r = _u8(o), g = _u8(o + 1), b = _u8(o + 2);
    if (r == 0 && g == 0 && b == 0) return null;
    return 0xFF000000 | (r << 16) | (g << 8) | b;
  }
}
