import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lifeverse/api.dart';
import 'package:lifeverse/today/today_screen.dart';

import 'fakes.dart';

const none = {'scheduled': 0, 'completed': 0, 'partial': 0, 'skipped': 0, 'notRecorded': 0};

Json day({String date = '2027-01-04', String? status, List<Json> due = const []}) => {
  'localDate': date,
  'today': '2027-01-04',
  'pillars': [
    {
      'pillar': 'health',
      'summary': {...none, 'scheduled': 1},
      'habits': [
        {
          'id': 'h1',
          'title': 'Walk',
          'target': {'value': 30, 'unit': 'minutes'},
          'record': status == null ? null : {'status': status},
        },
      ],
    },
    for (final pillar in ['wealth', 'career', 'wellness'])
      {'pillar': pillar, 'summary': none, 'habits': <Object>[]},
  ],
  'tasks': {'due': due, 'overdue': <Object>[], 'completed': 0},
};

Set<String> selected(WidgetTester tester) =>
    tester.widget<SegmentedButton<String>>(find.byType(SegmentedButton<String>)).selected;

void main() {
  const record = '/habits/h1/records/2027-01-04';

  testWidgets('records a habit, then clears it when tapped again', (tester) async {
    String? status;
    final server = FakeServer({
      'GET /dashboard': () => day(status: status),
      'PUT $record': () => status = 'completed',
      'DELETE $record': () => status = null,
    });
    await pumpScreen(tester, TodayScreen(request: server.request));
    expect(find.text('Wellness'), findsOneWidget);
    expect(selected(tester), isEmpty);

    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    expect(selected(tester), {'completed'});
    expect(server.bodies('PUT $record'), [
      {'status': 'completed'},
    ]);

    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    expect(selected(tester), isEmpty);
  });

  testWidgets('does not show a choice as saved when saving fails', (tester) async {
    final server = FakeServer({'GET /dashboard': day(), 'PUT $record': unreachable});
    await pumpScreen(tester, TodayScreen(request: server.request));
    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    expect(find.text('Cannot reach LIFEVERSE.'), findsOneWidget);
    expect(selected(tester), isEmpty);
  });

  testWidgets('goes to earlier days but never past today', (tester) async {
    final server = FakeServer({
      'GET /dashboard': day(),
      'GET /dashboard?date=2027-01-03': day(date: '2027-01-03'),
    });
    await pumpScreen(tester, TodayScreen(request: server.request));
    IconButton next() => tester.widget(
      find.ancestor(of: find.byTooltip('Next day'), matching: find.byType(IconButton)),
    );
    expect(next().onPressed, isNull);

    await tester.tap(find.byTooltip('Previous day'));
    await tester.pumpAndSettle();
    expect(find.text('Sunday, January 3, 2027'), findsOneWidget);
    expect(next().onPressed, isNotNull);

    await tester.tap(find.text('Back to today'));
    await tester.pumpAndSettle();
    expect(find.text('Monday, January 4, 2027'), findsOneWidget);
  });

  testWidgets('completes a due task', (tester) async {
    var due = <Json>[
      {'id': 't1', 'title': 'Pay rent', 'dueDate': '2027-01-04'},
    ];
    final server = FakeServer({
      'GET /dashboard': () => day(due: due),
      'PATCH /tasks/t1': () => due = [],
    });
    await pumpScreen(tester, TodayScreen(request: server.request));
    await tester.scrollUntilVisible(find.text('Pay rent'), 200);
    await tester.tap(find.text('Pay rent'));
    await tester.pumpAndSettle();
    expect(find.text('Pay rent'), findsNothing);
  });

  testWidgets('offers a retry when loading fails, and refreshes on return', (tester) async {
    var online = false;
    final server = FakeServer({'GET /dashboard': () => online ? day() : unreachable()});
    await pumpScreen(tester, TodayScreen(request: server.request));
    expect(find.text('Cannot reach LIFEVERSE.'), findsOneWidget);

    online = true;
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Walk'), findsOneWidget);

    // Coming back to the app without a connection keeps what was shown.
    online = false;
    for (final state in [AppLifecycleState.inactive, AppLifecycleState.resumed]) {
      tester.binding.handleAppLifecycleStateChanged(state);
    }
    await tester.pumpAndSettle();
    expect(server.calls, hasLength(3));
    expect(find.textContaining('Walk'), findsOneWidget);
  });
}
