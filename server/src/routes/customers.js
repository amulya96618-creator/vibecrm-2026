import { Router } from 'express';
import { all, get, run } from '../db.js';
import { isElevatedRole, requireAuth } from '../middleware/auth.js';
import { isNonEmptyString, isValidEmail, sanitizeStr } from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const search = sanitizeStr(req.query.search, 120);
  const conditions = [];
  const params = [];

  if (!isElevatedRole(req.user.role_name)) {
    conditions.push('(c.owner_id = ? OR c.owner_id IS NULL)');
    params.push(req.user.id);
  }

  if (search) {
    const like = `%${search.toLowerCase()}%`;
    conditions.push(
      '(lower(c.name) LIKE ? OR lower(c.company) LIKE ? OR lower(c.email) LIKE ? OR lower(c.phone) LIKE ?)'
    );
    params.push(like, like, like, like);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const customers = all(
    `SELECT c.*, u.name AS owner_name,
            (SELECT COUNT(*) FROM leads l WHERE l.customer_id = c.id) AS leads_count,
            (SELECT COUNT(*) FROM quotations q WHERE q.customer_id = c.id) AS quotations_count,
            (SELECT COUNT(*) FROM activities a WHERE a.customer_id = c.id) AS activities_count
     FROM customers c
     LEFT JOIN users u ON u.id = c.owner_id
     ${where}
     ORDER BY c.updated_at DESC, c.id DESC`,
    params
  );

  return res.json({ customers });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const customer = get(
    `SELECT c.*, u.name AS owner_name
     FROM customers c
     LEFT JOIN users u ON u.id = c.owner_id
     WHERE c.id = ?`,
    [id]
  );

  if (!customer) return res.status(404).json({ error: 'Customer not found.' });
  if (!isElevatedRole(req.user.role_name) && customer.owner_id !== req.user.id && customer.owner_id !== null) {
    return res.status(403).json({ error: 'You do not have access to this customer.' });
  }

  const activities = all(
    `SELECT a.*, u.name AS user_name
     FROM activities a
     LEFT JOIN users u ON u.id = a.user_id
     WHERE a.customer_id = ? OR a.lead_id IN (SELECT id FROM leads WHERE customer_id = ?)
     ORDER BY a.created_at DESC, a.id DESC`,
    [id, id]
  );

  const leads = all(
    `SELECT id, title, status, source, estimated_value, created_at
     FROM leads WHERE customer_id = ? ORDER BY created_at DESC`,
    [id]
  );

  const quotations = all(
    `SELECT id, quote_number, title, status, valid_until, total, created_at
     FROM quotations WHERE customer_id = ? ORDER BY created_at DESC`,
    [id]
  );

  const tasks = all(
    `SELECT t.*, u.name AS assigned_name
     FROM tasks t
     LEFT JOIN users u ON u.id = t.assigned_to
     WHERE t.customer_id = ?
     ORDER BY CASE WHEN t.status = 'Pending' THEN 0 ELSE 1 END, t.due_date ASC`,
    [id]
  );

  return res.json({ customer, activities, leads, quotations, tasks });
});

router.post('/', (req, res) => {
  const name = sanitizeStr(req.body?.name, 140);
  const company = sanitizeStr(req.body?.company, 160);
  const email = sanitizeStr(req.body?.email, 200);
  const phone = sanitizeStr(req.body?.phone, 40);
  const address = sanitizeStr(req.body?.address, 400);
  const notes = sanitizeStr(req.body?.notes, 2000);
  const ownerId = isElevatedRole(req.user.role_name) && req.body?.owner_id ? Number(req.body.owner_id) : req.user.id;

  if (!isNonEmptyString(name, 140)) {
    return res.status(400).json({ error: 'Customer name is required.' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (email) {
    const dup = get('SELECT id FROM customers WHERE lower(email) = ?', [email.toLowerCase()]);
    if (dup) {
      return res.status(409).json({ error: 'A customer with this email already exists.' });
    }
  }

  const result = run(
    `INSERT INTO customers (name, company, email, phone, address, notes, owner_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name, company, email, phone, address, notes, ownerId]
  );

  const customer = get(
    `SELECT c.*, u.name AS owner_name FROM customers c LEFT JOIN users u ON u.id = c.owner_id WHERE c.id = ?`,
    [result.lastInsertRowid]
  );
  return res.status(201).json({ customer });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT * FROM customers WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Customer not found.' });
  if (!isElevatedRole(req.user.role_name) && existing.owner_id !== req.user.id && existing.owner_id !== null) {
    return res.status(403).json({ error: 'You do not have permission to edit this customer.' });
  }

  const name = req.body?.name !== undefined ? sanitizeStr(req.body.name, 140) : existing.name;
  const company = req.body?.company !== undefined ? sanitizeStr(req.body.company, 160) : existing.company;
  const email = req.body?.email !== undefined ? sanitizeStr(req.body.email, 200) : existing.email;
  const phone = req.body?.phone !== undefined ? sanitizeStr(req.body.phone, 40) : existing.phone;
  const address = req.body?.address !== undefined ? sanitizeStr(req.body.address, 400) : existing.address;
  const notes = req.body?.notes !== undefined ? sanitizeStr(req.body.notes, 2000) : existing.notes;
  const ownerId =
    isElevatedRole(req.user.role_name) && req.body?.owner_id !== undefined
      ? (req.body.owner_id ? Number(req.body.owner_id) : null)
      : existing.owner_id;

  if (!isNonEmptyString(name, 140)) {
    return res.status(400).json({ error: 'Customer name is required.' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  run(
    `UPDATE customers
     SET name = ?, company = ?, email = ?, phone = ?, address = ?, notes = ?, owner_id = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [name, company, email, phone, address, notes, ownerId, id]
  );

  const customer = get(
    `SELECT c.*, u.name AS owner_name FROM customers c LEFT JOIN users u ON u.id = c.owner_id WHERE c.id = ?`,
    [id]
  );
  return res.json({ customer });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT * FROM customers WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Customer not found.' });
  if (!isElevatedRole(req.user.role_name)) {
    return res.status(403).json({ error: 'Only owners and managers can delete customer records.' });
  }

  run('DELETE FROM customers WHERE id = ?', [id]);
  return res.json({ deleted: true });
});

export default router;
