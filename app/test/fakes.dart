import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:lifeverse/api.dart';
import 'package:lifeverse/focus/focus_alert.dart';
import 'package:lifeverse/focus/focus_session.dart';
import 'package:lifeverse/offline/offline_store.dart';
import 'package:lifeverse/session/google_auth.dart';
import 'package:lifeverse/session/session.dart';
import 'package:lifeverse/session/token_store.dart';

/// Answers requests from `replies`, keyed like `GET /focus`. Values may be functions, which can
/// throw. Every request is kept in `calls`.
class FakeServer {
  FakeServer(this.replies);

  final Map<String, Object?> replies;
  final calls = <(String, Json?)>[];

  Future<dynamic> request(String method, String path, [Json? body]) async {
    final key = '$method $path';
    calls.add((key, body));
    if (!replies.containsKey(key)) fail('Unexpected request: $key');
    final reply = replies[key];
    return reply is Function ? await reply() : reply;
  }

  Iterable<Json?> bodies(String key) =>
      calls.where((call) => call.$1 == key).map((call) => call.$2);
}

Never unreachable() => throw const ApiException('UNREACHABLE', 'Cannot reach LIFEVERSE.');

class FakeStore implements TokenStore {
  FakeStore([this.token]);

  String? token;

  @override
  Future<String?> read() async => token;
  @override
  Future<void> write(String token) async => this.token = token;
  @override
  Future<void> clear() async => token = null;
}

/// Keeps text, like the real file, so nothing can be shared by accident.
class FakeOfflineStore implements OfflineStore {
  String? text;

  @override
  Future<Json?> read() async => text == null ? null : jsonDecode(text!) as Json;
  @override
  Future<void> write(Json data) async => text = jsonEncode(data);
}

class FakeGoogle implements GoogleAuth {
  bool cancels = false;

  @override
  bool get isConfigured => true;
  @override
  Future<String> getIdToken() async =>
      cancels ? throw const ApiException('GOOGLE_SIGN_IN', 'Did not finish.') : 'google-token';
  @override
  Future<void> signOut() async {}
}

class FakeAlert implements FocusAlert {
  FakeAlert({this.allows = true, this.exact = true});

  bool allows;
  bool exact;
  bool enabled = false;
  bool opened = false;
  final calls = <String>[];

  @override
  Future<AlertStatus?> status() async =>
      (enabled: enabled, allowed: enabled && allows, exact: exact);
  @override
  Future<AlertStatus?> turnOn() {
    enabled = true;
    return status();
  }

  @override
  Future<AlertStatus?> turnOff() {
    enabled = false;
    return status();
  }

  @override
  Future<void> follow(FocusSession? active) async =>
      calls.add(active == null ? 'settle' : 'follow ${active.remaining.inMinutes}');
  @override
  Future<void> cancel() async => calls.add('cancel');
  @override
  Future<void> openNotificationSettings() async => calls.add('notification settings');
  @override
  Future<void> openExactAlarmSettings() async => calls.add('alarm settings');
  @override
  Future<bool> wasOpened() async {
    final result = opened;
    opened = false;
    return result;
  }
}

http.Response reply(int status, Object? body) =>
    http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json'});

Session sessionWith(
  MockClientHandler handler,
  FakeStore store, {
  FakeGoogle? google,
  FakeOfflineStore? offline,
}) => Session(
  api: ApiClient(MockClient(handler), 'https://api.test/'),
  store: store,
  google: google ?? FakeGoogle(),
  timezone: () async => 'Asia/Kolkata',
  offlineStore: offline ?? FakeOfflineStore(),
);

Future<void> pumpScreen(WidgetTester tester, Widget screen) async {
  await tester.pumpWidget(MaterialApp(home: Scaffold(body: screen)));
  await tester.pumpAndSettle();
}
