
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';

// Assuming logged in doctor is Dr. Benjamin Lee (doc2)
const LOGGED_IN_DOCTOR_ID = 'doc2';

export default function DoctorAppointmentsPage() {
  const [myAppointments, setMyAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const appointmentsQuery = query(
        collection(db, 'appointment'), 
        where('doctorId', '==', LOGGED_IN_DOCTOR_ID),
        where('status', '==', 'Confirmed')
    );

    const unsubscribe = onSnapshot(appointmentsQuery, (snapshot) => {
        setMyAppointments(
            snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Appointment))
            .sort((a,b) => new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime())
        );
        setLoading(false);
    }, (error) => {
        console.error("Error fetching appointments:", error);
        setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
        <Card>
            <CardHeader>
                <Skeleton className="h-8 w-1/4" />
                <Skeleton className="h-4 w-1/2" />
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                </div>
            </CardContent>
        </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>My Confirmed Appointments</CardTitle>
        <CardDescription>
          Your confirmed appointment schedule.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Patient</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Date & Time</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {myAppointments.map((appointment) => (
                <TableRow key={appointment.id}>
                  <TableCell className="font-medium">{appointment.patientName}</TableCell>
                  <TableCell>{appointment.patientContact}</TableCell>
                  <TableCell>
                    {appointment.appointmentDate}
                    {appointment.appointmentTime && ` @ ${appointment.appointmentTime}`}
                  </TableCell>
                  <TableCell>
                    <Badge
                      className="bg-green-500/80 text-white"
                    >
                      {appointment.status}
                    </Badge>
                  </TableCell>
                </TableRow>
            ))}
             {myAppointments.length === 0 && !loading && (
                <TableRow>
                    <TableCell colSpan={4} className="h-24 text-center">
                    No confirmed appointments found.
                    </TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
