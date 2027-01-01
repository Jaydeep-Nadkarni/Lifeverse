import 'dart:convert';

import '../api.dart';
import 'dates.dart';
import 'pending_change.dart';

const habitsPath = '/habits?includeArchived=true';
const openTasksPath = '/tasks?status=open';
const completedTasksPath = '/tasks?status=completed';
const _pillars = ['health', 'wealth', 'career', 'wellness'];
const _daysKept = 7;

/// What a day starts with.
const _first = ['wake', 'gym'];

/// A day of check-ins has three parts of this length. See `SESSIONS` on the server.
const _partHours = 8;

dynamic _copy(dynamic json) => jsonDecode(jsonEncode(json));
/// Training at home instead of at the gym. See `AT_HOME` on the server.
const _atHome = 'replaced';

bool _isDone(dynamic record) => const ['completed', 'partial'].contains(record?['status']);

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
  dynamic view(String path, DateTime now, Iterable<PendingChange> changes) {
    final today = toLocalDate(now);
    final shown = _after(today, changes);
    shown._openParts(today, now.hour);
    if (!_isDashboard(path)) return shown._data[path];
    final dashboard = shown._dashboards[Uri.parse(path).queryParameters['date'] ?? today];
    return dashboard == null ? null : {...dashboard as Json, 'today': today};
  }

  /// A task as it will look after the changes, or null if this phone does not know it.
  Json? taskAfter(Iterable<PendingChange> changes, String id, String today) =>
      _after(today, changes)._findTask(id);

  OfflineCache _after(String today, Iterable<PendingChange> changes) {
    final shown = OfflineCache(_copy(_data));
    for (final change in changes) {
      shown
        .._startDay(change.record?.date ?? change.day)
        ..apply(change);
    }
    return shown.._startDay(today);
  }

  /// Works out a day that was never loaded, from the habits and open tasks.
  void _startDay(String today) {
    final isNew = _dashboards.keys.every((day) => day.compareTo(today) < 0);
    if (!isNew || !hasLists) return;
    final planned = [for (final habit in _dueOn(today)) _plan(habit, today)];
    final habits = [
      for (final kind in _first) ...planned.where((habit) => habit['kind'] == kind),
      ...planned.where((habit) => !_first.contains(habit['kind'])),
    ];
    final earlier = _dashboards.values.lastOrNull;
    _dashboards[today] = <String, dynamic>{
      'localDate': today,
      'today': today,
      'needsStarterGoals': false,
      'pillars': [
        for (final pillar in _pillars)
          _summarised({
            'pillar': pillar,
            'habits': habits.where((habit) => habit['pillar'] == pillar).toList(),
          }),
      ],
      'tasks': <String, dynamic>{'due': <dynamic>[], 'overdue': <dynamic>[], 'completed': 0},
      'focus': {'minutes': 0, 'totalMinutes': earlier?['focus']?['totalMinutes'] ?? 0},
      'journal': null,
    };
    for (final Json task in _data[openTasksPath]['tasks']) {
      _placeInDay(today, task);
    }
    _arrangeTraining(today);
  }

  Iterable<Json> _dueOn(String day) => [
    for (final Json habit in _data[habitsPath] ?? const [])
      if (habit['archived'] == false &&
          day.compareTo(habit['startDate']) >= 0 &&
          (habit['schedule']['daysOfWeek'] as List).contains(parseLocalDate(day).weekday))
        habit,
  ];

  /// The gym and the exercises at home stand in for each other. The exercises are only due once
  /// the user has said that they train at home.
  void _arrangeTraining(String day) {
    final gym = _habitsOn(day).where((habit) => habit['kind'] == 'gym').firstOrNull;
    if (gym == null) return;
    final isAtHome = gym['record']?['status'] == _atHome;
    gym['scheduled'] = !isAtHome;
    for (final Json pillar in _dashboards[day]['pillars']) {
      final List<dynamic> habits = pillar['habits'];
      if (isAtHome) {
        for (final habit in _dueOn(day)) {
          final isMissing = habit['kind'] == 'camera' && _habitOn(day, habit['id']) == null;
          if (isMissing && habit['pillar'] == pillar['pillar']) habits.add(_plan(habit, day));
        }
      }
      for (final Json habit in habits) {
        if (habit['kind'] == 'camera') habit['scheduled'] = isAtHome;
      }
      habits.removeWhere(
        (habit) => habit['kind'] == 'camera' && !isAtHome && habit['record'] == null,
      );
      _summarised(pillar);
    }
  }

  /// A habit on a day without records. What adds up over days continues from the last day seen.
  Json _plan(Json habit, String today) {
    final days = _dashboards.keys.toList()..sort();
    final seen = [
      for (final day in days)
        if (_habitOn(day, habit['id']) case final found?) (day, found),
    ];
    final last = seen.lastOrNull?.$2;
    final int? perWeek = habit['schedule']['timesPerWeek'];
    final monday = addDays(today, 1 - parseLocalDate(today).weekday);
    final doneThisWeek = seen.where(
      (entry) => entry.$1.compareTo(monday) >= 0 && _isDone(entry.$2['record']),
    );
    return {
      ...habit,
      'target': last?['target'] ?? habit['target'],
      'scheduled': perWeek == null || doneThisWeek.length < perWeek,
      'record': null,
      if (perWeek != null) 'week': {'done': doneThisWeek.length, 'of': perWeek},
      ...switch (habit['kind']) {
        'amount' => {'total': last?['total'] ?? 0},
        'proof' => {'proofs': <dynamic>[]},
        'gym' => {'recent': last?['recent'] ?? <dynamic>[]},
        'sessions' => {
          'sessions': [
            for (var from = 0; from < 24; from += _partHours)
              {
                'from': _hour(from),
                'to': _hour(from + _partHours),
                'checked': false,
                'open': false,
              },
          ],
        },
        _ => const <String, dynamic>{},
      },
    };
  }

  static String _hour(int hour) => '${'$hour'.padLeft(2, '0')}:00';

  /// Later parts of the day open as time passes.
  void _openParts(String today, int hour) {
    for (final Json habit in _habitsOn(today)) {
      for (final (index, part) in ((habit['sessions'] as List?) ?? const []).indexed) {
        part['open'] = hour >= index * _partHours;
      }
    }
  }

  Iterable<dynamic> _habitsOn(String day) => [
    for (final pillar in _dashboards[day]?['pillars'] ?? const []) ...pillar['habits'],
  ];

  Json? _habitOn(String day, String id) =>
      _habitsOn(day).where((habit) => habit['id'] == id).firstOrNull as Json?;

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
      _applyRecord(habitId, date, change.body);
    } else if (change.createsTask) {
      _place(created ?? change.newTask);
    } else {
      final task = _findTask(change.taskId!);
      if (task == null) return;
      if (change.method == 'DELETE') {
        _place(task, deleted: true);
      } else {
        final updated = {...task, ...change.body!};
        _place(updated);
        _countCompleted(change.day, before: task['status'], after: updated['status']);
      }
    }
  }

  void _applyRecord(String habitId, String date, Json? body) {
    for (final Json pillar in _dashboards[date]?['pillars'] ?? const []) {
      for (final Json habit in pillar['habits']) {
        if (habit['id'] != habitId) continue;
        final before = habit['record'];
        final record = body == null ? null : _recordOf(habit, body);
        habit['record'] = record == null ? null : {'localDate': date, ...record};
        for (final (index, part) in ((habit['sessions'] as List?) ?? const []).indexed) {
          part['checked'] = (body?['sessions'] as List?)?.contains(index) ?? false;
        }
        if (habit['total'] case final num total) {
          habit['total'] = total - (before?['value'] ?? 0) + (record?['value'] ?? 0);
        }
        if (habit['week'] case final Json week) {
          week['done'] += (_isDone(record) ? 1 : 0) - (_isDone(before) ? 1 : 0);
        }
        _summarised(pillar);
      }
    }
    if (_habitOn(date, habitId)?['kind'] == 'gym') _arrangeTraining(date);
  }

  /// The server's rule, `statusFor`, for what the user measured or chose.
  static Json? _recordOf(Json habit, Json body) {
    if (habit['kind'] == 'gym') {
      if (body['place'] == 'home') return {'status': _atHome, 'value': null};
      final List<dynamic> exercises = body['exercises'] ?? const [];
      return {
        'status': exercises.isEmpty ? 'partial' : 'completed',
        'value': exercises.length,
        'exercises': exercises,
      };
    }
    final num? value = (body['sessions'] as List?)?.length ?? body['value'];
    if (value == null) return {'status': body['status'], 'value': null};
    if (value <= 0) return null;
    final num target = habit['target']['value'];
    final reached = switch (habit['kind']) {
      'amount' => true,
      'wake' => value <= target, // Earlier is better.
      _ => value >= target,
    };
    return {'status': reached ? 'completed' : 'partial', 'value': value};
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

  Json? _findTask(String id) {
    Json? search(List<dynamic> tasks) {
      for (final Json task in tasks) {
        final found = task['id'] == id ? task : search(task['subtasks'] ?? const []);
        if (found != null) return found;
      }
      return null;
    }

    return _taskLists.map(search).nonNulls.firstOrNull;
  }

  /// Puts a task in every list it belongs to, and takes it out of the others.
  void _place(Json task, {bool deleted = false}) {
    final open = task['status'] == 'open';
    final isStep = task['parentId'] != null;
    void inList(String path, bool belongs) {
      if (_data[path] case final Json page) {
        _set(page['tasks'], task, belongs && !deleted && !isStep, atStart: true);
      }
    }

    // A step stays inside its task.
    if (isStep) {
      for (final tasks in _taskLists) {
        _setStep(tasks, task, deleted: deleted);
      }
    }
    inList(openTasksPath, open);
    inList(completedTasksPath, !open);
    for (final day in _dashboards.keys) {
      _placeInDay(day, task, deleted: deleted);
    }
  }

  static void _setStep(List<dynamic> tasks, Json step, {required bool deleted}) {
    for (final Json task in tasks) {
      if (task['subtasks'] case final List<dynamic> steps) {
        _set(steps, step, !deleted && task['id'] == step['parentId']);
        _setStep(steps, step, deleted: deleted);
      }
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
