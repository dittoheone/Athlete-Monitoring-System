const { calculateAthleteStatus, evaluateRecommendations } = require('../../src/database/queries');

describe('SPK Algorithm: calculateAthleteStatus & evaluateRecommendations (White-Box)', () => {
  let mockClient;

  beforeEach(() => {
    mockClient = {
      query: jest.fn()
    };
  });

  test('SAW Calculation: Returns Prima for perfect metrics', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Striker' }] };
      if (queryStr.includes('team_settings')) return { rows: [{ threshold_prima: 85, threshold_underperform: 70, weight_fisik: 0.40, weight_bia: 0.25, weight_mental: 0.20, weight_tidur: 0.15 }]};
      if (queryStr.includes('team_standards')) return { rows: [{ metric_name: 'Kecepatan (Sprint 30m) (Detik)', standard_value: 4.2 }, { metric_name: 'Kekuatan (1RM Squat) (Kg)', standard_value: 120 }, { metric_name: 'InBody Score (0-100)', standard_value: 80 }]};
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 1 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
          { metric_category: 'Fisik & BIA', metric_name: 'Kecepatan (Sprint 30m) (Detik)', value: '4.0' },
          { metric_category: 'Fisik & BIA', metric_name: 'Kekuatan (1RM Squat) (Kg)', value: '130' },
          { metric_category: 'Fisik & BIA', metric_name: 'InBody Score (0-100)', value: '90' },
          { metric_category: 'Mental & Tidur', metric_name: 'Durasi Tidur (Jam)', value: '8' },
          { metric_category: 'Mental & Tidur', metric_name: 'Kualitas Tidur (1-10)', value: '10' },
          { metric_category: 'Mental & Tidur', metric_name: 'Motivasi (1-10)', value: '10' },
        ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(1, mockClient);
    expect(result.status).toBe('Prima');
    expect(result.spkScore).toBeCloseTo(97.5);
  });

  test('SAW Normalization Edge Cases: Superhuman physical scores cap at 100', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Striker' }] };
      if (queryStr.includes('team_settings')) return { rows: [{ threshold_prima: 85, threshold_underperform: 70, weight_fisik: 1, weight_bia: 0, weight_mental: 0, weight_tidur: 0 }]};
      if (queryStr.includes('team_standards')) return { rows: [{ metric_name: 'Kecepatan (Sprint 30m) (Detik)', standard_value: 4.2 }] };
      if (queryStr.includes('team_position_weights')) return { rows: [] };
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 1 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [{ metric_category: 'Fisik & BIA', metric_name: 'Kecepatan (Sprint 30m) (Detik)', value: '1.0' }] }; // Superhuman!
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(1, mockClient);
    
    // Physical score should NOT be 420 (4.2/1.0 * 100), it should be capped at 100!
    expect(result.spkScore).toBeCloseTo(100);
  });

  test('Missing Data Fallback: Handles complete lack of assessment data gracefully (Returns Fit 0)', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Striker' }] };
      if (queryStr.includes('team_settings')) return { rows: [{ threshold_prima: 85, threshold_underperform: 70, weight_fisik: 0.40, weight_bia: 0.25, weight_mental: 0.20, weight_tidur: 0.15 }]};
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [] }; // NO ASSESSMENTS!
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(1, mockClient);
    expect(result.spkScore).toBe(0);
    expect(result.status).toBe('Fit'); // Default fallback
  });

  test('Missing Metric Graceful Degradation: Handles missing BIA cleanly', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [] };
      if (queryStr.includes('SELECT team_id, position FROM athletes')) return { rows: [{ team_id: 1, position: 'Striker' }] };
      if (queryStr.includes('team_settings')) return { rows: [{ threshold_prima: 85, threshold_underperform: 70, weight_fisik: 0.75, weight_bia: 0.25, weight_mental: 0, weight_tidur: 0 }]};
      if (queryStr.includes('team_standards')) return { rows: [{ metric_name: 'Kekuatan (1RM Squat) (Kg)', standard_value: 120 }]};
      if (queryStr.includes('SELECT id FROM assessments')) return { rows: [{ id: 1 }] };
      if (queryStr.includes('assessment_metrics')) return { rows: [
          { metric_category: 'Fisik & BIA', metric_name: 'Kekuatan (1RM Squat) (Kg)', value: '120' }
          // NO BIA SCORE PROVIDED
        ]};
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(1, mockClient);
    
    // Score = (100 * 0.75) / 0.75 = 100 because missing weights are dynamically redistributed!
    expect(result.spkScore).toBeCloseTo(100);
    expect(result.status).toBe('Prima');
  });

  test('Rule-Based Logic: Injury Override instantly returns Cedera', async () => {
    mockClient.query.mockImplementation((queryStr, values) => {
      if (queryStr.includes('injury_records')) return { rows: [{ id: 99, status: 'Aktif' }] };
      return { rows: [] };
    });

    const result = await calculateAthleteStatus(2, mockClient);
    expect(result.status).toBe('Cedera');
    expect(result.spkScore).toBe(0);
    expect(mockClient.query).toHaveBeenCalledTimes(1);
  });
});
