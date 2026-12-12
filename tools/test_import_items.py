# -*- coding: utf-8 -*-
"""import_items 的单元测试。运行：python tools/test_import_items.py"""
import json
import os
import sys
import unittest
from datetime import date, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_items as im  # noqa: E402

TODAY = im.TODAY


def d(offset):
    return (TODAY + timedelta(days=offset)).isoformat()


def good(**kw):
    base = {
        'source': 'official',
        'source_url': 'https://cloud.siliconflow.cn/user/register',
        'platform': 'SiliconFlow 硅基流动',
        'main_cat': 'api',
        'sub_cat': 'long',
        'title': 'SiliconFlow 硅基流动 · 新用户免费 14 元额度',
        'description': '国产一站式大模型云平台，新注册用户赠送 14 元 API 额度，接口兼容 OpenAI SDK，'
                       '另有 Qwen、GLM 等多款常驻免费模型，无需绑定信用卡即可领取。',
        'benefit_type': 'free_tier',
        'benefit_amount': '14 元',
        'quota_amount': '14 元',
        'value_level': 'A',
        'source_tier': 'T4',
        'channel_type': '第三方平台',
        'need_card': 0,
        'is_time_limited': 0,
        'tags': '送 Token,免费额度',
    }
    base.update(kw)
    return base


class TestDeepLink(unittest.TestCase):
    def test_root_is_not_deep(self):
        self.assertFalse(im.deep_link('https://example.com'))
        self.assertFalse(im.deep_link('https://example.com/'))

    def test_path_is_deep(self):
        self.assertTrue(im.deep_link('https://example.com/a/b'))
        self.assertTrue(im.deep_link('https://www.kaggle.com/competitions/titanic'))

    def test_query_or_numeric_is_deep(self):
        self.assertTrue(im.deep_link('https://example.com/item?iss=123'))
        self.assertTrue(im.deep_link('https://example.com/1234'))

    def test_list_page_flagged(self):
        # 真实踩过的坑：Kaggle 只给到列表页
        self.assertFalse(im.deep_link('https://www.kaggle.com/competitions'))


class TestTier(unittest.TestCase):
    def test_p0(self):
        self.assertEqual(im.tier_of({'deadline': d(5)}), 'P0')

    def test_p1(self):
        self.assertEqual(im.tier_of({'deadline': d(20)}), 'P1')

    def test_p2(self):
        self.assertEqual(im.tier_of({'deadline': d(60)}), 'P2')

    def test_p3_far(self):
        self.assertEqual(im.tier_of({'deadline': d(200)}), 'P3')

    def test_expired(self):
        self.assertEqual(im.tier_of({'deadline': d(-1)}), 'X')

    def test_evergreen(self):
        self.assertEqual(im.tier_of({'is_time_limited': 0}), 'P3')

    def test_missing_date_time_limited(self):
        self.assertEqual(im.tier_of({'is_time_limited': 1}), '?')

    def test_deadline_wins_over_end_date(self):
        self.assertEqual(im.tier_of({'deadline': d(10), 'end_date': d(100)}), 'P1')


class TestGroupInfer(unittest.TestCase):
    def test_data_ai_platforms_map_to_algorithm_groups(self):
        self.assertEqual(im.infer_group({'platform': 'Kaggle'}), 'kaggle_competitions')
        self.assertEqual(im.infer_group({'platform': '阿里云天池'}), 'tianchi_official')
        self.assertEqual(im.infer_group({'platform': '讯飞开放平台'}), 'xfyun_official')
        self.assertEqual(im.infer_group({'platform': 'DataFountain'}), 'datafountain_official')

    def test_aigc_platforms_stay_aigc(self):
        self.assertEqual(im.infer_group({'platform': 'TapNow'}), 'tapnow_arena')
        self.assertEqual(im.infer_group({'platform': '可灵 AI'}), 'kling_ai')
        self.assertEqual(im.infer_group({'platform': '即梦 AI'}), 'jimeng_ai')

    def test_unknown_platform_returns_none(self):
        self.assertIsNone(im.infer_group({'platform': '某个没见过的平台'}))


class TestValidate(unittest.TestCase):
    def test_good_record(self):
        self.assertEqual(im.validate(good()), [])

    def test_short_title(self):
        errs = im.validate(good(title='短标题'))
        self.assertTrue(any('标题长度' in e for e in errs))

    def test_placeholder_title(self):
        errs = im.validate(good(title='登录后查看短期活动 SiliconFlow'))
        self.assertTrue(any('占位' in e for e in errs))

    def test_template_description(self):
        errs = im.validate(good(description='free-for.dev 收录的长期免费 API，随时可能变化，请以官网为准，谢谢配合。'))
        self.assertTrue(any('模板' in e for e in errs))

    def test_event_needs_deep_link(self):
        errs = im.validate(good(main_cat='events', sub_cat='hackathon',
                                source_url='https://www.kaggle.com/competitions',
                                deadline=d(30), source_tier='—', channel_type='模型厂商官方'))
        self.assertTrue(any('深链' in e for e in errs))

    def test_event_needs_date(self):
        errs = im.validate(good(main_cat='events', sub_cat='hackathon',
                                source_url='https://example.com/event/1',
                                deadline=None, end_date=None,
                                source_tier='—', channel_type='模型厂商官方'))
        self.assertTrue(any('截止日期' in e for e in errs))

    def test_event_without_cash_prize_rejected(self):
        errs = im.validate(good(
            main_cat='events', sub_cat='aigc',
            source_url='https://example.com/event/1', deadline=d(30),
            benefit_amount='免费参赛', quota_amount='',
            description='这是一个用于测试的赛事说明，内容完整但故意没有写任何现金奖金额度，'
                       '用来验证导入器会拒收无奖金赛事。',
            source_tier='—', channel_type='模型厂商官方'))
        self.assertTrue(any('现金奖金' in e for e in errs))

    def test_event_with_cash_prize_passes(self):
        errs = im.validate(good(
            main_cat='events', sub_cat='aigc',
            source_url='https://example.com/event/1', deadline=d(30),
            benefit_amount='总奖金 100 万元现金', quota_amount='100 万元',
            description='这是一个用于测试的赛事说明，总奖金一百万元现金，面向 AI 视频创作者，'
                       '作品需使用 AI 生成，报名与评审规则见官网。',
            source_tier='—', channel_type='模型厂商官方'))
        self.assertEqual(errs, [])

    def test_big_compute_tag_below_20_usd_rejected(self):
        errs = im.validate(good(
            main_cat='events', sub_cat='aigc',
            source_url='https://example.com/event/1', deadline=d(30),
            benefit_amount='总奖金 $100,000 现金', quota_amount='$10 算力补贴',
            description='这是一个用于测试的赛事说明，总奖金十万美元现金，另提供 10 美元算力补贴，'
                       '面向 AI 视频创作者，报名与评审规则见官网。',
            tags='有奖金,大额算力补贴',
            source_tier='—', channel_type='模型厂商官方'))
        self.assertTrue(any('大额算力补贴' in e for e in errs))

    def test_big_compute_tag_at_20_usd_passes(self):
        errs = im.validate(good(
            main_cat='events', sub_cat='aigc',
            source_url='https://example.com/event/1', deadline=d(30),
            benefit_amount='总奖金 $100,000 现金', quota_amount='$50 算力补贴',
            description='这是一个用于测试的赛事说明，总奖金十万美元现金，另提供 50 美元算力补贴，'
                       '面向 AI 视频创作者，报名与评审规则见官网。',
            tags='有奖金,大额算力补贴',
            source_tier='—', channel_type='模型厂商官方'))
        self.assertEqual(errs, [])

    def test_big_compute_tag_rmb_boundary(self):
        self.assertTrue(im.has_big_compute_subsidy({'description': '提供 ¥144 算力补贴'}))
        self.assertFalse(im.has_big_compute_subsidy({'description': '提供 ¥143 算力补贴'}))

    def test_api_needs_source_and_channel(self):
        errs = im.validate(good(source_tier=None, channel_type=None))
        self.assertTrue(any('source_tier' in e for e in errs))
        self.assertTrue(any('channel_type' in e for e in errs))

    def test_a_level_needs_quota(self):
        errs = im.validate(good(benefit_amount=None, quota_amount=None))
        self.assertTrue(any('额度' in e for e in errs))

    def test_bad_enum(self):
        errs = im.validate(good(main_cat='discount', sub_cat='x'))
        self.assertTrue(any('main_cat' in e for e in errs))


class TestScore(unittest.TestCase):
    def test_full_score(self):
        self.assertGreaterEqual(im.score(good()), 4)

    def test_weak_score(self):
        weak = good(source_url='https://example.com', description='x' * 41,
                    benefit_amount='免费', quota_amount=None, main_cat='events',
                    sub_cat='contest', source_tier=None, channel_type=None,
                    deadline=None, is_time_limited=None, valid_until=None)
        self.assertLess(im.score(weak), 2)


class TestBuildSql(unittest.TestCase):
    def test_escaping_and_columns(self):
        r = good(title="SiliconFlow 硅基流动 · 新人 14 元 O'Reilly 额度")
        r['_tier'], r['_grade'], r['_status'], r['_confidence'] = 'P3', '高', 'approved', 0.9
        sql = im.build_sql([r], '2026-11-30')
        self.assertTrue(sql.startswith('INSERT INTO activities ('))
        self.assertIn("O''Reilly", sql)          # 单引号被转义
        self.assertIn("'2026-11-30'", sql)       # 批次写入
        self.assertIn("'approved'", sql)
        self.assertEqual(sql.count(');'), 1)

    def test_null_handling(self):
        r = good(deadline=None, valid_until=None, cover_image=None)
        r['_tier'], r['_grade'], r['_status'], r['_confidence'] = 'P3', '中', 'pending_review', 0.6
        sql = im.build_sql([r], 'b1')
        self.assertIn(',NULL,', sql)

    def test_json_extra(self):
        r = good(extra_data={'model': 'Qwen'})
        r['_tier'], r['_grade'], r['_status'], r['_confidence'] = 'P3', '高', 'approved', 0.9
        sql = im.build_sql([r], 'b2')
        self.assertIn('Qwen', sql)


if __name__ == '__main__':
    unittest.main(verbosity=2)
