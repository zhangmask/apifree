// 用户数据模型

class AppUser {
  final int? id;
  final String? email;
  final String? username;
  final String? avatarUrl;
  final String? role;
  final List<String> interests;
  final bool isVip;
  final String? vipExpiresAt;
  final int followerCount;
  final int submissionCount;
  final String? createdAt;

  AppUser({
    this.id,
    this.email,
    this.username,
    this.avatarUrl,
    this.role,
    this.interests = const [],
    this.isVip = false,
    this.vipExpiresAt,
    this.followerCount = 0,
    this.submissionCount = 0,
    this.createdAt,
  });

  factory AppUser.fromJson(Map<String, dynamic> json) {
    return AppUser(
      id: json['id'] as int?,
      email: json['email'] as String?,
      username: json['username'] as String?,
      avatarUrl: json['avatar_url'] as String?,
      role: json['role'] as String?,
      interests: json['interests'] != null
          ? List<String>.from(json['interests'] as List)
          : [],
      isVip: (json['is_vip'] as int?) == 1,
      vipExpiresAt: json['vip_expires_at'] as String?,
      followerCount: json['follower_count'] as int? ?? 0,
      submissionCount: json['submission_count'] as int? ?? 0,
      createdAt: json['created_at'] as String?,
    );
  }

  /// 用户提交活动的请求体
  Map<String, dynamic> toSubmissionJson() => {
        'username': username,
        'role': role,
        'interests': interests,
      };
}
