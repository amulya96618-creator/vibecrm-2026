import { Router } from 'express';
import { all, get } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { config } from '../config.js';
import { draftFollowUp, summarizeLead } from '../utils/aiHelper.js';

const router = Router();
router.use(requireAuth);

router.get('/status', (req, res) => {
  const hasGemini = Boolean(config.geminiApiKey);
  return res.json({
    mode: hasGemini ? 'gemini' : 'rule-based-demo',
    providerLabel: hasGemini
      ? `Gemini AI (${config.geminiModel})`
      : 'Rule-Based Demo Assistant',
    note: hasGemini
      ? 'Connected to Gemini API via backend environment variable.'
      : 'No GEMINI_API_KEY configured. Using the clearly labelled rule-based demo assistant.',
  });
});

router.post('/summarize-lead', async (req, res, next) => {
  try {
    const leadId = Number(req.body?.lead_id);
    if (!Number.isFinite(leadId) || leadId <= 0) {
      return res.status(400).json({ error: 'Please select a valid lead.' });
    }

    const lead = get(
      `SELECT l.*, u.name AS owner_name
       FROM leads l
       LEFT JOIN users u ON u.id = l.owner_id
       WHERE l.id = ?`,
      [leadId]
    );
    if (!lead) return res.status(404).json({ error: 'Lead not found.' });

    const activities = all(
      `SELECT activity_type, summary, details, created_at
       FROM activities WHERE lead_id = ? ORDER BY created_at DESC LIMIT 10`,
      [leadId]
    );

    const tasks = all(
      `SELECT title, due_date, priority, status
       FROM tasks WHERE lead_id = ? ORDER BY due_date ASC`,
      [leadId]
    );

    const result = await summarizeLead({ lead, activities, tasks });
    return res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/draft-followup', async (req, res, next) => {
  try {
    const leadId = Number(req.body?.lead_id);
    const channel = req.body?.channel === 'whatsapp' ? 'whatsapp' : 'email';
    const tone = req.body?.tone === 'friendly' ? 'friendly' : 'professional';

    if (!Number.isFinite(leadId) || leadId <= 0) {
      return res.status(400).json({ error: 'Please select a valid lead.' });
    }

    const lead = get(
      `SELECT l.*, u.name AS owner_name
       FROM leads l
       LEFT JOIN users u ON u.id = l.owner_id
       WHERE l.id = ?`,
      [leadId]
    );
    if (!lead) return res.status(404).json({ error: 'Lead not found.' });

    const result = await draftFollowUp({
      lead,
      channel,
      tone,
      senderName: req.user.name,
    });

    return res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
