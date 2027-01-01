import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../focus/focus_alert.dart';
import '../reels/reels.dart';
import '../session/session.dart';

/// Answers the page, which is the website itself, and tells it what happens on the phone.
///
/// The page never sees the session's token. All it can do is listed in [_answer].
/// `client/src/native/bridge.js` is the other end.
class WebBridge {
  WebBridge({
    required this.session,
    this._focusAlert = const FocusAlert(),
    this._reels = const Reels(),
  }) {
    _channel.setMethodCallHandler((call) => _onCall(call.arguments as String));
    session.addListener(_onSession);
    session.offline
      ..addListener(_sendConnection)
      ..onFresh = _sendFresh;
    _retry = Timer.periodic(const Duration(seconds: 30), (_) {
      if (session.offline.waiting > 0) session.offline.sync();
    });
  }

  static const _channel = MethodChannel('lifeverse/web');

  final Session session;
  final FocusAlert _focusAlert;
  final Reels _reels;
  late final Timer _retry;
  Json _space = const {'top': 0.0, 'bottom': 0.0, 'keyboard': false};

  void dispose() {
    _retry.cancel();
    session.removeListener(_onSession);
    session.offline
      ..removeListener(_sendConnection)
      ..onFresh = null;
    _channel.setMethodCallHandler(null);
  }

  /// The user came back to the app, perhaps from the phone's settings or through the alert.
  Future<void> resume() async {
    if (await _focusAlert.wasOpened()) _send('open', '/focus');
    _sendFresh();
  }

  void goBack() => _send('back');

  /// The parts of the screen that the phone itself covers, in logical pixels.
  void setSpace({required double top, required double bottom, required bool keyboard}) {
    final space = {'top': top, 'bottom': bottom, 'keyboard': keyboard};
    if (mapEquals(space, _space)) return;
    _space = space;
    _send('space', space);
  }

  Json get _sessionState => switch (session.value) {
    SessionLoading() => {'status': 'loading'},
    SignedOut() => {'status': 'signedOut'},
    SignedIn(:final user) => {'status': 'signedIn', 'user': user},
    SessionFailed(:final message) => {'status': 'failed', 'message': message},
  };

  Json get _connection => {
    'isOffline': session.offline.isOffline,
    'isSlow': session.offline.isSlow,
    'waiting': session.offline.waiting,
  };

  void _onSession() {
    if (session.value is SignedOut) unawaited(_focusAlert.cancel());
    _send('session', _sessionState);
  }

  void _sendConnection() {
    _send('connection', _connection);
    if (session.offline.takeNotice() case final notice?) _send('notice', notice);
  }

  void _sendFresh() => _send('fresh');

  Future<void> _send(String event, [Object? data]) async {
    try {
      await _channel.invokeMethod<void>('send', jsonEncode({'event': event, 'data': data}));
    } on MissingPluginException {
      // No page is open yet. It asks for everything when it starts.
    }
  }

  Future<String> _onCall(String text) async {
    final Json call = jsonDecode(text);
    final id = call['id'];
    try {
      return jsonEncode({'id': id, 'data': await _answer(call['name'], call['input'] ?? const {})});
    } on ApiException catch (error) {
      return jsonEncode({
        'id': id,
        'error': {'code': error.code, 'message': error.message},
      });
    } on Exception catch (error) {
      debugPrint('Page: ${call['name']}: $error');
      return jsonEncode({
        'id': id,
        'error': {'code': 'UNEXPECTED', 'message': 'Something went wrong.'},
      });
    }
  }

  Future<Object?> _answer(String name, Json input) async => switch (name) {
    'start' => {
      'session': _sessionState,
      'connection': _connection,
      'space': _space,
      'path': await _focusAlert.wasOpened() ? '/focus' : null,
    },
    'request' => await _request(input['method'], input['path'], input['body']),
    'signIn' => await _done(session.signIn()),
    'signOut' => await _done(session.signOut()),
    'forget' => await _done(session.forget()),
    'retry' => await _done(session.restore()),
    'updateProfile' => await _done(session.updateProfile(input)),
    'sync' => await _done(session.offline.sync()),
    'alert' => await _alert(input['action']),
    'reels' => await _reels.call(input['action'], input['options']),
    'saveFile' => await _channel.invokeMethod<bool>('saveFile', input),
    'exit' => await _done(SystemNavigator.pop()),
    _ => throw ApiException('NOT_FOUND', 'This app does not know "$name".'),
  };

  static Future<Null> _done(Future<void> work) async => await work.then((_) => null);

  Future<dynamic> _request(String method, String path, Json? body) async {
    final result = await session.offline.request(method, path, body);
    // What the server says about the timer also decides when the phone alerts.
    if (method == 'GET' && path == '/focus') unawaited(_focusAlert.follow(result['active']));
    if (path.startsWith('/focus/sessions/') && path.endsWith('/finish')) {
      unawaited(_focusAlert.cancel());
    }
    return result;
  }

  Future<Json?> _alert(String action) async {
    switch (action) {
      case 'openNotificationSettings':
        await _focusAlert.openNotificationSettings();
      case 'openExactAlarmSettings':
        await _focusAlert.openExactAlarmSettings();
      case 'turnOn':
        return _focusAlert.turnOn();
      case 'turnOff':
        return _focusAlert.turnOff();
    }
    return _focusAlert.status();
  }
}
