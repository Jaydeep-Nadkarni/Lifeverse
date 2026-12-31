import 'package:flutter/material.dart';

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.title, {super.key, this.detail});

  final String title;
  final String? detail;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(top: 20, bottom: 4),
      child: Row(
        children: [
          Expanded(
            child: Semantics(header: true, child: Text(title, style: theme.titleMedium)),
          ),
          if (detail case final detail?) Text(detail, style: theme.bodySmall),
        ],
      ),
    );
  }
}
