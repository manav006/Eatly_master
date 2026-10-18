import { useEffect, useState } from 'react';
import {
  listCategories,
  createCategory,
  deleteCategory,
  listItems,
  updateItem,
  deleteItem,
} from '../../api/restaurant.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatPaise } from '../../lib/format.js';
import MenuItemEditor from './MenuItemEditor.jsx';

export default function MenuManager() {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [editorState, setEditorState] = useState(null);

  async function load() {
    setError('');
    try {
      const [categoryList, itemList] = await Promise.all([listCategories(), listItems()]);
      setCategories(categoryList);
      setItems(itemList);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAddCategory(event) {
    event.preventDefault();
    if (!newCategory.trim()) return;
    setError('');
    try {
      const category = await createCategory({ name: newCategory.trim(), sortOrder: categories.length });
      setCategories((prev) => [...prev, category]);
      setNewCategory('');
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  async function handleDeleteCategory(categoryId) {
    setError('');
    try {
      await deleteCategory(categoryId);
      setCategories((prev) => prev.filter((category) => category.id !== categoryId));
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  async function toggleStock(item) {
    setError('');
    try {
      const updated = await updateItem(item.id, { isAvailable: !item.isAvailable });
      setItems((prev) => prev.map((existing) => (existing.id === updated.id ? updated : existing)));
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  async function handleDeleteItem(itemId) {
    setError('');
    try {
      await deleteItem(itemId);
      setItems((prev) => prev.filter((item) => item.id !== itemId));
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  function handleSaved() {
    setEditorState(null);
    load();
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold">Menu manager</h2>
      <p className="mt-1 text-sm text-gray-500">Prices are shown in rupees. Add categories, then items inside them.</p>

      {error && <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {loading && <p className="mt-3 text-gray-400">Loading menu...</p>}

      <form onSubmit={handleAddCategory} className="mt-4 flex gap-2">
        <input
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
          placeholder="New category name"
          className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
        />
        <button className="rounded-lg bg-eatly px-3 py-2 text-sm font-semibold text-white hover:bg-eatly-dark">
          Add
        </button>
      </form>

      <div className="mt-4 space-y-5">
        {!loading && categories.length === 0 && (
          <p className="text-sm text-gray-500">No categories yet. Add one above to start your menu.</p>
        )}

        {categories.map((category) => {
          const categoryItems = items.filter((item) => item.category === category.id);
          return (
            <div key={category.id} className="rounded-xl border border-gray-200 p-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-800">{category.name}</h3>
                <div className="flex gap-3 text-xs">
                  <button
                    onClick={() => setEditorState({ item: null, categoryId: category.id })}
                    className="font-medium text-eatly"
                  >
                    + Add item
                  </button>
                  <button onClick={() => handleDeleteCategory(category.id)} className="font-medium text-red-500">
                    Delete category
                  </button>
                </div>
              </div>

              <div className="mt-2 divide-y divide-gray-100">
                {categoryItems.length === 0 && <p className="py-2 text-sm text-gray-400">No items yet.</p>}
                {categoryItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-800">
                        <span className={item.isVeg ? 'text-green-600' : 'text-red-600'}>●</span> {item.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatPaise(item.price)}
                        {item.variants?.length ? ` · ${item.variants.length} variants` : ''}
                        {item.addonGroups?.length ? ` · ${item.addonGroups.length} add-on groups` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-xs">
                      <button
                        onClick={() => toggleStock(item)}
                        className={`rounded-full px-2 py-1 font-medium ${
                          item.isAvailable ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'
                        }`}
                      >
                        {item.isAvailable ? 'In stock' : 'Out of stock'}
                      </button>
                      <button onClick={() => setEditorState({ item })} className="font-medium text-eatly">
                        Edit
                      </button>
                      <button onClick={() => handleDeleteItem(item.id)} className="font-medium text-red-500">
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {editorState && (
        <div className="mt-5">
          <MenuItemEditor
            categories={categories}
            item={editorState.item}
            defaultCategory={editorState.categoryId}
            onSaved={handleSaved}
            onCancel={() => setEditorState(null)}
          />
        </div>
      )}
    </section>
  );
}
