import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

declare module 'axios' {
  export interface AxiosRequestConfig {
    skipCache?: boolean;
  }
}

// USAR TU VPS PARA PRODUCCIÓN (CON SSL), O SOBRESCRIBIR EN LOCAL CON EXPO_PUBLIC_API_URL
const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://mybostonclub.com/api';

export const getAuthToken = async () => {
  return await SecureStore.getItemAsync('boston_club_token');
};

// Sistema simple de eventos para notificar cambios de auth
type AuthListener = (loggedIn: boolean) => void;
let authListeners: AuthListener[] = [];

export const onAuthStateChange = (callback: AuthListener) => {
  authListeners.push(callback);
  return () => {
    authListeners = authListeners.filter(l => l !== callback);
  };
};

const notifyListeners = (loggedIn: boolean) => {
  authListeners.forEach(l => l(loggedIn));
};

export const setAuthToken = async (token: string) => {
  await SecureStore.setItemAsync('boston_club_token', token);
  notifyListeners(true);
};

// Cache en memoria para GET requests (Stale-While-Revalidate)
// DECLARADO ANTES de logout() para que clearCache() sea accesible
const getCache = new Map<string, { data: any, timestamp: number }>();
const CACHE_TTL = 60000; // 1 minuto de cache instantáneo
const PERSIST_KEY_PREFIX = 'api_cache:';
let cacheGeneration = 0;
let isLoggingOut = false;

// Rutas que se persisten en AsyncStorage para offline mode
const PERSIST_ROUTES = ['/auth/me', '/settings', '/rewards', '/events'];

// Rutas dinámicas / en tiempo real que NO deben cachearse nunca
const NO_CACHE_ROUTES = [
  '/redemptions/',
  '/payments/',
  '/member-qr/',
  '/vip-benefits/',
  '/points/',
  '/flags/',
];

const persistCache = async (key: string, url: string, data: any) => {
  try {
    if (PERSIST_ROUTES.some(r => url.includes(r))) {
      await AsyncStorage.setItem(`${PERSIST_KEY_PREFIX}${key}`, JSON.stringify(data));
    }
  } catch {}
};

const getPersistedCache = async (key: string): Promise<any | null> => {
  try {
    const raw = await AsyncStorage.getItem(`${PERSIST_KEY_PREFIX}${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
};

export const clearCache = () => {
  cacheGeneration++;
  getCache.clear();
  // Limpiar también cualquier cache persistido (incluyendo keys con params) al hacer logout
  AsyncStorage.getAllKeys()
    .then((keys) => {
      const cacheKeys = keys.filter((k) => k.startsWith(PERSIST_KEY_PREFIX));
      if (cacheKeys.length > 0) {
        return AsyncStorage.multiRemove(cacheKeys);
      }
    })
    .catch(() => {});
};

export const logout = async () => {
  if (isLoggingOut) return;
  isLoggingOut = true;
  try {
    const token = await getAuthToken();
    if (token) {
      await api.patch('/auth/push-token', { token: null }).catch(() => {});
    }
  } finally {
    await SecureStore.deleteItemAsync('boston_club_token').catch(() => {});
    clearCache(); // ¡Crucial! Evita que el próximo login use datos del usuario anterior
    notifyListeners(false);
    isLoggingOut = false;
  }
};

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const originalGet = api.get;
api.get = async (url: string, config?: any) => {
  const skipCache = Boolean(config?.skipCache);
  if (skipCache || NO_CACHE_ROUTES.some(route => url.includes(route))) {
    return originalGet(url, config);
  }

  const key = url + JSON.stringify(config?.params || {});
  const cached = getCache.get(key);
  const startGen = cacheGeneration;
  
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    // Background fetch silencioso (ignora si el usuario cerró sesión en el medio)
    originalGet(url, config).then(res => {
      if (cacheGeneration === startGen) {
        getCache.set(key, { data: res.data, timestamp: Date.now() });
        persistCache(key, url, res.data);
      }
    }).catch(() => {});
    
    // Retorna inmediato de memoria
    return { data: cached.data } as any;
  }

  try {
    const res = await originalGet(url, config);
    if (cacheGeneration === startGen) {
      getCache.set(key, { data: res.data, timestamp: Date.now() });
      persistCache(key, url, res.data);
    }
    return res;
  } catch (err: any) {
    // Sin internet — intentar devolver el último dato persistido
    if (!err.response) {
      const persisted = await getPersistedCache(key);
      if (persisted) return { data: persisted } as any;
    }
    throw err;
  }
};

// Interceptor para añadir el Token
api.interceptors.request.use(async (config) => {
  const token = await getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor para manejar errores (401, etc)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && !isLoggingOut) {
      const reqUrl = error.config?.url || '';
      if (!reqUrl.includes('/auth/login') && !reqUrl.includes('/auth/push-token')) {
        // Token expirado o inválido — limpiar sesión y notificar
        await SecureStore.deleteItemAsync('boston_club_token').catch(() => {});
        clearCache();
        notifyListeners(false);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
