import bcrypt from 'bcryptjs';
import { initDb, get, run, transaction } from './db.js';

function isoDaysFromNow(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function seedIfEmpty() {
  await initDb();
  const existingRole = get('SELECT COUNT(*) AS count FROM roles');
  if (existingRole && existingRole.count > 0) {
    return false;
  }

  console.log('Seeding Vibeathon CRM database with fictional demo data...');

  const ownerHash = bcrypt.hashSync('Owner@123', 10);
  const managerHash = bcrypt.hashSync('Manager@123', 10);
  const salesHash = bcrypt.hashSync('Sales@123', 10);

  transaction(() => {
    // Roles
    run('INSERT INTO roles (name, description) VALUES (?, ?)', ['owner', 'Business owner with full access to all records, users, and reports'], false);
    run('INSERT INTO roles (name, description) VALUES (?, ?)', ['manager', 'Sales manager who can view all team leads, reassign owners, and review pipeline'], false);
    run('INSERT INTO roles (name, description) VALUES (?, ?)', ['salesperson', 'Sales representative managing assigned leads, follow-ups, customers, and quotations'], false);

    const ownerRole = get('SELECT id FROM roles WHERE name = ?', ['owner']).id;
    const managerRole = get('SELECT id FROM roles WHERE name = ?', ['manager']).id;
    const salesRole = get('SELECT id FROM roles WHERE name = ?', ['salesperson']).id;

    // Users (demo accounts)
    const ananyaId = run(
      'INSERT INTO users (name, email, password_hash, role_id, phone) VALUES (?, ?, ?, ?, ?)',
      ['Ananya Mehta', 'owner@democrm.local', ownerHash, ownerRole, '+91 98200 10001'],
      false
    ).lastInsertRowid;

    const rohanId = run(
      'INSERT INTO users (name, email, password_hash, role_id, phone) VALUES (?, ?, ?, ?, ?)',
      ['Rohan Kulkarni', 'manager@democrm.local', managerHash, managerRole, '+91 98200 10002'],
      false
    ).lastInsertRowid;

    const priyaId = run(
      'INSERT INTO users (name, email, password_hash, role_id, phone) VALUES (?, ?, ?, ?, ?)',
      ['Priya Sharma', 'priya@democrm.local', salesHash, salesRole, '+91 98200 10003'],
      false
    ).lastInsertRowid;

    const arjunId = run(
      'INSERT INTO users (name, email, password_hash, role_id, phone) VALUES (?, ?, ?, ?, ?)',
      ['Arjun Nair', 'arjun@democrm.local', salesHash, salesRole, '+91 98200 10004'],
      false
    ).lastInsertRowid;

    // Products / Services Catalog
    const p1 = run(
      'INSERT INTO products (name, sku, description, unit_price, unit) VALUES (?, ?, ?, ?, ?)',
      ['CRM Starter Plan (Annual)', 'CRM-STR-01', 'Cloud CRM license for up to 10 users with support', 48000, 'license'],
      false
    ).lastInsertRowid;
    const p2 = run(
      'INSERT INTO products (name, sku, description, unit_price, unit) VALUES (?, ?, ?, ?, ?)',
      ['Onboarding & Data Migration', 'SVC-ONB-02', 'Import spreadsheets, setup stages, and train team', 22000, 'package'],
      false
    ).lastInsertRowid;
    const p3 = run(
      'INSERT INTO products (name, sku, description, unit_price, unit) VALUES (?, ?, ?, ?, ?)',
      ['WhatsApp Integration Module', 'ADD-WA-03', 'Capture inbound enquiries directly into pipeline', 15000, 'module'],
      false
    ).lastInsertRowid;
    const p4 = run(
      'INSERT INTO products (name, sku, description, unit_price, unit) VALUES (?, ?, ?, ?, ?)',
      ['Custom Analytics Dashboard', 'SVC-BI-04', 'Executive KPI reports and scheduled email exports', 30000, 'project'],
      false
    ).lastInsertRowid;

    // Existing Customers (some converted from Won leads below)
    const cust1 = run(
      'INSERT INTO customers (name, company, email, phone, address, notes, owner_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ['Vikram Desai', 'Deccan Logistics Pvt Ltd', 'vikram@deccanlogistics.example', '+91 98111 22334', 'Baner Road, Pune, MH', 'Renewed annual plan; interested in analytics add-on next quarter.', priyaId],
      false
    ).lastInsertRowid;

    const cust2 = run(
      'INSERT INTO customers (name, company, email, phone, address, notes, owner_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ['Meera Iyer', 'BrightPath EdTech', 'meera@brightpath.example', '+91 98450 55667', 'Indiranagar, Bengaluru, KA', 'Active customer with 18 sales reps using pipeline tracking daily.', arjunId],
      false
    ).lastInsertRowid;

    // Leads across all 6 stages
    const lead1 = run(
      `INSERT INTO leads (title, contact_name, company, email, phone, source, status, estimated_value, owner_id, notes, next_follow_up)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['CRM Rollout for 15 Reps', 'Kavita Rao', 'Apex MedTech Solutions', 'kavita@apexmedtech.example', '+91 99001 44556', 'Website', 'New', 95000, priyaId, 'Enquired via website contact form. Currently tracking leads in Excel.', isoDaysFromNow(1)],
      false
    ).lastInsertRowid;

    const lead2 = run(
      `INSERT INTO leads (title, contact_name, company, email, phone, source, status, estimated_value, owner_id, notes, next_follow_up)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['Dealer Follow-up Automation', 'Suresh Verma', 'GreenVolt Motors', 'suresh@greenvolt.example', '+91 97654 33221', 'Referral', 'Contacted', 140000, arjunId, 'Had an initial discovery call. Wants WhatsApp enquiry capture and overdue reminders.', isoDaysFromNow(-2)],
      false
    ).lastInsertRowid;

    const lead3 = run(
      `INSERT INTO leads (title, contact_name, company, email, phone, source, status, estimated_value, owner_id, notes, next_follow_up)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['Branch Sales Pipeline Setup', 'Neha Kapoor', 'UrbanNest Interiors', 'neha@urbannest.example', '+91 98220 77889', 'LinkedIn', 'Qualified', 118000, priyaId, 'Budget approved for Q1. Needs quotation including onboarding and training.', isoDaysFromNow(-1)],
      false
    ).lastInsertRowid;

    const lead4 = run(
      `INSERT INTO leads (title, contact_name, company, email, phone, source, status, estimated_value, owner_id, notes, next_follow_up)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['Annual SaaS CRM + BI Bundle', 'Rajesh Menon', 'Coastal Foods Export', 'rajesh@coastalfoods.example', '+91 98470 99001', 'Trade Show', 'Quotation', 165000, arjunId, 'Sent formal quote QT-2026-1001. Waiting on CFO sign-off.', isoDaysFromNow(0)],
      false
    ).lastInsertRowid;

    const lead5 = run(
      `INSERT INTO leads (title, contact_name, company, email, phone, source, status, estimated_value, owner_id, customer_id, notes, next_follow_up)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['CRM Starter + Migration', 'Vikram Desai', 'Deccan Logistics Pvt Ltd', 'vikram@deccanlogistics.example', '+91 98111 22334', 'Referral', 'Won', 82600, priyaId, cust1, 'Converted to customer. Onboarding completed.', null],
      false
    ).lastInsertRowid;

    const lead6 = run(
      `INSERT INTO leads (title, contact_name, company, email, phone, source, status, estimated_value, owner_id, customer_id, notes, next_follow_up)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['Sales Team Hub Deployment', 'Meera Iyer', 'BrightPath EdTech', 'meera@brightpath.example', '+91 98450 55667', 'Website', 'Won', 115000, arjunId, cust2, 'Deal closed after pilot demo.', null],
      false
    ).lastInsertRowid;

    const lead7 = run(
      `INSERT INTO leads (title, contact_name, company, email, phone, source, status, estimated_value, owner_id, notes, lost_reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['Fleet Enquiry Tracker', 'Deepak Joshi', 'MetroCab Partners', 'deepak@metrocab.example', '+91 98190 66554', 'Cold Call', 'Lost', 55000, rohanId, 'Evaluated two vendors; postponed project until next fiscal year.', 'Budget frozen for current quarter'],
      false
    ).lastInsertRowid;

    const lead8 = run(
      `INSERT INTO leads (title, contact_name, company, email, phone, source, status, estimated_value, owner_id, notes, next_follow_up)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['Showroom Quotation Workflow', 'Sneha Patil', 'SolarEdge Appliances', 'sneha@solaredge.example', '+91 98230 11229', 'Phone', 'Quotation', 88000, rohanId, 'Requested printable PDF quotations with GST line items.', isoDaysFromNow(3)],
      false
    ).lastInsertRowid;

    const lead9 = run(
      `INSERT INTO leads (title, contact_name, company, email, phone, source, status, estimated_value, owner_id, notes, next_follow_up)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['Multi-city Lead Capture', 'Aman Gupta', 'FinBridge Advisory', 'aman@finbridge.example', '+91 98100 33445', 'LinkedIn', 'Qualified', 130000, arjunId, 'Strong fit. Needs role-based access for regional managers.', isoDaysFromNow(2)],
      false
    ).lastInsertRowid;

    const lead10 = run(
      `INSERT INTO leads (title, contact_name, company, email, phone, source, status, estimated_value, owner_id, notes, next_follow_up)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['Inbound Web Enquiries Hub', 'Divya Krishnan', 'FreshCart Retail', 'divya@freshcart.example', '+91 98840 77665', 'Website', 'New', 72000, ananyaId, 'Inbound enquiry submitted this morning. Assign to sales rep.', isoDaysFromNow(1)],
      false
    ).lastInsertRowid;

    // Link source_lead_id on customers for duplicate prevention
    run('UPDATE customers SET source_lead_id = ? WHERE id = ?', [lead5, cust1], false);
    run('UPDATE customers SET source_lead_id = ? WHERE id = ?', [lead6, cust2], false);

    // Activities (interaction history)
    const acts = [
      ['lead', lead1, lead1, null, priyaId, 'Note', 'Inbound enquiry captured', 'Kavita submitted the form asking for a 15-seat rollout timeline.'],
      ['lead', lead2, lead2, null, arjunId, 'Call', 'Discovery call completed', 'Discussed losing enquiries on WhatsApp. Interested in automated overdue alerts.'],
      ['lead', lead3, lead3, null, priyaId, 'Meeting', 'Product demo with operations head', 'Demonstrated pipeline board and quotation PDF export. Positive feedback.'],
      ['lead', lead4, lead4, null, arjunId, 'Email', 'Sent formal quotation QT-2026-1001', 'Shared annual plan + BI bundle pricing with 10% launch discount.'],
      ['lead', lead5, lead5, cust1, priyaId, 'Status Change', 'Lead marked Won and converted', 'Automatically converted to customer Deccan Logistics Pvt Ltd.'],
      ['customer', cust1, lead5, cust1, priyaId, 'Call', 'Quarterly check-in call', 'Team is happy with follow-up reminders. Considering WhatsApp add-on.'],
      ['customer', cust2, lead6, cust2, arjunId, 'Email', 'Shared onboarding summary', 'Sent admin tips and role permission overview to Meera.'],
      ['lead', lead7, lead7, null, rohanId, 'Status Change', 'Marked as Lost', 'Budget frozen for current quarter; revisit in 6 months.'],
      ['lead', lead8, lead8, null, rohanId, 'WhatsApp', 'Confirmed GST requirement', 'Sneha needs 18% GST tax calculation on printable quotations.'],
      ['lead', lead9, lead9, null, arjunId, 'Call', 'Qualified RBAC requirements', 'Needs owner, manager, and salesperson views separated cleanly.'],
    ];

    for (const a of acts) {
      run(
        `INSERT INTO activities (entity_type, entity_id, lead_id, customer_id, user_id, activity_type, summary, details)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        a,
        false
      );
    }

    // Tasks / Follow-ups (including overdue, today, upcoming, completed)
    const tasks = [
      ['Call Suresh about WhatsApp demo', 'Follow up on discovery call notes and share sample workflow.', isoDaysFromNow(-2), 'Urgent', 'Pending', lead2, null, arjunId, rohanId],
      ['Prepare quotation for UrbanNest', 'Include CRM Starter Plan + Onboarding & Migration.', isoDaysFromNow(-1), 'High', 'Pending', lead3, null, priyaId, rohanId],
      ['Check CFO sign-off on QT-2026-1001', 'Confirm payment terms and start date with Rajesh.', isoDaysFromNow(0), 'High', 'Pending', lead4, null, arjunId, arjunId],
      ['First contact call with Kavita', 'Schedule 20-minute intro demo for Apex MedTech.', isoDaysFromNow(1), 'Medium', 'Pending', lead1, null, priyaId, ananyaId],
      ['Assign owner & send intro email', 'Review FreshCart Retail requirements before assigning.', isoDaysFromNow(1), 'Medium', 'Pending', lead10, null, ananyaId, ananyaId],
      ['Send revised GST quote PDF', 'Share final PDF with SolarEdge Appliances.', isoDaysFromNow(3), 'Low', 'Pending', lead8, null, rohanId, rohanId],
      ['Quarterly renewal check-in', 'Discuss WhatsApp Integration add-on with Vikram.', isoDaysFromNow(5), 'Low', 'Pending', null, cust1, priyaId, priyaId],
      ['Complete onboarding walkthrough', 'Finished training session for BrightPath EdTech.', isoDaysFromNow(-4), 'Medium', 'Completed', null, cust2, arjunId, rohanId],
    ];

    for (const t of tasks) {
      const completedAt = t[4] === 'Completed' ? new Date().toISOString() : null;
      run(
        `INSERT INTO tasks (title, description, due_date, priority, status, lead_id, customer_id, assigned_to, created_by, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [...t, completedAt],
        false
      );
    }

    // Quotations with exact calculated totals
    // Quote 1: Coastal Foods Export (lead4) - Sent
    const q1Sub = 48000 * 2 + 22000 + 30000; // 148000
    const q1DiscPct = 5;
    const q1DiscAmt = q1Sub * (q1DiscPct / 100); // 7400
    const q1TaxPct = 18;
    const q1TaxAmt = (q1Sub - q1DiscAmt) * (q1TaxPct / 100); // 25308
    const q1Total = q1Sub - q1DiscAmt + q1TaxAmt; // 165908

    const q1Id = run(
      `INSERT INTO quotations (quote_number, lead_id, title, status, valid_until, discount_percent, tax_percent, subtotal, discount_amount, tax_amount, total, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['QT-2026-1001', lead4, 'Annual SaaS CRM + BI Bundle', 'Sent', isoDaysFromNow(14), q1DiscPct, q1TaxPct, q1Sub, q1DiscAmt, q1TaxAmt, q1Total, 'Includes priority onboarding and executive reporting.', arjunId],
      false
    ).lastInsertRowid;

    run('INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?)', [q1Id, p1, 'CRM Starter Plan (Annual) — 10 users/pack', 2, 48000, 96000], false);
    run('INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?)', [q1Id, p2, 'Onboarding & Data Migration', 1, 22000, 22000], false);
    run('INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?)', [q1Id, p4, 'Custom Analytics Dashboard', 1, 30000, 30000], false);

    // Quote 2: Deccan Logistics (lead5 / cust1) - Accepted
    const q2Sub = 48000 + 22000; // 70000
    const q2DiscPct = 0;
    const q2DiscAmt = 0;
    const q2TaxPct = 18;
    const q2TaxAmt = 12600;
    const q2Total = 82600;

    const q2Id = run(
      `INSERT INTO quotations (quote_number, lead_id, customer_id, title, status, valid_until, discount_percent, tax_percent, subtotal, discount_amount, tax_amount, total, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['QT-2026-1002', lead5, cust1, 'CRM Starter + Migration', 'Accepted', isoDaysFromNow(-5), q2DiscPct, q2TaxPct, q2Sub, q2DiscAmt, q2TaxAmt, q2Total, 'Accepted and converted to active customer.', priyaId],
      false
    ).lastInsertRowid;

    run('INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?)', [q2Id, p1, 'CRM Starter Plan (Annual)', 1, 48000, 48000], false);
    run('INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?)', [q2Id, p2, 'Onboarding & Data Migration', 1, 22000, 22000], false);

    // Quote 3: SolarEdge Appliances (lead8) - Draft
    const q3Sub = 48000 + 15000 + 22000; // 85000
    const q3DiscPct = 10;
    const q3DiscAmt = 8500;
    const q3TaxPct = 18;
    const q3TaxAmt = (q3Sub - q3DiscAmt) * 0.18; // 13770
    const q3Total = q3Sub - q3DiscAmt + q3TaxAmt; // 90270

    const q3Id = run(
      `INSERT INTO quotations (quote_number, lead_id, title, status, valid_until, discount_percent, tax_percent, subtotal, discount_amount, tax_amount, total, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['QT-2026-1003', lead8, 'Showroom Quotation Workflow Package', 'Draft', isoDaysFromNow(21), q3DiscPct, q3TaxPct, q3Sub, q3DiscAmt, q3TaxAmt, q3Total, '10% festival launch discount applied.', rohanId],
      false
    ).lastInsertRowid;

    run('INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?)', [q3Id, p1, 'CRM Starter Plan (Annual)', 1, 48000, 48000], false);
    run('INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?)', [q3Id, p3, 'WhatsApp Integration Module', 1, 15000, 15000], false);
    run('INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?)', [q3Id, p2, 'Onboarding & Data Migration', 1, 22000, 22000], false);
  });

  console.log('Seed completed successfully.');
  return true;
}

// Allow running directly via `npm run seed`
const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirectRun) {
  seedIfEmpty()
    .then((seeded) => {
      if (!seeded) console.log('Database already contains data; skipping seed.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
