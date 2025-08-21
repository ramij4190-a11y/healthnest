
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
import { DollarSign, CheckCircle2, TrendingDown, TrendingUp } from 'lucide-react';
import { collection, onSnapshot, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor, DoctorPayment } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { format, parseISO } from 'date-fns';

// Assuming logged in doctor is Dr. Benjamin Lee (doc2)
const LOGGED_IN_DOCTOR_ID = 'doc2';
const DOCTOR_SHARE_PERCENTAGE = 0.8;

export default function DoctorEarningsPage() {
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [loading, setLoading] = useState(true);
  const [totalCompleted, setTotalCompleted] = useState(0);
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [totalPaid, setTotalPaid] = useState(0);
  const [totalDue, setTotalDue] = useState(0);
  const [paymentHistory, setPaymentHistory] = useState<DoctorPayment[]>([]);

  useEffect(() => {
    // Fetch doctor's static data once
    const fetchDoctorData = async () => {
        const doctorSnapshot = await getDocs(query(collection(db, "doctor"), where("id", "==", LOGGED_IN_DOCTOR_ID)));
        if (!doctorSnapshot.empty) {
            const docData = doctorSnapshot.docs[0].data() as Doctor;
            setDoctor(docData);
            return docData;
        }
        return null;
    }

    // Set up listeners
    const setupListeners = (currentDoctor: Doctor) => {
        const feePerAppointment = currentDoctor.fees || 0;

        // Listener for completed appointments
        const appointmentsQuery = query(
            collection(db, 'appointment'),
            where('doctorId', '==', LOGGED_IN_DOCTOR_ID),
            where('status', '==', 'Completed')
        );

        const unsubAppointments = onSnapshot(appointmentsQuery, (snapshot) => {
            const completedCount = snapshot.size;
            setTotalCompleted(completedCount);
            const calculatedTotalEarnings = completedCount * feePerAppointment;
            setTotalEarnings(calculatedTotalEarnings);
             // Re-calculate total due when appointments change
            setTotalDue(calculatedTotalEarnings - totalPaid);
        });

        // Listener for payments
        const paymentsQuery = query(
            collection(db, 'doctor_payments'),
            where('doctorId', '==', LOGGED_IN_DOCTOR_ID)
        );

        const unsubPayments = onSnapshot(paymentsQuery, (snapshot) => {
            const payments = snapshot.docs
                .map(doc => ({ id: doc.id, ...doc.data() } as DoctorPayment))
                .sort((a, b) => parseISO(b.date).getTime() - parseISO(a.date).getTime());
            
            const calculatedTotalPaid = payments.reduce((acc, p) => acc + p.amountPaid, 0);
            setTotalPaid(calculatedTotalPaid);
            setPaymentHistory(payments);
            // Re-calculate total due when payments change
            setTotalDue(totalEarnings - calculatedTotalPaid);
        });

        return () => {
            unsubAppointments();
            unsubPayments();
        };
    };

    const initialize = async () => {
        setLoading(true);
        try {
            const currentDoctor = await fetchDoctorData();
            if (currentDoctor) {
               const unsubscribe = setupListeners(currentDoctor);
               // This will be called on component unmount
               return unsubscribe;
            } else {
                console.error("Doctor data not found!");
            }
        } catch(error) {
            console.error("Error setting up earnings page:", error);
        } finally {
            setLoading(false);
        }
    }

    const unsubscribePromise = initialize();
    
    return () => {
        unsubscribePromise.then(unsubscribe => {
            if (unsubscribe) {
                unsubscribe();
            }
        });
    }

  }, [totalEarnings, totalPaid]); // Rerun if these base values change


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
                <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>My Earnings</CardTitle>
          <CardDescription>
            A real-time summary of your earnings and payments from the clinic.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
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
                    <CardTitle className="text-sm font-medium">Total Fees Earned</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{formatCurrency(totalEarnings)}</div>
                     <p className="text-xs text-muted-foreground">Based on {formatCurrency(doctor?.fees || 0)} per patient</p>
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
                        <TableHead>Date & Time</TableHead>
                        <TableHead>Year</TableHead>
                        <TableHead className="text-right">Amount Paid</TableHead>
                        <TableHead className="text-right">Remaining Due</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {paymentHistory.length > 0 ? paymentHistory.map(p => (
                        <TableRow key={p.id}>
                            <TableCell>{format(parseISO(p.date), 'dd-MM-yyyy HH:mm')}</TableCell>
                            <TableCell>{p.year}</TableCell>
                            <TableCell className="text-right font-medium text-green-600">{formatCurrency(p.amountPaid)}</TableCell>
                            <TableCell className="text-right font-semibold text-destructive">{formatCurrency(p.remainingDue)}</TableCell>
                        </TableRow>
                    )) : (
                        <TableRow>
                            <TableCell colSpan={4} className="text-center">No payment history found.</TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </CardContent>
      </Card>
    </div>
  );
}
