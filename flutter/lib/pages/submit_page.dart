// 用户提交活动页

import 'package:flutter/material.dart';
import 'package:apifree/config/theme.dart';
import 'package:apifree/services/api_service.dart';

class SubmitPage extends StatefulWidget {
  const SubmitPage({super.key});

  @override
  State<SubmitPage> createState() => _SubmitPageState();
}

class _SubmitPageState extends State<SubmitPage> {
  final ApiService _api = ApiService();
  final _formKey = GlobalKey<FormState>();

  final _titleController = TextEditingController();
  final _platformController = TextEditingController();
  final _amountController = TextEditingController();
  final _descController = TextEditingController();
  final _urlController = TextEditingController();

  String _category = 'events';
  String _benefitType = 'token';
  bool _isTimeLimited = false;
  DateTime? _endDate;
  bool _isSubmitting = false;

  final List<Map<String, String>> _categories = [
    {'value': 'events', 'label': '活动概览'},
    {'value': 'products', 'label': '产品推荐'},
    {'value': 'api', 'label': 'API 福利'},
    {'value': 'news', 'label': 'AI 资讯'},
    {'value': 'cases', 'label': '实践案例'},
  ];

  final List<Map<String, String>> _benefitTypes = [
    {'value': 'token', 'label': 'Token 额度'},
    {'value': 'credit', 'label': '金额/积分'},
    {'value': 'free_tier', 'label': '免费套餐'},
    {'value': 'trial', 'label': '试用权限'},
  ];

  @override
  void dispose() {
    _titleController.dispose();
    _platformController.dispose();
    _amountController.dispose();
    _descController.dispose();
    _urlController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.bgPrimary,
      appBar: AppBar(title: const Text('分享福利')),
      body: Form(
        key: _formKey,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // 提示
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppTheme.accent.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.lightbulb_outline, color: AppTheme.accent, size: 18),
                    SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        '分享的福利经审核后展示，点赞越多曝光越高',
                        style: TextStyle(color: AppTheme.textSecondary, fontSize: 13),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              // 标题
              _buildLabel('活动标题'),
              _buildInput(_titleController, '如：智谱AI新用户送2000万Token', required: true),
              const SizedBox(height: 16),
              // 平台
              _buildLabel('平台名称'),
              _buildInput(_platformController, '如：智谱AI / Cloudflare / OpenAI', required: true),
              const SizedBox(height: 16),
              // 分类
              _buildLabel('分类'),
              _buildChipSelector(_categories, _category, (v) => setState(() => _category = v)),
              const SizedBox(height: 16),
              // 福利类型
              _buildLabel('福利类型'),
              _buildChipSelector(_benefitTypes, _benefitType, (v) => setState(() => _benefitType = v)),
              const SizedBox(height: 16),
              // 福利数量
              _buildLabel('福利数量'),
              _buildInput(_amountController, '如：2000万Token / \$10额度'),
              const SizedBox(height: 16),
              // 详细描述
              _buildLabel('详细描述'),
              _buildInput(_descController, '活动规则、领取方式等', maxLines: 4),
              const SizedBox(height: 16),
              // 来源链接
              _buildLabel('来源链接'),
              _buildInput(_urlController, 'https://...'),
              const SizedBox(height: 16),
              // 是否限时
              _buildLabel('活动类型'),
              _buildSwitchRow(
                '短期限时活动',
                '勾选后仅 VIP 用户可见详情',
                _isTimeLimited,
                (v) => setState(() => _isTimeLimited = v),
              ),
              if (_isTimeLimited) ...[
                const SizedBox(height: 12),
                _buildEndDatePicker(),
              ],
              const SizedBox(height: 28),
              // 提交按钮
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.accent,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                  ),
                  onPressed: _isSubmitting ? null : _handleSubmit,
                  child: _isSubmitting
                      ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                      : const Text('提交分享', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildLabel(String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Text(text, style: const TextStyle(color: AppTheme.textSecondary, fontSize: 14, fontWeight: FontWeight.w600)),
    );
  }

  Widget _buildInput(TextEditingController controller, String hint, {bool required = false, int maxLines = 1}) {
    return TextFormField(
      controller: controller,
      maxLines: maxLines,
      validator: required ? (v) => (v == null || v.isEmpty) ? '请填写此项' : null : null,
      style: const TextStyle(color: AppTheme.textPrimary, fontSize: 14),
      decoration: InputDecoration(
        hintText: hint,
        hintStyle: const TextStyle(color: AppTheme.textHint, fontSize: 14),
        filled: true,
        fillColor: AppTheme.bgSecondary,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: AppTheme.bgTertiary),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: AppTheme.bgTertiary),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(10),
          borderSide: const BorderSide(color: AppTheme.accent),
        ),
      ),
    );
  }

  Widget _buildChipSelector(List<Map<String, String>> options, String selected, ValueChanged<String> onTap) {
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: options.map((opt) {
        final isSelected = opt['value'] == selected;
        return GestureDetector(
          onTap: () => onTap(opt['value']!),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(
              color: isSelected ? AppTheme.accent : AppTheme.bgSecondary,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: isSelected ? AppTheme.accent : AppTheme.bgTertiary),
            ),
            child: Text(
              opt['label']!,
              style: TextStyle(
                fontSize: 13,
                color: isSelected ? Colors.white : AppTheme.textSecondary,
              ),
            ),
          ),
        );
      }).toList(),
    );
  }

  Widget _buildSwitchRow(String title, String subtitle, bool value, ValueChanged<bool> onChanged) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppTheme.bgSecondary,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(color: AppTheme.textPrimary, fontSize: 14)),
                const SizedBox(height: 2),
                Text(subtitle, style: const TextStyle(color: AppTheme.textHint, fontSize: 12)),
              ],
            ),
          ),
          Switch(value: value, onChanged: onChanged, activeColor: AppTheme.accent),
        ],
      ),
    );
  }

  Widget _buildEndDatePicker() {
    return GestureDetector(
      onTap: () async {
        final date = await showDatePicker(
          context: context,
          initialDate: DateTime.now().add(const Duration(days: 7)),
          firstDate: DateTime.now(),
          lastDate: DateTime.now().add(const Duration(days: 365)),
        );
        if (date != null) setState(() => _endDate = date);
      },
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: AppTheme.bgSecondary,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Row(
          children: [
            const Icon(Icons.calendar_today, size: 18, color: AppTheme.accent),
            const SizedBox(width: 8),
            Text(
              _endDate != null
                  ? '结束日期: ${_endDate!.year}-${_endDate!.month}-${_endDate!.day}'
                  : '选择结束日期',
              style: TextStyle(color: _endDate != null ? AppTheme.textPrimary : AppTheme.textHint, fontSize: 14),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _handleSubmit() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _isSubmitting = true);
    try {
      final success = await _api.submitActivity({
        'title': _titleController.text,
        'platform': _platformController.text,
        'main_cat': _category,
        'sub_cat': _isTimeLimited ? 'short' : 'long',
        'benefit_type': _benefitType,
        'benefit_amount': _amountController.text,
        'description': _descController.text,
        'source_url': _urlController.text,
        'is_time_limited': _isTimeLimited,
        'end_date': _endDate != null
            ? '${_endDate!.year}-${_endDate!.month.toString().padLeft(2, '0')}-${_endDate!.day.toString().padLeft(2, '0')}'
            : null,
      });

      if (mounted) {
        if (success) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('提交成功，等待审核'), backgroundColor: AppTheme.freeGreen),
          );
          Navigator.pop(context);
        } else {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('提交失败，请重试'), backgroundColor: AppTheme.warning),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: const Text('网络错误，请稍后重试'), backgroundColor: AppTheme.warning),
        );
      }
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }
}
