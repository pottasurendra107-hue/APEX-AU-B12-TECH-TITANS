import { Organization } from '../models/Organization.js';
import { Service } from '../models/Service.js';
import { Counter } from '../models/Counter.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { ensureOrgScope } from '../middleware/auth.js';

export async function listOrganizations(req, res, next) {
  try {
    const filter = {};
    if (req.query.active !== 'false') {
      filter.isActive = true;
    }
    if (req.query.search) {
      filter.$or = [
        { name: { $regex: req.query.search, $options: 'i' } },
        { category: { $regex: req.query.search, $options: 'i' } },
        { joinCode: { $regex: req.query.search, $options: 'i' } },
        { branchCode: { $regex: req.query.search, $options: 'i' } },
      ];
    }

    const organizations = await Organization.find(filter).sort({ name: 1 });
    res.json({ success: true, data: { organizations } });
  } catch (err) {
    next(err);
  }
}

export async function getOrganization(req, res, next) {
  try {
    const { idOrSlug } = req.params;
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(idOrSlug);
    const org = await Organization.findOne(
      isObjectId ? { _id: idOrSlug } : { slug: idOrSlug.toLowerCase() }
    );

    if (!org) {
      throw new AppError('Hospital not found', 404, 'ORG_NOT_FOUND');
    }

    const [services, counters, doctors] = await Promise.all([
      Service.find({ organizationId: org._id, isActive: true }).sort({ name: 1 }),
      Counter.find({ organizationId: org._id, isActive: true })
        .sort({ number: 1 })
        .populate('assignedStaffId', 'name specialization availabilityStatus')
        .populate('serviceIds', 'name code')
        .populate('departmentId', 'name code'),
      User.find({
        organizationId: org._id,
        role: { $in: ['staff', 'admin'] },
        isActive: true,
      })
        .select('name specialization departmentId availabilityStatus role')
        .populate('departmentId', 'name code')
        .sort({ name: 1 }),
    ]);

    res.json({ success: true, data: { organization: org, services, counters, doctors } });
  } catch (err) {
    next(err);
  }
}

export async function listPublicDoctors(req, res, next) {
  try {
    const { orgId } = req.params;
    const filter = {
      organizationId: orgId,
      role: { $in: ['staff', 'admin'] },
      isActive: true,
    };
    if (req.query.departmentId) {
      filter.departmentId = req.query.departmentId;
    }
    const doctors = await User.find(filter)
      .select('name specialization departmentId availabilityStatus role')
      .populate('departmentId', 'name code')
      .sort({ name: 1 });
    res.json({ success: true, data: { doctors } });
  } catch (err) {
    next(err);
  }
}

export async function createOrganization(req, res, next) {
  try {
    const org = await Organization.create(req.body);
    res.status(201).json({ success: true, data: { organization: org } });
  } catch (err) {
    next(err);
  }
}

export async function updateOrganization(req, res, next) {
  try {
    const org = await Organization.findById(req.params.id);
    if (!org) {
      throw new AppError('Hospital not found', 404, 'ORG_NOT_FOUND');
    }
    ensureOrgScope(req, org._id);

    Object.assign(org, req.body);
    await org.save();

    res.json({ success: true, data: { organization: org } });
  } catch (err) {
    next(err);
  }
}

export async function deleteOrganization(req, res, next) {
  try {
    const org = await Organization.findById(req.params.id);
    if (!org) {
      throw new AppError('Hospital not found', 404, 'ORG_NOT_FOUND');
    }
    ensureOrgScope(req, org._id);
    org.isActive = false;
    await org.save();
    res.json({ success: true, data: { organization: org } });
  } catch (err) {
    next(err);
  }
}
