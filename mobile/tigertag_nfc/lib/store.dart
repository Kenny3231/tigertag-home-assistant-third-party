import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'models.dart';

/// Persistance de l'app.
/// - Jeton d'appareil + URLs : Android Keystore (EncryptedSharedPreferences),
///   jamais dans les préférences en clair ni les sauvegardes (allowBackup=false).
/// - Préférences et historique (non sensibles) : SharedPreferences.
class AppStore {
  AppStore._(this._prefs);

  static const _secure = FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true, resetOnError: true),
  );
  static const _kConfig = 'home_config_v2';
  static const _kHistory = 'scan_history';
  static const _kOpenInHa = 'open_in_ha';
  static const _kHaptics = 'haptics';
  static const _kLegacy = ['ha_token', 'ha_url']; // v1 : stockés EN CLAIR — purgés

  final SharedPreferences _prefs;
  HomeConfig? config;

  static Future<AppStore> open() async {
    final prefs = await SharedPreferences.getInstance();
    final store = AppStore._(prefs);
    // Purge des secrets laissés en clair par l'ancienne version de l'app.
    for (final k in _kLegacy) {
      if (prefs.containsKey(k)) await prefs.remove(k);
    }
    try {
      final raw = await _secure.read(key: _kConfig);
      store.config = raw == null ? null : HomeConfig.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } catch (_) {
      store.config = null;
    }
    return store;
  }

  Future<void> saveConfig(HomeConfig c) async {
    config = c;
    await _secure.write(key: _kConfig, value: jsonEncode(c.toJson()));
  }

  Future<void> clearConfig() async {
    config = null;
    await _secure.delete(key: _kConfig);
  }

  bool get openInHa => _prefs.getBool(_kOpenInHa) ?? true;
  set openInHa(bool v) => _prefs.setBool(_kOpenInHa, v);

  bool get haptics => _prefs.getBool(_kHaptics) ?? true;
  set haptics(bool v) => _prefs.setBool(_kHaptics, v);

  List<ScanRecord> get history => (_prefs.getStringList(_kHistory) ?? const [])
      .map((s) {
        try {
          return ScanRecord.fromJson(jsonDecode(s));
        } catch (_) {
          return null;
        }
      })
      .whereType<ScanRecord>()
      .toList();

  Future<void> addHistory(ScanRecord r) async {
    final items = [r, ...history.where((h) => h.uid != r.uid)].take(30);
    await _prefs.setStringList(_kHistory, items.map((e) => jsonEncode(e.toJson())).toList());
  }

  Future<void> clearHistory() => _prefs.remove(_kHistory);
}
