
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
import { collection, addDoc, updateDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Doctor } from '@/lib/types';

const doctorFormSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  specialty: z.string().min(1, 'Specialty is required'),
  username: z.string().min(1, 'Username is required'),
});

type DoctorFormValues = z.infer<typeof doctorFormSchema>;

interface DoctorFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  doctor?: Doctor | null;
  onFormSubmit: () => void;
}

export function DoctorFormDialog({
  isOpen,
  onOpenChange,
  doctor,
  onFormSubmit,
}: DoctorFormDialogProps) {
  const { toast } = useToast();
  const form = useForm<DoctorFormValues>({
    resolver: zodResolver(doctorFormSchema),
    defaultValues: {
      name: '',
      specialty: '',
      username: '',
    },
  });

  useEffect(() => {
    if (doctor) {
      form.reset({
        name: doctor.name,
        specialty: doctor.specialty,
        username: doctor.username,
      });
    } else {
      form.reset({
        name: '',
        specialty: '',
        username: '',
      });
    }
  }, [doctor, form, isOpen]);

  const onSubmit = async (data: DoctorFormValues) => {
    try {
      if (doctor) {
        // Update existing doctor
        const docRef = doc(db, 'doctor', doctor.id);
        await updateDoc(docRef, {
            ...data,
        });
        toast({ title: 'Success', description: 'Doctor updated successfully.' });
      } else {
        // Add new doctor
        await addDoc(collection(db, 'doctor'), {
          ...data,
          avatar: `https://placehold.co/100x100.png`,
        });
        toast({ title: 'Success', description: 'Doctor added successfully.' });
      }
      onFormSubmit();
      onOpenChange(false);
    } catch (error) {
      console.error('Error saving doctor:', error);
      toast({
        title: 'Error',
        description: 'Failed to save doctor information.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{doctor ? 'Edit Doctor' : 'Add New Doctor'}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Dr. John Doe" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="specialty"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Specialty</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Cardiology" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. john.doe" {...field} />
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
                {form.formState.isSubmitting ? 'Saving...' : 'Save'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
