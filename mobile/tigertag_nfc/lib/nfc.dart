import 'dart:async';
import 'dart:typed_data';

import 'package:nfc_manager/nfc_manager.dart';
import 'package:nfc_manager/nfc_manager_android.dart';

import 'chip.dart';

class NfcReading {
  NfcReading(this.uid, this.chip);
  final Uint8List uid;
  final TigerChip? chip;

  String get uidHex => uid.map((b) => b.toRadixString(16).padLeft(2, '0')).join().toUpperCase();
}

/// Session NFC continue (mode lecteur Android) tant que l'écran de scan est visible.
class NfcReader {
  bool _running = false;
  String? _lastUid;
  DateTime _lastAt = DateTime.fromMillisecondsSinceEpoch(0);

  static Future<NfcAvailability> availability() => NfcManager.instance.checkAvailability();

  Future<void> start({
    required void Function(NfcReading reading) onRead,
    required void Function(Object error) onError,
  }) async {
    if (_running) return;
    _running = true;
    await NfcManager.instance.startSession(
      pollingOptions: {NfcPollingOption.iso14443},
      onDiscovered: (tag) async {
        try {
          final reading = await _read(tag);
          if (reading == null) return;
          // Anti-rebond : le même tag posé sur le téléphone n'est traité qu'une fois
          final now = DateTime.now();
          if (reading.uidHex == _lastUid && now.difference(_lastAt) < const Duration(seconds: 3)) return;
          _lastUid = reading.uidHex;
          _lastAt = now;
          onRead(reading);
        } catch (e) {
          onError(e);
        }
      },
    );
  }

  Future<void> stop() async {
    if (!_running) return;
    _running = false;
    try {
      await NfcManager.instance.stopSession();
    } catch (_) {}
  }

  static Future<NfcReading?> _read(NfcTag tag) async {
    final android = NfcTagAndroid.from(tag);
    if (android == null || android.id.isEmpty) return null;

    TigerChip? chip;
    final ul = MifareUltralightAndroid.from(tag);
    if (ul != null) {
      try {
        // readPages renvoie 4 pages (16 octets) : pages 0x04 → 0x27 = 9 lectures.
        final buffer = BytesBuilder(copy: false);
        for (var page = 0x04; page <= 0x24; page += 4) {
          buffer.add(await ul.readPages(pageOffset: page));
        }
        final parsed = TigerChip.parse(android.id, buffer.toBytes());
        chip = parsed.isTigerTag ? parsed : null;
      } catch (_) {
        chip = null; // tag non NTAG ou retiré trop tôt : l'UID suffit pour HA
      }
    }
    return NfcReading(android.id, chip);
  }
}
