import 'package:flutter/material.dart';

import '../api.dart';
import '../shared/action_builder.dart';
import '../shared/form_page.dart';
import '../shared/loader.dart';
import '../shared/options.dart';
import '../shared/section_title.dart';
import 'habit.dart';
import 'habit_form.dart';

class HabitsScreen extends StatelessWidget {
  const HabitsScreen({super.key, required this.request});

  final ApiRequest request;

  Future<List<Habit>> _load() async {
    final List<dynamic> habits = await request('GET', '/habits?includeArchived=true');
    return [for (final habit in habits) Habit.fromJson(habit)];
  }

  @override
  Widget build(BuildContext context) {
    return Loader(
      load: _load,
      builder: (context, habits, reload) {
        Future<void> edit([Habit? habit]) async {
          if (await openForm(context, HabitForm(request: request, habit: habit))) await reload();
        }

        Widget tile(Habit habit) => _HabitTile(
          key: ValueKey(habit.id),
          habit: habit,
          onEdit: () => edit(habit),
          onToggleArchived: () async {
            await request('PATCH', '/habits/${habit.id}', {'archived': !habit.archived});
            await reload();
          },
        );

        final archived = habits.where((habit) => habit.archived);
        return ListView(
          padding: const EdgeInsets.all(16),
          physics: const AlwaysScrollableScrollPhysics(),
          children: [
            FilledButton.icon(
              onPressed: edit,
              icon: const Icon(Icons.add),
              label: const Text('Add habit'),
            ),
            for (final pillar in Pillar.values) ...[
              SectionTitle(pillar.label),
              if (!habits.any((habit) => !habit.archived && habit.pillar == pillar))
                const Text('No habits yet.'),
              for (final habit in habits)
                if (!habit.archived && habit.pillar == pillar) tile(habit),
            ],
            if (archived.isNotEmpty) ...[
              const SectionTitle('Archived'),
              for (final habit in archived) tile(habit),
            ],
          ],
        );
      },
    );
  }
}

class _HabitTile extends StatelessWidget {
  const _HabitTile({
    super.key,
    required this.habit,
    required this.onEdit,
    required this.onToggleArchived,
  });

  final Habit habit;
  final VoidCallback onEdit;
  final Future<void> Function() onToggleArchived;

  @override
  Widget build(BuildContext context) {
    final toggleLabel = habit.archived ? 'Restore' : 'Archive';
    return ActionBuilder(
      builder: (context, busy, run) => ListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(habit.title),
        subtitle: Text('${habit.targetValue} ${habit.targetUnit} · ${describeDays(habit.days)}'),
        trailing: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (!habit.archived)
              IconButton(
                tooltip: 'Edit ${habit.title}',
                onPressed: busy ? null : onEdit,
                icon: const Icon(Icons.edit),
              ),
            IconButton(
              tooltip: '$toggleLabel ${habit.title}',
              onPressed: busy ? null : () => run(onToggleArchived),
              icon: Icon(habit.archived ? Icons.unarchive : Icons.archive),
            ),
          ],
        ),
      ),
    );
  }
}
