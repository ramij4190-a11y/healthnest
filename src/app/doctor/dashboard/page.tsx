'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Users, Calendar, ArrowRight } from 'lucide-react';
import { collection, getDocs, query, where, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Patient, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';


// Assuming logged in doctor is Dr. Benjamin Lee (doc2)
const LOGGED_IN_DOCTOR_ID = 'doc2';

export default function DoctorDashboard() {
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const doctorRef = doc(db, 'doctor', LOGGED_IN_DOCTOR_ID);
        const doctorSnap = await getDoc(doctorRef);

        if (doctorSnap.exists()) {
            setDoctor({ id: doctorSnap.id, ...doctorSnap.data() } as Doctor);
        }

        const patientQuery = query(collection(db, 'patient'), where('assignedDoctorId', '==', LOGGED_IN_DOCTOR_ID));
        const appointmentQuery = query(collection(db, 'appointment'), where('doctorId', '==', LOGGED_IN_DOCTOR_ID));
        
        const [patientSnapshot, appointmentSnapshot] = await Promise.all([
            getDocs(patientQuery),
            getDocs(appointmentQuery)
        ]);

        setPatients(patientSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient)));
        setAppointments(appointmentSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment)));

      } catch (error) {
        console.error("Error fetching doctor's data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const assignedPatientsCount = patients.length;
  const upcomingAppointments = appointments.filter(
    (a) => a.status === 'Pending'
  );
  
  if (loading) {
    return (
        <div className="flex flex-col gap-6">
            <div className="space-y-1">
                <Skeleton className="h-8 w-1/3" />
                <Skeleton className="h-4 w-1/2" />
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card><CardHeader><Skeleton className="h-5 w-3/4" /></CardHeader><CardContent><Skeleton className="h-8 w-1/2" /></CardContent></Card>
                <Card><CardHeader><Skeleton className="h-5 w-3/4" /></CardHeader><CardContent><Skeleton className="h-8 w-1/2" /></CardContent></Card>
            </div>
            <Card>
                <CardHeader>
                    <Skeleton className="h-8 w-1/4" />
                    <Skeleton className="h-4 w-1/2" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-40 w-full" />
                </CardContent>
            </Card>
        </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
       <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Welcome back, {doctor?.name}!</h1>
        <p className="text-muted-foreground">Here's a summary of your activities for today.</p>
       </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">My Patients</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{assignedPatientsCount}</div>
            <p className="text-xs text-muted-foreground">Total assigned patients</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Upcoming Appointments
            </CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{upcomingAppointments.length}</div>
            <p className="text-xs text-muted-foreground">Pending for this week</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upcoming Appointments</CardTitle>
          <CardDescription>
            Your scheduled appointments for the coming days.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Date & Time</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {upcomingAppointments.map((appointment) => {
                const patient = patients.find(
                  (p) => p.id === appointment.patientId
                );
                return (
                  <TableRow key={appointment.id}>
                    <TableCell className="font-medium">{patient?.name}</TableCell>
                    <TableCell>
                      {appointment.date} @ {appointment.time}
                    </TableCell>
                    <TableCell>{appointment.reason}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" asChild>
                         <Link href={`/doctor/patients/${patient?.id}`}>View Patient <ArrowRight className="ml-2 h-4 w-4" /></Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
