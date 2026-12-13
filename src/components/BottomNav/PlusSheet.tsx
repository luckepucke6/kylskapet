import { BottomSheet } from '../Motion/BottomSheet';
import { Button } from '../Button';
import { Icon } from '../../icons';

export function PlusSheet({
  onClose,
  onAddItem,
  onScanMany,
}: {
  onClose: () => void;
  onAddItem: () => void;
  onScanMany: () => void;
}) {
  return (
    <BottomSheet label="Lägg till" onClose={onClose}>
      {(requestClose) => (
        <div className="flex flex-col gap-4">
          <h2 className="sk-title-2 m-0">Lägg till</h2>
          <div className="flex flex-col gap-3">
            <Button
              variant="secondary"
              className="min-h-20! w-full justify-start gap-4 whitespace-normal text-left"
              onClick={() => {
                requestClose();
                onAddItem();
              }}
            >
              <Icon name="plus" size={28} />
              <span className="flex flex-col items-start">
                <span className="font-bold">Lägg till utan streckkod</span>
                <span className="sk-small">Vanlig vara eller tillagad mat</span>
              </span>
            </Button>
            <Button
              variant="secondary"
              className="min-h-20 w-full justify-start gap-4 whitespace-normal text-left"
              onClick={() => {
                requestClose();
                onScanMany();
              }}
            >
              <Icon name="barcode" size={28} />
              <span className="flex flex-col items-start">
                <span className="font-bold">Skanna flera</span>
                <span className="sk-small">Skanna många varor i rad och fyll i sedan</span>
              </span>
            </Button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
