
export type Doctor = {
  id: string;
  name: string;
  specialty: string;
  avatar: string;
  username: string;
};

export type Patient = {
  id: string;
  name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  assignedDoctorId: string;
  lastVisit: string;
  medicalHistory: string;
  avatar: string;
};

export type AppointmentStatus = 'Pending' | 'Completed' | 'Cancelled';

export type Appointment = {
  id: string;
  patientId: string;
  doctorId: string;
  date: string;
  time: string;
  status: AppointmentStatus;
  reason: string;
};

export type PatientReport = {
  id: string;
  patientId: string;
  doctorId: string;
  submittedDate: string;
  title: string;
  details: string;
  attachmentUrl?: string;
};

export type Payment = {
  id: string;
  doctorId: string;
  completedAppointments: number;
  feePerAppointment: number;
  doctorSharePercentage: number;
  totalAmount: number;
  doctorEarnings: number;
  clinicEarnings: number;
  period: string;
};
