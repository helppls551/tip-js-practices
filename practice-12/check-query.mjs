import pg from 'pg';
process.loadEnvFile('.env');
const client = new pg.Client({
    connectionString: process.env.DATABASE_URL
});
await client.connect();
    const query = {
    text: `
        SELECT * FROM public.tasks
        WHERE completed = $1
        ORDER BY id
    `,
    values: [false]
    };
    const result = await client.query(query.text, query.values);
    console.table(result.rows);
await client.end()