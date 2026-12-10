const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const userModel = require('../models/userModel');
const donorModel = require('../models/donorModel');
const hospitalModel = require('../models/hospitalModel');
const { getJwtSecret } = require('../middleware/authMiddleware');
const { isValidEmail, isValidBloodGroup, isValidCoordinates } = require('../middleware/validators');

const PUBLIC_REGISTER_ROLES = ['DONOR', 'PATIENT', 'HOSPITAL', 'ADMIN'];

function signUserToken(user) {
  return jwt.sign(
    {
      userId: user.user_id,
      role: user.role,
      name: user.name,
      email: user.email
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

async function register(req, res, next) {
  try {
    const {
      name,
      email,
      password,
      phone,
      role = 'PATIENT',
      bloodGroup,
      latitude,
      longitude,
      lastDonationDate,
      hospitalName,
      address
    } = req.body;

    const normalizedRole = String(role).trim().toUpperCase();
    if (!PUBLIC_REGISTER_ROLES.includes(normalizedRole)) {
      return res.status(400).json({
        error: 'Role must be DONOR, PATIENT, HOSPITAL, or ADMIN'
      });
    }

    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    if (normalizedRole !== 'ADMIN' && (!phone || String(phone).trim().length < 7)) {
      return res.status(400).json({ error: 'Valid phone number is required' });
    }

    if (
      normalizedRole === 'ADMIN' &&
      process.env.ADMIN_REGISTRATION_CODE &&
      req.body.adminCode !== process.env.ADMIN_REGISTRATION_CODE
    ) {
      return res.status(403).json({ error: 'Invalid admin registration code' });
    }

    const existing = await userModel.findByEmail(email.trim().toLowerCase());
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    if (normalizedRole === 'DONOR') {
      if (!isValidBloodGroup(bloodGroup)) {
        return res.status(400).json({ error: 'Valid blood group is required for donor registration' });
      }
      if (!isValidCoordinates(latitude, longitude)) {
        return res.status(400).json({ error: 'Valid latitude and longitude are required for donor registration' });
      }
    }

    if (normalizedRole === 'HOSPITAL') {
      if (!hospitalName || !address || !isValidCoordinates(latitude, longitude)) {
        return res.status(400).json({
          error: 'Hospital name, address, latitude, and longitude are required for hospital registration'
        });
      }
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const createdUser = await userModel.createUser({
      name: String(name).trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      phone: phone ? String(phone).trim() : 'N/A',
      role: normalizedRole
    });

    if (normalizedRole === 'DONOR') {
      await donorModel.upsertDonorProfile({
        userId: createdUser.user_id,
        bloodGroup: bloodGroup.trim().toUpperCase(),
        latitude: Number(latitude),
        longitude: Number(longitude),
        availabilityStatus: 'AVAILABLE',
        lastDonationDate: lastDonationDate || null
      });
    } else if (normalizedRole === 'HOSPITAL') {
      await hospitalModel.createHospital({
        userId: createdUser.user_id,
        hospitalName: String(hospitalName).trim(),
        address: String(address).trim(),
        latitude: Number(latitude),
        longitude: Number(longitude),
        contactNumber: String(phone).trim()
      });
    }

    const token = signUserToken(createdUser);
    return res.status(201).json({
      message: 'Registration successful',
      token,
      user: createdUser
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await userModel.findByEmail(email.trim().toLowerCase());
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const passwordMatches = await bcrypt.compare(String(password), user.password);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const safeUser = {
      user_id: user.user_id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      created_at: user.created_at
    };

    const token = signUserToken(safeUser);
    return res.status(200).json({
      message: 'Login successful',
      token,
      user: safeUser
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    const user = await userModel.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const donorProfile = user.role === 'DONOR' ? await donorModel.findByUserId(user.user_id) : null;
    const hospitalProfile = user.role === 'HOSPITAL' ? await hospitalModel.findByUserId(user.user_id) : null;

    return res.status(200).json({
      user,
      donorProfile,
      hospitalProfile
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  me
};
