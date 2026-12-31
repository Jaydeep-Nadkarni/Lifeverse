import 'package:flutter/material.dart';

import '../session/device.dart';
import '../session/session.dart';
import '../shared/action_builder.dart';
import '../shared/options.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key, required this.session});

  final Session session;

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  late final User _user = (widget.session.value as SignedIn).user;
  late final _name = TextEditingController(text: _user.displayName);
  late String _timezone = _user.timezone;
  String? _phoneTimezone;

  @override
  void initState() {
    super.initState();
    deviceTimezone().then((timezone) {
      if (mounted) setState(() => _phoneTimezone = timezone);
    });
  }

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    await widget.session.updateProfile({'displayName': _name.text.trim(), 'timezone': _timezone});
    if (mounted) Navigator.of(context).pop();
  }

  Future<void> _signOut() async {
    final waiting = widget.session.offline.waiting;
    if (waiting > 0 && !await _confirmLosing(waiting)) return;
    await widget.session.signOut();
  }

  Future<bool> _confirmLosing(int waiting) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Sign out now?'),
        content: Text(
          '${plural(waiting, 'change')} on this phone will be lost, because the server has not '
          'received ${waiting == 1 ? 'it' : 'them'} yet.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Stay')),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Sign out anyway'),
          ),
        ],
      ),
    );
    return confirmed ?? false;
  }

  @override
  Widget build(BuildContext context) {
    final phoneTimezone = _phoneTimezone;
    return Scaffold(
      appBar: AppBar(title: const Text('Profile')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            TextField(
              controller: _name,
              maxLength: 80,
              textCapitalization: TextCapitalization.words,
              decoration: const InputDecoration(labelText: 'Display name'),
            ),
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text('Timezone: $_timezone'),
              subtitle: const Text('Decides when your day starts and ends.'),
            ),
            if (phoneTimezone != null && phoneTimezone != _timezone)
              OutlinedButton(
                onPressed: () => setState(() => _timezone = phoneTimezone),
                child: Text('Use this phone’s timezone ($phoneTimezone)'),
              ),
            const SizedBox(height: 16),
            ListenableBuilder(
              listenable: _name,
              builder: (context, _) => ActionBuilder(
                builder: (context, busy, run) => FilledButton(
                  onPressed: busy || _name.text.trim().isEmpty ? null : () => run(_save),
                  child: Text(busy ? 'Saving…' : 'Save changes'),
                ),
              ),
            ),
            const SizedBox(height: 32),
            TextButton(onPressed: _signOut, child: const Text('Sign out')),
          ],
        ),
      ),
    );
  }
}
