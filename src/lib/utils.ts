import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function resolveAssetUrl(url?: string | null, fallback = './assets/aistudio/image_ac7d958d.png'): string {
  const raw = (url || '').trim();
  if (!raw) return fallback;
  if (raw.startsWith('/assets/') || raw.startsWith('/src/assets/')) {
    return `.${raw}`;
  }
  return raw;
}

export function formatThaiDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '-';
  const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  agency_admin: 'Admin หน่วยงาน',
  center_admin: 'Admin ศูนย์',
  user: 'ผู้ใช้งานทั่วไป',
};

export const CENTER_STATUS_LABELS: Record<string, string> = {
  active: 'เปิดใช้งาน',
  inactive: 'ปิดชั่วคราว',
  pending_verification: 'รอตรวจสอบ',
};

export const ACTIVITY_STATUS_LABELS: Record<string, string> = {
  planned: 'เตรียมดำเนินการ',
  ongoing: 'กำลังดำเนินการ',
  completed: 'เสร็จสิ้นแล้ว',
};
