import { Router } from 'express';
import {
  handleWebhookVerification,
  handleWebhookMessage
} from '../whatsapp/webhook';

const router = Router();

// GET for webhook verification (Meta / provider setup)
router.get('/', handleWebhookVerification);

// POST for incoming WhatsApp messages
router.post('/', handleWebhookMessage);

export { router as whatsappRoutes };


