import { Router } from 'express';
import { all, get, run, transaction } from '../db.js';
import { isElevatedRole, requireAuth } from '../middleware/auth.js';
import {
  LEAD_STATUSES,
  isNonEmptyString,
  isValidEmail,
  isValidIsoDate,
  sanitizeStr,
  toNumber,
} from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

function getLeadWithOwner(id) {
  return get(
    `SELECT l.*, u.name AS owner_name, u.email AS owner_email,
            c.name AS customer_name, c.company AS customer_company
     FROM leads l
     LEFT JOIN users u ON u.id = l.owner_id
     LEFT JOIN customers c ON c.id = l.customer_id
     WHERE l.id = ?`,
    [id]
  );
}

function canAccessLead(user, lead) {
  if (!lead) return false;
  if (isElevatedRole(user.role_name)) return true;
  return lead.owner_id === user.id || lead.owner_id === null;
}

// List / search / filter leads
router.get('/', (req, res) => {
  const search = sanitizeStr(req.query.search, 120);
  const status = sanitizeStr(req.query.status, 40);
  const source = sanitizeStr(req.query.source, 40);
  const ownerId = req.query.owner_id ? Number(req.query.owner_id) : null;

  const conditions = [];
  const params = [];

  // Salesperson sees only their own or unassigned leads; owner/manager see all
  if (!isElevatedRole(req.user.role_name)) {
    conditions.push('(l.owner_id = ? OR l.owner_id IS NULL)');
    params.push(req.user.id);
  }

  if (search) {
    const like = `%${search.toLowerCase()}%`;
    conditions.push(
      '(lower(l.title) LIKE ? OR lower(l.contact_name) LIKE ? OR lower(l.company) LIKE ? OR lower(l.email) LIKE ?)'
    );
    params.push(like, like, like, like);
  }

  if (status && LEAD_STATUSES.includes(status)) {
    conditions.push('l.status = ?');
    params.push(status);
  }

  if (source) {
    conditions.push('l.source = ?');
    params.push(source);
  }

  if (ownerId && Number.isFinite(ownerId)) {
    conditions.push('l.owner_id = ?');
    params.push(ownerId);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const leads = all(
    `SELECT l.*, u.name AS owner_name, u.email AS owner_email,
            (SELECT COUNT(*) FROM tasks t WHERE t.lead_id = l.id AND t.status = 'Pending') AS pending_tasks_count,
            (SELECT COUNT(*) FROM activities a WHERE a.lead_id = l.id) AS activities_count
     FROM leads l
     LEFT JOIN users u ON u.id = l.owner_id
     ${where}
     ORDER BY l.updated_at DESC, l.id DESC`,
    params
  );

  return res.json({ leads });
});

// Get lead detail with activities, tasks, quotations
router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const lead = getLeadWithOwner(id);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });
  if (!canAccessLead(req.user, lead)) {
    return res.status(403).json({ error: 'You do not have access to this lead.' });
  }

  const activities = all(
    `SELECT a.*, u.name AS user_name
     FROM activities a
     LEFT JOIN users u ON u.id = a.user_id
     WHERE a.lead_id = ?
     ORDER BY a.created_at DESC, a.id DESC`,
    [id]
  );

  const tasks = all(
    `SELECT t.*, u.name AS assigned_name
     FROM tasks t
     LEFT JOIN users u ON u.id = t.assigned_to
     WHERE t.lead_id = ?
     ORDER BY CASE WHEN t.status = 'Pending' THEN 0 ELSE 1 END, t.due_date ASC`,
    [id]
  );

  const quotations = all(
    `SELECT id, quote_number, title, status, valid_until, total, created_at
     FROM quotations
     WHERE lead_id = ?
     ORDER BY created_at DESC, id DESC`,
    [id]
  );

  return res.json({ lead, activities, tasks, quotations });
});

// Create lead
router.post('/', (req, res) => {
  const title = sanitizeStr(req.body?.title, 180);
  const contactName = sanitizeStr(req.body?.contact_name, 140);
  const company = sanitizeStr(req.body?.company, 160);
  const email = sanitizeStr(req.body?.email, 200);
  const phone = sanitizeStr(req.body?.phone, 40);
  const source = sanitizeStr(req.body?.source, 60) || 'Website';
  const status = LEAD_STATUSES.includes(req.body?.status) ? req.body.status : 'New';
  const estimatedValue = Math.max(0, toNumber(req.body?.estimated_value, 0));
  const notes = sanitizeStr(req.body?.notes, 2000);
  const nextFollowUp = sanitizeStr(req.body?.next_follow_up, 20) || null;
  const requestedOwner = req.body?.owner_id ? Number(req.body.owner_id) : req.user.id;
  const ownerId = isElevatedRole(req.user.role_name) ? requestedOwner : req.user.id;

  if (!isNonEmptyString(title, 180)) {
    return res.status(400).json({ error: 'Lead title is required.' });
  }
  if (!isNonEmptyString(contactName, 140)) {
    return res.status(400).json({ error: 'Contact name is required.' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (!isValidIsoDate(nextFollowUp)) {
    return res.status(400).json({ error: 'Next follow-up date must be YYYY-MM-DD.' });
  }

  let newId = null;
  transaction(() => {
    const result = run(
      `INSERT INTO leads (title, contact_name, company, email, phone, source, status, estimated_value, owner_id, notes, next_follow_up)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, contactName, company, email, phone, source, status, estimatedValue, ownerId || null, notes, nextFollowUp],
      false
    );
    newId = result.lastInsertRowid;

    run(
      `INSERT INTO activities (entity_type, entity_id, lead_id, user_id, activity_type, summary, details)
       VALUES ('lead', ?, ?, ?, 'Note', ?, ?)`,
      [newId, newId, req.user.id, 'Lead created', `Captured from ${source} in stage "${status}".`],
      false
    );
  });

  return res.status(201).json({ lead: getLeadWithOwner(newId) });
});

// Update lead (supports status changes, owner reassignment, notes, follow-up date)
router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = getLeadWithOwner(id);
  if (!existing) return res.status(404).json({ error: 'Lead not found.' });
  if (!canAccessLead(req.user, existing)) {
    return res.status(403).json({ error: 'You do not have permission to edit this lead.' });
  }

  const title = req.body?.title !== undefined ? sanitizeStr(req.body.title, 180) : existing.title;
  const contactName = req.body?.contact_name !== undefined ? sanitizeStr(req.body.contact_name, 140) : existing.contact_name;
  const company = req.body?.company !== undefined ? sanitizeStr(req.body.company, 160) : existing.company;
  const email = req.body?.email !== undefined ? sanitizeStr(req.body.email, 200) : existing.email;
  const phone = req.body?.phone !== undefined ? sanitizeStr(req.body.phone, 40) : existing.phone;
  const source = req.body?.source !== undefined ? sanitizeStr(req.body.source, 60) : existing.source;
  const status = req.body?.status !== undefined ? req.body.status : existing.status;
  const estimatedValue = req.body?.estimated_value !== undefined ? Math.max(0, toNumber(req.body.estimated_value, 0)) : existing.estimated_value;
  const notes = req.body?.notes !== undefined ? sanitizeStr(req.body.notes, 2000) : existing.notes;
  const nextFollowUp = req.body?.next_follow_up !== undefined ? (sanitizeStr(req.body.next_follow_up, 20) || null) : existing.next_follow_up;
  const lostReason = req.body?.lost_reason !== undefined ? sanitizeStr(req.body.lost_reason, 500) : existing.lost_reason;

  let ownerId = existing.owner_id;
  if (req.body?.owner_id !== undefined) {
    if (!isElevatedRole(req.user.role_name) && Number(req.body.owner_id) !== existing.owner_id) {
      return res.status(403).json({ error: 'Only owners and managers can reassign leads.' });
    }
    ownerId = req.body.owner_id ? Number(req.body.owner_id) : null;
  }

  if (!isNonEmptyString(title, 180) || !isNonEmptyString(contactName, 140)) {
    return res.status(400).json({ error: 'Lead title and contact name are required.' });
  }
  if (!LEAD_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Invalid lead status: ${status}` });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (!isValidIsoDate(nextFollowUp)) {
    return res.status(400).json({ error: 'Next follow-up date must be YYYY-MM-DD.' });
  }

  transaction(() => {
    run(
      `UPDATE leads
       SET title = ?, contact_name = ?, company = ?, email = ?, phone = ?, source = ?,
           status = ?, estimated_value = ?, owner_id = ?, notes = ?, next_follow_up = ?,
           lost_reason = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [title, contactName, company, email, phone, source, status, estimatedValue, ownerId, notes, nextFollowUp, lostReason, id],
      false
    );

    if (status !== existing.status) {
      run(
        `INSERT INTO activities (entity_type, entity_id, lead_id, customer_id, user_id, activity_type, summary, details)
         VALUES ('lead', ?, ?, ?, ?, 'Status Change', ?, ?)`,
        [
          id,
          id,
          existing.customer_id || null,
          req.user.id,
          `Stage moved: ${existing.status} → ${status}`,
          lostReason && status === 'Lost' ? `Reason: ${lostReason}` : '',
        ],
        false
      );
    }

    if (ownerId !== existing.owner_id) {
      const newOwner = ownerId ? get('SELECT name FROM users WHERE id = ?', [ownerId]) : null;
      run(
        `INSERT INTO activities (entity_type, entity_id, lead_id, user_id, activity_type, summary, details)
         VALUES ('lead', ?, ?, ?, 'Note', ?, ?)`,
        [id, id, req.user.id, 'Owner updated', `Assigned to ${newOwner?.name || 'Unassigned'}.`],
        false
      );
    }
  });

  return res.json({ lead: getLeadWithOwner(id) });
});

// Convert Won lead to Customer WITHOUT duplicate records
router.post('/:id/convert', (req, res) => {
  const id = Number(req.params.id);
  const lead = getLeadWithOwner(id);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });
  if (!canAccessLead(req.user, lead)) {
    return res.status(403).json({ error: 'You do not have permission to convert this lead.' });
  }

  let customer = null;
  let alreadyExisted = false;

  transaction(() => {
    // 1. Check if this lead was already converted
    if (lead.customer_id) {
      customer = get('SELECT * FROM customers WHERE id = ?', [lead.customer_id]);
      if (customer) {
        alreadyExisted = true;
        return;
      }
    }

    const bySourceLead = get('SELECT * FROM customers WHERE source_lead_id = ?', [id]);
    if (bySourceLead) {
      customer = bySourceLead;
      alreadyExisted = true;
      run("UPDATE leads SET customer_id = ?, status = 'Won', updated_at = datetime('now') WHERE id = ?", [customer.id, id], false);
      return;
    }

    // 2. Check if a customer with the same email already exists to avoid duplicate records
    if (lead.email) {
      const byEmail = get('SELECT * FROM customers WHERE lower(email) = ?', [lead.email.toLowerCase()]);
      if (byEmail) {
        customer = byEmail;
        alreadyExisted = true;
        run("UPDATE leads SET customer_id = ?, status = 'Won', updated_at = datetime('now') WHERE id = ?", [customer.id, id], false);
        run('UPDATE quotations SET customer_id = ? WHERE lead_id = ? AND customer_id IS NULL', [customer.id, id], false);
        run(
          `INSERT INTO activities (entity_type, entity_id, lead_id, customer_id, user_id, activity_type, summary, details)
           VALUES ('customer', ?, ?, ?, ?, 'Status Change', ?, ?)`,
          [customer.id, id, customer.id, req.user.id, 'Won lead linked to existing customer', `Linked "${lead.title}" to prevent duplicate customer record.`],
          false
        );
        return;
      }
    }

    // 3. Create new customer record
    const insertRes = run(
      `INSERT INTO customers (name, company, email, phone, notes, source_lead_id, owner_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [lead.contact_name, lead.company, lead.email, lead.phone, lead.notes, id, lead.owner_id || req.user.id],
      false
    );
    const customerId = insertRes.lastInsertRowid;

    run("UPDATE leads SET customer_id = ?, status = 'Won', updated_at = datetime('now') WHERE id = ?", [customerId, id], false);
    run('UPDATE quotations SET customer_id = ? WHERE lead_id = ? AND customer_id IS NULL', [customerId, id], false);
    run('UPDATE tasks SET customer_id = ? WHERE lead_id = ? AND customer_id IS NULL', [customerId, id], false);

    run(
      `INSERT INTO activities (entity_type, entity_id, lead_id, customer_id, user_id, activity_type, summary, details)
       VALUES ('lead', ?, ?, ?, ?, 'Status Change', ?, ?)`,
      [id, id, customerId, req.user.id, 'Lead converted to customer', `Created customer record #${customerId} for ${lead.contact_name}.`],
      false
    );

    customer = get('SELECT * FROM customers WHERE id = ?', [customerId]);
  });

  return res.status(alreadyExisted ? 200 : 201).json({
    customer,
    lead: getLeadWithOwner(id),
    alreadyExisted,
    message: alreadyExisted
      ? 'Linked to existing customer record (duplicate prevented).'
      : 'Lead converted to customer successfully.',
  });
});

// Delete lead
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const lead = getLeadWithOwner(id);
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });
  if (!isElevatedRole(req.user.role_name) && lead.owner_id !== req.user.id) {
    return res.status(403).json({ error: 'You do not have permission to delete this lead.' });
  }

  run('DELETE FROM leads WHERE id = ?', [id]);
  return res.json({ deleted: true });
});

export default router;
