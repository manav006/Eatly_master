import { ApiError } from '../../utils/ApiError.js';
import { Banner } from '../banners/model.js';
import { Restaurant } from '../restaurants/model.js';
import { Coupon } from '../coupons/model.js';

export function serializeBanner(banner) {
  return {
    id: banner._id,
    title: banner.title,
    imageUrl: banner.imageUrl,
    linkType: banner.linkType,
    linkTarget: banner.linkTarget,
    startsAt: banner.startsAt,
    endsAt: banner.endsAt,
    isActive: banner.isActive,
    sortOrder: banner.sortOrder,
    createdAt: banner.createdAt,
    updatedAt: banner.updatedAt,
  };
}

async function assertLinkTarget(payload) {
  if (payload.linkType === 'restaurant' && payload.linkTarget) {
    const exists = await Restaurant.exists({ _id: payload.linkTarget });
    if (!exists) throw new ApiError(404, 'RESTAURANT_NOT_FOUND', 'That restaurant does not exist.');
  }
  if (payload.linkType === 'coupon' && payload.linkTarget) {
    const coupon = await Coupon.exists({ code: payload.linkTarget.toUpperCase() });
    if (!coupon) throw new ApiError(404, 'COUPON_NOT_FOUND', 'That coupon does not exist.');
  }
}

async function findBannerOrThrow(id) {
  const banner = await Banner.findById(id);
  if (!banner) throw new ApiError(404, 'BANNER_NOT_FOUND', 'That banner does not exist.');
  return banner;
}

export async function listBanners({ page, limit, active }) {
  const filter = {};
  if (active !== undefined) filter.isActive = active;

  const [items, total] = await Promise.all([
    Banner.find(filter)
      .sort({ sortOrder: 1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Banner.countDocuments(filter),
  ]);

  return {
    data: items.map(serializeBanner),
    meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  };
}

export async function getBanner(id) {
  return { data: serializeBanner(await findBannerOrThrow(id)) };
}

export async function createBanner(payload) {
  await assertLinkTarget(payload);
  const banner = await Banner.create({
    ...payload,
    linkTarget: payload.linkTarget && payload.linkType === 'coupon' ? payload.linkTarget.toUpperCase() : payload.linkTarget,
  });
  return { data: serializeBanner(banner), targetId: String(banner._id) };
}

export async function updateBanner(id, patch) {
  const banner = await findBannerOrThrow(id);
  await assertLinkTarget({ linkType: patch.linkType ?? banner.linkType, linkTarget: patch.linkTarget ?? banner.linkTarget });
  const oldValues = serializeBanner(banner);
  Object.assign(banner, patch);
  if (patch.linkTarget && (patch.linkType ?? banner.linkType) === 'coupon') {
    banner.linkTarget = patch.linkTarget.toUpperCase();
  }
  await banner.save();
  return { data: serializeBanner(banner), details: { oldValues, newValues: patch } };
}

export async function deleteBanner(id) {
  const banner = await findBannerOrThrow(id);
  await banner.deleteOne();
  return { data: { deleted: true, id: String(banner._id) } };
}
