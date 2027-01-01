import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:lifeverse/api.dart';
import 'package:lifeverse/offline/offline_store.dart';
import 'package:lifeverse/screens/screens.dart';
import 'package:lifeverse/session/google_auth.dart';
import 'package:lifeverse/session/session.dart';
import 'package:lifeverse/session/token_store.dart';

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

/// For tests that are not about updates.
Screens noScreens() => Screens(
  client: MockClient((_) async => http.Response('', 404)),
  webUrl: '',
  folder: () async => Directory.systemTemp.createTemp('screens'),
  readPacked: () async => null,
);
