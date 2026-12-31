import 'dart:async';

import 'package:flutter/foundation.dart';

import '../api.dart';
import '../offline/offline_store.dart';
import '../offline/offline_sync.dart';
import 'google_auth.dart';
import 'token_store.dart';

class User {
  const User({required this.displayName, required this.timezone});

  User.fromJson(Json json)
    : displayName = json['displayName'] as String,
      timezone = json['timezone'] as String;

  final String displayName;
  final String timezone;
}

sealed class SessionState {
  const SessionState();
}

class SessionLoading extends SessionState {
  const SessionLoading();
}

class SignedOut extends SessionState {
  const SignedOut();
}

class SignedIn extends SessionState {
  const SignedIn(this.user);
  final User user;
}

class SessionFailed extends SessionState {
  const SessionFailed(this.message);
  final String message;
}

class Session extends ValueNotifier<SessionState> {
  Session({
    required this._api,
    required this._store,
    required this._google,
    required this._timezone,
    required OfflineStore offlineStore,
  }) : super(const SessionLoading()) {
    offline = OfflineSync(request, offlineStore);
  }

  final ApiClient _api;
  final TokenStore _store;
  final GoogleAuth _google;
  final Future<String?> Function() _timezone;
  String? _token;

  /// What the screens use for their requests, so that they keep working without a connection.
  late final OfflineSync offline;

  bool get canSignIn => _google.isConfigured;

  /// Continues the session saved on this phone, if there is one.
  Future<void> restore() async {
    value = const SessionLoading();
    _token = await _store.read();
    if (_token == null) {
      value = const SignedOut();
      return;
    }
    // Start at once with the saved user, and check with the server meanwhile.
    await offline.load();
    if (offline.user case final user?) value = SignedIn(User.fromJson(user));
    try {
      await _enter(await request('GET', '/me'));
    } on ApiException catch (error) {
      if (value is SessionLoading) value = SessionFailed(error.message);
    }
  }

  Future<void> signIn() async {
    final credential = await _google.getIdToken();
    final timezone = await _timezone();
    final body = {'credential': credential, 'timezone': ?timezone};
    final Json data = await _api.send('POST', '/auth/google', body: body);
    final token = data['token'] as String;
    await _store.write(token);
    _token = token;
    await offline.load();
    await _enter(data['user']);
  }

  Future<void> _enter(Json user) async {
    await offline.setUser(user);
    // The user may have signed out while this was on its way.
    if (_token != null) value = SignedIn(User.fromJson(user));
  }

  Future<dynamic> request(String method, String path, [Json? body]) async {
    final token = _token;
    try {
      return await _api.send(method, path, body: body, token: token);
    } on ApiException catch (error) {
      // Only a rejected session signs the user out. An outage must not.
      if (error.code == 'UNAUTHENTICATED' && token == _token) await _forget();
      rethrow;
    }
  }

  Future<void> updateProfile(Json changes) async {
    await _enter(await request('PATCH', '/me', changes));
  }

  Future<void> signOut() async {
    final token = _token;
    await _forget();
    await offline.clear();
    await _google.signOut();
    // This phone is signed out either way. If this fails, the session expires by itself.
    try {
      await _api.send('DELETE', '/auth/session', token: token);
    } on ApiException catch (error) {
      debugPrint('Sign-out: $error');
    }
  }

  Future<void> _forget() async {
    _token = null;
    await _store.clear();
    value = const SignedOut();
  }
}
