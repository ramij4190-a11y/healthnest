
import { collection, writeBatch, doc, getDocs, deleteDoc, Firestore } from 'firebase/firestore';

const doctorsData: any[] = [
  // { 
  //   id: 'doc1', 
  //   name: 'Dr. Evelyn Reed', 
  //   specialization: 'Cardiology', 
  //   profile_image_url: 'https://placehold.co/100x100.png', 
  //   username: 'evelyn.reed',
  //   email: 'evelyn.reed@clininext.com',
  //   phone: '123-456-7890',
  //   dob: '1980-05-21',
  //   city: 'Metropolis',
  //   clinic_name: 'Heartbeat Clinic',
  //   clinic_address: '123 Health St, Metropolis',
  //   open_time: '09:00',
  //   close_time: '17:00',
  //   fees: 1500,
  //   rating: 4.8,
  //   year_of_registration: '2005',
  //   availabilities: ['in-person', 'telemedicine']
  // },
];

const patientsData: any[] = [
  // { id: 'pat1', name: 'Liam Johnson', age: 45, gender: 'Male', assignedDoctorId: 'doc1', lastVisit: '2024-04-10', medicalHistory: 'Hypertension', profile_image_url: 'https://placehold.co/100x100.png' },
];

const appointmentsData: any[] = [
  // { id: 'app1', patientId: 'pat1', doctorId: 'doc1', date: '2024-07-20', time: '10:00 AM', status: 'Pending', reason: 'Follow-up Checkup' },
];

const patientReportsData: any[] = [
    // { id: 'rep1', patientId: 'pat4', doctorId: 'doc3', submittedDate: '2024-06-10', title: 'Consultation Summary', details: 'Prescribed ointment for eczema.' },
];

const paymentsData: any[] = [
    // { id: 'pay1', doctorId: 'doc1', completedAppointments: 2, feePerAppointment: 1500, doctorSharePercentage: 0.8, totalAmount: 3000, doctorEarnings: 2400, clinicEarnings: 600, period: '2024-Q2' },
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
