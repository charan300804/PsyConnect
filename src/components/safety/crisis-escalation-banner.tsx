'use client';

import Link from 'next/link';
import { AlertTriangle, Calendar, PhoneCall, ShieldAlert, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  CRISIS_HELPLINES,
  NON_CLINICAL_DISCLAIMER,
  type CrisisHelpline,
} from '@/lib/crisis-support';

interface CrisisEscalationBannerProps {
  severity: 'elevated' | 'critical';
  title?: string;
  summary?: string;
  triggers?: string[];
  helplines?: CrisisHelpline[];
  compact?: boolean;
}

export default function CrisisEscalationBanner({
  severity,
  title,
  summary,
  triggers = [],
  helplines = CRISIS_HELPLINES,
  compact = false,
}: CrisisEscalationBannerProps) {
  const isCritical = severity === 'critical';

  const heading =
    title ||
    (isCritical
      ? 'Immediate Crisis Support Available'
      : 'Additional Support Recommended');

  const description =
    summary ||
    (isCritical
      ? 'You do not have to carry this alone. Trained crisis counselors are available 24/7 right now, free and confidential.'
      : 'It looks like you may be experiencing significant distress. Speaking with a counselor or support line can help.');

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`rounded-2xl border p-5 shadow-md space-y-4 ${
        isCritical
          ? 'bg-red-50/95 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-950 dark:text-red-100'
          : 'bg-amber-50/95 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`p-2 rounded-xl flex-shrink-0 ${
            isCritical
              ? 'bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-300'
              : 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300'
          }`}
        >
          {isCritical ? <ShieldAlert className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
        </div>
        <div className="space-y-1 flex-1">
          <h3 className="font-bold text-base md:text-lg">{heading}</h3>
          <p className="text-sm leading-relaxed opacity-90">{description}</p>
        </div>
      </div>

      {triggers.length > 0 && (
        <ul className="list-disc pl-6 text-xs md:text-sm space-y-1 opacity-90">
          {triggers.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      )}

      {helplines.length > 0 && (
        <div className={`grid gap-2.5 ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 md:grid-cols-2'}`}>
          {helplines.slice(0, compact ? 4 : helplines.length).map((line) => (
            <div
              key={line.id}
              className="rounded-xl bg-white/80 dark:bg-black/30 border border-black/10 dark:border-white/10 p-3 flex flex-col justify-between gap-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm">{line.name}</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10">
                  {line.region}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-sm font-bold text-primary">
                <PhoneCall className="w-3.5 h-3.5 flex-shrink-0" />
                {line.tel ? (
                  <a href={`tel:${line.tel}`} className="hover:underline">
                    {line.contact}
                  </a>
                ) : (
                  <span>{line.contact}</span>
                )}
              </div>
              <p className="text-xs opacity-75">{line.availability}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-3 pt-1">
        <Button asChild size="sm" variant={isCritical ? 'destructive' : 'default'}>
          <Link href="/booking">
            <Calendar className="w-4 h-4 mr-1.5" />
            Book a Counselor Appointment
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline" className="bg-white/70 dark:bg-black/20">
          <Link href="/resources">
            <BookOpen className="w-4 h-4 mr-1.5" />
            Explore Support Resources
          </Link>
        </Button>
      </div>

      <p className="text-xs leading-relaxed opacity-80 border-t border-black/10 dark:border-white/10 pt-3">
        {NON_CLINICAL_DISCLAIMER}
      </p>
    </div>
  );
}
