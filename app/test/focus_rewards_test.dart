import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:lifeverse/api.dart';
import 'package:lifeverse/focus/focus_screen.dart';
import 'package:lifeverse/rewards/rewards_screen.dart';

import 'fakes.dart';

Json session({int remainingMs = 0, int minutes = 0, int coins = 0}) => {
  'id': 'f1',
  'pillar': 'career',
  'remainingMs': remainingMs,
  'minutes': minutes,
  'coins': coins,
  'xp': coins * 2,
};
Json focus({Json? active, int today = 0, List<Json> recent = const []}) => {
  'active': active,
  'minutesToday': today,
  'rewardLimitMinutes': 240,
  'recent': recent,
};

void main() {
  testWidgets('starts a session and stops it early', (tester) async {
    var state = focus();
    final server = FakeServer({
      'GET /focus': () => state,
      'POST /focus/sessions': () => state = focus(active: session(remainingMs: 25 * 60000)),
      'POST /focus/sessions/f1/finish': () => state = focus(recent: [session(minutes: 1)]),
    });
    await pumpScreen(tester, FocusScreen(request: server.request));
    await tester.tap(find.text('Wellness'));
    await tester.pump();
    await tester.tap(find.text('Start focus'));
    await tester.pumpAndSettle();
    expect(find.text('25:00'), findsOneWidget);
    expect(server.bodies('POST /focus/sessions').single, {
      'pillar': 'wellness',
      'plannedMinutes': 25,
    });

    await tester.tap(find.text('Stop'));
    await tester.pumpAndSettle();
    expect(find.text('1 minute of focus done.'), findsOneWidget);
  });

  testWidgets('asks the server once when time runs out, then shows the result', (tester) async {
    final answer = Completer<Json>();
    var loads = 0;
    final server = FakeServer({
      'GET /focus': () {
        loads += 1;
        return loads == 1 ? focus(active: session(remainingMs: 1)) : answer.future;
      },
    });
    await pumpScreen(tester, FocusScreen(request: server.request));
    for (var i = 0; i < 6; i += 1) {
      await tester.pump(const Duration(milliseconds: 250));
    }
    expect(loads, 2);

    answer.complete(focus(today: 25, recent: [session(minutes: 25, coins: 5)]));
    await tester.pumpAndSettle();
    expect(find.text('25 minutes of focus done. You earned 5 coins and 10 XP.'), findsOneWidget);
  });

  testWidgets('suggests rest at the daily limit', (tester) async {
    final server = FakeServer({'GET /focus': focus(today: 240)});
    await pumpScreen(tester, FocusScreen(request: server.request));
    expect(find.textContaining('Time to rest'), findsOneWidget);
  });

  testWidgets('shows coins, level and history', (tester) async {
    final server = FakeServer({
      'GET /rewards': {
        'coins': 12,
        'xp': 150,
        'level': 2,
        'levelStartsAt': 100,
        'nextLevelAt': 300,
      },
      'GET /rewards/history': {
        'entries': <Json>[
          {'title': 'Walk', 'coins': -2, 'xp': -10, 'createdAt': '2027-01-04T06:00:00.000Z'},
        ],
        'nextCursor': null,
      },
    });
    await pumpScreen(tester, RewardsScreen(request: server.request));
    expect(find.text('12 coins'), findsOneWidget);
    expect(find.text('150 XP · 150 more to level 3'), findsOneWidget);
    expect(find.text('Walk (changed)'), findsOneWidget);
    expect(find.text('-2 coins\n-10 XP'), findsOneWidget);
  });
}
