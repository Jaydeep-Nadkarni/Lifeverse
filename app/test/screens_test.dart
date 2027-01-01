import 'dart:convert';
import 'dart:io';

import 'package:crypto/crypto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:lifeverse/api.dart';
import 'package:lifeverse/screens/screens.dart';

Json listOf(
  Map<String, String> files, {
  required String version,
  required int at,
  int needs = 1,
}) => {
  'version': version * 16,
  'at': at,
  'needs': needs,
  'files': [
    for (final MapEntry(:key, :value) in files.entries)
      {'path': key, 'size': value.length, 'sha256': sha256.convert(utf8.encode(value)).toString()},
  ],
};

void main() {
  const packedFiles = {'index.html': 'old page', 'assets/big.wasm': 'big'};
  const newFiles = {'index.html': 'new page', 'assets/big.wasm': 'big', 'assets/a.js': 'code'};
  late Directory home;
  late Json packed;
  late Json hosted;
  late Map<String, String> website;
  late List<String> asked;
  late Screens screens;

  /// As when the app is opened.
  Future<String?> start() {
    screens = Screens(
      client: MockClient((request) async {
        asked.add(request.url.path);
        if (request.url.path == '/app/update.json') return http.Response(jsonEncode(hosted), 200);
        final text = website[request.url.path.replaceFirst('/app/', '')];
        return text == null ? http.Response('', 404) : http.Response(text, 200);
      }),
      webUrl: 'https://web.test/',
      folder: () async => home,
      readPacked: () async => jsonEncode(packed),
    );
    return screens.open();
  }

  setUp(() async {
    home = await Directory.systemTemp.createTemp('screens');
    packed = listOf(packedFiles, version: 'a', at: 100);
    hosted = listOf(newFiles, version: 'b', at: 200);
    website = {...newFiles};
    asked = [];
  });
  tearDown(() => home.delete(recursive: true));

  test('downloads what changed, and shows it from the next start on', () async {
    expect(await start(), isNull);
    await screens.check();
    expect(screens.status, ScreensStatus.ready);
    expect(asked, ['/app/update.json', '/app/index.html', '/app/assets/a.js']);

    final folder = (await start())!;
    expect(await File('$folder/index.html').readAsString(), 'new page');
    expect(await screens.shownAt, 200);
    await screens.confirm();
    await screens.check();
    expect(screens.status, ScreensStatus.latest);

    for (var i = 0; i < 4; i++) {
      expect(await start(), folder);
    }
  });

  test('shows it at once when asked', () async {
    await start();
    await screens.check();
    expect(await screens.showNext(), endsWith('b' * 16));
    expect(screens.isOnTrial, isTrue);
  });

  test('goes back when the new version breaks, and does not take it again', () async {
    await start();
    await screens.check();
    await start();
    expect(await screens.goBack(forGood: true), isNull);
    await screens.check();
    expect(screens.status, ScreensStatus.latest);
    expect(await start(), isNull);

    // The next one is fine.
    hosted = listOf(newFiles, version: 'c', at: 300);
    await screens.check();
    expect(await start(), endsWith('c' * 16));
  });

  test('is on trial for a whole session, in which any page can break', () async {
    await start();
    await screens.check();
    await start();
    await screens.confirm();
    expect(await screens.goBack(forGood: true), isNull);

    hosted = listOf(newFiles, version: 'c', at: 300);
    await screens.check();
    await start();
    await screens.confirm();
    final folder = await start();
    expect(folder, endsWith('c' * 16));
    expect(screens.isOnTrial, isFalse);

    // The next one breaks, so the last good one comes back.
    hosted = listOf(newFiles, version: 'd', at: 400);
    await screens.check();
    expect(await start(), endsWith('d' * 16));
    expect(await screens.goBack(forGood: true), folder);
  });

  test('gives up after two starts without a sign of life', () async {
    await start();
    await screens.check();
    expect(await start(), isNotNull);
    expect(await start(), isNotNull);
    expect(await start(), isNull);
  });

  test('never takes an older version, or one that needs a newer app', () async {
    await start();
    hosted = listOf(newFiles, version: 'b', at: 99);
    await screens.check();
    expect(screens.status, ScreensStatus.latest);
    hosted = listOf(newFiles, version: 'b', at: 200, needs: phoneVersion + 1);
    await screens.check();
    expect(screens.status, ScreensStatus.needsApp);
    expect(asked.toSet(), {'/app/update.json'});
    expect(await start(), isNull);
  });

  test('refuses damaged files and lists', () async {
    await start();
    website['assets/a.js'] = 'evil';
    await screens.check();
    expect(screens.status, ScreensStatus.failed);
    expect(await start(), isNull);

    for (final path in ['../offline.json', '/etc/hosts', 'a/../../b', r'..\b', '.hidden']) {
      final list = listOf({'index.html': '', path: ''}, version: 'b', at: 200);
      expect(ScreenList.read(jsonEncode(list)), isNull, reason: path);
    }
    expect(ScreenList.read('<!doctype html>'), isNull);
  });

  test('a new app brings its own screens', () async {
    await start();
    await screens.check();
    await start();
    await screens.confirm();
    packed = listOf(newFiles, version: 'd', at: 400);
    expect(await start(), isNull);
    final folders = home.listSync(recursive: true).whereType<Directory>();
    expect(folders.map((entry) => entry.uri.pathSegments.reversed.elementAt(1)), ['screens']);
  });
}
