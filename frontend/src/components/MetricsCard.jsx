import React from 'react';

const colorClasses = {
  blue: 'text-cyan-300',
  emerald: 'text-emerald-300',
  purple: 'text-violet-300',
  amber: 'text-amber-300',
  rose: 'text-rose-300'
};

const MetricsCard = ({ label, value, unit, icon: Icon, color = 'blue' }) => (
  <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-3">
    <div className="mb-2 flex items-center gap-2">
      <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-white/[0.04]">
        <Icon className={`h-3.5 w-3.5 ${colorClasses[color] || colorClasses.blue}`} />
      </div>
      <span className="text-[10px] font-semibold uppercase tracking-[0.25em] text-slate-500">{label}</span>
    </div>
    <div className="flex items-baseline gap-1">
      <span className="text-lg font-semibold text-white">{value}</span>
      <span className="text-[10px] text-slate-500">{unit}</span>
    </div>
  </div>
);

export default MetricsCard;
