import 'package:flutter/material.dart';

import '../api.dart';
import '../shared/form_page.dart';
import '../shared/options.dart';
import 'habit.dart';

class HabitForm extends StatefulWidget {
  const HabitForm({super.key, required this.request, this.habit});

  final ApiRequest request;

  /// The habit to edit, or null for a new one.
  final Habit? habit;

  @override
  State<HabitForm> createState() => _HabitFormState();
}

class _HabitFormState extends State<HabitForm> {
  late final _title = TextEditingController(text: widget.habit?.title);
  late final _value = TextEditingController(text: '${widget.habit?.targetValue ?? 1}');
  late final _unit = TextEditingController(text: widget.habit?.targetUnit ?? 'times');
  late Pillar _pillar = widget.habit?.pillar ?? Pillar.health;
  late final Set<int> _days = {
    ...widget.habit?.days ?? const {1, 2, 3, 4, 5, 6, 7},
  };

  @override
  void dispose() {
    _title.dispose();
    _value.dispose();
    _unit.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_days.isEmpty) throw const ApiException('NO_DAYS', 'Choose at least one day.');
    final body = {
      'title': _title.text.trim(),
      'pillar': _pillar.name,
      'schedule': {'daysOfWeek': _days.toList()..sort()},
      'target': {'value': num.parse(_value.text), 'unit': _unit.text.trim()},
    };
    final habit = widget.habit;
    habit == null
        ? await widget.request('POST', '/habits', body)
        : await widget.request('PATCH', '/habits/${habit.id}', body);
  }

  static String? _checkValue(String? text) {
    final value = num.tryParse(text ?? '');
    return value == null || value <= 0 || value > 100000 ? 'Enter a number above 0.' : null;
  }

  @override
  Widget build(BuildContext context) {
    return FormPage(
      title: widget.habit == null ? 'New habit' : 'Edit habit',
      onSave: _save,
      children: [
        TextFormField(
          controller: _title,
          maxLength: 120,
          textCapitalization: TextCapitalization.sentences,
          decoration: const InputDecoration(labelText: 'Habit'),
          validator: requiredText,
        ),
        DropdownButtonFormField(
          initialValue: _pillar,
          decoration: const InputDecoration(labelText: 'Pillar'),
          items: [
            for (final pillar in Pillar.values)
              DropdownMenuItem(value: pillar, child: Text(pillar.label)),
          ],
          onChanged: (pillar) => _pillar = pillar!,
        ),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 16,
          children: [
            Expanded(
              child: TextFormField(
                controller: _value,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(labelText: 'Daily target'),
                validator: _checkValue,
              ),
            ),
            Expanded(
              child: TextFormField(
                controller: _unit,
                maxLength: 20,
                decoration: const InputDecoration(labelText: 'Unit'),
                validator: requiredText,
              ),
            ),
          ],
        ),
        Wrap(
          spacing: 8,
          children: [
            for (final (index, name) in weekdays.indexed)
              FilterChip(
                label: Text(name),
                selected: _days.contains(index + 1),
                onSelected: (selected) =>
                    setState(() => selected ? _days.add(index + 1) : _days.remove(index + 1)),
              ),
          ],
        ),
      ],
    );
  }
}
