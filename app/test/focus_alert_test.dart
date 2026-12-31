import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lifeverse/api.dart';
import 'package:lifeverse/app.dart';
import 'package:lifeverse/focus/focus_alert.dart';
import 'package:lifeverse/focus/focus_screen.dart';

import 'fakes.dart';

Json focus({int? remainingMs}) => {
  'active': remainingMs == null
      ? null
      : {
          'id': 'f1',
          'pillar': 'career',
          'remainingMs': remainingMs,
          'minutes': 0,
          'coins': 0,
          'xp': 0,
        },
  'minutesToday': 0,
  'rewardLimitMinutes': 240,
  'recent': <Json>[],
};

void resume(WidgetTester tester) {
  for (final state in [
    AppLifecycleState.inactive,
    AppLifecycleState.hidden,
    AppLifecycleState.inactive,
    AppLifecycleState.resumed,
  ]) {
    tester.binding.handleAppLifecycleStateChanged(state);
  }
}

void main() {
  const channel = MethodChannel('lifeverse/focus_alert');
  Finder alertSwitch() => find.byType(Switch);
  bool isOn(WidgetTester tester) => tester.widget<Switch>(alertSwitch()).value;

  testWidgets('follows the session the server reports, and stops with it', (tester) async {
    var state = focus();
    final alert = FakeAlert();
    final server = FakeServer({
      'GET /focus': () => state,
      'POST /focus/sessions': () => state = focus(remainingMs: 25 * 60000),
      'POST /focus/sessions/f1/finish': () => state = focus(),
    });
    await pumpScreen(tester, FocusScreen(request: server.request, alert: alert));
    await tester.tap(find.text('Start focus'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Stop'));
    await tester.pumpAndSettle();
    expect(alert.calls, ['settle', 'follow 25', 'cancel', 'settle']);
  });

  testWidgets('a session that could not be stopped keeps its alert', (tester) async {
    final alert = FakeAlert();
    final server = FakeServer({
      'GET /focus': focus(remainingMs: 25 * 60000),
      'POST /focus/sessions/f1/finish': unreachable,
    });
    await pumpScreen(tester, FocusScreen(request: server.request, alert: alert));
    await tester.tap(find.text('Stop'));
    await tester.pumpAndSettle();
    expect(alert.calls, ['follow 25']);
  });

  testWidgets('alerts at once when time runs out without a connection', (tester) async {
    final alert = FakeAlert();
    var loads = 0;
    final server = FakeServer({
      'GET /focus': () => ++loads == 1 ? focus(remainingMs: 1) : unreachable(),
    });
    await pumpScreen(tester, FocusScreen(request: server.request, alert: alert));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pump(const Duration(milliseconds: 300));
    expect(loads, 2);
    expect(alert.calls, ['follow 0', 'settle']);
  });

  testWidgets('says when the alert may be late, and notices the change', (tester) async {
    final alert = FakeAlert(exact: false);
    final server = FakeServer({'GET /focus': focus()});
    await pumpScreen(tester, FocusScreen(request: server.request, alert: alert));
    expect(isOn(tester), isFalse);
    expect(find.textContaining('may come late'), findsNothing);

    await tester.tap(alertSwitch());
    await tester.pumpAndSettle();
    expect(isOn(tester), isTrue);
    expect(find.textContaining('may come late'), findsOneWidget);
    await tester.tap(find.text('Allow alarms and reminders'));
    expect(alert.calls.last, 'alarm settings');

    alert.exact = true;
    resume(tester);
    await tester.pumpAndSettle();
    expect(find.textContaining('may come late'), findsNothing);

    await tester.tap(alertSwitch());
    await tester.pumpAndSettle();
    expect((isOn(tester), alert.enabled), (false, false));
  });

  testWidgets('never looks on when notifications are not allowed', (tester) async {
    final alert = FakeAlert(allows: false);
    final server = FakeServer({'GET /focus': focus()});
    await pumpScreen(tester, FocusScreen(request: server.request, alert: alert));
    await tester.tap(alertSwitch());
    await tester.pumpAndSettle();
    expect(isOn(tester), isFalse);
    await tester.tap(find.text('Open notification settings'));
    expect(alert.calls.last, 'notification settings');
  });

  testWidgets('a phone without the alert can still focus', (tester) async {
    final server = FakeServer({'GET /focus': focus()});
    await pumpScreen(tester, FocusScreen(request: server.request));
    expect(alertSwitch(), findsNothing);
    expect(find.text('Start focus'), findsOneWidget);
  });

  testWidgets('sends Kotlin what it expects', (tester) async {
    final calls = <MethodCall>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, (call) async {
      calls.add(call);
      return call.method == 'status' ? {'enabled': true, 'allowed': true, 'exact': false} : null;
    });
    addTearDown(
      () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, null),
    );
    final server = FakeServer({'GET /focus': focus(remainingMs: 60000)});
    await pumpScreen(tester, FocusScreen(request: server.request));
    final follow = calls.singleWhere((call) => call.method == 'follow');
    expect(follow.arguments, {'session': 'f1', 'remainingMs': 60000});
    expect(isOn(tester), isTrue);
    expect(await const FocusAlert().wasOpened(), isFalse);
  });

  testWidgets('tapping the alert opens Focus, and signing out cancels it', (tester) async {
    final alert = FakeAlert();
    final session = sessionWith(
      (request) async => reply(200, {
        'data': switch (request.url.path) {
          '/api/v1/me' => {'id': 'u1', 'displayName': 'Asha', 'timezone': 'Asia/Kolkata'},
          '/api/v1/focus' => focus(),
          _ => null,
        },
      }),
      FakeStore('abc'),
    );
    alert.opened = true;
    await session.restore();
    await tester.pumpWidget(LifeverseApp(session: session, focusAlert: alert));
    await tester.pumpAndSettle();
    expect(find.text('Start focus'), findsOneWidget);

    await session.signOut();
    await tester.pumpAndSettle();
    expect(alert.calls.last, 'cancel');
  });
}
