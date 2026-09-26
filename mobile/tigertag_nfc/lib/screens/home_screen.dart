import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:nfc_manager/nfc_manager.dart';

import '../api.dart';
import '../main.dart';
import '../models.dart';
import '../nfc.dart';
import '../theme.dart';
import '../widgets.dart';
import 'spool_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final pages = [
      ScanTab(active: _tab == 0),
      const InventoryTab(),
      const SettingsTab(),
    ];
    return Scaffold(
      body: SafeArea(
        bottom: false,
        child: AnimatedSwitcher(
          duration: TT.dMed,
          switchInCurve: TT.easeOut,
          transitionBuilder: (child, anim) => FadeTransition(
            opacity: anim,
            child: SlideTransition(
              position: Tween(begin: const Offset(0, .02), end: Offset.zero).animate(anim),
              child: child,
            ),
          ),
          child: KeyedSubtree(key: ValueKey(_tab), child: pages[_tab]),
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        backgroundColor: TT.surface,
        indicatorColor: TT.orange.withValues(alpha: .18),
        onDestinationSelected: (i) {
          HapticFeedback.selectionClick();
          setState(() => _tab = i);
        },
        destinations: const [
          NavigationDestination(icon: Icon(Icons.nfc_rounded), label: 'Scanner'),
          NavigationDestination(icon: Icon(Icons.grid_view_rounded), label: 'Inventaire'),
          NavigationDestination(icon: Icon(Icons.tune_rounded), label: 'Réglages'),
        ],
      ),
    );
  }
}

// ── Onglet Scanner ───────────────────────────────────────────────────────────

class ScanTab extends StatefulWidget {
  const ScanTab({super.key, required this.active});
  final bool active;
  @override
  State<ScanTab> createState() => _ScanTabState();
}

enum _ScanState { starting, ready, reading, unavailable, disabled }

class _ScanTabState extends State<ScanTab> with WidgetsBindingObserver {
  final _reader = NfcReader();
  _ScanState _state = _ScanState.starting;
  bool _navigating = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _start();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _reader.stop();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    if (s == AppLifecycleState.resumed) {
      _start();
    } else if (s == AppLifecycleState.paused) {
      _reader.stop();
    }
  }

  Future<void> _start() async {
    final avail = await NfcReader.availability();
    if (!mounted) return;
    if (avail != NfcAvailability.enabled) {
      setState(() => _state = avail == NfcAvailability.disabled ? _ScanState.disabled : _ScanState.unavailable);
      return;
    }
    setState(() => _state = _ScanState.ready);
    await _reader.start(onRead: _onRead, onError: (_) {
      if (mounted) setState(() => _state = _ScanState.ready);
    });
  }

  Future<void> _onRead(NfcReading r) async {
    if (_navigating || !mounted) return;
    final app = AppState.of(context);
    if (app.store.haptics) HapticFeedback.mediumImpact();
    setState(() => _state = _ScanState.reading);
    _navigating = true;
    try {
      final res = await app.api!.scan(r.uidHex, chip: r.chip?.toApiJson(), openInHa: app.store.openInHa);
      final spool = res.spool;
      if (spool != null) {
        await app.store.addHistory(ScanRecord(
          uid: spool.uid, title: spool.title, colorValue: spool.color.toARGB32(), at: DateTime.now(),
        ));
      }
      if (!mounted) return;
      await Navigator.of(context).push(riseRoute(SpoolScreen(
        uid: r.uidHex, initial: spool, chip: r.chip, chipLabels: res.chipLabels,
      )));
    } on ApiException catch (e) {
      if (!mounted) return;
      if (e.unauthorized) {
        await app.unpair(remote: false);
        return;
      }
      // Hors-ligne : on affiche quand même le contenu de la puce
      if (r.chip != null) {
        await Navigator.of(context).push(riseRoute(SpoolScreen(uid: r.uidHex, chip: r.chip, offlineReason: e.message)));
      } else {
        showSnack(context, e.message, error: true);
      }
    } finally {
      _navigating = false;
      if (mounted) setState(() => _state = _ScanState.ready);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = AppState.of(context);
    final t = Theme.of(context).textTheme;
    final history = app.store.history;
    final (title, sub, color) = switch (_state) {
      _ScanState.starting => ('Préparation…', 'Initialisation du lecteur NFC', TT.textDim),
      _ScanState.ready => ('Approche une bobine', 'Pose le dos du téléphone sur l\'étiquette TigerTag', TT.orange),
      _ScanState.reading => ('Lecture…', 'Ne bouge plus, c\'est presque fini', TT.green),
      _ScanState.disabled => ('NFC désactivé', 'Active le NFC dans les réglages Android', TT.amber),
      _ScanState.unavailable => ('NFC indisponible', 'Ce téléphone n\'a pas de lecteur NFC', TT.red),
    };

    return CustomScrollView(slivers: [
      SliverToBoxAdapter(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
          child: Row(children: [
            Expanded(child: Text(app.store.config?.home ?? 'TigerTag', style: t.titleLarge)),
            const Pill('Connecté', icon: Icons.circle, color: TT.green),
          ]),
        ),
      ),
      SliverToBoxAdapter(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 24),
          child: Column(children: [
            NfcPulse(
              active: _state == _ScanState.ready || _state == _ScanState.reading,
              color: color,
              size: 260,
              child: AnimatedContainer(
                duration: TT.dMed,
                curve: TT.easeOut,
                width: _state == _ScanState.reading ? 104 : 96,
                height: _state == _ScanState.reading ? 104 : 96,
                decoration: BoxDecoration(shape: BoxShape.circle, color: TT.surfaceHigh,
                    border: Border.all(color: color.withValues(alpha: .5), width: 2)),
                child: AnimatedSwitcher(
                  duration: TT.dFast,
                  child: _state == _ScanState.reading
                      ? const Padding(key: ValueKey('p'), padding: EdgeInsets.all(34), child: CircularProgressIndicator(strokeWidth: 3))
                      : Icon(Icons.nfc_rounded, key: const ValueKey('i'), size: 44, color: color),
                ),
              ),
            ),
            const SizedBox(height: 8),
            AnimatedSwitcher(
              duration: TT.dMed,
              child: Column(key: ValueKey(_state), children: [
                Text(title, style: t.titleLarge),
                const SizedBox(height: 6),
                Text(sub, style: t.bodyMedium?.copyWith(color: TT.textDim), textAlign: TextAlign.center),
              ]),
            ),
          ]),
        ),
      ),
      if (history.isNotEmpty) ...[
        const SliverToBoxAdapter(
          child: Padding(padding: EdgeInsets.symmetric(horizontal: 16), child: SectionLabel('Scans récents')),
        ),
        SliverList.builder(
          itemCount: history.length,
          itemBuilder: (context, i) {
            final h = history[i];
            return StaggerIn(
              index: i,
              child: ListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 2),
                leading: SpoolSwatch(colors: [Color(h.colorValue)], size: 40, heroTag: 'swatch-${h.uid}-h'),
                title: Text(h.title, maxLines: 1, overflow: TextOverflow.ellipsis),
                subtitle: Text(_ago(h.at), style: const TextStyle(color: TT.textDim)),
                trailing: const Icon(Icons.chevron_right_rounded, color: TT.textDim),
                onTap: () => Navigator.of(context).push(riseRoute(SpoolScreen(uid: h.uid, heroSuffix: '-h'))),
              ),
            );
          },
        ),
      ],
      const SliverToBoxAdapter(child: SizedBox(height: 24)),
    ]);
  }
}

String _ago(DateTime at) {
  final d = DateTime.now().difference(at);
  if (d.inMinutes < 1) return 'à l\'instant';
  if (d.inHours < 1) return 'il y a ${d.inMinutes} min';
  if (d.inDays < 1) return 'il y a ${d.inHours} h';
  return 'il y a ${d.inDays} j';
}

// ── Onglet Inventaire ────────────────────────────────────────────────────────

class InventoryTab extends StatefulWidget {
  const InventoryTab({super.key});
  @override
  State<InventoryTab> createState() => _InventoryTabState();
}

enum _Filter { all, low, unplaced }

class _InventoryTabState extends State<InventoryTab> {
  List<Spool>? _spools;
  String? _error;
  String _q = '';
  _Filter _filter = _Filter.all;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_spools == null && _error == null) _load();
  }

  Future<void> _load() async {
    final app = AppState.of(context);
    try {
      final list = await app.api!.inventory();
      if (mounted) {
        setState(() {
          _spools = list;
          _error = null;
        });
      }
    } on ApiException catch (e) {
      if (e.unauthorized) {
        await app.unpair(remote: false);
        return;
      }
      if (mounted) setState(() => _error = e.message);
    }
  }

  List<Spool> get _visible {
    final q = _q.toLowerCase();
    return (_spools ?? const <Spool>[]).where((s) {
      final match = q.isEmpty ||
          [s.title, s.subtitle, s.uid].any((f) => f.toLowerCase().contains(q));
      final f = switch (_filter) {
        _Filter.all => true,
        _Filter.low => s.lowStock,
        _Filter.unplaced => s.rack == null && s.ams == null,
      };
      return match && f;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final list = _visible;
    return RefreshIndicator(
      color: TT.orange,
      onRefresh: _load,
      child: CustomScrollView(physics: const AlwaysScrollableScrollPhysics(), slivers: [
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
            child: Text('Inventaire', style: t.headlineMedium),
          ),
        ),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: TextField(
              onChanged: (v) => setState(() => _q = v),
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.search_rounded),
                hintText: 'Marque, matière, couleur, UID…',
              ),
            ),
          ),
        ),
        SliverToBoxAdapter(
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
            child: Row(children: [
              for (final (f, label) in const [
                (_Filter.all, 'Toutes'),
                (_Filter.low, 'Stock faible'),
                (_Filter.unplaced, 'Non rangées'),
              ])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(label),
                    selected: _filter == f,
                    onSelected: (_) => setState(() => _filter = f),
                    showCheckmark: false,
                    selectedColor: TT.orange.withValues(alpha: .22),
                  ),
                ),
            ]),
          ),
        ),
        if (_error != null)
          SliverFillRemaining(
            hasScrollBody: false,
            child: Center(child: Text(_error!, style: const TextStyle(color: TT.red), textAlign: TextAlign.center)),
          )
        else if (_spools == null)
          const SliverFillRemaining(hasScrollBody: false, child: Center(child: CircularProgressIndicator()))
        else if (list.isEmpty)
          const SliverFillRemaining(
            hasScrollBody: false,
            child: Center(child: Text('Aucune bobine', style: TextStyle(color: TT.textDim))),
          )
        else
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
            sliver: SliverList.separated(
              itemCount: list.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (context, i) => StaggerIn(index: i, child: _SpoolTile(spool: list[i])),
            ),
          ),
      ]),
    );
  }
}

class _SpoolTile extends StatelessWidget {
  const _SpoolTile({required this.spool});
  final Spool spool;

  @override
  Widget build(BuildContext context) {
    final s = spool;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => Navigator.of(context).push(riseRoute(SpoolScreen(uid: s.uid, initial: s, heroSuffix: '-i'))),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(children: [
            SpoolSwatch(colors: s.colors.isEmpty ? [s.color] : s.colors, size: 52, heroTag: 'swatch-${s.uid}-i'),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(s.title, maxLines: 1, overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                const SizedBox(height: 2),
                Text([s.subtitle, s.locationLabel].whereType<String>().where((e) => e.isNotEmpty).join(' · '),
                    maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(color: TT.textDim, fontSize: 12)),
                const SizedBox(height: 10),
                FillBar(ratio: s.fillRatio, low: s.lowStock, height: 6),
              ]),
            ),
            const SizedBox(width: 14),
            Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Text('${s.weight?.round() ?? '—'} g',
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: s.lowStock ? TT.red : Colors.white)),
              if (s.capacity != null)
                Text('/ ${s.capacity!.round()} g', style: const TextStyle(color: TT.textDim, fontSize: 11)),
            ]),
          ]),
        ),
      ),
    );
  }
}

// ── Onglet Réglages ──────────────────────────────────────────────────────────

class SettingsTab extends StatefulWidget {
  const SettingsTab({super.key});
  @override
  State<SettingsTab> createState() => _SettingsTabState();
}

class _SettingsTabState extends State<SettingsTab> {
  String? _status;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _ping();
  }

  Future<void> _ping() async {
    final app = AppState.of(context);
    try {
      final d = await app.api!.device();
      if (mounted) setState(() => _status = 'Connecté en tant que « ${d['device']} »');
    } on ApiException catch (e) {
      if (mounted) setState(() => _status = e.message);
    }
  }

  Future<void> _unpair() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        backgroundColor: TT.surface,
        title: const Text('Désappairer ce téléphone ?'),
        content: const Text('Le jeton est révoqué dans Home Assistant et effacé du téléphone.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Annuler')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: TT.red, minimumSize: const Size(0, 44)),
            onPressed: () => Navigator.pop(c, true),
            child: const Text('Désappairer'),
          ),
        ],
      ),
    );
    if (ok == true && mounted) await AppState.of(context).unpair();
  }

  @override
  Widget build(BuildContext context) {
    final app = AppState.of(context);
    final cfg = app.store.config;
    final t = Theme.of(context).textTheme;
    return ListView(padding: const EdgeInsets.fromLTRB(16, 16, 16, 32), children: [
      Padding(padding: const EdgeInsets.symmetric(horizontal: 4), child: Text('Réglages', style: t.headlineMedium)),
      const SectionLabel('Home Assistant'),
      Card(
        child: Column(children: [
          ListTile(
            leading: const Icon(Icons.home_rounded, color: TT.orange),
            title: Text(cfg?.home ?? '—'),
            subtitle: Text(_status ?? 'Vérification…', style: const TextStyle(color: TT.textDim)),
          ),
          if ((cfg?.localUrl ?? '').isNotEmpty)
            ListTile(
              leading: const Icon(Icons.wifi_rounded),
              title: const Text('Réseau local'),
              subtitle: Text(cfg!.localUrl, style: const TextStyle(color: TT.textDim)),
              trailing: app.api?.activeUrl == cfg.localUrl ? const Pill('Actif', color: TT.green) : null,
            ),
          if ((cfg?.remoteUrl ?? '').isNotEmpty)
            ListTile(
              leading: const Icon(Icons.public_rounded),
              title: const Text('Accès distant'),
              subtitle: Text(cfg!.remoteUrl, style: const TextStyle(color: TT.textDim)),
              trailing: app.api?.activeUrl == cfg.remoteUrl ? const Pill('Actif', color: TT.green) : null,
            ),
        ]),
      ),
      const SectionLabel('Scan'),
      Card(
        child: Column(children: [
          SwitchListTile(
            value: app.store.openInHa,
            onChanged: (v) => setState(() => app.store.openInHa = v),
            title: const Text('Ouvrir la fiche dans Home Assistant'),
            subtitle: const Text('La carte TigerTag affiche la bobine scannée', style: TextStyle(color: TT.textDim)),
          ),
          SwitchListTile(
            value: app.store.haptics,
            onChanged: (v) => setState(() => app.store.haptics = v),
            title: const Text('Retour haptique'),
          ),
          ListTile(
            leading: const Icon(Icons.history_rounded),
            title: const Text('Effacer l\'historique'),
            onTap: () async {
              await app.store.clearHistory();
              if (context.mounted) showSnack(context, 'Historique effacé');
            },
          ),
        ]),
      ),
      const SectionLabel('Sécurité'),
      const Card(
        child: Padding(
          padding: EdgeInsets.all(16),
          child: Text(
            'Ce téléphone utilise un jeton d\'appareil limité à TigerTag (inventaire, scan, poids). '
            'Il est stocké dans le Keystore Android, n\'est jamais envoyé en HTTP hors du réseau local '
            'et peut être révoqué depuis Home Assistant à tout moment.',
            style: TextStyle(color: TT.textDim, height: 1.5),
          ),
        ),
      ),
      const SizedBox(height: 20),
      OutlinedButton.icon(
        style: OutlinedButton.styleFrom(foregroundColor: TT.red, side: BorderSide(color: TT.red.withValues(alpha: .4))),
        onPressed: _unpair,
        icon: const Icon(Icons.link_off_rounded),
        label: const Text('Désappairer ce téléphone'),
      ),
      const SizedBox(height: 12),
      const Center(child: Text('TigerTag NFC 2.0 · non officiel', style: TextStyle(color: TT.textDim, fontSize: 12))),
    ]);
  }
}
