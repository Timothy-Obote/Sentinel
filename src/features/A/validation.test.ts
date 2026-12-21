import { describe, expect, it } from 'vitest';
import { isAssessment } from './validation';

const validAssessment = {
  id: 'assessment-001',
  title: 'Sentinel sample assessment',
};

describe('isAssessment', () => {
  it('accepts an assessment with string id and title', () => {
    expect(isAssessment(validAssessment)).toBe(true);
  });

  it('rejects null', () => {
    expect(isAssessment(null)).toBe(false);
  });

  it('rejects an array', () => {
    expect(isAssessment([])).toBe(false);
  });

  it('rejects a missing title', () => {
    expect(isAssessment({ id: 'assessment-001' })).toBe(false);
  });

  it ('rejects a missing id', () => {
    expect(isAssessment({ title: 'Sentinel sample assessment' })).toBe(false);
  });
  

  it('rejects non-string fields', () => {
    expect(isAssessment({ id: 123, title: 'Sample' })).toBe(false);
  });
});