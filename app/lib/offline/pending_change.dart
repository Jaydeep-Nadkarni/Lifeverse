import '../api.dart';

final _record = RegExp(r'^/habits/([^/]+)/records/([\d-]+)$');
final _task = RegExp(r'^/tasks/(?!rate$|reminders$)([^/]+)$');

/// What a task pays until the Coach has judged how hard it is. See `taskWorth` on the server.
const _newTaskCoins = 2;

/// A change made on this phone that the server has not confirmed yet.
class PendingChange {
  PendingChange(this.method, this.path, this.body, this.day);

  PendingChange.fromJson(Json json)
    : this(json['method'], json['path'], json['body'], json['day'] as String);

  final String method;
  final String path;
  final Json? body;

  /// The day it was made, on this phone.
  final String day;

  /// True while a screen is waiting for the result, and can show a rejection itself.
  bool watched = false;
  ApiException? rejection;

  /// The server's answer, once there is one.
  dynamic result;

  Json toJson() => {'method': method, 'path': path, 'body': body, 'day': day};

  ({String habitId, String date})? get record => switch (_record.firstMatch(path)) {
    final match? => (habitId: match[1]!, date: match[2]!),
    _ => null,
  };

  bool get createsTask => method == 'POST' && path == '/tasks';

  /// The task it is about. A new task goes by its client ID until the server has named it.
  String? get taskId => createsTask ? body!['clientId'] as String? : _task.firstMatch(path)?[1];

  /// How a new task looks until the server has answered.
  Json get newTask => {
    'notes': '',
    'pillar': null,
    'parentId': null,
    'dueDate': null,
    'dueTime': null,
    'subtasks': <dynamic>[],
    'difficulty': null,
    'coins': body!['parentId'] == null ? _newTaskCoins : 0,
    ...body!,
    'id': taskId,
    'status': 'open',
  };

  /// Only changes that are safe to send twice may wait for a connection.
  bool get canWait => record != null || taskId != null;

  PendingChange forTask(String id) => PendingChange(method, '/tasks/$id', body, day);

  /// The same step, in a task that the server has named meanwhile.
  PendingChange inside(String parentId) =>
      PendingChange(method, path, {...body!, 'parentId': parentId}, day);
}
