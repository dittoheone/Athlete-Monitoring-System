const { calculateAthleteStatus } = require('../../src/database/queries');

describe('White-Box 2.4.1 A.b: Unit Testing Fungsi Kalkulasi SAW', () => {
  let mockClient;

  beforeEach(() => {
    mockClient = {
      query: jest.fn()
    };
  });

  test('SAW Calculation: Applies team settings weights accurately across all 4 criteria', async () => {
    // Weights: Fisik 0.40, BIA 0.25, Mental 0.20, Tidur 0.15 = Total 1.0
    // Scores: Fisik = 80, BIA = 90, Mental = 70, Tidur = 100
    // Expected Holistic: (0.40*80) + (0.25*90) + (0.20*70) + (0.15*100) = 32 + 22.5 + 14 + 15 = 83.5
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
      if (queryStr.includes('team_standards')) return { rows: [
        { metric_name: 'Kekuatan (1RM Squat) (Kg)', standard_value: 100 }
      ]};
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 201 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
        { metric_category: 'Fisik & BIA', metric_name: 'Kekuatan (1RM Squat) (Kg)', value: '80' }, // s_fisik = 80
        { metric_category: 'Fisik & BIA', metric_name: 'InBody Score (0-100)', value: '90' },        // s_bia = 90
        { metric_category: 'Mental & Tidur', metric_name: 'Motivasi (1-10)', value: '7' },           // s_mental = 70
        { metric_category: 'Mental & Tidur', metric_name: 'Durasi Tidur (Jam)', value: '8' },        // s_durasi = 100
        { metric_category: 'Mental & Tidur', metric_name: 'Kualitas Tidur (1-10)', value: '10' }     // s_kualitas = 100 -> s_tidur = 100
      ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(1, mockClient);
    expect(result.fisikScore).toBeCloseTo(80);
    expect(result.mentalScore).toBeCloseTo(70);
    expect(result.spkScore).toBeCloseTo(83.5);
    expect(result.status).toBe('Fit');
  });

  test('SAW Position-Specific Weights: Reads custom weights based on athlete position', async () => {
    // Striker customized weights: Fisik 0.50, BIA 0.30, Mental 0.10, Tidur 0.10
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
      if (queryStr.includes('team_position_weights')) return { rows: [{
        position: 'Striker',
        weight_fisik: 0.50,
        weight_bia: 0.30,
        weight_mental: 0.10,
        weight_tidur: 0.10
      }]};
      if (queryStr.includes('team_standards')) return { rows: [
        { metric_name: 'Kekuatan (1RM Squat) (Kg)', standard_value: 100 }
      ]};
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 202 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
        { metric_category: 'Fisik & BIA', metric_name: 'Kekuatan (1RM Squat) (Kg)', value: '90' }, // s_fisik = 90
        { metric_category: 'Fisik & BIA', metric_name: 'InBody Score (0-100)', value: '85' },        // s_bia = 85
        { metric_category: 'Mental & Tidur', metric_name: 'Motivasi (1-10)', value: '8' },           // s_mental = 80
        { metric_category: 'Mental & Tidur', metric_name: 'Durasi Tidur (Jam)', value: '8' },
        { metric_category: 'Mental & Tidur', metric_name: 'Kualitas Tidur (1-10)', value: '8' }      // s_tidur = 90
      ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(2, mockClient);
    // Holistic: (0.50*90) + (0.30*85) + (0.10*80) + (0.10*90) = 45 + 25.5 + 8 + 9 = 87.5
    expect(result.spkScore).toBeCloseTo(87.5);
    expect(result.status).toBe('Prima');
  });

  test('Dynamic Weight Redistribution: Renormalizes weights when BIA and Tidur metrics are omitted', async () => {
    // Only Fisik (0.40) and Mental (0.20) are present.
    // Total active weight = 0.60
    // s_fisik = 100, s_mental = 70
    // Holistic = (0.40*100 + 0.20*70) / 0.60 = (40 + 14) / 0.60 = 54 / 0.60 = 90.0
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Defender' }] };
      if (queryStr.includes('team_settings')) return { rows: [{
        threshold_prima: 85,
        threshold_underperform: 70,
        weight_fisik: 0.40,
        weight_bia: 0.25,
        weight_mental: 0.20,
        weight_tidur: 0.15
      }]};
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('team_standards')) return { rows: [
        { metric_name: 'Kekuatan (1RM Squat) (Kg)', standard_value: 100 }
      ]};
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 203 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
        { metric_category: 'Fisik & BIA', metric_name: 'Kekuatan (1RM Squat) (Kg)', value: '100' },
        { metric_category: 'Mental & Tidur', metric_name: 'Motivasi (1-10)', value: '7' }
      ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(3, mockClient);
    expect(result.spkScore).toBeCloseTo(90.0);
    expect(result.status).toBe('Prima');
  });

  test('Missing Assessment Graceful Default: Returns spkScore 0 and Fit status when no assessments exist', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Goalkeeper' }] };
      if (queryStr.includes('team_settings')) return { rows: [{ threshold_prima: 85, threshold_underperform: 70 }]};
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [] }; // No assessments!
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(4, mockClient);
    expect(result.spkScore).toBe(0);
    expect(result.status).toBe('Fit');
  });
});
