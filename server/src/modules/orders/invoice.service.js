import { ApiError } from '../../utils/ApiError.js';
import { ORDER_STATUS, ROLES } from '../../config/constants.js';
import { Order } from './model.js';

function addressView(address) {
  if (!address) return null;
  return {
    label: address.label || '',
    line1: address.line1 || '',
    line2: address.line2 || '',
    landmark: address.landmark || '',
    city: address.city || '',
    pincode: address.pincode || '',
  };
}

export async function getInvoice(user, orderId) {
  const order = await Order.findById(orderId)
    .populate('restaurant', 'name address owner documents')
    .populate('customer', 'name')
    .lean();

  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');

  const customerId = String(order.customer?._id || order.customer);
  const isCustomer = customerId === String(user._id);
  const isRestaurantOwner =
    order.restaurant && String(order.restaurant.owner) === String(user._id);
  const isAdmin = user.role === ROLES.ADMIN;

  // Do not reveal that someone else's order exists.
  if (!isCustomer && !isRestaurantOwner && !isAdmin) {
    throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }

  if (order.status !== ORDER_STATUS.DELIVERED) {
    throw new ApiError(
      409,
      'INVOICE_NOT_AVAILABLE',
      'An invoice is available only after the order is delivered.'
    );
  }

  const restaurant = order.restaurant || {};
  const fssai = (restaurant.documents || []).find(
    (document) => document.type === 'fssai' && document.verified
  );

  return {
    invoiceNo: `INV-${order.orderNo}`,
    orderNo: order.orderNo,
    orderDate: order.placedAt || order.createdAt,
    deliveredDate: order.deliveredAt,
    restaurant: {
      name: restaurant.name || '',
      address: {
        line1: restaurant.address?.line1 || '',
        city: restaurant.address?.city || '',
        pincode: restaurant.address?.pincode || '',
      },
      fssaiNo: fssai?.number || null,
    },
    customer: {
      name: order.customer?.name || '',
      deliveryAddress: addressView(order.addressSnapshot),
    },
    items: (order.items || []).map((item) => ({
      name: item.name,
      variantName: item.variantName || null,
      addons: (item.addons || []).map((addon) => ({ name: addon.name, price: addon.price })),
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
    pricing: {
      subtotal: order.pricing.subtotal,
      discount: order.pricing.discount,
      deliveryFee: order.pricing.deliveryFee,
      packagingFee: order.pricing.packagingFee,
      platformFee: order.pricing.platformFee,
      taxes: order.pricing.taxes,
      total: order.pricing.total,
    },
    payment: 'Cash on delivery',
    cashCollectedAt: order.cashCollectedAt || null,
  };
}
