import 'package:flutter/material.dart';

import '../api.dart';
import '../shared/dates.dart';
import '../shared/paged_list.dart';
import '../shared/section_title.dart';

class RewardsScreen extends StatefulWidget {
  const RewardsScreen({super.key, required this.request});

  final ApiRequest request;

  @override
  State<RewardsScreen> createState() => _RewardsScreenState();
}

class _RewardsScreenState extends State<RewardsScreen> {
  late Json _totals;

  Future<PageOf<Json>> _loadPage(Object? cursor) async {
    final path = '/rewards/history';
    if (cursor == null) {
      final results = await Future.wait([
        widget.request('GET', '/rewards'),
        widget.request('GET', path),
      ]);
      _totals = results.first;
      return _toPage(results.last);
    }
    return _toPage(await widget.request('GET', '$path?cursor=$cursor'));
  }

  static PageOf<Json> _toPage(dynamic page) =>
      PageOf((page['entries'] as List).cast<Json>(), page['nextCursor']);

  @override
  Widget build(BuildContext context) {
    return PagedList(
      loadPage: _loadPage,
      empty: 'Nothing yet. Finish a habit, a task or a focus session to earn your first coins.',
      headerBuilder: (context, _) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [_Totals(_totals), const SectionTitle('History')],
      ),
      itemBuilder: (context, entry, _) => ListTile(
        contentPadding: EdgeInsets.zero,
        title: Text(entry['coins'] < 0 ? '${entry['title']} (changed)' : entry['title']),
        subtitle: Text(formatMoment(context, DateTime.parse(entry['createdAt']))),
        trailing: Text(
          '${_signed(entry['coins'])} coins\n${_signed(entry['xp'])} XP',
          textAlign: TextAlign.end,
        ),
      ),
    );
  }
}

String _signed(int amount) => amount > 0 ? '+$amount' : '$amount';

class _Totals extends StatelessWidget {
  const _Totals(this.totals);

  final Json totals;

  @override
  Widget build(BuildContext context) {
    final {
      'coins': int coins,
      'xp': int xp,
      'level': int level,
      'levelStartsAt': int start,
      'nextLevelAt': int next,
    } = totals;
    final large = Theme.of(context).textTheme.headlineMedium;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 8,
          children: [
            Text('$coins coins', style: large),
            Text('Level $level', style: large),
            LinearProgressIndicator(
              value: (xp - start) / (next - start),
              semanticsLabel: 'Progress to level ${level + 1}',
            ),
            Text('$xp XP · ${next - xp} more to level ${level + 1}'),
          ],
        ),
      ),
    );
  }
}
