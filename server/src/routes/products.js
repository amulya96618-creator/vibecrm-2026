import { Router } from 'express';
import { all, get, run } from '../db.js';
import { requireAuth, requireRoles } from '../middleware/auth.js';
import { isNonEmptyString, sanitizeStr, toNumber } from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const products = all('SELECT * FROM products WHERE active = 1 ORDER BY name ASC');
  return res.json({ products });
});

router.post('/', requireRoles('owner', 'manager'), (req, res) => {
  const name = sanitizeStr(req.body?.name, 160);
  const sku = sanitizeStr(req.body?.sku, 60).toUpperCase();
  const description = sanitizeStr(req.body?.description, 500);
  const unitPrice = Math.max(0, toNumber(req.body?.unit_price, 0));
  const unit = sanitizeStr(req.body?.unit, 40) || 'unit';

  if (!isNonEmptyString(name, 160) || !isNonEmptyString(sku, 60)) {
    return res.status(400).json({ error: 'Product name and SKU are required.' });
  }

  const existing = get('SELECT id FROM products WHERE upper(sku) = ?', [sku]);
  if (existing) {
    return res.status(409).json({ error: 'A product with this SKU already exists.' });
  }

  const result = run(
    'INSERT INTO products (name, sku, description, unit_price, unit) VALUES (?, ?, ?, ?, ?)',
    [name, sku, description, unitPrice, unit]
  );

  return res.status(201).json({ product: get('SELECT * FROM products WHERE id = ?', [result.lastInsertRowid]) });
});

export default router;
