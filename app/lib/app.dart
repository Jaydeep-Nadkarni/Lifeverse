import 'package:flutter/material.dart';

import 'focus/focus_alert.dart';
import 'focus/focus_screen.dart';
import 'habits/habits_screen.dart';
import 'offline/offline_banner.dart';
import 'profile/profile_screen.dart';
import 'rewards/rewards_screen.dart';
import 'session/session.dart';
import 'session/sign_in_screen.dart';
import 'shared/loader.dart';
import 'tasks/tasks_screen.dart';
import 'today/today_screen.dart';

class LifeverseApp extends StatefulWidget {
  const LifeverseApp({super.key, required this.session, this.focusAlert = const FocusAlert()});

  final Session session;
  final FocusAlert focusAlert;

  @override
  State<LifeverseApp> createState() => _LifeverseAppState();
}

class _LifeverseAppState extends State<LifeverseApp> {
  final _navigator = GlobalKey<NavigatorState>();

  @override
  void initState() {
    super.initState();
    widget.session.addListener(_leaveWhenSignedOut);
  }

  @override
  void dispose() {
    widget.session.removeListener(_leaveWhenSignedOut);
    super.dispose();
  }

  void _leaveWhenSignedOut() {
    if (widget.session.value is SignedOut) {
      widget.focusAlert.cancel();
      _navigator.currentState?.popUntil((route) => route.isFirst);
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = widget.session;
    return MaterialApp(
      title: 'LIFEVERSE',
      navigatorKey: _navigator,
      theme: ThemeData(colorSchemeSeed: Colors.teal),
      home: ValueListenableBuilder(
        valueListenable: session,
        builder: (context, state, _) => switch (state) {
          SessionLoading() => const Scaffold(
            body: Center(child: CircularProgressIndicator(semanticsLabel: 'Loading')),
          ),
          SignedOut() => SignInScreen(session: session),
          SessionFailed(:final message) => Scaffold(
            body: LoadFailed(message: message, onRetry: session.restore),
          ),
          SignedIn() => HomeShell(session: session, focusAlert: widget.focusAlert),
        },
      ),
    );
  }
}

class HomeShell extends StatefulWidget {
  const HomeShell({super.key, required this.session, required this.focusAlert});

  final Session session;
  final FocusAlert focusAlert;

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  static const _focusTab = 1;
  int _tab = 0;
  late final AppLifecycleListener _lifecycle;

  // Only the open tab exists, so opening a tab always shows current data.
  late final _tabs = [
    (
      name: 'Today',
      icon: Icons.today,
      screen: TodayScreen(request: widget.session.offline.request),
    ),
    (
      name: 'Focus',
      icon: Icons.timer,
      screen: FocusScreen(request: widget.session.offline.request, alert: widget.focusAlert),
    ),
    (
      name: 'Habits',
      icon: Icons.repeat,
      screen: HabitsScreen(request: widget.session.offline.request),
    ),
    (
      name: 'Tasks',
      icon: Icons.checklist,
      screen: TasksScreen(request: widget.session.offline.request),
    ),
    (
      name: 'Rewards',
      icon: Icons.paid,
      screen: RewardsScreen(request: widget.session.offline.request),
    ),
  ];

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: _showResultAfterAlert);
    _showResultAfterAlert();
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  Future<void> _showResultAfterAlert() async {
    if (await widget.focusAlert.wasOpened() && mounted) setState(() => _tab = _focusTab);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_tabs[_tab].name),
        actions: [
          IconButton(
            tooltip: 'Profile',
            icon: const Icon(Icons.account_circle),
            onPressed: () => Navigator.of(
              context,
            ).push(MaterialPageRoute<void>(builder: (_) => ProfileScreen(session: widget.session))),
          ),
        ],
      ),
      body: Column(
        children: [
          OfflineBanner(sync: widget.session.offline),
          Expanded(child: _tabs[_tab].screen),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (index) => setState(() => _tab = index),
        destinations: [
          for (final tab in _tabs) NavigationDestination(icon: Icon(tab.icon), label: tab.name),
        ],
      ),
    );
  }
}
