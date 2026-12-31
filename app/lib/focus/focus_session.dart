import '../api.dart';
import '../shared/options.dart';

class FocusSession {
  FocusSession.fromJson(Json json)
    : id = json['id'] as String,
      pillar = Pillar.values.byName(json['pillar'] as String),
      remaining = Duration(milliseconds: json['remainingMs'] as int),
      minutes = json['minutes'] as int,
      coins = json['coins'] as int,
      xp = json['xp'] as int;

  final String id;
  final Pillar pillar;
  final Duration remaining;
  final int minutes;
  final int coins;
  final int xp;

  String describeResult() {
    final time = '${plural(minutes, 'minute')} of focus done.';
    return coins > 0 ? '$time You earned ${plural(coins, 'coin')} and $xp XP.' : time;
  }
}
