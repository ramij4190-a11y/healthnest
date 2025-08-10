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
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Payment, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [paymentsSnapshot, doctorsSnapshot] = await Promise.all([
          getDocs(collection(db, 'payment')),
          getDocs(collection(db, 'doctor')),
        ]);

        setPayments(
          paymentsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Payment))
        );
        setDoctors(
          doctorsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Doctor))
        );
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
          Track earnings based on completed appointments (Fee: {formatCurrency(500)}/appt, 80% to doctor).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Doctor</TableHead>
              <TableHead className="text-right">Completed Appointments</TableHead>
              <TableHead className="text-right">Total Fees</TableHead>
              <TableHead className="text-right">Doctor's Share (80%)</TableHead>
              <TableHead className="text-right">Clinic's Share (20%)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => {
              const doctor = doctors.find((d) => d.id === payment.doctorId);
              return (
                <TableRow key={payment.id}>
                  <TableCell className="font-medium">{doctor?.name}</TableCell>
                  <TableCell className="text-right">{payment.completedAppointments}</TableCell>
                  <TableCell className="text-right">{formatCurrency(payment.totalAmount)}</TableCell>
                  <TableCell className="text-right font-semibold text-green-600">{formatCurrency(payment.doctorEarnings)}</TableCell>
                  <TableCell className="text-right font-semibold text-blue-600">{formatCurrency(payment.clinicEarnings)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
