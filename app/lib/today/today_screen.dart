import 'package:flutter/material.dart';

import '../api.dart';
import '../shared/action_builder.dart';
import '../shared/dates.dart';
import '../shared/loader.dart';
import '../shared/options.dart';
import '../shared/section_title.dart';

class TodayScreen extends StatefulWidget {
  const TodayScreen({super.key, required this.request});

  final ApiRequest request;

  @override
  State<TodayScreen> createState() => _TodayScreenState();
}

class _TodayScreenState extends State<TodayScreen> {
  /// Null means today, whatever day that is for the user when the data loads.
  String? _date;

  Future<Json> _load() async =>
      await widget.request('GET', _date == null ? '/dashboard' : '/dashboard?date=$_date') as Json;

  @override
  Widget build(BuildContext context) {
    return Loader(
      key: ValueKey(_date),
      load: _load,
      builder: (context, data, reload) {
        final {
          'localDate': String localDate,
          'today': String today,
          'pillars': List<dynamic> pillars,
          'tasks': Json tasks,
        } = data;

        void goTo(int days) {
          final next = addDays(localDate, days);
          setState(() => _date = next == today ? null : next);
        }

        return ListView(
          padding: const EdgeInsets.all(16),
          physics: const AlwaysScrollableScrollPhysics(),
          children: [
            Row(
              children: [
                IconButton(
                  tooltip: 'Previous day',
                  onPressed: () => goTo(-1),
                  icon: const Icon(Icons.chevron_left),
                ),
                Expanded(
                  child: Text(
                    formatLocalDate(context, localDate),
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                ),
                IconButton(
                  tooltip: 'Next day',
                  onPressed: localDate.compareTo(today) < 0 ? () => goTo(1) : null,
                  icon: const Icon(Icons.chevron_right),
                ),
              ],
            ),
            if (localDate != today)
              TextButton(
                onPressed: () => setState(() => _date = null),
                child: const Text('Back to today'),
              ),
            for (final Json pillar in pillars) ...[
              SectionTitle(
                Pillar.values.byName(pillar['pillar']).label,
                detail: _describe(pillar['summary']),
              ),
              if ((pillar['habits'] as List).isEmpty) const Text('Nothing planned.'),
              for (final Json habit in pillar['habits'])
                _HabitRow(
                  key: ValueKey(habit['id']),
                  habit: habit,
                  onRecord: (status) async {
                    final path = '/habits/${habit['id']}/records/$localDate';
                    status == null
                        ? await widget.request('DELETE', path)
                        : await widget.request('PUT', path, {'status': status});
                    await reload();
                  },
                ),
            ],
            SectionTitle(
              'Tasks',
              detail: tasks['completed'] > 0 ? '${tasks['completed']} completed' : null,
            ),
            if ((tasks['due'] as List).isEmpty && (tasks['overdue'] as List).isEmpty)
              const Text('Nothing due.'),
            for (final Json task in [...tasks['overdue'], ...tasks['due']])
              _DueTask(
                key: ValueKey(task['id']),
                title: task['title'],
                from: task['dueDate'] == localDate ? null : task['dueDate'],
                onComplete: () async {
                  await widget.request('PATCH', '/tasks/${task['id']}', {'status': 'completed'});
                  await reload();
                },
              ),
          ],
        );
      },
    );
  }
}

String? _describe(Json summary) {
  final {'scheduled': int scheduled, 'completed': int completed, 'partial': int partial} = summary;
  if (scheduled == 0 && completed + partial == 0) return null;
  final partly = partial > 0 ? ', $partial partly' : '';
  return '$completed done$partly · $scheduled planned';
}

class _HabitRow extends StatelessWidget {
  const _HabitRow({super.key, required this.habit, required this.onRecord});

  final Json habit;

  /// Null clears the record, which returns the day to "not recorded".
  final Future<void> Function(String? status) onRecord;

  @override
  Widget build(BuildContext context) {
    final Json target = habit['target'];
    final status = habit['record']?['status'] as String?;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 8,
        children: [
          Text('${habit['title']} · ${target['value']} ${target['unit']}'),
          ActionBuilder(
            builder: (context, busy, run) => SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'completed', label: Text('Done')),
                ButtonSegment(value: 'partial', label: Text('Partly')),
                ButtonSegment(value: 'skipped', label: Text('Skipped')),
              ],
              selected: {?status},
              emptySelectionAllowed: true,
              onSelectionChanged: busy
                  ? null
                  : (selected) => run(() => onRecord(selected.firstOrNull)),
            ),
          ),
        ],
      ),
    );
  }
}

class _DueTask extends StatelessWidget {
  const _DueTask({super.key, required this.title, required this.from, required this.onComplete});

  final String title;

  /// The original due date, when it has passed.
  final String? from;
  final Future<void> Function() onComplete;

  @override
  Widget build(BuildContext context) {
    return ActionBuilder(
      builder: (context, busy, run) => CheckboxListTile(
        contentPadding: EdgeInsets.zero,
        controlAffinity: ListTileControlAffinity.leading,
        title: Text(title),
        subtitle: from == null ? null : Text('From ${formatLocalDate(context, from!)}'),
        value: busy,
        onChanged: busy ? null : (_) => run(onComplete),
      ),
    );
  }
}
