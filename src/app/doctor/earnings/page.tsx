'use client';

import { useEffect, useState } from 'react';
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
import { DollarSign, CheckCircle2 } from 'lucide-react';
import { collection, getDocs, query, where, doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';

// Assuming logged in doctor is Dr. Benjamin Lee (doc2)
const LOGGED_IN_DOCTOR_ID = 'doc2';
const DOCTOR_SHARE_PERCENTAGE = 0.8;

export default function DoctorEarningsPage() {
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [myCompletedAppointments, setMyCompletedAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const doctorRef = doc(db, 'doctor', LOGGED_IN_DOCTOR_ID);
        const doctorSnap = await getDoc(doctorRef);
        if (doctorSnap.exists()) {
            setDoctor({ id: doctorSnap.id, ...doctorSnap.data() } as Doctor);
        }

        const appointmentsQuery = query(
            collection(db, 'appointment'), 
            where('doctorId', '==', LOGGED_IN_DOCTOR_ID),
            where('status', '==', 'Completed')
        );

        const appointmentsSnapshot = await getDocs(appointmentsQuery);

        setMyCompletedAppointments(
          appointmentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment))
        );

      } catch (error) {
        console.error("Error fetching earnings data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);


  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };
  
  if (loading) {
    return (
        <div className="flex flex-col gap-6">
            <Card>
                <CardHeader>
                    <Skeleton className="h-8 w-1/4" />
                    <Skeleton className="h-4 w-1/2" />
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-24 w-full" />
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <Skeleton className="h-8 w-1/3" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-40 w-full" />
                </CardContent>
            </Card>
        </div>
    );
  }

  const completedAppointmentsCount = myCompletedAppointments.length;
  const feePerAppointment = doctor?.fees || 0;
  const totalEarnings = completedAppointmentsCount * feePerAppointment * DOCTOR_SHARE_PERCENTAGE;

  if (!doctor) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Earnings Summary</CardTitle>
            </CardHeader>
            <CardContent>
                <p>Could not load doctor data.</p>
            </CardContent>
        </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Earnings Summary</CardTitle>
          <CardDescription>
            Your earnings for the current period based on completed appointments.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
            <Card className="bg-primary/5">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Earnings (This Period)</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold text-primary">{formatCurrency(totalEarnings)}</div>
                    <p className="text-xs text-muted-foreground">From {completedAppointmentsCount} completed appointments</p>
                </CardContent>
            </Card>
            <Card className="bg-accent/5">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Completed Appointments</CardTitle>
                    <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold text-accent">{completedAppointmentsCount}</div>
                    <p className="text-xs text-muted-foreground">Earning {formatCurrency(feePerAppointment * DOCTOR_SHARE_PERCENTAGE)} per appointment</p>
                </CardContent>
            </Card>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
            <CardTitle>Completed Appointment Details</CardTitle>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Appointment ID</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Earning</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {myCompletedAppointments.map(app => (
                        <TableRow key={app.id}>
                            <TableCell>#{app.id.substring(0,6)}...</TableCell>
                            <TableCell>{app.date}</TableCell>
                            <TableCell className="text-right font-medium text-green-600">{formatCurrency(feePerAppointment * DOCTOR_SHARE_PERCENTAGE)}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </CardContent>
      </Card>
    </div>
  );
}
