import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:lifeverse/api.dart';
import 'package:lifeverse/app.dart';
import 'package:lifeverse/offline/offline_cache.dart';
import 'package:lifeverse/offline/offline_sync.dart';
import 'package:lifeverse/session/session.dart';

import 'fakes.dart';

enum Network { on, off, losesReplies }

const user = {'id': 'u1', 'displayName': 'Asha', 'timezone': 'Asia/Kolkata'};
const walk = {
  'id': 'h1',
  'pillar': 'health',
  'title': 'Walk',
  'schedule': {
    'daysOfWeek': [1, 2, 3, 4, 5, 6, 7],
  },
  'target': {'value': 30, 'unit': 'minutes'},
  'startDate': '2027-01-01',
  'archived': false,
};

/// Behaves like the real server for one habit and any tasks, over an unreliable network.
class Server {
  var network = Network.on;
  var today = '2027-01-04'; // A Monday.
  final records = <String, String>{};
  final tasks = <String, Json>{};
  final changes = <String>[];
  String? refuses;

  Future<dynamic> send(String method, String path, [Json? body]) async {
    if (network == Network.off) unreachable();
    final result = method == 'GET' ? _read(path) : _change(method, path, body);
    if (network == Network.losesReplies) unreachable();
    return result;
  }

  dynamic _read(String path) {
    if (path == habitsPath) return [walk];
    if (path.startsWith('/tasks')) {
      final status = path.split('=').last;
      final found = tasks.values.where((task) => task['status'] == status).toList();
      return {'tasks': found.reversed.toList(), 'nextCursor': null};
    }
    if (!path.startsWith('/dashboard')) throw const ApiException('NOT_FOUND', 'Not found.');
    final open = tasks.values.where((task) => task['status'] == 'open');
    final record = records[today];
    return {
      'localDate': today,
      'today': today,
      'pillars': [
        {
          'pillar': 'health',
          'habits': [
            {
              ...walk,
              'scheduled': true,
              'record': record == null ? null : {'status': record},
            },
          ],
          'summary': {'scheduled': 1, 'completed': record == 'completed' ? 1 : 0, 'partial': 0},
        },
      ],
      'tasks': {
        'due': open.where((task) => task['dueDate'] == today).toList(),
        'overdue': <Json>[],
        'completed': tasks.length - open.length,
      },
    };
  }

  dynamic _change(String method, String path, Json? body) {
    changes.add('$method $path');
    if (refuses != null && path.contains(refuses!)) {
      throw const ApiException('VALIDATION_FAILED', 'Not allowed.');
    }
    if (path.contains('/records/')) {
      final date = path.split('/').last;
      method == 'PUT' ? records[date] = body!['status'] : records.remove(date);
      return null;
    }
    if (method == 'POST') {
      final existing = tasks.values.where((task) => task['clientId'] == body!['clientId']);
      if (existing.isNotEmpty) return existing.first;
      final id = 'server-${tasks.length + 1}';
      return tasks[id] = {'notes': '', ...body!, 'id': id, 'status': 'open'};
    }
    final id = path.split('/').last;
    if (!tasks.containsKey(id)) throw const ApiException('NOT_FOUND', 'Task not found.');
    if (method == 'DELETE') return tasks.remove(id);
    return tasks[id] = {...tasks[id]!, ...body!};
  }
}

void main() {
  late Server server;
  late FakeOfflineStore store;
  late DateTime now;
  late OfflineSync sync;

  /// Starts the app again with only what was written to the phone.
  Future<void> restart() async {
    sync = OfflineSync(server.send, store, now: () => now);
    await sync.load();
  }

  void go(Network network) {
    server.network = network;
    now = now.add(const Duration(minutes: 1));
  }

  Future<Json> dashboard() async => await sync.request('GET', '/dashboard') as Json;
  Json habitIn(Json day) => (day['pillars'] as List).cast<Json>().first;
  Future<List<String>> titles(String path) async => [
    for (final task in (await sync.request('GET', path))['tasks']) task['title'] as String,
  ];
  Future<void> mark(String? status, {String date = '2027-01-04'}) => sync.request(
    status == null ? 'DELETE' : 'PUT',
    '/habits/h1/records/$date',
    status == null ? null : {'status': status},
  );
  Future<void> addTask(String title, String clientId, {String? dueDate}) => sync.request(
    'POST',
    '/tasks',
    {'title': title, 'dueDate': dueDate, 'pillar': null, 'clientId': clientId},
  );

  setUp(() async {
    server = Server();
    store = FakeOfflineStore();
    now = DateTime(2027, 1, 4, 9);
    await restart();
    await sync.setUser(user);
    await dashboard();
    await pumpEventQueue(); // The lists are fetched in the background.
  });

  test('keeps working offline and survives a restart, then sends each change once', () async {
    go(Network.off);
    await mark('completed');
    await addTask('Rent', 'c1', dueDate: '2027-01-04');
    await restart();

    final day = await dashboard();
    expect(habitIn(day)['habits'][0]['record']['status'], 'completed');
    expect(habitIn(day)['summary']['completed'], 1);
    expect(day['tasks']['due'][0]['title'], 'Rent');
    expect(sync.waiting, 2);
    expect(server.changes, isEmpty);

    go(Network.on);
    final fresh = await dashboard();
    expect(server.changes, ['PUT /habits/h1/records/2027-01-04', 'POST /tasks']);
    expect(fresh['tasks']['due'][0]['id'], 'server-1');
    expect((sync.waiting, sync.isOffline), (0, false));
  });

  test('a lost reply never creates a second task', () async {
    go(Network.losesReplies);
    await addTask('Rent', 'c1');
    expect((server.tasks.length, sync.waiting), (1, 1));

    go(Network.on);
    expect(await titles(openTasksPath), ['Rent']);
    expect(server.tasks, hasLength(1));
  });

  test('a task made offline can be changed before and after the server names it', () async {
    go(Network.off);
    await addTask('Rent', 'c1', dueDate: '2027-01-04');
    await sync.request('PATCH', '/tasks/c1', {'title': 'Pay rent'});
    expect(await titles(openTasksPath), ['Pay rent']);
    await restart();

    go(Network.on);
    await sync.sync();
    // The open screen still knows the task by its first ID.
    await sync.request('PATCH', '/tasks/c1', {'status': 'completed'});
    expect(server.tasks.values.single, containsPair('title', 'Pay rent'));
    expect(server.tasks.values.single, containsPair('status', 'completed'));

    go(Network.off);
    expect(await titles(openTasksPath), isEmpty);
    expect((await dashboard())['tasks'], {'due': <Json>[], 'overdue': <Json>[], 'completed': 1});
  });

  test('deleting twice is a success', () async {
    await addTask('Rent', 'c1');
    go(Network.losesReplies);
    await sync.request('DELETE', '/tasks/server-1');
    go(Network.on);
    expect(await titles(openTasksPath), isEmpty);
    expect((sync.waiting, sync.takeNotice()), (0, null));
  });

  test('works out a new day offline', () async {
    await addTask('Rent', 'c1', dueDate: '2027-01-04');
    await titles(openTasksPath);
    server.network = Network.off;
    now = DateTime(2027, 1, 5, 8);
    await restart();
    await mark('partial', date: '2027-01-05');

    final day = await dashboard();
    expect(day['localDate'], '2027-01-05');
    expect((day['pillars'] as List).map((pillar) => pillar['pillar']), [
      'health',
      'wealth',
      'career',
      'wellness',
    ]);
    expect(habitIn(day)['summary'], {
      'scheduled': 1,
      'completed': 0,
      'partial': 1,
      'skipped': 0,
      'notRecorded': 0,
    });
    expect(day['tasks']['overdue'][0]['title'], 'Rent');

    // Yesterday was seen, so it is known. The day before was not, so it is not guessed.
    final yesterday = await sync.request('GET', '/dashboard?date=2027-01-04') as Json;
    expect(yesterday['today'], '2027-01-05');
    await expectLater(
      sync.request('GET', '/dashboard?date=2027-01-03'),
      throwsA(isA<ApiException>()),
    );
  });

  test('a refused change does not block the rest, and says so', () async {
    go(Network.off);
    await mark('completed');
    await addTask('Rent', 'c1');
    server.refuses = '/records/';
    go(Network.on);
    expect(habitIn(await dashboard())['habits'][0]['record'], isNull);
    expect(server.tasks, hasLength(1));
    expect(sync.takeNotice(), contains('Not allowed.'));
    expect(sync.takeNotice(), isNull);

    // With the screen still waiting, the screen gets the error instead.
    await expectLater(mark('completed'), throwsA(isA<ApiException>()));
    expect((sync.waiting, sync.takeNotice()), (0, null));
  });

  test('keeps the order when changes are made quickly', () async {
    await Future.wait([mark('completed'), mark('skipped'), mark(null), mark('partial')]);
    expect(server.changes, hasLength(4));
    expect(server.records, {'2027-01-04': 'partial'});
    expect(sync.waiting, 0);
  });

  test('never shows or sends one person’s data as another', () async {
    go(Network.off);
    await mark('completed');
    await sync.setUser({...user, 'id': 'u2'});
    expect(sync.waiting, 0);
    go(Network.off);
    await expectLater(dashboard(), throwsA(isA<ApiException>()));
    expect(store.text, isNot(contains('Walk')));
  });

  group('app', () {
    Session startWith(Network network, FakeStore token) => sessionWith(
      (request) async {
        if (network == Network.off) throw http.ClientException('off');
        return reply(401, {
          'error': {'code': 'UNAUTHENTICATED', 'message': 'Sign in again.'},
        });
      },
      token,
      offline: store,
    );

    testWidgets('opens offline, saves a change and warns before losing it', (tester) async {
      final today = DateTime.now().toIso8601String().substring(0, 10);
      server.today = today;
      now = DateTime.now();
      await dashboard();
      await tester.pump();

      final session = startWith(Network.off, FakeStore('abc'));
      await session.restore();
      await tester.pumpWidget(LifeverseApp(session: session));
      await tester.pumpAndSettle();
      expect(find.text('You are offline.'), findsOneWidget);

      await tester.tap(find.text('Done'));
      await tester.pumpAndSettle();
      expect(find.text('You are offline. 1 change saved on this phone.'), findsOneWidget);
      expect(find.textContaining('1 done'), findsOneWidget);

      await tester.tap(find.byTooltip('Profile'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Sign out'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Stay'));
      await tester.pumpAndSettle();
      expect(session.value, isA<SignedIn>());

      await tester.tap(find.text('Sign out'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Sign out anyway'));
      await tester.pumpAndSettle();
      expect(session.value, isA<SignedOut>());
      expect(store.text, isNot(contains('Walk')));
    });

    test('an expired session keeps the waiting changes for the next sign-in', () async {
      go(Network.off);
      await mark('completed');
      final session = startWith(Network.on, FakeStore('old'));
      await session.restore();
      expect(session.value, isA<SignedOut>());
      await restart();
      expect(sync.waiting, 1);
    });
  });
}
