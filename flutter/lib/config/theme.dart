// 应用主题配置
// 遵循用户偏好：清晰色彩分层对比，反对大面积单色背景

import 'package:flutter/material.dart';

class AppTheme {
  // 色彩分层：黑色 → 深黑 → 深灰 → 中灰 → 浅灰
  // 暗色主题（默认）
  static const Color _bgPrimary = Color(0xFF0D0D0D);     // 深黑背景
  static const Color _bgSecondary = Color(0xFF1A1A1A);   // 卡片背景
  static const Color _bgTertiary = Color(0xFF262626);    // 次级元素
  static const Color _divider = Color(0xFF333333);       // 分割线
  static const Color _textPrimary = Color(0xFFF5F5F5);   // 主文字
  static const Color _textSecondary = Color(0xFFA0A0A0); // 次文字
  static const Color _textHint = Color(0xFF666666);      // 提示文字
  static const Color _accent = Color(0xFF6C5CE7);        // 主强调色（紫）
  static const Color _accentSecondary = Color(0xFF00B894); // 次强调色（绿，表示免费/福利）
  static const Color _warning = Color(0xFFE17055);       // 限时活动标记
  static const Color _vip = Color(0xFFFDCB6E);           // VIP 标记（金）

  static ThemeData get darkTheme => ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    scaffoldBackgroundColor: _bgPrimary,
    colorScheme: const ColorScheme.dark(
      primary: _accent,
      secondary: _accentSecondary,
      surface: _bgSecondary,
      error: _warning,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: _bgPrimary,
      foregroundColor: _textPrimary,
      elevation: 0,
      centerTitle: true,
    ),
    cardTheme: CardThemeData(
      color: _bgSecondary,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: _divider, width: 0.5),
      ),
    ),
    bottomNavigationBarTheme: const BottomNavigationBarThemeData(
      backgroundColor: _bgSecondary,
      selectedItemColor: _accent,
      unselectedItemColor: _textHint,
      type: BottomNavigationBarType.fixed,
      elevation: 8,
    ),
    dividerTheme: const DividerThemeData(
      color: _divider,
      thickness: 0.5,
    ),
    textTheme: const TextTheme(
      titleLarge: TextStyle(color: _textPrimary, fontWeight: FontWeight.bold, fontSize: 20),
      titleMedium: TextStyle(color: _textPrimary, fontWeight: FontWeight.w600, fontSize: 16),
      bodyLarge: TextStyle(color: _textPrimary, fontSize: 15),
      bodyMedium: TextStyle(color: _textSecondary, fontSize: 14),
      bodySmall: TextStyle(color: _textHint, fontSize: 12),
    ),
  );

  // 便捷颜色访问
  static const Color bgPrimary = _bgPrimary;
  static const Color bgSecondary = _bgSecondary;
  static const Color bgTertiary = _bgTertiary;
  static const Color textPrimary = _textPrimary;
  static const Color textSecondary = _textSecondary;
  static const Color textHint = _textHint;
  static const Color accent = _accent;
  static const Color freeGreen = _accentSecondary;
  static const Color warning = _warning;
  static const Color vipGold = _vip;
}
