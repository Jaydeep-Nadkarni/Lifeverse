import 'package:flutter/material.dart';

import '../shared/action_builder.dart';
import '../shared/options.dart';

class StartForm extends StatefulWidget {
  const StartForm({super.key, required this.onStart});

  final Future<void> Function(Pillar pillar, int minutes) onStart;

  @override
  State<StartForm> createState() => _StartFormState();
}

class _StartFormState extends State<StartForm> {
  Pillar _pillar = Pillar.career;
  int _minutes = 25;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          '$_minutes minutes',
          textAlign: TextAlign.center,
          style: Theme.of(context).textTheme.displaySmall,
        ),
        Slider(
          min: 5,
          max: 120,
          divisions: 23,
          value: _minutes.toDouble(),
          label: '$_minutes',
          semanticFormatterCallback: (value) => '${value.round()} minutes',
          onChanged: (value) => setState(() => _minutes = value.round()),
        ),
        Wrap(
          alignment: WrapAlignment.center,
          spacing: 8,
          children: [
            for (final pillar in Pillar.values)
              ChoiceChip(
                label: Text(pillar.label),
                selected: _pillar == pillar,
                onSelected: (_) => setState(() => _pillar = pillar),
              ),
          ],
        ),
        const SizedBox(height: 16),
        ActionBuilder(
          builder: (context, busy, run) => FilledButton(
            onPressed: busy ? null : () => run(() => widget.onStart(_pillar, _minutes)),
            child: Text(busy ? 'Starting…' : 'Start focus'),
          ),
        ),
      ],
    );
  }
}
