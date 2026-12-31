import '../api.dart';
import '../shared/options.dart';

class Habit {
  Habit.fromJson(Json json)
    : id = json['id'] as String,
      title = json['title'] as String,
      pillar = Pillar.values.byName(json['pillar'] as String),
      days = {...(json['schedule']['daysOfWeek'] as List).cast<int>()},
      targetValue = json['target']['value'] as num,
      targetUnit = json['target']['unit'] as String,
      archived = json['archived'] as bool;

  final String id;
  final String title;
  final Pillar pillar;
  final Set<int> days;
  final num targetValue;
  final String targetUnit;
  final bool archived;
}
