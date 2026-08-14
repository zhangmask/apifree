// 个人中心页

import 'package:flutter/material.dart';
import 'package:apifree/config/theme.dart';

class ProfilePage extends StatelessWidget {
  final bool isVip;

  const ProfilePage({super.key, this.isVip = false});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.bgPrimary,
      appBar: AppBar(title: const Text('我的')),
      body: SingleChildScrollView(
        child: Column(
          children: [
            // 用户信息卡片
            _buildUserCard(),
            const SizedBox(height: 16),
            // VIP 卡片
            _buildVipCard(context),
            const SizedBox(height: 16),
            // 统计数据
            _buildStatsRow(),
            const SizedBox(height: 16),
            // 功能菜单
            _buildMenuSection(context),
          ],
        ),
      ),
    );
  }

  Widget _buildUserCard() {
    return Container(
      margin: const EdgeInsets.all(16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppTheme.bgSecondary,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        children: [
          // 头像
          Container(
            width: 64,
            height: 64,
            decoration: BoxDecoration(
              color: AppTheme.accent.withValues(alpha: 0.2),
              borderRadius: BorderRadius.circular(32),
              border: Border.all(color: AppTheme.accent, width: 2),
            ),
            child: const Icon(Icons.person, size: 32, color: AppTheme.accent),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Text('未登录', style: TextStyle(color: AppTheme.textPrimary, fontSize: 18, fontWeight: FontWeight.bold)),
                    if (isVip) ...[
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(
                          color: AppTheme.vipGold,
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: const Text('VIP', style: TextStyle(color: AppTheme.bgPrimary, fontSize: 11, fontWeight: FontWeight.bold)),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 4),
                const Text('点击登录 / 注册', style: TextStyle(color: AppTheme.textHint, fontSize: 13)),
              ],
            ),
          ),
          const Icon(Icons.chevron_right, color: AppTheme.textHint),
        ],
      ),
    );
  }

  Widget _buildVipCard(BuildContext context) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [AppTheme.vipGold.withValues(alpha: 0.2), AppTheme.bgSecondary],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppTheme.vipGold.withValues(alpha: 0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.workspace_premium, color: AppTheme.vipGold, size: 24),
              const SizedBox(width: 8),
              const Text('VIP 会员', style: TextStyle(color: AppTheme.vipGold, fontSize: 18, fontWeight: FontWeight.bold)),
              const Spacer(),
              if (isVip)
                const Text('已开通', style: TextStyle(color: AppTheme.freeGreen, fontSize: 13))
              else
                const Text('未开通', style: TextStyle(color: AppTheme.textHint, fontSize: 13)),
            ],
          ),
          const SizedBox(height: 12),
          const Text(
            '• 查看所有短期限时活动\n• 每周定制化福利推送\n• 优先体验新功能',
            style: TextStyle(color: AppTheme.textSecondary, fontSize: 13, height: 1.8),
          ),
          if (!isVip) ...[
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.vipGold,
                  foregroundColor: AppTheme.bgPrimary,
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                onPressed: () {
                  // TODO: 跳转 VIP 购买
                },
                child: const Text('开通 VIP', style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildStatsRow() {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      child: Row(
        children: [
          _statItem('0', '我的分享'),
          _statItem('0', '我的点赞'),
          _statItem('0', '关注'),
          _statItem('0', '粉丝'),
        ],
      ),
    );
  }

  Widget _statItem(String value, String label) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 14),
        margin: const EdgeInsets.symmetric(horizontal: 4),
        decoration: BoxDecoration(
          color: AppTheme.bgSecondary,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Column(
          children: [
            Text(value, style: const TextStyle(color: AppTheme.textPrimary, fontSize: 20, fontWeight: FontWeight.bold)),
            const SizedBox(height: 4),
            Text(label, style: const TextStyle(color: AppTheme.textHint, fontSize: 12)),
          ],
        ),
      ),
    );
  }

  Widget _buildMenuSection(BuildContext context) {
    final menus = [
      {'icon': Icons.person_outline, 'title': '编辑资料', 'subtitle': '设置身份和关注方向'},
      {'icon': Icons.notifications_outlined, 'title': '推送设置', 'subtitle': '每周福利推送'},
      {'icon': Icons.history, 'title': '浏览历史', 'subtitle': '最近查看的活动'},
      {'icon': Icons.favorite_outline, 'title': '我的收藏', 'subtitle': '收藏的福利活动'},
      {'icon': Icons.feedback_outlined, 'title': '意见反馈', 'subtitle': '帮我们改进'},
      {'icon': Icons.info_outline, 'title': '关于我们', 'subtitle': '版本 v1.0.0'},
    ];

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      decoration: BoxDecoration(
        color: AppTheme.bgSecondary,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        children: menus.map((menu) {
          return _menuItem(
            menu['icon'] as IconData,
            menu['title'] as String,
            menu['subtitle'] as String,
            onTap: () {
              // TODO: 路由跳转
            },
          );
        }).toList(),
      ),
    );
  }

  Widget _menuItem(IconData icon, String title, String subtitle, {VoidCallback? onTap}) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        decoration: const BoxDecoration(
          border: Border(bottom: BorderSide(color: AppTheme.bgTertiary, width: 0.5)),
        ),
        child: Row(
          children: [
            Icon(icon, size: 22, color: AppTheme.accent),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(color: AppTheme.textPrimary, fontSize: 15)),
                  const SizedBox(height: 2),
                  Text(subtitle, style: const TextStyle(color: AppTheme.textHint, fontSize: 12)),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, size: 20, color: AppTheme.textHint),
          ],
        ),
      ),
    );
  }
}
