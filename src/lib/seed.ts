
import { collection, writeBatch, doc, getDocs, deleteDoc, Firestore } from 'firebase/firestore';

const doctorsData: any[] = [
  {
    id: 'doc1',
    name: 'Dr. Evelyn Reed',
    specialization: 'Cardiology',
    profile_image_url: 'https://placehold.co/100x100.png',
    username: 'evelyn.reed',
    password: 'password123',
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
    availabilities: ['in-person', 'telemedicine'],
  },
  {
    id: 'doc2',
    name: 'Dr. Benjamin Lee',
    specialization: 'Dermatology',
    profile_image_url: 'https://placehold.co/100x100.png',
    username: 'benjamin.lee',
    password: 'password123',
    email: 'benjamin.lee@clininext.com',
    phone: '987-654-3210',
    dob: '1985-11-30',
    city: 'Star City',
    clinic_name: 'Clear Skin Center',
    clinic_address: '456 Wellness Ave, Star City',
    open_time: '10:00',
    close_time: '18:00',
    fees: 1200,
    rating: 4.9,
    year_of_registration: '2010',
    availabilities: ['in-person'],
  },
  {
    id: 'doc3',
    name: 'Dr. Chloe Kim',
    specialization: 'Pediatrics',
    profile_image_url: 'https://placehold.co/100x100.png',
    username: 'chloe.kim',
    password: 'password123',
    email: 'chloe.kim@clininext.com',
    phone: '555-123-4567',
    dob: '1990-02-15',
    city: 'Gotham',
    clinic_name: 'Kids Health First',
    clinic_address: '789 Care Blvd, Gotham',
    open_time: '08:30',
    close_time: '16:30',
    fees: 1000,
    rating: 4.7,
    year_of_registration: '2015',
    availabilities: ['telemedicine'],
  },
];

const patientsData: any[] = [
  {
    id: 'pat1',
    name: 'Liam Johnson',
    age: 45,
    gender: 'Male',
    assignedDoctorId: 'doc1',
    lastVisit: '2024-04-10',
    medicalHistory: 'Hypertension',
    profile_image_url: 'https://placehold.co/100x100.png',
    address: '101 Maple Street',
    city: 'Metropolis',
    dob: '1979-04-10',
    email: 'liam.j@example.com',
    phone: '111-222-3333',
    height_feet: 6,
    height_inch: 0,
    weight: 85,
  },
  {
    id: 'pat2',
    name: 'Olivia Williams',
    age: 28,
    gender: 'Female',
    assignedDoctorId: 'doc2',
    lastVisit: '2024-05-15',
    medicalHistory: 'Acne, Eczema',
    profile_image_url: 'https://placehold.co/100x100.png',
    address: '202 Oak Avenue',
    city: 'Star City',
    dob: '1996-05-15',
    email: 'olivia.w@example.com',
    phone: '444-555-6666',
    height_feet: 5,
    height_inch: 6,
    weight: 60,
  },
  {
    id: 'pat3',
    name: 'Noah Brown',
    age: 8,
    gender: 'Male',
    assignedDoctorId: 'doc3',
    lastVisit: '2024-06-20',
    medicalHistory: 'Asthma',
    profile_image_url: 'https://placehold.co/100x100.png',
    address: '303 Pine Lane',
    city: 'Gotham',
    dob: '2016-06-20',
    email: 'noah.b@example.com',
    phone: '777-888-9999',
    height_feet: 4,
    height_inch: 2,
    weight: 25,
  },
  {
    id: 'pat4',
    name: 'Emma Jones',
    age: 34,
    gender: 'Female',
    assignedDoctorId: 'doc1',
    lastVisit: '2024-03-01',
    medicalHistory: 'None',
    profile_image_url: 'https://placehold.co/100x100.png',
    address: '404 Birch Road',
    city: 'Metropolis',
    dob: '1990-03-01',
    email: 'emma.j@example.com',
    phone: '123-987-4561',
    height_feet: 5,
    height_inch: 4,
    weight: 58,
  },
];

const appointmentsData: any[] = [
  { id: 'app1', patientId: 'pat1', doctorId: 'doc1', date: '2024-07-20', time: '10:00 AM', status: 'Pending', reason: 'Follow-up Checkup' },
  { id: 'app2', patientId: 'pat2', doctorId: 'doc2', date: '2024-07-22', time: '02:00 PM', status: 'Pending', reason: 'Skin rash' },
  { id: 'app3', patientId: 'pat3', doctorId: 'doc3', date: '2024-07-25', time: '09:00 AM', status: 'Pending', reason: 'Vaccination' },
  { id: 'app4', patientId: 'pat4', doctorId: 'doc1', date: '2024-06-15', time: '11:00 AM', status: 'Completed', reason: 'Annual Physical' },
  { id: 'app5', patientId: 'pat1', doctorId: 'doc1', date: '2024-04-10', time: '10:00 AM', status: 'Completed', reason: 'Initial Consultation' },
  { id: 'app6', patientId: 'pat2', doctorId: 'doc2', date: '2024-05-15', time: '02:00 PM', status: 'Cancelled', reason: 'Personal Emergency' },
];

const patientReportsData: any[] = [
    { id: 'rep1', patientId: 'pat4', doctorId: 'doc1', submittedDate: '2024-06-15', title: 'Annual Physical Results', details: 'Patient is in good health. Blood work normal.' },
    { id: 'rep2', patientId: 'pat1', doctorId: 'doc1', submittedDate: '2024-04-10', title: 'Hypertension Management Plan', details: 'Prescribed Lisinopril 10mg. Advised low-sodium diet.' },
];

const paymentsData: any[] = [
    { id: 'pay1', doctorId: 'doc1', completedAppointments: 2, feePerAppointment: 1500, doctorSharePercentage: 0.8, totalAmount: 3000, doctorEarnings: 2400, clinicEarnings: 600, period: '2024-Q2' },
    { id: 'pay2', doctorId: 'doc2', completedAppointments: 0, feePerAppointment: 1200, doctorSharePercentage: 0.8, totalAmount: 0, doctorEarnings: 0, clinicEarnings: 0, period: '2024-Q2' },
    { id: 'pay3', doctorId: 'doc3', completedAppointments: 0, feePerAppointment: 1000, doctorSharePercentage: 0.8, totalAmount: 0, doctorEarnings: 0, clinicEarnings: 0, period: '2024-Q2' },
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

  if (doctorsData.length > 0 || patientsData.length > 0) {
    await batch.commit();
    console.log('Database seeding completed successfully!');
  } else {
    console.log('No data to seed.');
  }
};
