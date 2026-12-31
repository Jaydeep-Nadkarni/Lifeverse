import 'dart:convert';
import 'dart:io';

import 'package:path_provider/path_provider.dart';

import '../api.dart';

/// Keeps one JSON document in the app's private folder.
class OfflineStore {
  Future<void> _lastWrite = Future.value();

  Future<File> _file() async =>
      File('${(await getApplicationSupportDirectory()).path}/offline.json');

  Future<Json?> read() async {
    try {
      return jsonDecode(await (await _file()).readAsString()) as Json;
    } on FileSystemException {
      return null; // Nothing saved yet.
    } on FormatException {
      return null;
    }
  }

  /// Saves one after another. The old file stays intact until the new one is complete.
  Future<void> write(Json data) {
    final text = jsonEncode(data);
    final write = _lastWrite.then((_) async {
      final file = await _file();
      final draft = await File('${file.path}.new').writeAsString(text, flush: true);
      await draft.rename(file.path);
    });
    _lastWrite = write.catchError((_) {});
    return write;
  }
}
