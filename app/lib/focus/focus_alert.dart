import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import 'focus_session.dart';

/// `allowed` is about notifications, `exact` about coming on time.
typedef AlertStatus = ({bool enabled, bool allowed, bool exact});

/// The alert when a focus session's time is up. Kotlin does the work, so that it also comes when
/// the app is closed.
class FocusAlert {
  const FocusAlert();

  static const _channel = MethodChannel('lifeverse/focus_alert');

  /// A phone that cannot do this must not stop the focus session itself.
  Future<T?> _call<T>(String method, [Object? arguments]) async {
    try {
      return await _channel.invokeMethod<T>(method, arguments);
    } on PlatformException catch (error) {
      debugPrint('Focus alert: $error');
    } on MissingPluginException catch (error) {
      debugPrint('Focus alert: $error');
    }
    return null;
  }

  Future<AlertStatus?> _status(String method) async {
    final status = await _call<Map<Object?, Object?>>(method);
    if (status == null) return null;
    return (
      enabled: status['enabled'] as bool,
      allowed: status['allowed'] as bool,
      exact: status['exact'] as bool,
    );
  }

  Future<AlertStatus?> status() => _status('status');

  /// Asks for permission to send notifications if needed.
  Future<AlertStatus?> turnOn() => _status('turnOn');
  Future<AlertStatus?> turnOff() => _status('turnOff');

  /// Tells the phone what the server just said: this session is running, or none is.
  Future<void> follow(FocusSession? active) => active == null
      ? _call('settle')
      : _call('follow', {'session': active.id, 'remainingMs': active.remaining.inMilliseconds});

  Future<void> cancel() => _call('cancel');
  Future<void> openNotificationSettings() => _call('openNotificationSettings');
  Future<void> openExactAlarmSettings() => _call('openExactAlarmSettings');

  /// True once after the user tapped the alert.
  Future<bool> wasOpened() async => await _call<bool>('wasOpened') ?? false;
}
