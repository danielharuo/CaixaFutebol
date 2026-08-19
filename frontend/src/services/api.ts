import axios from 'axios';
import { Capacitor } from '@capacitor/core';
import { localApi } from '../data/localApi';

function useLocalData(): boolean {
  if (import.meta.env.VITE_OFFLINE === 'true') return true;
  try {
    if (Capacitor.isNativePlatform()) return true;
    const platform = Capacitor.getPlatform();
    if (platform === 'android' || platform === 'ios') return true;
  } catch {
    /* ignore */
  }
  if (typeof window === 'undefined') return false;
  const protocol = window.location.protocol;
  const host = window.location.hostname;
  if (protocol === 'https:' && (host === 'localhost' || host === '127.0.0.1')) {
    return true;
  }
  return false;
}

const remoteApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

const api = {
  get: (url: string) => (useLocalData() ? localApi : remoteApi).get(url),
  post: (url: string, body?: unknown) => (useLocalData() ? localApi : remoteApi).post(url, body),
  put: (url: string, body?: unknown) => (useLocalData() ? localApi : remoteApi).put(url, body),
  patch: (url: string, body?: unknown) => (useLocalData() ? localApi : remoteApi).patch(url, body),
};

export default api;
