import api from './client.js';

export async function uploadImage(file) {
  const form = new FormData();
  form.append('file', file);
  const res = await api.post('/uploads/image', form);
  return res.data.data;
}

export async function uploadDocument(file) {
  const form = new FormData();
  form.append('file', file);
  const res = await api.post('/uploads/document', form);
  return res.data.data;
}
