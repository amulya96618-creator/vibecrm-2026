import { config } from '../config.js';

function formatCurrency(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

async function callGemini(prompt) {
  if (!config.geminiApiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 500,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API error (${response.status})`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty response from Gemini API');
  return text.trim();
}

export async function summarizeLead({ lead, activities, tasks }) {
  const recentActs = activities
    .slice(0, 6)
    .map((a) => `- [${a.activity_type}] ${a.summary}: ${a.details || ''}`.trim())
    .join('\n');

  const openTasks = tasks
    .filter((t) => t.status === 'Pending')
    .map((t) => `- ${t.title} (Due: ${t.due_date}, Priority: ${t.priority})`)
    .join('\n');

  if (config.geminiApiKey) {
    try {
      const prompt = [
        'You are a concise CRM sales assistant. Summarize this sales lead for a salesperson.',
        'Include: 1) Opportunity overview, 2) Current status & engagement, 3) Recommended next action.',
        'Use bullet points and keep it under 150 words. Do not invent facts not provided.',
        '',
        `Lead: ${lead.title}`,
        `Contact: ${lead.contact_name} (${lead.company || 'Individual'})`,
        `Stage: ${lead.status} | Source: ${lead.source} | Est. Value: ${formatCurrency(lead.estimated_value)}`,
        `Owner: ${lead.owner_name || 'Unassigned'}`,
        `Notes: ${lead.notes || 'None'}`,
        `Recent Activities:\n${recentActs || 'None recorded'}`,
        `Open Follow-ups:\n${openTasks || 'None scheduled'}`,
      ].join('\n');

      const text = await callGemini(prompt);
      if (text) {
        return {
          mode: 'gemini',
          providerLabel: `Gemini AI (${config.geminiModel})`,
          content: text,
          requiresHumanReview: true,
        };
      }
    } catch (err) {
      console.warn('Falling back to rule-based AI assistant:', err.message);
    }
  }

  // Clearly labelled rule-based demo assistant
  const stageRecommendation = {
    New: 'Schedule an initial discovery call within 24 hours to qualify needs and budget.',
    Contacted: 'Confirm decision-makers, timeline, and pain points to move the deal to Qualified.',
    Qualified: 'Prepare and send a tailored quotation with clear line items and validity date.',
    Quotation: 'Follow up on pricing feedback, address objections, and confirm sign-off timeline.',
    Won: 'Ensure the lead is converted to a customer record and schedule onboarding check-in.',
    Lost: `Document lessons learned${lead.lost_reason ? ` (${lead.lost_reason})` : ''} and set a re-engagement reminder in 6 months.`,
  };

  const today = new Date().toISOString().slice(0, 10);
  const overdueCount = tasks.filter((t) => t.status === 'Pending' && t.due_date < today).length;
  const pendingCount = tasks.filter((t) => t.status === 'Pending').length;

  const lines = [
    `**Opportunity Overview**`,
    `- **${lead.title}** for **${lead.contact_name}**${lead.company ? ` at *${lead.company}*` : ''}.`,
    `- Currently in **${lead.status}** stage, sourced via **${lead.source}**, valued at **${formatCurrency(lead.estimated_value)}**.`,
    `- Assigned owner: **${lead.owner_name || 'Unassigned'}**.`,
    '',
    `**Engagement & Follow-ups**`,
    `- ${activities.length} interaction(s) recorded${activities[0] ? `; latest was "${activities[0].summary}" (${activities[0].activity_type})` : ''}.`,
    `- ${pendingCount} pending follow-up task(s)${overdueCount > 0 ? ` (**${overdueCount} overdue** — prioritize immediately)` : ''}.`,
    lead.notes ? `- Key note: "${lead.notes}"` : `- No notes recorded yet.`,
    '',
    `**Recommended Next Action**`,
    `- ${stageRecommendation[lead.status] || 'Review lead details and schedule the next follow-up.'}`,
  ];

  return {
    mode: 'rule-based-demo',
    providerLabel: 'Rule-Based Demo Assistant (set GEMINI_API_KEY for live LLM)',
    content: lines.join('\n'),
    requiresHumanReview: true,
  };
}

export async function draftFollowUp({ lead, channel = 'email', tone = 'professional', senderName }) {
  const channelLabel = channel === 'whatsapp' ? 'WhatsApp message' : 'email';

  if (config.geminiApiKey) {
    try {
      const prompt = [
        `You are a helpful sales assistant. Draft a short, ready-to-send ${channelLabel} in a ${tone} tone for human review.`,
        'Do not fabricate discounts, dates, or pricing not listed below.',
        `Sender: ${senderName}`,
        `Recipient: ${lead.contact_name}${lead.company ? ` (${lead.company})` : ''}`,
        `Opportunity: ${lead.title} | Stage: ${lead.status} | Value: ${formatCurrency(lead.estimated_value)}`,
        `Notes: ${lead.notes || 'None'}`,
        channel === 'email' ? 'Include a clear Subject line.' : 'Keep it concise and friendly for WhatsApp (under 80 words).',
      ].join('\n');

      const text = await callGemini(prompt);
      if (text) {
        return {
          mode: 'gemini',
          providerLabel: `Gemini AI (${config.geminiModel})`,
          content: text,
          requiresHumanReview: true,
        };
      }
    } catch (err) {
      console.warn('Falling back to rule-based AI assistant:', err.message);
    }
  }

  const firstName = (lead.contact_name || 'there').split(' ')[0];
  const companyText = lead.company ? ` for ${lead.company}` : '';
  const greeting = tone === 'friendly' ? `Hi ${firstName}` : `Dear ${firstName}`;

  const stageBody = {
    New: `Thank you for your enquiry regarding "${lead.title}"${companyText}. I would love to schedule a quick 15-minute call to understand your requirements and show how we can help.`,
    Contacted: `Following up on our recent conversation about "${lead.title}"${companyText}. Please let me know if you have any questions or a convenient time for a short demo.`,
    Qualified: `Great speaking with you about "${lead.title}"${companyText}. I am preparing the details and quotation for your review — could you confirm if there are any specific line items you would like included?`,
    Quotation: `I wanted to check in on the quotation we shared for "${lead.title}"${companyText} (estimated at ${formatCurrency(lead.estimated_value)}). Please let me know if your team needs any clarification or adjustments to move forward.`,
    Won: `Welcome aboard! We are excited to get started on "${lead.title}"${companyText}. I will follow up shortly with the onboarding schedule and next steps.`,
    Lost: `Hope you are doing well. I wanted to stay in touch regarding "${lead.title}"${companyText}. Whenever the timing is right in the future, we would be happy to reconnect.`,
  };

  const body = stageBody[lead.status] || stageBody.New;
  const content =
    channel === 'whatsapp'
      ? `${greeting}, this is ${senderName}. ${body} Would you have a few minutes to connect today or tomorrow?`
      : [
          `Subject: Follow-up: ${lead.title}${companyText}`,
          '',
          `${greeting},`,
          '',
          body,
          '',
          'Could you please share a suitable time for a quick call this week?',
          '',
          'Best regards,',
          senderName,
        ].join('\n');

  return {
    mode: 'rule-based-demo',
    providerLabel: 'Rule-Based Demo Assistant (set GEMINI_API_KEY for live LLM)',
    content,
    requiresHumanReview: true,
  };
}
