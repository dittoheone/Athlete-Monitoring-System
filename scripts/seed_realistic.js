const { pool } = require('../backend/src/database/init');

// Utility to generate random numbers between min and max
const randomInRange = (min, max) => Math.random() * (max - min) + min;
const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

// Realistic metric bounds based on position (general approximation)
const metricBounds = {
  'Kecepatan (Sprint 30m) (Detik)': { min: 3.9, max: 4.8 }, // cost
  'Kekuatan (1RM Squat) (Kg)': { min: 90, max: 150 }, // benefit
  'Daya Tahan (VO₂ Max) (mL/kg/min)': { min: 45, max: 65 }, // benefit
  'Kelincahan (Illinois) (Detik)': { min: 14.5, max: 18.0 }, // cost
  'Keseimbangan (Y-Balance) (Cm)': { min: 80, max: 110 }, // benefit
  'InBody Score (0-100)': { min: 70, max: 95 }, // benefit
  'Body Fat % (Opsional)': { min: 6, max: 18 }, // cost
  'Durasi Tidur (Jam)': { min: 6, max: 9 }, // benefit
  'Kualitas Tidur (1-10)': { min: 6, max: 10 }, // benefit
  'Motivasi (1-10)': { min: 6, max: 10 }, // benefit
  'Fokus (1-10)': { min: 6, max: 10 }, // benefit
  'Kepercayaan Diri (1-10)': { min: 6, max: 10 }, // benefit
  'Tingkat Stres (1-10)': { min: 2, max: 8 }, // cost (lower is better, calculation uses 11 - x)
  'RPE (Intensitas Latihan) (1-10)': { min: 4, max: 8 }, // cost
  'Nyeri Otot (Soreness) (1-10)': { min: 2, max: 6 } // cost
};

const newAthletesTeam2 = [
  { name: 'Bayu Pradana', position: 'Midfielder' },
  { name: 'Rizky Pora', position: 'Midfielder' },
  { name: 'Hansamu Yama', position: 'Defender' },
  { name: 'Andritany Ardhiyasa', position: 'Goalkeeper' },
  { name: 'Fachrudin Aryanto', position: 'Defender' },
  { name: 'Evan Dimas', position: 'Midfielder' },
  { name: 'Irfan Bachdim', position: 'Midfielder' },
  { name: 'Stefano Lilipaly', position: 'Striker' },
  { name: 'Boaz Solossa', position: 'Striker' },
  { name: 'Kurnia Meiga', position: 'Goalkeeper' }
];

async function seedData() {
  const client = await pool.connect();
  try {
    console.log('Seeding process started...');

    // 1. Populate Team 2
    console.log('Populating Team 2 (Tim Elite Nusantara)...');
    const team2Id = 2;
    for (const ath of newAthletesTeam2) {
      // Check if exists
      const exists = await client.query('SELECT id FROM athletes WHERE name = $1 AND team_id = $2 AND deleted_at IS NULL', [ath.name, team2Id]);
      if (exists.rows.length === 0) {
        await client.query(
          'INSERT INTO athletes (team_id, name, position, status) VALUES ($1, $2, $3, $4)',
          [team2Id, ath.name, ath.position, 'Fit']
        );
      }
    }

    // 2. Clear old assessments and injuries for a fresh start
    console.log('Cleaning up old assessment data...');
    await client.query('DELETE FROM assessment_metrics');
    await client.query('DELETE FROM assessments');
    await client.query('DELETE FROM injury_records');

    // 3. Get all athletes
    const athletesRes = await client.query('SELECT id, name, position, team_id FROM athletes WHERE deleted_at IS NULL');
    const athletes = athletesRes.rows;

    console.log(`Generating assessments for ${athletes.length} athletes...`);

    const now = new Date();
    
    let athleteCount = 0;
    for (const athlete of athletes) {
      athleteCount++;
      if (athleteCount % 5 === 0) console.log(`Processed ${athleteCount}/${athletes.length} athletes...`);
      
      // Determine if this athlete should be Prima, Fit, or Underperform
      // We want: some prima (20%), most fit (70%), few underperform (10%)
      const rand = Math.random();
      let targetTier = 'Fit';
      if (rand > 0.8) targetTier = 'Prima';
      else if (rand < 0.1) targetTier = 'Underperform';

      // Ensure the "highest scorers" (the first athlete of each team) gets Prima metrics
      // We will make athlete index 0 of team 1 and team 2 our "star players" who get injured
      const isStarPlayer = (athlete.name === 'Andritany Ardhiyasa' || athlete.name === athletes.find(a => a.team_id === 1).name);
      if (isStarPlayer) targetTier = 'Prima';

      for (let i = 4; i >= 0; i--) {
        const assessmentDate = new Date(now.getTime() - (i * 10 * 24 * 60 * 60 * 1000));
        
        const assessRes = await client.query(
          'INSERT INTO assessments (athlete_id, date, user_id) VALUES ($1, $2, $3) RETURNING id',
          [athlete.id, assessmentDate, 1]
        );
        const assessmentId = assessRes.rows[0].id;

        const metricsToInsert = [];
        for (const [metricName, bounds] of Object.entries(metricBounds)) {
          let adjustedMin = bounds.min;
          let adjustedMax = bounds.max;
          
          if (targetTier === 'Prima') {
            // Push values towards the "better" end of the bounds
            if (metricName.includes('Sprint') || metricName.includes('Illinois') || metricName.includes('Fat') || metricName.includes('Stres')) {
              adjustedMax = bounds.min + (bounds.max - bounds.min) * 0.3; // Lower is better
            } else {
              adjustedMin = bounds.max - (bounds.max - bounds.min) * 0.3; // Higher is better
            }
          } else if (targetTier === 'Underperform') {
            // Push values towards the "worse" end of the bounds
            if (metricName.includes('Sprint') || metricName.includes('Illinois') || metricName.includes('Fat') || metricName.includes('Stres')) {
              adjustedMin = bounds.max - (bounds.max - bounds.min) * 0.3; 
            } else {
              adjustedMax = bounds.min + (bounds.max - bounds.min) * 0.3; 
            }
          } else {
            // Fit: mostly middle range
            const mid = (bounds.max + bounds.min) / 2;
            const spread = (bounds.max - bounds.min) * 0.3;
            adjustedMin = mid - spread;
            adjustedMax = mid + spread;
          }
          
          if (metricName.includes('Sprint')) {
            if (athlete.position === 'Striker' || athlete.position === 'Midfielder') { adjustedMin -= 0.2; adjustedMax -= 0.2; }
            if (athlete.position === 'Goalkeeper') { adjustedMin += 0.3; adjustedMax += 0.3; }
          }
          if (metricName.includes('Squat')) {
            if (athlete.position === 'Defender') { adjustedMin += 10; adjustedMax += 10; }
          }
          
          let val = randomInRange(adjustedMin, adjustedMax);
          if (metricName.includes('1-10')) val = Math.round(val);
          
          let category = 'Fisik & BIA';
          if (metricName.includes('Tidur') || metricName.includes('Motivasi') || metricName.includes('Fokus') || metricName.includes('Percaya') || metricName.includes('Stres')) {
            category = 'Mental & Tidur';
          } else if (metricName.includes('RPE') || metricName.includes('Nyeri Otot')) {
            category = 'ERP';
          }
          
          metricsToInsert.push(`(${assessmentId}, '${category}', '${metricName}', ${val.toFixed(2)})`);
        }

        if (metricsToInsert.length > 0) {
          const queryStr = `INSERT INTO assessment_metrics (assessment_id, metric_category, metric_name, value) VALUES ${metricsToInsert.join(', ')}`;
          await client.query(queryStr);
        }
      }
    }

    console.log('Adding specific injuries...');
    const team1Athletes = athletes.filter(a => a.team_id === 1);
    const team2Athletes = athletes.filter(a => a.team_id === 2);
    
    // Injure the "highest scorer" (star player) from Team 1
    if (team1Athletes.length > 0) {
      await client.query(
        'INSERT INTO injury_records (athlete_id, injury_type, severity_level, status, date) VALUES ($1, $2, $3, $4, $5)',
        [team1Athletes[0].id, 'Torn ACL (Star Player)', 'Berat', 'Aktif', new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000)]
      );
    }
    // Add a rehab player for Team 1
    if (team1Athletes.length > 1) {
      await client.query(
        'INSERT INTO injury_records (athlete_id, injury_type, severity_level, status, date) VALUES ($1, $2, $3, $4, $5)',
        [team1Athletes[team1Athletes.length - 1].id, 'Ankle Sprain', 'Ringan', 'Rehabilitasi', new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)]
      );
    }

    // Injure the "highest scorer" (star player) from Team 2
    if (team2Athletes.length > 0) {
      const starTeam2 = team2Athletes.find(a => a.name === 'Andritany Ardhiyasa') || team2Athletes[0];
      await client.query(
        'INSERT INTO injury_records (athlete_id, injury_type, severity_level, status, date) VALUES ($1, $2, $3, $4, $5)',
        [starTeam2.id, 'Hamstring Tear (Star Player)', 'Sedang', 'Aktif', new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000)]
      );
    }
    // Add a rehab player for Team 2
    if (team2Athletes.length > 1) {
      await client.query(
        'INSERT INTO injury_records (athlete_id, injury_type, severity_level, status, date) VALUES ($1, $2, $3, $4, $5)',
        [team2Athletes[team2Athletes.length - 1].id, 'Knee Strain', 'Ringan', 'Rehabilitasi', new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000)]
      );
    }

    await client.query('UPDATE athletes SET status = $1', ['Fit']);

    console.log('Successfully seeded realistic data!');
  } catch (e) {
    console.error('Failed to seed data:', e);
  } finally {
    client.release();
  }
}

seedData().then(() => process.exit(0));
