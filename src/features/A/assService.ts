import type { Assessment } from './types';
import { isAssessment } from './validation';

export async function fetchAssessment(url: string): Promise<Assessment> {
  let response: Response;

  try {
    response = await fetch(url);
  } catch (error) {
    throw new Error('Unable to fetch assessment data.', { cause: error });
  }

  if (!response.ok) {
    throw new Error(`Assessment request failed with HTTP ${response.status}.`);
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('Assessment response contains malformed JSON.', {
        cause: error,
      });
    }

    throw error;
  }

  if (!isAssessment(data)) {
    throw new Error('Assessment data is missing required fields or has invalid field types.');
  }

  return data;
}