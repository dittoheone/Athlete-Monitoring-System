const path = require('path');
require('../backend/node_modules/dotenv').config({ path: path.resolve('./backend/.env') });
require('../backend/src/utils/config');
const { pool } = require('../backend/src/database/init');

const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

async function seedERP() {
  try {
    console.log('Seeding ERP dummy data for all assessments...');
    const assessmentsRes = await pool.query('SELECT id FROM assessments');
    const assessments = assessmentsRes.rows;

    console.log(`Found ${assessments.length} assessments.`);
    let insertedCount = 0;

    for (const assess of assessments) {
      const existsRes = await pool.query(
        "SELECT id FROM assessment_metrics WHERE assessment_id = $1 AND metric_category = 'ERP'",
        [assess.id]
      );

      if (existsRes.rows.length === 0) {
        const rpe = randomInt(4, 8);
        const soreness = randomInt(2, 6);

        await pool.query(
          "INSERT INTO assessment_metrics (assessment_id, metric_category, metric_name, value) VALUES ($1, 'ERP', 'RPE (Intensitas Latihan) (1-10)', $2), ($1, 'ERP', 'Nyeri Otot (Soreness) (1-10)', $3)",
          [assess.id, rpe, soreness]
        );
        insertedCount += 2;
      }
    }

    console.log(`Successfully seeded ${insertedCount} ERP metric records!`);
    process.exit(0);
  } catch (error) {
    console.error('Error seeding ERP data:', error);
    process.exit(1);
  }
}

seedERP();
