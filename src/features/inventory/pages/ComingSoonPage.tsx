import type { BottomNavTab } from '../../../components/BottomNav';
import { EmptyMessage, InventoryFrame } from '../components/InventoryFrame';

export function ComingSoonPage({ title, active }: { title: string; active: BottomNavTab }) {
  return (
    <InventoryFrame title={title} active={active}>
      <EmptyMessage>Kommer snart</EmptyMessage>
    </InventoryFrame>
  );
}
