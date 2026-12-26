import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { all, get, run } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { isNonEmptyString, isValidEmail, sanitizeStr } from '../utils/validation.js';

const router = Router();

router.post('/login', (req, res) => {
  const email = sanitizeStr(req.body?.email, 200).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const user = get(
    `SELECT u.id, u.name, u.email, u.phone, u.password_hash, u.active, r.name AS role_name
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE lower(u.email) = ?`,
    [email]
  );

  if (!user || !user.active || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = signToken(user);
  return res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role_name,
    },
  });
});

router.post('/register', (req, res) => {
  const name = sanitizeStr(req.body?.name, 120);
  const email = sanitizeStr(req.body?.email, 200).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const phone = sanitizeStr(req.body?.phone, 40);

  if (!isNonEmptyString(name, 120)) {
    return res.status(400).json({ error: 'Full name is required.' });
  }
  if (!email || !isValidEmail(email)) {
    return res.status(400).json({ error: 'A valid email address is required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const existing = get('SELECT id FROM users WHERE lower(email) = ?', [email]);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  // Self-registration always receives least-privilege salesperson role
  const salesRole = get('SELECT id FROM roles WHERE name = ?', ['salesperson']);
  const passwordHash = bcrypt.hashSync(password, 10);

  const result = run(
    'INSERT INTO users (name, email, password_hash, role_id, phone) VALUES (?, ?, ?, ?, ?)',
    [name, email, passwordHash, salesRole.id, phone]
  );

  const user = {
    id: result.lastInsertRowid,
    name,
    email,
    phone,
    role_name: 'salesperson',
  };

  return res.status(201).json({
    token: signToken(user),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role_name,
    },
  });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone,
      role: req.user.role_name,
    },
  });
});

router.get('/users', requireAuth, (req, res) => {
  const users = all(
    `SELECT u.id, u.name, u.email, u.phone, r.name AS role
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.active = 1
     ORDER BY u.name ASC`
  );
  return res.json({ users });
});

export default router;
