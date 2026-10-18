import { useState } from 'react';
import { createItem, updateItem } from '../../api/restaurant.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { rupeesToPaise, paiseToRupees } from '../../lib/format.js';
import ImageUpload from '../../components/ImageUpload.jsx';

function toForm(item) {
  return {
    category: item?.category || '',
    name: item?.name || '',
    description: item?.description || '',
    price: item ? paiseToRupees(item.price) : '',
    imageUrl: item?.imageUrl || '',
    isVeg: item?.isVeg ?? true,
    isAvailable: item?.isAvailable ?? true,
    isBestseller: item?.isBestseller ?? false,
    gstPct: item?.gstPct ?? 5,
    sortOrder: item?.sortOrder ?? 0,
    variants: (item?.variants || []).map((v) => ({ name: v.name, price: paiseToRupees(v.price) })),
    addonGroups: (item?.addonGroups || []).map((g) => ({
      name: g.name,
      minSelect: g.minSelect,
      maxSelect: g.maxSelect,
      addons: (g.addons || []).map((a) => ({ name: a.name, price: paiseToRupees(a.price) })),
    })),
  };
}

export default function MenuItemEditor({ categories, item, defaultCategory, onSaved, onCancel }) {
  const [form, setForm] = useState(() => ({ ...toForm(item), category: item?.category || defaultCategory || '' }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function set(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function updateVariant(index, patch) {
    setForm((prev) => {
      const variants = [...prev.variants];
      variants[index] = { ...variants[index], ...patch };
      return { ...prev, variants };
    });
  }

  function updateGroup(index, patch) {
    setForm((prev) => {
      const addonGroups = [...prev.addonGroups];
      addonGroups[index] = { ...addonGroups[index], ...patch };
      return { ...prev, addonGroups };
    });
  }

  function updateAddon(groupIndex, addonIndex, patch) {
    setForm((prev) => {
      const addonGroups = [...prev.addonGroups];
      const addons = [...addonGroups[groupIndex].addons];
      addons[addonIndex] = { ...addons[addonIndex], ...patch };
      addonGroups[groupIndex] = { ...addonGroups[groupIndex], addons };
      return { ...prev, addonGroups };
    });
  }

  async function handleSave() {
    setError('');
    setSaving(true);
    const payload = {
      category: form.category,
      name: form.name,
      description: form.description,
      price: rupeesToPaise(form.price),
      imageUrl: form.imageUrl,
      isVeg: form.isVeg,
      isAvailable: form.isAvailable,
      isBestseller: form.isBestseller,
      gstPct: Number(form.gstPct) || 0,
      sortOrder: Number(form.sortOrder) || 0,
      variants: form.variants.map((v) => ({ name: v.name, price: rupeesToPaise(v.price) })),
      addonGroups: form.addonGroups.map((g) => ({
        name: g.name,
        minSelect: Number(g.minSelect) || 0,
        maxSelect: Number(g.maxSelect) || 1,
        addons: g.addons.map((a) => ({ name: a.name, price: rupeesToPaise(a.price) })),
      })),
    };

    try {
      const saved = item ? await updateItem(item.id, payload) : await createItem(payload);
      onSaved(saved);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
      <h3 className="text-sm font-semibold text-gray-800">{item ? 'Edit item' : 'New item'}</h3>
      {error && <div className="mt-2 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <div className="mt-3 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-gray-600">Category</span>
            <select
              value={form.category}
              onChange={(e) => set('category', e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
            >
              <option value="">Select a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-gray-600">Name</span>
            <input
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-gray-600">Description</span>
          <textarea
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-xs font-medium text-gray-600">Price (₹)</span>
            <input
              value={form.price}
              onChange={(e) => set('price', e.target.value)}
              inputMode="numeric"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-gray-600">GST %</span>
            <input
              value={form.gstPct}
              onChange={(e) => set('gstPct', e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-gray-600">Sort order</span>
            <input
              value={form.sortOrder}
              onChange={(e) => set('sortOrder', e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-4 text-sm text-gray-700">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.isVeg} onChange={(e) => set('isVeg', e.target.checked)} /> Veg
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.isAvailable} onChange={(e) => set('isAvailable', e.target.checked)} /> In stock
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.isBestseller}
              onChange={(e) => set('isBestseller', e.target.checked)}
            />{' '}
            Bestseller
          </label>
        </div>

        <ImageUpload label="Item photo" value={form.imageUrl} onChange={(url) => set('imageUrl', url)} />

        <div className="rounded-lg border border-gray-200 bg-white p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-700">Variants (size)</span>
            <button
              type="button"
              onClick={() => set('variants', [...form.variants, { name: '', price: '' }])}
              className="text-xs font-medium text-eatly"
            >
              + Add variant
            </button>
          </div>
          {form.variants.map((variant, index) => (
            <div key={index} className="mt-2 flex gap-2">
              <input
                placeholder="Name (e.g. Large)"
                value={variant.name}
                onChange={(e) => updateVariant(index, { name: e.target.value })}
                className="flex-1 rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
              />
              <input
                placeholder="Price ₹"
                value={variant.price}
                onChange={(e) => updateVariant(index, { price: e.target.value })}
                className="w-24 rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={() => set('variants', form.variants.filter((_, i) => i !== index))}
                className="text-sm text-red-500"
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-700">Add-on groups</span>
            <button
              type="button"
              onClick={() =>
                set('addonGroups', [
                  ...form.addonGroups,
                  { name: '', minSelect: 0, maxSelect: 1, addons: [] },
                ])
              }
              className="text-xs font-medium text-eatly"
            >
              + Add group
            </button>
          </div>
          {form.addonGroups.map((group, groupIndex) => (
            <div key={groupIndex} className="mt-3 rounded border border-gray-100 p-2">
              <div className="flex gap-2">
                <input
                  placeholder="Group name (e.g. Extra toppings)"
                  value={group.name}
                  onChange={(e) => updateGroup(groupIndex, { name: e.target.value })}
                  className="flex-1 rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => set('addonGroups', form.addonGroups.filter((_, i) => i !== groupIndex))}
                  className="text-sm text-red-500"
                >
                  ×
                </button>
              </div>
              <div className="mt-2 flex gap-2">
                <label className="text-xs text-gray-500">
                  Min
                  <input
                    value={group.minSelect}
                    onChange={(e) => updateGroup(groupIndex, { minSelect: e.target.value })}
                    className="ml-1 w-16 rounded border border-gray-300 px-2 py-1 text-sm"
                  />
                </label>
                <label className="text-xs text-gray-500">
                  Max
                  <input
                    value={group.maxSelect}
                    onChange={(e) => updateGroup(groupIndex, { maxSelect: e.target.value })}
                    className="ml-1 w-16 rounded border border-gray-300 px-2 py-1 text-sm"
                  />
                </label>
              </div>
              {group.addons.map((addon, addonIndex) => (
                <div key={addonIndex} className="mt-2 flex gap-2">
                  <input
                    placeholder="Add-on name"
                    value={addon.name}
                    onChange={(e) => updateAddon(groupIndex, addonIndex, { name: e.target.value })}
                    className="flex-1 rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
                  />
                  <input
                    placeholder="Price ₹"
                    value={addon.price}
                    onChange={(e) => updateAddon(groupIndex, addonIndex, { price: e.target.value })}
                    className="w-24 rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateGroup(groupIndex, {
                        addons: group.addons.filter((_, i) => i !== addonIndex),
                      })
                    }
                    className="text-sm text-red-500"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => updateGroup(groupIndex, { addons: [...group.addons, { name: '', price: '' }] })}
                className="mt-2 text-xs font-medium text-eatly"
              >
                + Add option
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="rounded-lg bg-eatly px-4 py-2 text-sm font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
        >
          {saving ? 'Saving...' : item ? 'Save item' : 'Add item'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
