import mongoose from 'mongoose';
import { Appointment } from '../models/Appointment.js';
import { QueueEntry } from '../models/QueueEntry.js';
import { Counter } from '../models/Counter.js';
import { getTodayDateKey } from '../utils/dateUtils.js';

export async function getOrganizationAnalytics(organizationId) {
  const orgObjectId = new mongoose.Types.ObjectId(organizationId);
  const today = getTodayDateKey();

  const [
    queueStats,
    todayTotalTokens,
    waitTimeStats,
    appointmentStats,
    dailyQueueVolume,
    serviceBreakdown,
    priorityStats,
    activeCounters,
  ] = await Promise.all([
    QueueEntry.aggregate([
      { $match: { organizationId: orgObjectId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    QueueEntry.countDocuments({ organizationId: orgObjectId, dateKey: today }),
    QueueEntry.aggregate([
      {
        $match: {
          organizationId: orgObjectId,
          status: 'completed',
          startedAt: { $ne: null },
          joinedAt: { $ne: null },
        },
      },
      {
        $project: {
          waitMs: { $subtract: ['$startedAt', '$joinedAt'] },
          serviceMs: {
            $cond: [
              { $and: [{ $ne: ['$completedAt', null] }, { $ne: ['$startedAt', null] }] },
              { $subtract: ['$completedAt', '$startedAt'] },
              null,
            ],
          },
        },
      },
      {
        $group: {
          _id: null,
          avgWaitMs: { $avg: '$waitMs' },
          avgServiceMs: { $avg: '$serviceMs' },
        },
      },
    ]),
    Appointment.aggregate([
      { $match: { organizationId: orgObjectId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    QueueEntry.aggregate([
      { $match: { organizationId: orgObjectId } },
      { $group: { _id: '$dateKey', count: { $sum: 1 } } },
      { $sort: { _id: -1 } },
      { $limit: 7 },
    ]),
    QueueEntry.aggregate([
      { $match: { organizationId: orgObjectId } },
      {
        $lookup: {
          from: 'services',
          localField: 'serviceId',
          foreignField: '_id',
          as: 'service',
        },
      },
      { $unwind: { path: '$service', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: '$serviceId',
          serviceName: { $first: '$service.name' },
          serviceCode: { $first: '$service.code' },
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
          waiting: {
            $sum: { $cond: [{ $in: ['$status', ['waiting', 're-queued']] }, 1, 0] },
          },
        },
      },
    ]),
    QueueEntry.aggregate([
      { $match: { organizationId: orgObjectId } },
      { $group: { _id: '$triagePriority', count: { $sum: 1 } } },
    ]),
    Counter.countDocuments({ organizationId: orgObjectId, status: { $in: ['open', 'busy'] } }),
  ]);

  const queueCounts = Object.fromEntries(queueStats.map((s) => [s._id, s.count]));
  const apptCounts = Object.fromEntries(appointmentStats.map((s) => [s._id, s.count]));
  const priorityBreakdown = Object.fromEntries(priorityStats.map((p) => [p._id || 'walk-in', p.count]));

  const totalAppointments = Object.values(apptCounts).reduce((a, b) => a + b, 0);
  const noShows = apptCounts['no-show'] || 0;
  const completedAppts = apptCounts.completed || 0;
  const noShowRate = totalAppointments > 0 ? Number(((noShows / totalAppointments) * 100).toFixed(1)) : 0;
  const completionRate =
    totalAppointments > 0 ? Number(((completedAppts / totalAppointments) * 100).toFixed(1)) : 0;

  const avgWaitMinutes = waitTimeStats[0]?.avgWaitMs
    ? Number((waitTimeStats[0].avgWaitMs / 60000).toFixed(1))
    : 0;
  const avgConsultationMinutes = waitTimeStats[0]?.avgServiceMs
    ? Number((waitTimeStats[0].avgServiceMs / 60000).toFixed(1))
    : 0;

  return {
    today,
    kpis: {
      totalPatientsToday: todayTotalTokens,
      totalServed: queueCounts.completed || 0,
      currentlyWaiting:
        (queueCounts.waiting || 0) + (queueCounts['re-queued'] || 0) + (queueCounts.called || 0),
      currentlyServing: queueCounts['in-consultation'] || 0,
      skippedCount: queueCounts.skipped || 0,
      avgWaitMinutes,
      avgConsultationMinutes,
      totalAppointments,
      noShowRate,
      completionRate,
      activeCounters,
    },
    queueByStatus: queueCounts,
    appointmentsByStatus: apptCounts,
    priorityBreakdown,
    dailyVolume: dailyQueueVolume.reverse(),
    serviceBreakdown,
  };
}
