// Client de l'API mobile TigerTag exposée par Home Assistant
// (custom_components/tigertag/mobile_api.py).
//
// Règles de sécurité appliquées côté app :
// - le jeton d'appareil n'est envoyé qu'en HTTPS, ou en HTTP vers une adresse
//   de réseau local (RFC 1918, .local, .lan, .home.arpa) ;
// - aucune redirection suivie (évite de renvoyer le jeton ailleurs) ;
// - délais courts, bascule automatique URL locale → URL distante.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import 'models.dart';

class ApiException implements Exception {
  ApiException(this.message, {this.status});
  final String message;
  final int? status;
  bool get unauthorized => status == 401;
  @override
  String toString() => message;
}

/// True si l'URL peut recevoir le jeton : HTTPS partout, HTTP seulement en LAN.
bool isAllowedBaseUrl(String url) {
  final uri = Uri.tryParse(url);
  if (uri == null || uri.host.isEmpty || uri.userInfo.isNotEmpty) return false;
  if (uri.scheme == 'https') return true;
  return uri.scheme == 'http' && isPrivateHost(uri.host);
}

bool isPrivateHost(String host) {
  final h = host.toLowerCase();
  if (h == 'localhost' || h.endsWith('.local') || h.endsWith('.lan') || h.endsWith('.home.arpa')) {
    return true;
  }
  final ip = InternetAddress.tryParse(h);
  if (ip == null) return false;
  if (ip.isLoopback || ip.isLinkLocal) return true;
  final b = ip.rawAddress;
  if (ip.type == InternetAddressType.IPv4) {
    return b[0] == 10 ||
        (b[0] == 172 && b[1] >= 16 && b[1] <= 31) ||
        (b[0] == 192 && b[1] == 168) ||
        (b[0] == 100 && b[1] >= 64 && b[1] <= 127); // CGNAT / Tailscale
  }
  return (b[0] & 0xFE) == 0xFC; // IPv6 ULA fc00::/7
}

class TigerTagApi {
  TigerTagApi(this.config, {http.Client? client}) : _client = client ?? http.Client();

  final HomeConfig config;
  final http.Client _client;
  String? _lastGood;

  /// URL actuellement utilisée (pour l'écran Réglages).
  String? get activeUrl => _lastGood;

  List<String> get _candidates {
    final urls = <String>[
      ?_lastGood,
      if (config.localUrl.isNotEmpty) config.localUrl,
      if (config.remoteUrl.isNotEmpty) config.remoteUrl,
    ];
    return urls.toSet().where(isAllowedBaseUrl).toList();
  }

  // ── Appairage (sans jeton) ────────────────────────────────────────────────
  static Future<PairingResult> pair(PairingPayload payload, String deviceName, {http.Client? client}) async {
    final c = client ?? http.Client();
    final urls = [payload.localUrl, payload.remoteUrl].where((u) => u.isNotEmpty && isAllowedBaseUrl(u)).toList();
    if (urls.isEmpty) {
      throw ApiException('Aucune URL sûre dans le QR (HTTPS requis hors réseau local).');
    }
    ApiException? last;
    for (final base in urls) {
      try {
        final res = await _sendRaw(c, 'POST', Uri.parse('$base/api/tigertag/mobile/pair'),
            body: {'code': payload.code, 'device_name': deviceName, 'platform': 'android'},
            timeout: base == payload.localUrl ? const Duration(seconds: 5) : const Duration(seconds: 12));
        final json = _decode(res);
        return PairingResult(
          token: json['token'] as String,
          deviceId: json['device_id'] as String,
          home: (json['home'] as String?) ?? payload.home,
          workingUrl: base,
        );
      } on ApiException catch (e) {
        last = e;
        if (e.status == 403 || e.status == 429) rethrow; // code refusé : inutile d'insister
      }
    }
    throw last ?? ApiException('Home Assistant injoignable');
  }

  // ── Endpoints authentifiés ────────────────────────────────────────────────
  Future<Map<String, dynamic>> device() => _call('GET', '/api/tigertag/mobile/device');

  Future<List<Spool>> inventory() async {
    final json = await _call('GET', '/api/tigertag/mobile/inventory');
    return (json['spools'] as List).map((e) => Spool.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<Spool> spool(String uid) async {
    final json = await _call('GET', '/api/tigertag/mobile/spool/${Uri.encodeComponent(uid)}');
    return Spool.fromJson(json['spool'] as Map<String, dynamic>);
  }

  Future<ScanResponse> scan(String uid, {Map<String, int>? chip, bool openInHa = true}) async {
    final json = await _call('POST', '/api/tigertag/mobile/scan',
        body: {'uid': uid, 'open_in_ha': openInHa, 'chip': ?chip});
    return ScanResponse.fromJson(json);
  }

  Future<Spool?> setWeight(String uid, int weight) async {
    final json = await _call('POST', '/api/tigertag/mobile/weight', body: {'uid': uid, 'weight': weight});
    final s = json['spool'];
    return s is Map<String, dynamic> ? Spool.fromJson(s) : null;
  }

  Future<void> unpair() => _call('DELETE', '/api/tigertag/mobile/device');

  Future<Map<String, dynamic>> _call(String method, String path, {Map<String, dynamic>? body}) async {
    final candidates = _candidates;
    if (candidates.isEmpty) throw ApiException('Aucune URL Home Assistant autorisée');
    ApiException? last;
    for (final base in candidates) {
      final isLocal = base == config.localUrl;
      try {
        final res = await _sendRaw(_client, method, Uri.parse('$base$path'),
            body: body,
            token: config.token,
            timeout: isLocal ? const Duration(seconds: 4) : const Duration(seconds: 12));
        final json = _decode(res);
        _lastGood = base;
        return json;
      } on ApiException catch (e) {
        if (e.status != null) rethrow; // réponse HTTP réelle : ne pas masquer par un autre endpoint
        last = e;
      }
    }
    _lastGood = null;
    throw last ?? ApiException('Home Assistant injoignable');
  }

  static Future<http.Response> _sendRaw(http.Client c, String method, Uri uri,
      {Map<String, dynamic>? body, String? token, required Duration timeout}) async {
    final req = http.Request(method, uri)
      ..followRedirects = false
      ..headers['Accept'] = 'application/json';
    if (token != null) req.headers['Authorization'] = 'Bearer $token';
    if (body != null) {
      req.headers['Content-Type'] = 'application/json';
      req.body = jsonEncode(body);
    }
    try {
      final streamed = await c.send(req).timeout(timeout);
      return await http.Response.fromStream(streamed).timeout(timeout);
    } on TimeoutException {
      throw ApiException('Délai dépassé (${uri.host})');
    } on SocketException {
      throw ApiException('Hôte injoignable (${uri.host})');
    } on HandshakeException {
      throw ApiException('Certificat HTTPS refusé (${uri.host})');
    } on http.ClientException catch (e) {
      throw ApiException('Erreur réseau : ${e.message}');
    }
  }

  static Map<String, dynamic> _decode(http.Response res) {
    Map<String, dynamic> json = const {};
    try {
      final d = jsonDecode(utf8.decode(res.bodyBytes));
      if (d is Map<String, dynamic>) json = d;
    } catch (_) {}
    if (res.statusCode >= 200 && res.statusCode < 300) return json;
    final msg = switch (res.statusCode) {
      401 => 'Appareil non autorisé — appairez-le à nouveau.',
      403 => 'Code d\'appairage invalide ou expiré.',
      404 => (json['error'] == 'not_found') ? 'Bobine absente de l\'inventaire.' : 'API TigerTag introuvable — intégration à jour ?',
      429 => 'Trop de tentatives, réessayez dans quelques minutes.',
      _ => (json['detail'] ?? json['error'] ?? 'Erreur HTTP ${res.statusCode}').toString(),
    };
    throw ApiException(msg, status: res.statusCode);
  }

  void close() => _client.close();
}
