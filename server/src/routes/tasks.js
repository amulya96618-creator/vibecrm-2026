import { Router } from 'express';
import { all, get, run } from '../db.js';
import { isElevatedRole, requireAuth } from '../middleware/auth.js';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  isNonEmptyString,
  isValidIsoDate,
  sanitizeStr,
} from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

router.get('/', (req, res) => {
  const filter = sanitizeStr(req.query.filter, 30) || 'all';
  const today = todayIso();

  const conditions = [];
  const params = [];

  if (!isElevatedRole(req.user.role_name)) {
    conditions.push('(t.assigned_to = ? OR t.created_by = ?)');
    params.push(req.user.id, req.user.id);
  }

  if (filter === 'overdue') {
    conditions.push("t.status = 'Pending' AND t.due_date < ?");
    params.push(today);
  } else if (filter === 'today') {
    conditions.push("t.status = 'Pending' AND t.due_date = ?");
    params.push(today);
  } else if (filter === 'upcoming') {
    conditions.push("t.status = 'Pending' AND t.due_date > ?");
    params.push(today);
  } else if (filter === 'pending') {
    conditions.push("t.status = 'Pending'");
  } else if (filter === 'completed') {
    conditions.push("t.status = 'Completed'");
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const tasks = all(
    `SELECT t.*,
            u.name AS assigned_name,
            l.title AS lead_title, l.contact_name AS lead_contact,
            c.name AS customer_name, c.company AS customer_company
     FROM tasks t
     LEFT JOIN users u ON u.id = t.assigned_to
     LEFT JOIN leads l ON l.id = t.lead_id
     LEFT JOIN customers c ON c.id = t.customer_id
     ${where}
     ORDER BY CASE WHEN t.status = 'Pending' THEN 0 ELSE 1 END,
              t.due_date ASC,
              CASE t.priority WHEN 'Urgent' THEN 0 WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END`,
    params
  );

  // Add computed is_overdue flag
  const enriched = tasks.map((t) => ({
    ...t,
    is_overdue: t.status === 'Pending' && t.due_date < today,
  }));

  // Return accurate summary counts for the current user's scope
  const scopeWhere = isElevatedRole(req.user.role_name)
    ? ''
    : 'WHERE (assigned_to = ? OR created_by = ?)';
  const scopeParams = isElevatedRole(req.user.role_name) ? [] : [req.user.id, req.user.id];

  const counts = get(
    `SELECT
       COUNT(*) AS total,
       SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending,
       SUM(CASE WHEN status = 'Pending' AND due_date < ? THEN 1 ELSE 0 END) AS overdue,
       SUM(CASE WHEN status = 'Pending' AND due_date = ? THEN 1 ELSE 0 END) AS today,
       SUM(CASE WHEN status = 'Pending' AND due_date > ? THEN 1 ELSE 0 END) AS upcoming,
       SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed
     FROM tasks ${scopeWhere}`,
    [today, today, today, ...scopeParams]
  );

  return res.json({ tasks: enriched, counts });
});

router.post('/', (req, res) => {
  const title = sanitizeStr(req.body?.title, 200);
  const description = sanitizeStr(req.body?.description, 1500);
  const dueDate = sanitizeStr(req.body?.due_date, 20);
  const priority = TASK_PRIORITIES.includes(req.body?.priority) ? req.body.priority : 'Medium';
  const leadId = req.body?.lead_id ? Number(req.body.lead_id) : null;
  const customerId = req.body?.customer_id ? Number(req.body.customer_id) : null;
  const assignedTo = isElevatedRole(req.user.role_name) && req.body?.assigned_to
    ? Number(req.body.assigned_to)
    : req.user.id;

  if (!isNonEmptyString(title, 200)) {
    return res.status(400).json({ error: 'Task title is required.' });
  }
  if (!dueDate || !isValidIsoDate(dueDate)) {
    return res.status(400).json({ error: 'A valid due date (YYYY-MM-DD) is required.' });
  }

  const result = run(
    `INSERT INTO tasks (title, description, due_date, priority, status, lead_id, customer_id, assigned_to, created_by)
     VALUES (?, ?, ?, ?, 'Pending', ?, ?, ?, ?)`,
    [title, description, dueDate, priority, leadId, customerId, assignedTo, req.user.id]
  );

  if (leadId) {
    run("UPDATE leads SET next_follow_up = ?, updated_at = datetime('now') WHERE id = ?", [dueDate, leadId]);
  }

  const task = get(
    `SELECT t.*, u.name AS assigned_name, l.title AS lead_title, c.name AS customer_name
     FROM tasks t
     LEFT JOIN users u ON u.id = t.assigned_to
     LEFT JOIN leads l ON l.id = t.lead_id
     LEFT JOIN customers c ON c.id = t.customer_id
     WHERE t.id = ?`,
    [result.lastInsertRowid]
  );

  return res.status(201).json({
    task: { ...task, is_overdue: task.status === 'Pending' && task.due_date < todayIso() },
  });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT * FROM tasks WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Follow-up task not found.' });
  if (!isElevatedRole(req.user.role_name) && existing.assigned_to !== req.user.id && existing.created_by !== req.user.id) {
    return res.status(403).json({ error: 'You do not have permission to update this task.' });
  }

  const title = req.body?.title !== undefined ? sanitizeStr(req.body.title, 200) : existing.title;
  const description = req.body?.description !== undefined ? sanitizeStr(req.body.description, 1500) : existing.description;
  const dueDate = req.body?.due_date !== undefined ? sanitizeStr(req.body.due_date, 20) : existing.due_date;
  const priority = req.body?.priority !== undefined && TASK_PRIORITIES.includes(req.body.priority) ? req.body.priority : existing.priority;
  const status = req.body?.status !== undefined && TASK_STATUSES.includes(req.body.status) ? req.body.status : existing.status;
  const assignedTo = isElevatedRole(req.user.role_name) && req.body?.assigned_to !== undefined
    ? (req.body.assigned_to ? Number(req.body.assigned_to) : null)
    : existing.assigned_to;

  if (!isNonEmptyString(title, 200) || !isValidIsoDate(dueDate)) {
    return res.status(400).json({ error: 'Valid title and due date (YYYY-MM-DD) are required.' });
  }

  const completedAt =
    status === 'Completed' && existing.status !== 'Completed'
      ? new Date().toISOString()
      : status === 'Pending'
        ? null
        : existing.completed_at;

  run(
    `UPDATE tasks
     SET title = ?, description = ?, due_date = ?, priority = ?, status = ?, assigned_to = ?,
         completed_at = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [title, description, dueDate, priority, status, assignedTo, completedAt, id]
  );

  const task = get(
    `SELECT t.*, u.name AS assigned_name, l.title AS lead_title, c.name AS customer_name
     FROM tasks t
     LEFT JOIN users u ON u.id = t.assigned_to
     LEFT JOIN leads l ON l.id = t.lead_id
     LEFT JOIN customers c ON c.id = t.customer_id
     WHERE t.id = ?`,
    [id]
  );

  return res.json({
    task: { ...task, is_overdue: task.status === 'Pending' && task.due_date < todayIso() },
  });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT * FROM tasks WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Follow-up task not found.' });
  if (!isElevatedRole(req.user.role_name) && existing.assigned_to !== req.user.id && existing.created_by !== req.user.id) {
    return res.status(403).json({ error: 'You do not have permission to delete this task.' });
  }

  run('DELETE FROM tasks WHERE id = ?', [id]);
  return res.json({ deleted: true });
});

export default router;
