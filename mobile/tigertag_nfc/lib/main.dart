import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'api.dart';
import 'models.dart';
import 'screens/home_screen.dart';
import 'screens/pair_screen.dart';
import 'store.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  final store = await AppStore.open();
  runApp(TigerTagApp(store: store));
}

/// État partagé : stockage + client API (recréé à chaque appairage).
class AppState extends ChangeNotifier {
  AppState(this.store) {
    final c = store.config;
    if (c != null) api = TigerTagApi(c);
  }

  final AppStore store;
  TigerTagApi? api;

  bool get paired => api != null;

  Future<void> onPaired(HomeConfig config) async {
    await store.saveConfig(config);
    api?.close();
    api = TigerTagApi(config);
    notifyListeners();
  }

  /// Désappairage : révoque côté HA si possible, puis efface le Keystore.
  Future<void> unpair({bool remote = true}) async {
    if (remote) {
      try {
        await api?.unpair();
      } catch (_) {}
    }
    api?.close();
    api = null;
    await store.clearConfig();
    notifyListeners();
  }

  static AppState of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_AppScope>()!.notifier!;
}

class _AppScope extends InheritedNotifier<AppState> {
  const _AppScope({required AppState state, required super.child}) : super(notifier: state);
}

class TigerTagApp extends StatefulWidget {
  const TigerTagApp({super.key, required this.store});
  final AppStore store;

  @override
  State<TigerTagApp> createState() => _TigerTagAppState();
}

class _TigerTagAppState extends State<TigerTagApp> {
  late final AppState _state = AppState(widget.store);

  @override
  Widget build(BuildContext context) {
    return _AppScope(
      state: _state,
      child: MaterialApp(
        title: 'TigerTag NFC',
        debugShowCheckedModeBanner: false,
        theme: buildTheme(),
        home: ListenableBuilder(
          listenable: _state,
          builder: (context, _) => AnimatedSwitcher(
            duration: TT.dSlow,
            switchInCurve: TT.easeOut,
            switchOutCurve: Curves.easeIn,
            transitionBuilder: (child, anim) => FadeTransition(
              opacity: anim,
              child: ScaleTransition(scale: Tween(begin: .97, end: 1.0).animate(anim), child: child),
            ),
            child: _state.paired
                ? const HomeScreen(key: ValueKey('home'))
                : const PairScreen(key: ValueKey('pair')),
          ),
        ),
      ),
    );
  }
}
