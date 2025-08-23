

export type Doctor = {
  id: string;
  name: string;
  specialization: string;
  profile_image_url: string;
  username: string;
  password?: string;
  email: string;
  phone: string;
  dob: string;
  city: string;
  clinic_name:string;
  clinic_address: string;
  open_time: string;
  close_time: string;
  fees: number;
  rating: number;
  year_of_registration: string;
  availabilities: ('in-person' | 'telemedicine')[];
  availableDays: string[];
};

export type Patient = {
  id: string;
  name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  assignedDoctorId: string;
  lastVisit: string;
  medicalHistory: string;
  profile_image_url: string;
  address: string;
  city: string;
  dob: string;
  email: string;
  phone: string;
  height_feet: number;
  height_inch: number;
  weight: number;
  uid?: string;
};

export type AppointmentStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled' | 'Rejected';

export type Appointment = {
  id: string;
  doctorId: string;
  patientName: string;
  patientContact: string;
  appointmentDate: string;
  appointmentTime?: string;
  status: AppointmentStatus;
  reason?: string;
  // Legacy fields - can be removed later
  patientId?: string;
  date?: string;
  time?: string;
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

export type DoctorPayment = {
    id: string;
    doctorId: string;
    amountPaid: number;
    date: string;
    year: string;
    remainingDue: number;
}

export type DoctorPaymentSummary = {
    doctor: Doctor;
    totalAppointments: number;
    totalFees: number;
    totalPaid: number;
    totalDue: number;
    lastPaymentDate: string | null;
    paymentHistory: DoctorPayment[];
}
