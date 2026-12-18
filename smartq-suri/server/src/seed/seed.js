import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Organization } from '../models/Organization.js';
import { Service } from '../models/Service.js';
import { Counter } from '../models/Counter.js';
import { Appointment } from '../models/Appointment.js';
import { QueueEntry, TRIAGE_PRIORITY_WEIGHTS } from '../models/QueueEntry.js';
import { DailySequence } from '../models/DailySequence.js';
import { getTodayDateKey } from '../utils/dateUtils.js';

export async function seedDatabase() {
  await Promise.all([
    User.deleteMany({}),
    Organization.deleteMany({}),
    Service.deleteMany({}),
    Counter.deleteMany({}),
    Appointment.deleteMany({}),
    QueueEntry.deleteMany({}),
    DailySequence.deleteMany({}),
  ]);

  const hospital = await Organization.create({
    name: 'Apex Care General Hospital',
    slug: 'apex-care-hospital',
    joinCode: 'ACGH01',
    branchCode: 'ACGH-MAIN',
    category: 'Multi-Specialty Hospital',
    description: '24/7 Emergency, Outpatient Consultation, Cardiology, Orthopedics, and Diagnostic Lab.',
    address: '420 Medical Center Blvd, Downtown Campus',
    contactPhone: '+1-555-0190',
    emergencyHelpline: '+1-800-555-0911',
    timezone: 'UTC',
    operatingHours: {
      mon: { isOpen: true, open: '08:00', close: '20:00' },
      tue: { isOpen: true, open: '08:00', close: '20:00' },
      wed: { isOpen: true, open: '08:00', close: '20:00' },
      thu: { isOpen: true, open: '08:00', close: '20:00' },
      fri: { isOpen: true, open: '08:00', close: '19:00' },
      sat: { isOpen: true, open: '09:00', close: '15:00' },
      sun: { isOpen: true, open: '09:00', close: '13:00' },
    },
    settings: {
      slotDurationMinutes: 15,
      maxAdvanceBookingDays: 30,
      allowWalkIns: true,
      autoConfirmAppointments: true,
    },
  });

  const [genDept, cardDept, orthDept, labDept, pedDept] = await Service.create([
    {
      organizationId: hospital._id,
      name: 'General Medicine',
      code: 'GEN',
      description: 'Primary care OPD consultation, fever clinic, and chronic care.',
      durationMinutes: 15,
      avgConsultationMinutes: 15,
      avgServiceTimeSec: 900,
      maxDailyCapacity: 120,
      fee: 40,
    },
    {
      organizationId: hospital._id,
      name: 'Cardiology',
      code: 'CARD',
      description: 'Cardiac consultation, ECG review, and hypertension management.',
      durationMinutes: 20,
      avgConsultationMinutes: 20,
      avgServiceTimeSec: 1200,
      maxDailyCapacity: 60,
      fee: 85,
    },
    {
      organizationId: hospital._id,
      name: 'Orthopedics',
      code: 'ORTH',
      description: 'Bone, joint, sports injury, and fracture follow-up OPD.',
      durationMinutes: 20,
      avgConsultationMinutes: 20,
      avgServiceTimeSec: 1200,
      maxDailyCapacity: 60,
      fee: 75,
    },
    {
      organizationId: hospital._id,
      name: 'Diagnostics & Lab',
      code: 'LAB',
      description: 'Blood panels, X-ray check-in, and rapid pathology collection.',
      durationMinutes: 10,
      avgConsultationMinutes: 10,
      avgServiceTimeSec: 600,
      maxDailyCapacity: 180,
      fee: 30,
    },
    {
      organizationId: hospital._id,
      name: 'Pediatrics',
      code: 'PED',
      description: 'Child wellness, immunizations, and pediatric OPD.',
      durationMinutes: 15,
      avgConsultationMinutes: 15,
      avgServiceTimeSec: 900,
      maxDailyCapacity: 80,
      fee: 50,
    },
  ]);

  const adminUser = await User.create({
    name: 'Dr. Elena Vance',
    email: 'admin@apexcare.org',
    passwordHash: 'Admin123!',
    role: 'admin',
    organizationId: hospital._id,
    phone: '+1-555-0101',
    specialization: 'Medical Director & Orthopedics',
    departmentId: orthDept._id,
  });

  const [docChen, docNair, receptionist] = await User.create([
    {
      name: 'Dr. Marcus Chen',
      email: 'doctor.chen@apexcare.org',
      passwordHash: 'Staff123!',
      role: 'staff',
      organizationId: hospital._id,
      phone: '+1-555-0102',
      specialization: 'General Physician',
      departmentId: genDept._id,
      availabilityStatus: 'available',
    },
    {
      name: 'Dr. Priya Nair',
      email: 'doctor.nair@apexcare.org',
      passwordHash: 'Staff123!',
      role: 'staff',
      organizationId: hospital._id,
      phone: '+1-555-0103',
      specialization: 'Consultant Cardiologist',
      departmentId: cardDept._id,
      availabilityStatus: 'available',
    },
    {
      name: 'Jordan Rivera',
      email: 'reception@apexcare.org',
      passwordHash: 'Staff123!',
      role: 'staff',
      organizationId: hospital._id,
      phone: '+1-555-0104',
      specialization: 'OPD Triage & Reception',
      departmentId: labDept._id,
      availabilityStatus: 'available',
    },
  ]);

  const [patient1, patient2, patient3, patient4, patient5] = await User.create([
    {
      name: 'Alex Morgan',
      email: 'patient1@example.com',
      passwordHash: 'Patient123!',
      role: 'customer',
      phone: '+1-555-0301',
      age: 34,
      gender: 'male',
      bloodGroup: 'O+',
    },
    {
      name: 'Samira Patel',
      email: 'patient2@example.com',
      passwordHash: 'Patient123!',
      role: 'customer',
      phone: '+1-555-0302',
      age: 68,
      gender: 'female',
      bloodGroup: 'A+',
    },
    {
      name: 'Daniel Brooks',
      email: 'patient3@example.com',
      passwordHash: 'Patient123!',
      role: 'customer',
      phone: '+1-555-0303',
      age: 45,
      gender: 'male',
      bloodGroup: 'B+',
    },
    {
      name: 'Maya Lin',
      email: 'patient4@example.com',
      passwordHash: 'Patient123!',
      role: 'customer',
      phone: '+1-555-0304',
      age: 29,
      gender: 'female',
      bloodGroup: 'AB+',
    },
    {
      name: 'Carlos Mendez',
      email: 'patient5@example.com',
      passwordHash: 'Patient123!',
      role: 'customer',
      phone: '+1-555-0305',
      age: 52,
      gender: 'male',
      bloodGroup: 'O-',
    },
  ]);

  const [room1, room2, room3, room4] = await Counter.create([
    {
      organizationId: hospital._id,
      name: 'OPD-101 General Medicine',
      roomNumber: 'OPD-101',
      number: 1,
      departmentId: genDept._id,
      assignedStaffId: docChen._id,
      serviceIds: [genDept._id, pedDept._id],
      status: 'open',
    },
    {
      organizationId: hospital._id,
      name: 'OPD-102 Cardiology',
      roomNumber: 'OPD-102',
      number: 2,
      departmentId: cardDept._id,
      assignedStaffId: docNair._id,
      serviceIds: [cardDept._id],
      status: 'busy',
    },
    {
      organizationId: hospital._id,
      name: 'OPD-201 Orthopedics',
      roomNumber: 'OPD-201',
      number: 3,
      departmentId: orthDept._id,
      assignedStaffId: adminUser._id,
      serviceIds: [orthDept._id],
      status: 'open',
    },
    {
      organizationId: hospital._id,
      name: 'LAB-01 Diagnostics Desk',
      roomNumber: 'LAB-01',
      number: 4,
      departmentId: labDept._id,
      assignedStaffId: receptionist._id,
      serviceIds: [labDept._id],
      status: 'open',
    },
  ]);

  const today = getTodayDateKey();

  const [appt1, appt2] = await Appointment.create([
    {
      organizationId: hospital._id,
      serviceId: genDept._id,
      customerId: patient1._id,
      assignedStaffId: docChen._id,
      scheduledDate: today,
      startTime: '10:00',
      endTime: '10:15',
      visitType: 'new-visit',
      status: 'booked',
      notes: 'Persistent cough and mild fever for 3 days',
    },
    {
      organizationId: hospital._id,
      serviceId: cardDept._id,
      customerId: patient2._id,
      assignedStaffId: docNair._id,
      scheduledDate: today,
      startTime: '11:00',
      endTime: '11:20',
      visitType: 'follow-up',
      status: 'booked',
      notes: 'Blood pressure follow-up & ECG review',
    },
    {
      organizationId: hospital._id,
      serviceId: orthDept._id,
      customerId: patient3._id,
      assignedStaffId: adminUser._id,
      scheduledDate: today,
      startTime: '14:00',
      endTime: '14:20',
      visitType: 'new-visit',
      status: 'booked',
      notes: 'Right knee pain after running',
    },
  ]);

  await DailySequence.create([
    { key: `${hospital._id}:${genDept._id}:${today}`, seq: 3 },
    { key: `${hospital._id}:${cardDept._id}:${today}`, seq: 1 },
    { key: `${hospital._id}:${labDept._id}:${today}`, seq: 1 },
  ]);

  const now = new Date();
  const [, , cardEntry] = await QueueEntry.create([
    {
      organizationId: hospital._id,
      serviceId: genDept._id,
      counterId: room1._id,
      customerId: patient4._id,
      dateKey: today,
      sequenceNumber: 1,
      tokenNumber: 'GEN-001',
      triagePriority: 'walk-in',
      priority: TRIAGE_PRIORITY_WEIGHTS['walk-in'],
      status: 'completed',
      joinedAt: new Date(now.getTime() - 35 * 60000),
      calledAt: new Date(now.getTime() - 28 * 60000),
      startedAt: new Date(now.getTime() - 26 * 60000),
      completedAt: new Date(now.getTime() - 12 * 60000),
      notes: 'Seasonal allergies',
      doctorPrescriptionNotes: 'Cetirizine 10mg once daily for 5 days. Follow up if symptoms persist.',
    },
    {
      organizationId: hospital._id,
      serviceId: genDept._id,
      customerId: patient3._id,
      dateKey: today,
      sequenceNumber: 2,
      tokenNumber: 'GEN-002',
      triagePriority: 'walk-in',
      priority: TRIAGE_PRIORITY_WEIGHTS['walk-in'],
      status: 'waiting',
      estimatedWaitMinutes: 15,
      joinedAt: new Date(now.getTime() - 10 * 60000),
      notes: 'General wellness check',
    },
    {
      organizationId: hospital._id,
      serviceId: cardDept._id,
      counterId: room2._id,
      customerId: patient5._id,
      dateKey: today,
      sequenceNumber: 1,
      tokenNumber: 'CARD-001',
      triagePriority: 'emergency',
      priority: TRIAGE_PRIORITY_WEIGHTS.emergency,
      status: 'in-consultation',
      joinedAt: new Date(now.getTime() - 14 * 60000),
      calledAt: new Date(now.getTime() - 9 * 60000),
      startedAt: new Date(now.getTime() - 8 * 60000),
      notes: 'Chest tightness — triage priority',
    },
    {
      organizationId: hospital._id,
      serviceId: genDept._id,
      customerId: patient2._id,
      dateKey: today,
      sequenceNumber: 3,
      tokenNumber: 'GEN-003',
      triagePriority: 'priority',
      priority: TRIAGE_PRIORITY_WEIGHTS.priority,
      status: 'waiting',
      estimatedWaitMinutes: 0,
      joinedAt: new Date(now.getTime() - 4 * 60000),
      notes: 'Senior citizen priority check-in',
    },
    {
      organizationId: hospital._id,
      serviceId: labDept._id,
      customerId: patient4._id,
      dateKey: today,
      sequenceNumber: 1,
      tokenNumber: 'LAB-001',
      triagePriority: 'walk-in',
      priority: TRIAGE_PRIORITY_WEIGHTS['walk-in'],
      status: 'waiting',
      estimatedWaitMinutes: 0,
      joinedAt: new Date(now.getTime() - 3 * 60000),
      notes: 'CBC blood panel',
    },
  ]);

  room2.currentQueueEntryId = cardEntry._id;
  await room2.save();

  return {
    hospital,
    org1: hospital,
    departments: { genDept, cardDept, orthDept, labDept, pedDept },
    rooms: { room1, room2, room3, room4 },
    adminUser,
    staff: { docChen, docNair, receptionist },
    patients: { patient1, patient2, patient3, patient4, patient5 },
    appointments: { appt1, appt2 },
  };
}

const isDirectRun = process.argv[1]?.endsWith('seed.js');
if (isDirectRun) {
  connectDB(env.mongoUri)
    .then(async () => {
      await seedDatabase();
      console.log('\n[Seed] Apex Care General Hospital seeded successfully!');
      console.log('--- Demo Login Credentials ---');
      console.log('Admin:        admin@apexcare.org       / Admin123!');
      console.log('Doctor (GEN): doctor.chen@apexcare.org / Staff123!');
      console.log('Doctor (CRD): doctor.nair@apexcare.org / Staff123!');
      console.log('Reception:    reception@apexcare.org   / Staff123!');
      console.log('Patients:     patient1@example.com .. patient5@example.com / Patient123!\n');
      await disconnectDB();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seed Error]', err);
      process.exit(1);
    });
}
