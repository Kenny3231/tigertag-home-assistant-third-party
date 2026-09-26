import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../api.dart';
import '../main.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';

const _secureChannel = MethodChannel('tigertag/secure');

/// Empêche captures d'écran et aperçu dans les tâches récentes (FLAG_SECURE).
Future<void> setSecureWindow(bool on) async {
  try {
    await _secureChannel.invokeMethod('setSecure', on);
  } catch (_) {}
}

class PairScreen extends StatefulWidget {
  const PairScreen({super.key});
  @override
  State<PairScreen> createState() => _PairScreenState();
}

class _PairScreenState extends State<PairScreen> {
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    setSecureWindow(true);
  }

  @override
  void dispose() {
    setSecureWindow(false);
    super.dispose();
  }

  Future<void> _scanQr() async {
    final raw = await Navigator.of(context).push<String>(riseRoute(const QrScanScreen()));
    if (raw == null || !mounted) return;
    final payload = PairingPayload.tryParse(raw);
    if (payload == null) {
      setState(() => _error = 'Ce QR n\'est pas un QR d\'appairage TigerTag.');
      return;
    }
    await _pair(payload);
  }

  Future<void> _manual() async {
    final payload = await showModalBottomSheet<PairingPayload>(
      context: context,
      isScrollControlled: true,
      backgroundColor: TT.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
      builder: (_) => const _ManualSheet(),
    );
    if (payload != null) await _pair(payload);
  }

  Future<void> _pair(PairingPayload p) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    final app = AppState.of(context);
    try {
      final res = await TigerTagApi.pair(p, 'Android');
      HapticFeedback.mediumImpact();
      await app.onPaired(HomeConfig(
        token: res.token,
        deviceId: res.deviceId,
        home: res.home,
        localUrl: p.localUrl,
        remoteUrl: p.remoteUrl,
      ));
    } on ApiException catch (e) {
      HapticFeedback.heavyImpact();
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 12, 24, 24),
          child: Column(children: [
            const Spacer(),
            StaggerIn(
              index: 0,
              child: NfcPulse(
                active: !_busy,
                child: Container(
                  width: 92,
                  height: 92,
                  decoration: const BoxDecoration(shape: BoxShape.circle, color: TT.surfaceHigh),
                  child: _busy
                      ? const Padding(padding: EdgeInsets.all(30), child: CircularProgressIndicator(strokeWidth: 3))
                      : const Icon(Icons.qr_code_2_rounded, size: 44, color: TT.orange),
                ),
              ),
            ),
            const SizedBox(height: 28),
            StaggerIn(index: 1, child: Text('TigerTag NFC', style: t.headlineMedium)),
            const SizedBox(height: 10),
            StaggerIn(
              index: 2,
              child: Text(
                'Dans Home Assistant, ouvre la carte TigerTag → bouton QR,\npuis scanne le code d\'appairage.',
                textAlign: TextAlign.center,
                style: t.bodyMedium?.copyWith(color: TT.textDim),
              ),
            ),
            const SizedBox(height: 18),
            StaggerIn(
              index: 3,
              child: const Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                Pill('Accès limité à TigerTag', icon: Icons.shield_outlined, color: TT.green),
                SizedBox(width: 8),
                Pill('Révocable', icon: Icons.link_off_rounded, color: TT.green),
              ]),
            ),
            const Spacer(),
            AnimatedSize(
              duration: TT.dMed,
              curve: TT.easeOut,
              child: _error == null
                  ? const SizedBox(width: double.infinity)
                  : Container(
                      width: double.infinity,
                      margin: const EdgeInsets.only(bottom: 14),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: TT.red.withValues(alpha: .12),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Text(_error!, style: const TextStyle(color: TT.red)),
                    ),
            ),
            StaggerIn(
              index: 4,
              child: FilledButton.icon(
                onPressed: _busy ? null : _scanQr,
                icon: const Icon(Icons.qr_code_scanner_rounded),
                label: const Text('Scanner le QR d\'appairage'),
              ),
            ),
            const SizedBox(height: 10),
            StaggerIn(
              index: 5,
              child: TextButton(
                onPressed: _busy ? null : _manual,
                child: const Text('Saisir le code manuellement'),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}

class _ManualSheet extends StatefulWidget {
  const _ManualSheet();
  @override
  State<_ManualSheet> createState() => _ManualSheetState();
}

class _ManualSheetState extends State<_ManualSheet> {
  final _url = TextEditingController();
  final _code = TextEditingController();
  String? _err;

  @override
  void dispose() {
    _url.dispose();
    _code.dispose();
    super.dispose();
  }

  void _submit() {
    var url = _url.text.trim();
    if (url.endsWith('/')) url = url.substring(0, url.length - 1);
    if (!isAllowedBaseUrl(url)) {
      setState(() => _err = 'URL refusée : HTTPS obligatoire, HTTP accepté seulement sur le réseau local.');
      return;
    }
    final local = Uri.parse(url).scheme == 'http' || isPrivateHost(Uri.parse(url).host);
    final payload = PairingPayload.tryParse(jsonEncode({
      'v': 2,
      't': 'tigertag-pair',
      'code': _code.text.trim(),
      'local': local ? url : '',
      'remote': local ? '' : url,
      'home': 'Home Assistant',
    }));
    if (payload == null) {
      setState(() => _err = 'Code invalide.');
      return;
    }
    Navigator.pop(context, payload);
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(24, 12, 24, 24 + MediaQuery.of(context).viewInsets.bottom),
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Center(
          child: Container(width: 40, height: 4, decoration: BoxDecoration(color: TT.line, borderRadius: BorderRadius.circular(4))),
        ),
        const SizedBox(height: 20),
        Text('Appairage manuel', style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 16),
        TextField(
          controller: _url,
          keyboardType: TextInputType.url,
          autocorrect: false,
          decoration: const InputDecoration(labelText: 'URL Home Assistant', hintText: 'https://maison.example.com'),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _code,
          autocorrect: false,
          enableSuggestions: false,
          decoration: const InputDecoration(labelText: 'Code d\'appairage (affiché sous le QR)'),
        ),
        if (_err != null) ...[
          const SizedBox(height: 10),
          Text(_err!, style: const TextStyle(color: TT.red)),
        ],
        const SizedBox(height: 18),
        FilledButton(onPressed: _submit, child: const Text('Appairer')),
      ]),
    );
  }
}

/// Scanner QR plein écran avec viseur animé.
class QrScanScreen extends StatefulWidget {
  const QrScanScreen({super.key});
  @override
  State<QrScanScreen> createState() => _QrScanScreenState();
}

class _QrScanScreenState extends State<QrScanScreen> {
  final _controller = MobileScannerController(formats: const [BarcodeFormat.qrCode]);
  bool _done = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      extendBodyBehindAppBar: true,
      appBar: AppBar(title: const Text('QR d\'appairage')),
      body: Stack(fit: StackFit.expand, children: [
        MobileScanner(
          controller: _controller,
          onDetect: (capture) {
            if (_done) return;
            final raw = capture.barcodes.map((b) => b.rawValue).whereType<String>().firstOrNull;
            if (raw == null) return;
            _done = true;
            HapticFeedback.selectionClick();
            Navigator.pop(context, raw);
          },
          errorBuilder: (context, error) => Center(
            child: Padding(
              padding: const EdgeInsets.all(32),
              child: Text('Caméra indisponible : ${error.errorCode.name}', textAlign: TextAlign.center),
            ),
          ),
        ),
        const _Viewfinder(),
      ]),
    );
  }
}

class _Viewfinder extends StatefulWidget {
  const _Viewfinder();
  @override
  State<_Viewfinder> createState() => _ViewfinderState();
}

class _ViewfinderState extends State<_Viewfinder> with SingleTickerProviderStateMixin {
  late final AnimationController _c =
      AnimationController(vsync: this, duration: const Duration(milliseconds: 1600))..repeat(reverse: true);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Center(
        child: AnimatedBuilder(
          animation: _c,
          builder: (_, _) => Container(
            width: 250 + 10 * _c.value,
            height: 250 + 10 * _c.value,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(32),
              border: Border.all(color: TT.orange.withValues(alpha: .55 + .45 * _c.value), width: 3),
              boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: .55), spreadRadius: 2000)],
            ),
          ),
        ),
      ),
    );
  }
}
