import 'package:flutter/material.dart';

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
  const LifeverseApp({super.key, required this.session});

  final Session session;

  @override
  State<LifeverseApp> createState() => _LifeverseAppState();
}

class _LifeverseAppState extends State<LifeverseApp> {
  final _navigator = GlobalKey<NavigatorState>();

  @override
  void initState() {
    super.initState();
    widget.session.addListener(_closePagesWhenSignedOut);
  }

  @override
  void dispose() {
    widget.session.removeListener(_closePagesWhenSignedOut);
    super.dispose();
  }

  void _closePagesWhenSignedOut() {
    if (widget.session.value is SignedOut) {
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
          SignedIn() => HomeShell(session: session),
        },
      ),
    );
  }
}

class HomeShell extends StatefulWidget {
  const HomeShell({super.key, required this.session});

  final Session session;

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _tab = 0;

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
      screen: FocusScreen(request: widget.session.offline.request),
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
