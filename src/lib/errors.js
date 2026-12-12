export const NETWORK_MESSAGE =
  'Could not reach the server. Check your connection and try again.';

export function isNetworkError(error) {
  return error?.name === 'AuthRetryableFetchError' || /fetch/i.test(error?.message ?? '');
}

export function loginErrorMessage(error) {
  if (isNetworkError(error)) return NETWORK_MESSAGE;
  if (error.code === 'invalid_credentials') return 'Invalid email or password.';
  return 'Could not log in. Please try again.';
}

export function signUpErrorMessage(error) {
  if (isNetworkError(error)) return NETWORK_MESSAGE;
  if (error.code === 'user_already_exists') {
    return 'An account with this email already exists. Try logging in.';
  }
  if (/database error/i.test(error.message)) {
    return 'Could not create your profile. Check your name and department, then try again.';
  }
  return error.message;
}

export function dataErrorMessage(error, fallback) {
  return isNetworkError(error) ? NETWORK_MESSAGE : fallback;
}
