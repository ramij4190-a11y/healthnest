
'use client';

import { useEffect, useState } from 'react';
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
import { collection, addDoc, updateDoc, doc, serverTimestamp, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor, Patient, AppointmentStatus } from '@/lib/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { format } from 'date-fns';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { Check, ChevronsUpDown } from 'lucide-react';


const appointmentFormSchema = z.object({
  patientId: z.string().optional(),
  patientName: z.string().min(1, 'Patient name is required'),
  patientContact: z.string().min(10, 'Patient contact is required'),
  age: z.coerce.number().optional(),
  city: z.string().optional(),
  gender: z.enum(['Male', 'Female', 'Other']).optional(),
  weight: z.coerce.number().optional(),
  bp: z.string().optional(),
  doctorId: z.string().min(1, 'Doctor is required'),
  appointmentDate: z.string().optional(),
  appointmentTime: z.string().optional(),
  reason: z.string().optional(),
  status: z.enum(['Pending', 'Confirmed', 'Completed', 'Cancelled', 'Rejected']),
  manualFee: z.coerce.number().optional(),
});

type AppointmentFormValues = z.infer<typeof appointmentFormSchema>;

interface AppointmentFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  appointment?: Appointment | null;
  patients: Patient[];
  doctors: Doctor[];
  onFormSubmit: () => void;
}

export function AppointmentFormDialog({
  isOpen,
  onOpenChange,
  appointment,
  patients,
  doctors,
  onFormSubmit,
}: AppointmentFormDialogProps) {
  const { toast } = useToast();
  const [isExistingPatient, setIsExistingPatient] = useState(true);
  const [popoverOpen, setPopoverOpen] = useState(false);

  const form = useForm<AppointmentFormValues>({
    resolver: zodResolver(
      z.discriminatedUnion('isExistingPatient', [
        z.object({
          isExistingPatient: z.literal(true),
          patientId: z.string().min(1, 'Please select a patient.'),
          doctorId: z.string().min(1, 'Please select a doctor.'),
          appointmentDate: z.string().optional(),
          appointmentTime: z.string().optional(),
          reason: z.string().optional(),
          status: z.enum(['Pending', 'Confirmed', 'Completed', 'Cancelled', 'Rejected']),
          patientName: z.string().optional(),
          patientContact: z.string().optional(),
          age: z.coerce.number().optional(),
          city: z.string().optional(),
          gender: z.enum(['Male', 'Female', 'Other']).optional(),
          weight: z.coerce.number().optional(),
          bp: z.string().optional(),
          manualFee: z.coerce.number().optional(),
        }),
        z.object({
          isExistingPatient: z.literal(false),
          patientName: z.string().min(1, 'Patient name is required'),
          patientContact: z.string().min(10, 'Patient contact is required'),
          gender: z.enum(['Male', 'Female', 'Other']),
          doctorId: z.string().min(1, 'Doctor is required'),
          appointmentDate: z.string().min(1, 'Date is required'),
          appointmentTime: z.string().min(1, 'Time is required'),
          status: z.enum(['Pending', 'Confirmed', 'Completed', 'Cancelled', 'Rejected']),
          age: z.coerce.number().optional(),
          city: z.string().optional(),
          weight: z.coerce.number().optional(),
          bp: z.string().optional(),
          reason: z.string().optional(),
          patientId: z.string().optional(),
          manualFee: z.coerce.number().optional(),
        }),
      ])
    ),
    defaultValues: {
      patientId: '',
      patientName: '',
      patientContact: '',
      age: undefined,
      city: '',
      gender: undefined,
      weight: undefined,
      bp: '',
      doctorId: '',
      appointmentDate: format(new Date(), 'yyyy-MM-dd'),
      appointmentTime: '',
      reason: '',
      status: 'Pending',
      isExistingPatient: true,
      manualFee: undefined,
    },
  });

  useEffect(() => {
    form.setValue('isExistingPatient', isExistingPatient);
  }, [isExistingPatient, form]);

  useEffect(() => {
    if (isOpen) {
      if (appointment) {
        const patientData = patients.find(p => p.id === appointment.patientId);
        setIsExistingPatient(!!appointment.patientId);
        form.reset({
            ...appointment,
            appointmentDate: appointment.appointmentDate || format(new Date(), 'yyyy-MM-dd'),
            appointmentTime: appointment.appointmentTime || '',
            isExistingPatient: !!appointment.patientId,
            bp: patientData?.bp || '',
            weight: patientData?.weight || undefined,
            manualFee: appointment.manualFee ?? undefined,
        });
      } else {
        setIsExistingPatient(true);
        form.reset({
          patientId: '',
          patientName: '',
          patientContact: '',
          age: undefined,
          city: '',
          gender: undefined,
          weight: undefined,
          bp: '',
          doctorId: '',
          appointmentDate: format(new Date(), 'yyyy-MM-dd'),
          appointmentTime: '',
          reason: '',
          status: 'Pending',
          isExistingPatient: true,
          manualFee: undefined,
        });
      }
    }
  }, [appointment, form, isOpen, patients]);

  const onSubmit = async (data: any) => {
    try {
      const batch = writeBatch(db);
      let patientId = data.patientId;
      let patientName = data.patientName;
      let patientContact = data.patientContact;

      if (isExistingPatient) {
        const selectedPatient = patients.find(p => p.id === data.patientId);
        if (selectedPatient) {
            patientName = selectedPatient.name;
            patientContact = selectedPatient.phone;
            const patientRef = doc(db, 'patient', selectedPatient.id);
            const updatedPatientData: Partial<Patient> = {};
            if (data.bp && data.bp !== selectedPatient.bp) {
                updatedPatientData.bp = data.bp;
            }
            if (data.weight && data.weight !== selectedPatient.weight) {
                updatedPatientData.weight = data.weight;
            }
             if (Object.keys(updatedPatientData).length > 0) {
                batch.update(patientRef, updatedPatientData);
            }
        } else {
            toast({ title: 'Error', description: 'Please select a valid existing patient.', variant: 'destructive'});
            return;
        }
      } else {
          const allPatientsSnapshot = await getDocs(collection(db, 'patient'));
          const newUniqueId = `HNB-P${allPatientsSnapshot.size + 1}`;
          const newPatientRef = doc(collection(db, 'patient'));
          patientId = newPatientRef.id;
          batch.set(newPatientRef, { 
              uniqueId: newUniqueId,
              name: data.patientName, 
              phone: data.patientContact,
              assignedDoctorId: data.doctorId,
              email: '', 
              age: data.age || 0,
              city: data.city || '', 
              gender: data.gender || 'Other', 
              weight: data.weight || 0,
              bp: data.bp || '', 
              lastVisit: data.appointmentDate || format(new Date(), 'yyyy-MM-dd'), 
              medicalHistory: 'New patient.', 
              profile_image_url: 'https://placehold.co/100x100.png',
              height_feet: 0, 
              height_inch: 0,
          });
      }


      const appointmentData: Partial<Appointment> & { status: AppointmentStatus } = {
          ...data,
          age: data.age || 0,
          weight: data.weight || 0,
          appointmentDate: data.appointmentDate || format(new Date(), 'yyyy-MM-dd'),
          patientId,
          patientName,
          patientContact,
          manualFee: data.manualFee !== undefined ? data.manualFee : null,
      }

      if (appointment) {
        const docRef = doc(db, 'appointment', appointment.id);
        if (appointment.paymentStatus === 'Paid' && data.manualFee !== undefined) {
          appointmentData.amountPaid = data.manualFee;
        }
        batch.update(docRef, appointmentData as any);
        toast({ title: 'Success', description: 'Appointment updated successfully.' });
      } else {
        const newData = {
          ...appointmentData,
          createdAt: serverTimestamp(),
          paymentStatus: 'Unpaid' as const,
        }
        const docRef = doc(collection(db, 'appointment'));
        batch.set(docRef, newData);
        toast({ title: 'Success', description: 'Appointment created successfully.' });
      }

      await batch.commit();
      onFormSubmit();
      onOpenChange(false);

    } catch (error) {
      console.error('Error saving appointment:', error);
      toast({
        title: 'Error',
        description: 'Failed to save appointment.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{appointment ? 'Edit Appointment' : 'Create Appointment'}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
             <ScrollArea className="h-[60vh] p-4 -mx-4">
               <div className="space-y-4 px-1">
                <div className="flex items-center space-x-2">
                    <Button type="button" variant={isExistingPatient ? "default" : "outline"} onClick={() => setIsExistingPatient(true)}>Existing Patient</Button>
                    <Button type="button" variant={!isExistingPatient ? "default" : "outline"} onClick={() => setIsExistingPatient(false)}>New Patient</Button>
                </div>
                {isExistingPatient ? (
                    <>
                     <FormField
                        control={form.control}
                        name="patientId"
                        render={({ field }) => (
                            <FormItem className="flex flex-col">
                            <FormLabel>Patient <span className="text-destructive">*</span></FormLabel>
                                <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                                    <PopoverTrigger asChild>
                                        <FormControl>
                                        <Button
                                            variant="outline"
                                            role="combobox"
                                            className={cn(
                                            "w-full justify-between",
                                            !field.value && "text-muted-foreground"
                                            )}
                                        >
                                            {field.value
                                            ? patients.find(p => p.id === field.value)?.name
                                            : "Select patient"}
                                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                        </Button>
                                        </FormControl>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                        <Command>
                                        <CommandInput placeholder="Search patient by name or phone..." />
                                        <CommandList>
                                            <CommandEmpty>No patient found.</CommandEmpty>
                                            <CommandGroup>
                                            {patients.map(p => (
                                                <CommandItem
                                                    value={`${p.name} ${p.phone}`}
                                                    key={p.id}
                                                    onSelect={() => {
                                                        field.onChange(p.id);
                                                        form.setValue('patientName', p.name);
                                                        form.setValue('patientContact', p.phone);
                                                        form.setValue('age', p.age);
                                                        form.setValue('gender', p.gender);
                                                        form.setValue('city', p.city);
                                                        form.setValue('weight', p.weight);
                                                        form.setValue('bp', p.bp || '');
                                                        setPopoverOpen(false);
                                                    }}
                                                >
                                                <Check
                                                    className={cn(
                                                    "mr-2 h-4 w-4",
                                                    p.id === field.value
                                                        ? "opacity-100"
                                                        : "opacity-0"
                                                    )}
                                                />
                                                {p.name} ({p.phone})
                                                </CommandItem>
                                            ))}
                                            </CommandGroup>
                                        </CommandList>
                                        </Command>
                                    </PopoverContent>
                                </Popover>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                         <div className="grid grid-cols-2 gap-4">
                             <FormField
                                control={form.control}
                                name="bp"
                                render={({ field }) => (
                                    <FormItem>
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
                         </div>
                    </>
                ) : (
                    <>
                     <FormField
                        control={form.control}
                        name="patientName"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>New Patient Name <span className="text-destructive">*</span></FormLabel>
                            <FormControl>
                                <Input placeholder="e.g. Jane Doe" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                     <FormField
                        control={form.control}
                        name="patientContact"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>New Patient Contact <span className="text-destructive">*</span></FormLabel>
                            <FormControl>
                                <Input placeholder="e.g. 9876543210" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                    <div className="grid grid-cols-2 gap-4">
                        <FormField
                            control={form.control}
                            name="age"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Age</FormLabel>
                                <FormControl>
                                    <Input type="number" placeholder="e.g. 25" {...field} value={field.value ?? ''} />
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
                                    <Input placeholder="e.g. Bardhaman" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                            />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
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
                    </div>
                     <FormField
                        control={form.control}
                        name="bp"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>BP (mmHg)</FormLabel>
                            <FormControl>
                                <Input placeholder="e.g., 120/80" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                    </>
                )}
               
                <FormField
                control={form.control}
                name="doctorId"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Doctor <span className="text-destructive">*</span></FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                        <SelectTrigger>
                            <SelectValue placeholder="Select a doctor" />
                        </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                        {doctors.map(d => (
                            <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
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
                    name="appointmentDate"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Date {!isExistingPatient && <span className="text-destructive">*</span>}</FormLabel>
                        <FormControl>
                            <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="appointmentTime"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Time {!isExistingPatient && <span className="text-destructive">*</span>}</FormLabel>
                        <FormControl>
                            <Input type="time" {...field} />
                        </FormControl>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                </div>
                 <FormField
                  control={form.control}
                  name="manualFee"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Total Fee (Override)</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="Leave blank for default fee" {...field} value={field.value ?? ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                    <FormItem>
                    <FormLabel>Reason for Visit (Optional)</FormLabel>
                    <FormControl>
                        <Textarea placeholder="e.g., Annual checkup, follow-up, etc." {...field} />
                    </FormControl>
                    <FormMessage />
                    </FormItem>
                )}
                />
                <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                    <FormItem>
                        <FormLabel>Status</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Select status" />
                            </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                            <SelectItem value="Pending">Pending</SelectItem>
                             <SelectItem value="Confirmed">Confirmed</SelectItem>
                            <SelectItem value="Completed">Completed</SelectItem>
                            <SelectItem value="Cancelled">Cancelled</SelectItem>
                             <SelectItem value="Rejected">Rejected</SelectItem>
                            </SelectContent>
                        </Select>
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
                {form.formState.isSubmitting ? 'Saving...' : 'Save Appointment'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
