// Create a local .env with EXPO_PUBLIC_API_URL=https://YOUR_SERVER (no trailing slash).
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');
export function resolveUrl(url) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  if (!API_BASE_URL) throw new Error('آدرس سرور را در EXPO_PUBLIC_API_URL تنظیم کنید.');
  return `${API_BASE_URL}/${String(url).replace(/^\/+/, '')}`;
}
export async function api(path, options = {}) {
  let response;
  try { response = await fetch(resolveUrl(path), options); }
  catch (_) { throw new Error('ارتباط با سرور برقرار نشد. اتصال اینترنت و آدرس سرور را بررسی کنید.'); }
  let result;
  try { result = await response.json(); } catch { throw new Error(`پاسخ سرور معتبر نیست (${response.status}).`); }
  if (!response.ok) throw new Error(result?.error || `خطای سرور (${response.status})`);
  return result;
}
export const storyPath = (id) => `/api/public/stories/${encodeURIComponent(String(id))}`;
export const postJson = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
