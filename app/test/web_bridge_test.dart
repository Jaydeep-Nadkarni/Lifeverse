import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:lifeverse/api.dart';
import 'package:lifeverse/app.dart';
import 'package:lifeverse/web/web_bridge.dart';

import 'fakes.dart';

const user = {'id': 'u1', 'displayName': 'Asha', 'timezone': 'Asia/Kolkata'};
const web = MethodChannel('lifeverse/web');
const alert = MethodChannel('lifeverse/focus_alert');
const reels = MethodChannel('lifeverse/reels');

void main() {
  final messenger = TestWidgetsFlutterBinding.ensureInitialized().defaultBinaryMessenger;
  late List<Json> events;
  late List<String> alertCalls;
  late List<MethodCall> reelsCalls;
  late Map<String, Object?> replies;
  late List<http.Request> requests;
  late bool opened;
  late FakeGoogle google;
  late WebBridge bridge;

  Future<Json> call(String name, [Object? input]) async {
    final message = MethodCall('call', jsonEncode({'id': 7, 'name': name, 'input': input}));
    final answer = await messenger.handlePlatformMessage(
      web.name,
      web.codec.encodeMethodCall(message),
      (_) {},
    );
    return jsonDecode(web.codec.decodeEnvelope(answer!) as String) as Json;
  }

  Future<dynamic> ask(String method, String path, [Json? body]) async =>
      (await call('request', {'method': method, 'path': path, 'body': body}))['data'];
  List<dynamic> sent(String event) => [
    for (final item in events)
      if (item['event'] == event) item['data'],
  ];

  Future<void> start({String? token = 'secret-token'}) async {
    google = FakeGoogle();
    final session = sessionWith(
      (request) async {
        requests.add(request);
        final path = request.url.path.replaceFirst('/api/v1', '');
        final data = replies['${request.method} $path'];
        if (data == null) {
          return reply(404, {
            'error': {'code': 'NOT_FOUND', 'message': 'Not found.'},
          });
        }
        return reply(200, {'data': data});
      },
      FakeStore(token),
      google: google,
    );
    bridge = WebBridge(session: session);
    addTearDown(bridge.dispose);
    await session.restore();
  }

  setUp(() {
    events = [];
    alertCalls = [];
    reelsCalls = [];
    requests = [];
    opened = false;
    replies = {
      'GET /me': user,
      'GET /focus': {
        'active': {'id': 'f1', 'remainingMs': 60000},
      },
      'POST /focus/sessions/f1/finish': {'id': 'f1'},
      'POST /auth/google': {'token': 'secret-token', 'user': user},
    };
    messenger
      ..setMockMethodCallHandler(web, (call) async {
        if (call.method == 'saveFile') return true;
        events.add(jsonDecode(call.arguments as String) as Json);
        return null;
      })
      ..setMockMethodCallHandler(alert, (call) async {
        alertCalls.add('${call.method} ${call.arguments ?? ''}'.trim());
        if (call.method == 'wasOpened') {
          final result = opened;
          opened = false;
          return result;
        }
        return call.method == 'status' ? {'enabled': true, 'allowed': true, 'exact': false} : null;
      })
      ..setMockMethodCallHandler(reels, (call) async {
        reelsCalls.add(call);
        return {'agreed': true};
      });
  });
  tearDown(() {
    for (final channel in [web, alert, reels]) {
      messenger.setMockMethodCallHandler(channel, null);
    }
  });

  test('sends the page’s requests, but never shows it the token', () async {
    await start();
    final state = await call('start');
    expect(state['id'], 7);
    expect(state['data']['session'], {'status': 'signedIn', 'user': user});
    expect(await ask('GET', '/me'), user);
    expect(requests.last.headers['Authorization'], 'Bearer secret-token');
    expect(jsonEncode([state, events]), isNot(contains('secret-token')));
  });

  test('passes errors on, and refuses what it does not know', () async {
    await start();
    final missing = await call('request', {'method': 'GET', 'path': '/nothing'});
    expect(missing['error'], {'code': 'NOT_FOUND', 'message': 'Not found.'});
    expect((await call('readFile'))['error']['code'], 'NOT_FOUND');
  });

  test('signs in and out', () async {
    await start(token: null);
    expect((await call('start'))['data']['session'], {'status': 'signedOut'});
    google.cancels = true;
    expect((await call('signIn'))['error']['message'], 'Did not finish.');
    google.cancels = false;
    expect(await call('signIn'), {'id': 7, 'data': null});
    expect(sent('session').last, {'status': 'signedIn', 'user': user});

    await call('signOut');
    expect(sent('session').last, {'status': 'signedOut'});
    expect(alertCalls.last, 'cancel');
  });

  test('the alert follows what the server says about the timer', () async {
    await start();
    await ask('GET', '/focus');
    expect(alertCalls.last, 'follow {session: f1, remainingMs: 60000}');
    await ask('POST', '/focus/sessions/f1/finish');
    expect(alertCalls.last, 'cancel');
    replies['GET /focus'] = {'active': null};
    await ask('GET', '/focus');
    expect(alertCalls.last, 'settle');

    // A session that could not be stopped keeps its alert.
    replies.remove('POST /focus/sessions/f1/finish');
    await ask('POST', '/focus/sessions/f1/finish');
    expect(alertCalls.last, 'settle');
  });

  test('changes the alert and Reels only as the page asks', () async {
    await start();
    final status = await call('alert', {'action': 'openExactAlarmSettings'});
    expect(alertCalls.sublist(alertCalls.length - 2), ['openExactAlarmSettings', 'status']);
    expect(status['data'], {'enabled': true, 'allowed': true, 'exact': false});

    final choice = {'on': true, 'minutes': 10};
    final answer = await call('reels', {'action': 'setBlocking', 'options': choice});
    expect(answer['data'], {'agreed': true});
    expect(reelsCalls.single.method, 'setBlocking');
    expect(reelsCalls.single.arguments, choice);

    messenger.setMockMethodCallHandler(reels, null);
    expect((await call('reels', {'action': 'status'}))['data'], isNull);
  });

  test('opens the timer after the alert was tapped', () async {
    opened = true;
    await start();
    expect((await call('start'))['data']['path'], '/focus');
    opened = true;
    await bridge.resume();
    expect(sent('open'), ['/focus']);
    expect(sent('fresh'), hasLength(1));
  });

  testWidgets('tells the page about the edges, the keyboard and the back button', (tester) async {
    await tester.runAsync(start);
    tester.view
      ..devicePixelRatio = 2
      ..viewPadding = const FakeViewPadding(top: 60, bottom: 40);
    addTearDown(tester.view.reset);
    await tester.pumpWidget(LifeverseApp(bridge: bridge));
    await tester.pumpAndSettle();
    expect(sent('space').last, {'top': 30.0, 'bottom': 20.0, 'keyboard': false});

    tester.view.viewInsets = const FakeViewPadding(bottom: 600);
    await tester.pumpAndSettle();
    expect(sent('space').last, {'top': 30.0, 'bottom': 0, 'keyboard': true});

    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(events.last['event'], 'back');
    bridge.dispose();
  }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));
}
