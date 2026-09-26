import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Palette TigerTag : orange de marque + vert d'état, sur fond encre profond.
class TT {
  static const orange = Color(0xFFFF7A1A);
  static const green = Color(0xFF22B38A);
  static const red = Color(0xFFF0564F);
  static const amber = Color(0xFFF5B83D);
  static const ink = Color(0xFF0A0E13);
  static const surface = Color(0xFF121821);
  static const surfaceHigh = Color(0xFF1A2230);
  static const line = Color(0x1FFFFFFF);
  static const textDim = Color(0xFF93A0B2);

  static const easeOut = Cubic(0.16, 1, 0.3, 1);
  static const dFast = Duration(milliseconds: 180);
  static const dMed = Duration(milliseconds: 320);
  static const dSlow = Duration(milliseconds: 520);
}

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(
    seedColor: TT.orange,
    brightness: Brightness.dark,
    surface: TT.surface,
  ).copyWith(primary: TT.orange, secondary: TT.green, error: TT.red, surface: TT.surface);

  final base = ThemeData(useMaterial3: true, colorScheme: scheme, brightness: Brightness.dark);
  return base.copyWith(
    scaffoldBackgroundColor: TT.ink,
    splashFactory: InkSparkle.splashFactory,
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      systemOverlayStyle: SystemUiOverlayStyle.light,
      titleTextStyle: TextStyle(fontSize: 20, fontWeight: FontWeight.w700, letterSpacing: -.2, color: Colors.white),
    ),
    textTheme: base.textTheme.apply(bodyColor: Colors.white, displayColor: Colors.white).copyWith(
          headlineMedium: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800, letterSpacing: -.6),
          titleLarge: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700, letterSpacing: -.3),
          bodyMedium: const TextStyle(fontSize: 14, height: 1.45),
          labelSmall: const TextStyle(fontSize: 11, letterSpacing: .8, fontWeight: FontWeight.w600, color: TT.textDim),
        ),
    cardTheme: CardThemeData(
      color: TT.surface,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22), side: const BorderSide(color: TT.line)),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size.fromHeight(54),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size.fromHeight(50),
        side: const BorderSide(color: TT.line),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: TT.surfaceHigh,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
      focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: TT.orange, width: 1.5)),
    ),
    sliderTheme: const SliderThemeData(trackHeight: 6, overlayShape: RoundSliderOverlayShape(overlayRadius: 22)),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: TT.surfaceHigh,
      contentTextStyle: const TextStyle(color: Colors.white),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
    pageTransitionsTheme: const PageTransitionsTheme(builders: {
      TargetPlatform.android: FadeForwardsPageTransitionsBuilder(),
    }),
  );
}

/// Transition « shared axis » verticale : fondu + légère montée.
Route<T> riseRoute<T>(Widget page) => PageRouteBuilder<T>(
      transitionDuration: TT.dSlow,
      reverseTransitionDuration: TT.dMed,
      pageBuilder: (_, _, _) => page,
      transitionsBuilder: (_, anim, secondary, child) {
        final curved = CurvedAnimation(parent: anim, curve: TT.easeOut, reverseCurve: Curves.easeIn);
        return FadeTransition(
          opacity: curved,
          child: SlideTransition(
            position: Tween(begin: const Offset(0, .06), end: Offset.zero).animate(curved),
            child: child,
          ),
        );
      },
    );
