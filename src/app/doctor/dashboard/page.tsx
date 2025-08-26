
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
import { Users, Calendar, ArrowRight, Check, X } from 'lucide-react';
import { collection, getDocs, query, where, doc, getDoc, onSnapshot, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Patient, Doctor, AppointmentStatus } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';


export default function DoctorDashboard() {
  const [loggedInDoctorId, setLoggedInDoctorId] = useState<string | null>(null);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    const doctorId = localStorage.getItem('loggedInDoctorId');
    setLoggedInDoctorId(doctorId);
  }, []);

  useEffect(() => {
    if (!loggedInDoctorId) {
        if(typeof window !== 'undefined') {
            setLoading(false);
        }
        return;
    };

    setLoading(true);
    const fetchDoctorAndPatients = async () => {
      try {
        const doctorRef = doc(db, 'doctor', loggedInDoctorId);
        const doctorSnap = await getDoc(doctorRef);
        if (doctorSnap.exists()) {
          setDoctor({ id: doctorSnap.id, ...doctorSnap.data() } as Doctor);
        }

        const patientQuery = query(collection(db, 'patient'), where('assignedDoctorId', '==', loggedInDoctorId));
        const unsubPatients = onSnapshot(patientQuery, (snapshot) => {
            setPatients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient)));
        });
        return unsubPatients;

      } catch (error) {
        console.error("Error fetching initial doctor data:", error);
        toast({ title: 'Error', description: 'Could not fetch doctor details.', variant: 'destructive' });
      }
    };

    const appointmentQuery = query(
        collection(db, 'appointment'), 
        where('doctorId', '==', loggedInDoctorId)
    );
    
    const unsubscribeAppointments = onSnapshot(appointmentQuery, (snapshot) => {
        const appointmentData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
        appointmentData.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
        setAppointments(appointmentData);
        setLoading(false);
    }, (error) => {
        console.error("Error fetching appointments:", error);
        toast({ title: 'Error', description: 'Could not fetch appointments.', variant: 'destructive' });
        setLoading(false);
    });

    const unsubPatientsPromise = fetchDoctorAndPatients();

    return () => {
      unsubscribeAppointments();
      unsubPatientsPromise.then(unsub => unsub && unsub());
    };
  }, [loggedInDoctorId, toast]);
  
  const handleStatusUpdate = async (appointmentId: string, status: AppointmentStatus) => {
    if (!loggedInDoctorId) return;
    const appointment = appointments.find(a => a.id === appointmentId);
    if (!appointment) return;
    try {
      const batch = writeBatch(db);
      const docRef = doc(db, 'appointment', appointmentId);
      batch.update(docRef, { status });

       if (status === 'Completed' && appointment.patientId) {
          const patientRef = doc(db, 'patient', appointment.patientId);
          batch.update(patientRef, { 
              assignedDoctorId: loggedInDoctorId,
              lastVisit: appointment.appointmentDate
          });
      }
      await batch.commit();

      toast({
        title: 'Success',
        description: `Appointment has been ${status.toLowerCase()}.`,
      });
    } catch (error) {
      console.error('Error updating appointment status:', error);
      toast({
        title: 'Error',
        description: 'Failed to update appointment status.',
        variant: 'destructive',
      });
    }
  };

  const assignedPatientsCount = patients.length;
  const upcomingAppointments = appointments.filter(
    (a) => a.status === 'Pending' || a.status === 'Confirmed'
  ).slice(0, 5);

  const pendingRequestsCount = appointments.filter(a => a.status === 'Pending').length;
  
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

  if (!loggedInDoctorId) {
    return (
      <div className="flex items-center justify-center h-full">
        <p>Please <Link href="/login/doctor" className="underline text-primary">log in</Link> to view your dashboard.</p>
      </div>
    );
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
              Appointment Requests
            </CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingRequestsCount}</div>
            <p className="text-xs text-muted-foreground">New pending requests</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upcoming Appointments</CardTitle>
          <CardDescription>
            Your scheduled and pending appointments. You can approve or reject new requests here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Date & Time</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {upcomingAppointments.length > 0 ? upcomingAppointments.map((appointment) => {
                return (
                  <TableRow key={appointment.id}>
                    <TableCell className="font-medium">{appointment.patientName}</TableCell>
                    <TableCell>
                      {appointment.appointmentDate}{appointment.appointmentTime ? ` @ ${appointment.appointmentTime}`: ''}
                    </TableCell>
                    <TableCell>{appointment.reason || 'N/A'}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                            appointment.status === 'Confirmed' || appointment.status === 'Completed' ? 'default'
                            : appointment.status === 'Pending' ? 'secondary'
                            : 'destructive'
                        }
                        className={
                            appointment.status === 'Completed' ? 'bg-green-500/80 text-white' 
                            : appointment.status === 'Confirmed' ? 'bg-blue-500/80 text-white' 
                            : ''
                        }
                        >
                        {appointment.status}
                        </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                       {appointment.status === 'Pending' && (
                         <>
                            <Button variant="outline" size="sm" onClick={() => handleStatusUpdate(appointment.id, 'Confirmed')}>
                               <Check className="mr-2 h-4 w-4" /> Approve
                            </Button>
                             <Button variant="destructive" size="sm" onClick={() => handleStatusUpdate(appointment.id, 'Rejected')}>
                               <X className="mr-2 h-4 w-4" /> Reject
                            </Button>
                         </>
                       )}
                       {appointment.status === 'Confirmed' && (
                          <Button variant="outline" size="sm" asChild>
                            <Link href={`/doctor/patients/${appointment.patientId}`}>View Patient <ArrowRight className="ml-2 h-4 w-4" /></Link>
                          </Button>
                       )}
                    </TableCell>
                  </TableRow>
                );
              }) : (
                <TableRow>
                    <TableCell colSpan={5} className="text-center">No upcoming appointments.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
