// Dio HTTP 客户端封装

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

class ApiClient {
  // TODO: 替换为实际部署的 Workers 域名
  static String get baseUrl => const String.fromEnvironment('API_BASE_URL', defaultValue: 'https://your-app.pages.dev');

  late final Dio _dio;

  ApiClient() {
    _dio = Dio(BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 15),
      headers: {
        'Content-Type': 'application/json',
      },
    ));

    // 请求拦截器：添加用户ID
    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) {
        // TODO: 从本地存储读取用户ID
        // final userId = await SharedPreferences.getInstance().then((p) => p.getString('user_id'));
        // if (userId != null) options.headers['X-User-Id'] = userId;
        handler.next(options);
      },
      onError: (error, handler) {
        if (kDebugMode) {
          print('[API Error] ${error.requestOptions.path}: ${error.message}');
        }
        handler.next(error);
      },
    ));
  }

  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) {
    return _dio.get<T>(path, queryParameters: queryParameters);
  }

  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
  }) {
    return _dio.post<T>(path, data: data);
  }
}
