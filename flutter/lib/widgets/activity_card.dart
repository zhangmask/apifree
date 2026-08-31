// 活动卡片组件

import 'package:flutter/material.dart';
import 'package:apifree/config/theme.dart';
import 'package:apifree/models/activity.dart';

class ActivityCard extends StatelessWidget {
  final Activity activity;
  final bool isVip;
  final VoidCallback? onTap;
  final VoidCallback? onUpvote;

  const ActivityCard({
    super.key,
    required this.activity,
    this.isVip = false,
    this.onTap,
    this.onUpvote,
  });

  @override
  Widget build(BuildContext context) {
    // 短期活动且非VIP → 锁定遮罩
    final isLocked = activity.isShortTerm && !isVip;

    return GestureDetector(
      onTap: onTap,
      child: Card(
        margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        child: Stack(
          children: [
            Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // 封面图
                  if (activity.coverImage != null && activity.coverImage!.isNotEmpty) ...[
                    ClipRRect(
                      borderRadius: BorderRadius.circular(8),
                      child: Image.network(
                        activity.coverImage!,
                        width: double.infinity,
                        height: 140,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => Container(
                          height: 140,
                          color: AppTheme.bgTertiary,
                          child: const Icon(Icons.image, size: 32, color: AppTheme.textHint),
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                  ],
                  // 第一行：分类标签 + 平台名 + 来源
                  _buildHeader(),
                  const SizedBox(height: 8),
                  // 标题
                  Text(
                    activity.title,
                    style: Theme.of(context).textTheme.titleMedium,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 6),
                  // AI摘要
                  if (activity.aiSummary.isNotEmpty)
                    Text(
                      activity.aiSummary,
                      style: Theme.of(context).textTheme.bodySmall,
                      maxLines: isLocked ? 1 : 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  const SizedBox(height: 10),
                  // 福利金额 + 限时标签
                  _buildBenefitRow(),
                  const SizedBox(height: 10),
                  // 底部：来源 + 点赞 + 时间
                  _buildFooter(),
                ],
              ),
            ),
            // VIP锁定遮罩
            if (isLocked) _buildLockOverlay(context),
          ],
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return Row(
      children: [
        // 分类标签
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
          decoration: BoxDecoration(
            color: AppTheme.bgTertiary,
            borderRadius: BorderRadius.circular(6),
          ),
          child: Text(
            '${activity.category.emoji} ${activity.category.label}',
            style: const TextStyle(fontSize: 11, color: AppTheme.textSecondary),
          ),
        ),
        const SizedBox(width: 8),
        // 平台名
        Expanded(
          child: Text(
            activity.platform,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: AppTheme.accent,
            ),
          ),
        ),
        // 来源标签
        Text(
          activity.source.label,
          style: const TextStyle(fontSize: 11, color: AppTheme.textHint),
        ),
      ],
    );
  }

  Widget _buildBenefitRow() {
    return Row(
      children: [
        // 福利金额
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(
            color: AppTheme.freeGreen.withValues(alpha: 0.15),
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: AppTheme.freeGreen.withValues(alpha: 0.3)),
          ),
          child: Text(
            activity.benefitAmount.isNotEmpty
                ? '🎁 ${activity.benefitAmount}'
                : '🎁 免费福利',
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: AppTheme.freeGreen,
            ),
          ),
        ),
        const Spacer(),
        // 限时标签
        if (activity.isShortTerm)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: AppTheme.warning.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(8),
            ),
            child: const Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.timer, size: 12, color: AppTheme.warning),
                SizedBox(width: 3),
                Text(
                  '限时',
                  style: TextStyle(fontSize: 11, color: AppTheme.warning),
                ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _buildFooter() {
    return Row(
      children: [
        // 来源标识
        const Icon(Icons.link, size: 12, color: AppTheme.textHint),
        const SizedBox(width: 4),
        Expanded(
          child: Text(
            activity.sourceUrl.isNotEmpty ? activity.sourceUrl : '未知来源',
            style: const TextStyle(fontSize: 11, color: AppTheme.textHint),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ),
        // 点赞数（已下线）
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          child: Text(
            '收藏 ${activity.upvotes}',
            style: const TextStyle(fontSize: 11, color: AppTheme.textHint),
          ),
        ),
      ],
    );
  }

  Widget _buildLockOverlay(BuildContext context) {
    return Positioned.fill(
      child: ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: BackdropFilter(
          filter: ColorFilter.mode(
            AppTheme.bgPrimary.withValues(alpha: 0.85),
            BlendMode.srcOver,
          ),
          child: Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.lock, color: AppTheme.vipGold, size: 32),
                const SizedBox(height: 8),
                const Text(
                  'VIP 专属福利',
                  style: TextStyle(
                    color: AppTheme.vipGold,
                    fontSize: 15,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '开通 VIP 查看短期限时活动',
                  style: TextStyle(
                    color: AppTheme.textSecondary.withValues(alpha: 0.7),
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
