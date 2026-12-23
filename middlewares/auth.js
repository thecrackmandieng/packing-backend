const jwt = require('jsonwebtoken');

// Partagé par les routes HTTP et la connexion Socket.IO
const verifyToken = (token) => jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Authentification requise' });
  }

  try {
    req.user = verifyToken(token);
  } catch {
    return res.status(401).json({ error: 'Session invalide ou expirée' });
  }
  next();
}

// À placer après authenticate
function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Accès réservé aux administrateurs' });
  }
  next();
}

// Les capteurs n'ont pas de compte utilisateur : ils envoient une clé partagée
function requireSensorKey(req, res, next) {
  if (!process.env.SENSOR_KEY || req.headers['x-sensor-key'] !== process.env.SENSOR_KEY) {
    return res.status(401).json({ error: 'Clé de capteur invalide' });
  }
  next();
}

module.exports = { verifyToken, authenticate, requireAdmin, requireSensorKey };
