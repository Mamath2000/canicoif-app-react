const crypto = require('crypto');
const Session = require('../models/Session');
const TrustedDevice = require('../models/TrustedDevice');
const Passkey = require('../models/Passkey');
const GlobalSettings = require('../models/GlobalSettings');

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const DURATIONS = { full: 12 * 60 * MINUTE, totp: 10 * MINUTE, trust: 10 * MINUTE, reset: 15 * MINUTE, enroll: 15 * MINUTE };

// Cookies need HTTPS (or localhost). COOKIE_SECURE=false: development over plain HTTP only.
const secure = process.env.COOKIE_SECURE !== 'false';
const prefix = secure ? '__Host-' : '';
const SESSION_COOKIE = `${prefix}canicoif`;
const DEVICE_COOKIE = `${prefix}canicoif-device`;
const COOKIE_OPTIONS = { httpOnly: true, secure, sameSite: 'strict', path: '/' };

const digest = (token) => crypto.createHash('sha256').update(token).digest('base64url');
const newToken = () => crypto.randomBytes(32).toString('base64url');

function readCookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [key, value] = part.trim().split('=');
    if (key === name) return value;
  }
  return undefined;
}

// Short readable name, e.g. "Chrome sur Android"
function deviceName(req) {
  const ua = req.get('user-agent') || '';
  const find = (list) => list.find(([, pattern]) => pattern.test(ua))?.[0];
  const browser = find([['Edge', /Edg/], ['Firefox', /Firefox/], ['Samsung Internet', /SamsungBrowser/], ['Chrome', /Chrome/], ['Safari', /Safari/]]);
  const system = find([['Android', /Android/], ['iPhone', /iPhone/], ['iPad', /iPad/], ['Windows', /Windows/], ['Mac', /Macintosh/], ['Linux', /Linux/]]);
  return [browser || 'Navigateur inconnu', system].filter(Boolean).join(' sur ');
}

// Opens a session, always with a new token: the one of the previous step stops working
async function openSession(req, res, user, stage) {
  await closeSession(req);
  const token = newToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + DURATIONS[stage]);
  await Session.create({
    tokenHash: digest(token), userId: user._id, stage, createdAt: now, lastSeenAt: now, expiresAt, ip: req.ip, device: deviceName(req),
  });
  res.cookie(SESSION_COOKIE, token, { ...COOKIE_OPTIONS, expires: expiresAt });
}

async function findSession(req) {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  const now = new Date();
  const session = await Session.findOne({ tokenHash: digest(token), expiresAt: { $gt: now } }).lean();
  if (session && now - session.lastSeenAt > 5 * MINUTE) await Session.updateOne({ _id: session._id }, { lastSeenAt: now });
  return session;
}

async function closeSession(req, res) {
  const token = readCookie(req, SESSION_COOKIE);
  if (token) await Session.deleteOne({ tokenHash: digest(token) });
  res?.clearCookie(SESSION_COOKIE, COOKIE_OPTIONS);
}

async function trustDevice(req, res, user) {
  const { trustedDeviceDays } = await GlobalSettings.read();
  const token = newToken();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + trustedDeviceDays * DAY);
  await TrustedDevice.create({ tokenHash: digest(token), userId: user._id, createdAt: now, lastUsedAt: now, expiresAt, device: deviceName(req) });
  res.cookie(DEVICE_COOKIE, token, { ...COOKIE_OPTIONS, expires: expiresAt });
}

// Trusted devices still valid: a shorter duration set later applies to the existing ones too
async function validDevices(userId, filter = {}) {
  const { trustedDeviceDays } = await GlobalSettings.read();
  const now = Date.now();
  return TrustedDevice.find({
    ...filter, userId, expiresAt: { $gt: new Date(now) }, createdAt: { $gt: new Date(now - trustedDeviceDays * DAY) },
  }).sort({ lastUsedAt: -1 }).lean();
}

async function isTrustedDevice(req, user) {
  const token = readCookie(req, DEVICE_COOKIE);
  if (!token) return false;
  const [device] = await validDevices(user._id, { tokenHash: digest(token) });
  if (!device) return false;
  await TrustedDevice.updateOne({ _id: device._id }, { lastUsedAt: new Date() });
  return true;
}

// Ends the access of an account. except: session kept open (the one of the current request).
async function revokeAccess(userId, { except, devices = true, passkeys = false } = {}) {
  await Promise.all([
    Session.deleteMany({ userId, ...(except ? { _id: { $ne: except } } : {}) }),
    devices && TrustedDevice.deleteMany({ userId }),
    passkeys && Passkey.deleteMany({ userId }),
  ]);
}

module.exports = { openSession, findSession, closeSession, trustDevice, validDevices, isTrustedDevice, revokeAccess };
