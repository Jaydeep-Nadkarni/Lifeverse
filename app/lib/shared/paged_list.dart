import 'package:flutter/material.dart';

import 'action_builder.dart';
import 'loader.dart';

class PageOf<T> {
  const PageOf(this.items, this.nextCursor);

  final List<T> items;
  final Object? nextCursor;
}

/// A list that loads its first page, then more on request.
class PagedList<T> extends StatelessWidget {
  const PagedList({
    super.key,
    required this.loadPage,
    required this.itemBuilder,
    required this.empty,
    this.headerBuilder,
  });

  final Future<PageOf<T>> Function(Object? cursor) loadPage;
  final Widget Function(BuildContext context, T item, Reload reload) itemBuilder;
  final Widget Function(BuildContext context, Reload reload)? headerBuilder;
  final String empty;

  @override
  Widget build(BuildContext context) {
    return Loader(
      load: () => loadPage(null),
      builder: (context, first, reload) =>
          _Pages(key: ObjectKey(first), list: this, first: first, reload: reload),
    );
  }
}

class _Pages<T> extends StatefulWidget {
  const _Pages({super.key, required this.list, required this.first, required this.reload});

  final PagedList<T> list;
  final PageOf<T> first;
  final Reload reload;

  @override
  State<_Pages<T>> createState() => _PagesState<T>();
}

class _PagesState<T> extends State<_Pages<T>> {
  late final List<T> _items = [...widget.first.items];
  late Object? _nextCursor = widget.first.nextCursor;

  Future<void> _loadMore() async {
    final page = await widget.list.loadPage(_nextCursor);
    if (!mounted) return;
    setState(() {
      _items.addAll(page.items);
      _nextCursor = page.nextCursor;
    });
  }

  @override
  Widget build(BuildContext context) {
    final list = widget.list;
    return CustomScrollView(
      physics: const AlwaysScrollableScrollPhysics(),
      slivers: [
        SliverPadding(
          padding: const EdgeInsets.all(16),
          sliver: SliverMainAxisGroup(
            slivers: [
              if (list.headerBuilder case final header?)
                SliverToBoxAdapter(child: header(context, widget.reload)),
              if (_items.isEmpty)
                SliverToBoxAdapter(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    child: Text(list.empty),
                  ),
                ),
              SliverList.builder(
                itemCount: _items.length,
                itemBuilder: (context, index) =>
                    list.itemBuilder(context, _items[index], widget.reload),
              ),
              if (_nextCursor != null)
                SliverToBoxAdapter(
                  child: Center(
                    child: ActionBuilder(
                      builder: (context, busy, run) => OutlinedButton(
                        onPressed: busy ? null : () => run(_loadMore),
                        child: Text(busy ? 'Loading…' : 'Load more'),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}
