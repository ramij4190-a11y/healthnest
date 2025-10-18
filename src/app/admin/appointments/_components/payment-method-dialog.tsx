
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { doc, getDocs, collection, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor, PaymentMethod } from '@/lib/types';
import { IndianRupee } from 'lucide-react';

const paymentSchema = z.object({
  paymentMethod: z.enum(['Cash', 'UPI', 'Card', 'Free'], {
    required_error: 'You need to select a payment method.',
  }),
  paymentDetails: z.string().optional(),
});

type PaymentFormValues = z.infer<typeof paymentSchema>;

interface PaymentMethodDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  appointment: Appointment | null;
  doctor: Doctor | undefined;
  onFormSubmit: () => void;
}

export function PaymentMethodDialog({
  isOpen,
  onOpenChange,
  appointment,
  doctor,
  onFormSubmit,
}: PaymentMethodDialogProps) {
  const { toast } = useToast();
  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      paymentMethod: 'Cash',
      paymentDetails: '',
    },
  });

  const paymentMethod = form.watch('paymentMethod');
  const isEditing = appointment?.paymentStatus === 'Paid';
  const wasPreviouslyFree = appointment?.paymentMethod === 'Free';

  useEffect(() => {
    if (isOpen && appointment) {
        form.reset({
            paymentMethod: appointment.paymentMethod || 'Cash',
            paymentDetails: appointment.paymentDetails || '',
        });
    } else if (isOpen) {
        form.reset({
            paymentMethod: 'Cash',
            paymentDetails: '',
        });
    }
  }, [isOpen, appointment, form]);

  const onSubmit = async (data: PaymentFormValues) => {
    if (!appointment || !doctor) return;

    try {
      const batch = writeBatch(db);
      const appointmentRef = doc(db, 'appointment', appointment.id);

      const isFree = data.paymentMethod === 'Free';
      let totalFee;

      if (isFree) {
          totalFee = 0;
      } else if (wasPreviouslyFree && isEditing) {
          // If changing from 'Free' to a paid method, use default fees.
          totalFee = (doctor.fees || 0) + (doctor.clinicShare || 0);
      } else {
          // For all other cases, use existing logic.
          totalFee = appointment.manualFee !== null && appointment.manualFee !== undefined
              ? appointment.manualFee
              : (doctor.fees || 0) + (doctor.clinicShare || 0);
      }

      const paymentData: Partial<Appointment> = {
          paymentMethod: data.paymentMethod,
          paymentDetails: data.paymentDetails || '',
          amountPaid: totalFee,
      };

      if (!isEditing) {
          const allDocs = await getDocs(collection(db, 'appointment'));
          paymentData.billNumber = `HNB-${new Date().getFullYear()}-${(allDocs.size + 1).toString().padStart(3, '0')}`;
          paymentData.paymentStatus = 'Paid';
      }
      
      batch.update(appointmentRef, paymentData as any);

      await batch.commit();

      toast({
        title: 'Success',
        description: `Payment has been successfully ${isEditing ? 'updated' : 'recorded'}.`,
      });

      onFormSubmit();
    } catch (error) {
      console.error('Error processing payment:', error);
      toast({
        title: 'Error',
        description: `Failed to ${isEditing ? 'update' : 'record'} payment.`,
        variant: 'destructive',
      });
    }
  };
  
  const totalFee = appointment?.manualFee !== null && appointment?.manualFee !== undefined
    ? appointment.manualFee
    : doctor ? (doctor.fees || 0) + (doctor.clinicShare || 0) : 0;


  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Payment Method' : 'Record Payment'}</DialogTitle>
          <DialogDescription>
            Select the payment method for {appointment?.patientName}. <br/>
            Total amount to be paid: <strong>₹{totalFee}</strong>
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="paymentMethod"
              render={({ field }) => (
                <FormItem className="space-y-3">
                  <FormLabel>Payment Method</FormLabel>
                  <FormControl>
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="grid grid-cols-2 gap-4"
                    >
                      <FormItem className="flex items-center space-x-3 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="Cash" />
                        </FormControl>
                        <FormLabel className="font-normal">Cash</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-3 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="UPI" />
                        </FormControl>
                        <FormLabel className="font-normal">UPI</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-3 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="Card" />
                        </FormControl>
                        <FormLabel className="font-normal">Card</FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center space-x-3 space-y-0">
                        <FormControl>
                          <RadioGroupItem value="Free" />
                        </FormControl>
                        <FormLabel className="font-normal">Free</FormLabel>
                      </FormItem>
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {paymentMethod === 'UPI' && (
              <FormField
                control={form.control}
                name="paymentDetails"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>UPI ID / Number (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., 9876543210@upi" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {paymentMethod === 'Card' && (
              <FormField
                control={form.control}
                name="paymentDetails"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last 4 Digits of Card (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., 1234" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="ghost">Cancel</Button>
              </DialogClose>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                <IndianRupee className="mr-2 h-4 w-4" />
                {form.formState.isSubmitting ? 'Processing...' : isEditing ? 'Update Payment' : 'Confirm Payment'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
