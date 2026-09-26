import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../chip.dart';
import '../main.dart';
import '../models.dart';
import '../theme.dart';
import '../widgets.dart';

class SpoolScreen extends StatefulWidget {
  const SpoolScreen({
    super.key,
    required this.uid,
    this.initial,
    this.chip,
    this.chipLabels = const {},
    this.offlineReason,
    this.heroSuffix = '',
  });

  final String uid;
  final Spool? initial;
  final TigerChip? chip;
  final Map<String, String?> chipLabels;
  final String? offlineReason;
  final String heroSuffix;

  @override
  State<SpoolScreen> createState() => _SpoolScreenState();
}

class _SpoolScreenState extends State<SpoolScreen> {
  Spool? _spool;
  bool _loading = false;
  bool _notFound = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _spool = widget.initial;
    _notFound = widget.initial == null && widget.chip != null && widget.offlineReason == null;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_spool == null && !_notFound && widget.offlineReason == null && !_loading) _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final s = await AppState.of(context).api!.spool(widget.uid);
      if (mounted) setState(() => _spool = s);
    } on ApiException catch (e) {
      if (mounted) setState(() => e.status == 404 ? _notFound = true : _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = _spool;
    final chip = widget.chip;
    final colors = s != null
        ? (s.colors.isEmpty ? [s.color] : s.colors)
        : [
            if (chip != null) Color(chip.colorArgb1 | 0xFF000000),
            if (chip?.colorArgb2 != null) Color(chip!.colorArgb2!),
            if (chip?.colorArgb3 != null) Color(chip!.colorArgb3!),
          ];
    final title = s?.title ??
        [widget.chipLabels['brand'], widget.chipLabels['material']].whereType<String>().join(' ').ifBlank(chip?.kindLabel ?? 'Bobine');
    final accent = colors.isEmpty ? TT.orange : colors.first;

    return Scaffold(
      body: CustomScrollView(slivers: [
        SliverAppBar(
          pinned: true,
          expandedHeight: 250,
          backgroundColor: TT.ink,
          flexibleSpace: FlexibleSpaceBar(
            background: Stack(fit: StackFit.expand, children: [
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: RadialGradient(
                    center: const Alignment(0, -.2),
                    radius: .9,
                    colors: [accent.withValues(alpha: .38), TT.ink],
                  ),
                ),
              ),
              Center(
                child: Padding(
                  padding: const EdgeInsets.only(top: 40),
                  child: SpoolSwatch(colors: colors, size: 132, heroTag: 'swatch-${widget.uid}${widget.heroSuffix}'),
                ),
              ),
            ]),
          ),
        ),
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 32),
          sliver: SliverList.list(children: [
            StaggerIn(index: 0, child: Text(title, style: Theme.of(context).textTheme.headlineMedium)),
            if (s?.subtitle.isNotEmpty ?? false)
              StaggerIn(
                index: 1,
                child: Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(s!.subtitle, style: const TextStyle(color: TT.textDim, fontSize: 15)),
                ),
              ),
            const SizedBox(height: 14),
            StaggerIn(
              index: 2,
              child: Wrap(spacing: 8, runSpacing: 8, children: [
                Pill(s?.tier ?? chip?.kindLabel ?? 'TigerTag', color: TT.orange),
                if (s?.locationLabel != null) Pill(s!.locationLabel!, icon: Icons.place_rounded, color: TT.green),
                if (s?.lowStock ?? false) const Pill('Stock faible', icon: Icons.warning_amber_rounded, color: TT.red),
                if (s?.twinUid != null) const Pill('Twin tag', icon: Icons.link_rounded),
                if (chip?.isSigned ?? false) const Pill('Signée', icon: Icons.verified_rounded, color: TT.green),
              ]),
            ),
            if (widget.offlineReason != null) _Banner('Home Assistant injoignable — données lues sur la puce.\n${widget.offlineReason}'),
            if (_notFound) const _Banner('Cette bobine n\'est pas dans ton inventaire TigerTag. Ajoute-la avec l\'app officielle pour suivre son poids.'),
            if (_error != null) _Banner(_error!),
            if (_loading) const Padding(padding: EdgeInsets.all(40), child: Center(child: CircularProgressIndicator())),
            if (s != null) ...[
              const SectionLabel('Poids'),
              StaggerIn(index: 3, child: _WeightCard(spool: s, onSaved: (n) => setState(() => _spool = n))),
              const SectionLabel('Impression'),
              StaggerIn(index: 4, child: _PrintGrid(spool: s)),
            ],
            if (chip != null) ...[
              const SectionLabel('Puce NFC'),
              StaggerIn(index: 5, child: _ChipCard(chip: chip, labels: widget.chipLabels)),
            ],
          ]),
        ),
      ]),
    );
  }
}

class _Banner extends StatelessWidget {
  const _Banner(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(top: 18),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(color: TT.amber.withValues(alpha: .12), borderRadius: BorderRadius.circular(14)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Icon(Icons.info_outline_rounded, color: TT.amber, size: 20),
          const SizedBox(width: 10),
          Expanded(child: Text(text, style: const TextStyle(color: TT.amber, height: 1.45))),
        ]),
      );
}

class _WeightCard extends StatefulWidget {
  const _WeightCard({required this.spool, required this.onSaved});
  final Spool spool;
  final ValueChanged<Spool> onSaved;
  @override
  State<_WeightCard> createState() => _WeightCardState();
}

class _WeightCardState extends State<_WeightCard> {
  late double _net = widget.spool.weight ?? 0;
  bool _gross = false; // mode balance : saisie du poids brut (bobine + support)
  bool _saving = false;

  double get _tare => widget.spool.containerWeight ?? 0;
  double get _max => ((widget.spool.capacity ?? 1000) * 1.25).clamp(100, 99999).toDouble();
  bool get _dirty => _net.round() != (widget.spool.weight ?? 0).round();

  void _nudge(int delta) {
    HapticFeedback.selectionClick();
    setState(() => _net = (_net + delta).clamp(0, _max).toDouble());
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    final app = AppState.of(context);
    try {
      final updated = await app.api!.setWeight(widget.spool.uid, _net.round());
      HapticFeedback.mediumImpact();
      widget.onSaved(updated ?? widget.spool.copyWith(weight: _net.roundToDouble()));
      if (mounted) showSnack(context, 'Poids enregistré (${_net.round()} g)');
    } on ApiException catch (e) {
      if (mounted) showSnack(context, e.message, error: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.spool;
    final shown = _gross ? _net + _tare : _net;
    final ratio = (s.capacity ?? 0) > 0 ? (_net / s.capacity!).clamp(0.0, 1.0) : 0.0;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
            TweenAnimationBuilder<double>(
              tween: Tween(end: shown),
              duration: TT.dMed,
              curve: TT.easeOut,
              builder: (_, v, _) => Text('${v.round()}',
                  style: const TextStyle(fontSize: 44, fontWeight: FontWeight.w800, letterSpacing: -1.5, height: 1)),
            ),
            const Padding(padding: EdgeInsets.only(left: 6, bottom: 6), child: Text('g', style: TextStyle(fontSize: 18, color: TT.textDim))),
            const Spacer(),
            if (s.capacity != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Text(_gross ? 'brut · tare ${_tare.round()} g' : '/ ${s.capacity!.round()} g net',
                    style: const TextStyle(color: TT.textDim)),
              ),
          ]),
          const SizedBox(height: 14),
          FillBar(ratio: ratio, low: s.lowStock && !_dirty),
          const SizedBox(height: 10),
          Slider(
            value: _net.clamp(0, _max),
            max: _max,
            divisions: _max.round(),
            label: '${shown.round()} g',
            onChanged: (v) => setState(() => _net = v.roundToDouble()),
          ),
          Row(children: [
            for (final d in const [-10, -1, 1, 10])
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 3),
                  child: OutlinedButton(
                    style: OutlinedButton.styleFrom(minimumSize: const Size(0, 44)),
                    onPressed: () => _nudge(d),
                    child: Text(d > 0 ? '+$d' : '$d'),
                  ),
                ),
              ),
          ]),
          const SizedBox(height: 6),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            value: _gross,
            onChanged: _tare > 0 ? (v) => setState(() => _gross = v) : null,
            title: const Text('Mode balance (poids brut)'),
            subtitle: Text(_tare > 0 ? 'La tare du support (${_tare.round()} g) est déduite' : 'Tare inconnue pour cette bobine',
                style: const TextStyle(color: TT.textDim)),
          ),
          const SizedBox(height: 6),
          AnimatedOpacity(
            duration: TT.dFast,
            opacity: _dirty ? 1 : .45,
            child: FilledButton(
              onPressed: _dirty && !_saving ? _save : null,
              child: AnimatedSwitcher(
                duration: TT.dFast,
                child: _saving
                    ? const SizedBox(key: ValueKey('s'), width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5))
                    : Text(key: const ValueKey('t'), s.twinUid != null ? 'Enregistrer (2 puces)' : 'Enregistrer'),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}

class _PrintGrid extends StatelessWidget {
  const _PrintGrid({required this.spool});
  final Spool spool;

  String? _range(List<int?>? r, String unit) {
    if (r == null || r.whereType<int>().isEmpty) return null;
    final a = r.isNotEmpty ? r[0] : null, b = r.length > 1 ? r[1] : null;
    if (a != null && b != null && a != b) return '$a–$b $unit';
    return '${a ?? b} $unit';
  }

  @override
  Widget build(BuildContext context) {
    final s = spool;
    final items = <(IconData, String, String?)>[
      (Icons.local_fire_department_rounded, 'Buse', _range(s.nozzle, '°C')),
      (Icons.grid_on_rounded, 'Plateau', _range(s.bed, '°C')),
      (Icons.dry_rounded, 'Séchage',
          s.dry != null && s.dry!.isNotEmpty && s.dry![0] != null ? '${s.dry![0]} °C · ${s.dry!.length > 1 ? s.dry![1] ?? '?' : '?'} h' : null),
      (Icons.straighten_rounded, 'Diamètre', s.diameter),
      (Icons.gradient_rounded, 'TD HueForge', s.td?.toStringAsFixed(1)),
      (Icons.texture_rounded, 'Aspect', s.aspects.isEmpty ? null : s.aspects.join(' · ')),
    ].where((e) => e.$3 != null).toList();
    if (items.isEmpty) {
      return const Text('Aucun paramètre renseigné', style: TextStyle(color: TT.textDim));
    }
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 10,
      crossAxisSpacing: 10,
      childAspectRatio: 2.3,
      children: [
        for (final (icon, label, value) in items)
          Card(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: Row(children: [
                Icon(icon, size: 20, color: TT.orange),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(label, style: const TextStyle(color: TT.textDim, fontSize: 11)),
                    Text(value!, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
                  ]),
                ),
              ]),
            ),
          ),
      ],
    );
  }
}

class _ChipCard extends StatelessWidget {
  const _ChipCard({required this.chip, required this.labels});
  final TigerChip chip;
  final Map<String, String?> labels;

  @override
  Widget build(BuildContext context) {
    final date = chip.manufacturedAt;
    final rows = <(String, String)>[
      ('UID', chip.uidHex),
      ('Type', chip.kindLabel),
      if (labels['brand'] != null) ('Marque', labels['brand']!),
      if (labels['material'] != null) ('Matière', labels['material']!),
      if (chip.typeLabel != null) ('Produit', chip.typeLabel!),
      if (chip.diameterLabel != null) ('Diamètre', chip.diameterLabel!),
      ('Quantité', chip.measureLabel),
      if (chip.nozzleMin > 0) ('Buse', '${chip.nozzleMin}–${chip.nozzleMax} °C'),
      if (chip.bedMax > 0) ('Plateau', '${chip.bedMin}–${chip.bedMax} °C'),
      if (chip.dryTemp > 0) ('Séchage', '${chip.dryTemp} °C · ${chip.dryTimeHours} h'),
      if (chip.td != null) ('TD HueForge', chip.td!.toStringAsFixed(1)),
      if (date != null) ('Fabrication', '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}'),
      if (chip.message.isNotEmpty) ('Message', chip.message),
    ];
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        child: Column(children: [
          for (final (k, v) in rows)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                SizedBox(width: 110, child: Text(k, style: const TextStyle(color: TT.textDim))),
                Expanded(child: SelectableText(v, style: const TextStyle(fontWeight: FontWeight.w600))),
              ]),
            ),
        ]),
      ),
    );
  }
}

extension on String {
  String ifBlank(String fallback) => trim().isEmpty ? fallback : this;
}
