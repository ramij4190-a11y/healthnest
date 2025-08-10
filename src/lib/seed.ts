
import { collection, writeBatch, doc, getDocs, deleteDoc, Firestore } from 'firebase/firestore';

const doctorsData = [
  { 
    id: 'doc1', 
    name: 'Dr. Evelyn Reed', 
    specialization: 'Cardiology', 
    profile_image_url: 'https://placehold.co/100x100.png', 
    username: 'evelyn.reed',
    email: 'evelyn.reed@clininext.com',
    phone: '123-456-7890',
    dob: '1980-05-21',
    city: 'Metropolis',
    clinic_name: 'Heartbeat Clinic',
    clinic_address: '123 Health St, Metropolis',
    open_time: '09:00',
    close_time: '17:00',
    fees: 1500,
    rating: 4.8,
    year_of_registration: '2005',
    availabilities: ['in-person', 'telemedicine']
  },
  { 
    id: 'doc2', 
    name: 'Dr. Benjamin Lee', 
    specialization: 'Pediatrics', 
    profile_image_url: 'https://placehold.co/100x100.png', 
    username: 'benjamin.lee',
    email: 'benjamin.lee@clininext.com',
    phone: '123-456-7891',
    dob: '1985-11-10',
    city: 'Star City',
    clinic_name: 'Kids Care Center',
    clinic_address: '456 Wellness Ave, Star City',
    open_time: '08:30',
    close_time: '16:30',
    fees: 1200,
    rating: 4.9,
    year_of_registration: '2010',
    availabilities: ['in-person']
  },
  { 
    id: 'doc3', 
    name: 'Dr. Sofia Garcia', 
    specialization: 'Dermatology', 
    profile_image_url: 'https://placehold.co/100x100.png', 
    username: 'sofia.garcia',
    email: 'sofia.garcia@clininext.com',
    phone: '123-456-7892',
    dob: '1988-08-15',
    city: 'Gotham',
    clinic_name: 'Skin & Beauty',
    clinic_address: '789 Aesthetic Rd, Gotham',
    open_time: '10:00',
    close_time: '18:00',
    fees: 2000,
    rating: 4.7,
    year_of_registration: '2012',
    availabilities: ['telemedicine']
  },
];

const patientsData = [
  { id: 'pat1', name: 'Liam Johnson', age: 45, gender: 'Male', assignedDoctorId: 'doc1', lastVisit: '2024-04-10', medicalHistory: 'Hypertension', avatar: 'https://placehold.co/100x100.png' },
  { id: 'pat2', name: 'Olivia Smith', age: 32, gender: 'Female', assignedDoctorId: 'doc2', lastVisit: '2024-05-20', medicalHistory: 'Asthma', avatar: 'https://placehold.co/100x100.png' },
  { id: 'pat3', name: 'Noah Brown', age: 8, gender: 'Male', assignedDoctorId: 'doc2', lastVisit: '2024-06-01', medicalHistory: 'None', avatar: 'https://placehold.co/100x100.png' },
  { id: 'pat4', name: 'Emma Davis', age: 28, gender: 'Female', assignedDoctorId: 'doc3', lastVisit: '2024-05-15', medicalHistory: 'Eczema', avatar: 'https://placehold.co/100x100.png' },
  { id: 'pat5', name: 'Ava Wilson', age: 62, gender: 'Female', assignedDoctorId: 'doc1', lastVisit: '2024-03-22', medicalHistory: 'High Cholesterol', avatar: 'https://placehold.co/100x100.png' },
];

const appointmentsData = [
  { id: 'app1', patientId: 'pat1', doctorId: 'doc1', date: '2024-07-20', time: '10:00 AM', status: 'Pending', reason: 'Follow-up Checkup' },
  { id: 'app2', patientId: 'pat2', doctorId: 'doc2', date: '2024-07-22', time: '11:30 AM', status: 'Pending', reason: 'Vaccination' },
  { id: 'app3', patientId: 'pat4', doctorId: 'doc3', date: '2024-06-10', time: '02:00 PM', status: 'Completed', reason: 'Skin Rash' },
  { id: 'app4', patientId: 'pat3', doctorId: 'doc2', date: '2024-06-01', time: '09:00 AM', status: 'Completed', reason: 'Fever' },
  { id: 'app5', patientId: 'pat5', doctorId: 'doc1', date: '2024-03-22', time: '03:00 PM', status: 'Completed', reason: 'Routine Visit' },
  { id: 'app6', patientId: 'pat1', doctorId: 'doc1', date: '2024-07-25', time: '10:00 AM', status: 'Pending', reason: 'Test Results' },
];

const patientReportsData = [
    { id: 'rep1', patientId: 'pat4', doctorId: 'doc3', submittedDate: '2024-06-10', title: 'Consultation Summary', details: 'Prescribed ointment for eczema.' },
    { id: 'rep2', patientId: 'pat3', doctorId: 'doc2', submittedDate: '2024-06-01', title: 'Fever Checkup Notes', details: 'Advised rest and hydration.' },
];

const paymentsData = [
    { id: 'pay1', doctorId: 'doc1', completedAppointments: 2, feePerAppointment: 1500, doctorSharePercentage: 0.8, totalAmount: 3000, doctorEarnings: 2400, clinicEarnings: 600, period: '2024-Q2' },
    { id: 'pay2', doctorId: 'doc2', completedAppointments: 1, feePerAppointment: 1200, doctorSharePercentage: 0.8, totalAmount: 1200, doctorEarnings: 960, clinicEarnings: 240, period: '2024-Q2' },
    { id: 'pay3', doctorId: 'doc3', completedAppointments: 1, feePerAppointment: 2000, doctorSharePercentage: 0.8, totalAmount: 2000, doctorEarnings: 1600, clinicEarnings: 400, period: '2024-Q2' },
];

// Function to clear a collection
const clearCollection = async (db: Firestore, collectionPath: string) => {
    const collectionRef = collection(db, collectionPath);
    const snapshot = await getDocs(collectionRef);
    const batch = writeBatch(db);
    snapshot.docs.forEach(doc => {
        batch.delete(doc.ref);
    });
    await batch.commit();
    console.log(`Collection ${collectionPath} has been cleared.`);
};


export const seedDatabase = async (db: Firestore) => {
  console.log('Starting to seed database...');

  // Clear existing data
  await clearCollection(db, 'doctor');
  await clearCollection(db, 'patient');
  await clearCollection(db, 'appointment');
  await clearCollection(db, 'patientreport');
  await clearCollection(db, 'payment');

  const batch = writeBatch(db);

  // Seed doctors
  doctorsData.forEach(data => {
    const docRef = doc(db, 'doctor', data.id);
    batch.set(docRef, data);
  });
  console.log('Doctors queued for seeding.');

  // Seed patients
  patientsData.forEach(data => {
    const docRef = doc(db, 'patient', data.id);
    batch.set(docRef, data);
  });
  console.log('Patients queued for seeding.');

  // Seed appointments
  appointmentsData.forEach(data => {
    const docRef = doc(db, 'appointment', data.id);
    batch.set(docRef, data);
  });
  console.log('Appointments queued for seeding.');

  // Seed patient reports
  patientReportsData.forEach(data => {
    const docRef = doc(db, 'patientreport', data.id);
    batch.set(docRef, data);
  });
  console.log('Patient reports queued for seeding.');

  // Seed payments
  paymentsData.forEach(data => {
    const docRef = doc(db, 'payment', data.id);
    batch.set(docRef, data);
  });
  console.log('Payments queued for seeding.');

  await batch.commit();
  console.log('Database seeding completed successfully!');
};
