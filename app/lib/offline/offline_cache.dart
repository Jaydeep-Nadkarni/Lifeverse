import 'dart:convert';

import '../api.dart';
import '../shared/dates.dart';
import '../shared/options.dart';
import 'pending_change.dart';

const habitsPath = '/habits?includeArchived=true';
const openTasksPath = '/tasks?status=open';
const completedTasksPath = '/tasks?status=completed';
const _daysKept = 7;

dynamic _copy(dynamic json) => jsonDecode(jsonEncode(json));

/// The last answers from the server, and how they look with this phone's own changes added.
class OfflineCache {
  OfflineCache([Json? json]) : _data = json ?? {'dashboards': <String, dynamic>{}};

  final Json _data;

  Json toJson() => _data;
  Json get _dashboards => _data['dashboards'];
  bool get hasLists => _data[habitsPath] != null && _data[openTasksPath] != null;

  static bool _isDashboard(String path) => path == '/dashboard' || path.startsWith('/dashboard?');

  static bool covers(String path) =>
      _isDashboard(path) || const [habitsPath, openTasksPath, completedTasksPath].contains(path);

  void keep(String path, dynamic response) {
    if (!_isDashboard(path)) {
      _data[path] = _copy(response);
      return;
    }
    _dashboards[response['localDate']] = _copy(response);
    final days = _dashboards.keys.toList()..sort();
    days.take(days.length > _daysKept ? days.length - _daysKept : 0).forEach(_dashboards.remove);
  }

  /// What to show without a connection, or null when that is not known.
  dynamic view(String path, String today, Iterable<PendingChange> changes) {
    final shown = OfflineCache(_copy(_data));
    shown._startDay(today);
    changes.forEach(shown.apply);
    if (!_isDashboard(path)) return shown._data[path];
    final dashboard = shown._dashboards[Uri.parse(path).queryParameters['date'] ?? today];
    return dashboard == null ? null : {...dashboard as Json, 'today': today};
  }

  /// Works out a day that was never loaded, from the habits and open tasks.
  void _startDay(String today) {
    if (_dashboards.containsKey(today) || !hasLists) return;
    final weekday = parseLocalDate(today).weekday;
    final habits = [
      for (final Json habit in _data[habitsPath])
        if (habit['archived'] == false &&
            today.compareTo(habit['startDate']) >= 0 &&
            (habit['schedule']['daysOfWeek'] as List).contains(weekday))
          {...habit, 'scheduled': true, 'record': null},
    ];
    _dashboards[today] = <String, dynamic>{
      'localDate': today,
      'today': today,
      'pillars': [
        for (final pillar in Pillar.values)
          _summarised({
            'pillar': pillar.name,
            'habits': habits.where((habit) => habit['pillar'] == pillar.name).toList(),
          }),
      ],
      'tasks': <String, dynamic>{'due': <dynamic>[], 'overdue': <dynamic>[], 'completed': 0},
    };
    for (final Json task in _data[openTasksPath]['tasks']) {
      _placeInDay(today, task);
    }
  }

  static Json _summarised(Json pillar) {
    final habits = (pillar['habits'] as List).cast<Json>();
    int count(String status) =>
        habits.where((habit) => habit['record']?['status'] == status).length;
    pillar['summary'] = <String, dynamic>{
      'scheduled': habits.where((habit) => habit['scheduled'] == true).length,
      'completed': count('completed'),
      'partial': count('partial'),
      'skipped': count('skipped'),
      'notRecorded': habits.where((habit) => habit['record'] == null).length,
    };
    return pillar;
  }

  /// Makes the saved data look as it will once the server has the change.
  /// `created` is the server's version of a new task, when there is one.
  void apply(PendingChange change, {Json? created}) {
    if (change.record case (:final habitId, :final date)) {
      _applyRecord(habitId, date, change.body?['status'] as String?);
    } else if (change.createsTask) {
      _place(created ?? {'notes': '', ...change.body!, 'id': change.taskId, 'status': 'open'});
    } else if (_findTask(change.taskId!) case final task?) {
      if (change.method == 'DELETE') {
        _place(task, deleted: true);
      } else {
        final updated = {...task, ...change.body!};
        _place(updated);
        _countCompleted(change.day, before: task['status'], after: updated['status']);
      }
    }
  }

  void _applyRecord(String habitId, String date, String? status) {
    final dashboard = _dashboards[date];
    if (dashboard == null) return;
    for (final Json pillar in dashboard['pillars']) {
      for (final Json habit in pillar['habits']) {
        if (habit['id'] != habitId) continue;
        habit['record'] = status == null
            ? null
            : {'localDate': date, 'status': status, 'value': null};
        _summarised(pillar);
      }
    }
  }

  void _countCompleted(String day, {required String before, required String after}) {
    final Json? tasks = _dashboards[day]?['tasks'];
    if (tasks == null || before == after) return;
    final int completed = tasks['completed'];
    tasks['completed'] = after == 'completed' ? completed + 1 : (completed - 1).clamp(0, completed);
  }

  Iterable<List<dynamic>> get _taskLists => [
    for (final path in [openTasksPath, completedTasksPath]) ?_data[path]?['tasks'] as List?,
    for (final day in _dashboards.values) ...[day['tasks']['due'], day['tasks']['overdue']],
  ];

  Json? _findTask(String id) =>
      _taskLists.expand((tasks) => tasks).where((task) => task['id'] == id).firstOrNull;

  /// Puts a task in every list it belongs to, and takes it out of the others.
  void _place(Json task, {bool deleted = false}) {
    final open = task['status'] == 'open';
    void inList(String path, bool belongs) {
      if (_data[path] case final Json page) {
        _set(page['tasks'], task, belongs && !deleted, atStart: true);
      }
    }

    inList(openTasksPath, open);
    inList(completedTasksPath, !open);
    for (final day in _dashboards.keys) {
      _placeInDay(day, task, deleted: deleted);
    }
  }

  void _placeInDay(String day, Json task, {bool deleted = false}) {
    final Json lists = _dashboards[day]['tasks'];
    final String? dueDate = task['dueDate'];
    final counts = !deleted && task['status'] == 'open' && dueDate != null;
    _set(lists['due'], task, counts && dueDate == day);
    _set(lists['overdue'], task, counts && dueDate.compareTo(day) < 0);
  }

  static void _set(List<dynamic> tasks, Json task, bool belongs, {bool atStart = false}) {
    final index = tasks.indexWhere((other) => other['id'] == task['id']);
    if (index >= 0) {
      belongs ? tasks[index] = task : tasks.removeAt(index);
    } else if (belongs) {
      tasks.insert(atStart ? 0 : tasks.length, task);
    }
  }
}
