"use client";

// The Lab runs in its own document (/lab/frame) so its tabs, charts and Present mode keep working unchanged.
// It reads the site's light/dark choice from this page and hides its own header here.
// The spinner sits UNDER the iframe: the Lab paints its own background over it as soon as it loads,
// so nothing depends on React seeing the iframe's load event (which can fire before hydration).
export default function LabFrame(){
  return (
    <div className="relative overflow-hidden rounded-xl border border-line bg-surface shadow-[0_18px_60px_-48px_rgba(0,0,0,.42)]"
      style={{height:"calc(100vh - 104px)",minHeight:640}}>
      <div className="absolute inset-0 grid place-items-center" aria-hidden="true">
        <div className="text-center">
          <div className="mx-auto mb-3 h-5 w-5 animate-spin rounded-full border-2 border-amber border-t-transparent" />
          <p className="font-mono text-[11px] uppercase tracking-[.22em] text-muted">Connecting to the Lab</p>
        </div>
      </div>
      <iframe src="/lab/frame" title="AHQ Quant Lab" allow="fullscreen; clipboard-write"
        className="relative block h-full w-full border-0" />
    </div>
  );
}
