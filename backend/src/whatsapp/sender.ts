import axios, { AxiosError } from 'axios';
import { logger } from '../utils/logger';

export interface SendMessageResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Send a WhatsApp message via Twilio
 */
export async function sendMessage(
  to: string,
  text: string,
  mediaUrl?: string
): Promise<SendMessageResult> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER;

  // Always log outgoing messages
  logger.info('Sending WhatsApp message', { to, hasMedia: !!mediaUrl });

  // Development mode - just log
  if (!accountSid || !authToken || !fromNumber) {
    logger.info('WhatsApp message (dev mode):', { to, text });
    return { success: true, messageId: `dev-${Date.now()}` };
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  
  // Format phone number
  const toNumber = to.startsWith('whatsapp:') ? to : `whatsapp:+${to.replace(/[^\d]/g, '')}`;
  const fromFormatted = fromNumber.startsWith('whatsapp:') ? fromNumber : `whatsapp:${fromNumber}`;

  const params: Record<string, string> = {
    From: fromFormatted,
    To: toNumber,
    Body: text
  };

  // Add media if provided
  if (mediaUrl) {
    params.MediaUrl = mediaUrl;
  }

  try {
    const response = await axios.post(url, new URLSearchParams(params), {
      auth: {
        username: accountSid,
        password: authToken
      }
    });

    logger.info('Twilio message sent', { sid: response.data.sid, to: toNumber });

    return { success: true, messageId: response.data.sid };
  } catch (error) {
    const axiosError = error as AxiosError;
    const errorMessage = (axiosError.response?.data as any)?.message || axiosError.message;
    
    logger.error('Twilio API error:', {
      status: axiosError.response?.status,
      message: errorMessage
    });

    return { success: false, error: errorMessage };
  }
}
