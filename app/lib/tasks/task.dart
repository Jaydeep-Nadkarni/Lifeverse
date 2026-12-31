import 'dart:math';

import '../api.dart';
import '../shared/options.dart';

class Task {
  Task.fromJson(Json json)
    : id = json['id'] as String,
      title = json['title'] as String,
      notes = json['notes'] as String,
      pillar = switch (json['pillar']) {
        final String name => Pillar.values.byName(name),
        _ => null,
      },
      dueDate = json['dueDate'] as String?,
      completed = json['status'] == 'completed';

  final String id;
  final String title;
  final String notes;
  final Pillar? pillar;
  final String? dueDate;
  final bool completed;
}

/// A random (version 4) UUID.
String newClientId() {
  final random = Random.secure();
  final bytes = List.generate(16, (_) => random.nextInt(256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  final hex = [for (final byte in bytes) byte.toRadixString(16).padLeft(2, '0')].join();
  return [
    hex.substring(0, 8),
    hex.substring(8, 12),
    hex.substring(12, 16),
    hex.substring(16, 20),
    hex.substring(20),
  ].join('-');
}
