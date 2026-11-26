const { pool } = require('./src/database/init');

async function seedRtpForInjuries() {
  try {
    const injRes = await pool.query('SELECT id, injury_type, athlete_id FROM injury_records');
    console.log(`Found ${injRes.rows.length} injury records.`);

    for (const inj of injRes.rows) {
      const rtpCheck = await pool.query('SELECT id FROM rtp_protocols WHERE injury_id = $1', [inj.id]);
      if (rtpCheck.rows.length === 0) {
        const newP = await pool.query(
          'INSERT INTO rtp_protocols (injury_id, athlete_id, current_stage, status, notes) VALUES ($1, $2, 1, $3, $4) RETURNING id',
          [inj.id, inj.athlete_id, 'In Progress', `Protokol RTP otomatis untuk: ${inj.injury_type}`]
        );
        const protocolId = newP.rows[0].id;

        const stages = [
          [1, 'Istirahat Medis & Fisioterapi Awal', 'Pengurangan nyeri, kontrol inflamasi, dan perawatan klinis pasca-cedera.'],
          [2, 'Mobilisasi & Latihan Kardio Ringan', 'Peregangan sendi, sepeda statis, atau latihan akuatik tanpa benturan fisik.'],
          [3, 'Latihan Fisik Non-Kontak & Agility', 'Lari di lapangan, perubahan arah (cutting), dan drill teknik individual.'],
          [4, 'Latihan Tim Penuh (Full Training)', 'Bergabung dalam sesi latihan taktis dan fisik bersama tim dengan pantauan intensif.'],
          [5, 'Siap Bertanding (Full Return to Play)', 'Kondisi fisik prima 100% dan siap diturunkan dalam pertandingan resmi.']
        ];

        for (const st of stages) {
          await pool.query(
            'INSERT INTO rtp_milestones (rtp_protocol_id, stage_number, stage_name, criteria_description) VALUES ($1, $2, $3, $4)',
            [protocolId, st[0], st[1], st[2]]
          );
        }
        console.log(`✓ RTP Protocol initialized for Injury #${inj.id} (${inj.injury_type})`);
      }
    }

    const totalRTP = await pool.query('SELECT count(*) FROM rtp_protocols');
    const totalMS = await pool.query('SELECT count(*) FROM rtp_milestones');
    console.log(`✓ All injuries now have RTP protocols. Total protocols: ${totalRTP.rows[0].count}, Milestones: ${totalMS.rows[0].count}`);
    process.exit(0);
  } catch (error) {
    console.error('Error seeding RTP:', error);
    process.exit(1);
  }
}

seedRtpForInjuries();
