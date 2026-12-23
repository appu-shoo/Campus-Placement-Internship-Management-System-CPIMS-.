import { ArrowRight } from 'lucide-react';

export interface PipelineStage {
  label: string;
  count: number;
  accent: string;
  barColor: string;
  description?: string;
  onClick?: () => void;
}

interface Props {
  title: string;
  subtitle?: string;
  stages: PipelineStage[];
}

export function PipelineLogistics({ title, subtitle, stages }: Props) {
  const maxCount = Math.max(1, ...stages.map((s) => s.count));
  const totalBase = Math.max(1, stages[0]?.count ?? 1);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 transition-all duration-200 hover:border-slate-300">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        <div className="font-mono text-xs text-slate-500 tabular-nums">
          Total tracked: <span className="font-semibold text-slate-900">{stages.reduce((s, x) => s + x.count, 0)}</span>
        </div>
      </div>

      {/* Connected Stage Flow */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {stages.map((stage, idx) => {
          const sharePct = Math.round((stage.count / totalBase) * 100);
          const barWidth = stage.count === 0 ? 0 : Math.max(12, Math.round((stage.count / maxCount) * 100));
          const isClickable = Boolean(stage.onClick);
          return (
            <div key={stage.label} className="relative flex items-stretch">
              <button
                type="button"
                disabled={!isClickable}
                onClick={stage.onClick}
                className={`w-full text-left rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 transition-all duration-200 flex flex-col justify-between ${
                  isClickable ? 'hover:bg-white hover:border-blue-300 hover:-translate-y-0.5 cursor-pointer' : 'cursor-default'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-slate-600 truncate">{stage.label}</span>
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">0{idx + 1}</span>
                </div>

                <div className="mt-2.5">
                  <div className={`font-mono text-2xl font-bold tabular-nums ${stage.accent}`}>{stage.count}</div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ease-out ${stage.barColor}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{stage.description ?? (idx === 0 ? 'Entry' : `${sharePct}% of total`)}</span>
                  </div>
                </div>
              </button>
              {idx < stages.length - 1 && (
                <ArrowRight
                  aria-hidden="true"
                  className="hidden lg:block w-3.5 h-3.5 text-slate-300 absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
