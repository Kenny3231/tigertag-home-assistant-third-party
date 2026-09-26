import 'dart:convert';
import 'dart:ui';

/// Contenu du QR d'appairage généré par Home Assistant.
/// {"v":2,"t":"tigertag-pair","code":"…","local":"http://…","remote":"https://…","home":"Maison"}
class PairingPayload {
  PairingPayload({required this.code, required this.localUrl, required this.remoteUrl, required this.home});

  final String code;
  final String localUrl;
  final String remoteUrl;
  final String home;

  static PairingPayload? tryParse(String raw) {
    try {
      final d = jsonDecode(raw);
      if (d is! Map || d['v'] != 2 || d['t'] != 'tigertag-pair') return null;
      final code = d['code'];
      if (code is! String || code.length < 16 || code.length > 128) return null;
      if (!RegExp(r'^[A-Za-z0-9_\-]+$').hasMatch(code)) return null;
      return PairingPayload(
        code: code,
        localUrl: _cleanUrl(d['local']),
        remoteUrl: _cleanUrl(d['remote']),
        home: (d['home'] is String ? d['home'] as String : 'Home Assistant'),
      );
    } catch (_) {
      return null;
    }
  }

  static String _cleanUrl(Object? v) {
    if (v is! String) return '';
    final s = v.trim();
    return s.endsWith('/') ? s.substring(0, s.length - 1) : s;
  }
}

class PairingResult {
  PairingResult({required this.token, required this.deviceId, required this.home, required this.workingUrl});
  final String token;
  final String deviceId;
  final String home;
  final String workingUrl;
}

/// Configuration persistée (dans le Keystore) après appairage.
class HomeConfig {
  const HomeConfig({
    required this.token,
    required this.deviceId,
    required this.home,
    required this.localUrl,
    required this.remoteUrl,
  });

  final String token;
  final String deviceId;
  final String home;
  final String localUrl;
  final String remoteUrl;

  Map<String, String> toJson() => {
        'token': token,
        'device_id': deviceId,
        'home': home,
        'local': localUrl,
        'remote': remoteUrl,
      };

  static HomeConfig? fromJson(Map<String, dynamic>? j) {
    if (j == null || j['token'] is! String) return null;
    return HomeConfig(
      token: j['token'] as String,
      deviceId: (j['device_id'] ?? '') as String,
      home: (j['home'] ?? 'Home Assistant') as String,
      localUrl: (j['local'] ?? '') as String,
      remoteUrl: (j['remote'] ?? '') as String,
    );
  }
}

class RackLocation {
  RackLocation({required this.name, this.level, this.position});
  final String name;
  final int? level;
  final int? position;

  /// "Atelier · B3" (niveau 0 = A, position 0 = 1)
  String get label {
    if (level == null || position == null) return name;
    return '$name · ${String.fromCharCode(65 + level!)}${position! + 1}';
  }
}

class Spool {
  Spool({
    required this.uid,
    required this.tier,
    this.twinUid,
    this.brand,
    this.material,
    this.series,
    this.name,
    required this.color,
    required this.colors,
    this.weight,
    this.capacity,
    this.containerWeight,
    this.lowStock = false,
    this.image,
    this.rack,
    this.ams,
    this.aspects = const [],
    this.diameter,
    this.nozzle,
    this.bed,
    this.dry,
    this.td,
    this.message,
    this.links = const {},
  });

  final String uid;
  final String tier;
  final String? twinUid;
  final String? brand;
  final String? material;
  final String? series;
  final String? name;
  final Color color;
  final List<Color> colors;
  final double? weight;
  final double? capacity;
  final double? containerWeight;
  final bool lowStock;
  final String? image;
  final RackLocation? rack;
  final String? ams;
  final List<String> aspects;
  final String? diameter;
  final List<int?>? nozzle;
  final List<int?>? bed;
  final List<int?>? dry;
  final double? td;
  final String? message;
  final Map<String, String> links;

  String get title => [name, series].whereType<String>().where((s) => s.isNotEmpty).join(' · ').ifEmpty('Bobine $uid');
  String get subtitle => [brand, material].whereType<String>().where((s) => s.isNotEmpty).join(' · ');

  double get fillRatio {
    final w = weight, c = capacity;
    if (w == null || c == null || c <= 0) return 0;
    return (w / c).clamp(0.0, 1.0);
  }

  String? get locationLabel {
    if (rack != null) return rack!.label;
    if (ams != null) return 'AMS · ${ams!.split('.').last.replaceAll('_', ' ')}';
    return null;
  }

  Spool copyWith({double? weight}) => Spool(
        uid: uid, tier: tier, twinUid: twinUid, brand: brand, material: material, series: series,
        name: name, color: color, colors: colors, weight: weight ?? this.weight, capacity: capacity,
        containerWeight: containerWeight, lowStock: lowStock, image: image, rack: rack, ams: ams,
        aspects: aspects, diameter: diameter, nozzle: nozzle, bed: bed, dry: dry, td: td,
        message: message, links: links,
      );

  factory Spool.fromJson(Map<String, dynamic> j) {
    final rack = j['rack'];
    List<int?>? pair(Object? v) => v is List ? v.map((e) => e is num ? e.toInt() : null).toList() : null;
    final links = <String, String>{};
    if (j['links'] is Map) {
      (j['links'] as Map).forEach((k, v) {
        if (v is String && v.startsWith('https://')) links[k.toString()] = v;
      });
    }
    final image = j['image'];
    return Spool(
      uid: j['uid'] as String,
      tier: (j['tier'] ?? 'TigerTag') as String,
      twinUid: j['twin_uid'] as String?,
      brand: j['brand'] as String?,
      material: j['material'] as String?,
      series: j['series'] as String?,
      name: j['name'] as String?,
      color: parseHexColor(j['color']),
      colors: (j['colors'] is List ? (j['colors'] as List) : const [])
          .map(parseHexColor)
          .toList(),
      weight: (j['weight'] as num?)?.toDouble(),
      capacity: (j['capacity'] as num?)?.toDouble(),
      containerWeight: (j['container_weight'] as num?)?.toDouble(),
      lowStock: j['low_stock'] == true,
      image: image is String && image.startsWith('https://') ? image : null,
      rack: rack is Map
          ? RackLocation(
              name: (rack['name'] ?? 'Rack') as String,
              level: (rack['level'] as num?)?.toInt(),
              position: (rack['position'] as num?)?.toInt())
          : null,
      ams: j['ams'] as String?,
      aspects: (j['aspect'] is List ? (j['aspect'] as List).whereType<String>().toList() : const []),
      diameter: j['diameter'] as String?,
      nozzle: pair(j['nozzle_temp']),
      bed: pair(j['bed_temp']),
      dry: pair(j['dry']),
      td: (j['td'] as num?)?.toDouble(),
      message: j['message'] as String?,
      links: links,
    );
  }
}

class ScanResponse {
  ScanResponse({required this.found, this.spool, this.chipLabels = const {}});
  final bool found;
  final Spool? spool;
  final Map<String, String?> chipLabels;

  factory ScanResponse.fromJson(Map<String, dynamic> j) => ScanResponse(
        found: j['found'] == true,
        spool: j['spool'] is Map<String, dynamic> ? Spool.fromJson(j['spool'] as Map<String, dynamic>) : null,
        chipLabels: (j['chip_labels'] is Map)
            ? (j['chip_labels'] as Map).map((k, v) => MapEntry(k.toString(), v?.toString()))
            : const {},
      );
}

/// Entrée de l'historique local des scans.
class ScanRecord {
  ScanRecord({required this.uid, required this.title, required this.colorValue, required this.at});
  final String uid;
  final String title;
  final int colorValue;
  final DateTime at;

  Map<String, Object> toJson() => {'uid': uid, 'title': title, 'color': colorValue, 'at': at.millisecondsSinceEpoch};

  static ScanRecord? fromJson(Object? j) {
    if (j is! Map) return null;
    try {
      return ScanRecord(
        uid: j['uid'] as String,
        title: j['title'] as String,
        colorValue: j['color'] as int,
        at: DateTime.fromMillisecondsSinceEpoch(j['at'] as int),
      );
    } catch (_) {
      return null;
    }
  }
}

Color parseHexColor(Object? v) {
  if (v is! String) return const Color(0xFF888888);
  final h = v.replaceFirst('#', '');
  final n = int.tryParse(h.length == 8 ? h.substring(0, 6) : h, radix: 16);
  return n == null || h.length < 6 ? const Color(0xFF888888) : Color(0xFF000000 | n);
}

extension on String {
  String ifEmpty(String fallback) => isEmpty ? fallback : this;
}
