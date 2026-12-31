import 'package:flutter/material.dart';

/// Works on calendar days such as `2027-01-04`, in UTC, so daylight saving cannot shift them.
DateTime parseLocalDate(String localDate) => DateTime.parse('${localDate}T00:00:00Z');

String toLocalDate(DateTime date) => date.toIso8601String().substring(0, 10);

String addDays(String localDate, int days) =>
    toLocalDate(parseLocalDate(localDate).add(Duration(days: days)));

String formatLocalDate(BuildContext context, String localDate) =>
    MaterialLocalizations.of(context).formatFullDate(parseLocalDate(localDate));

String formatMoment(BuildContext context, DateTime moment) {
  final local = moment.toLocal();
  final date = MaterialLocalizations.of(context).formatShortDate(local);
  return '$date, ${TimeOfDay.fromDateTime(local).format(context)}';
}
