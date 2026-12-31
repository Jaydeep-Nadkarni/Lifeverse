import { API_BASE_URL } from './api.js';

// Returns 'ready', 'not_ready' or 'unreachable'. An aborted request still rejects.
export async function fetchServiceStatus(signal) {
  try {
    const response = await fetch(`${API_BASE_URL}/ready`, { signal });
    const body = await response.json();
    return ['ready', 'not_ready'].includes(body?.data?.status) ? body.data.status : 'unreachable';
  } catch (error) {
    if (signal?.aborted) throw error;
    return 'unreachable';
  }
}
