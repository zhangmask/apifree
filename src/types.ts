// ===== 活动信息结构 =====

export interface FreebieActivity {
  id?: number;
  // 来源
  source: 'x' | 'xiaohongshu' | 'community' | 'official' | 'ugc';
  source_url: string;
  // 平台信息
  platform: string;         // 如 "OpenAI", "Cloudflare", "智谱AI"
  // 类别: llm/image/video/voice/infra/map/database/sms/search/auth/other
  category: string;
  // 福利内容
  title: string;
  description: string;
  benefit_type: string;     // 如 "token", "credit", "free_tier", "trial"
  benefit_amount: string;   // 如 "100万token", "$10额度"
  // 时效
  is_time_limited: boolean; // 短期活动 vs 长期
  start_date?: string;
  end_date?: string;
  // AI 评估
  confidence: number;       // 0-1，Agent判断这是真实福利的置信度
  ai_summary: string;       // AI生成的摘要
  // 状态
  status: 'pending_review' | 'approved' | 'rejected' | 'expired';
  // UGC
  submitted_by?: number;    // 用户ID，官方收录为null
  upvotes: number;
  // 时间
  collected_at: string;
  created_at?: string;
  updated_at?: string;
}

// Agent 采集结果
export interface AgentCollectionResult {
  activities: Partial<FreebieActivity>[];
  raw_content: string;
  platform: string;
  collected_at: string;
  agent_notes: string;      // Agent的采集笔记
}

// Agent 任务
export interface AgentTask {
  id: string;
  type: 'collect' | 'verify' | 'update';
  target: {
    platform: string;       // "x" | "xiaohongshu" | "v2ex" | ...
    url?: string;           // 具体URL
    query?: string;         // 搜索关键词
  };
  priority: 'high' | 'normal' | 'low';
  created_at: string;
}

// 用户提交的活动
export interface UserSubmission {
  title: string;
  platform: string;
  category: string;
  benefit_type: string;
  benefit_amount: string;
  description: string;
  source_url?: string;
  is_time_limited: boolean;
  end_date?: string;
}
