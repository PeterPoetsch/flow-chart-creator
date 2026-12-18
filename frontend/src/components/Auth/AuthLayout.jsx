import Icon from '../common/Icon.jsx';

/** Centered card used by the sign-in and invite screens. */
export default function AuthLayout({ title, subtitle, children, theme, onToggleTheme }) {
  return (
    <div className="flex min-h-full flex-col bg-app">
      <div className="flex justify-end p-3">
        <button type="button" className="btn btn-ghost btn-icon" onClick={onToggleTheme} title="Toggle theme" aria-label="Toggle theme">
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
      </div>
      <main className="flex flex-1 items-start justify-center px-4 pt-[12vh] pb-16">
        <div className="w-full max-w-sm rounded-2xl border border-line bg-surface px-7 py-8 shadow-panel">
          <div className="mb-6 flex items-center gap-2.5">
            <img src="/favicon.svg" alt="" className="h-8 w-8" />
            <span className="text-[17px] font-semibold tracking-tight text-ink">FlowSketch</span>
          </div>
          <h1 className="text-lg font-semibold text-ink">{title}</h1>
          {subtitle ? <p className="mt-1.5 text-sm text-muted">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function AuthError({ children }) {
  if (!children) return null;
  return (
    <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">
      <Icon name="alert" className="mt-0.5 shrink-0" /> <span>{children}</span>
    </div>
  );
}
