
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
import { format } from 'date-fns';
import { PaymentUpdateDialog } from './_components/payment-update-dialog';

const DOCTOR_SHARE_PERCENTAGE = 0.8;
const CLINIC_SHARE_PERCENTAGE = 0.2;

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const { toast } = useToast();

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const paymentsSnapshot = await getDocs(collection(db, 'payment'));
      const paymentData = paymentsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Payment));
      
      const validPayments = paymentData.filter(p => p.month && p.doctorName);
      
      setPayments(validPayments.sort((a, b) => (b.month || '').localeCompare(a.month || '') || (a.doctorName || '').localeCompare(b.doctorName || '')));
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
        const completedAppointments = appointmentsSnapshot.docs.map(doc => ({id: doc.id, ...doc.data()} as Appointment));
        const existingPayments = new Map(paymentsSnapshot.docs.map(doc => [(doc.data() as Payment).paymentId, {id: doc.id, ...doc.data()} as Payment]));
        
        const statementsToUpdate = new Map<string, Payment>();

        for (const app of completedAppointments) {
            const doctor = doctors.find(d => d.id === app.doctorId);
            if (!doctor) continue;

            const appMonth = format(new Date(app.date), 'yyyy-MM');
            const paymentId = `${app.doctorId}-${appMonth}`;
            
            const fee = doctor.fees;

            if (statementsToUpdate.has(paymentId)) {
                const statement = statementsToUpdate.get(paymentId)!;
                statement.totalFees += fee;
                statement.completedAppointments += 1;
            } else {
                 const existingPayment = existingPayments.get(paymentId);
                 
                 statementsToUpdate.set(paymentId, {
                    id: existingPayment?.id || '', // Will be set properly before writing
                    paymentId: paymentId,
                    doctorId: doctor.id,
                    doctorName: doctor.name,
                    month: appMonth,
                    totalFees: fee,
                    doctorShare: 0, 
                    clinicShare: 0,
                    amountPaid: existingPayment?.amountPaid || 0,
                    amountDue: 0, 
                    status: existingPayment?.status || 'Due',
                    completedAppointments: 1,
                    lastUpdated: new Date().toISOString(),
                });
            }
        }

        const batch = writeBatch(db);
        let updatesCount = 0;
        
        statementsToUpdate.forEach(statement => {
            statement.doctorShare = statement.totalFees * DOCTOR_SHARE_PERCENTAGE;
            statement.clinicShare = statement.totalFees * CLINIC_SHARE_PERCENTAGE;
            
            const amountDue = statement.doctorShare - (statement.amountPaid || 0);
            statement.amountDue = amountDue > 0 ? amountDue : 0;

            if (statement.amountDue <= 0) {
                statement.status = 'Paid';
            } else if (statement.amountPaid > 0) {
                statement.status = 'Partially Paid';
            } else {
                statement.status = 'Due';
            }
            
            if (statement.amountPaid === 0) {
              statement.amountDue = statement.doctorShare;
            }


            const existing = existingPayments.get(statement.paymentId);
            if (!existing || existing.completedAppointments !== statement.completedAppointments || existing.totalFees !== statement.totalFees || existing.amountPaid !== statement.amountPaid) {
                 const docRef = existing ? doc(db, 'payment', existing.id) : doc(collection(db, 'payment'));
                 if (!existing) {
                    statement.id = docRef.id;
                 }
                 batch.set(docRef, {...statement});
                 updatesCount++;
            }
        });
        
        if (updatesCount === 0) {
            toast({ title: "Up to Date", description: "No new completed appointments to generate statements for." });
            setIsGenerating(false);
            return;
        }

        await batch.commit();

        toast({ title: "Success", description: `${updatesCount} payment statement(s) were created or updated.` });
        fetchPayments();

    } catch (error) {
      console.error("Error generating statements:", error);
      toast({ title: "Error", description: "Failed to generate statements.", variant: "destructive" });
    } finally {
      setIsGenerating(false);
    }
  }
  
  const handleUpdateClick = (payment: Payment) => {
    setSelectedPayment(payment);
    setIsFormOpen(true);
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount || 0);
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
    <>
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
                {isGenerating ? 'Generating...' : 'Generate/Update Statements'}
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
              <TableHead className="text-right">Total Payable</TableHead>
              <TableHead className="text-right">Amount Paid</TableHead>
              <TableHead className="text-right">Amount Due</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead>Last Updated</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => (
                <TableRow key={payment.paymentId}>
                  <TableCell className="font-medium">{payment.month ? format(new Date(payment.month), 'MMMM yyyy') : 'N/A'}</TableCell>
                  <TableCell>{payment.doctorName}</TableCell>
                  <TableCell className="text-right">{payment.completedAppointments}</TableCell>
                  <TableCell className="text-right">{formatCurrency(payment.doctorShare)}</TableCell>
                  <TableCell className="text-right text-green-600">{formatCurrency(payment.amountPaid)}</TableCell>
                  <TableCell className="text-right font-semibold text-destructive">{formatCurrency(payment.amountDue)}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant={payment.status === 'Paid' ? 'default' : payment.status === 'Partially Paid' ? 'secondary' : 'destructive'} 
                           className={
                            payment.status === 'Paid' ? 'bg-green-500/80 text-white' : 
                            payment.status === 'Partially Paid' ? 'bg-blue-500/80 text-white' : 
                            ''}>
                      {payment.status}
                    </Badge>
                  </TableCell>
                   <TableCell>
                    {payment.lastUpdated ? format(new Date(payment.lastUpdated), 'Pp') : 'N/A'}
                  </TableCell>
                  <TableCell className="text-right">
                    {payment.status !== 'Paid' ? (
                       <Button size="sm" onClick={() => handleUpdateClick(payment)}>
                         Update Payment
                       </Button>
                    ) : (
                        <span className="text-sm text-muted-foreground">Fully Paid</span>
                    )}
                  </TableCell>
                </TableRow>
            ))}
            {payments.length === 0 && (
                <TableRow>
                    <TableCell colSpan={9} className="text-center">No payment statements found. Try generating them.</TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
    <PaymentUpdateDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        payment={selectedPayment}
        onFormSubmit={fetchPayments}
    />
    </>
  );
}

    