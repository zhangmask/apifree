// API 服务层 - 对接 Cloudflare Workers 后端

import 'package:apifree/models/activity.dart';
import 'package:apifree/services/api_client.dart';

class ApiService {
  final ApiClient _client = ApiClient();

  /// 获取活动列表
  /// [source] 来源筛选: official / ugc / x / xiaohongshu
  /// [category] 分类筛选: llm / image / video / voice / infra
  /// [isVip] VIP用户可看短期活动
  Future<List<Activity>> getActivities({
    String? source,
    String? category,
    int limit = 20,
    int offset = 0,
    bool isVip = false,
  }) async {
    final params = <String, dynamic>{
      'limit': limit,
      'offset': offset,
    };
    if (source != null) params['source'] = source;
    if (category != null) params['category'] = category;

    final response = await _client.get('/api/activities', queryParameters: params);
    final data = response.data as Map<String, dynamic>;
    final list = data['data'] as List;
    return list.map((e) => Activity.fromJson(e as Map<String, dynamic>)).toList();
  }

  /// 用户提交活动
  Future<bool> submitActivity(Map<String, dynamic> body) async {
    final response = await _client.post('/api/activities/submit', data: body);
    final data = response.data as Map<String, dynamic>;
    return data['success'] == true;
  }

  /// 点赞活动
  Future<bool> upvoteActivity(int activityId) async {
    final response = await _client.post('/api/activities/$activityId/upvote');
    final data = response.data as Map<String, dynamic>;
    return data['success'] == true;
  }

  /// 手动触发 Agent 采集（仅管理员）
  Future<bool> triggerAgentCollection() async {
    final response = await _client.post('/api/agent/run');
    final data = response.data as Map<String, dynamic>;
    return data['success'] == true;
  }
}
