import api from './client.js';

export async function fetchRestaurants(params) {
  const { data } = await api.get('/restaurants', { params });
  return { items: data.data, meta: data.meta };
}

export async function fetchRestaurant(id, params) {
  const { data } = await api.get(`/restaurants/${id}`, { params });
  return data.data;
}

export async function fetchRestaurantMenu(id) {
  const { data } = await api.get(`/restaurants/${id}/menu`);
  return data.data;
}

export async function fetchSearch(params) {
  const { data } = await api.get('/search', { params });
  return data.data;
}

export async function fetchHome(params) {
  const { data } = await api.get('/home', { params });
  return data.data;
}
