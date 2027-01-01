import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../focus/focus_alert.dart';
import '../reels/reels.dart';
import '../reminders/reminders.dart';
import '../screens/screens.dart';
import '../session/session.dart';

/// Answers the page, which is the website itself, and tells it what happens on the phone.
///
/// The page never sees the session's token. All it can do is listed in [_answer].
/// `client/src/phone/bridge.js` is the other end.
class WebBridge {
  WebBridge({
    required this.session,
    required this.screens,
    this._focusAlert = const FocusAlert(),
    this._reels = const Reels(),
    this._reminders = const Reminders(),
  }) {
    _channel.setMethodCallHandler((call) => _onCall(call.arguments as String));
    session.addListener(_onSession);
    screens.addListener(_sendScreens);
    session.offline
      ..addListener(_sendConnection)
      ..onFresh = _sendFresh;
    _retry = Timer.periodic(const Duration(seconds: 30), (_) {
      if (session.offline.waiting > 0) session.offline.sync();
    });
  }

  static const _channel = MethodChannel('lifeverse/web');
  static const _device = MethodChannel('lifeverse/device');

  /// How long a new version of the screens may take to start, and how often to look for one.
  static const _startLimit = Duration(seconds: 20);
  static const _checkEvery = Duration(minutes: 30);

  final Session session;
  final Screens screens;
  Timer? _watch;
  final FocusAlert _focusAlert;
  final Reels _reels;
  final Reminders _reminders;
  late final Timer _retry;
  Json _space = const {'top': 0.0, 'bottom': 0.0, 'keyboard': false};

  void dispose() {
    _retry.cancel();
    _watch?.cancel();
    session.removeListener(_onSession);
    screens.removeListener(_sendScreens);
    session.offline
      ..removeListener(_sendConnection)
      ..onFresh = null;
    _channel.setMethodCallHandler(null);
  }

  /// The user came back to the app, perhaps from the phone's settings or through a notification.
  Future<void> resume() async {
    if (await _openedPath() case final path?) _send('open', path);
    _sendFresh();
    unawaited(_readTasks());
    final checkedAt = screens.checkedAt;
    if (checkedAt == null || DateTime.now().difference(checkedAt) > _checkEvery) {
      unawaited(screens.check());
    }
  }

  /// The folder with the screens to show, or null for those inside the app.
  Future<String?> openScreens() async {
    final folder = await screens.open();
    _watchStart();
    return folder;
  }

  void _watchStart() {
    _watch?.cancel();
    if (screens.isOnTrial) _watch = Timer(_startLimit, () => _goBack(forGood: false));
  }

  Future<void> _goBack({required bool forGood}) async {
    _watch?.cancel();
    if (screens.isOnTrial) await _showScreens(await screens.goBack(forGood: forGood));
  }

  Future<void> _showScreens(String? folder) => _channel.invokeMethod<void>('show', folder);

  Future<Json?> _screens(String action) async {
    switch (action) {
      case 'check':
        await screens.check();
      case 'show':
        final folder = await screens.showNext();
        _watchStart();
        // After the answer, because the page that asked goes away.
        Timer.run(() => _showScreens(folder));
      case 'started':
        await screens.confirm();
      case 'broke':
        await _goBack(forGood: true);
    }
    return _screensState();
  }

  Future<Json> _screensState() async => {
    'status': screens.status.name,
    'changedAt': await screens.shownAt,
  };

  Future<void> _sendScreens() async => _send('screens', await _screensState());

  /// The page that a tap on a notification asks for, once.
  Future<String?> _openedPath() => _askDevice('openedPath');

  Future<T?> _askDevice<T>(String method, [Object? arguments]) async {
    try {
      return await _device.invokeMethod<T>(method, arguments);
    } on PlatformException catch (error) {
      debugPrint('Device: $error');
    } on MissingPluginException catch (error) {
      debugPrint('Device: $error');
    }
    return null;
  }

  /// Tells the phone about the tasks of the next days. Without a connection, it keeps what it has.
  Future<void> _readTasks() async {
    if (session.value is! SignedIn) return;
    try {
      final tasks = await session.offline.request(
        'GET',
        '/tasks/reminders?days=${Reminders.daysAhead}',
      );
      await _reminders.followTasks(tasks);
    } on ApiException {
      // Tried again when the user comes back or changes a task.
    }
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
    if (session.value is SignedOut) {
      unawaited(_focusAlert.cancel());
      unawaited(_reminders.clear());
    } else {
      unawaited(_readTasks());
    }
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
    'start' => await _start(),
    'request' => await _request(input['method'], input['path'], input['body']),
    'signIn' => await _done(session.signIn()),
    'signOut' => await _done(session.signOut()),
    'forget' => await _done(session.forget()),
    'retry' => await _done(session.restore()),
    'updateProfile' => await _done(session.updateProfile(input)),
    'sync' => await _done(session.offline.sync()),
    'alert' => await _alert(input['action']),
    'reels' => await _reels.call(input['action'], input['options']),
    'reminders' =>
      input['action'] == 'set' ? await _reminders.set(input['options']) : await _reminders.status(),
    'wake' => await _askDevice<Map<Object?, Object?>>('wake', input['action']),
    'location' => await _askDevice<Map<Object?, Object?>>('location', input['ask'] == true),
    'screens' => await _screens(input['action']),
    'saveFile' => await _channel.invokeMethod<bool>('saveFile', input),
    'exit' => await _done(SystemNavigator.pop()),
    _ => throw ApiException('NOT_FOUND', 'This app does not know "$name".'),
  };

  Future<Json> _start() async {
    _watch?.cancel();
    if (screens.checkedAt == null) unawaited(screens.check());
    return {
      'session': _sessionState,
      'connection': _connection,
      'space': _space,
      'path': await _openedPath(),
    };
  }

  static Future<Null> _done(Future<void> work) async => await work.then((_) => null);

  Future<dynamic> _request(String method, String path, Json? body) async {
    final result = await session.offline.request(method, path, body);
    // What the server says about the timer also decides when the phone alerts.
    if (method == 'GET' && path == '/focus') unawaited(_focusAlert.follow(result['active']));
    if (method == 'GET' && path.split('?').first == '/dashboard') {
      unawaited(_reminders.followDay(result));
    }
    if (method != 'GET' && RegExp('^/(tasks|coach)').hasMatch(path)) unawaited(_readTasks());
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
