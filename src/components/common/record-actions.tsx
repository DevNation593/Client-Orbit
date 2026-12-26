import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Can } from "./can";

export function RecordActions({
  label,
  permission,
  onEdit,
  onRemove,
}: {
  label: string;
  permission: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <Can permission={permission}>
      <div className="flex shrink-0 justify-end">
        <Button
          aria-label={`Editar ${label}`}
          size="icon"
          variant="ghost"
          onClick={onEdit}
        >
          <Pencil size={16} />
        </Button>
        <Button
          aria-label={`Eliminar ${label}`}
          size="icon"
          variant="ghost"
          onClick={onRemove}
        >
          <Trash2 size={16} />
        </Button>
      </div>
    </Can>
  );
}
