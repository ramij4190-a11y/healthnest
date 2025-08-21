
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
import { collection, getDocs, doc, writeBatch, updateDoc, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor, Payment } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { format, getMonth, getYear, startOfMonth, endOfMonth } from 'date-fns';

const DOCTOR_SHARE_PERCENTAGE = 0.8;
const CLINIC_SHARE_PERCENTAGE = 0.2;

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const paymentsSnapshot = await getDocs(collection(db, 'payment'));
      const paymentData = paymentsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Payment));
      
      // Filter out any malformed data before sorting
      const validPayments = paymentData.filter(p => p.month && p.doctorName);
      
      setPayments(validPayments.sort((a, b) => b.month.localeCompare(a.month) || a.doctorName.localeCompare(b.doctorName)));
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
  
  const generateStatements = async () => {
    setIsGenerating(true);
    toast({ title: "Generation in Progress", description: "Calculating earnings and generating statements..." });
    try {
        const [doctorsSnapshot, appointmentsSnapshot, paymentsSnapshot] = await Promise.all([
            getDocs(collection(db, 'doctor')),
            getDocs(query(collection(db, 'appointment'), where('status', '==', 'Completed'))),
            getDocs(collection(db, 'payment'))
        ]);

        const doctors = doctorsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor));
        const completedAppointments = appointmentsSnapshot.docs.map(doc => doc.data() as Appointment);
        const existingPayments = paymentsSnapshot.docs.map(doc => (doc.data() as Payment).paymentId);

        const statementsToCreate = new Map<string, Payment>();

        for (const app of completedAppointments) {
            const doctor = doctors.find(d => d.id === app.doctorId);
            if (!doctor) continue;

            const appMonth = format(new Date(app.date), 'yyyy-MM');
            const paymentId = `${app.doctorId}-${appMonth}`;

            // Skip if a payment record for this doctor and month already exists
            if (existingPayments.includes(paymentId)) {
                continue;
            }

            const fee = doctor.fees;
            if (statementsToCreate.has(paymentId)) {
                const statement = statementsToCreate.get(paymentId)!;
                statement.totalFees += fee;
                statement.doctorShare += fee * DOCTOR_SHARE_PERCENTAGE;
                statement.clinicShare += fee * CLINIC_SHARE_PERCENTAGE;
                statement.completedAppointments += 1;
            } else {
                statementsToCreate.set(paymentId, {
                    id: '', // Firestore will generate this
                    paymentId: paymentId,
                    doctorId: doctor.id,
                    doctorName: doctor.name,
                    month: appMonth,
                    totalFees: fee,
                    doctorShare: fee * DOCTOR_SHARE_PERCENTAGE,
                    clinicShare: fee * CLINIC_SHARE_PERCENTAGE,
                    status: 'Due',
                    completedAppointments: 1,
                    paidDate: null,
                });
            }
        }
        
        if (statementsToCreate.size === 0) {
            toast({ title: "Up to Date", description: "No new completed appointments to generate statements for." });
            setIsGenerating(false);
            return;
        }

        const batch = writeBatch(db);
        statementsToCreate.forEach(statement => {
            const docRef = doc(collection(db, 'payment'));
            batch.set(docRef, statement);
        });
        await batch.commit();

        toast({ title: "Success", description: `${statementsToCreate.size} new payment statement(s) generated.` });
        fetchPayments(); // Refresh the list

    } catch (error) {
      console.error("Error generating statements:", error);
      toast({ title: "Error", description: "Failed to generate statements.", variant: "destructive" });
    } finally {
      setIsGenerating(false);
    }
  }

  const handleMarkAsPaid = async (paymentId: string) => {
    if (!paymentId) {
        toast({ title: "Error", description: "Invalid payment ID.", variant: "destructive" });
        return;
    }
    try {
        const paymentRef = doc(db, 'payment', paymentId);
        await updateDoc(paymentRef, {
            status: 'Paid',
            paidDate: format(new Date(), 'yyyy-MM-dd')
        });
        toast({ title: "Success", description: "Payment marked as paid." });
        fetchPayments(); // Refresh list
    } catch(error) {
        console.error("Error updating payment status:", error);
        toast({ title: "Error", description: "Failed to update payment status.", variant: "destructive" });
    }
  }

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
                Generate and track monthly payments for doctors based on completed appointments.
                </CardDescription>
            </div>
            <Button onClick={generateStatements} disabled={isGenerating}>
                {isGenerating ? 'Generating...' : 'Generate Monthly Statements'}
            </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Month</TableHead>
              <TableHead>Doctor</TableHead>
              <TableHead className="text-right">Completed Appts</TableHead>
              <TableHead className="text-right">Amount Due</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => (
                <TableRow key={payment.paymentId}>
                  <TableCell className="font-medium">{format(new Date(payment.month), 'MMMM yyyy')}</TableCell>
                  <TableCell>{payment.doctorName}</TableCell>
                  <TableCell className="text-right">{payment.completedAppointments}</TableCell>
                  <TableCell className="text-right font-semibold text-destructive">{formatCurrency(payment.doctorShare)}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant={payment.status === 'Paid' ? 'default' : 'secondary'} className={payment.status === 'Paid' ? 'bg-green-500/80 text-white' : 'bg-yellow-500/80 text-white'}>
                      {payment.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {payment.status === 'Due' ? (
                       <Button size="sm" onClick={() => handleMarkAsPaid(payment.id)}>
                         Mark as Paid
                       </Button>
                    ) : (
                        <span className="text-sm text-muted-foreground">Paid on {payment.paidDate}</span>
                    )}
                  </TableCell>
                </TableRow>
            ))}
            {payments.length === 0 && (
                <TableRow>
                    <TableCell colSpan={6} className="text-center">No payment statements found. Try generating them.</TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
