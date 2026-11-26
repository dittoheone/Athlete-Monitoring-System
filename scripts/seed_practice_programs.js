const { pool } = require("../backend/src/database/init");
const queries = require("../backend/src/database/queries");

async function seedPracticePrograms() {
  console.log("Starting fast practice program seeding...");
  try {
    await pool.query("DELETE FROM training_programs");
    console.log("Cleared old training programs.");

    const athletesRes = await pool.query("SELECT id, name, position, status, team_id FROM athletes WHERE deleted_at IS NULL");
    const athletes = athletesRes.rows;
    console.log(`Found ${athletes.length} active athletes.`);

    const exercisesRes = await pool.query("SELECT id, name, type, focus_area FROM exercise_library WHERE deleted_at IS NULL");
    const allExercises = exercisesRes.rows;

    let totalInserted = 0;

    // Process in batches of 5 to avoid pool connection congestion
    for (let b = 0; b < athletes.length; b += 5) {
      const batch = athletes.slice(b, b + 5);
      await Promise.all(batch.map(async (athlete) => {
        try {
          const rec = await queries.generateTrainingRecommendations(athlete.id, athlete.team_id);
          let exercisesToAssign = rec.exercises || [];
          if (exercisesToAssign.length < 2) {
            exercisesToAssign = allExercises.slice(0, 3);
          }
          const assigned = exercisesToAssign.slice(0, 3);

          for (let i = 0; i < assigned.length; i++) {
            const ex = assigned[i];
            const exerciseId = ex.exercise_id || ex.id;
            const frequency = i === 0 ? "3x Seminggu (Fokus Kelemahan)" : "2x Seminggu";
            const intensity = athlete.status === 'Rehabilitasi' || athlete.status === 'Cedera' ? "Rendah" : (i === 0 ? "Tinggi" : "Sedang");
            const time = "45 Menit";
            const typeFitt = ex.type || "Fisik";
            const volume = "3 Sets";
            const progression = "Bertahap +5% per minggu";
            const sets = 3;
            const reps = athlete.status === 'Rehabilitasi' ? 8 : 12;

            await pool.query(
              `INSERT INTO training_programs (athlete_id, exercise_id, frequency, intensity, time, type_fitt, volume, progression, sets, reps)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
              [athlete.id, exerciseId, frequency, intensity, time, typeFitt, volume, progression, sets, reps]
            );
            totalInserted++;
          }
        } catch (err) {
          console.error(`Error for athlete ${athlete.id}:`, err.message);
        }
      }));
      console.log(`Processed ${Math.min(b + 5, athletes.length)}/${athletes.length} athletes...`);
    }

    console.log(`Successfully seeded ${totalInserted} practice programs across ${athletes.length} athletes!`);
    process.exit(0);
  } catch (error) {
    console.error("Error seeding practice programs:", error);
    process.exit(1);
  }
}

seedPracticePrograms();
