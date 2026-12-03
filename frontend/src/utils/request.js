import { api } from './api';

export function getErrorMessage(error, fallback = 'Terjadi kesalahan pada server') {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

export async function requestGet(url, params = {}) {
  const cleanParams = {};
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      cleanParams[key] = val;
    }
  });
  const response = await api.get(url, { params: cleanParams });
  return response.data;
}

export async function requestPost(url, payload, config = {}) {
  const response = await api.post(url, payload, config);
  return response.data;
}

export async function requestPut(url, payload, config = {}) {
  const response = await api.put(url, payload, config);
  return response.data;
}

export async function requestDelete(url) {
  const response = await api.delete(url);
  return response.data;
}
