export default function AreaPlaceholder({ title, description }) {
  return (
    <section className="rounded-lg border border-gray-200 bg-white p-8">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-gray-500">{description}</p>
      <p className="mt-6 rounded bg-gray-50 p-3 text-sm text-gray-400">
        This area is intentionally empty in Phase 0. Screens arrive in later phases.
      </p>
    </section>
  );
}
