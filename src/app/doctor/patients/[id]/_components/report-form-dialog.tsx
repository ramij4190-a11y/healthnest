

'use client';

import { useEffect, useState } from 'react';
import { useForm, useFieldArray, FormProvider, useFormContext } from 'react-hook-form';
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
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { collection, addDoc, updateDoc, doc, writeBatch, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { PatientReport, Doctor, Patient, Medicine } from '@/lib/types';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { PlusCircle, Save, Trash2, ChevronsUpDown, Check } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';


const prescriptionSchema = z.object({
    medicine: z.string().min(1, "Required"),
    dose: z.string().optional(),
    when: z.string().optional(),
    frequently: z.string().optional(),
    duration: z.string().optional(),
    note: z.string().optional(),
});

const reportFormSchema = z.object({
    title: z.string().min(1, 'Report title is required.'),
    bp: z.string().optional(),
    hr: z.string().optional(),
    spo2: z.string().optional(),
    chiefComplaint: z.string().optional(),
    complaintNextPastHistory: z.string().optional(),
    prescriptions: z.array(prescriptionSchema).optional(),
    followUpDays: z.string().optional(),
    investigation: z.string().optional(),
    referredTo: z.string().optional(),
});

type ReportFormValues = z.infer<typeof reportFormSchema>;

interface ReportFormDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  report?: PatientReport | null;
  patient: Patient | null;
  doctorId: string;
  doctors: Doctor[];
  medicines: Medicine[];
  onFormSubmit: () => void;
}

const MedicineCombobox = ({ control, index, medicines }: { control: any, index: number, medicines: Medicine[] }) => {
    const [open, setOpen] = useState(false);
    const { setValue } = useFormContext();

    return (
        <FormField
            control={control}
            name={`prescriptions.${index}.medicine`}
            render={({ field }) => (
                <FormItem className="flex flex-col">
                    <Popover open={open} onOpenChange={setOpen}>
                        <PopoverTrigger asChild>
                            <FormControl>
                                <Button
                                    variant="outline"
                                    role="combobox"
                                    className={cn("w-[200px] justify-between", !field.value && "text-muted-foreground")}
                                >
                                    {field.value || "Select medicine"}
                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                            </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[200px] p-0">
                            <Command>
                                <CommandInput 
                                    placeholder="Search or add..."
                                    onInput={(e) => field.onChange(e.currentTarget.value)}
                                    value={field.value}
                                />
                                <CommandList>
                                    <CommandEmpty>No medicine found. Type to add.</CommandEmpty>
                                    <CommandGroup>
                                        {medicines.map((med) => (
                                            <CommandItem
                                                value={med.name}
                                                key={med.id}
                                                onSelect={() => {
                                                    setValue(`prescriptions.${index}.medicine`, med.name);
                                                    setOpen(false);
                                                }}
                                            >
                                                <Check className={cn("mr-2 h-4 w-4", med.name === field.value ? "opacity-100" : "opacity-0")} />
                                                {med.name}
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
    )
}

export function ReportFormDialog({
  isOpen,
  onOpenChange,
  report,
  patient,
  doctorId,
  doctors,
  medicines,
  onFormSubmit,
}: ReportFormDialogProps) {
  const { toast } = useToast();
  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportFormSchema),
    defaultValues: {
        title: '',
        bp: '',
        hr: '',
        spo2: '',
        chiefComplaint: '',
        complaintNextPastHistory: '',
        prescriptions: [],
        followUpDays: '',
        investigation: '',
        referredTo: '',
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "prescriptions",
  });

  const [popoverOpen, setPopoverOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
        if (report) {
            form.reset({
                ...report,
                prescriptions: report.prescriptions || [],
                referredTo: report.referredTo || '',
                followUpDays: report.followUpDays || '',
            });
        } else {
            form.reset({
                title: '',
                bp: patient?.bp || '',
                hr: '',
                spo2: '',
                chiefComplaint: '',
                complaintNextPastHistory: '',
                prescriptions: [],
                followUpDays: '',
                investigation: '',
                referredTo: '',
            });
        }
    }
  }, [report, patient, form, isOpen]);
  
  const onSubmit = async (data: ReportFormValues) => {
    if (!patient) return;
    try {
      const batch = writeBatch(db);
      const submissionData = { ...data };

      // Handle medicines
      if (submissionData.prescriptions) {
        for (const p of submissionData.prescriptions) {
          const medicineName = p.medicine.trim();
          if (medicineName) {
            const q = query(collection(db, 'medicines'), where('name', '==', medicineName));
            const existing = await getDocs(q);
            if (existing.empty) {
                const newMedRef = doc(collection(db, 'medicines'));
                batch.set(newMedRef, { name: medicineName });
            }
          }
        }
      }

      if (report) {
        // Update existing report
        const docRef = doc(db, 'patientreport', report.id);
        batch.update(docRef, submissionData as any);
        toast({ title: 'Success', description: 'Report updated successfully.' });
      } else {
        // Add new report
        const newReportRef = doc(collection(db, 'patientreport'));
        batch.set(newReportRef, {
            ...submissionData,
            patientId: patient.id,
            doctorId: doctorId,
            submittedDate: format(new Date(), 'yyyy-MM-dd'),
            attachmentUrl: '', 
        });
        toast({ title: 'Success', description: 'New report has been submitted successfully.' });
      }

      await batch.commit();
      onFormSubmit();
      onOpenChange(false);
    } catch (error) {
      console.error('Error saving report:', error);
      toast({
        title: 'Error',
        description: 'Failed to save report.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{report ? 'Edit Report' : 'Create New Report'}</DialogTitle>
          <DialogDescription>
            {report ? 'Update the details of this patient report.' : 'Fill in the details to create a new patient report.'}
          </DialogDescription>
        </DialogHeader>
        <FormProvider {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)}>
            <ScrollArea className="h-[70vh] p-1">
              <div className="space-y-6 p-4">
                  <div className="space-y-2">
                      <Label htmlFor="report-title">Report Title</Label>
                      <Input id="report-title" placeholder="e.g., Follow-up Consultation" {...form.register('title')} />
                      {form.formState.errors.title && <p className="text-sm text-destructive">{form.formState.errors.title.message}</p>}
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                          <Label htmlFor="bp">BP (mmHg)</Label>
                          <Input id="bp" placeholder="e.g., 120/80" {...form.register('bp')} />
                      </div>
                      <div className="space-y-2">
                          <Label htmlFor="hr">HR (bpm)</Label>
                          <Input id="hr" placeholder="e.g., 72" {...form.register('hr')} />
                      </div>
                      <div className="space-y-2">
                          <Label htmlFor="spo2">SpO2 (%)</Label>
                          <Input id="spo2" placeholder="e.g., 98" {...form.register('spo2')} />
                      </div>
                  </div>

                  <div className="space-y-2">
                      <Label htmlFor="chiefComplaint">Chief Complaint & General Examination</Label>
                      <Textarea id="chiefComplaint" placeholder="Describe the patient's main issues and findings..." rows={3} {...form.register('chiefComplaint')} />
                  </div>
                  
                  <div className="space-y-2">
                      <Label htmlFor="complaintNextPastHistory">Complaint Next & Past History</Label>
                      <Textarea id="complaintNextPastHistory" placeholder="Describe any relevant past medical history..." rows={3} {...form.register('complaintNextPastHistory')} />
                  </div>
                  
                  <div className="space-y-4">
                      <Label className="text-base font-semibold">Advice</Label>
                      <div className="overflow-x-auto">
                          <Table>
                              <TableHeader>
                                  <TableRow>
                                      <TableHead className="min-w-[200px]">Medicine</TableHead>
                                      <TableHead className="min-w-[100px]">Dose</TableHead>
                                      <TableHead className="min-w-[120px]">When</TableHead>
                                      <TableHead className="min-w-[100px]">Frequency</TableHead>
                                      <TableHead className="min-w-[100px]">Duration</TableHead>
                                      <TableHead className="min-w-[200px]">Note</TableHead>
                                      <TableHead></TableHead>
                                  </TableRow>
                              </TableHeader>
                              <TableBody>
                                  {fields.map((field, index) => (
                                      <TableRow key={field.id}>
                                          <TableCell>
                                              <MedicineCombobox control={form.control} index={index} medicines={medicines} />
                                          </TableCell>
                                          <TableCell><Input placeholder="e.g., 500mg" {...form.register(`prescriptions.${index}.dose`)} /></TableCell>
                                          <TableCell><Input placeholder="e.g., After Food" {...form.register(`prescriptions.${index}.when`)} /></TableCell>
                                          <TableCell><Input placeholder="e.g., 1-0-1" {...form.register(`prescriptions.${index}.frequently`)} /></TableCell>
                                          <TableCell><Input placeholder="e.g., 3 days" {...form.register(`prescriptions.${index}.duration`)} /></TableCell>
                                          <TableCell><Input placeholder="e.g., If SOS" {...form.register(`prescriptions.${index}.note`)} /></TableCell>
                                          <TableCell>
                                              <Button type="button" variant="destructive" size="icon" onClick={() => remove(index)}>
                                                  <Trash2 className="h-4 w-4" />
                                              </Button>
                                          </TableCell>
                                      </TableRow>
                                  ))}
                              </TableBody>
                          </Table>
                      </div>
                      <Button type="button" variant="outline" size="sm" onClick={() => append({ medicine: '', dose: '', when: '', frequently: '', duration: '', note: '' })}>
                          <PlusCircle className="mr-2 h-4 w-4" /> Add Row
                      </Button>
                  </div>


                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                          control={form.control}
                          name="referredTo"
                          render={({ field }) => (
                              <FormItem className="flex flex-col">
                                  <FormLabel>Referred To (Optional)</FormLabel>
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
                                          ? doctors.find(
                                              (doctor) => doctor.name === field.value
                                              )?.name
                                          : "Select or type a doctor's name"}
                                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                      </Button>
                                      </FormControl>
                                  </PopoverTrigger>
                                  <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                      <Command>
                                          <CommandInput 
                                              placeholder="Search doctor or type custom..."
                                              onInput={(e) => field.onChange(e.currentTarget.value)}
                                          />
                                          <CommandList>
                                          <CommandEmpty>No doctor found.</CommandEmpty>
                                          <CommandGroup>
                                              {doctors.map((doctor) => (
                                              <CommandItem
                                                  value={doctor.name}
                                                  key={doctor.id}
                                                  onSelect={(currentValue) => {
                                                      form.setValue("referredTo", currentValue === field.value ? "" : currentValue)
                                                      setPopoverOpen(false)
                                                  }}
                                              >
                                                  <Check
                                                  className={cn(
                                                      "mr-2 h-4 w-4",
                                                      doctor.name === field.value
                                                      ? "opacity-100"
                                                      : "opacity-0"
                                                  )}
                                                  />
                                                  {doctor.name}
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
                      <div className="space-y-2">
                          <Label htmlFor="followUpDays">Follow-up After (Days)</Label>
                          <Input id="followUpDays" type="number" placeholder="e.g. 7" {...form.register('followUpDays')} />
                      </div>
                  </div>
                  
                  <div className="space-y-2">
                      <Label htmlFor="investigation">Investigation (Optional)</Label>
                      <Textarea id="investigation" placeholder="e.g., CBC, LFT, KFT..." rows={2} {...form.register('investigation')} />
                  </div>
              </div>
            </ScrollArea>
              <DialogFooter className="pt-4 pr-4">
                <DialogClose asChild>
                  <Button type="button" variant="ghost">Cancel</Button>
                </DialogClose>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? 'Saving...' : <><Save className="mr-2 h-4 w-4" />{report ? 'Save Changes' : 'Submit Report'}</>}
                </Button>
              </DialogFooter>
            </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}

