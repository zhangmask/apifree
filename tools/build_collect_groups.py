# -*- coding: utf-8 -*-
"""从 config/event_sources.json 生成 D1 采集分组 SQL。

050_collect_groups.sql：首次建表 + 当前种子（含 ALTER，不能重复执行）。
060_collect_groups_sync.sql：已有表的数据同步（先清空分组，再写入当前种子，不 ALTER）。
"""
import argparse
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = os.path.join(ROOT, 'config', 'event_sources.json')
OUT = os.path.join(ROOT, 'tools', 'sql', '050_collect_groups.sql')
OUT_SYNC = os.path.join(ROOT, 'tools', 'sql', '060_collect_groups_sync.sql')


def q(s):
    return "'" + str(s).replace("'", "''") + "'"


def insert_lines(groups):
    lines = []
    for g in groups:
        vals = [
            q(g['key']), q(g['name']), q(g['platform']), q(g.get('channel')),
            q(g.get('main_cat', 'events')), q(g.get('sub_cat')),
            q(g.get('cadence', 'weekly')), q(g.get('tier')),
            '1' if g.get('enabled', True) else '0',
            q(json.dumps(g.get('targets') or [], ensure_ascii=False)),
            q(g.get('note')),
        ]
        lines.append(
            'INSERT OR REPLACE INTO collect_groups '
            '(group_key,name,platform,channel,main_cat,sub_cat,cadence,tier,enabled,targets_json,note) '
            'VALUES (%s);' % ','.join(vals)
        )
    return lines


def sync_lines(groups):
    """数据同步：删掉配置中不存在的组，其余 upsert，保留 last_checked_at。"""
    keys = ', '.join(q(g['key']) for g in groups)
    lines = [
        'DELETE FROM collect_groups WHERE group_key NOT IN (%s);' % keys,
        '',
    ]
    for g in groups:
        vals = [
            q(g['key']), q(g['name']), q(g['platform']), q(g.get('channel')),
            q(g.get('main_cat', 'events')), q(g.get('sub_cat')),
            q(g.get('cadence', 'weekly')), q(g.get('tier')),
            '1' if g.get('enabled', True) else '0',
            q(json.dumps(g.get('targets') or [], ensure_ascii=False)),
            q(g.get('note')),
        ]
        lines.append(
            'INSERT INTO collect_groups '
            '(group_key,name,platform,channel,main_cat,sub_cat,cadence,tier,enabled,targets_json,note) '
            'VALUES (%s) '
            'ON CONFLICT(group_key) DO UPDATE SET '
            'name=excluded.name, platform=excluded.platform, channel=excluded.channel, '
            'main_cat=excluded.main_cat, sub_cat=excluded.sub_cat, cadence=excluded.cadence, '
            'tier=excluded.tier, enabled=excluded.enabled, targets_json=excluded.targets_json, '
            'note=excluded.note, updated_at=CURRENT_TIMESTAMP;' % ','.join(vals)
        )
    return lines


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sync', action='store_true', help='生成 060 数据同步 SQL（不改表结构）')
    a = ap.parse_args()
    cfg = json.load(open(CFG, encoding='utf-8'))
    groups = cfg['groups']

    if a.sync:
        lines = [
            '-- 比赛活动采集分组数据同步（由 tools/build_collect_groups.py --sync 生成，勿手改）',
            '-- 用途：已有 collect_groups 表时同步种子；不执行 ALTER，保留 last_checked_at。',
            '',
        ] + sync_lines(groups)
        open(OUT_SYNC, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
        print('生成 %s，共 %d 组' % (OUT_SYNC, len(groups)))
        return

    lines = [
        '-- 比赛活动采集分组（由 tools/build_collect_groups.py 生成，勿手改）',
        '-- 首次建表用；已建表后改分组请用 060_collect_groups_sync.sql',
        '-- 分组 = 平台 + 渠道/账号集合；activities.collect_group 指向 group_key',
        '',
        'ALTER TABLE activities ADD COLUMN collect_group TEXT;',
        'CREATE INDEX IF NOT EXISTS idx_activities_collect_group ON activities(collect_group);',
        '',
        'CREATE TABLE IF NOT EXISTS collect_groups (',
        '  group_key TEXT PRIMARY KEY,',
        '  name TEXT NOT NULL,',
        '  platform TEXT NOT NULL,',
        '  channel TEXT,',
        "  main_cat TEXT NOT NULL DEFAULT 'events',",
        '  sub_cat TEXT,',
        "  cadence TEXT NOT NULL DEFAULT 'weekly',",
        '  tier TEXT,',
        '  enabled INTEGER NOT NULL DEFAULT 1,',
        "  targets_json TEXT NOT NULL DEFAULT '[]',",
        '  note TEXT,',
        '  last_checked_at TEXT,',
        '  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,',
        '  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP',
        ');',
        '',
    ] + insert_lines(groups)
    open(OUT, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    print('生成 %s，共 %d 组' % (OUT, len(groups)))


if __name__ == '__main__':
    main()
