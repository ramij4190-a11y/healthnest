
export type Prescription = {
  medicine: string;
  dose: string;
  when: string;
  frequently: string;
  duration: string;
  note: string;
}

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
  clinicShare: number;
  rating: number;
  year_of_registration: string;
  availabilities: ('in-person' | 'telemedicine')[];
  availableDays: string[];
};

export type Patient = {
  id: string;
  uniqueId: string;
  name: string;
  email: string;
  phone: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  address?: string;
  city: string;
  weight: number;
  height_feet: number;
  height_inch: number;
  assignedDoctorId: string;
  lastVisit: string;
  medicalHistory: string;
  profile_image_url: string;
  uid?: string;
  bp?: string;
};

export type AppointmentStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled' | 'Rejected';
export type PaymentStatus = 'Paid' | 'Unpaid';
export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Free';

export type Appointment = {
  id: string;
  doctorId: string;
  patientId: string;
  patientName: string;
  patientContact: string;
  appointmentDate: string;
  appointmentTime?: string;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paymentDetails?: string;
  amountPaid?: number;
  billNumber?: string;
  reason?: string;
  createdAt: any; // serverTimestamp
  manualFee?: number;
};

export type PatientReport = {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  submittedDate: string;
  title: string;
  bp?: string;
  hr?: string;
  spo2?: string;
  chiefComplaint?: string;
  complaintNextPastHistory?: string;
  prescriptions?: Prescription[];
  followUpDays?: string;
  investigation?: string;
  referredTo?: string;
  attachmentUrl?: string;
};

export type TestReport = {
    id: string;
    patientId?: string;
    patientName: string;
    patientPhone: string;
    patientAge: number;
    patientGender: 'Male' | 'Female' | 'Other';
    testName: string;
    reportDate: string;
    feno_lt_25: string;
    feno_25_50: string;
    feno_gt_50: string;
    doctorRecommendation?: string;
    createdAt: any;
    billNumber?: string;
    testFee?: number;
};

export type FenoBill = {
  id: string;
  receiptNo: string;
  patientName: string;
  patientPhone: string;
  patientAge: number;
  patientGender: 'Male' | 'Female' | 'Other';
  paymentMode: 'Cash' | 'UPI' | 'Card';
  amount: number;
  billDate: any; // serverTimestamp
  createdAt: any;
  serviceType: 'FeNO' | 'ECG';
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
    totalClinicShare: number;
    totalNetEarnings: number;
    totalPaid: number;
    totalDue: number;
    lastPaymentDate: string | null;
    paymentHistory: DoctorPayment[];
}

export type DataStoreEntry = {
    id: string;
    name: string;
    phone: string;
    pincode: string;
    categoryId: string;
    categoryName: string;
    createdAt: any;
    response: 'Positive' | 'Negative' | 'Pending';
    summary: string;
    lastFollowUpDate: string;
    followUpCount: number;
}

export type DataStoreCategory = {
    id: string;
    name: string;
}

export type ClinicCost = {
  id: string;
  date: any; // serverTimestamp
  note: string;
  amount: number;
}

export type Medicine = {
    id: string;
    name: string;
};

export type AllergyTestItem = {
  name: string;
  price: number;
};

export type AllergyBill = {
  id: string;
  receiptNo: string;
  patientId?: string;
  patientName: string;
  patientAge?: number;
  patientGender?: 'Male' | 'Female' | 'Other';
  paymentMode: string;
  referralDoctor?: string;
  billDate: any; // serverTimestamp
  tests: AllergyTestItem[];
  total: number;
  concession: number;
  payableAmount: number;
  comments?: string;
};
