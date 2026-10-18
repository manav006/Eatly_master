import { EmptyState } from '../../components/States.jsx';

export default function OrdersPage() {
  return (
    <div className="px-4 py-8">
      <h1 className="mb-4 text-lg font-bold">Your orders</h1>
      <EmptyState
        title="No orders yet"
        message="Ordering and order tracking arrive in Phases 4 and 5. For now you can browse restaurants and menus."
        actionLabel="Browse restaurants"
        actionTo="/"
      />
    </div>
  );
}
