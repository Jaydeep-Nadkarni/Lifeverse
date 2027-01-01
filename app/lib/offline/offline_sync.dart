import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';

import '../api.dart';
import 'dates.dart';
import 'offline_cache.dart';
import 'offline_store.dart';
import 'pending_change.dart';

/// Everything kept on the phone for one user.
class _Saved {
  _Saved(this.user) : cache = OfflineCache(), queue = [], taskIds = {}, listsLoadedOn = null;

  _Saved.fromJson(Json json)
    : user = json['user'],
      cache = OfflineCache(json['cache']),
      queue = [for (final change in json['queue']) PendingChange.fromJson(change)],
      taskIds = (json['queue'] as List).isEmpty ? {} : (json['taskIds'] as Json).cast(),
      listsLoadedOn = json['listsLoadedOn'];

  Json? user;
  final OfflineCache cache;

  /// Changes waiting to be sent, oldest first.
  final List<PendingChange> queue;

  /// The server's ID for each task created here, by client ID. Screens may still use the latter.
  final Map<String, String> taskIds;
  String? listsLoadedOn;

  PendingChange resolve(PendingChange change) {
    if (change.createsTask) {
      final parentId = taskIds[change.body!['parentId']];
      return parentId == null ? change : change.inside(parentId);
    }
    final id = taskIds[change.taskId];
    return id == null ? change : change.forTask(id);
  }

  Json toJson() => {
    'user': user,
    'cache': cache.toJson(),
    'queue': [for (final change in queue) change.toJson()],
    'taskIds': taskIds,
    'listsLoadedOn': listsLoadedOn,
  };
}

/// Sends requests, and stands in for the server while it cannot be reached.
///
/// Changes that can wait are saved on the phone first, then sent in order. Each is safe to send
/// again, so losing a reply never does something twice.
class OfflineSync extends ChangeNotifier {
  OfflineSync(
    this._send,
    this._store, {
    this._now = DateTime.now,
    this._patience = const Duration(seconds: 4),
  });

  final ApiRequest _send;
  final OfflineStore _store;
  final DateTime Function() _now;

  /// How long a screen waits for the server while something saved could be shown. A free server
  /// that fell asleep needs about a minute.
  final Duration _patience;

  /// Called when a slow server has answered after all, so that screens can read again.
  VoidCallback? onFresh;

  /// The server understood the change and will never accept it. Anything else is worth retrying.
  static const _refusals = {
    'INVALID_JSON',
    'VALIDATION_FAILED',
    'NOT_FOUND',
    'CONFLICT',
    'PAYLOAD_TOO_LARGE',
  };
  static const _outages = {'UNREACHABLE', 'UNEXPECTED', 'SERVICE_UNAVAILABLE'};

  _Saved _saved = _Saved(null);
  Future<void>? _syncing;
  DateTime? _failedAt;
  bool _isSlow = false;
  String? _notice;

  bool get isOffline => _failedAt != null;

  /// Saved data is shown while the server has not answered yet.
  bool get isSlow => _isSlow;
  int get waiting => _saved.queue.length;
  Json? get user => _saved.user;
  String get _today => toLocalDate(_now());

  /// Avoids waiting for a time-out again on every tap.
  bool get _justFailed {
    final failedAt = _failedAt;
    return failedAt != null && _now().difference(failedAt) < const Duration(seconds: 5);
  }

  /// A message about a change that was refused after the user had moved on. Returned once.
  String? takeNotice() {
    final notice = _notice;
    _notice = null;
    return notice;
  }

  Future<void> load() async {
    if (await _store.read() case final json?) _saved = _Saved.fromJson(json);
    notifyListeners();
  }

  /// Called once the server has confirmed who the user is. Another person's data is dropped, never
  /// shown or sent.
  Future<void> setUser(Json user) async {
    if (_saved.user?['id'] != user['id']) _saved = _Saved(user);
    _saved.user = user;
    _failedAt = null;
    await _save();
    notifyListeners();
  }

  Future<void> clear() async {
    _saved = _Saved(null);
    _failedAt = null;
    await _save();
    notifyListeners();
  }

  Future<dynamic> request(String method, String path, [Json? body]) {
    if (method == 'GET') return _read(path);
    final change = PendingChange(method, path, body, _today);
    return change.canWait && _isKnown(change) ? _change(change) : _sendNow(method, path, body);
  }

  /// Sends what is waiting, until it is all sent or the server cannot be reached.
  Future<void> sync() => _syncing ??= _sendWaiting().whenComplete(() => _syncing = null);

  /// Whether the work is over, well or badly, before the user would notice.
  Future<bool> _isSoon(Future<void> work) async {
    final isSoon = await work
        .then((_) => true, onError: (_) => true)
        .timeout(_patience, onTimeout: () => false);
    if (!isSoon && !isOffline) {
      _isSlow = true;
      notifyListeners();
    }
    return isSoon;
  }

  Future<dynamic> _read(String path) async {
    if (_saved.queue.isNotEmpty && !_justFailed && !_isSlow) await _isSoon(sync());
    final saved = _saved;
    dynamic view() =>
        OfflineCache.covers(path) ? saved.cache.view(path, _now(), saved.queue) : null;

    if (saved.queue.isNotEmpty || _justFailed) {
      if (view() case final shown?) return shown;
    }
    final dynamic response;
    try {
      final answer = _sendNow('GET', path);
      if (view() case final shown?) {
        if (_isSlow || !await _isSoon(answer)) {
          unawaited(answer.then((_) {}, onError: (_) {}));
          return shown;
        }
      }
      response = await answer;
    } on ApiException catch (error) {
      if (!_outages.contains(error.code)) rethrow;
      return view() ?? (throw error);
    }
    if (!identical(saved, _saved) || !OfflineCache.covers(path)) return response;
    saved.cache.keep(path, response);
    await _save();
    if (path == '/dashboard') unawaited(_loadLists(saved));
    return saved.queue.isEmpty ? response : view();
  }

  /// Once a day, so that a new day can be worked out without a connection.
  Future<void> _loadLists(_Saved saved) async {
    if (saved.listsLoadedOn == _today) return;
    try {
      for (final path in [habitsPath, openTasksPath]) {
        final response = await _sendNow('GET', path);
        if (!identical(saved, _saved)) return;
        saved.cache.keep(path, response);
      }
      saved.listsLoadedOn = _today;
      await _save();
    } on ApiException catch (error) {
      debugPrint('Offline lists: $error');
    }
  }

  Future<dynamic> _change(PendingChange change) async {
    final saved = _saved;
    saved.queue.add(change);
    try {
      await _store.write(saved.toJson());
    } on FileSystemException {
      saved.queue.remove(change);
      throw const ApiException('STORAGE', 'This phone could not save the change.');
    }
    notifyListeners();
    if (!_justFailed && !_isSlow) {
      change.watched = true;
      do {
        if (!await _isSoon(sync())) break;
      } while (saved.queue.contains(change) && !isOffline && identical(saved, _saved));
      change.watched = false;
      if (change.rejection case final rejection?) throw rejection;
    }
    return change.result ?? _expected(change);
  }

  /// What the server will probably answer.
  Json? _expected(PendingChange change) {
    if (change.createsTask) return change.newTask;
    final id = change.taskId;
    if (id == null || change.method == 'DELETE') return null;
    return _saved.cache.taskAfter(_saved.queue, id, _today);
  }

  /// Without the task itself, there would be nothing to show after the change.
  bool _isKnown(PendingChange change) =>
      change.method != 'PATCH' ||
      _saved.cache.taskAfter(_saved.queue, _saved.resolve(change).taskId!, _today) != null;

  Future<void> _sendWaiting() async {
    final saved = _saved;
    while (saved.queue.isNotEmpty) {
      final change = saved.queue.first;
      final resolved = saved.resolve(change);
      dynamic result;
      ApiException? rejection;
      try {
        result = await _send(resolved.method, resolved.path, resolved.body);
      } on ApiException catch (error) {
        if (!identical(saved, _saved)) return;
        if (!_refusals.contains(error.code)) return _setOffline(true);
        // Deleting something that is already gone is a success.
        if (error.code != 'NOT_FOUND' || change.method != 'DELETE') rejection = error;
      }
      if (!identical(saved, _saved)) return;

      saved.queue.removeAt(0);
      change.result = result;
      if (rejection != null) {
        change.rejection = rejection;
        if (!change.watched) _notice = 'A change could not be saved. ${rejection.message}';
        if (change.createsTask) {
          saved.queue.removeWhere((other) => other.taskId == change.taskId);
        }
      } else {
        if (change.createsTask) saved.taskIds[change.taskId!] = result['id'];
        saved.cache.apply(resolved, created: change.createsTask ? result : null);
      }
      await _save();
      _setOffline(false);
    }
  }

  Future<dynamic> _sendNow(String method, String path, [Json? body]) async {
    try {
      final result = await _send(method, path, body);
      _setOffline(false);
      return result;
    } on ApiException catch (error) {
      if (_outages.contains(error.code)) _setOffline(true);
      rethrow;
    }
  }

  void _setOffline(bool offline) {
    final wasSlow = _isSlow;
    _isSlow = false;
    _failedAt = offline ? _now() : null;
    notifyListeners();
    if (wasSlow && !offline) onFresh?.call();
  }

  /// Losing this copy is harmless: the server has the data, and sending again is safe.
  Future<void> _save() async {
    try {
      await _store.write(_saved.toJson());
    } on FileSystemException catch (error) {
      debugPrint('Offline data: $error');
    }
  }
}
