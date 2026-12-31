import Icon from '../common/Icon.jsx';

export default function EmptyLibrary({ onCreate, creating }) {
  return (
    <div className="mx-auto mt-16 max-sm:mt-6 flex max-w-md flex-col items-center rounded-2xl border border-dashed border-line-strong bg-surface px-8 py-12 text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-primary-soft text-primary">
        <Icon name="map" size={24} />
      </div>
      <h2 className="text-lg font-semibold text-ink">No drawings yet</h2>
      <p className="mt-1.5 text-sm text-muted">
        Create your first flowchart or customer journey map. Add Start, Step, Decision and End nodes to the canvas and
        connect them with arrows.
      </p>
      <button type="button" className="btn btn-primary mt-6" onClick={onCreate} disabled={creating}>
        <Icon name="plus" /> New drawing
      </button>
    </div>
  );
}
