import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../api.dart';

/// Reminders of tasks, of the day and of getting up. Kotlin does the work, so that they also come
/// while this app is closed.
class Reminders {
  const Reminders();

  static const daysAhead = 7;
  static const _channel = MethodChannel('lifeverse/reminders');

  /// A phone that cannot do this must not stop anything else.
  Future<T?> _call<T>(String method, [Object? arguments]) async {
    try {
      return await _channel.invokeMethod<T>(method, arguments);
    } on PlatformException catch (error) {
      debugPrint('Reminders: $error');
    } on MissingPluginException catch (error) {
      debugPrint('Reminders: $error');
    }
    return null;
  }

  /// What is switched on, and whether the phone allows notifications and exact times.
  Future<Json?> status() async =>
      (await _call<Map<Object?, Object?>>('status'))?.cast<String, dynamic>();

  /// Asks for permission to send notifications if needed.
  Future<Json?> set(Json choice) async =>
      (await _call<Map<Object?, Object?>>('set', choice))?.cast<String, dynamic>();

  Future<void> followTasks(List<dynamic> tasks) => _call('followTasks', [
    for (final task in tasks) {'id': task['id'], 'title': task['title'], 'inMs': task['inMs']},
  ]);

  /// Learns from today's page when to get up, and what needs no reminder any more.
  Future<void> followDay(Json day) async {
    if (day['localDate'] != day['today']) return;
    final goals = [
      for (final pillar in day['pillars'])
        for (final goal in pillar['habits'])
          if (goal['scheduled'] == true) goal,
    ];
    final wake = goals.where((goal) => goal['kind'] == 'wake').firstOrNull;
    await _call('followDay', {
      'day': day['today'],
      'wakeMinutes': (wake?['target']['value'] as num?)?.round(),
      'isUp': wake?['record'] != null,
      'isDone': goals.isNotEmpty && goals.every((goal) => goal['record'] != null),
    });
  }

  Future<void> clear() => _call('clear');
}
