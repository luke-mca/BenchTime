import express from 'express';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { labsRouter } from './routes/labs.js';
import { AppError } from './errors.js';
import { config } from './config.js';

//Setting up endpoint rate limitng. 

const FIFTEEN_MINUTES = 15 * 60 * 1000;

//Browser tests send every request from one IP, so the test server gets much higher limits.
const defaultRateLimits =
  config.env === 'test'
    ? {
        api: { windowMs: FIFTEEN_MINUTES, limit: 100_000 },
        auth: { windowMs: FIFTEEN_MINUTES, limit: 10_000 },
      }
    : {
        api: { windowMs: FIFTEEN_MINUTES, limit: config.apiRateLimit ?? 300 },
        auth: { windowMs: FIFTEEN_MINUTES, limit: 10 },
      };

function createLimiter({ windowMs, limit }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later.' } });
    },
  });
}

//Builds the Express app. Keeping it separate from server.js for testing.
export function createApp({ rateLimits = defaultRateLimits } = {}) {
  const app = express();

  //Render puts one proxy in front of the app. Trusting it makes req.ip the real client IP
  //(from X-Forwarded-For) so each user gets their own rate limit bucket instead of sharing one.
  app.set('trust proxy', 1);

  app.use(express.json());
  app.use(cookieParser());

  app.use('/api', createLimiter(rateLimits.api));
  app.use('/api/auth/login', createLimiter(rateLimits.auth));
  app.use('/api/auth/register', createLimiter(rateLimits.auth));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/labs', labsRouter);

  app.use('/api', (req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No such endpoint.' } });
  });

  app.use(errorHandler);

  return app;
}

//Turns every error into { error: { code, message } }. Unexpected errors are logged
//but never sent to the client db details stay on the server. 
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }

  //Malformed JSON bodies from express.json().
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Request body is not valid JSON.' } });
  }

  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our end.' } });
}
