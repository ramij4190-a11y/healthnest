
'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { doc, addDoc, collection } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { DoctorPaymentSummary } from '@/lib/types';
import { format, parseISO } from 'date-fns';

const paymentUpdateSchema = z.object({
  paymentAmount: z.coerce.number().positive("Payment amount must be a positive number."),
});

type PaymentUpdateFormValues = z.infer<typeof paymentUpdateSchema>;

interface PaymentUpdateDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  summary: DoctorPaymentSummary | null;
  paymentDate: string; // The date for which the payment is being recorded
  onFormSubmit: () => void;
}

export function PaymentUpdateDialog({
  isOpen,
  onOpenChange,
  summary,
  paymentDate,
  onFormSubmit,
}: PaymentUpdateDialogProps) {
  const { toast } = useToast();
  const form = useForm<PaymentUpdateFormValues>({
    resolver: zodResolver(paymentUpdateSchema),
    defaultValues: {
      paymentAmount: 0,
    },
  });

  useEffect(() => {
    if (isOpen && summary) {
      form.reset({
        paymentAmount: summary.totalDue > 0 ? summary.totalDue : 0,
      });
    }
  }, [summary, form, isOpen]);

  const onSubmit = async (data: PaymentUpdateFormValues) => {
    if (!summary) return;
    
    if (data.paymentAmount > summary.totalDue) {
        toast({
            title: "Error",
            description: "Paid amount cannot be greater than the due amount.",
            variant: "destructive",
        });
        return;
    }

    try {
      // Use the paymentDate passed from the parent component.
      // Add current time to the selected date to create a full timestamp.
      const paymentTimestamp = new Date(`${paymentDate}T${format(new Date(), 'HH:mm:ss')}`);

      const newRemainingDue = summary.totalDue - data.paymentAmount;

      const paymentRecord = {
        doctorId: summary.doctor.id,
        amountPaid: data.paymentAmount,
        date: paymentTimestamp.toISOString(),
        year: format(paymentTimestamp, 'yyyy'),
        remainingDue: newRemainingDue,
      };

      await addDoc(collection(db, 'doctor_payments'), paymentRecord);

      toast({ title: 'Success', description: 'Payment recorded successfully.' });
      
      onFormSubmit();
      onOpenChange(false);
    } catch (error) {
      console.error('Error recording payment:', error);
      toast({
        title: 'Error',
        description: 'Failed to record payment.',
        variant: 'destructive',
      });
    }
  };
  
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Update Payment</DialogTitle>
          <DialogDescription>
            Record a payment for {summary?.doctor.name} for the date {format(new Date(paymentDate), 'PP')}.
          </DialogDescription>
        </DialogHeader>
        {summary && (
             <div className="space-y-1 text-sm">
                <p><strong>Total Net Earnings (All Time):</strong> {formatCurrency(summary.totalNetEarnings)}</p>
                <p><strong>Total Already Paid (All Time):</strong> {formatCurrency(summary.totalPaid)}</p>
                <p className="font-bold text-lg text-destructive"><strong>Current Amount Due (All Time):</strong> {formatCurrency(summary.totalDue)}</p>
             </div>
        )}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <FormField
              control={form.control}
              name="paymentAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Amount to Pay Now</FormLabel>
                   <FormControl>
                    <Input type="number" step="0.01" {...field} />
                   </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <DialogFooter>
               <DialogClose asChild>
                <Button type="button" variant="ghost">Cancel</Button>
               </DialogClose>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Saving...' : 'Submit Payment'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
