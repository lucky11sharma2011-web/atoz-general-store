import { supabase } from '../lib/supabase';
import type { UserRole } from '../types/database';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Requests notification permission, subscribes to Web Push via VAPID public key,
 * and upserts the subscription into `public.push_subscriptions`.
 */
export async function subscribeToWebPush(
  userId: string,
  role: UserRole
): Promise<{ ok: boolean; message: string }> {
  const vapidPublicKey = (
    import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined
  )?.trim();

  if (!vapidPublicKey) {
    return { ok: false, message: 'VAPID public key is not configured.' };
  }
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    return { ok: false, message: 'Web Push is not supported on this browser.' };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { ok: false, message: 'Notification permission was denied.' };
    }

    let registration = await navigator.serviceWorker.getRegistration();
    if (!registration) {
      registration = await navigator.serviceWorker.register('/sw.js');
    }
    registration = await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
      });
    }

    if (supabase) {
      const { error } = await supabase.from('push_subscriptions').upsert(
        {
          user_id: userId,
          role,
          endpoint: subscription.endpoint,
          subscription: subscription.toJSON(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'endpoint' }
      );
      if (error) {
        return { ok: false, message: error.message };
      }
    }

    return { ok: true, message: 'Lock-screen alerts enabled!' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to enable push alerts.',
    };
  }
}

/**
 * Triggers the `send-push` Supabase Edge Function asynchronously without blocking UI flows.
 */
export async function triggerSendPush(payload: {
  type: 'NEW_ORDER' | 'ORDER_STATUS';
  orderId: string;
  customerId?: string | null;
  customerName?: string;
  totalAmount?: number;
  status?: string;
}): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.functions.invoke('send-push', { body: payload });
  } catch (err) {
    console.warn('send-push invocation skipped/failed:', err);
  }
}
