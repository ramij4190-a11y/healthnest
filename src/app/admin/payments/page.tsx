'use client';

import { useEffect, useState } from 'react';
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
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';

const DOCTOR_SHARE_PERCENTAGE = 0.8;

export default function PaymentsPage() {
  const [doctorEarnings, setDoctorEarnings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [doctorsSnapshot, appointmentsSnapshot] = await Promise.all([
          getDocs(collection(db, 'doctor')),
          getDocs(query(collection(db, 'appointment'), where('status', '==', 'Completed'))),
        ]);

        const doctors = doctorsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Doctor));
        const completedAppointments = appointmentsSnapshot.docs.map((doc) => doc.data() as Appointment);

        const earnings = doctors.map(doctor => {
            const myCompletedAppointments = completedAppointments.filter(app => app.doctorId === doctor.id);
            const totalAmount = myCompletedAppointments.length * doctor.fees;
            const earningsForDoctor = totalAmount * DOCTOR_SHARE_PERCENTAGE;
            const clinicShare = totalAmount - earningsForDoctor;

            return {
                ...doctor,
                completedAppointments: myCompletedAppointments.length,
                totalAmount,
                doctorEarnings: earningsForDoctor,
                clinicEarnings: clinicShare
            }
        })

        setDoctorEarnings(earnings);

      } catch (error) {
        console.error("Error fetching data:", error);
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
        <CardTitle>Doctor Payments & Earnings</CardTitle>
        <CardDescription>
          Track earnings based on completed appointments (80% to doctor).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Doctor</TableHead>
              <TableHead>Fee</TableHead>
              <TableHead className="text-right">Completed Appointments</TableHead>
              <TableHead className="text-right">Total Fees Collected</TableHead>
              <TableHead className="text-right">Doctor's Share (80%)</TableHead>
              <TableHead className="text-right">Clinic's Share (20%)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {doctorEarnings.map((earning) => (
                <TableRow key={earning.id}>
                  <TableCell className="font-medium">{earning.name}</TableCell>
                  <TableCell>{formatCurrency(earning.fees)}</TableCell>
                  <TableCell className="text-right">{earning.completedAppointments}</TableCell>
                  <TableCell className="text-right">{formatCurrency(earning.totalAmount)}</TableCell>
                  <TableCell className="text-right font-semibold text-green-600">{formatCurrency(earning.doctorEarnings)}</TableCell>
                  <TableCell className="text-right font-semibold text-blue-600">{formatCurrency(earning.clinicEarnings)}</TableCell>
                </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
