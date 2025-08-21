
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
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
  } from "@/components/ui/collapsible"
import { Button } from '@/components/ui/button';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Doctor, Appointment, DoctorPayment, DoctorPaymentSummary } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format, parseISO } from 'date-fns';
import { ChevronsUpDown, History, Receipt } from 'lucide-react';
import { PaymentUpdateDialog } from './_components/payment-update-dialog';

export default function PaymentsPage() {
  const [paymentSummaries, setPaymentSummaries] = useState<DoctorPaymentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedDoctorSummary, setSelectedDoctorSummary] = useState<DoctorPaymentSummary | null>(null);
  const { toast } = useToast();


  useEffect(() => {
    setLoading(true);

    const qDoctors = query(collection(db, 'doctor'));
    const qAppointments = query(collection(db, 'appointment'));
    const qPayments = query(collection(db, 'doctor_payments'));

    const unsubDoctors = onSnapshot(qDoctors, (doctorSnapshot) => {
        const doctors = doctorSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor));
        
        const unsubAppointments = onSnapshot(qAppointments, (appointmentSnapshot) => {
            const appointments = appointmentSnapshot.docs.map(doc => doc.data() as Appointment);
            const completedAppointments = appointments.filter(a => a.status === 'Completed');

            const unsubPayments = onSnapshot(qPayments, (paymentSnapshot) => {
                const payments = paymentSnapshot.docs.map(doc => ({id: doc.id, ...doc.data() } as DoctorPayment));

                const summaries = doctors.map(doctor => {
                    const doctorAppointments = completedAppointments.filter(a => a.doctorId === doctor.id);
                    const totalAppointments = doctorAppointments.length;
                    const totalFees = totalAppointments * doctor.fees;

                    const doctorPayments = payments.filter(p => p.doctorId === doctor.id);
                    const totalPaid = doctorPayments.reduce((acc, p) => acc + p.amountPaid, 0);
                    const totalDue = totalFees - totalPaid;
                    
                    const sortedPayments = doctorPayments.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                    const lastPaymentDate = sortedPayments.length > 0 ? sortedPayments[0].date : null;

                    return {
                        doctor,
                        totalAppointments,
                        totalFees,
                        totalPaid,
                        totalDue,
                        lastPaymentDate,
                        paymentHistory: sortedPayments,
                    };
                });

                setPaymentSummaries(summaries);
                setLoading(false);
            }, (error) => {
                console.error("Error fetching payments:", error);
                toast({ title: "Error", description: "Could not fetch payment data.", variant: "destructive" });
                setLoading(false);
            });

            return () => unsubPayments();
        });

        return () => unsubAppointments();
    }, (error) => {
        console.error("Error fetching doctors:", error);
        toast({ title: "Error", description: "Could not fetch doctors data.", variant: "destructive" });
        setLoading(false);
    });

    return () => unsubDoctors();
  }, [toast]);
  

  const handleUpdateClick = (summary: DoctorPaymentSummary) => {
    setSelectedDoctorSummary(summary);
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
                <CardTitle>Doctor Payment Management</CardTitle>
                <CardDescription>
                Track and manage payments for doctors based on completed appointments.
                </CardDescription>
            </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Doctor</TableHead>
              <TableHead className="text-right">Patients Treated</TableHead>
              <TableHead className="text-right">Total Fees</TableHead>
              <TableHead className="text-right">Paid Amount</TableHead>
              <TableHead className="text-right">Due Amount</TableHead>
              <TableHead>Last Payment</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paymentSummaries.map((summary) => (
                <Collapsible asChild key={summary.doctor.id}>
                    <>
                    <TableRow>
                        <TableCell className="font-medium">{summary.doctor.name}</TableCell>
                        <TableCell className="text-right">{summary.totalAppointments}</TableCell>
                        <TableCell className="text-right">{formatCurrency(summary.totalFees)}</TableCell>
                        <TableCell className="text-right text-green-600">{formatCurrency(summary.totalPaid)}</TableCell>
                        <TableCell className="text-right font-semibold text-destructive">{formatCurrency(summary.totalDue)}</TableCell>
                        <TableCell>
                            {summary.lastPaymentDate ? format(parseISO(summary.lastPaymentDate), 'PP') : 'N/A'}
                        </TableCell>
                        <TableCell className="text-right flex items-center justify-end gap-2">
                            <Button size="sm" onClick={() => handleUpdateClick(summary)}>
                                <Receipt className="mr-2 h-4 w-4" />
                                Update Payment
                            </Button>
                            {summary.paymentHistory.length > 0 && (
                                <CollapsibleTrigger asChild>
                                    <Button variant="outline" size="icon" className="h-9 w-9">
                                        <ChevronsUpDown className="h-4 w-4" />
                                        <span className="sr-only">Toggle History</span>
                                    </Button>
                                </CollapsibleTrigger>
                            )}
                        </TableCell>
                    </TableRow>
                    {summary.paymentHistory.length > 0 && (
                        <CollapsibleContent asChild>
                            <TableRow>
                                <TableCell colSpan={7} className="p-0">
                                    <div className="p-4 bg-muted/50">
                                        <div className="flex items-center gap-2 mb-2">
                                          <History className="h-5 w-5" />
                                          <h4 className="font-semibold">Payment History for {summary.doctor.name}</h4>
                                        </div>
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Date</TableHead>
                                                    <TableHead className="text-right">Amount Paid</TableHead>
                                                    <TableHead className="text-right">Remaining Due After Txn</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {summary.paymentHistory.map(p => (
                                                    <TableRow key={p.id}>
                                                        <TableCell>{format(parseISO(p.date), 'Pp')}</TableCell>
                                                        <TableCell className="text-right">{formatCurrency(p.amountPaid)}</TableCell>
                                                        <TableCell className="text-right font-medium text-destructive">{formatCurrency(p.remainingDue)}</TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </TableCell>
                            </TableRow>
                        </CollapsibleContent>
                    )}
                    </>
                </Collapsible>
            ))}
            {paymentSummaries.length === 0 && (
                <TableRow>
                    <TableCell colSpan={7} className="text-center">No doctors found.</TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
    <PaymentUpdateDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        summary={selectedDoctorSummary}
        onFormSubmit={() => setIsFormOpen(false)} // Real-time listener handles UI update
    />
    </>
  );
}
