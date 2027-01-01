import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../api.dart';

/// What the screens may ask of this app. Raise it when the bridge learns something new, together
/// with `NEEDS` in client/scripts/list-files.js.
const phoneVersion = 1;

/// The files of one version of the screens. `client/scripts/list-files.js` writes the list.
class ScreenList {
  ScreenList._(this.version, this.at, this.needs, this.files);

  /// Null unless every part is as expected. The names become files on the phone.
  static ScreenList? read(String? text) {
    try {
      final Json json = jsonDecode(text!);
      final files = [
        for (final Json file in json['files'] as List)
          (path: file['path'] as String, size: file['size'] as int, hash: file['sha256'] as String),
      ];
      final isSafe =
          _version.hasMatch(json['version'] as String) &&
          files.every((file) => _path.hasMatch(file.path)) &&
          files.any((file) => file.path == 'index.html') &&
          files.fold(0, (sum, file) => sum + file.size) <= _mostBytes;
      if (!isSafe) return null;
      return ScreenList._(json['version'], json['at'] as int, json['needs'] as int, files);
    } catch (_) {
      // Also when the website answers with a page instead of the list.
      return null;
    }
  }

  static final _version = RegExp(r'^[0-9a-f]{16}$');
  static final _path = RegExp(r'^(\w[\w.-]*/)*\w[\w.-]*$');
  static const _mostBytes = 60 * 1024 * 1024;

  final String version;

  /// When its code was last changed, in seconds.
  final int at;
  final int needs;
  final List<({String path, int size, String hash})> files;
}

enum ScreensStatus { idle, checking, latest, ready, needsApp, failed }

/// Keeps the screens, which are the website, up to date without a new installation.
///
/// The app comes with one version inside. Newer ones are downloaded from the hosted website, checked,
/// and shown at the next start or when the user asks. One that does not start is given up, and the
/// last one that worked is shown again.
class Screens extends ChangeNotifier {
  Screens({
    required this._client,
    required this._webUrl,
    required this._folder,
    required this._readPacked,
  });

  static const _timeout = Duration(seconds: 30);
  static const _mostTries = 2;

  final http.Client _client;
  final String _webUrl;
  final Future<Directory> Function() _folder;

  /// The list of the files inside the app.
  final Future<String?> Function() _readPacked;

  late final Directory _home;
  ScreenList? _packed;

  // The names of folders. Null stands for the version inside the app.
  String? _current; // The last one that worked.
  String? _next; // Downloaded, and on trial until the end of its first session.
  String? _bad;
  String? _shown;
  int _tries = 0;
  bool _hasStarted = false;
  Future<void>? _checking;
  DateTime? checkedAt;
  ScreensStatus _status = ScreensStatus.idle;

  ScreensStatus get status => _status;

  /// When the code of the screens in use was last changed, in seconds.
  Future<int?> get shownAt async => (await _listOf(_shown))?.at;

  File get _notes => File('${_home.path}/state.json');
  Directory _directory(String version) => Directory('${_home.path}/$version');

  Future<ScreenList?> _listOf(String? version) async {
    if (version == null) return _packed;
    try {
      return ScreenList.read(await File('${_directory(version).path}/update.json').readAsString());
    } on FileSystemException {
      return null;
    }
  }

  /// The folder to show now, or null for the version inside the app.
  Future<String?> open() async {
    try {
      _home = Directory('${(await _folder()).path}/screens');
      await _home.create(recursive: true);
      _packed = ScreenList.read(await _readPacked());
      await _readNotes();
      if (_next != null && _hasStarted) _keepNext();
      if (_next != null && _tries >= _mostTries) _giveUp();
      await _deleteOthers();
      return await _show(_next ?? _current);
    } on FileSystemException catch (error) {
      debugPrint('Screens: $error');
      return null;
    }
  }

  Future<String?> _show(String? version) async {
    _shown = version;
    if (version != null && version == _next) {
      _tries += 1;
      await _writeNotes();
    }
    return version == null ? null : _directory(version).path;
  }

  /// Shows the downloaded version without waiting for the next start.
  Future<String?> showNext() async {
    final folder = await _show(_next ?? _current);
    _set(ScreensStatus.latest);
    return folder;
  }

  /// The screens in use have started. They are kept from the next start on, unless a page breaks.
  Future<void> confirm() async {
    if (!isOnTrial) return;
    _hasStarted = true;
    await _writeNotes();
  }

  void _keepNext() {
    _current = _next;
    _next = null;
    _hasStarted = false;
    _tries = 0;
  }

  /// Whether a new version is on trial. Only then is there something to go back to.
  bool get isOnTrial => _shown != null && _shown == _next;

  /// The new version broke, or did not start. Returns what to show instead.
  Future<String?> goBack({required bool forGood}) async {
    if (forGood || _tries >= _mostTries) _giveUp();
    _shown = _current;
    _set(ScreensStatus.idle);
    await _writeNotes();
    return _current == null ? null : _directory(_current!).path;
  }

  void _giveUp() {
    _bad = _next;
    _next = null;
    _hasStarted = false;
    _tries = 0;
  }

  /// Looks for a newer version and downloads it. Calls at the same time share one check.
  Future<void> check() => _checking ??= _check().whenComplete(() => _checking = null);

  Future<void> _check() async {
    if (_webUrl.isEmpty || _packed == null) return;
    _set(ScreensStatus.checking);
    try {
      final text = utf8.decode(await _get('update.json'));
      final list = ScreenList.read(text);
      if (list == null) throw const FormatException('This is not a list of screens.');
      _set(await _take(list, text));
      checkedAt = DateTime.now();
    } catch (error) {
      // No connection, a full phone, or a website that is being updated. Tried again later.
      debugPrint('Screens: $error');
      _set(_next != null && !isOnTrial ? ScreensStatus.ready : ScreensStatus.failed);
    }
  }

  Future<ScreensStatus> _take(ScreenList list, String text) async {
    final newest = (await _listOf(_next ?? _current)) ?? _packed!;
    if (list.version == newest.version || list.version == _bad || list.at <= newest.at) {
      return _next != null && !isOnTrial ? ScreensStatus.ready : ScreensStatus.latest;
    }
    if (list.needs > phoneVersion) return ScreensStatus.needsApp;
    await _download(list, text);
    if (_hasStarted) _keepNext();
    _next = list.version;
    _tries = 0;
    await _writeNotes();
    return ScreensStatus.ready;
  }

  Future<void> _download(ScreenList list, String text) async {
    final draft = Directory('${_directory(list.version).path}.new');
    if (await draft.exists()) await draft.delete(recursive: true);
    await draft.create();
    final packed = {for (final file in _packed!.files) file.path: file.hash};
    final older = _current == null ? null : _directory(_current!);
    for (final (:path, :size, :hash) in list.files) {
      // The phone finds these inside the app. The largest files rarely change.
      if (packed[path] == hash) continue;
      final data = await _reuse(older, path, hash) ?? await _get(path);
      if (data.length != size || _hashOf(data) != hash) throw FormatException('Damaged: $path');
      final file = File('${draft.path}/$path');
      await file.parent.create(recursive: true);
      await file.writeAsBytes(data, flush: true);
    }
    await File('${draft.path}/update.json').writeAsString(text, flush: true);
    final folder = _directory(list.version);
    if (await folder.exists()) await folder.delete(recursive: true);
    await draft.rename(folder.path);
  }

  Future<Uint8List?> _reuse(Directory? folder, String path, String hash) async {
    if (folder == null) return null;
    final file = File('${folder.path}/$path');
    if (!await file.exists()) return null;
    final data = await file.readAsBytes();
    return _hashOf(data) == hash ? data : null;
  }

  static String _hashOf(List<int> data) => sha256.convert(data).toString();

  Future<Uint8List> _get(String path) async {
    final address = Uri.parse('${_webUrl.replaceFirst(RegExp(r'/+$'), '')}/app/$path');
    final response = await _client.get(address).timeout(_timeout);
    if (response.statusCode != 200) throw HttpException('${response.statusCode}', uri: address);
    return response.bodyBytes;
  }

  void _set(ScreensStatus status) {
    _status = status;
    notifyListeners();
  }

  Future<void> _readNotes() async {
    Json notes;
    try {
      notes = jsonDecode(await _notes.readAsString()) as Json;
    } catch (_) {
      return; // Nothing was downloaded yet.
    }
    // Downloads rely on the files inside the app, so after an update of the app they are void.
    if (notes['packed'] != _packed?.version) return;
    Future<String?> kept(String key) async =>
        await _listOf(notes[key]) == null ? null : notes[key] as String?;
    _current = await kept('current');
    _next = await kept('next');
    _bad = notes['bad'];
    _tries = notes['tries'];
    _hasStarted = notes['hasStarted'];
  }

  Future<void> _writeNotes() async {
    final text = jsonEncode({
      'packed': _packed?.version,
      'current': _current,
      'next': _next,
      'bad': _bad,
      'tries': _tries,
      'hasStarted': _hasStarted,
    });
    final draft = await File('${_notes.path}.new').writeAsString(text, flush: true);
    await draft.rename(_notes.path);
  }

  Future<void> _deleteOthers() async {
    final kept = {_current, _next};
    await for (final entry in _home.list()) {
      final name = entry.uri.pathSegments.lastWhere((part) => part.isNotEmpty);
      if (entry is Directory && !kept.contains(name)) await entry.delete(recursive: true);
    }
  }
}
