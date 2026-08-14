// 活动详情页

import 'package:flutter/material.dart';
import 'package:apifree/config/theme.dart';
import 'package:apifree/models/activity.dart';
import 'package:apifree/services/api_service.dart';

class ActivityDetailPage extends StatefulWidget {
  final Activity activity;
  final bool isVip;

  const ActivityDetailPage({
    super.key,
    required this.activity,
    this.isVip = false,
  });

  @override
  State<ActivityDetailPage> createState() => _ActivityDetailPageState();
}

class _ActivityDetailPageState extends State<ActivityDetailPage> {
  final ApiService _api = ApiService();
  late Activity _activity;
  bool _isUpvoted = false;

  @override
  void initState() {
    super.initState();
    _activity = widget.activity;
  }

  @override
  Widget build(BuildContext context) {
    final isLocked = _activity.isShortTerm && !widget.isVip;

    return Scaffold(
      backgroundColor: AppTheme.bgPrimary,
      appBar: AppBar(
        title: Text(_activity.platform),
        actions: [
          IconButton(
            icon: const Icon(Icons.share_outlined),
            onPressed: () {
              // TODO: 分享功能
            },
          ),
        ],
      ),
      body: isLocked ? _buildLockedView() : _buildDetailContent(),
      bottomNavigationBar: _buildBottomBar(),
    );
  }

  Widget _buildDetailContent() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // 分类 + 来源
          _buildTags(),
          const SizedBox(height: 16),
          // 标题
          Text(_activity.title, style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 12),
          // 福利金额大字展示
          _buildBenefitCard(),
          const SizedBox(height: 20),
          // AI 摘要
          if (_activity.aiSummary.isNotEmpty) ...[
            _buildSectionTitle('AI 分析'),
            const SizedBox(height: 8),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppTheme.bgTertiary,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppTheme.accent.withValues(alpha: 0.3)),
              ),
              child: Text(_activity.aiSummary, style: const TextStyle(color: AppTheme.textSecondary, fontSize: 14)),
            ),
            const SizedBox(height: 20),
          ],
          // 详细描述
          _buildSectionTitle('活动详情'),
          const SizedBox(height: 8),
          Text(
            _activity.description.isNotEmpty ? _activity.description : '暂无详细描述',
            style: const TextStyle(color: AppTheme.textSecondary, fontSize: 14, height: 1.6),
          ),
          const SizedBox(height: 20),
          // 时效信息
          _buildTimeInfo(),
          const SizedBox(height: 20),
          // 来源链接
          if (_activity.sourceUrl.isNotEmpty) ...[
            _buildSectionTitle('来源链接'),
            const SizedBox(height: 8),
            _buildSourceLink(),
          ],
        ],
      ),
    );
  }

  Widget _buildTags() {
    return Wrap(
      spacing: 8,
      children: [
        _tag('${_activity.category.emoji} ${_activity.category.label}', AppTheme.bgTertiary, AppTheme.textSecondary),
        _tag(_activity.source.label, AppTheme.bgTertiary, AppTheme.textSecondary),
        if (_activity.isShortTerm)
          _tag('限时活动', AppTheme.warning.withValues(alpha: 0.15), AppTheme.warning),
        _tag('可信度: ${_activity.confidenceLabel}', AppTheme.bgTertiary, AppTheme.textHint),
      ],
    );
  }

  Widget _tag(String text, Color bg, Color fg) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(6)),
      child: Text(text, style: TextStyle(fontSize: 12, color: fg)),
    );
  }

  Widget _buildBenefitCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [AppTheme.freeGreen.withValues(alpha: 0.2), AppTheme.bgSecondary],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppTheme.freeGreen.withValues(alpha: 0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('🎁 福利内容', style: TextStyle(color: AppTheme.textHint, fontSize: 13)),
          const SizedBox(height: 8),
          Text(
            _activity.benefitAmount.isNotEmpty ? _activity.benefitAmount : '免费福利',
            style: const TextStyle(color: AppTheme.freeGreen, fontSize: 26, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 4),
          Text(
            '类型: ${_activity.benefitType}',
            style: const TextStyle(color: AppTheme.textSecondary, fontSize: 13),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionTitle(String title) {
    return Text(
      title,
      style: const TextStyle(color: AppTheme.textPrimary, fontSize: 16, fontWeight: FontWeight.bold),
    );
  }

  Widget _buildTimeInfo() {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppTheme.bgSecondary,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        children: [
          _infoRow('开始时间', _activity.startDate ?? '未知'),
          const Divider(height: 20),
          _infoRow('结束时间', _activity.endDate ?? '长期有效'),
          const Divider(height: 20),
          _infoRow('采集时间', _activity.collectedAt.substring(0, 10)),
        ],
      ),
    );
  }

  Widget _infoRow(String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: const TextStyle(color: AppTheme.textHint, fontSize: 13)),
        Text(value, style: const TextStyle(color: AppTheme.textSecondary, fontSize: 13)),
      ],
    );
  }

  Widget _buildSourceLink() {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppTheme.bgSecondary,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        children: [
          const Icon(Icons.open_in_new, size: 16, color: AppTheme.accent),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              _activity.sourceUrl,
              style: const TextStyle(color: AppTheme.accent, fontSize: 13),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildLockedView() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.lock_outline, size: 64, color: AppTheme.vipGold),
            const SizedBox(height: 16),
            const Text('VIP 专属福利', style: TextStyle(color: AppTheme.vipGold, fontSize: 20, fontWeight: FontWeight.bold)),
            const SizedBox(height: 8),
            const Text(
              '这是短期限时活动，仅 VIP 用户可查看详情',
              textAlign: TextAlign.center,
              style: TextStyle(color: AppTheme.textSecondary, fontSize: 14),
            ),
            const SizedBox(height: 24),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.vipGold,
                  foregroundColor: AppTheme.bgPrimary,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                onPressed: () {
                  // TODO: 跳转 VIP 购买页
                },
                child: const Text('开通 VIP', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBottomBar() {
    return SafeArea(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        decoration: const BoxDecoration(
          color: AppTheme.bgSecondary,
          border: Border(top: BorderSide(color: AppTheme.bgTertiary)),
        ),
        child: Row(
          children: [
            // 点赞
            GestureDetector(
              onTap: _handleUpvote,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                decoration: BoxDecoration(
                  color: _isUpvoted ? AppTheme.accent.withValues(alpha: 0.2) : AppTheme.bgTertiary,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Row(
                  children: [
                    Icon(
                      _isUpvoted ? Icons.arrow_upward : Icons.arrow_upward_outlined,
                      size: 18,
                      color: _isUpvoted ? AppTheme.accent : AppTheme.textSecondary,
                    ),
                    const SizedBox(width: 6),
                    Text(
                      '${_activity.upvotes + (_isUpvoted ? 1 : 0)}',
                      style: TextStyle(
                        color: _isUpvoted ? AppTheme.accent : AppTheme.textSecondary,
                        fontSize: 14,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(width: 12),
            // 领取福利按钮
            Expanded(
              child: ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.freeGreen,
                  foregroundColor: AppTheme.bgPrimary,
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                onPressed: () {
                  // TODO: 跳转领取页面
                },
                icon: const Icon(Icons.card_giftcode, size: 18),
                label: const Text('领取福利', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _handleUpvote() async {
    if (_isUpvoted) return;
    try {
      await _api.upvoteActivity(_activity.id!);
      setState(() => _isUpvoted = true);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('点赞失败'), backgroundColor: AppTheme.warning),
        );
      }
    }
  }
}
