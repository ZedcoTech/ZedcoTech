// بازدارنده دست‌کاری معمولی، نه امنیت واقعی: دستگاهِ تحت کنترل کاربر قابل اعتماد نیست.
import * as SecureStore from 'expo-secure-store';
const keyFor = (user) => `shahrzad.wallet.${Array.from(String(user?.username || 'guest').toLowerCase()).map(c => c.codePointAt(0).toString(16)).join('_')}`;
let lock = Promise.resolve();
function serial(fn) {
  const next = lock.then(fn, fn); lock = next.catch(() => {}); return next;
}
async function load(user) {
  const key = keyFor(user); const saved = await SecureStore.getItemAsync(key);
  if (saved) {
    const wallet = JSON.parse(saved);
    if (!Number.isSafeInteger(wallet.balance) || wallet.balance < 0 || !Array.isArray(wallet.unlocked)) throw new Error('اطلاعات کیف پول آسیب دیده است.');
    return { key, wallet };
  }
  const balance = Math.max(0, Math.floor(Number(user?.diamonds) || 0));
  const wallet = { balance, unlocked: [] }; await SecureStore.setItemAsync(key, JSON.stringify(wallet));
  return { key, wallet };
}
export const readWallet = (user) => serial(async () => (await load(user)).wallet);
export const spendDiamonds = (user, amount, entitlement) => serial(async () => {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('هزینه نامعتبر است.');
  const { key, wallet } = await load(user);
  if (entitlement && wallet.unlocked.includes(entitlement)) return wallet;
  if (wallet.balance < amount) throw new Error('الماس کافی ندارید.');
  wallet.balance -= amount; if (entitlement) wallet.unlocked.push(entitlement);
  await SecureStore.setItemAsync(key, JSON.stringify(wallet)); return wallet;
});

// Call this from the existing reward/store code instead of setUser({diamonds: ...}).
export const creditDiamonds = (user, amount) => serial(async () => {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('مقدار الماس نامعتبر است.');
  const { key, wallet } = await load(user);
  if (!Number.isSafeInteger(wallet.balance + amount)) throw new Error('موجودی نامعتبر است.');
  wallet.balance += amount;
  await SecureStore.setItemAsync(key, JSON.stringify(wallet));
  return wallet;
});