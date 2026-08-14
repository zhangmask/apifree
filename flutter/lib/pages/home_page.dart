// 首页 - 活动列表

import 'package:flutter/material.dart';
import 'package:apifree/config/theme.dart';
import 'package:apifree/models/activity.dart';
import 'package:apifree/services/api_service.dart';
import 'package:apifree/widgets/activity_card.dart';
import 'package:apifree/pages/activity_detail_page.dart';

class HomePage extends StatefulWidget {
  final bool isVip;

  const HomePage({super.key, this.isVip = false});

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> with SingleTickerProviderStateMixin {
  final ApiService _api = ApiService();
  late TabController _tabController;
  List<Activity> _activities = [];
  bool _isLoading = false;
  bool _hasError = false;

  // 分类筛选
  final List<String> _categories = ['全部', '大模型', '图片生成', '视频生成', '语音', '基础设施'];
  final List<String?> _categoryValues = [null, 'llm', 'image', 'video', 'voice', 'infra'];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _tabController.addListener(() {
      if (!_tabController.indexIsChanging) _loadActivities();
    });
    _loadActivities();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadActivities() async {
    setState(() {
      _isLoading = true;
      _hasError = false;
    });
    try {
      // tab 0 = 官方收录, tab 1 = 用户分享
      final source = _tabController.index == 0 ? 'official' : 'ugc';
      final result = await _api.getActivities(source: source, limit: 30);
      setState(() {
        _activities = result;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _isLoading = false;
        _hasError = true;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.bgPrimary,
      appBar: AppBar(
        title: const Text('API 福利聚合'),
        bottom: TabBar(
          controller: _tabController,
          tabs: const [
            Tab(text: '官方收录'),
            Tab(text: '用户分享'),
          ],
          labelColor: AppTheme.accent,
          unselectedLabelColor: AppTheme.textHint,
          indicatorColor: AppTheme.accent,
        ),
      ),
      body: Column(
        children: [
          // 分类筛选条
          _buildCategoryFilter(),
          // 内容列表
          Expanded(child: _buildBody()),
        ],
      ),
    );
  }

  Widget _buildCategoryFilter() {
    return Container(
      height: 44,
      color: AppTheme.bgSecondary,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
        itemCount: _categories.length,
        itemBuilder: (context, index) {
          final isSelected = index == 0; // TODO: 接入选中状态
          return GestureDetector(
            onTap: () {
              // TODO: 筛选分类
            },
            child: Container(
              margin: const EdgeInsets.only(right: 8),
              padding: const EdgeInsets.symmetric(horizontal: 14),
              decoration: BoxDecoration(
                color: isSelected ? AppTheme.accent : AppTheme.bgTertiary,
                borderRadius: BorderRadius.circular(16),
              ),
              alignment: Alignment.center,
              child: Text(
                _categories[index],
                style: TextStyle(
                  fontSize: 13,
                  color: isSelected ? Colors.white : AppTheme.textSecondary,
                  fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildBody() {
    if (_isLoading) {
      return const Center(child: CircularProgressIndicator(color: AppTheme.accent));
    }
    if (_hasError) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, size: 48, color: AppTheme.textHint),
            const SizedBox(height: 12),
            const Text('加载失败', style: TextStyle(color: AppTheme.textSecondary)),
            const SizedBox(height: 12),
            TextButton(
              onPressed: _loadActivities,
              child: const Text('重试'),
            ),
          ],
        ),
      );
    }
    if (_activities.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('🐑', style: TextStyle(fontSize: 48)),
            const SizedBox(height: 12),
            const Text('暂无福利活动', style: TextStyle(color: AppTheme.textSecondary)),
            const SizedBox(height: 4),
            const Text('Agent 正在采集中...', style: TextStyle(color: AppTheme.textHint, fontSize: 12)),
          ],
        ),
      );
    }
    return RefreshIndicator(
      color: AppTheme.accent,
      onRefresh: _loadActivities,
      child: ListView.builder(
        padding: const EdgeInsets.only(top: 4, bottom: 80),
        itemCount: _activities.length,
        itemBuilder: (context, index) {
          final activity = _activities[index];
          return ActivityCard(
            activity: activity,
            isVip: widget.isVip,
            onTap: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => ActivityDetailPage(
                    activity: activity,
                    isVip: widget.isVip,
                  ),
                ),
              );
            },
            onUpvote: () async {
              try {
                await _api.upvoteActivity(activity.id!);
                _loadActivities();
              } catch (e) {
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('点赞失败'), backgroundColor: AppTheme.warning),
                  );
                }
              }
            },
          );
        },
      ),
    );
  }
}
