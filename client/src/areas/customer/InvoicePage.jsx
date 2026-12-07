import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchInvoice } from '../../api/engagement.js';
import { formatDateTime, formatPaise } from '../../lib/format.js';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { ErrorState } from '../../components/States.jsx';

function Row({ label, value, bold = false }) {
  return (
    <div className={`flex justify-between gap-4 ${bold ? 'font-bold' : 'text-gray-600'}`}>
      <span>{label}</span>
      <span className="shrink-0">{value}</span>
    </div>
  );
}

export default function InvoicePage() {
  const { orderId } = useParams();
  const invoiceQuery = useQuery({
    queryKey: ['invoice', orderId],
    queryFn: () => fetchInvoice(orderId),
    retry: false,
  });

  if (invoiceQuery.isLoading) {
    return (
      <div className="space-y-3 px-4 py-4">
        <LineSkeleton className="h-6 w-40" />
        <LineSkeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (invoiceQuery.isError) {
    return (
      <div className="px-4 py-8">
        <ErrorState
          message="Could not load this invoice. It is available only after delivery."
          onRetry={() => invoiceQuery.refetch()}
        />
        <Link to={`/orders/${orderId}`} className="mt-4 block text-center text-sm font-semibold text-eatly">
          Back to order
        </Link>
      </div>
    );
  }

  const invoice = invoiceQuery.data;

  return (
    <div className="px-4 py-4 print:px-0 print:py-0">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link to={`/orders/${orderId}`} className="text-sm font-semibold text-eatly">
          ← Back to order
        </Link>
        <button
          onClick={() => window.print()}
          className="rounded-lg bg-eatly px-3 py-2 text-sm font-bold text-white"
        >
          Print / Save as PDF
        </button>
      </div>

      <article className="mx-auto max-w-2xl rounded-xl border border-gray-200 bg-white p-6 print:border-0 print:p-0">
        <header className="flex items-start justify-between gap-4 border-b border-gray-200 pb-4">
          <div>
            <h1 className="text-2xl font-extrabold text-eatly">eatly</h1>
            <p className="text-sm font-semibold text-gray-800">{invoice.restaurant.name}</p>
            <p className="text-xs text-gray-500">
              {[invoice.restaurant.address.line1, invoice.restaurant.address.city, invoice.restaurant.address.pincode]
                .filter(Boolean)
                .join(', ')}
            </p>
            {invoice.restaurant.fssaiNo ? (
              <p className="text-xs text-gray-500">FSSAI: {invoice.restaurant.fssaiNo}</p>
            ) : null}
          </div>
          <div className="text-right">
            <p className="text-sm font-bold uppercase tracking-wide text-gray-500">Invoice</p>
            <p className="text-sm font-bold">{invoice.invoiceNo}</p>
            <p className="text-xs text-gray-500">Order {invoice.orderNo}</p>
          </div>
        </header>

        <section className="grid gap-4 border-b border-gray-200 py-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">Billed to</p>
            <p className="font-semibold">{invoice.customer.name}</p>
            {invoice.customer.deliveryAddress ? (
              <p className="text-xs text-gray-500">
                {[
                  invoice.customer.deliveryAddress.line1,
                  invoice.customer.deliveryAddress.line2,
                  invoice.customer.deliveryAddress.landmark,
                  invoice.customer.deliveryAddress.city,
                  invoice.customer.deliveryAddress.pincode,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            ) : null}
          </div>
          <div className="sm:text-right">
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">Dates</p>
            <p className="text-xs text-gray-600">Ordered: {formatDateTime(invoice.orderDate)}</p>
            <p className="text-xs text-gray-600">Delivered: {formatDateTime(invoice.deliveredDate)}</p>
            <p className="mt-1 text-xs font-bold text-green-700">Payment: {invoice.payment}</p>
          </div>
        </section>

        <section className="py-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-[11px] uppercase tracking-wide text-gray-400">
                <th className="pb-1">Item</th>
                <th className="pb-1 text-center">Qty</th>
                <th className="pb-1 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item, index) => (
                <tr key={`${item.name}-${index}`} className="border-b border-gray-100 align-top">
                  <td className="py-2">
                    <p className="font-medium">{item.name}</p>
                    {item.variantName ? (
                      <p className="text-xs text-gray-500">Size: {item.variantName}</p>
                    ) : null}
                    {item.addons?.length ? (
                      <p className="text-xs text-gray-500">
                        Add-ons: {item.addons.map((addon) => addon.name).join(', ')}
                      </p>
                    ) : null}
                    <p className="text-[11px] text-gray-400">{formatPaise(item.unitPrice)} each</p>
                  </td>
                  <td className="py-2 text-center">{item.quantity}</td>
                  <td className="py-2 text-right font-medium">{formatPaise(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="ml-auto max-w-xs space-y-1 text-sm">
          <Row label="Item total" value={formatPaise(invoice.pricing.subtotal)} />
          {invoice.pricing.discount > 0 ? (
            <Row label="Discount" value={`− ${formatPaise(invoice.pricing.discount)}`} />
          ) : null}
          <Row label="Delivery fee" value={formatPaise(invoice.pricing.deliveryFee)} />
          <Row label="Packaging fee" value={formatPaise(invoice.pricing.packagingFee)} />
          <Row label="Platform fee" value={formatPaise(invoice.pricing.platformFee)} />
          <Row label="Taxes (GST)" value={formatPaise(invoice.pricing.taxes)} />
          <div className="border-t border-gray-200 pt-1">
            <Row label="Total" value={formatPaise(invoice.pricing.total)} bold />
          </div>
        </section>

        <footer className="mt-6 border-t border-gray-200 pt-3 text-center text-[11px] text-gray-400">
          Thank you for ordering with Eatly. This is a computer-generated invoice.
        </footer>
      </article>
    </div>
  );
}
