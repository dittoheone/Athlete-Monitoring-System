const { calculateAthleteStatus } = require('../../src/database/queries');

describe('White-Box 2.4.1 A.c: Path Testing Logika Status Kesiapan', () => {
  let mockClient;

  beforeEach(() => {
    mockClient = {
      query: jest.fn()
    };
  });

  // Path 1: Logika Override Cedera Aktif
  test('Path 1 (Override Cedera): rehab_status = "Aktif" immediately forces status "Cedera" and spkScore 0', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      // Return active injury
      if (queryStr.includes('injury_records')) {
        return { rows: [{ id: 999, status: 'Aktif' }] };
      }
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(10, mockClient);
    expect(result.status).toBe('Cedera');
    expect(result.spkScore).toBe(0);
    // Short-circuits: DB should NOT fetch assessments or settings!
    expect(mockClient.query).toHaveBeenCalledTimes(1);
  });

  // Path 2: Logika Status Rehabilitasi
  test('Path 2 (Status Rehabilitasi): injury status = "Rehabilitasi" yields status "Rehabilitasi"', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) {
        return { rows: [{ id: 888, status: 'Rehabilitasi' }] };
      }
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(11, mockClient);
    expect(result.status).toBe('Rehabilitasi');
    expect(result.spkScore).toBe(0);
  });

  // Path 3a: Status Prima Success Path
  test('Path 3a (Status Prima): Holistic Score >= threshold_prima AND Mental/Sleep meet criteria yields "Prima"', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Striker' }] };
      if (queryStr.includes('team_settings')) return { rows: [{
        threshold_prima: 85,
        threshold_underperform: 70,
        weight_fisik: 0.40,
        weight_bia: 0.25,
        weight_mental: 0.20,
        weight_tidur: 0.15
      }]};
      if (queryStr.includes('team_standards')) return { rows: [{ metric_name: 'Kekuatan (1RM Squat) (Kg)', standard_value: 100 }]};
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 301 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
        { metric_category: 'Fisik & BIA', metric_name: 'Kekuatan (1RM Squat) (Kg)', value: '95' }, // 95%
        { metric_category: 'Fisik & BIA', metric_name: 'InBody Score (0-100)', value: '90' },      // 90%
        { metric_category: 'Mental & Tidur', metric_name: 'Motivasi (1-10)', value: '9' },         // 90%
        { metric_category: 'Mental & Tidur', metric_name: 'Durasi Tidur (Jam)', value: '8' },      // 100%
        { metric_category: 'Mental & Tidur', metric_name: 'Kualitas Tidur (1-10)', value: '9' }    // 90%
      ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(12, mockClient);
    expect(result.spkScore).toBeGreaterThanOrEqual(85);
    expect(result.mentalScore).toBeGreaterThanOrEqual(70);
    expect(result.status).toBe('Prima');
  });

  // Path 3b: Status Prima Override to Fit when Mental/Tidur is severely compromised
  test('Path 3b (Prima Downgrade): Holistic Score >= 85 but Mental/Sleep < threshold downgrades to "Fit"', async () => {
    // Athlete has 100% Physical and 100% BIA, but very low mental (stress = 10, motivasi = 2 -> mental = 25)
    // Even if Holistic Score is > 85, proposal requires Mental/Tidur to satisfy readiness before granting Prima
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Striker' }] };
      if (queryStr.includes('team_settings')) return { rows: [{
        threshold_prima: 80, // Lowered threshold
        threshold_underperform: 70,
        weight_fisik: 0.70,
        weight_bia: 0.15,
        weight_mental: 0.15,
        weight_tidur: 0.0
      }]};
      if (queryStr.includes('team_standards')) return { rows: [{ metric_name: 'Kekuatan (1RM Squat) (Kg)', standard_value: 100 }]};
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 302 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
        { metric_category: 'Fisik & BIA', metric_name: 'Kekuatan (1RM Squat) (Kg)', value: '100' }, // 100
        { metric_category: 'Fisik & BIA', metric_name: 'InBody Score (0-100)', value: '100' },       // 100
        { metric_category: 'Mental & Tidur', metric_name: 'Motivasi (1-10)', value: '3' }           // 30 (severely low!)
      ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(13, mockClient);
    // Holistic = (0.70*100 + 0.15*100 + 0.15*30) = 70 + 15 + 4.5 = 89.5 (which is >= 80)
    expect(result.spkScore).toBeGreaterThanOrEqual(80);
    // But because mentalScore = 30 < 70, status is downgraded to Fit per proposal requirement 2.4.1 A.c.2
    expect(result.mentalScore).toBeLessThan(70);
    expect(result.status).toBe('Fit');
  });

  // Path 4: Status Fit
  test('Path 4 (Status Fit): Holistic score between threshold_underperform (70) and threshold_prima (85)', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Striker' }] };
      if (queryStr.includes('team_settings')) return { rows: [{
        threshold_prima: 85,
        threshold_underperform: 70,
        weight_fisik: 1,
        weight_bia: 0,
        weight_mental: 0,
        weight_tidur: 0
      }]};
      if (queryStr.includes('team_standards')) return { rows: [{ metric_name: 'Kekuatan (1RM Squat) (Kg)', standard_value: 100 }]};
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 303 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
        { metric_category: 'Fisik & BIA', metric_name: 'Kekuatan (1RM Squat) (Kg)', value: '75' } // 75%
      ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(14, mockClient);
    expect(result.spkScore).toBe(75);
    expect(result.status).toBe('Fit');
  });

  // Path 5: Status Underperform
  test('Path 5 (Status Underperform): Holistic score below threshold_underperform (70) yields "Underperform"', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Striker' }] };
      if (queryStr.includes('team_settings')) return { rows: [{
        threshold_prima: 85,
        threshold_underperform: 70,
        weight_fisik: 1,
        weight_bia: 0,
        weight_mental: 0,
        weight_tidur: 0
      }]};
      if (queryStr.includes('team_standards')) return { rows: [{ metric_name: 'Kekuatan (1RM Squat) (Kg)', standard_value: 100 }]};
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 304 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
        { metric_category: 'Fisik & BIA', metric_name: 'Kekuatan (1RM Squat) (Kg)', value: '55' } // 55%
      ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(15, mockClient);
    expect(result.spkScore).toBe(55);
    expect(result.status).toBe('Underperform');
  });
});
