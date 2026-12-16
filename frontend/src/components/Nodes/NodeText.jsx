/** Label and optional description shared by all node types. */
export default function NodeText({ data }) {
  const label = data.label?.trim();
  return (
    <div className="min-w-0">
      <div className={`fs-node__label ${label ? '' : 'fs-node__label--empty'}`}>{label || 'Untitled'}</div>
      {data.description?.trim() ? <div className="fs-node__description">{data.description}</div> : null}
    </div>
  );
}
