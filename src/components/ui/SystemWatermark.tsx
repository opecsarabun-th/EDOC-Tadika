import { asset } from '../../lib/assets';
import React from 'react';
import { cn } from '../../lib/utils';

export const OPEC_LOGO_URL = asset('/assets/aistudio/image_ac7d958d.png');

/**
 * Harmonized E-TADIKA icon & geometric watermark.
 * Uses a matching Lucide icon for cards/menus/headers (never displays the OPEC logo as a watermark).
 */
export function SystemWatermark({
  variant = 'card',
  tone = 'emerald',
  icon: Icon,
  className,
}: {
  variant?: 'card' | 'emblem' | 'header' | 'ambient' | 'print';
  tone?: 'emerald' | 'sky' | 'amber' | 'rose' | 'violet' | 'indigo' | 'teal' | 'white';
  icon?: React.ComponentType<{ className?: string }>;
  className?: string;
}) {
  const toneColors: Record<string, string> = {
    emerald: 'text-emerald-600/15',
    sky: 'text-sky-600/15',
    amber: 'text-amber-600/15',
    rose: 'text-rose-600/15',
    violet: 'text-violet-600/15',
    indigo: 'text-indigo-600/15',
    teal: 'text-teal-600/15',
    white: 'text-white/20',
  };

  const iconToneColors: Record<string, string> = {
    emerald: 'text-emerald-600/[0.16]',
    sky: 'text-sky-600/[0.16]',
    amber: 'text-amber-600/[0.16]',
    rose: 'text-rose-600/[0.16]',
    violet: 'text-violet-600/[0.16]',
    indigo: 'text-indigo-600/[0.16]',
    teal: 'text-teal-600/[0.16]',
    white: 'text-white/[0.18]',
  };

  if (variant === 'ambient') {
    return (
      <div
        aria-hidden="true"
        className={cn('pointer-events-none select-none fixed inset-0 overflow-hidden', className)}
      >
        <svg
          viewBox="0 0 400 400"
          className="absolute -right-24 -bottom-24 h-[420px] w-[420px] text-sky-900/[0.04]"
          fill="none"
        >
          <circle cx="200" cy="200" r="160" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 6" />
          <circle cx="200" cy="200" r="115" stroke="currentColor" strokeWidth="1.25" />
          <circle cx="200" cy="200" r="68" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <svg
          viewBox="0 0 400 400"
          className="absolute -left-24 top-1/4 h-[380px] w-[380px] text-emerald-800/[0.04]"
          fill="none"
        >
          <circle cx="200" cy="200" r="160" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 6" />
          <circle cx="200" cy="200" r="115" stroke="currentColor" strokeWidth="1.25" />
          <circle cx="200" cy="200" r="68" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </div>
    );
  }

  if (variant === 'print') {
    return (
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none select-none hidden print:flex fixed inset-0 items-center justify-center z-0',
          className
        )}
      >
        <svg
          viewBox="0 0 400 400"
          className="h-80 w-80 text-emerald-900/[0.05]"
          fill="none"
        >
          <circle cx="200" cy="200" r="155" stroke="currentColor" strokeWidth="2" strokeDasharray="8 6" />
          <circle cx="200" cy="200" r="110" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="200" cy="200" r="60" stroke="currentColor" strokeWidth="2" />
        </svg>
      </div>
    );
  }

  if (variant === 'emblem' || variant === 'header') {
    return (
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none select-none absolute -right-4 -bottom-4 flex items-center justify-center',
          variant === 'header' ? 'h-28 w-28' : 'h-32 w-32',
          className
        )}
      >
        <svg
          viewBox="0 0 140 140"
          className={cn('absolute inset-0 h-full w-full', toneColors[tone])}
          fill="none"
        >
          <circle cx="70" cy="70" r="56" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
          <circle cx="70" cy="70" r="42" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        {Icon && (
          <Icon
            className={cn(
              'relative z-10',
              variant === 'header' ? 'h-12 w-12' : 'h-14 w-14',
              iconToneColors[tone]
            )}
          />
        )}
      </div>
    );
  }

  // Default card variant: clean circular ornament framing the matching menu/KPI icon
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none select-none absolute -right-4 -bottom-4 h-28 w-28 flex items-center justify-center',
        className
      )}
    >
      <svg viewBox="0 0 140 140" className={cn('absolute inset-0 h-full w-full', toneColors[tone])} fill="none">
        <circle cx="70" cy="70" r="52" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
        <circle cx="70" cy="70" r="38" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      {Icon && <Icon className={cn('relative z-10 h-12 w-12', iconToneColors[tone])} />}
    </div>
  );
}

/**
 * Institutional Letterhead shown in Reports & Print/PDF views featuring official สช. logo
 */
export function InstitutionalPrintHeader({
  title,
  subtitle,
  agencyName,
  academicYear,
  screenVisible = false,
}: {
  title: string;
  subtitle?: string;
  agencyName?: string;
  academicYear?: string;
  screenVisible?: boolean;
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-white/95 p-5 shadow-xs items-center gap-4',
        screenVisible ? 'flex' : 'hidden print:flex mb-6'
      )}
    >
      <SystemWatermark variant="emblem" tone="emerald" className="-right-2 -bottom-4" />
      <div className="h-14 w-14 rounded-full bg-white border border-amber-200 p-1 shadow-xs shrink-0 flex items-center justify-center relative z-10">
        <img
          src={OPEC_LOGO_URL}
          alt="โลโก้สำนักงานคณะกรรมการส่งเสริมการศึกษาเอกชน (สช.)"
          className="h-full w-full object-contain"
        />
      </div>
      <div className="relative z-10 min-w-0 flex-1">
        <p className="text-xs font-semibold text-emerald-800">
          {agencyName || 'สำนักงานคณะกรรมการส่งเสริมการศึกษาเอกชน (สช.)'}
          {academicYear ? ` · ปีการศึกษา ${academicYear}` : ''}
        </p>
        <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
          {title}
        </h3>
        {subtitle && <p className="text-xs text-slate-600 mt-0.5 truncate">{subtitle}</p>}
      </div>
    </div>
  );
}
