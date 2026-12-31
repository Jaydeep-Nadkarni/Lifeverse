import 'package:flutter/material.dart';

import '../api.dart';
import '../shared/action_builder.dart';
import '../shared/dates.dart';
import '../shared/form_page.dart';
import '../shared/loader.dart';
import '../shared/paged_list.dart';
import 'task.dart';
import 'task_form.dart';

class TasksScreen extends StatefulWidget {
  const TasksScreen({super.key, required this.request});

  final ApiRequest request;

  @override
  State<TasksScreen> createState() => _TasksScreenState();
}

class _TasksScreenState extends State<TasksScreen> {
  bool _completed = false;

  Future<PageOf<Task>> _loadPage(Object? cursor) async {
    final status = _completed ? 'completed' : 'open';
    final next = cursor == null ? '' : '&cursor=$cursor';
    final Json page = await widget.request('GET', '/tasks?status=$status$next');
    return PageOf([for (final task in page['tasks']) Task.fromJson(task)], page['nextCursor']);
  }

  Future<void> _edit(Reload reload, [Task? task]) async {
    if (await openForm(context, TaskForm(request: widget.request, task: task))) await reload();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: SegmentedButton(
            segments: const [
              ButtonSegment(value: false, label: Text('To do')),
              ButtonSegment(value: true, label: Text('Completed')),
            ],
            selected: {_completed},
            onSelectionChanged: (selected) => setState(() => _completed = selected.single),
          ),
        ),
        Expanded(
          child: PagedList(
            key: ValueKey(_completed),
            loadPage: _loadPage,
            empty: _completed ? 'No completed tasks yet.' : 'Nothing to do.',
            headerBuilder: _completed
                ? null
                : (context, reload) => FilledButton.icon(
                    onPressed: () => _edit(reload),
                    icon: const Icon(Icons.add),
                    label: const Text('Add task'),
                  ),
            itemBuilder: (context, task, reload) => _TaskTile(
              key: ValueKey(task.id),
              task: task,
              onEdit: () => _edit(reload, task),
              onToggle: () async {
                final status = task.completed ? 'open' : 'completed';
                await widget.request('PATCH', '/tasks/${task.id}', {'status': status});
                await reload();
              },
              onDelete: () async {
                await widget.request('DELETE', '/tasks/${task.id}');
                await reload();
              },
            ),
          ),
        ),
      ],
    );
  }
}

class _TaskTile extends StatelessWidget {
  const _TaskTile({
    super.key,
    required this.task,
    required this.onEdit,
    required this.onToggle,
    required this.onDelete,
  });

  final Task task;
  final VoidCallback onEdit;
  final Future<void> Function() onToggle;
  final Future<void> Function() onDelete;

  Future<bool> _confirmDelete(BuildContext context) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete task?'),
        content: Text('“${task.title}” will be deleted for good.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Keep')),
          TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('Delete')),
        ],
      ),
    );
    return confirmed ?? false;
  }

  @override
  Widget build(BuildContext context) {
    final details = [
      if (task.dueDate case final dueDate?) 'Due ${formatLocalDate(context, dueDate)}',
      if (task.pillar case final pillar?) pillar.label,
    ].join(' · ');
    final subtitle = [details, task.notes].where((line) => line.isNotEmpty).join('\n');

    return ActionBuilder(
      builder: (context, busy, run) => ListTile(
        contentPadding: EdgeInsets.zero,
        leading: Checkbox(
          semanticLabel: '${task.completed ? 'Reopen' : 'Complete'} ${task.title}',
          value: task.completed,
          onChanged: busy ? null : (_) => run(onToggle),
        ),
        title: Text(task.title),
        subtitle: subtitle.isEmpty ? null : Text(subtitle),
        trailing: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            IconButton(
              tooltip: 'Edit ${task.title}',
              onPressed: busy ? null : onEdit,
              icon: const Icon(Icons.edit),
            ),
            IconButton(
              tooltip: 'Delete ${task.title}',
              onPressed: busy
                  ? null
                  : () async {
                      if (await _confirmDelete(context)) await run(onDelete);
                    },
              icon: const Icon(Icons.delete),
            ),
          ],
        ),
      ),
    );
  }
}
