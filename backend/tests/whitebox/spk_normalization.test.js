const { calculateAthleteStatus } = require('../../src/database/queries');

describe('White-Box 2.4.1 A.a: Unit Testing Fungsi Normalisasi', () => {
  let mockClient;

  beforeEach(() => {
    mockClient = {
      query: jest.fn()
    };
  });

  // Benefit Metrics: Higher raw value = higher normalized score
  test('Benefit Metric Normalization: VO2 Max and 1RM Squat calculate proportional score', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Striker' }] };
      if (queryStr.includes('team_settings')) return { rows: [{ threshold_prima: 85, threshold_underperform: 70, weight_fisik: 1, weight_bia: 0, weight_mental: 0, weight_tidur: 0 }]};
      if (queryStr.includes('team_standards')) return { rows: [
        { metric_name: 'Kekuatan (1RM Squat) (Kg)', standard_value: 100 },
        { metric_name: 'Daya Tahan (VO2 Max) (mL/kg/min)', standard_value: 50 }
      ]};
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 101 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
        { metric_category: 'Fisik & BIA', metric_name: 'Kekuatan (1RM Squat) (Kg)', value: '80' },     // 80/100 -> 80%
        { metric_category: 'Fisik & BIA', metric_name: 'Daya Tahan (VO2 Max) (mL/kg/min)', value: '45' } // 45/50 -> 90%
      ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(1, mockClient);
    // Average physical score = (80 + 90) / 2 = 85
    expect(result.fisikScore).toBeCloseTo(85);
    expect(result.spkScore).toBeCloseTo(85);
    expect(result.status).toBe('Prima');
  });

  // Cost Metrics: Lower raw time = higher performance score (Sprint & Illinois)
  test('Cost Metric Normalization: Sprint 30m and Illinois calculate inverse ratio', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Midfielder' }] };
      if (queryStr.includes('team_settings')) return { rows: [{ threshold_prima: 85, threshold_underperform: 70, weight_fisik: 1, weight_bia: 0, weight_mental: 0, weight_tidur: 0 }]};
      if (queryStr.includes('team_standards')) return { rows: [
        { metric_name: 'Kecepatan (Sprint 30m) (Detik)', standard_value: 4.0 },
        { metric_name: 'Kelincahan (Illinois) (Detik)', standard_value: 15.0 }
      ]};
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 102 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
        { metric_category: 'Fisik & BIA', metric_name: 'Kecepatan (Sprint 30m) (Detik)', value: '5.0' },  // (4.0 / 5.0) * 100 = 80%
        { metric_category: 'Fisik & BIA', metric_name: 'Kelincahan (Illinois) (Detik)', value: '20.0' } // (15.0 / 20.0) * 100 = 75%
      ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(2, mockClient);
    // Average physical score = (80 + 75) / 2 = 77.5
    expect(result.fisikScore).toBeCloseTo(77.5);
    expect(result.spkScore).toBeCloseTo(77.5);
    expect(result.status).toBe('Fit');
  });

  // Superhuman capping at 100
  test('Normalization Capping: Values exceeding team standards cap strictly at 100', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Striker' }] };
      if (queryStr.includes('team_settings')) return { rows: [{ threshold_prima: 85, threshold_underperform: 70, weight_fisik: 1, weight_bia: 0, weight_mental: 0, weight_tidur: 0 }]};
      if (queryStr.includes('team_standards')) return { rows: [
        { metric_name: 'Kecepatan (Sprint 30m) (Detik)', standard_value: 4.2 },
        { metric_name: 'Kekuatan (1RM Squat) (Kg)', standard_value: 100 }
      ]};
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 103 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
        { metric_category: 'Fisik & BIA', metric_name: 'Kecepatan (Sprint 30m) (Detik)', value: '3.5' }, // 4.2 / 3.5 * 100 = 120 -> capped to 100
        { metric_category: 'Fisik & BIA', metric_name: 'Kekuatan (1RM Squat) (Kg)', value: '180' }       // 180 / 100 * 100 = 180 -> capped to 100
      ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(3, mockClient);
    expect(result.fisikScore).toBe(100);
    expect(result.spkScore).toBe(100);
  });

  // Likert Mental and Sleep Scales Normalization (including Inverted Stress Scale)
  test('Mental & Sleep Scales: Inverts stress score and normalizes sleep against 8 hours benchmark', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Defender' }] };
      if (queryStr.includes('team_settings')) return { rows: [{ threshold_prima: 85, threshold_underperform: 70, weight_fisik: 0, weight_bia: 0, weight_mental: 0.5, weight_tidur: 0.5 }]};
      if (queryStr.includes('team_standards')) return { rows: [] };
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 104 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
        { metric_category: 'Mental & Tidur', metric_name: 'Durasi Tidur (Jam)', value: '6' },       // (6 / 8) * 100 = 75
        { metric_category: 'Mental & Tidur', metric_name: 'Kualitas Tidur (1-10)', value: '8' },    // 8 * 10 = 80 -> sleep avg = (75 + 80) / 2 = 77.5
        { metric_category: 'Mental & Tidur', metric_name: 'Motivasi (1-10)', value: '9' },          // 90
        { metric_category: 'Mental & Tidur', metric_name: 'Tingkat Stres (1-10)', value: '3' }      // Inverted: (11 - 3) * 10 = 80 -> mental avg = (90 + 80) / 2 = 85
      ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(4, mockClient);
    expect(result.tidurDurasi).toBe(6);
    expect(result.mentalScore).toBeCloseTo(85);
    // Holistic score: (0.5 * 85 + 0.5 * 77.5) / 1.0 = 81.25 -> rounded to 81.3
    expect(result.spkScore).toBeCloseTo(81.3, 1);
    expect(result.status).toBe('Fit');
  });

  // Division by zero resilience
  test('Resilience: Handles division-by-zero or zero values gracefully without crashing', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Goalkeeper' }] };
      if (queryStr.includes('team_settings')) return { rows: [{ threshold_prima: 85, threshold_underperform: 70, weight_fisik: 1, weight_bia: 0, weight_mental: 0, weight_tidur: 0 }]};
      if (queryStr.includes('team_standards')) return { rows: [{ metric_name: 'Kecepatan (Sprint 30m) (Detik)', standard_value: 0 }] }; // Zero standard!
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 105 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [{ metric_category: 'Fisik & BIA', metric_name: 'Kecepatan (Sprint 30m) (Detik)', value: '0' }] }; // Zero value!
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(5, mockClient);
    expect(result).toBeDefined();
    expect(typeof result.spkScore).toBe('number');
    expect(isNaN(result.spkScore)).toBe(false);
  });
});
