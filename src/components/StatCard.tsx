import React from 'react';
import { LineChart } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  icon: React.ReactNode;
  tone?: 'orange' | 'green' | 'blue' | 'amber';
  onClick?: () => void;
}

const tones = {
  orange: 'bg-pooja-50 text-pooja-700',
  green: 'bg-pooja-50 text-pooja-700',
  blue: 'bg-dairy-50 text-dairy-700',
  amber: 'bg-amber-50 text-amber-700',
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  unit,
  subtitle,
  icon,
  tone = 'orange',
  onClick,
}) => {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className={`flex h-9 w-9 items-center justify-center rounded-full ${tones[tone]}`}>
          {icon}
        </span>
        {onClick && (
          <span className="inline-flex items-center gap-1 rounded-full bg-ink-50 px-2 py-1 text-[10px] font-semibold text-ink-500">
            <LineChart className="h-3 w-3" />
            Graph
          </span>
        )}
      </div>
      <p className="mt-3 font-mono text-[22px] font-semibold leading-none tracking-tight text-ink-900">
        {value}
        {unit && <span className="ml-1 text-xs font-medium text-ink-400">{unit}</span>}
      </p>
      <p className="mt-1.5 text-[13px] font-semibold text-ink-700">{title}</p>
      {subtitle && <p className="mt-0.5 truncate text-xs text-ink-400">{subtitle}</p>}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="panel w-full rounded-2xl p-3.5 text-left transition active:scale-[0.98]"
      >
        {body}
      </button>
    );
  }

  return <div className="panel w-full rounded-2xl p-3.5 text-left">{body}</div>;
};
