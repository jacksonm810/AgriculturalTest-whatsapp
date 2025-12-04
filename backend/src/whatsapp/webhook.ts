import { Request, Response } from 'express';
import crypto from 'crypto';
import { logger } from '../utils/logger';
import { parseCommand, parseNaturalLanguage } from './parser';
import { WhatsAppService } from './service';
import prisma from '../config/database';

/**
 * Verify webhook signature (Meta WhatsApp Business API)
 */
export function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string
): boolean {
  try {
    const hmac = crypto.createHmac('sha256', secret);
    hmac.update(payload);
    const calculatedSignature = `sha256=${hmac.digest('hex')}`;
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(calculatedSignature)
    );
  } catch (error) {
    logger.error('Error verifying webhook signature:', error);
    return false;
  }
}

/**
 * Handle WhatsApp webhook verification (GET request)
 */
export async function handleWebhookVerification(
  req: Request,
  res: Response
): Promise<void> {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === 'subscribe' && token === verifyToken) {
    logger.info('✅ Webhook verified successfully');
    res.status(200).send(challenge);
  } else {
    logger.warn('❌ Webhook verification failed');
    res.status(403).send('Forbidden');
  }
}

/**
 * Handle incoming WhatsApp messages (POST request)
 */
export async function handleWebhookMessage(
  req: Request,
  res: Response
): Promise<void> {
  try {
    // Verify signature if in production
    if (process.env.NODE_ENV === 'production') {
      const signature = req.headers['x-hub-signature-256'] as string;
      const secret = process.env.WHATSAPP_WEBHOOK_SECRET;

      if (secret && signature) {
        const payload = JSON.stringify(req.body);
        if (!verifyWebhookSignature(payload, signature, secret)) {
          logger.warn('Invalid webhook signature');
          res.status(403).json({ error: 'Invalid signature' });
          return;
        }
      }
    }

    // Acknowledge receipt immediately
    res.status(200).json({ status: 'received' });

    // Process webhook asynchronously
    processWebhookAsync(req.body).catch(error => {
      logger.error('Error processing webhook:', error);
    });
  } catch (error) {
    logger.error('Error handling webhook:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Process webhook payload asynchronously
 */
async function processWebhookAsync(payload: any): Promise<void> {
  try {
    logger.info('Received webhook payload:', JSON.stringify(payload, null, 2));

    // Meta WhatsApp Business API format
    if (payload.entry) {
      for (const entry of payload.entry) {
        if (entry.changes) {
          for (const change of entry.changes) {
            if (change.value?.messages) {
              for (const message of change.value.messages) {
                await processMessage(message, change.value.metadata);
              }
            }
          }
        }
      }
    }
    // Twilio format
    else if (payload.From && payload.Body) {
      await processTwilioMessage(payload);
    }
  } catch (error) {
    logger.error('Error processing webhook payload:', error);
  }
}

/**
 * Process message from Meta WhatsApp Business API
 */
async function processMessage(message: any, metadata: any): Promise<void> {
  try {
    const fromNumber = message.from;
    const messageId = message.id;
    const messageType = message.type;

    // Find user by phone number
    const profile = await findUserByPhoneNumber(fromNumber);
    if (!profile) {
      logger.warn(`User not found for phone number: ${fromNumber}`);
      return;
    }

    let text = '';
    let mediaUrl: string | null = null;
    let mediaType: string | null = null;
    let location: { lat: number; lng: number; name?: string } | null = null;

    // Extract message content based on type
    switch (messageType) {
      case 'text':
        text = message.text?.body || '';
        break;
      case 'image':
      case 'document':
      case 'video':
      case 'audio':
        text = message[messageType]?.caption || '';
        mediaUrl = message[messageType]?.id || null;
        mediaType = messageType;
        break;
      case 'location':
        location = {
          lat: message.location.latitude,
          lng: message.location.longitude,
          name: message.location.name
        };
        break;
      default:
        logger.warn(`Unsupported message type: ${messageType}`);
        return;
    }

    // Save message to database
    const savedMessage = await prisma.whatsAppMessage.create({
      data: {
        userId: profile.userId,
        fromNumber,
        toNumber: metadata.phone_number_id || '',
        messageId,
        messageType: messageType.toUpperCase() as any,
        text: text || null,
        mediaUrl,
        mediaType,
        locationLat: location?.lat || null,
        locationLng: location?.lng || null,
        locationName: location?.name || null,
        rawData: message as any
      }
    });

    // Process command if text exists
    if (text) {
      await processCommand(text, savedMessage, profile);
    }

    // Process location if present
    if (location) {
      await processLocation(location, savedMessage, profile);
    }

    // Process media if present
    if (mediaUrl && mediaType) {
      await processMedia(mediaUrl, mediaType, savedMessage, profile);
    }
  } catch (error) {
    logger.error('Error processing message:', error);
  }
}

/**
 * Process message from Twilio
 */
async function processTwilioMessage(payload: any): Promise<void> {
  // Similar to processMessage but adapted for Twilio format
  const fromNumber = payload.From.replace('whatsapp:', '');
  const text = payload.Body || '';

  const profile = await findUserByPhoneNumber(fromNumber);
  if (!profile) {
    return;
  }

  const savedMessage = await prisma.whatsAppMessage.create({
    data: {
      userId: profile.userId,
      fromNumber,
      toNumber: payload.To?.replace('whatsapp:', '') || '',
      messageId: payload.MessageSid || '',
      messageType: 'TEXT',
      text,
      rawData: payload as any
    }
  });

  if (text) {
    await processCommand(text, savedMessage, profile);
  }
}

/**
 * Process command from message
 */
async function processCommand(
  text: string,
  message: any,
  profile: any
): Promise<void> {
  try {
    // Try to parse as structured command
    let parsed = parseCommand(text);

    // If not a structured command, try natural language
    if (!parsed) {
      parsed = parseNaturalLanguage(text);
    }

    if (!parsed) {
      // Not a command, just save as text
      return;
    }

    // Update message with parsed command
    await prisma.whatsAppMessage.update({
      where: { id: message.id },
      data: {
        command: parsed.command,
        commandData: parsed as any,
        processed: false
      }
    });

    // Process command using WhatsAppService
    const whatsappService = new WhatsAppService();
    await whatsappService.processCommand(parsed, profile, message);
  } catch (error) {
    logger.error('Error processing command:', error);
  }
}

/**
 * Process location message
 */
async function processLocation(
  location: { lat: number; lng: number; name?: string },
  _message: any,
  _profile: any
): Promise<void> {
  // Implementation for handling location
  logger.info('Processing location:', location);
  // Link location to last trial or create new trial with location
}

/**
 * Process media message
 */
async function processMedia(
  mediaId: string,
  mediaType: string,
  _message: any,
  _profile: any
): Promise<void> {
  // Download media from WhatsApp API
  // Save to S3 or local storage
  // Link to trial
  logger.info('Processing media:', { mediaId, mediaType });
}

/**
 * Find user profile by phone number
 */
async function findUserByPhoneNumber(phoneNumber: string): Promise<any> {
  // Normalize phone number (remove +, spaces, etc.)
  const normalizedPhone = phoneNumber.replace(/[^\d]/g, '');

  // In a real implementation, you'd have a phone number field in profiles
  // For now, we search by email or use a mapping table
  // This is a placeholder - you'll need to implement based on your user model
  logger.info(`Looking up user by phone: ${normalizedPhone}`);
  
  return await prisma.profile.findFirst({
    where: {
      // You'll need to add phone number to profile or create a mapping
      // For now, returning null will be handled by the caller
    }
  });
}

