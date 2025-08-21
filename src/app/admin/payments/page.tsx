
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
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';

type DoctorEarning = {
  doctor: Doctor;
  completedAppointments: number;
  totalEarnings: number;
  clinicShare: number;
};

const DOCTOR_SHARE_PERCENTAGE = 0.8;

export default function PaymentsPage() {
  const [doctorEarnings, setDoctorEarnings] = useState<DoctorEarning[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchPaymentData = async () => {
    setLoading(true);
    try {
      const [doctorsSnapshot, appointmentsSnapshot] = await Promise.all([
        getDocs(collection(db, 'doctor')),
        getDocs(query(collection(db, 'appointment'), where('status', '==', 'Completed')))
      ]);

      const doctors = doctorsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor));
      const completedAppointments = appointmentsSnapshot.docs.map(doc => doc.data() as Appointment);

      const earningsData = doctors.map(doctor => {
        const appointmentsForDoctor = completedAppointments.filter(app => app.doctorId === doctor.id);
        const totalFees = appointmentsForDoctor.length * doctor.fees;
        const totalEarnings = totalFees * DOCTOR_SHARE_PERCENTAGE;
        const clinicShare = totalFees - totalEarnings;

        return {
          doctor,
          completedAppointments: appointmentsForDoctor.length,
          totalEarnings,
          clinicShare,
        };
      });

      setDoctorEarnings(earningsData);

    } catch (error) {
      console.error("Error fetching payment data:", error);
      toast({ title: "Error", description: "Could not fetch payment data.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPaymentData();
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
        <div className="flex justify-between items-start">
            <div>
                <CardTitle>Doctor Payment Summary</CardTitle>
                <CardDescription>
                Summary of total earnings for all doctors based on completed appointments.
                </CardDescription>
            </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Doctor</TableHead>
              <TableHead>Specialization</TableHead>
              <TableHead className="text-right">Completed Appts (Total)</TableHead>
              <TableHead className="text-right">Doctor's Share (Total)</TableHead>
              <TableHead className="text-right">Clinic's Share (Total)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {doctorEarnings.map((earning) => (
                <TableRow key={earning.doctor.id}>
                  <TableCell className="font-medium">{earning.doctor.name}</TableCell>
                  <TableCell>{earning.doctor.specialization}</TableCell>
                  <TableCell className="text-right">{earning.completedAppointments}</TableCell>
                  <TableCell className="text-right font-semibold text-green-600">{formatCurrency(earning.totalEarnings)}</TableCell>
                  <TableCell className="text-right font-semibold text-blue-600">{formatCurrency(earning.clinicShare)}</TableCell>
                </TableRow>
            ))}
            {doctorEarnings.length === 0 && (
                <TableRow>
                    <TableCell colSpan={5} className="text-center">No completed appointments found to calculate earnings.</TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
