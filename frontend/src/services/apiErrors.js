export function getApiErrorMessage(error, fallback) {
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return 'The server took too long to respond. Please try again.';
  }
  if (error.code === 'ERR_NETWORK') {
    return 'Could not reach the server. Check your connection and try again.';
  }

  const data = error.response?.data;
  if (typeof data?.detail === 'string') return data.detail;
  if (data && typeof data === 'object') {
    const messages = Object.values(data).flat()
      .filter(message => typeof message === 'string' && message.trim());
    if (messages.length) return messages.join(' ');
  }
  return fallback;
}
