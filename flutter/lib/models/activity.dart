// 活动数据模型

enum ActivitySource {
  x('x', 'X'),
  xiaohongshu('xiaohongshu', '小红书'),
  community('community', '社区'),
  official('official', '官方收录'),
  ugc('ugc', '用户分享');

  final String value;
  final String label;
  const ActivitySource(this.value, this.label);

  static ActivitySource fromString(String? value) {
    return ActivitySource.values.firstWhere(
      (e) => e.value == value,
      orElse: () => ActivitySource.ugc,
    );
  }
}

enum ActivityCategory {
  llm('llm', '大模型', '🤖'),
  image('image', '图片生成', '🎨'),
  video('video', '视频生成', '🎬'),
  voice('voice', '语音合成', '🔊'),
  infra('infra', '基础设施', '☁️'),
  map('map', '地图API', '🗺️'),
  database('database', '数据库', '🗄️'),
  sms('sms', '短信通讯', '📱'),
  search('search', '搜索API', '🔍'),
  auth('auth', '认证服务', '🔐'),
  other('other', '其他', '📦');

  final String value;
  final String label;
  final String emoji;
  const ActivityCategory(this.value, this.label, this.emoji);

  static ActivityCategory fromString(String? value) {
    return ActivityCategory.values.firstWhere(
      (e) => e.value == value,
      orElse: () => ActivityCategory.other,
    );
  }
}

class Activity {
  final int? id;
  final ActivitySource source;
  final String sourceUrl;
  final String platform;
  final ActivityCategory category;
  final String title;
  final String description;
  final String benefitType;
  final String benefitAmount;
  final bool isTimeLimited;
  final String? startDate;
  final String? endDate;
  final double confidence;
  final String aiSummary;
  final String status;
  final int? submittedBy;
  final String? coverImage;
  final int upvotes;
  final String collectedAt;
  final String? createdAt;

  Activity({
    this.id,
    required this.source,
    required this.sourceUrl,
    required this.platform,
    required this.category,
    required this.title,
    required this.description,
    required this.benefitType,
    required this.benefitAmount,
    required this.isTimeLimited,
    this.startDate,
    this.endDate,
    required this.confidence,
    required this.aiSummary,
    required this.status,
    this.submittedBy,
    this.coverImage,
    required this.upvotes,
    required this.collectedAt,
    this.createdAt,
  });

  factory Activity.fromJson(Map<String, dynamic> json) {
    // 后端 category 存合并格式 "events/hackathon"，需拆分解析
    final catStr = json['category'] as String? ?? '';
    final mainCat = catStr.contains('/') ? catStr.split('/').first : catStr;
    return Activity(
      id: json['id'] as int?,
      source: ActivitySource.fromString(json['source'] as String?),
      sourceUrl: json['source_url'] as String? ?? '',
      platform: json['platform'] as String? ?? '',
      category: ActivityCategory.fromString(mainCat),
      title: json['title'] as String? ?? '',
      description: json['description'] as String? ?? '',
      benefitType: json['benefit_type'] as String? ?? '',
      benefitAmount: json['benefit_amount'] as String? ?? '',
      isTimeLimited: (json['is_time_limited'] as int?) == 1,
      startDate: json['start_date'] as String?,
      endDate: json['end_date'] as String?,
      confidence: (json['confidence'] as num?)?.toDouble() ?? 0,
      aiSummary: json['ai_summary'] as String? ?? '',
      status: json['status'] as String? ?? 'pending_review',
      submittedBy: json['submitted_by'] as int?,
      coverImage: json['cover_image'] as String?,
      upvotes: 0, // 点赞功能已下线
      collectedAt: json['collected_at'] as String? ?? '',
      createdAt: json['created_at'] as String?,
    );
  }

  /// 是否为限时短期活动（VIP 可见）
  bool get isShortTerm => isTimeLimited;

  /// 置信度等级
  String get confidenceLabel {
    if (confidence >= 0.8) return '高可信';
    if (confidence >= 0.5) return '中等';
    return '待验证';
  }
}
