import * as FileSystem from 'expo-file-system/legacy';
import { Image } from 'react-native';
import { api, storyPath, resolveUrl } from './StoryApi';

function safeFileName(key) {
  return String(key).replace(/[^a-zA-Z0-9._-]/g, '_');
}

export async function downloadChapter(storyId, chapterId, version, onProgress = () => {}) {
  const path = `${storyPath(storyId)}/package?chapterId=${encodeURIComponent(chapterId)}`;
  const pkg = await api(path);
  if (!Array.isArray(pkg.nodes) || !pkg.nodes.length || !Array.isArray(pkg.assets)) {
    throw new Error('فصل یا فهرست فایل‌های آن معتبر نیست.');
  }

  const actualVersion = String(pkg.meta?.version ?? version ?? 1);

  const dir = `${FileSystem.documentDirectory}stories/_shared/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });

  const files = {};

  for (let i = 0; i < pkg.assets.length; i++) {
    const asset = pkg.assets[i];
    const url = resolveUrl(asset.url);

    if (!asset?.key || !/^https?:\/\//i.test(url || '')) {
      throw new Error('نشانی فایل داستان نامعتبر است.');
    }

    const fileName = safeFileName(asset.key);
    const target = `${dir}${fileName}`;

    let shouldDownload = true;
    try {
      const existing = await FileSystem.getInfoAsync(target);
      if (existing.exists && existing.size > 0) {
        if (!asset.key.startsWith('audio/')) {
          try {
            await new Promise((resolve, reject) => Image.getSize(target, resolve, reject));
            shouldDownload = false;
          } catch (_) {
            await FileSystem.deleteAsync(target, { idempotent: true });
            shouldDownload = true;
          }
        } else {
          shouldDownload = false;
        }
      }
    } catch (_) {
      shouldDownload = true;
    }

    if (shouldDownload) {
      const temp = target + '.part';
      await FileSystem.deleteAsync(temp, { idempotent: true });
      try {
        const job = FileSystem.createDownloadResumable(url, temp, {}, (p) => {
          const fraction = p.totalBytesExpectedToWrite > 0
            ? p.totalBytesWritten / p.totalBytesExpectedToWrite
            : 0;
          onProgress((i + fraction) / Math.max(pkg.assets.length, 1));
        });
        const result = await job.downloadAsync();
        if (!result || result.status < 200 || result.status >= 300) {
          throw new Error('دریافت فایل ناموفق بود.');
        }
        const info = await FileSystem.getInfoAsync(temp);
        if (!info.exists || !info.size) {
          throw new Error('فایل دریافتی خالی است.');
        }
        await FileSystem.deleteAsync(target, { idempotent: true });
        await FileSystem.moveAsync({ from: temp, to: target });
      } catch (e) {
        await FileSystem.deleteAsync(temp, { idempotent: true });
        throw e;
      }

      if (!asset.key.startsWith('audio/')) {
        try {
          await new Promise((resolve, reject) => Image.getSize(target, resolve, reject));
        } catch (_) {
          await FileSystem.deleteAsync(target, { idempotent: true });
          throw new Error(`فایل تصویر آسیب‌دیده است: ${asset.key}`);
        }
      }
    }

    files[asset.key] = target;
    onProgress((i + 1) / pkg.assets.length);
  }

  onProgress(1);
  return { ...pkg, version: actualVersion, files };
}