import pg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import request from 'supertest';

// Load env
dotenv.config({ path: './backend/.env' });

const dbUrl = process.env.DATABASE_URL;

// Helper to sign the employee session token
import { createInternalSessionToken } from '../backend/dist/utils/internal-session-token.js';
import { createApp } from '../backend/dist/app.js';

async function run() {
  let client;
  const match = dbUrl.match(/^postgres(?:ql)?:\/\/([^:]+):(.*)@([^:/]+)(?::(\d+))?\/([^?]+)(?:\?(.*))?$/);
  if (match) {
    const [, user, password, host, port, database] = match;
    client = new pg.Client({
      user,
      password: decodeURIComponent(password),
      host,
      port: port ? parseInt(port, 10) : 5432,
      database,
      ssl: host.includes("localhost") || host.includes("127.0.0.1") ? false : { rejectUnauthorized: false }
    });
  } else {
    client = new pg.Client({
      connectionString: dbUrl,
      ssl: dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1") ? false : { rejectUnauthorized: false }
    });
  }

  await client.connect();

  try {
    console.log('--- 1. Database Setup ---');
    // Read workspace
    const { rows: workspaces } = await client.query('SELECT id, name FROM workspaces WHERE deleted_at IS NULL LIMIT 1');
    const workspace = workspaces[0];
    console.log('Active Workspace:', workspace);

    // Read employee
    const { rows: employees } = await client.query('SELECT id, user_id, full_name FROM employees WHERE workspace_id = $1 LIMIT 1', [workspace.id]);
    const employee = employees[0];
    console.log('Active Employee:', employee);

    // Read customer
    const { rows: customers } = await client.query('SELECT id, display_name FROM customers WHERE workspace_id = $1 AND deleted_at IS NULL LIMIT 1', [workspace.id]);
    const customer = customers[0];
    console.log('Active Customer:', customer);

    // Insert a site visit if none exists
    let visitId;
    const { rows: existingVisits } = await client.query(
      'SELECT id FROM customer_site_visits WHERE workspace_id = $1 AND customer_id = $2 LIMIT 1',
      [workspace.id, customer.id]
    );

    if (existingVisits.length > 0) {
      visitId = existingVisits[0].id;
      console.log('Using existing site visit:', visitId);
    } else {
      const { rows: insertedVisits } = await client.query(
        `INSERT INTO customer_site_visits (workspace_id, customer_id, employee_id, property_project_name, visit_time, verification_status)
         VALUES ($1, $2, $3, $4, NOW(), $5) RETURNING id`,
        [workspace.id, customer.id, employee.id, 'Nova Edens Test', 'pending']
      );
      visitId = insertedVisits[0].id;
      console.log('Inserted new site visit:', visitId);
    }

    console.log('--- 2. Generate Auth Token ---');
    const payload = {
      userId: employee.user_id,
      employeeId: employee.id,
      workspaceId: workspace.id,
      name: employee.full_name,
      position: 'Sales Manager',
      role: 'employee',
      permissions: ['customers:read', 'customers:write'],
      issuedAt: new Date().toISOString()
    };
    const token = createInternalSessionToken(payload);
    console.log('Generated Internal Session Token:', token);

    console.log('--- 3. Starting App Server & Supertest ---');
    const app = createApp();

    console.log('--- 4. POST /api/v1/customer-pulse/session (Generate QR Session) ---');
    const resSession = await request(app)
      .post('/api/v1/customer-pulse/session')
      .set('Authorization', `Bearer ${token}`)
      .set('x-workspace-id', workspace.id)
      .send({
        customerId: customer.id,
        siteVisitId: visitId
      });

    console.log('Session response status:', resSession.status);
    console.log('Session response body:', resSession.body);

    if (resSession.status !== 201) {
      throw new Error(`Failed to create Customer Pulse session: ${JSON.stringify(resSession.body)}`);
    }

    const { token: secureToken, qrUrl } = resSession.body.data;
    console.log('Secure Token:', secureToken);
    console.log('QR Url:', qrUrl);

    console.log('--- 5. GET /api/v1/customer-pulse/:token (Fetch Public Form) ---');
    const resGetForm = await request(app)
      .get(`/api/v1/customer-pulse/${secureToken}`);

    console.log('Get form status:', resGetForm.status);
    console.log('Get form body workspaceName:', resGetForm.body.data?.workspaceName);
    console.log('Get form body customerName:', resGetForm.body.data?.customerName);
    console.log('Get form questions count:', resGetForm.body.data?.questions?.length);

    if (resGetForm.status !== 200) {
      throw new Error(`Failed to fetch public form: ${JSON.stringify(resGetForm.body)}`);
    }

    console.log('--- 6. POST /api/v1/customer-pulse/:token/submit (Submit Feedback) ---');
    const answersPayload = {
      answers: [
        { questionKey: 'visit_experience_rating', questionType: 'rating', answer: 5 },
        { questionKey: 'project_clarity_rating', questionType: 'rating', answer: 4 },
        { questionKey: 'project_interest', questionType: 'single_choice', answer: 'Very Interested' },
        { questionKey: 'purchase_timeline', questionType: 'single_choice', answer: 'Immediately' },
        { questionKey: 'budget_range', questionType: 'text', answer: '₹75L - ₹1Cr' },
        { questionKey: 'biggest_concern', questionType: 'multi_choice', answer: ['Price', 'Location'] },
        { questionKey: 'contact_again', questionType: 'boolean', answer: true },
        { questionKey: 'additional_comments', questionType: 'text', answer: 'Amazing visit, Shree!' }
      ]
    };

    const resSubmit = await request(app)
      .post(`/api/v1/customer-pulse/${secureToken}/submit`)
      .send(answersPayload);

    console.log('Submit response status:', resSubmit.status);
    console.log('Submit response body:', resSubmit.body);

    if (resSubmit.status !== 201) {
      throw new Error(`Failed to submit feedback: ${JSON.stringify(resSubmit.body)}`);
    }

    console.log('--- 7. Verify Duplicate Submission Block ---');
    const resSubmitDuplicate = await request(app)
      .post(`/api/v1/customer-pulse/${secureToken}/submit`)
      .send(answersPayload);

    console.log('Duplicate submit response status (Expected 409):', resSubmitDuplicate.status);
    console.log('Duplicate submit response body:', resSubmitDuplicate.body);

    if (resSubmitDuplicate.status !== 409) {
      throw new Error(`Duplicate submission was not blocked! Status: ${resSubmitDuplicate.status}`);
    }

    console.log('--- 8. DB verification ---');
    const { rows: savedAnswers } = await client.query(
      `SELECT a.question_key, a.answer
       FROM customer_pulse_answers a
       JOIN customer_pulse_sessions s ON a.session_id = s.id
       WHERE s.secure_token = $1`,
      [secureToken]
    );

    console.log('Saved Answers in Database:', savedAnswers);
    if (savedAnswers.length !== 8) {
      throw new Error(`Expected 8 answers in DB, found: ${savedAnswers.length}`);
    }

    const { rows: savedSummaries } = await client.query(
      `SELECT sum.summary_data
       FROM customer_pulse_summary sum
       JOIN customer_pulse_sessions s ON sum.session_id = s.id
       WHERE s.secure_token = $1`,
      [secureToken]
    );

    console.log('Saved Customer Intelligence Summary in Database:', JSON.stringify(savedSummaries[0]?.summary_data, null, 2));
    if (savedSummaries.length !== 1) {
      throw new Error(`Expected 1 intelligence summary in DB, found: ${savedSummaries.length}`);
    }

    console.log('🎉 Integration Flow Success! All steps passed successfully! 🎉');

  } catch (err) {
    console.error('❌ Flow verification failed:', err);
  } finally {
    await client.end();
  }
}

run();
