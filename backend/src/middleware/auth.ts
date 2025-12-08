import { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import { createClient } from '@supabase/supabase-js';
import prisma from '../config/database';
import { logger } from '../utils/logger';

// Ensure environment variables are loaded before creating Supabase client
dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;
const supabaseJwtSecret = process.env.SUPABASE_JWT_SECRET;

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

// Use service role key for admin operations (bypassing RLS)
// Exported for use in other modules that need admin access
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

// Simple in-memory cache for verified users (avoids repeated Supabase calls)
const userCache = new Map<string, { user: any; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function getCachedUser(userId: string): any | null {
  const cached = userCache.get(userId);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.user;
  }
  userCache.delete(userId);
  return null;
}

function setCachedUser(userId: string, user: any): void {
  userCache.set(userId, { user, timestamp: Date.now() });
}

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

    let userId: string;
    let userEmail: string;
    let userMetadata: any = {};

    // First try local JWT verification (fast, no network)
    if (supabaseJwtSecret) {
      try {
        const decoded = jwt.verify(token, supabaseJwtSecret) as any;
        userId = decoded.sub;
        userEmail = decoded.email || '';
        userMetadata = decoded.user_metadata || {};
        
        logger.debug('Token verified locally for user:', userId);
      } catch (jwtError: any) {
        logger.warn('Local JWT verification failed:', jwtError.message);
        res.status(401).json({
          error: 'Unauthorized',
          message: 'Invalid or expired token'
        });
        return;
      }
    } else {
      // Fallback: Verify with Supabase (slower, requires network)
      logger.warn('SUPABASE_JWT_SECRET not set, using remote verification (slower)');
      
      const supabase = createClient(supabaseUrl!, supabaseAnonKey!);
      
      try {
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

        userId = user.id;
        userEmail = user.email || '';
        userMetadata = user.user_metadata || {};
      } catch (fetchError: any) {
        logger.error('Supabase verification error:', fetchError.message);
        res.status(401).json({
          error: 'Unauthorized',
          message: 'Token verification failed due to network error. Please try again.'
        });
        return;
      }
    }

    // Check cache for profile
    let profile = getCachedUser(userId);

    if (!profile) {
      // Get user profile from database, or create it if it doesn't exist
      profile = await prisma.profile.findUnique({
        where: { userId: userId }
      });

      if (!profile) {
        // Profile doesn't exist in MySQL, create it
        logger.info(`Creating profile for user ${userId} (${userEmail})`);
        
        try {
          profile = await prisma.profile.create({
            data: {
              userId: userId,
              email: userEmail,
              nome: (userMetadata?.nome as string) || userEmail?.split('@')[0] || 'Usuário',
              avatarUrl: userMetadata?.avatar_url || null,
            }
          });
          
          // Also create default role for the user
          await prisma.userRole.create({
            data: {
              userId: userId,
              role: 'produtor', // Default role
            }
          }).catch((err) => {
            // Ignore if role already exists
            logger.warn(`Could not create default role for user ${userId}:`, err);
          });
          
          logger.info(`Profile created successfully for user ${userId}`);
        } catch (createError: any) {
          // Check if it's a duplicate error (race condition)
          if (createError.code === 'P2002') {
            profile = await prisma.profile.findUnique({
              where: { userId: userId }
            });
            if (!profile) {
              logger.error('Failed to find profile after duplicate error:', createError);
              res.status(500).json({
                error: 'Internal Error',
                message: 'Failed to retrieve user profile'
              });
              return;
            }
          } else {
            logger.error('Failed to create profile:', createError);
            res.status(500).json({
              error: 'Internal Error',
              message: 'User profile could not be created'
      });
            return;
          }
        }
      }
      
      // Cache the profile
      setCachedUser(userId, profile);
    }

    // Attach user to request
    req.user = {
      id: profile.id,
      email: profile.email,
      userId: userId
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
