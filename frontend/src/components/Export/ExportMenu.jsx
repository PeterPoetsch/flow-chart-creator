import Dropdown from '../common/Dropdown.jsx';
import Icon from '../common/Icon.jsx';

export default function ExportMenu({ onExport, disabled }) {
  return (
    <Dropdown
      label="Export"
      trigger={({ toggle, open, ...rest }) => (
        <button
          type="button"
          className="btn"
          onClick={toggle}
          disabled={disabled}
          aria-haspopup="menu"
          aria-expanded={open}
          title={disabled ? 'Add nodes to export' : 'Export drawing'}
          {...rest}
        >
          <Icon name="download" /> Export
        </button>
      )}
    >
      {(close) => (
        <>
          <button type="button" role="menuitem" className="menu-item" onClick={() => (close(), onExport('svg'))}>
            <span>SVG image</span>
            <span className="text-xs text-muted">Vector</span>
          </button>
          <button type="button" role="menuitem" className="menu-item" onClick={() => (close(), onExport('png'))}>
            <span>PNG image</span>
            <span className="text-xs text-muted">2× raster</span>
          </button>
          <div className="my-1 h-px bg-line" />
          <button type="button" role="menuitem" className="menu-item" onClick={() => (close(), onExport('json'))}>
            <span>JSON file</span>
            <span className="text-xs text-muted">Re-importable</span>
          </button>
        </>
      )}
    </Dropdown>
  );
}
