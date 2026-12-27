import { asText, type Entry } from './catalog';

// Editorial translations are tied to a reviewed revision. New records may supply
// the same four English fields in extra_data.en without changing the schema.
type Translation = { title: string; summary: string; value: string; note: string };
const reviewed: Record<number, [string, string, string, string, string]> = {
  1: ['2026-12-02 01:35:18', 'SiliconFlow API voucher for verified accounts', 'The mainland China site offers individuals and organizations a CNY 16 voucher after real-name verification. The listed application deadline is December 31, 2026.', 'CNY 16', 'The voucher lasts 180 days after issue. Check which inference, batch and fine-tuning charges qualify before running a job.'],
  27: ['2026-12-02 01:35:18', 'OpenRouter free models through one API endpoint', 'The December 2 catalog snapshot listed 13 models with zero input and output prices. The selection can change as providers update their models.', '13 models at review', 'Check the live model list for both input and output prices. Model-specific rate limits still apply.'],
  30: ['2026-12-01 14:17:46', 'Cloudflare Workers AI daily free allowance', 'The listed free allowance is 10,000 Neurons per day. Compute usage per request depends on the model and workload.', '10,000 Neurons/day', 'Requests on the free plan fail above the allowance. Paid plans can incur overage charges. Some models require a payment method.'],
  47: ['2026-12-02 02:39:50', 'Groq free API limits for gpt-oss models', 'The recorded limits for gpt-oss-120b and gpt-oss-20b are 30 requests per minute and 1,000 per day. The free tier is listed as card-free.', '30 RPM · 1,000 RPD', 'The listing also records 8,000 tokens per minute and 200,000 per day. Check both limits when estimating sustained throughput.'],
  61: ['2026-12-02 02:39:50', 'Alibaba Cloud Model Studio student voucher', 'Students at eligible universities in China, including Hong Kong, Macao and Taiwan, can apply for a one-year CNY 300 voucher after identity and student verification.', 'CNY 300', 'Eligible uses include selected inference, training, deployment and retrieval services. Check exclusions for third-party and media models before choosing your stack.'],
  213: ['2026-12-15 14:56:56', 'Modal Starter monthly GPU and CPU credits', 'The Starter plan includes a monthly compute allowance for GPU and CPU containers, sandboxes, batch inference and model hosting.', 'US$30/month', 'The listed plan includes three seats, 250 containers and up to ten concurrent GPUs. Compute beyond the credit can be billed by the second.'],
  216: ['2026-12-15 14:56:56', 'Alibaba Cloud Model Studio credits for solo founders', 'The OPC program accepts applications from individual founders and AI developers. Approved projects can receive a token subsidy between CNY 1,000 and CNY 1 million.', 'CNY 1,000–1 million', 'The award depends on review. Check program eligibility and package compatibility before budgeting for Starter, Lite or Pro usage.'],
  238: ['2026-12-12 12:34:22', 'TRAE student credits for the coding editor', 'Eligible university students can receive 2,000 in-app credits after verification. The published campaign ends December 31, 2026.', '2,000 in-app credits', 'Credits apply inside TRAE and expire 90 days after issue. Check the account balance before planning a project that needs external API calls.'],
  258: ['2026-12-15 14:48:44', 'Cohere trial API key without a credit card', 'The recorded trial allowance is about 1,000 requests per month. A payment card is not required for the trial key.', 'About 1,000 requests/month', 'For a prototype, budget requests across experiments and retries. Check current model limits and usage terms before launching publicly.'],
  264: ['2026-12-15 14:48:44', 'ModelScope Notebook monthly GPU hours', 'The listed notebook environment includes eight CPU cores and 32 GB of RAM, with a separate monthly GPU allowance.', '36 GPU hours/month', 'Use CPU sessions for preparation and reserve GPU time for model runs. Confirm available accelerators and session limits in the workspace.'],
  265: ['2026-12-15 14:48:44', 'Kaggle Notebooks weekly GPU and TPU quotas', 'The recorded weekly allocations are 30 GPU hours and 20 TPU hours. The two accelerator types have separate time budgets.', '30 GPU hours/week', 'Check which accelerator your framework supports and confirm the remaining hours in the notebook before starting a long run.'],
  274: ['2026-12-15 14:48:44', 'Tencent Cloud Studio daily GPU hours', 'The listed daily check-in grants two GPU hours. Each allocation remains valid for seven days.', '2 GPU hours/check-in', 'Review expiry dates in the workspace when scheduling experiments. The credit is measured in compute time.'],
  345: ['2026-12-22 21:24:35', 'Dahl Inference trial for OpenAI-compatible API calls', 'The sign-up offer lists 100 million tokens for new accounts. An unused balance can be cleared after seven days without a request.', '100 million tokens', 'The listing describes an exception for accounts that have topped up. Check the inactivity rule and supported models before building a longer trial.']
};

export function english(e: Entry): Translation | undefined {
  const en = e.extra.en as Partial<Translation> | undefined;
  if (en && [en.title, en.summary, en.value, en.note].every(v => typeof v === 'string' && asText(v))) {
    return {title:asText(en.title),summary:asText(en.summary),value:asText(en.value),note:asText(en.note)};
  }
  const version = reviewed[e.row.id];
  if (!version || e.row.main_cat !== 'api' || version[0] !== e.row.updated_at) return;
  const [, title, summary, value, note] = version;
  return { title, summary, value, note };
}
