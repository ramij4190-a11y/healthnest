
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
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Payment } from '@/lib/types';
import { format } from 'date-fns';

const paymentUpdateSchema = z.object({
  paymentAmount: z.coerce.number().positive("Payment amount must be a positive number."),
});

type PaymentUpdateFormValues = z.infer<typeof paymentUpdateSchema>;

interface PaymentUpdateDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  payment: Payment | null;
  onFormSubmit: () => void;
}

export function PaymentUpdateDialog({
  isOpen,
  onOpenChange,
  payment,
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
    if (isOpen && payment) {
      form.reset({
        paymentAmount: payment.amountDue || 0,
      });
    }
  }, [payment, form, isOpen]);

  const onSubmit = async (data: PaymentUpdateFormValues) => {
    if (!payment) return;

    try {
        const newAmountPaid = (payment.amountPaid || 0) + data.paymentAmount;
        const newAmountDue = payment.doctorShare - newAmountPaid;

        let newStatus: 'Paid' | 'Due' | 'Partially Paid';
        if (newAmountDue <= 0) {
            newStatus = 'Paid';
        } else if (newAmountPaid > 0) {
            newStatus = 'Partially Paid';
        } else {
            newStatus = 'Due';
        }

      const docRef = doc(db, 'payment', payment.id);
      await updateDoc(docRef, {
        amountPaid: newAmountPaid,
        amountDue: newAmountDue > 0 ? newAmountDue : 0,
        status: newStatus,
        lastUpdated: format(new Date(), 'yyyy-MM-dd')
      });
      toast({ title: 'Success', description: 'Payment updated successfully.' });
      
      onFormSubmit();
      onOpenChange(false);
    } catch (error) {
      console.error('Error updating payment:', error);
      toast({
        title: 'Error',
        description: 'Failed to update payment.',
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
            Record a payment for {payment?.doctorName} for {payment?.month ? format(new Date(payment.month), 'MMMM yyyy') : ''}.
          </DialogDescription>
        </DialogHeader>
        {payment && (
             <div className="text-sm">
                <p><strong>Total Payable:</strong> {formatCurrency(payment.doctorShare)}</p>
                <p><strong>Amount Already Paid:</strong> {formatCurrency(payment.amountPaid || 0)}</p>
                <p className="font-bold text-destructive"><strong>Current Amount Due:</strong> {formatCurrency(payment.amountDue || 0)}</p>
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
