import axios from 'axios';
import { logger } from '../utils/logger';

/**
 * Send a WhatsApp message to a phone number.
 *
 * This is a minimal placeholder implementation that logs the message
 * and, if configured, can call an external WhatsApp provider API.
 */
export async function sendMessage(
  to: string,
  text: string
): Promise<void> {
  const provider = process.env.WHATSAPP_PROVIDER || 'log';

  // Always log outgoing messages for observability
  logger.info('Sending WhatsApp message', { to, text, provider });

  // If no external provider is configured, just log and return
  if (provider === 'log') {
    return;
  }

  // Example: Twilio WhatsApp (pseudo-implementation, to be adapted)
  if (provider === 'twilio') {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER;

    if (!accountSid || !authToken || !fromNumber) {
      logger.warn('Twilio WhatsApp credentials are not fully configured.');
      return;
    }

    const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;

    try {
      await axios.post(
        url,
        new URLSearchParams({
          From: fromNumber,
          To: to.startsWith('whatsapp:') ? to : `whatsapp:${to}`,
          Body: text
        }),
        {
          auth: {
            username: accountSid,
            password: authToken
          }
        }
      );
    } catch (error: any) {
      logger.error('Error sending WhatsApp message via Twilio', {
        error: error.message
      });
    }
  }
}


