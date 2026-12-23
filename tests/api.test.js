// Tests d'intégration : nécessitent un MongoDB (MONGO_URI_TEST, sinon localhost).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const PORT = 3999;
const env = {
  ...process.env,
  PORT,
  MONGO_URI: process.env.MONGO_URI_TEST ?? 'mongodb://localhost:27017/parkingDB_test',
  JWT_SECRET: 'secret-de-test',
  SENSOR_KEY: 'capteur-de-test'
};
const tokens = {};
let server;
let parkingId;

async function call(method, path, { token, body, headers } = {}) {
  const response = await fetch(`http://localhost:${PORT}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...headers },
    body: body && JSON.stringify(body)
  });
  return { status: response.status, data: await response.json() };
}

const slot = (startHour, endHour) => ({
  startTime: new Date(Date.now() + startHour * 3600e3).toISOString(),
  endTime: new Date(Date.now() + endHour * 3600e3).toISOString()
});

before(async () => {
  await mongoose.connect(env.MONGO_URI);
  await mongoose.connection.dropDatabase();

  server = spawn('node', ['server.js'], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (chunk) => String(chunk).includes('MongoDB connecté') && resolve());
    server.once('exit', () => reject(new Error('Le serveur ne démarre pas')));
  });

  for (const name of ['admin', 'awa', 'ibou']) {
    const account = { nom: 'Test', prenom: name, adresse: 'Dakar', email: `${name}@exemple.com`, motDePasse: 'motdepasse' };
    assert.equal((await call('POST', '/auth/register', { body: { ...account, role: 'admin' } })).status, 201);
    if (name === 'admin') await User.updateOne({ email: account.email }, { role: 'admin' });
    const login = await call('POST', '/auth/login', { body: account });
    assert.equal(login.data.role, name === 'admin' ? 'admin' : 'client');
    tokens[name] = login.data.token;
  }

  const parking = await call('POST', '/parking', { token: tokens.admin, body: { name: 'Plateau', location: 'Dakar', capacity: 1 } });
  parkingId = parking.data._id;
});

after(async () => {
  server?.kill();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('refuse un accès sans jeton, avec un jeton falsifié ou expiré', async () => {
  const forged = jwt.sign({ userId: 'x', role: 'admin' }, 'your_jwt_secret');
  const expired = jwt.sign({ userId: 'x', role: 'admin' }, env.JWT_SECRET, { expiresIn: -1 });
  for (const token of [undefined, forged, expired]) {
    assert.equal((await call('GET', '/parking', { token })).status, 401);
  }
});

test('réserve la gestion aux administrateurs', async () => {
  const token = tokens.awa;
  assert.equal((await call('POST', '/parking', { token, body: { name: 'X', location: 'Y', capacity: 1 } })).status, 403);
  assert.equal((await call('DELETE', `/parking/${parkingId}`, { token })).status, 403);
  assert.equal((await call('POST', '/place', { token, body: { name: 'A1', parkingId } })).status, 403);
  assert.equal((await call('GET', '/dashboard/stats', { token })).status, 403);
  assert.equal((await call('GET', '/dashboard/stats', { token: tokens.admin })).status, 200);
});

test('refuse une connexion par opérateur MongoDB', async () => {
  const { status } = await call('POST', '/auth/login', { body: { email: { $ne: null }, motDePasse: 'motdepasse' } });
  assert.notEqual(status, 200);
});

test('exige la clé pour les capteurs', async () => {
  const { data: place } = await call('POST', '/place', { token: tokens.admin, body: { name: 'A1', parkingId } });
  const body = { placeId: place._id, licensePlate: 'DK-1234-A' };
  assert.equal((await call('POST', '/sensor/entry', { body })).status, 401);
  assert.equal((await call('POST', '/sensor/entry', { body, headers: { 'x-sensor-key': env.SENSOR_KEY } })).status, 200);
});

test('réserve, bloque un créneau complet, isole les clients et libère à l’annulation', async () => {
  const available = async () => (await call('GET', '/parking', { token: tokens.awa })).data[0].availableSpots;
  const reserve = (name, times, extra) => call('POST', '/reservation', { token: tokens[name], body: { parkingId, ...times, ...extra } });

  assert.equal(await available(), 1);
  assert.equal((await reserve('awa', slot(2, 1))).status, 400);

  const { status, data: reservation } = await reserve('awa', slot(-1, 2), { user: 'usurpation' });
  assert.equal(status, 201);
  assert.equal(await available(), 0);
  assert.equal((await reserve('ibou', slot(1, 3))).status, 409);
  assert.equal((await reserve('ibou', slot(5, 6))).status, 201);

  assert.equal((await call('GET', '/reservation', { token: tokens.awa })).data.length, 1);
  assert.equal((await call('GET', '/reservation', { token: tokens.admin })).data.length, 2);
  assert.equal((await call('PATCH', `/reservation/${reservation._id}/cancel`, { token: tokens.ibou })).status, 404);
  assert.equal((await call('PATCH', `/reservation/${reservation._id}/cancel`, { token: tokens.awa })).status, 200);
  assert.equal(await available(), 1);
});
