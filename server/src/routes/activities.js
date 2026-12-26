import { Router } from 'express';
import { all, get, run } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { ACTIVITY_TYPES, isNonEmptyString, sanitizeStr } from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const leadId = req.query.lead_id ? Number(req.query.lead_id) : null;
  const customerId = req.query.customer_id ? Number(req.query.customer_id) : null;
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));

  const conditions = [];
  const params = [];
  if (leadId) {
    conditions.push('a.lead_id = ?');
    params.push(leadId);
  }
  if (customerId) {
    conditions.push('a.customer_id = ?');
    params.push(customerId);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const activities = all(
    `SELECT a.*, u.name AS user_name, l.title AS lead_title, c.name AS customer_name
     FROM activities a
     LEFT JOIN users u ON u.id = a.user_id
     LEFT JOIN leads l ON l.id = a.lead_id
     LEFT JOIN customers c ON c.id = a.customer_id
     ${where}
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT ?`,
    [...params, limit]
  );

  return res.json({ activities });
});

router.post('/', (req, res) => {
  const entityType = req.body?.entity_type === 'customer' ? 'customer' : 'lead';
  const entityId = Number(req.body?.entity_id);
  const leadId = req.body?.lead_id ? Number(req.body.lead_id) : entityType === 'lead' ? entityId : null;
  const customerId = req.body?.customer_id ? Number(req.body.customer_id) : entityType === 'customer' ? entityId : null;
  const activityType = ACTIVITY_TYPES.includes(req.body?.activity_type) ? req.body.activity_type : 'Note';
  const summary = sanitizeStr(req.body?.summary, 240);
  const details = sanitizeStr(req.body?.details, 3000);

  if (!Number.isFinite(entityId) || entityId <= 0) {
    return res.status(400).json({ error: 'Valid target record ID is required.' });
  }
  if (!isNonEmptyString(summary, 240)) {
    return res.status(400).json({ error: 'Activity summary is required.' });
  }

  const result = run(
    `INSERT INTO activities (entity_type, entity_id, lead_id, customer_id, user_id, activity_type, summary, details)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [entityType, entityId, leadId, customerId, req.user.id, activityType, summary, details]
  );

  if (leadId) {
    run("UPDATE leads SET updated_at = datetime('now') WHERE id = ?", [leadId]);
  }
  if (customerId) {
    run("UPDATE customers SET updated_at = datetime('now') WHERE id = ?", [customerId]);
  }

  const activity = get(
    `SELECT a.*, u.name AS user_name
     FROM activities a
     LEFT JOIN users u ON u.id = a.user_id
     WHERE a.id = ?`,
    [result.lastInsertRowid]
  );

  return res.status(201).json({ activity });
});

export default router;
