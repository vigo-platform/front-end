import ArrowIcon from './ArrowIcon'
import Icon from '../../../shared/components/Icon'

/**
 * Hero product shot: a session board that shows how a workout
 * moves from plan → execution inside Vigo.
 */
function WorkoutPreview() {
  const week = [
    { day: 'M', state: 'done' },
    { day: 'T', state: 'done' },
    { day: 'W', state: 'today' },
    { day: 'T', state: 'next' },
    { day: 'F', state: 'next' },
    { day: 'S', state: 'rest' },
    { day: 'S', state: 'rest' },
  ]

  const rows = [
    { index: '01', name: 'Incline press', detail: '4 sets · 8 reps · 90s', state: 'done' },
    { index: '02', name: 'Chest-supported row', detail: '4 sets · 10 reps · 75s', state: 'active' },
    { index: '03', name: 'Cable lateral raise', detail: '3 sets · 15 reps · 45s', state: 'todo' },
  ]

  return (
    <figure className="relative mx-auto w-full max-w-[540px]">
      {/* Offset frame gives the board a printed, layered feel. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -rotate-2 rounded-[26px] border border-line bg-paper/60"
      />

      <div className="card-dark relative rounded-[24px] p-4 shadow-[0_40px_80px_-40px_rgba(12,17,14,0.55)] sm:p-5">
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="pulse-dot" />
              <span className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-accent">
                Session 03
              </span>
            </div>
            <span className="rounded-full border border-white/15 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-white/55">
              Week 06
            </span>
          </div>

          <div className="mt-4 flex items-end justify-between gap-4">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/40">Today</p>
              <h3 className="mt-1.5 text-[24px] font-extrabold leading-none tracking-[-0.04em] text-white sm:text-[28px]">
                Upper body
                <br />
                <span className="text-accent">strength</span>
              </h3>
            </div>
            <div className="text-end">
              <p className="numeral text-[30px] text-white">45</p>
              <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/40">minutes</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-7 gap-1.5">
            {week.map((item, index) => (
              <div
                key={`${item.day}-${index}`}
                className={`flex flex-col items-center gap-1.5 rounded-lg border py-2 ${
                  item.state === 'today'
                    ? 'border-accent bg-accent text-ink'
                    : item.state === 'done'
                      ? 'border-white/15 bg-white/[0.08] text-white/80'
                      : 'border-white/10 bg-transparent text-white/35'
                }`}
              >
                <span className="text-[9px] font-extrabold uppercase">{item.day}</span>
                <span
                  className={`h-1 w-1 rounded-full ${
                    item.state === 'today'
                      ? 'bg-ink'
                      : item.state === 'done'
                        ? 'bg-accent'
                        : 'bg-white/20'
                  }`}
                />
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-1.5">
            {rows.map((row) => (
              <div
                key={row.index}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition ${
                  row.state === 'active'
                    ? 'border-accent/40 bg-accent/[0.09]'
                    : 'border-white/[0.08] bg-white/[0.03]'
                }`}
              >
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-md text-[9px] font-extrabold ${
                    row.state === 'done'
                      ? 'bg-accent text-ink'
                      : row.state === 'active'
                        ? 'bg-white text-ink'
                        : 'bg-white/[0.07] text-white/50'
                  }`}
                >
                  {row.state === 'done' ? <Icon name="check" size={13} strokeWidth={2.6} /> : row.index}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-[12px] font-bold ${row.state === 'todo' ? 'text-white/55' : 'text-white'}`}>
                    {row.name}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-white/40">{row.detail}</p>
                </div>
                {row.state === 'active' && (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.1em] text-ink">
                    Now
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-3 border-t border-white/10 pt-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-[0.12em]">
                <span className="text-white/40">Session progress</span>
                <span className="text-white">42%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-[42%] rounded-full bg-accent" />
              </div>
            </div>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-ink">
              <ArrowIcon />
            </span>
          </div>
        </div>
      </div>

      {/* Floating proof card */}
      <div className="absolute -bottom-6 -start-3 hidden items-center gap-2.5 rounded-2xl border border-line bg-paper px-3.5 py-2.5 shadow-[0_18px_40px_-20px_rgba(12,17,14,0.45)] sm:flex">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-ink">
          <Icon name="trend" size={15} strokeWidth={2} />
        </span>
        <div>
          <p className="text-[11px] font-extrabold text-ink">Coach feedback</p>
          <p className="text-[9.5px] text-muted">Reviewed 12 min ago</p>
        </div>
      </div>

      <div className="absolute -end-2 -top-5 hidden rounded-xl border border-line bg-paper px-3 py-2 shadow-[0_14px_30px_-18px_rgba(12,17,14,0.4)] md:block">
        <p className="text-[8px] font-extrabold uppercase tracking-[0.14em] text-muted">Total volume</p>
        <p className="numeral mt-1 text-[18px] text-ink">
          12.4<span className="ms-0.5 text-[10px] font-bold text-muted">t</span>
        </p>
      </div>

      <figcaption className="sr-only">
        Example of a Vigo training session: weekly plan, exercise list and progress.
      </figcaption>
    </figure>
  )
}

export default WorkoutPreview
