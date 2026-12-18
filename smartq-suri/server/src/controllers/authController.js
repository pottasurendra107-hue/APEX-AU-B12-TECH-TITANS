import crypto from 'crypto';
import { User } from '../models/User.js';
import { Organization } from '../models/Organization.js';
import { AppError } from '../utils/AppError.js';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} from '../services/tokenService.js';

async function issueAuthTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = hashToken(refreshToken);
  await user.save();
  return { accessToken, refreshToken };
}

export async function register(req, res, next) {
  try {
    const { name, email, password, phone, age, gender, bloodGroup } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('Email is already registered', 409, 'EMAIL_EXISTS');
    }

    const user = await User.create({
      name,
      email,
      passwordHash: password,
      role: 'customer',
      phone,
      age: age ?? null,
      gender: gender || '',
      bloodGroup: bloodGroup || '',
    });

    const tokens = await issueAuthTokens(user);
    res.status(201).json({
      success: true,
      data: {
        user: user.toJSON(),
        ...tokens,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+passwordHash +refreshTokenHash');
    if (!user || !user.isActive) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const tokens = await issueAuthTokens(user);
    const populatedUser = await User.findById(user._id)
      .populate('organizationId', 'name slug joinCode branchCode')
      .populate('departmentId', 'name code');
    res.json({
      success: true,
      data: {
        user: populatedUser.toJSON(),
        ...tokens,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;
    const payload = verifyRefreshToken(refreshToken);

    const user = await User.findById(payload.sub).select('+refreshTokenHash');
    if (!user || !user.isActive || !user.refreshTokenHash) {
      throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    if (user.refreshTokenHash !== hashToken(refreshToken)) {
      throw new AppError('Refresh token has been revoked', 401, 'INVALID_REFRESH_TOKEN');
    }

    const tokens = await issueAuthTokens(user);
    res.json({
      success: true,
      data: tokens,
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    await User.findByIdAndUpdate(req.user._id, { $set: { refreshTokenHash: null } });
    res.json({ success: true, data: { message: 'Logged out successfully' } });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res, next) {
  try {
    const user = await User.findById(req.user._id)
      .populate('organizationId', 'name slug joinCode branchCode')
      .populate('departmentId', 'name code');
    res.json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}

export async function listPatients(req, res, next) {
  try {
    const search = (req.query.search || '').trim();
    const filter = { role: 'customer', isActive: true };
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { patientId: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ];
    }
    const patients = await User.find(filter).sort({ createdAt: -1 }).limit(30);
    res.json({ success: true, data: { patients } });
  } catch (err) {
    next(err);
  }
}

export async function registerWalkInPatient(req, res, next) {
  try {
    const { name, email, phone, age, gender, bloodGroup } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('A patient with this email already exists', 409, 'EMAIL_EXISTS');
    }
    const tempPassword = crypto.randomBytes(12).toString('hex') + 'A1';
    const patient = await User.create({
      name,
      email,
      passwordHash: tempPassword,
      role: 'customer',
      phone,
      age: age ?? null,
      gender: gender || '',
      bloodGroup: bloodGroup || '',
    });
    res.status(201).json({ success: true, data: { patient: patient.toJSON() } });
  } catch (err) {
    next(err);
  }
}

export async function listOrgStaff(req, res, next) {
  try {
    const orgId = req.user.organizationId || req.query.organizationId;
    if (!orgId) {
      throw new AppError('Organization context required', 400, 'ORG_REQUIRED');
    }
    const staff = await User.find({
      organizationId: orgId,
      role: { $in: ['staff', 'admin'] },
    })
      .populate('departmentId', 'name code')
      .sort({ role: 1, name: 1 });
    res.json({ success: true, data: { staff } });
  } catch (err) {
    next(err);
  }
}

export async function createStaff(req, res, next) {
  try {
    const orgId = req.body.organizationId || req.user.organizationId;
    if (!orgId) {
      throw new AppError('Organization ID is required', 400, 'ORG_REQUIRED');
    }

    if (req.user.organizationId && req.user.organizationId.toString() !== orgId.toString()) {
      throw new AppError('Cannot create staff for another hospital', 403, 'FORBIDDEN');
    }

    const org = await Organization.findById(orgId);
    if (!org) {
      throw new AppError('Hospital not found', 404, 'ORG_NOT_FOUND');
    }

    const { name, email, password, role, phone, specialization, departmentId } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('Email is already registered', 409, 'EMAIL_EXISTS');
    }

    const staffUser = await User.create({
      name,
      email,
      passwordHash: password,
      role: role || 'staff',
      organizationId: orgId,
      phone,
      specialization: specialization || '',
      departmentId: departmentId || null,
    });

    const populated = await User.findById(staffUser._id).populate('departmentId', 'name code');
    res.status(201).json({ success: true, data: { user: populated } });
  } catch (err) {
    next(err);
  }
}

export async function updateStaff(req, res, next) {
  try {
    const staff = await User.findById(req.params.id);
    if (!staff || staff.role === 'customer') {
      throw new AppError('Staff member not found', 404, 'STAFF_NOT_FOUND');
    }
    if (
      req.user.organizationId &&
      staff.organizationId?.toString() !== req.user.organizationId.toString()
    ) {
      throw new AppError('Access denied for another hospital', 403, 'FORBIDDEN');
    }

    const { name, role, phone, specialization, departmentId, availabilityStatus, isActive } = req.body;
    if (name !== undefined) staff.name = name;
    if (role !== undefined) staff.role = role;
    if (phone !== undefined) staff.phone = phone;
    if (specialization !== undefined) staff.specialization = specialization;
    if (departmentId !== undefined) staff.departmentId = departmentId || null;
    if (availabilityStatus !== undefined) staff.availabilityStatus = availabilityStatus;
    if (isActive !== undefined) staff.isActive = isActive;

    await staff.save();
    const populated = await User.findById(staff._id).populate('departmentId', 'name code');
    res.json({ success: true, data: { user: populated } });
  } catch (err) {
    next(err);
  }
}
