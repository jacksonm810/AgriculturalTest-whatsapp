import { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import prisma from '../config/database';
import { logger } from '../utils/logger';

// Ensure environment variables are loaded before creating Supabase client
dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl) {
  throw new Error('SUPABASE_URL is required (set it in your .env file).');
}
if (!supabaseAnonKey) {
  throw new Error(
    'Supabase anon key is required. Set SUPABASE_ANON_KEY or SUPABASE_PUBLISHABLE_KEY in your .env file.'
  );
}
if (!supabaseServiceKey) {
  throw new Error(
    'Supabase service key is required. Set SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SERVICE_KEY in your .env file.'
  );
}

// Use anon key for verifying user tokens (getUser)
const supabase = createClient(supabaseUrl, supabaseAnonKey);
// Use service role key for admin operations (bypassing RLS)
// Exported for use in other modules that need admin access
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    userId: string; // Supabase auth user ID
  };
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'No token provided'
      });
      return;
    }

    const token = authHeader.substring(7);

    if (!token || token.trim() === '') {
      logger.error('Empty token provided');
      res.status(401).json({
        error: 'Unauthorized',
        message: 'No token provided'
      });
      return;
    }

    // Verify token with Supabase using anon key
    // getUser(token) verifies the JWT token and returns the user
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      logger.error('Token verification failed:', {
        error: error?.message || 'Unknown error',
        errorCode: error?.status,
        tokenLength: token.length
      });
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid or expired token'
      });
      return;
    }

    // Get user profile from database, or create it if it doesn't exist
    let profile = await prisma.profile.findUnique({
      where: { userId: user.id }
    });

    if (!profile) {
      // Profile doesn't exist in MySQL, create it
      // This happens when user was created in Supabase but profile wasn't synced to MySQL
      logger.info(`Creating profile for user ${user.id} (${user.email})`);
      
      try {
        profile = await prisma.profile.create({
          data: {
            userId: user.id,
            email: user.email || '',
            nome: (user.user_metadata?.nome as string) || user.email?.split('@')[0] || 'Usuário',
            avatarUrl: user.user_metadata?.avatar_url || null,
          }
        });
        
        // Also create default role for the user
        await prisma.userRole.create({
          data: {
            userId: user.id,
            role: 'produtor', // Default role
          }
        }).catch((err) => {
          // Ignore if role already exists
          logger.warn(`Could not create default role for user ${user.id}:`, err);
        });
        
        logger.info(`Profile created successfully for user ${user.id}`);
      } catch (createError: any) {
        logger.error('Failed to create profile:', createError);
        // If creation fails, still return 404 to maintain security
        res.status(404).json({
        error: 'Not Found',
          message: 'User profile not found and could not be created'
      });
        return;
      }
    }

    // Attach user to request
    req.user = {
      id: profile.id,
      email: profile.email,
      userId: user.id
    };

    next();
  } catch (error: any) {
    logger.error('Authentication error:', error);
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Failed to authenticate'
    });
    return;
  }
};

// Middleware to check if user owns the resource
export const authorizeResource = (_resourceUserIdField: string = 'userId') => {
  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          error: 'Unauthorized',
          message: 'User not authenticated'
        });
        return;
      }

      // For routes with :id parameter, check ownership
      const resourceId = req.params.id;
      if (resourceId) {
        // This will be implemented per route as needed
        // For now, we'll check in individual route handlers
      }

      next();
    } catch (error: any) {
      logger.error('Authorization error:', error);
      res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied'
      });
      return;
    }
  };
};

