import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lifeverse/api.dart';
import 'package:lifeverse/habits/habits_screen.dart';
import 'package:lifeverse/tasks/task.dart';
import 'package:lifeverse/tasks/tasks_screen.dart';

import 'fakes.dart';

const walk = {
  'id': 'h1',
  'title': 'Walk',
  'pillar': 'health',
  'schedule': {
    'daysOfWeek': [1, 3],
  },
  'target': {'value': 30, 'unit': 'minutes'},
  'archived': false,
};
const rent = {
  'id': 't1',
  'title': 'Pay rent',
  'notes': '',
  'pillar': 'wealth',
  'dueDate': null,
  'status': 'open',
};
Json page(List<Json> tasks, [String? cursor]) => {'tasks': tasks, 'nextCursor': cursor};

void main() {
  const listHabits = 'GET /habits?includeArchived=true';
  const listTasks = 'GET /tasks?status=open';

  testWidgets('adds a habit', (tester) async {
    final habits = <Json>[];
    final server = FakeServer({
      listHabits: () => [...habits],
      'POST /habits': () => habits.add(walk),
    });
    await pumpScreen(tester, HabitsScreen(request: server.request));
    await tester.tap(find.text('Add habit'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(find.text('Fill this in.'), findsOneWidget);

    await tester.enterText(find.widgetWithText(TextFormField, 'Habit'), ' Walk ');
    await tester.enterText(find.widgetWithText(TextFormField, 'Daily target'), '30');
    await tester.enterText(find.widgetWithText(TextFormField, 'Unit'), 'minutes');
    await tester.tap(find.text('Sun'));
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(server.bodies('POST /habits').single, {
      'title': 'Walk',
      'pillar': 'health',
      'schedule': {
        'daysOfWeek': [1, 2, 3, 4, 5, 6],
      },
      'target': {'value': 30, 'unit': 'minutes'},
    });
    expect(find.text('30 minutes · Mon, Wed'), findsOneWidget);
  });

  testWidgets('archives a habit', (tester) async {
    var archived = false;
    final server = FakeServer({
      listHabits: () => [
        {...walk, 'archived': archived},
      ],
      'PATCH /habits/h1': () => archived = true,
    });
    await pumpScreen(tester, HabitsScreen(request: server.request));
    await tester.tap(find.byTooltip('Archive Walk'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.byTooltip('Restore Walk'), 200);
    expect(server.bodies('PATCH /habits/h1').single, {'archived': true});
  });

  testWidgets('reuses the same ID when a failed task is sent again', (tester) async {
    var online = false;
    final server = FakeServer({
      listTasks: () => page([if (online) rent]),
      'POST /tasks': () => online ? rent : unreachable(),
    });
    await pumpScreen(tester, TasksScreen(request: server.request));
    await tester.tap(find.text('Add task'));
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextFormField, 'Task'), 'Pay rent');
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(find.text('New task'), findsOneWidget);

    online = true;
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(find.text('Pay rent'), findsOneWidget);
    final [first, second] = server.bodies('POST /tasks').toList();
    expect(first!['clientId'], isNotEmpty);
    expect(second, first);
  });

  testWidgets('asks before deleting a task', (tester) async {
    var tasks = <Json>[rent];
    final server = FakeServer({listTasks: () => page(tasks), 'DELETE /tasks/t1': () => tasks = []});
    await pumpScreen(tester, TasksScreen(request: server.request));
    await tester.tap(find.byTooltip('Delete Pay rent'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Keep'));
    await tester.pumpAndSettle();
    expect(server.calls, hasLength(1));

    await tester.tap(find.byTooltip('Delete Pay rent'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Delete'));
    await tester.pumpAndSettle();
    expect(find.text('Nothing to do.'), findsOneWidget);
  });

  testWidgets('loads more tasks and switches to completed ones', (tester) async {
    final server = FakeServer({
      listTasks: page([rent], 'abc'),
      '$listTasks&cursor=abc': page([
        {...rent, 'id': 't2', 'title': 'Older'},
      ]),
      'GET /tasks?status=completed': page([]),
    });
    await pumpScreen(tester, TasksScreen(request: server.request));
    await tester.tap(find.text('Load more'));
    await tester.pumpAndSettle();
    expect(find.text('Older'), findsOneWidget);
    expect(find.text('Load more'), findsNothing);

    await tester.tap(find.text('Completed'));
    await tester.pumpAndSettle();
    expect(find.text('No completed tasks yet.'), findsOneWidget);
  });

  test('client IDs are valid and different', () {
    final ids = {for (var i = 0; i < 100; i += 1) newClientId()};
    final version4 = RegExp(
      r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
    );
    expect(ids, hasLength(100));
    expect(ids.every(version4.hasMatch), isTrue);
  });
}
