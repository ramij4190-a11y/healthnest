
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
import { DollarSign, CheckCircle2, TrendingDown, TrendingUp, CalendarDays } from 'lucide-react';
import { collection, onSnapshot, query, where, getDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor, DoctorPayment } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { format, parseISO, isWithinInterval, startOfMonth, endOfMonth, isValid } from 'date-fns';

export default function DoctorEarningsPage() {
  const [loggedInDoctorId, setLoggedInDoctorId] = useState<string | null>(null);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [loading, setLoading] = useState(true);
  const [totalCompleted, setTotalCompleted] = useState(0);
  const [thisMonthEarnings, setThisMonthEarnings] = useState(0);
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [totalPaid, setTotalPaid] = useState(0);
  const [totalDue, setTotalDue] = useState(0);
  const [paymentHistory, setPaymentHistory] = useState<DoctorPayment[]>([]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
        const storedDoctorId = localStorage.getItem('loggedInDoctorId');
        if (storedDoctorId) {
            setLoggedInDoctorId(storedDoctorId);
        } else {
            setLoading(false);
        }
    }
  }, []);

  useEffect(() => {
    if (!loggedInDoctorId) {
      return;
    }

    let unsubAppointments: () => void;
    let unsubPayments: () => void;
    let unsubDoctor: (() => void) | null = null;

    const initialize = async () => {
        setLoading(true);
        try {
            const doctorRef = doc(db, "doctor", loggedInDoctorId);
            
            unsubDoctor = onSnapshot(doctorRef, (doctorSnapshot) => {
                if (doctorSnapshot.exists()) {
                    const currentDoctor = { id: doctorSnapshot.id, ...doctorSnapshot.data() } as Doctor;
                    setDoctor(currentDoctor);
                    
                    const clinicShare = currentDoctor.clinicShare || 0;

                    const appointmentsQuery = query(
                        collection(db, 'appointment'),
                        where('doctorId', '==', loggedInDoctorId),
                        where('status', '==', 'Completed'),
                        where('paymentStatus', '==', 'Paid')
                    );

                    unsubAppointments = onSnapshot(appointmentsQuery, (snapshot) => {
                        const completedAppointments = snapshot.docs.map(doc => doc.data() as Appointment);
                        const completedCount = completedAppointments.length;
                        
                        const calculatedTotalEarnings = completedAppointments.reduce((acc, app) => {
                            const totalFee = app.manualFee ?? ((currentDoctor.fees || 0) + clinicShare);
                            const doctorEarning = app.paymentMethod === 'Free' ? 0 : totalFee - clinicShare;
                            return acc + doctorEarning;
                        }, 0);
                        
                        const now = new Date();
                        const startOfCurrentMonth = startOfMonth(now);
                        const endOfCurrentMonth = endOfMonth(now);

                        const completedThisMonth = completedAppointments.filter(app => {
                            const appDate = parseISO(app.appointmentDate);
                            return isValid(appDate) && isWithinInterval(appDate, { start: startOfCurrentMonth, end: endOfCurrentMonth });
                        });

                        const calculatedThisMonthEarnings = completedThisMonth.reduce((acc, app) => {
                            const totalFee = app.manualFee ?? ((currentDoctor.fees || 0) + clinicShare);
                            const doctorEarning = app.paymentMethod === 'Free' ? 0 : totalFee - clinicShare;
                            return acc + doctorEarning;
                        }, 0);
                        
                        setThisMonthEarnings(calculatedThisMonthEarnings);
                        setTotalCompleted(completedCount);
                        setTotalEarnings(calculatedTotalEarnings);
                        
                        const paymentsQuery = query(
                            collection(db, 'doctor_payments'),
                            where('doctorId', '==', loggedInDoctorId)
                        );
        
                        unsubPayments = onSnapshot(paymentsQuery, (paymentSnapshot) => {
                            const payments = paymentSnapshot.docs
                                .map(doc => ({ id: doc.id, ...doc.data() } as DoctorPayment))
                                .sort((a, b) => parseISO(b.date).getTime() - parseISO(a.date).getTime());
                            
                            const calculatedTotalPaid = payments.reduce((acc, p) => acc + p.amountPaid, 0);
                            setTotalPaid(calculatedTotalPaid);
                            setPaymentHistory(payments);
                            setTotalDue(calculatedTotalEarnings - calculatedTotalPaid);
                            setLoading(false);
                        });
                    });
                } else {
                    console.error("Doctor data not found!");
                    setLoading(false);
                }
            });

        } catch(error) {
            console.error("Error setting up earnings page:", error);
            setLoading(false);
        }
    };

    initialize();
    
    return () => {
        if (unsubAppointments) unsubAppointments();
        if (unsubPayments) unsubPayments();
        if (unsubDoctor) unsubDoctor();
    }

  }, [loggedInDoctorId]);


  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount || 0);
  };
  
  if (loading) {
    return (
        <div className="flex flex-col gap-6">
            <Card>
                <CardHeader>
                    <Skeleton className="h-8 w-1/4" />
                    <Skeleton className="h-4 w-1/2" />
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                    <Skeleton className="h-28 w-full" />
                    <Skeleton className="h-28 w-full" />
                    <Skeleton className="h-28 w-full" />
                    <Skeleton className="h-28 w-full" />
                    <Skeleton className="h-28 w-full" />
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
  
  if (!loggedInDoctorId) {
    return null;
  }


  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>My Earnings</CardTitle>
          <CardDescription>
            A real-time summary of your earnings and payments from the clinic.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Patients Treated</CardTitle>
                    <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{totalCompleted}</div>
                    <p className="text-xs text-muted-foreground">Total completed appointments</p>
                </CardContent>
            </Card>
             <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">This Month's Earnings</CardTitle>
                    <CalendarDays className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{formatCurrency(thisMonthEarnings)}</div>
                     <p className="text-xs text-muted-foreground">Net earnings for {format(new Date(), 'MMMM')}</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Net Earnings (All-Time)</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{formatCurrency(totalEarnings)}</div>
                     <p className="text-xs text-muted-foreground">Based on your consultation fee.</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Paid</CardTitle>
                    <TrendingUp className="h-4 w-4 text-muted-foreground text-green-600" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold text-green-600">{formatCurrency(totalPaid)}</div>
                    <p className="text-xs text-muted-foreground">Total amount received from clinic</p>
                </CardContent>
            </Card>
             <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Amount Due</CardTitle>
                    <TrendingDown className="h-4 w-4 text-muted-foreground text-destructive" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold text-destructive">{formatCurrency(totalDue)}</div>
                    <p className="text-xs text-muted-foreground">Pending payment from clinic</p>
                </CardContent>
            </Card>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
            <CardTitle>Payment History</CardTitle>
            <CardDescription>A log of all payments received from the clinic.</CardDescription>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Sr. No.</TableHead>
                        <TableHead>Date & Time</TableHead>
                        <TableHead>Year</TableHead>
                        <TableHead className="text-right">Amount Paid</TableHead>
                        <TableHead className="text-right">Remaining Due</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {paymentHistory.length > 0 ? paymentHistory.map((p, index) => (
                        <TableRow key={p.id}>
                            <TableCell>{index + 1}</TableCell>
                            <TableCell>{format(parseISO(p.date), 'dd-MM-yyyy HH:mm')}</TableCell>
                            <TableCell>{p.year}</TableCell>
                            <TableCell className="text-right font-medium text-green-600">{formatCurrency(p.amountPaid)}</TableCell>
                            <TableCell className="text-right font-semibold text-destructive">{formatCurrency(p.remainingDue)}</TableCell>
                        </TableRow>
                    )) : (
                        <TableRow>
                            <TableCell colSpan={5} className="text-center">No payment history found.</TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </CardContent>
      </Card>
    </div>
  );

    