// @ts-expect-error - Deno URL imports are valid in Deno runtime (Supabase Edge Functions)
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

// Declare Deno global for TypeScript
declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function sendWhatsAppMessage(to: string, message: string) {
  const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID');
  const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN');
  const TWILIO_WHATSAPP_NUMBER = Deno.env.get('TWILIO_WHATSAPP_NUMBER') || 'whatsapp:+14155238886';

  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN) {
    throw new Error('Twilio credentials not configured');
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
  
  const params = new URLSearchParams({
    From: TWILIO_WHATSAPP_NUMBER,
    To: to,
    Body: message,
  });

  const auth = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error('Twilio API error:', error);
    throw new Error(`Failed to send message: ${error}`);
  }

  return await response.json();
}

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const VERIFY_TOKEN = Deno.env.get('WHATSAPP_VERIFY_TOKEN');

  if (!VERIFY_TOKEN) {
    console.error('WHATSAPP_VERIFY_TOKEN is not configured');
    return new Response(
      JSON.stringify({ error: 'Server configuration error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    // Webhook verification (GET request from WhatsApp)
    if (req.method === 'GET') {
      const url = new URL(req.url);
      const mode = url.searchParams.get('hub.mode');
      const token = url.searchParams.get('hub.verify_token');
      const challenge = url.searchParams.get('hub.challenge');

      console.log('Webhook verification request:', { mode, token, challenge });

      if (mode === 'subscribe' && token === VERIFY_TOKEN) {
        console.log('Webhook verified successfully');
        return new Response(challenge, { 
          status: 200,
          headers: { 'Content-Type': 'text/plain' }
        });
      } else {
        console.error('Webhook verification failed - invalid token');
        return new Response('Forbidden', { status: 403 });
      }
    }

    // Handle incoming messages (POST request from WhatsApp)
    if (req.method === 'POST') {
      const body = await req.json();
      console.log('Received webhook data:', JSON.stringify(body, null, 2));

      // Extract message details from Twilio webhook
      if (body.From && body.Body) {
        const from = body.From; // whatsapp:+XXXXXXXXXXX
        const messageText = body.Body;
        
        console.log(`Message from ${from}: ${messageText}`);

        // Send automatic reply
        try {
          const reply = `Olá! Recebi sua mensagem: "${messageText}". Obrigado por entrar em contato!`;
          await sendWhatsAppMessage(from, reply);
          console.log('Reply sent successfully');
        } catch (error) {
          console.error('Error sending reply:', error);
        }
      }

      // Always return 200 to acknowledge receipt
      return new Response(
        JSON.stringify({ status: 'success', message: 'Webhook received' }),
        { 
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    return new Response('Method not allowed', { status: 405 });
  } catch (error: any) {
    console.error('Error processing webhook:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
