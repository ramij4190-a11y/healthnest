import type { Doctor, Patient, Appointment, PatientReport, Payment } from './types';

export const doctors: Doctor[] = [
  { id: 'doc1', name: 'Dr. Emily Carter', specialty: 'Cardiology', avatar: 'https://placehold.co/100x100.png', username: 'emily.carter' },
  { id: 'doc2', name: 'Dr. Benjamin Lee', specialty: 'Pediatrics', avatar: 'https://placehold.co/100x100.png', username: 'benjamin.lee' },
  { id: 'doc3', name: 'Dr. Sophia Rodriguez', specialty: 'Dermatology', avatar: 'https://placehold.co/100x100.png', username: 'sophia.rodriguez' },
  { id: 'doc4', name: 'Dr. Jacob Chen', specialty: 'Neurology', avatar: 'https://placehold.co/100x100.png', username: 'jacob.chen' },
];

export const patients: Patient[] = [
  { id: 'pat1', name: 'Liam Johnson', age: 45, gender: 'Male', assignedDoctorId: 'doc1', lastVisit: '2023-10-15', medicalHistory: 'Hypertension', avatar: 'https://placehold.co/100x100.png' },
  { id: 'pat2', name: 'Olivia Smith', age: 8, gender: 'Female', assignedDoctorId: 'doc2', lastVisit: '2023-11-02', medicalHistory: 'Asthma', avatar: 'https://placehold.co/100x100.png' },
  { id: 'pat3', name: 'Noah Williams', age: 32, gender: 'Male', assignedDoctorId: 'doc3', lastVisit: '2023-09-20', medicalHistory: 'Eczema', avatar: 'https://placehold.co/100x100.png' },
  { id: 'pat4', name: 'Emma Brown', age: 62, gender: 'Female', assignedDoctorId: 'doc4', lastVisit: '2023-10-28', medicalHistory: 'Migraines', avatar: 'https://placehold.co/100x100.png' },
  { id: 'pat5', name: 'James Jones', age: 55, gender: 'Male', assignedDoctorId: 'doc1', lastVisit: '2023-11-10', medicalHistory: 'High Cholesterol', avatar: 'https://placehold.co/100x100.png' },
  { id: 'pat6', name: 'Ava Garcia', age: 5, gender: 'Female', assignedDoctorId: 'doc2', lastVisit: '2023-11-05', medicalHistory: 'Allergies', avatar: 'https://placehold.co/100x100.png' },
];

export const appointments: Appointment[] = [
  { id: 'app1', patientId: 'pat1', doctorId: 'doc1', date: '2024-08-15', time: '10:00 AM', status: 'Completed', reason: 'Follow-up Checkup' },
  { id: 'app2', patientId: 'pat2', doctorId: 'doc2', date: '2024-08-18', time: '11:30 AM', status: 'Pending', reason: 'Vaccination' },
  { id: 'app3', patientId: 'pat3', doctorId: 'doc3', date: '2024-08-20', time: '02:00 PM', status: 'Pending', reason: 'Skin rash' },
  { id: 'app4', patientId: 'pat4', doctorId: 'doc4', date: '2024-07-28', time: '09:00 AM', status: 'Completed', reason: 'Headache consultation' },
  { id: 'app5', patientId: 'pat5', doctorId: 'doc1', date: '2024-08-22', time: '03:30 PM', status: 'Pending', reason: 'Routine Checkup' },
  { id: 'app6', patientId: 'pat6', doctorId: 'doc2', date: '2024-06-05', time: '01:00 PM', status: 'Cancelled', reason: 'Parental request' },
  { id: 'app7', patientId: 'pat1', doctorId: 'doc1', date: '2024-06-15', time: '10:00 AM', status: 'Completed', reason: 'Follow-up Checkup' },
];

export const patientReports: PatientReport[] = [
    { id: 'rep1', patientId: 'pat1', doctorId: 'doc1', submittedDate: '2024-08-15', title: 'Cardiac Stress Test Results', details: 'Patient shows good cardiac response. Continue current medication.' },
    { id: 'rep2', patientId: 'pat4', doctorId: 'doc4', submittedDate: '2024-07-28', title: 'Neurological Exam Summary', details: 'No significant neurological issues found. Migraines likely stress-induced.' },
];

const feePerAppointment = 500;
const doctorSharePercentage = 0.8;

export const payments: Payment[] = doctors.map(doctor => {
  const completedAppointments = appointments.filter(a => a.doctorId === doctor.id && a.status === 'Completed').length;
  const totalAmount = completedAppointments * feePerAppointment;
  const doctorEarnings = totalAmount * doctorSharePercentage;
  const clinicEarnings = totalAmount * (1 - doctorSharePercentage);
  
  return {
    id: `pay-${doctor.id}`,
    doctorId: doctor.id,
    completedAppointments,
    feePerAppointment,
    doctorSharePercentage,
    totalAmount,
    doctorEarnings,
    clinicEarnings,
    period: 'July 2024'
  };
});
