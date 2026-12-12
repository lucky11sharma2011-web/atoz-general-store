import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PushRequestPayload {
  type: 'NEW_ORDER' | 'ORDER_STATUS';
  orderId: string;
  customerId?: string | null;
  customerName?: string;
  totalAmount?: number;
  status?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY');
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY');

    if (!vapidPublicKey || !vapidPrivateKey) {
      return new Response(
        JSON.stringify({ error: 'VAPID keys not configured in Supabase Secrets' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    webpush.setVapidDetails(
      'mailto:lucky11sharma2011@gmail.com',
      vapidPublicKey,
      vapidPrivateKey
    );

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const body = (await req.json()) as PushRequestPayload;

    let query = supabase
      .from('push_subscriptions')
      .select('id, endpoint, subscription');

    let notificationPayload: {
      title: string;
      body: string;
      icon: string;
      url: string;
    };

    if (body.type === 'NEW_ORDER') {
      query = query.eq('role', 'owner');
      notificationPayload = {
        title: `New Order ₹${body.totalAmount ?? ''} from ${body.customerName || 'Customer'}!`,
        body: `Order #${body.orderId.slice(-6).toUpperCase()} received. Tap to accept & pack.`,
        icon: '/admin-icon.svg',
        url: '/admin',
      };
    } else if (body.type === 'ORDER_STATUS' && body.customerId) {
      query = query.eq('user_id', body.customerId);
      notificationPayload = {
        title: `Order ${body.status || 'Updated'}!`,
        body: `Your A to Z General Store order is now ${body.status || 'updated'}.`,
        icon: '/icon-192.svg',
        url: '/orders',
      };
    } else {
      return new Response(
        JSON.stringify({ sent: 0, reason: 'No matching target' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: subs, error: fetchError } = await query;
    if (fetchError) throw fetchError;

    let sent = 0;
    const staleEndpoints: string[] = [];

    await Promise.all(
      (subs || []).map(async (row) => {
        try {
          await webpush.sendNotification(
            row.subscription,
            JSON.stringify(notificationPayload)
          );
          sent += 1;
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number }).statusCode;
          if (statusCode === 404 || statusCode === 410) {
            staleEndpoints.push(row.endpoint);
          }
        }
      })
    );

    if (staleEndpoints.length > 0) {
      await supabase
        .from('push_subscriptions')
        .delete()
        .in('endpoint', staleEndpoints);
    }

    return new Response(
      JSON.stringify({ sent, cleaned: staleEndpoints.length }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Push failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
