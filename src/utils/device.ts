const KEY = 'queuesetu_device_fp_v1';

export function getDeviceFingerprint(): string {
  try {
    let fp = localStorage.getItem(KEY);
    if (!fp) {
      fp = `qs-web-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
      localStorage.setItem(KEY, fp);
    }
    return fp;
  } catch {
    return 'qs-web-session';
  }
}
