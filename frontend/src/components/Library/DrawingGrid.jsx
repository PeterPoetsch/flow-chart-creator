import DrawingCard from './DrawingCard.jsx';

export default function DrawingGrid({ drawings, onOpen, onRename, onDuplicate, onExportJson, onDelete, onChangeOwner }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5">
      {drawings.map((d) => (
        <DrawingCard
          key={d.id}
          drawing={d}
          onOpen={() => onOpen(d)}
          onRename={() => onRename(d)}
          onDuplicate={() => onDuplicate(d)}
          onExportJson={() => onExportJson(d)}
          onDelete={() => onDelete(d)}
          onChangeOwner={onChangeOwner ? () => onChangeOwner(d) : undefined}
        />
      ))}
    </div>
  );
}
