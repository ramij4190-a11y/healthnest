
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
  FormDescription,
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
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';

const daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const doctorFormSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(10, 'Phone number must be at least 10 digits'),
  dob: z.string().min(1, 'Date of birth is required'),
  username: z.string().min(1, 'Username is required'),
  password: z.string().optional(),
  specialization: z.string().min(1, 'Specialization is required'),
  year_of_registration: z.string().min(4, 'Invalid year'),
  city: z.string().min(1, 'City is required'),
  clinic_name: z.string().min(1, 'Clinic name is required'),
  clinic_address: z.string().min(1, 'Clinic address is required'),
  open_time: z.string().min(1, 'Open time is required'),
  close_time: z.string().min(1, 'Close time is required'),
  fees: z.coerce.number().min(0, 'Fees cannot be negative'),
  clinicShare: z.coerce.number().min(0, "Clinic share cannot be negative"),
  rating: z.coerce.number().min(0).max(5, 'Rating must be between 0 and 5'),
  profile_image_url: z.string().url('Invalid URL').optional().or(z.literal('')),
  availabilities: z.array(z.string()).refine((value) => value.some((item) => item), {
    message: "You have to select at least one availability type.",
  }),
  availableDays: z.array(z.string()).refine((value) => value.length > 0, {
    message: 'Please select at least one available day.'
  })
});

type DoctorFormValues = z.infer<typeof doctorFormSchema>;

interface DoctorFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  doctor?: Doctor | null;
  onFormSubmit: () => void;
}

const availabilityItems = [
    { id: 'in-person', label: 'In-Person' },
    { id: 'telemedicine', label: 'Telemedicine' },
]

const initialDoctorValues = {
    name: '',
    email: '',
    phone: '',
    dob: '',
    username: '',
    password: '',
    specialization: '',
    year_of_registration: '',
    city: '',
    clinic_name: '',
    clinic_address: '',
    open_time: '',
    close_time: '',
    fees: 0,
    clinicShare: 0,
    rating: 5,
    profile_image_url: '',
    availabilities: ['in-person'],
    availableDays: [],
};

export function DoctorFormDialog({
  isOpen,
  onOpenChange,
  doctor,
  onFormSubmit,
}: DoctorFormDialogProps) {
  const { toast } = useToast();
  const form = useForm<DoctorFormValues>({
    resolver: zodResolver(doctorFormSchema),
    defaultValues: initialDoctorValues,
  });

  useEffect(() => {
    if (isOpen) {
        if (doctor) {
            form.reset({
                ...doctor,
                password: '', // Do not pre-fill password for editing
                fees: doctor.fees || 0,
                clinicShare: doctor.clinicShare || 0,
                rating: doctor.rating || 5,
                profile_image_url: doctor.profile_image_url || '',
                availableDays: doctor.availableDays || [],
            });
        } else {
            form.reset(initialDoctorValues);
        }
    }
  }, [doctor, form, isOpen]);

  const onSubmit = async (data: DoctorFormValues) => {
    try {
        const submissionData: Partial<Doctor> = {
            ...data,
            profile_image_url: data.profile_image_url || `https://placehold.co/100x100.png`
        };

      if (!data.password) {
        delete submissionData.password;
      }


      if (doctor) {
        // Update existing doctor
        const docRef = doc(db, 'doctor', doctor.id);
        await updateDoc(docRef, submissionData);
        toast({ title: 'Success', description: 'Doctor updated successfully.' });
      } else {
        // Add new doctor
        if (!submissionData.password) {
          toast({ title: 'Error', description: 'Password is required for new doctors.', variant: 'destructive'});
          return;
        }
        await addDoc(collection(db, 'doctor'), submissionData);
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
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{doctor ? 'Edit Doctor' : 'Add New Doctor'}</DialogTitle>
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
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder={doctor ? "Leave blank to keep unchanged" : "Set a password"} {...field} />
                  </FormControl>
                  <FormDescription>
                    {doctor ? "Leave blank to keep the current password." : "Set a password for the new doctor."}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. 9876543210" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="dob"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date of Birth</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="specialization"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Specialization</FormLabel>
                  <FormControl>
                    <Textarea placeholder="e.g. Cardiology&#10;MBBS, MD" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="year_of_registration"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Year of Registration</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. 2024" {...field} />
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
                    <Input placeholder="e.g. Sehara" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="clinic_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Clinic Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Dactar Khana" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="clinic_address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Clinic Address</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. Sehara, Burdwan" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="open_time"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Opening Time</FormLabel>
                  <FormControl>
                    <Input type="time" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="close_time"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Closing Time</FormLabel>
                  <FormControl>
                    <Input type="time" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="fees"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Consultation Fees</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="e.g. 500" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="clinicShare"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Clinic Share (per Appt.)</FormLabel>
                  <FormControl>
                    <Input type="number" placeholder="e.g. 100" {...field} />
                  </FormControl>
                   <FormDescription>
                    The portion of the fee that the clinic keeps.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
              control={form.control}
              name="rating"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Rating</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.1" placeholder="e.g. 4.5" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="profile_image_url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Profile Image URL</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. https://example.com/image.png" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
             <FormField
                control={form.control}
                name="availabilities"
                render={() => (
                    <FormItem>
                    <div className="mb-4">
                        <FormLabel>Consultation Type</FormLabel>
                        <FormDescription>
                        Select the types of consultation available.
                        </FormDescription>
                    </div>
                    <div className="flex gap-4">
                    {availabilityItems.map((item) => (
                        <FormField
                        key={item.id}
                        control={form.control}
                        name="availabilities"
                        render={({ field }) => {
                            return (
                            <FormItem
                                key={item.id}
                                className="flex flex-row items-start space-x-3 space-y-0"
                            >
                                <FormControl>
                                <Checkbox
                                    checked={field.value?.includes(item.id)}
                                    onCheckedChange={(checked) => {
                                    return checked
                                        ? field.onChange([...(field.value || []), item.id])
                                        : field.onChange(
                                            (field.value || []).filter(
                                            (value) => value !== item.id
                                            )
                                        )
                                    }}
                                />
                                </FormControl>
                                <FormLabel className="font-normal">
                                {item.label}
                                </FormLabel>
                            </FormItem>
                            )
                        }}
                        />
                    ))}
                    </div>
                    <FormMessage />
                    </FormItem>
                )}
                />

             <FormField
                control={form.control}
                name="availableDays"
                render={() => (
                    <FormItem className="md:col-span-2">
                    <div className="mb-4">
                        <FormLabel>Available Days of the Week</FormLabel>
                        <FormDescription>
                         Select the days the doctor is available for appointments.
                        </FormDescription>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {daysOfWeek.map((day) => (
                        <FormField
                        key={day}
                        control={form.control}
                        name="availableDays"
                        render={({ field }) => {
                            return (
                            <FormItem
                                key={day}
                                className="flex flex-row items-start space-x-3 space-y-0"
                            >
                                <FormControl>
                                <Checkbox
                                    checked={field.value?.includes(day)}
                                    onCheckedChange={(checked) => {
                                    return checked
                                        ? field.onChange([...(field.value || []), day])
                                        : field.onChange(
                                            (field.value || []).filter(
                                            (value) => value !== day
                                            )
                                        )
                                    }}
                                />
                                </FormControl>
                                <FormLabel className="font-normal">
                                {day}
                                </FormLabel>
                            </FormItem>
                            )
                        }}
                        />
                    ))}
                    </div>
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
                {form.formState.isSubmitting ? 'Saving...' : 'Save'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

    