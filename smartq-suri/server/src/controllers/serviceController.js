import { Service } from '../models/Service.js';
import { Organization } from '../models/Organization.js';
import { AppError } from '../utils/AppError.js';
import { ensureOrgScope } from '../middleware/auth.js';

export async function listServices(req, res, next) {
  try {
    const filter = { organizationId: req.params.orgId };
    if (req.query.includeInactive !== 'true') {
      filter.isActive = true;
    }
    const services = await Service.find(filter).sort({ name: 1 });
    res.json({ success: true, data: { services } });
  } catch (err) {
    next(err);
  }
}

export async function createService(req, res, next) {
  try {
    const { orgId } = req.params;
    ensureOrgScope(req, orgId);

    const org = await Organization.findById(orgId);
    if (!org) {
      throw new AppError('Organization not found', 404, 'ORG_NOT_FOUND');
    }

    const service = await Service.create({
      ...req.body,
      organizationId: orgId,
    });

    res.status(201).json({ success: true, data: { service } });
  } catch (err) {
    next(err);
  }
}

export async function updateService(req, res, next) {
  try {
    const service = await Service.findById(req.params.serviceId);
    if (!service) {
      throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
    }
    ensureOrgScope(req, service.organizationId);

    Object.assign(service, req.body);
    await service.save();

    res.json({ success: true, data: { service } });
  } catch (err) {
    next(err);
  }
}

export async function deleteService(req, res, next) {
  try {
    const service = await Service.findById(req.params.serviceId);
    if (!service) {
      throw new AppError('Service not found', 404, 'SERVICE_NOT_FOUND');
    }
    ensureOrgScope(req, service.organizationId);

    service.isActive = false;
    await service.save();

    res.json({ success: true, data: { service } });
  } catch (err) {
    next(err);
  }
}
