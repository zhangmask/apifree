// ===== Agent 采集任务调度器 =====

import { BrowserAgent } from './browser-agent';
import { AgentTask, FreebieActivity } from '../types';

// 官方重点收录的目标
// Phase 1: 先跑通免登录平台（V2EX、HackerNews）
// Phase 2: X 和小红书需要登录态（cookie），后续接入
export const OFFICIAL_TARGETS = [
  {
    platform: 'v2ex',
    query: '免费 API token 福利',
    priority: 'high' as const,
    description: 'V2EX 热门福利帖',
    requiresLogin: false
  },
  {
    platform: 'hackernews',
    query: 'free API token giveaway',
    priority: 'high' as const,
    description: 'HackerNews 免费项目福利',
    requiresLogin: false
  },
  {
    platform: 'hackernews',
    query: 'Show HN free tier',
    priority: 'normal' as const,
    description: 'HackerNews Show HN 免费套餐',
    requiresLogin: false
  },
  // 以下需要登录态，Phase 2 接入 cookie 后启用
  // {
  //   platform: 'x',
  //   query: 'free API token OR free credits OR giveaway',
  //   priority: 'high' as const,
  //   description: 'X平台API福利搜索',
  //   requiresLogin: true
  // },
  // {
  //   platform: 'xiaohongshu',
  //   query: 'API 免费 token 福利',
  //   priority: 'high' as const,
  //   description: '小红书API福利笔记',
  //   requiresLogin: true
  // }
];

export class AgentCollector {
  private agent: BrowserAgent;
  private db: any;

  constructor(browser: any, ai: any, db: any) {
    this.agent = new BrowserAgent(browser, ai);
    this.db = db;
  }

  /**
   * 执行所有官方采集任务
   */
  async runOfficialCollection() {
    console.log('[Collector] 开始执行官方采集任务');

    const results = [];

    for (const target of OFFICIAL_TARGETS) {
      try {
        console.log(`[Collector] 采集: ${target.description}`);

        const result = await this.agent.collect(
          target.platform,
          undefined,
          target.query
        );

        // 保存到数据库
        let savedCount = 0;
        for (const activity of result.activities) {
          const saved = await this.saveActivity(activity, 'official');
          if (saved) savedCount++;
        }

        // 记录日志
        await this.logCollection(
          target.platform,
          'success',
          result.activities.length,
          undefined,
          `保存 ${savedCount} 条`
        );

        results.push({
          target: target.description,
          collected: result.activities.length,
          saved: savedCount
        });

        // 避免请求过快
        await new Promise(r => setTimeout(r, 3000));

      } catch (error) {
        console.error(`[Collector] 采集失败: ${target.description}`, error);
        await this.logCollection(
          target.platform,
          'error',
          0,
          String(error)
        );
      }
    }

    console.log('[Collector] 采集完成', results);
    return results;
  }

  /**
   * 验证待审核的活动（置信度 > 0.7 自动通过）
   */
  async verifyPendingActivities() {
    const { results: pending } = await this.db.prepare(
      `SELECT * FROM activities WHERE status = 'pending_review' ORDER BY created_at DESC LIMIT 50`
    ).all();

    console.log(`[Collector] 验证 ${pending.length} 条待审核活动`);

    let approvedCount = 0;
    for (const activity of pending) {
      if (activity.confidence > 0.7) {
        await this.db.prepare(
          `UPDATE activities SET status = 'approved', updated_at = CURRENT_TIMESTAMP WHERE id = ?`
        ).bind(activity.id).run();
        approvedCount++;
      }
    }
    console.log(`[Collector] 自动通过 ${approvedCount} 条`);
  }

  /**
   * 保存活动到数据库（含去重）
   * @returns 是否实际保存了（false = 重复）
   */
  private async saveActivity(activity: Partial<FreebieActivity>, source: string): Promise<boolean> {
    const sourceUrl = activity.source_url || '';
    const platform = activity.platform || '';
    const title = activity.title || '';

    // 去重：同平台同标题或同链接
    const existing = await this.db.prepare(
      `SELECT id FROM activities WHERE (source_url = ? AND source_url != '') OR (platform = ? AND title = ?)`
    ).bind(sourceUrl, platform, title).first();

    if (existing) {
      console.log(`[Collector] 重复活动，跳过: ${title}`);
      return false;
    }

    await this.db.prepare(`
      INSERT INTO activities (
        source, source_url, platform, category,
        title, description, benefit_type, benefit_amount,
        is_time_limited, start_date, end_date,
        confidence, ai_summary, status,
        collected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      source,
      sourceUrl,
      platform,
      activity.category || 'other',
      title,
      activity.description || '',
      activity.benefit_type || '',
      activity.benefit_amount || '',
      activity.is_time_limited ? 1 : 0,
      activity.start_date || null,
      activity.end_date || null,
      activity.confidence || 0,
      activity.ai_summary || '',
      'pending_review',
      new Date().toISOString()
    ).run();

    console.log(`[Collector] 保存活动: ${title}`);
    return true;
  }

  /**
   * 记录采集日志
   */
  private async logCollection(
    platform: string,
    status: string,
    count: number,
    error?: string,
    summary?: string
  ) {
    await this.db.prepare(`
      INSERT INTO agent_logs (task_type, target_platform, status, result_summary, error_message)
      VALUES (?, ?, ?, ?, ?)
    `).bind(
      'collect',
      platform,
      status,
      summary || `采集 ${count} 条`,
      error || null
    ).run();
  }
}
