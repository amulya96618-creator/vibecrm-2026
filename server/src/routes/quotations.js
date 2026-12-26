import { Router } from 'express';
import { all, get, run, transaction } from '../db.js';
import { isElevatedRole, requireAuth } from '../middleware/auth.js';
import {
  QUOTE_STATUSES,
  calculateQuotationTotals,
  isNonEmptyString,
  isValidIsoDate,
  sanitizeStr,
} from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

function generateQuoteNumber() {
  const year = new Date().getFullYear();
  const row = get('SELECT MAX(id) AS max_id FROM quotations');
  const seq = 1001 + (row?.max_id || 0);
  return `QT-${year}-${seq}`;
}

function getFullQuotation(id) {
  const quotation = get(
    `SELECT q.*,
            u.name AS created_by_name,
            l.title AS lead_title, l.contact_name AS lead_contact_name,
            l.company AS lead_company, l.email AS lead_email, l.phone AS lead_phone,
            c.name AS customer_name, c.company AS customer_company,
            c.email AS customer_email, c.phone AS customer_phone, c.address AS customer_address
     FROM quotations q
     LEFT JOIN users u ON u.id = q.created_by
     LEFT JOIN leads l ON l.id = q.lead_id
     LEFT JOIN customers c ON c.id = q.customer_id
     WHERE q.id = ?`,
    [id]
  );
  if (!quotation) return null;

  const items = all(
    `SELECT qi.*, p.sku AS product_sku
     FROM quotation_items qi
     LEFT JOIN products p ON p.id = qi.product_id
     WHERE qi.quotation_id = ?
     ORDER BY qi.id ASC`,
    [id]
  );

  return { ...quotation, items };
}

router.get('/', (req, res) => {
  const conditions = [];
  const params = [];

  if (!isElevatedRole(req.user.role_name)) {
    conditions.push('(q.created_by = ? OR l.owner_id = ? OR c.owner_id = ?)');
    params.push(req.user.id, req.user.id, req.user.id);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const quotations = all(
    `SELECT q.*,
            u.name AS created_by_name,
            l.title AS lead_title, l.contact_name AS lead_contact_name, l.company AS lead_company,
            c.name AS customer_name, c.company AS customer_company,
            (SELECT COUNT(*) FROM quotation_items qi WHERE qi.quotation_id = q.id) AS items_count
     FROM quotations q
     LEFT JOIN users u ON u.id = q.created_by
     LEFT JOIN leads l ON l.id = q.lead_id
     LEFT JOIN customers c ON c.id = q.customer_id
     ${where}
     ORDER BY q.created_at DESC, q.id DESC`,
    params
  );

  return res.json({ quotations });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const quotation = getFullQuotation(id);
  if (!quotation) return res.status(404).json({ error: 'Quotation not found.' });
  return res.json({ quotation });
});

router.post('/', (req, res) => {
  const title = sanitizeStr(req.body?.title, 200);
  const leadId = req.body?.lead_id ? Number(req.body.lead_id) : null;
  const customerId = req.body?.customer_id ? Number(req.body.customer_id) : null;
  const status = QUOTE_STATUSES.includes(req.body?.status) ? req.body.status : 'Draft';
  const validUntil = sanitizeStr(req.body?.valid_until, 20) || null;
  const notes = sanitizeStr(req.body?.notes, 2000);
  const terms = sanitizeStr(req.body?.terms, 2000) || 'Payment due within 15 days of acceptance. Prices valid until expiry date.';
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

  if (!isNonEmptyString(title, 200)) {
    return res.status(400).json({ error: 'Quotation title is required.' });
  }
  if (!isValidIsoDate(validUntil)) {
    return res.status(400).json({ error: 'Valid until date must be YYYY-MM-DD.' });
  }
  if (rawItems.length === 0) {
    return res.status(400).json({ error: 'Add at least one line item to the quotation.' });
  }
  if (rawItems.some((item) => !isNonEmptyString(item.description, 300))) {
    return res.status(400).json({ error: 'Every line item must have a description.' });
  }

  // Strictly calculate totals on the server
  const calc = calculateQuotationTotals(rawItems, req.body?.discount_percent, req.body?.tax_percent);
  const quoteNumber = generateQuoteNumber();

  let newId = null;
  transaction(() => {
    const result = run(
      `INSERT INTO quotations
       (quote_number, lead_id, customer_id, title, status, valid_until, discount_percent, tax_percent,
        subtotal, discount_amount, tax_amount, total, notes, terms, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        quoteNumber,
        leadId,
        customerId,
        title,
        status,
        validUntil,
        calc.discount_percent,
        calc.tax_percent,
        calc.subtotal,
        calc.discount_amount,
        calc.tax_amount,
        calc.total,
        notes,
        terms,
        req.user.id,
      ],
      false
    );
    newId = result.lastInsertRowid;

    for (const item of calc.items) {
      run(
        `INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, line_total)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [newId, item.product_id, item.description, item.quantity, item.unit_price, item.line_total],
        false
      );
    }

    if (leadId) {
      run(
        `INSERT INTO activities (entity_type, entity_id, lead_id, customer_id, user_id, activity_type, summary, details)
         VALUES ('lead', ?, ?, ?, ?, 'Note', ?, ?)`,
        [leadId, leadId, customerId, req.user.id, `Quotation ${quoteNumber} created`, `Total: ₹${calc.total.toLocaleString('en-IN')} (${status})`],
        false
      );
    }
  });

  return res.status(201).json({ quotation: getFullQuotation(newId) });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT * FROM quotations WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Quotation not found.' });

  const title = req.body?.title !== undefined ? sanitizeStr(req.body.title, 200) : existing.title;
  const leadId = req.body?.lead_id !== undefined ? (req.body.lead_id ? Number(req.body.lead_id) : null) : existing.lead_id;
  const customerId = req.body?.customer_id !== undefined ? (req.body.customer_id ? Number(req.body.customer_id) : null) : existing.customer_id;
  const status = req.body?.status !== undefined && QUOTE_STATUSES.includes(req.body.status) ? req.body.status : existing.status;
  const validUntil = req.body?.valid_until !== undefined ? (sanitizeStr(req.body.valid_until, 20) || null) : existing.valid_until;
  const notes = req.body?.notes !== undefined ? sanitizeStr(req.body.notes, 2000) : existing.notes;
  const terms = req.body?.terms !== undefined ? sanitizeStr(req.body.terms, 2000) : existing.terms;

  const existingItems = all('SELECT product_id, description, quantity, unit_price FROM quotation_items WHERE quotation_id = ?', [id]);
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : existingItems;

  if (!isNonEmptyString(title, 200) || rawItems.length === 0) {
    return res.status(400).json({ error: 'Title and at least one line item are required.' });
  }
  if (!isValidIsoDate(validUntil)) {
    return res.status(400).json({ error: 'Valid until date must be YYYY-MM-DD.' });
  }

  const calc = calculateQuotationTotals(
    rawItems,
    req.body?.discount_percent !== undefined ? req.body.discount_percent : existing.discount_percent,
    req.body?.tax_percent !== undefined ? req.body.tax_percent : existing.tax_percent
  );

  transaction(() => {
    run(
      `UPDATE quotations
       SET lead_id = ?, customer_id = ?, title = ?, status = ?, valid_until = ?,
           discount_percent = ?, tax_percent = ?, subtotal = ?, discount_amount = ?,
           tax_amount = ?, total = ?, notes = ?, terms = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        leadId,
        customerId,
        title,
        status,
        validUntil,
        calc.discount_percent,
        calc.tax_percent,
        calc.subtotal,
        calc.discount_amount,
        calc.tax_amount,
        calc.total,
        notes,
        terms,
        id,
      ],
      false
    );

    if (Array.isArray(req.body?.items)) {
      run('DELETE FROM quotation_items WHERE quotation_id = ?', [id], false);
      for (const item of calc.items) {
        run(
          `INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, line_total)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [id, item.product_id, item.description, item.quantity, item.unit_price, item.line_total],
          false
        );
      }
    }
  });

  return res.json({ quotation: getFullQuotation(id) });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT * FROM quotations WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Quotation not found.' });
  if (!isElevatedRole(req.user.role_name) && existing.created_by !== req.user.id) {
    return res.status(403).json({ error: 'You do not have permission to delete this quotation.' });
  }

  run('DELETE FROM quotations WHERE id = ?', [id]);
  return res.json({ deleted: true });
});

export default router;
