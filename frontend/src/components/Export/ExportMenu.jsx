import Dropdown from '../common/Dropdown.jsx';
import Icon from '../common/Icon.jsx';

/** Export formats. With `children`, a compact "more" menu that holds those extra items too. */
export default function ExportMenu({ onExport, disabled, children: extraItems }) {
  return (
    <Dropdown
      label={extraItems ? 'More' : 'Export'}
      trigger={({ toggle, open, ...rest }) => (
        <button
          type="button"
          className={extraItems ? 'btn btn-ghost btn-icon' : 'btn'}
          onClick={toggle}
          disabled={disabled && !extraItems}
          aria-haspopup="menu"
          aria-expanded={open}
          title={extraItems ? 'More' : disabled ? 'Add nodes to export' : 'Export drawing'}
          {...rest}
        >
          <Icon name={extraItems ? 'more' : 'download'} />
          {extraItems ? null : 'Export'}
        </button>
      )}
    >
      {(close) => (
        <>
          <button type="button" role="menuitem" className="menu-item" disabled={disabled} onClick={() => (close(), onExport('svg'))}>
            <span>{extraItems ? 'Export SVG' : 'SVG image'}</span>
            <span className="text-xs text-muted">Vector</span>
          </button>
          <button type="button" role="menuitem" className="menu-item" disabled={disabled} onClick={() => (close(), onExport('png'))}>
            <span>{extraItems ? 'Export PNG' : 'PNG image'}</span>
            <span className="text-xs text-muted">2× raster</span>
          </button>
          {extraItems?.(close)}
        </>
      )}
    </Dropdown>
  );
}
