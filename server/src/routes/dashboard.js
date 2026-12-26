import { Router } from 'express';
import { all, get } from '../db.js';
import { isElevatedRole, requireAuth } from '../middleware/auth.js';
import { LEAD_STATUSES } from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const elevated = isElevatedRole(req.user.role_name);

  const leadScope = elevated ? '' : 'WHERE (owner_id = ? OR owner_id IS NULL)';
  const leadParams = elevated ? [] : [req.user.id];

  const leadStats = get(
    `SELECT
       COUNT(*) AS total_leads,
       SUM(CASE WHEN status = 'Won' THEN 1 ELSE 0 END) AS won_leads,
       SUM(CASE WHEN status = 'Lost' THEN 1 ELSE 0 END) AS lost_leads,
       SUM(CASE WHEN status NOT IN ('Won', 'Lost') THEN 1 ELSE 0 END) AS active_leads,
       COALESCE(SUM(CASE WHEN status = 'Won' THEN estimated_value ELSE 0 END), 0) AS won_value,
       COALESCE(SUM(CASE WHEN status NOT IN ('Won', 'Lost') THEN estimated_value ELSE 0 END), 0) AS pipeline_value
     FROM leads ${leadScope}`,
    leadParams
  );

  const totalLeads = Number(leadStats?.total_leads || 0);
  const wonLeads = Number(leadStats?.won_leads || 0);
  const conversionRate = totalLeads > 0 ? Math.round((wonLeads / totalLeads) * 1000) / 10 : 0;

  const taskScope = elevated ? '' : 'WHERE (assigned_to = ? OR created_by = ?)';
  const taskParams = elevated ? [] : [req.user.id, req.user.id];

  const taskStats = get(
    `SELECT
       SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending_followups,
       SUM(CASE WHEN status = 'Pending' AND due_date < ? THEN 1 ELSE 0 END) AS overdue_followups,
       SUM(CASE WHEN status = 'Pending' AND due_date = ? THEN 1 ELSE 0 END) AS due_today
     FROM tasks ${taskScope}`,
    [today, today, ...taskParams]
  );

  const customerCount = elevated
    ? get('SELECT COUNT(*) AS count FROM customers')?.count || 0
    : get('SELECT COUNT(*) AS count FROM customers WHERE owner_id = ? OR owner_id IS NULL', [req.user.id])?.count || 0;

  const quoteStats = elevated
    ? get(`SELECT COUNT(*) AS count, COALESCE(SUM(total), 0) AS total_quoted FROM quotations`)
    : get(`SELECT COUNT(*) AS count, COALESCE(SUM(total), 0) AS total_quoted FROM quotations WHERE created_by = ?`, [req.user.id]);

  // Pipeline breakdown in canonical stage order
  const rawStages = all(
    `SELECT status, COUNT(*) AS count, COALESCE(SUM(estimated_value), 0) AS value
     FROM leads ${leadScope}
     GROUP BY status`,
    leadParams
  );
  const stageMap = new Map(rawStages.map((s) => [s.status, s]));
  const pipelineStages = LEAD_STATUSES.map((status) => ({
    stage: status,
    count: Number(stageMap.get(status)?.count || 0),
    value: Number(stageMap.get(status)?.value || 0),
  }));

  // Sales by owner
  const salesByOwner = all(
    `SELECT u.id, u.name AS owner,
            COUNT(l.id) AS total_leads,
            SUM(CASE WHEN l.status = 'Won' THEN 1 ELSE 0 END) AS won_deals,
            COALESCE(SUM(CASE WHEN l.status = 'Won' THEN l.estimated_value ELSE 0 END), 0) AS won_value,
            COALESCE(SUM(CASE WHEN l.status NOT IN ('Won', 'Lost') THEN l.estimated_value ELSE 0 END), 0) AS pipeline_value
     FROM users u
     LEFT JOIN leads l ON l.owner_id = u.id
     WHERE u.active = 1
     GROUP BY u.id, u.name
     ORDER BY won_value DESC, pipeline_value DESC`
  );

  // Lead sources
  const leadsBySource = all(
    `SELECT source, COUNT(*) AS count, COALESCE(SUM(estimated_value), 0) AS value
     FROM leads ${leadScope}
     GROUP BY source
     ORDER BY count DESC`,
    leadParams
  );

  // Overdue & urgent follow-ups
  const overdueTasks = all(
    `SELECT t.id, t.title, t.due_date, t.priority, u.name AS assigned_name, l.title AS lead_title, c.name AS customer_name
     FROM tasks t
     LEFT JOIN users u ON u.id = t.assigned_to
     LEFT JOIN leads l ON l.id = t.lead_id
     LEFT JOIN customers c ON c.id = t.customer_id
     WHERE t.status = 'Pending' AND t.due_date <= ?
     ${elevated ? '' : 'AND (t.assigned_to = ? OR t.created_by = ?)'}
     ORDER BY t.due_date ASC
     LIMIT 6`,
    elevated ? [today] : [today, req.user.id, req.user.id]
  ).map((t) => ({ ...t, is_overdue: t.due_date < today }));

  // Recent activities
  const recentActivities = all(
    `SELECT a.id, a.activity_type, a.summary, a.details, a.created_at,
            u.name AS user_name, l.title AS lead_title, c.name AS customer_name
     FROM activities a
     LEFT JOIN users u ON u.id = a.user_id
     LEFT JOIN leads l ON l.id = a.lead_id
     LEFT JOIN customers c ON c.id = a.customer_id
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT 8`
  );

  return res.json({
    kpis: {
      total_leads: totalLeads,
      active_leads: Number(leadStats?.active_leads || 0),
      won_leads: wonLeads,
      lost_leads: Number(leadStats?.lost_leads || 0),
      conversion_rate: conversionRate,
      won_value: Number(leadStats?.won_value || 0),
      pipeline_value: Number(leadStats?.pipeline_value || 0),
      pending_followups: Number(taskStats?.pending_followups || 0),
      overdue_followups: Number(taskStats?.overdue_followups || 0),
      due_today: Number(taskStats?.due_today || 0),
      total_customers: Number(customerCount),
      total_quotations: Number(quoteStats?.count || 0),
      total_quoted_value: Number(quoteStats?.total_quoted || 0),
    },
    pipelineStages,
    salesByOwner,
    leadsBySource,
    overdueTasks,
    recentActivities,
  });
});

export default router;
