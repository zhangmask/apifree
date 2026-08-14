// ===== AI Agent 浏览器采集核心（基于 @cloudflare/puppeteer）=====

import puppeteer from '@cloudflare/puppeteer';
import { FreebieActivity, AgentCollectionResult } from '../types';

export class BrowserAgent {
  private browserBinding: any;
  private ai: any;

  constructor(browserBinding: any, ai: any) {
    this.browserBinding = browserBinding;
    this.ai = ai;
  }

  /**
   * 采集指定平台的活动信息
   * Agent 自己操作浏览器：导航 → 滚动 → 提取 → AI 分析
   */
  async collect(
    platform: string,
    url?: string,
    query?: string
  ): Promise<AgentCollectionResult> {
    console.log(`[Agent] 开始采集 ${platform}`, { url, query });

    const browser = await puppeteer.launch(this.browserBinding);
    let page: any;

    try {
      page = await browser.newPage();

      // 1. 导航到目标页面
      const targetUrl = url || this.getDefaultUrl(platform, query);
      console.log(`[Agent] 导航到: ${targetUrl}`);
      await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 30000 });

      // 2. Agent 操作：向下滚动加载更多内容
      await this.agentScroll(page);

      // 3. 提取页面内容
      const rawContent = await this.extractContent(page, platform);
      console.log(`[Agent] 提取到 ${rawContent.length} 字符原始内容`);

      // 4. AI 分析内容，提取福利信息
      const activities = await this.analyzeWithAI(rawContent, platform, targetUrl);

      return {
        activities,
        raw_content: rawContent.substring(0, 2000), // 截断存储
        platform,
        collected_at: new Date().toISOString(),
        agent_notes: `成功采集 ${activities.length} 条活动`
      };
    } catch (error) {
      console.error(`[Agent] 采集失败: ${platform}`, error);
      throw error;
    } finally {
      if (page) await page.close().catch(() => {});
      await browser.close().catch(() => {});
    }
  }

  /**
   * Agent 自主滚动浏览页面
   */
  private async agentScroll(page: any) {
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.scrollBy(0, 800));
      await new Promise(r => setTimeout(r, 1500));
    }
  }

  /**
   * 根据平台提取结构化内容
   */
  private async extractContent(page: any, platform: string): Promise<string> {
    if (platform === 'v2ex') {
      return await this.extractFromV2EX(page);
    } else if (platform === 'hackernews') {
      return await this.extractFromHackerNews(page);
    } else if (platform === 'x') {
      return await this.extractFromX(page);
    } else if (platform === 'xiaohongshu') {
      return await this.extractFromXiaohongshu(page);
    }
    // 通用提取
    return await page.evaluate(() => document.body.innerText);
  }

  /**
   * 从 V2EX 提取（免登录，最易跑通）
   */
  private async extractFromV2EX(page: any): Promise<string> {
    const topics = await page.evaluate(() => {
      const items = document.querySelectorAll('.cell.item, .topic_item, .item');
      return Array.from(items).slice(0, 30).map(item => {
        const titleEl = item.querySelector('.item_title a, .topic-link, .title a, a.topic-link');
        return {
          title: titleEl?.textContent?.trim() || '',
          link: titleEl?.href || '',
          preview: item.textContent?.substring(0, 200) || ''
        };
      }).filter(t => t.title);
    });
    return JSON.stringify(topics);
  }

  /**
   * 从 HackerNews 提取（免登录，最易跑通）
   */
  private async extractFromHackerNews(page: any): Promise<string> {
    const stories = await page.evaluate(() => {
      const rows = document.querySelectorAll('.athing');
      return Array.from(rows).slice(0, 30).map(row => {
        const titleEl = row.querySelector('.titleline > a, .storylink');
        const subtext = row.nextElementSibling?.querySelector('.subtext');
        return {
          title: titleEl?.textContent?.trim() || '',
          link: titleEl?.href || '',
          score: subtext?.textContent?.trim() || ''
        };
      }).filter(s => s.title);
    });
    return JSON.stringify(stories);
  }

  /**
   * 从 X (Twitter) 提取（需要登录态，后续接入 cookie）
   */
  private async extractFromX(page: any): Promise<string> {
    const tweets = await page.evaluate(() => {
      const articles = document.querySelectorAll('article[data-testid="tweet"]');
      return Array.from(articles).slice(0, 20).map(article => {
        const text = article.innerText;
        const links = Array.from(article.querySelectorAll('a')).map(a => a.href);
        return { text, links };
      });
    });
    return JSON.stringify(tweets);
  }

  /**
   * 从小红书提取（需要登录态，后续接入 cookie）
   */
  private async extractFromXiaohongshu(page: any): Promise<string> {
    const notes = await page.evaluate(() => {
      const items = document.querySelectorAll('.note-item, section.note-item, .feeds-page a');
      return Array.from(items).slice(0, 15).map(item => ({
        text: item.textContent?.trim() || '',
        link: item.tagName === 'A' ? item.href : (item.querySelector('a')?.href || '')
      }));
    });
    return JSON.stringify(notes);
  }

  /**
   * AI 分析内容，提取福利信息
   */
  private async analyzeWithAI(
    rawContent: string,
    platform: string,
    sourceUrl: string
  ): Promise<Partial<FreebieActivity>[]> {
    // 内容过长则截断
    const truncated = rawContent.substring(0, 4000);

    const prompt = `你是一个专门识别 API 免费福利的 AI Agent。

请分析以下从 ${platform} 平台采集的内容，提取所有与"API 免费额度、token 福利、免费试用、免费套餐、giveaway"相关的活动信息。

采集内容（JSON 格式的帖子列表）:
${truncated}

请严格按以下 JSON 数组格式返回提取结果，不要包含任何其他文字:
[
  {
    "platform": "平台名称（如 OpenAI/Cloudflare/智谱AI）",
    "category": "分类，必须是 llm/image/video/voice/infra/other 之一",
    "title": "活动标题",
    "description": "详细描述",
    "benefit_type": "token/credit/free_tier/trial 之一",
    "benefit_amount": "福利数量，如 100万token",
    "is_time_limited": true或false,
    "end_date": "结束日期或null",
    "confidence": 0到1的数字,
    "ai_summary": "一句话总结"
  }
]

如果没有找到任何福利活动，返回 []。只返回真实有效的福利，不要编造。`;

    try {
      const response: any = await this.ai.run('@cf/qwen/qwen1.5-14b-chat-awq', {
        messages: [
          { role: 'system', content: '你是一个专业的 API 福利识别助手，只返回 JSON 数组。' },
          { role: 'user', content: prompt }
        ],
        max_tokens: 2000
      });

      // Workers AI 返回 { response: string }
      const text = response.response || response.text || '';
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        console.warn('[Agent] AI 未返回有效 JSON:', text.substring(0, 200));
        return [];
      }

      const activities = JSON.parse(jsonMatch[0]);
      console.log(`[Agent] AI 提取到 ${activities.length} 条福利`);

      return activities.map((a: any) => ({
        ...a,
        source: platform as any,
        source_url: sourceUrl,
        status: 'pending_review'
      }));
    } catch (error) {
      console.error('[Agent] AI 分析失败:', error);
      return [];
    }
  }

  /**
   * 获取平台默认 URL
   */
  private getDefaultUrl(platform: string, query?: string): string {
    const q = encodeURIComponent(query || 'free API token');
    const urls: Record<string, string> = {
      x: `https://x.com/search?q=${q}&f=live`,
      xiaohongshu: `https://www.xiaohongshu.com/search_result?keyword=${q}`,
      v2ex: 'https://www.v2ex.com/?tab=hot',
      hackernews: 'https://news.ycombinator.com/'
    };
    return urls[platform] || 'https://example.com';
  }
}
