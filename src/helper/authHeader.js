import { getAccessToken } from '../services/session';

export function authHeader() {
  const token = getAccessToken();

  if (token) {
    return {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + token
    };
  } else {
    return {
      'Content-Type': 'application/json'
    };
  }
}
