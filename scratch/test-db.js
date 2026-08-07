import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: './backend/.env' });

const dbUrl = process.env.DATABASE_URL;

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
    const { rows: workspaces } = await client.query('SELECT id, name FROM workspaces WHERE deleted_at IS NULL');
    console.log('Active Workspaces:', workspaces);

    const { rows: activeCustomers } = await client.query('SELECT id, display_name FROM customers WHERE deleted_at IS NULL');
    console.log('Active Customers:', activeCustomers);

    if (activeCustomers.length > 0) {
      const customerIds = activeCustomers.map(c => c.id);
      const { rows: siteVisits } = await client.query(
        'SELECT id, customer_id, property_project_name, visit_time, verification_status FROM customer_site_visits WHERE customer_id = ANY($1)',
        [customerIds]
      );
      console.log('Site Visits for Active Customers:', siteVisits);
    }
  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

run();
