import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

typedef Json = Map<String, dynamic>;

/// Sends a request as the signed-in user and returns the response data.
typedef ApiRequest = Future<dynamic> Function(String method, String path, [Json? body]);

/// Every failure becomes one of these, with a message fit to show.
class ApiException implements Exception {
  const ApiException(this.code, this.message);

  final String code;
  final String message;

  @override
  String toString() => '$code: $message';
}

class ApiClient {
  ApiClient(this._http, this._baseUrl);

  final http.Client _http;
  final String _baseUrl;

  Future<dynamic> send(String method, String path, {Json? body, String? token}) async {
    final base = Uri.tryParse(_baseUrl);
    if (base == null || !(base.isScheme('http') || base.isScheme('https'))) {
      throw const ApiException('NOT_CONFIGURED', 'This build has no valid API_URL.');
    }

    final root = _baseUrl.replaceFirst(RegExp(r'/+$'), '');
    final request = http.Request(method, Uri.parse('$root/api/v1$path'));
    if (token != null) request.headers['Authorization'] = 'Bearer $token';
    if (body != null) {
      request.headers['Content-Type'] = 'application/json';
      request.body = jsonEncode(body);
    }

    final http.Response response;
    try {
      response = await _http
          .send(request)
          .then(http.Response.fromStream)
          // A free server that fell asleep needs about a minute.
          .timeout(const Duration(seconds: 90));
    } on Exception {
      throw const ApiException('UNREACHABLE', 'Cannot reach LIFEVERSE. Check your connection.');
    }
    if (response.statusCode == 204) return null;

    Object? payload;
    try {
      payload = jsonDecode(response.body);
    } on FormatException {
      payload = null;
    }
    switch (payload) {
      case {'data': final Object data} when response.statusCode < 300:
        return data;
      case {'error': {'code': final String code, 'message': final String message}}:
        throw ApiException(code, message);
      default:
        throw const ApiException('UNEXPECTED', 'Something went wrong.');
    }
  }
}
