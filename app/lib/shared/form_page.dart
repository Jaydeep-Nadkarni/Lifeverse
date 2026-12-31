import 'package:flutter/material.dart';

import 'action_builder.dart';

/// Opens a full-screen form. Completes with true once it has been saved.
Future<bool> openForm(BuildContext context, Widget page) async {
  final route = MaterialPageRoute<bool>(fullscreenDialog: true, builder: (_) => page);
  return await Navigator.of(context).push(route) ?? false;
}

/// The frame of a form page. It closes itself after `onSave` succeeds, and stays open if it fails.
class FormPage extends StatefulWidget {
  const FormPage({super.key, required this.title, required this.onSave, required this.children});

  final String title;
  final Future<void> Function() onSave;
  final List<Widget> children;

  @override
  State<FormPage> createState() => _FormPageState();
}

class _FormPageState extends State<FormPage> {
  final _form = GlobalKey<FormState>();

  Future<void> _save() async {
    await widget.onSave();
    if (mounted) Navigator.of(context).pop(true);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: SafeArea(
        child: Form(
          key: _form,
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 16,
              children: [
                ...widget.children,
                ActionBuilder(
                  builder: (context, busy, run) => FilledButton(
                    onPressed: busy
                        ? null
                        : () {
                            if (_form.currentState!.validate()) run(_save);
                          },
                    child: Text(busy ? 'Saving…' : 'Save'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

String? requiredText(String? value) => (value ?? '').trim().isEmpty ? 'Fill this in.' : null;
