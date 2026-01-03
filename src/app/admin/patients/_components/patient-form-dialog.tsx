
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
import { collection, addDoc, updateDoc, doc, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Patient, Doctor } from '@/lib/types';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { format } from 'date-fns';

const patientFormSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  phone: z.string().min(10, 'Phone number must be at least 10 digits'),
  age: z.coerce.number().optional(),
  gender: z.enum(['Male', 'Female', 'Other']),
  address: z.string().optional(),
  city: z.string().optional(),
  assignedDoctorId: z.string().optional(),
  lastVisit: z.string().optional(),
  medicalHistory: z.string().optional(),
  weight: z.coerce.number().optional(),
  height_feet: z.coerce.number().int().optional(),
  height_inch: z.coerce.number().int().min(0).max(11).optional(),
  profile_image_url: z.string().url('Invalid URL').optional().or(z.literal('')),
  bp: z.string().optional(),
});

type PatientFormValues = z.infer<typeof patientFormSchema>;

interface PatientFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  patient?: Patient | null;
  doctors: Doctor[];
  onFormSubmit: () => void;
}

const initialPatientValues = {
    name: '',
    email: '',
    phone: '',
    age: undefined,
    gender: 'Male' as const,
    address: '',
    city: '',
    assignedDoctorId: '',
    lastVisit: format(new Date(), 'yyyy-MM-dd'),
    medicalHistory: '',
    weight: undefined,
    height_feet: undefined,
    height_inch: undefined,
    profile_image_url: '',
    bp: '',
};


export function PatientFormDialog({
  isOpen,
  onOpenChange,
  patient,
  doctors,
  onFormSubmit,
}: PatientFormDialogProps) {
  const { toast } = useToast();
  const form = useForm<PatientFormValues>({
    resolver: zodResolver(patientFormSchema),
    defaultValues: initialPatientValues,
  });

  useEffect(() => {
    if (isOpen) {
        if (patient) {
            form.reset({
              ...patient,
              age: patient.age || undefined,
              weight: patient.weight || undefined,
              height_feet: patient.height_feet || undefined,
              height_inch: patient.height_inch || undefined,
              bp: patient.bp || '',
            });
        } else {
            form.reset(initialPatientValues);
        }
    }
  }, [patient, form, isOpen]);
  
  const onSubmit = async (data: PatientFormValues) => {
    try {
        const submissionData = {
            ...data,
            age: data.age || 0,
            weight: data.weight || 0,
            height_feet: data.height_feet || 0,
            height_inch: data.height_inch || 0,
            profile_image_url: data.profile_image_url || `https://placehold.co/100x100.png`
        };

      if (patient) {
        // Update existing patient
        const docRef = doc(db, 'patient', patient.id);
        await updateDoc(docRef, submissionData as Partial<Patient>);
        toast({ title: 'Success', description: 'Patient updated successfully.' });
      } else {
        const allPatientsSnapshot = await getDocs(collection(db, 'patient'));
        const newUniqueId = `HNB-P${allPatientsSnapshot.size + 1}`;
        // Add new patient
        await addDoc(collection(db, 'patient'), {
            ...submissionData,
            uniqueId: newUniqueId
        });
        toast({ title: 'Success', description: 'Patient added successfully.' });
      }
      onFormSubmit();
      onOpenChange(false);
    } catch (error) {
      console.error('Error saving patient:', error);
      toast({
        title: 'Error',
        description: 'Failed to save patient information.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{patient ? 'Edit Patient' : 'Add New Patient'}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <ScrollArea className="h-[60vh] p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full Name <span className="text-destructive">*</span></FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Jane Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
               <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone <span className="text-destructive">*</span></FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. 9876543210" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. name@example.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
               <FormField
                control={form.control}
                name="age"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Age</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="e.g. 30" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
               <FormField
                control={form.control}
                name="gender"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Gender <span className="text-destructive">*</span></FormLabel>
                     <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select gender" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Male">Male</SelectItem>
                          <SelectItem value="Female">Female</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. 123 Main St" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="city"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>City</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Townsville" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="assignedDoctorId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Assign Doctor</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a doctor" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {doctors.map(doctor => (
                          <SelectItem key={doctor.id} value={doctor.id}>{doctor.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                 <FormField
                    control={form.control}
                    name="weight"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Weight (kg)</FormLabel>
                        <FormControl>
                            <Input type="number" placeholder="e.g. 70" {...field} value={field.value ?? ''}/>
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                <FormField
                    control={form.control}
                    name="lastVisit"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Last Visit</FormLabel>
                        <FormControl>
                            <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
              </div>
               <div className="grid grid-cols-2 gap-4">
                 <FormField
                    control={form.control}
                    name="height_feet"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Height (ft)</FormLabel>
                        <FormControl>
                            <Input type="number" placeholder="e.g. 5" {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                <FormField
                    control={form.control}
                    name="height_inch"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Height (in)</FormLabel>
                        <FormControl>
                            <Input type="number" placeholder="e.g. 9" {...field} value={field.value ?? ''} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
              </div>
               <FormField
                  control={form.control}
                  name="bp"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>BP (mmHg)</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., 120/80" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              <FormField
                control={form.control}
                name="medicalHistory"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Medical History</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Describe patient's medical history..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="profile_image_url"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Profile Image URL</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. https://example.com/image.png" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </ScrollArea>
            <DialogFooter>
               <DialogClose asChild>
                <Button type="button" variant="ghost">Cancel</Button>
               </DialogClose>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Saving...' : 'Save Patient'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
