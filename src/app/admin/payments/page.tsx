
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
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { collection, getDocs, query, where, writeBatch, doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor, Payment } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { format, subMonths, getYear, getMonth } from 'date-fns';
import { useToast } from '@/hooks/use-toast';

const DOCTOR_SHARE_PERCENTAGE = 0.8;

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const paymentsSnapshot = await getDocs(collection(db, 'payment'));
      const paymentData = paymentsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Payment));
      const validPayments = paymentData.filter(p => p.month && p.doctorName);
      setPayments(validPayments.sort((a, b) => (b.month?.localeCompare(a.month) || 0) || (a.doctorName?.localeCompare(b.doctorName) || 0)));
    } catch (error) {
      console.error("Error fetching payments:", error);
      toast({ title: "Error", description: "Could not fetch payment data.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const handleGeneratePayments = async () => {
    setIsProcessing(true);
    toast({ title: "Processing...", description: "Generating payment statements for last month." });
    try {
        const lastMonth = subMonths(new Date(), 1);
        const monthStr = format(lastMonth, 'yyyy-MM');

        const doctorsSnapshot = await getDocs(collection(db, 'doctor'));
        const doctors = doctorsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor));
        
        const appointmentsSnapshot = await getDocs(query(collection(db, 'appointment'), where('status', '==', 'Completed')));
        const allCompletedAppointments = appointmentsSnapshot.docs.map(doc => doc.data() as Appointment);

        const batch = writeBatch(db);

        for (const doctor of doctors) {
            const paymentId = `${monthStr}-${doctor.id}`;
            const paymentRef = doc(db, 'payment', paymentId);

            const appointmentsThisMonth = allCompletedAppointments.filter(app => {
                const appDate = new Date(app.date);
                return app.doctorId === doctor.id && 
                       getYear(appDate) === getYear(lastMonth) &&
                       getMonth(appDate) === getMonth(lastMonth);
            });

            if (appointmentsThisMonth.length > 0) {
                const totalAmount = appointmentsThisMonth.length * doctor.fees;
                const doctorEarnings = totalAmount * DOCTOR_SHARE_PERCENTAGE;
                const clinicEarnings = totalAmount - doctorEarnings;

                const paymentData: Payment = {
                    id: paymentId,
                    doctorId: doctor.id,
                    doctorName: doctor.name,
                    doctorFee: doctor.fees,
                    completedAppointments: appointmentsThisMonth.length,
                    totalAmount,
                    doctorEarnings,
                    clinicEarnings,
                    month: monthStr,
                    status: 'Due',
                };
                batch.set(paymentRef, paymentData, { merge: true });
            }
        }
        
        await batch.commit();
        toast({ title: "Success", description: `Payment statements for ${monthStr} generated.` });
        fetchPayments();

    } catch (error) {
        console.error("Error generating payments:", error);
        toast({ title: "Error", description: "Failed to generate payment statements.", variant: "destructive" });
    } finally {
        setIsProcessing(false);
    }
  }

  const handleMarkAsPaid = async (paymentId: string) => {
    try {
        const paymentRef = doc(db, 'payment', paymentId);
        await updateDoc(paymentRef, {
            status: 'Paid',
            paidDate: format(new Date(), 'yyyy-MM-dd')
        });
        toast({ title: 'Success', description: 'Payment marked as paid.' });
        fetchPayments();
    } catch (error) {
        console.error("Error updating payment:", error);
        toast({ title: "Error", description: "Could not update payment status.", variant: "destructive" });
    }
  };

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
                <CardTitle>Doctor Payment Statements</CardTitle>
                <CardDescription>
                Monthly statements for all doctors. Earnings are 80% of total fees from completed appointments.
                </CardDescription>
            </div>
            <Button onClick={handleGeneratePayments} disabled={isProcessing}>
                {isProcessing ? 'Generating...' : 'Generate Last Month\'s Payments'}
            </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Payment ID</TableHead>
              <TableHead>Month</TableHead>
              <TableHead>Doctor</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Completed Appts</TableHead>
              <TableHead className="text-right">Doctor's Share (Due)</TableHead>
              <TableHead className="text-right">Clinic's Share</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell className="font-mono text-xs">{payment.id}</TableCell>
                  <TableCell className="font-medium">{payment.month}</TableCell>
                  <TableCell>{payment.doctorName}</TableCell>
                  <TableCell>
                      <Badge variant={payment.status === 'Paid' ? 'default' : 'secondary'} className={payment.status === 'Paid' ? 'bg-green-500/80 text-white' : 'bg-destructive/80 text-white'}>
                          {payment.status}
                      </Badge>
                  </TableCell>
                  <TableCell className="text-right">{payment.completedAppointments}</TableCell>
                  <TableCell className="text-right font-semibold text-green-600">{formatCurrency(payment.doctorEarnings)}</TableCell>
                  <TableCell className="text-right font-semibold text-blue-600">{formatCurrency(payment.clinicEarnings)}</TableCell>
                  <TableCell className="text-right">
                      {payment.status === 'Due' && (
                          <Button size="sm" onClick={() => handleMarkAsPaid(payment.id)}>Mark as Paid</Button>
                      )}
                  </TableCell>
                </TableRow>
            ))}
            {payments.length === 0 && (
                <TableRow>
                    <TableCell colSpan={8} className="text-center">No payment statements found. Try generating for last month.</TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
