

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
    clinicShare: 300,
    rating: 4.8,
    year_of_registration: '2005',
    availabilities: ['in-person', 'telemedicine'],
    availableDays: ["Monday", "Wednesday", "Friday"],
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
    clinicShare: 250,
    rating: 4.9,
    year_of_registration: '2010',
    availabilities: ['in-person'],
    availableDays: ["Tuesday", "Thursday", "Saturday"],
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
    clinicShare: 200,
    rating: 4.7,
    year_of_registration: '2015',
    availabilities: ['telemedicine'],
    availableDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  },
  {
    id: 'doc4',
    name: 'DR. SOUMYADEEP GHOSH',
    specialization: 'General Physician',
    profile_image_url: 'https://theadrenalinerush.in/wp-content/uploads/2025/09/Dr.-Soumyadeep-Ghosh.jpg',
    username: 'soumyadeep.ghosh',
    password: 'password123',
    email: 'soumyadeep.ghosh@example.com',
    phone: '9876543210',
    dob: '1982-08-25',
    city: 'Bardhaman',
    clinic_name: 'Health Nest Clinic',
    clinic_address: '123 Health St, Bardhaman',
    open_time: '09:00',
    close_time: '17:00',
    fees: 350,
    clinicShare: 100,
    rating: 4.9,
    year_of_registration: '2010',
    availabilities: ['in-person', 'telemedicine'],
    availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  }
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
    email: 'liam.j@example.com',
    phone: '111-222-3333',
    height_feet: 6,
    height_inch: 0,
    weight: 85,
    bp: '140/90',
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
    email: 'olivia.w@example.com',
    phone: '444-555-6666',
    height_feet: 5,
    height_inch: 6,
    weight: 60,
    bp: '110/70',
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
    email: 'noah.b@example.com',
    phone: '777-888-9999',
    height_feet: 4,
    height_inch: 2,
    weight: 25,
    bp: '95/60',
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
    email: 'emma.j@example.com',
    phone: '123-987-4561',
    height_feet: 5,
    height_inch: 4,
    weight: 58,
    bp: '120/80',
  },
];

const appointmentsData: any[] = [
  { id: 'app1', patientId: 'pat1', patientName: 'Liam Johnson', patientContact: '111-222-3333', doctorId: 'doc1', appointmentDate: '2024-07-20', appointmentTime: '10:00 AM', status: 'Pending', paymentStatus: 'Unpaid', reason: 'Follow-up Checkup', createdAt: new Date() },
  { id: 'app2', patientId: 'pat2', patientName: 'Olivia Williams', patientContact: '444-555-6666', doctorId: 'doc2', appointmentDate: '2024-07-22', appointmentTime: '02:00 PM', status: 'Completed', paymentStatus: 'Paid', billNumber: 'HNB-2024-001', reason: 'Skin rash', createdAt: new Date() },
  { id: 'app3', patientId: 'pat3', patientName: 'Noah Brown', patientContact: '777-888-9999', doctorId: 'doc3', appointmentDate: '2024-07-25', appointmentTime: '09:00 AM', status: 'Confirmed', paymentStatus: 'Paid', billNumber: 'HNB-2024-002', reason: 'Vaccination', createdAt: new Date() },
];

const patientReportsData: any[] = [
    { id: 'rep1', patientId: 'pat4', doctorId: 'doc1', submittedDate: '2024-06-15', title: 'Annual Physical Results', details: 'Patient is in good health. Blood work normal.' },
    { id: 'rep2', patientId: 'pat1', doctorId: 'doc1', submittedDate: '2024-04-10', title: 'Hypertension Management Plan', details: 'Prescribed Lisinopril 10mg. Advised low-sodium diet.' },
];

const usersData: any[] = [
  {
    username: 'admin',
    password: 'password',
    role: 'admin',
  },
  {
    username: 'receptionist',
    password: 'receptionist@2025nest',
    role: 'receptionist',
  },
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
  await Promise.all([
    clearCollection(db, 'doctor'),
    clearCollection(db, 'patient'),
    clearCollection(db, 'appointment'),
    clearCollection(db, 'patientreport'),
    clearCollection(db, 'receptionist_credentials'),
    clearCollection(db, 'users'), // Also clear the new users collection
  ]);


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

  // Seed users
  usersData.forEach(user => {
    const userRef = doc(collection(db, 'users'));
    batch.set(userRef, user);
  });
  console.log('Users queued for seeding.');


  await batch.commit();
  console.log('Database seeding completed successfully!');
};
