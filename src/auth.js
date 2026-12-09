import { createHash, timingSafeEqual } from 'node:crypto';
import { messagePage } from './views.js';

const digest = (text) => createHash('sha256').update(text).digest();
const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;

// Admin is locked unless a password is set, or a reverse proxy is declared to handle the login.
export function adminGuard({ password, proxy }) {
  const failures = new Map(); // address -> { count, until }

  return (req, res, next) => {
    if (!password) {
      if (proxy) return next();
      return res.status(403).send(messagePage(
        'Admin är låst. Sätt ADMIN_PASSWORD, eller ADMIN_AUTH=proxy om din reverse proxy sköter inloggningen.'));
    }

    const entry = failures.get(req.ip);
    const recent = entry && entry.until > Date.now() ? entry : null;
    if (recent && recent.count >= MAX_FAILURES) {
      return res.status(429).send(messagePage('För många försök. Vänta en kvart.'));
    }

    // HTTP Basic: the user name is ignored, only the password counts.
    const [scheme, encoded] = (req.get('authorization') ?? '').split(' ');
    if (scheme?.toLowerCase() === 'basic' && encoded) {
      const decoded = Buffer.from(encoded, 'base64').toString();
      const given = decoded.slice(decoded.indexOf(':') + 1);
      if (timingSafeEqual(digest(given), digest(password))) {
        failures.delete(req.ip);
        return next();
      }
      failures.set(req.ip, { count: (recent?.count ?? 0) + 1, until: Date.now() + WINDOW_MS });
    }
    res.set('WWW-Authenticate', 'Basic realm="BrandCabinet", charset="UTF-8"');
    return res.status(401).send(messagePage('Logga in för att komma åt admin'));
  };
}
