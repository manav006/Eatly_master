import BottomNav from './BottomNav.jsx';

export default function CustomerShell({ children }) {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <div className="mx-auto max-w-lg pb-20">{children}</div>
      <BottomNav />
    </div>
  );
}
