import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import { API_BASE_URL } from './api-client';

const MODULE_LOAD_TIME = typeof performance !== 'undefined' ? performance.now() : Date.now();
const STORAGE_QUEUE_KEY = '@pandityatra_observe_queue_v1';

export interface RemoteObserveConfig {
  platform: 'android' | 'ios';
  maintenance_mode: boolean;
  force_update: boolean;
  min_version: string;
  latest_version: string;
  store_url: string;
  release_notes: string;
}

interface QueuedMetric {
  metric_type: 'cold_launch' | 'warm_launch' | 'api_latency' | 'screen_load' | 'custom_event';
  route_or_endpoint: string;
  value_ms: number;
  status_code?: number | null;
}

interface QueuedError {
  error_message: string;
  stack_trace?: string;
  screen_name?: string;
  app_version?: string;
  platform?: 'android' | 'ios';
  is_fatal?: boolean;
}

const observeHttp = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-Client-Platform': 'mobile',
  },
});

const appVersion = Constants.expoConfig?.version || '1.0.0';
const buildNumber =
  Platform.OS === 'android'
    ? String(Constants.expoConfig?.android?.versionCode ?? '')
    : String(Constants.expoConfig?.ios?.buildNumber ?? '');
const platformName: 'android' | 'ios' = Platform.OS === 'ios' ? 'ios' : 'android';
const environmentName: 'production' | 'preview' | 'development' = __DEV__
  ? 'development'
  : process.env.EXPO_PUBLIC_APP_ENV === 'preview'
    ? 'preview'
    : 'production';

let sessionId = `mob_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
let metricQueue: QueuedMetric[] = [];
let errorQueue: QueuedError[] = [];
let flushTimer: ReturnType<typeof setInterval> | null = null;
let appStateSub: { remove: () => void } | null = null;
let lastBackgroundAt: number | null = null;
let isStarted = false;

export function getObserveSessionId() {
  return sessionId;
}

export async function checkRemoteConfig(): Promise<RemoteObserveConfig | null> {
  try {
    const res = await observeHttp.get<RemoteObserveConfig>('observe/config/', {
      params: { platform: platformName, version: appVersion },
    });
    return res.data;
  } catch {
    return null;
  }
}

async function restoreQueuedEvents() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_QUEUE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.metrics)) metricQueue.push(...parsed.metrics);
    if (Array.isArray(parsed?.errors)) errorQueue.push(...parsed.errors);
    await AsyncStorage.removeItem(STORAGE_QUEUE_KEY);
  } catch {
    // Ignore storage read errors
  }
}

async function persistQueue() {
  if (metricQueue.length === 0 && errorQueue.length === 0) return;
  try {
    await AsyncStorage.setItem(
      STORAGE_QUEUE_KEY,
      JSON.stringify({ metrics: metricQueue.slice(-100), errors: errorQueue.slice(-30) })
    );
  } catch {
    // Ignore storage write errors
  }
}

export async function flushObserveBatch() {
  if (metricQueue.length === 0 && errorQueue.length === 0) return;

  const metricsToSend = metricQueue.splice(0, metricQueue.length);
  const errorsToSend = errorQueue.splice(0, errorQueue.length);

  try {
    await observeHttp.post('observe/batch/', {
      session_id: sessionId,
      metrics: metricsToSend,
      errors: errorsToSend,
    });
  } catch {
    metricQueue = [...metricsToSend, ...metricQueue].slice(-100);
    errorQueue = [...errorsToSend, ...errorQueue].slice(-30);
    await persistQueue();
  }
}

export async function startObserveSession() {
  if (isStarted) return;
  isStarted = true;

  await restoreQueuedEvents();

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const coldLaunchMs = Math.max(0, Math.round(now - MODULE_LOAD_TIME));

  try {
    await observeHttp.post('observe/session/start/', {
      session_id: sessionId,
      platform: platformName,
      env: environmentName,
      app_version: appVersion,
      build_number: buildNumber,
      os_version: String(Platform.Version ?? ''),
      device_model: Device.modelName || Device.deviceName || 'Unknown',
      cold_launch_ms: coldLaunchMs,
    });
  } catch {
    metricQueue.push({
      metric_type: 'cold_launch',
      route_or_endpoint: 'app_startup',
      value_ms: coldLaunchMs,
    });
  }

  flushTimer = setInterval(() => {
    void flushObserveBatch();
  }, 30000);

  appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
    if (nextState === 'background' || nextState === 'inactive') {
      lastBackgroundAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
      void flushObserveBatch();
    } else if (nextState === 'active' && lastBackgroundAt !== null) {
      const resumeMs = Math.max(
        0,
        Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - lastBackgroundAt)
      );
      lastBackgroundAt = null;
      if (resumeMs < 15000) {
        metricQueue.push({
          metric_type: 'warm_launch',
          route_or_endpoint: 'app_resume',
          value_ms: resumeMs,
        });
      }
    }
  });
}

export function stopObserveSession() {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  if (appStateSub) {
    appStateSub.remove();
    appStateSub = null;
  }
  isStarted = false;
}

export function recordApiMetric(endpoint: string, durationMs: number, statusCode?: number) {
  if (!endpoint || endpoint.includes('observe/')) return;
  const cleanEndpoint = endpoint.split('?')[0].slice(0, 250);
  metricQueue.push({
    metric_type: 'api_latency',
    route_or_endpoint: cleanEndpoint,
    value_ms: Math.round(durationMs),
    status_code: statusCode ?? null,
  });

  if (statusCode && statusCode >= 500) {
    errorQueue.push({
      error_message: `HTTP ${statusCode} on ${cleanEndpoint}`,
      screen_name: cleanEndpoint,
      app_version: appVersion,
      platform: platformName,
      is_fatal: false,
    });
  }
}

export function recordScreenLoad(screenPath: string, durationMs = 0) {
  if (!screenPath) return;
  metricQueue.push({
    metric_type: 'screen_load',
    route_or_endpoint: screenPath.slice(0, 250),
    value_ms: Math.round(durationMs),
  });
}

export function recordNonFatalError(error: unknown, screenName = '') {
  const err = error instanceof Error ? error : new Error(String(error));
  errorQueue.push({
    error_message: err.message || 'Unknown non-fatal error',
    stack_trace: err.stack || '',
    screen_name: screenName,
    app_version: appVersion,
    platform: platformName,
    is_fatal: false,
  });
}

export async function reportFatalCrash(error: unknown, screenName = '') {
  const err = error instanceof Error ? error : new Error(String(error));
  try {
    await observeHttp.post('observe/crash/', {
      session_id: sessionId,
      error_message: err.message || 'Fatal crash',
      stack_trace: err.stack || '',
      screen_name: screenName,
      app_version: appVersion,
      platform: platformName,
      is_fatal: true,
    });
  } catch {
    errorQueue.push({
      error_message: err.message || 'Fatal crash',
      stack_trace: err.stack || '',
      screen_name: screenName,
      app_version: appVersion,
      platform: platformName,
      is_fatal: true,
    });
    await persistQueue();
  }
}

export function installGlobalCrashHandler(getCurrentScreen: () => string) {
  const errorUtils = (globalThis as any).ErrorUtils;
  if (!errorUtils?.getGlobalHandler || !errorUtils?.setGlobalHandler) return;

  const previousHandler = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error: any, isFatal?: boolean) => {
    const screen = getCurrentScreen();
    if (isFatal) {
      void reportFatalCrash(error, screen);
    } else {
      recordNonFatalError(error, screen);
    }
    if (typeof previousHandler === 'function') {
      previousHandler(error, isFatal);
    }
  });
}
