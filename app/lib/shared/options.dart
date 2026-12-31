enum Pillar {
  health('Health'),
  wealth('Wealth'),
  career('Career'),
  wellness('Wellness');

  const Pillar(this.label);
  final String label;
}

/// Index 0 is Monday, which the server calls day 1.
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

String describeDays(Set<int> days) => days.length == weekdays.length
    ? 'Every day'
    : [
        for (final (index, name) in weekdays.indexed)
          if (days.contains(index + 1)) name,
      ].join(', ');

String plural(int count, String word) => '$count $word${count == 1 ? '' : 's'}';
