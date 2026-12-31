import 'package:flutter/material.dart';

import '../api.dart';
import '../shared/dates.dart';
import '../shared/form_page.dart';
import '../shared/options.dart';
import 'task.dart';

class TaskForm extends StatefulWidget {
  const TaskForm({super.key, required this.request, this.task});

  final ApiRequest request;

  /// The task to edit, or null for a new one.
  final Task? task;

  @override
  State<TaskForm> createState() => _TaskFormState();
}

class _TaskFormState extends State<TaskForm> {
  late final _title = TextEditingController(text: widget.task?.title);
  late final _notes = TextEditingController(text: widget.task?.notes);
  late Pillar? _pillar = widget.task?.pillar;
  late String? _dueDate = widget.task?.dueDate;

  // Identifies this new task, so sending it again after a lost reply cannot create a copy.
  final _clientId = newClientId();

  @override
  void dispose() {
    _title.dispose();
    _notes.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final body = {
      'title': _title.text.trim(),
      'notes': _notes.text,
      'pillar': _pillar?.name,
      'dueDate': _dueDate,
    };
    final task = widget.task;
    task == null
        ? await widget.request('POST', '/tasks', {...body, 'clientId': _clientId})
        : await widget.request('PATCH', '/tasks/${task.id}', body);
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final current = _dueDate == null ? now : DateTime.parse(_dueDate!);
    final picked = await showDatePicker(
      context: context,
      initialDate: current,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked != null) setState(() => _dueDate = toLocalDate(picked));
  }

  @override
  Widget build(BuildContext context) {
    final dueDate = _dueDate;
    return FormPage(
      title: widget.task == null ? 'New task' : 'Edit task',
      onSave: _save,
      children: [
        TextFormField(
          controller: _title,
          maxLength: 200,
          textCapitalization: TextCapitalization.sentences,
          decoration: const InputDecoration(labelText: 'Task'),
          validator: requiredText,
        ),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _pickDate,
                icon: const Icon(Icons.event),
                label: Text(
                  dueDate == null ? 'Add due date' : 'Due ${formatLocalDate(context, dueDate)}',
                ),
              ),
            ),
            if (dueDate != null)
              IconButton(
                tooltip: 'Remove due date',
                onPressed: () => setState(() => _dueDate = null),
                icon: const Icon(Icons.close),
              ),
          ],
        ),
        DropdownButtonFormField<Pillar?>(
          initialValue: _pillar,
          decoration: const InputDecoration(labelText: 'Pillar'),
          items: [
            const DropdownMenuItem(child: Text('None')),
            for (final pillar in Pillar.values)
              DropdownMenuItem(value: pillar, child: Text(pillar.label)),
          ],
          onChanged: (pillar) => _pillar = pillar,
        ),
        TextFormField(
          controller: _notes,
          maxLength: 5000,
          minLines: 3,
          maxLines: 8,
          textCapitalization: TextCapitalization.sentences,
          decoration: const InputDecoration(labelText: 'Notes', alignLabelWithHint: true),
        ),
      ],
    );
  }
}
