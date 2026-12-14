/** แปลง path แบบ root-absolute (เช่น /assets/..., /src/assets/...) ให้ใช้ได้ภายใต้ base ของ GitHub Pages */
export function asset(path: string): string {
  if (!path || !path.startsWith('/') || path.startsWith('//')) return path;
  return import.meta.env.BASE_URL + path.slice(1);
}

/** แปลง path รูปภาพที่เก็บในฐานข้อมูล (เช่น logoUrl) ให้ถูกต้องแบบ deep */
export function fixAssetUrls<T>(value: T): T {
  if (typeof value === 'string') {
    return (value.startsWith('/assets/') || value.startsWith('/src/assets/')
      ? asset(value)
      : value) as T;
  }
  if (Array.isArray(value)) return value.map(fixAssetUrls) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = fixAssetUrls(v);
    return out as T;
  }
  return value;
}
