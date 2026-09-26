import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'theme.dart';

/// Pastille couleur d'une bobine : mono, ou secteurs coniques (bi/tri-couleur),
/// comme la convention « material swatch » TigerTag.
class SpoolSwatch extends StatelessWidget {
  const SpoolSwatch({super.key, required this.colors, this.size = 48, this.heroTag, this.ring = true});

  final List<Color> colors;
  final double size;
  final Object? heroTag;
  final bool ring;

  @override
  Widget build(BuildContext context) {
    final cs = colors.isEmpty ? const [Color(0xFF888888)] : colors;
    final Decoration deco = cs.length == 1
        ? BoxDecoration(shape: BoxShape.circle, color: cs.first)
        : BoxDecoration(
            shape: BoxShape.circle,
            gradient: SweepGradient(
              transform: const GradientRotation(-math.pi / 2),
              colors: [for (final c in cs) ...[c, c]],
              stops: [
                for (var i = 0; i < cs.length; i++) ...[i / cs.length, (i + 1) / cs.length]
              ],
            ),
          );
    Widget swatch = Container(
      width: size,
      height: size,
      decoration: deco,
      foregroundDecoration: ring
          ? BoxDecoration(shape: BoxShape.circle, border: Border.all(color: Colors.white.withValues(alpha: .14), width: 1.5))
          : null,
      child: Center(
        child: Container(
          width: size * .28,
          height: size * .28,
          decoration: const BoxDecoration(shape: BoxShape.circle, color: TT.ink),
        ),
      ),
    );
    if (heroTag != null) swatch = Hero(tag: heroTag!, child: swatch);
    return swatch;
  }
}

/// Anneaux concentriques qui « respirent » autour de l'icône NFC.
class NfcPulse extends StatefulWidget {
  const NfcPulse({super.key, required this.active, this.color = TT.orange, this.size = 220, this.child});
  final bool active;
  final Color color;
  final double size;
  final Widget? child;

  @override
  State<NfcPulse> createState() => _NfcPulseState();
}

class _NfcPulseState extends State<NfcPulse> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 2400));

  @override
  void initState() {
    super.initState();
    if (widget.active) _c.repeat();
  }

  @override
  void didUpdateWidget(NfcPulse old) {
    super.didUpdateWidget(old);
    if (widget.active && !_c.isAnimating) _c.repeat();
    if (!widget.active && _c.isAnimating) _c.stop();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduce = MediaQuery.of(context).disableAnimations;
    return SizedBox.square(
      dimension: widget.size,
      child: CustomPaint(
        painter: reduce ? null : _RingsPainter(_c, widget.color, widget.active),
        child: Center(child: widget.child),
      ),
    );
  }
}

class _RingsPainter extends CustomPainter {
  _RingsPainter(this.anim, this.color, this.active) : super(repaint: anim);
  final Animation<double> anim;
  final Color color;
  final bool active;

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    final maxR = size.shortestSide / 2;
    for (var i = 0; i < 3; i++) {
      final t = (anim.value + i / 3) % 1.0;
      final r = maxR * (.38 + .62 * Curves.easeOut.transform(t));
      final a = active ? (1 - t) * .45 : .12;
      canvas.drawCircle(
        center,
        r,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..color = color.withValues(alpha: a),
      );
    }
    canvas.drawCircle(
      center,
      maxR * .36,
      Paint()
        ..shader = RadialGradient(colors: [color.withValues(alpha: .35), color.withValues(alpha: .05)])
            .createShader(Rect.fromCircle(center: center, radius: maxR * .36)),
    );
  }

  @override
  bool shouldRepaint(_RingsPainter old) => old.active != active || old.color != color;
}

/// Barre de remplissage animée (vert → ambre → rouge selon le stock).
class FillBar extends StatelessWidget {
  const FillBar({super.key, required this.ratio, this.height = 8, this.low = false});
  final double ratio;
  final double height;
  final bool low;

  @override
  Widget build(BuildContext context) {
    final color = low ? TT.red : (ratio < .35 ? TT.amber : TT.green);
    return ClipRRect(
      borderRadius: BorderRadius.circular(height),
      child: Container(
        height: height,
        color: Colors.white.withValues(alpha: .07),
        alignment: Alignment.centerLeft,
        child: TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: ratio.clamp(0, 1)),
          duration: const Duration(milliseconds: 900),
          curve: TT.easeOut,
          builder: (_, v, _) => FractionallySizedBox(
            widthFactor: v,
            child: DecoratedBox(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(height),
                gradient: LinearGradient(colors: [color.withValues(alpha: .75), color]),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Apparition en cascade (fondu + montée) d'un élément de liste.
class StaggerIn extends StatelessWidget {
  const StaggerIn({super.key, required this.index, required this.child});
  final int index;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.of(context).disableAnimations) return child;
    final delay = math.min(index, 12) * 45;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: Duration(milliseconds: 420 + delay),
      curve: Interval(delay / (420 + delay), 1, curve: TT.easeOut),
      builder: (_, t, c) => Opacity(opacity: t, child: Transform.translate(offset: Offset(0, 16 * (1 - t)), child: c)),
      child: child,
    );
  }
}

class Pill extends StatelessWidget {
  const Pill(this.label, {super.key, this.color = TT.textDim, this.icon});
  final String label;
  final Color color;
  final IconData? icon;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: color.withValues(alpha: .14),
          borderRadius: BorderRadius.circular(99),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[Icon(icon, size: 13, color: color), const SizedBox(width: 5)],
          Text(label, style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w600)),
        ]),
      );
}

class SectionLabel extends StatelessWidget {
  const SectionLabel(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 22, 4, 10),
        child: Text(text.toUpperCase(), style: Theme.of(context).textTheme.labelSmall),
      );
}

void showSnack(BuildContext context, String message, {bool error = false}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      content: Row(children: [
        Icon(error ? Icons.error_outline_rounded : Icons.check_circle_rounded,
            color: error ? TT.red : TT.green, size: 20),
        const SizedBox(width: 10),
        Expanded(child: Text(message)),
      ]),
    ));
}
