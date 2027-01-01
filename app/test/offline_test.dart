import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:lifeverse/api.dart';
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

  /// Instead of the one habit.
  List<Json>? goals;

  Future<dynamic> send(String method, String path, [Json? body]) async {
    if (network == Network.off) unreachable();
    final result = method == 'GET' ? _read(path) : _change(method, path, body);
    if (network == Network.losesReplies) unreachable();
    return result;
  }

  dynamic _read(String path) {
    if (path == habitsPath) return goals ?? [walk];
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
        if (goals case final goals?)
          for (final goal in goals)
            {
              'pillar': goal['pillar'],
              'habits': [
                {...goal, 'scheduled': true, 'record': null},
              ],
            }
        else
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

  group('every kind of goal', () {
    const schedule = {
      'daysOfWeek': [1, 2, 3, 4, 5, 6, 7],
    };
    Json goal(String id, String pillar, String kind, num target, [Json more = const {}]) => {
      ...walk,
      'id': id,
      'pillar': pillar,
      'kind': kind,
      'target': {'value': target, 'unit': 'times'},
      'schedule': {...schedule, if (id == 'skin') 'timesPerWeek': 2},
      ...more,
    };

    setUp(() async {
      server.goals = [
        goal('push', 'health', 'camera', 10, {'exercise': 'pushup'}),
        goal('earn', 'wealth', 'amount', 100000, {'total': 500, 'record': null}),
        goal('solve', 'career', 'proof', 1, {'proofs': <Json>[]}),
        goal('clean', 'wellness', 'sessions', 3, {
          'sessions': [
            for (final from in ['00:00', '08:00', '16:00'])
              {'from': from, 'to': '', 'checked': false, 'open': from == '00:00'},
          ],
        }),
        goal('skin', 'wellness', 'check', 1, {
          'week': {'done': 0, 'of': 2},
        }),
      ];
      await sync.clear();
      await sync.setUser(user);
      await dashboard();
      await pumpEventQueue();
      server.network = Network.off;
    });

    Json find(Json day, String id) =>
        [for (final pillar in day['pillars'] as List) ...(pillar['habits'] as List).cast<Json>()]
            .firstWhere((habit) => habit['id'] == id);
    Future<void> record(String id, Json body, [String date = '2027-01-04']) =>
        sync.request('PUT', '/habits/$id/records/$date', body);

    test('measures, adds up and checks off like the server', () async {
      await record('push', {'value': 4});
      expect(find(await dashboard(), 'push')['record'], {
        'localDate': '2027-01-04',
        'status': 'partial',
        'value': 4,
      });
      await record('push', {'value': 12});
      expect(find(await dashboard(), 'push')['record']['status'], 'completed');
      await record('push', {'value': 0});
      expect(find(await dashboard(), 'push')['record'], isNull);

      await record('earn', {'value': 200});
      await record('earn', {'value': 300});
      expect(find(await dashboard(), 'earn'), containsPair('total', 800));

      await record('clean', {
        'sessions': [0],
      });
      final clean = find(await dashboard(), 'clean');
      expect(clean['record']['status'], 'partial');
      expect([for (final part in clean['sessions']) part['checked']], [true, false, false]);
    });

    test('the exercises at home are due only when not at the gym', () async {
      server.goals = [
        goal('push', 'health', 'camera', 10),
        goal('gym', 'health', 'gym', 1),
        goal('wake', 'health', 'wake', 600),
      ];
      server.network = Network.on;
      await sync.clear();
      await sync.setUser(user);
      await dashboard();
      await pumpEventQueue();
      server.network = Network.off;
      now = DateTime(2027, 1, 5, 9); // A day that was never loaded.
      const day = '2027-01-05';
      Future<List<String>> due() async => [
        for (final habit in (await dashboard())['pillars'].first['habits'])
          if (habit['scheduled'] == true) habit['id'] as String,
      ];
      expect(await due(), ['wake', 'gym']);

      await record('gym', {'place': 'home'}, day);
      expect(await due(), ['wake', 'push']);
      await record('gym', {'place': 'gym', 'exercises': <dynamic>[]}, day);
      expect(await due(), ['wake', 'gym']);
      expect(find(await dashboard(), 'gym')['record']['status'], 'partial');
      const press = {'name': 'Bench press', 'quantity': 3, 'unit': 'sets'};
      await record('gym', {
        'place': 'gym',
        'exercises': [press],
      }, day);
      final gym = find(await dashboard(), 'gym')['record'];
      expect(gym, containsPair('status', 'completed'));
      expect(gym['exercises'], [press]);

      await record('wake', {'value': 590}, day);
      expect(find(await dashboard(), 'wake')['record']['status'], 'completed');
      await record('wake', {'value': 640}, day);
      expect(find(await dashboard(), 'wake')['record']['status'], 'partial');
    });

    test('opens the later parts of the day as time passes', () async {
      Future<List<dynamic>> parts() async => [
        for (final part in find(await dashboard(), 'clean')['sessions']) part['open'],
      ];
      expect(await parts(), [true, true, false]);
      now = DateTime(2027, 1, 4, 16);
      expect(await parts(), [true, true, true]);
    });

    test('carries totals and the week over to a day that was never loaded', () async {
      await record('earn', {'value': 200});
      await record('skin', {'status': 'completed'});
      expect(find(await dashboard(), 'skin')['week'], {'done': 1, 'of': 2});

      now = DateTime(2027, 1, 5, 7);
      var day = await dashboard();
      expect(find(day, 'earn'), containsPair('total', 700));
      expect(find(day, 'solve')['proofs'], isEmpty);
      expect(find(day, 'skin'), containsPair('scheduled', true));
      final parts = find(day, 'clean')['sessions'] as List;
      expect([for (final part in parts) part['from']], ['00:00', '08:00', '16:00']);
      expect([for (final part in parts) part['open']], [true, false, false]);
      expect(day['journal'], isNull);

      await record('skin', {'status': 'completed'}, '2027-01-05');
      now = DateTime(2027, 1, 6, 7);
      day = await dashboard();
      expect(find(day, 'skin')['week'], {'done': 2, 'of': 2});
      expect(find(day, 'skin'), containsPair('scheduled', false));
      now = DateTime(2027, 1, 11, 7); // The next Monday.
      expect(find(await dashboard(), 'skin')['week'], {'done': 0, 'of': 2});
    });
  });

  test('a step stays inside its task, also once the server has named the task', () async {
    go(Network.off);
    await addTask('Move', 'c1');
    final step = await sync.request('POST', '/tasks', {
      'title': 'Boxes',
      'parentId': 'c1',
      'clientId': 'c2',
    });
    expect(step, containsPair('id', 'c2'));
    await sync.request('PATCH', '/tasks/c2', {'status': 'completed'});
    final tasks = (await sync.request('GET', openTasksPath))['tasks'] as List;
    expect(tasks.single['subtasks'].single, containsPair('status', 'completed'));

    go(Network.on);
    await sync.sync();
    expect(server.tasks['server-2'], containsPair('parentId', 'server-1'));
    expect(server.tasks['server-2'], containsPair('status', 'completed'));
  });

  test('answers a change with the task as it is now', () async {
    await addTask('Rent', 'c1');
    final online = await sync.request('PATCH', '/tasks/server-1', {'title': 'Pay rent'});
    expect(online, containsPair('title', 'Pay rent'));
    go(Network.off);
    final offline = await sync.request('PATCH', '/tasks/server-1', {'notes': 'Bank'});
    expect(offline, allOf(containsPair('title', 'Pay rent'), containsPair('notes', 'Bank')));
  });

  test('shows what is saved while a sleeping server wakes up, then asks to read again', () async {
    final asleep = Completer<void>();
    var fresh = 0;
    sync = OfflineSync(
      (method, path, [body]) async {
        await asleep.future;
        return server.send(method, path, body);
      },
      store,
      now: () => now,
      patience: const Duration(milliseconds: 20),
    )..onFresh = () => fresh++;
    await sync.load();

    expect(habitIn(await dashboard())['habits'][0]['title'], 'Walk');
    expect((sync.isSlow, sync.isOffline), (true, false));
    await mark('completed');
    expect(habitIn(await dashboard())['summary']['completed'], 1);
    expect((sync.waiting, fresh), (1, 0));

    asleep.complete();
    await pumpEventQueue();
    await sync.sync();
    expect((sync.isSlow, fresh > 0), (false, true));
    await dashboard();
    expect(sync.waiting, 0);
    expect(server.records, {'2027-01-04': 'completed'});
  });

  test('an expired session keeps the waiting changes for the next sign-in', () async {
    go(Network.off);
    await mark('completed');
    final session = sessionWith(
      (_) async => reply(401, {
        'error': {'code': 'UNAUTHENTICATED', 'message': 'Sign in again.'},
      }),
      FakeStore('old'),
      offline: store,
    );
    await session.restore();
    expect(session.value, isA<SignedOut>());
    await restart();
    expect(sync.waiting, 1);
  });
}
