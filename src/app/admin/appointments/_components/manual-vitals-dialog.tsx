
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
} from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import type { Appointment, Doctor, Patient } from '@/lib/types';
import { format } from 'date-fns';
import { Printer } from 'lucide-react';

const vitalsSchema = z.object({
  bp: z.string().optional(),
  hr: z.string().optional(),
  spo2: z.string().optional(),
  age: z.coerce.number().optional(),
  weight: z.coerce.number().optional(),
});

type VitalsFormValues = z.infer<typeof vitalsSchema>;

interface ManualVitalsDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  appointment: Appointment | null;
  patient: Patient | undefined;
  doctor: Doctor | undefined;
}

export function ManualVitalsDialog({
  isOpen,
  onOpenChange,
  appointment,
  patient,
  doctor
}: ManualVitalsDialogProps) {
  const { toast } = useToast();
  const form = useForm<VitalsFormValues>({
    resolver: zodResolver(vitalsSchema),
    defaultValues: {
      bp: '',
      hr: '',
      spo2: '',
      age: undefined,
      weight: undefined,
    },
  });

  useEffect(() => {
    if(isOpen && patient) {
        form.reset({
            bp: patient.bp || '',
            age: patient.age || undefined,
            weight: patient.weight || undefined,
            hr: '',
            spo2: '',
        });
    }
  }, [isOpen, patient, form])
  
  const getVitalsPdfContent = (vitals: VitalsFormValues, withAdvice: boolean) => {
    const reportDate = format(new Date(), 'dd-MM-yyyy');
    
    let adviceHtml = '';
    if (withAdvice) {
      const emptyRows = Array.from({ length: 8 }).map(() => `
        <tr>
          <td style="padding: 12px 5px; border: 1px solid #999;"></td>
          <td style="padding: 12px 5px; border: 1px solid #999;"></td>
          <td style="padding: 12px 5px; border: 1px solid #999;"></td>
          <td style="padding: 12px 5px; border: 1px solid #999;"></td>
          <td style="padding: 12px 5px; border: 1px solid #999;"></td>
          <td style="padding: 12px 5px; border: 1px solid #999;"></td>
        </tr>
      `).join('');

      adviceHtml = `
        <div style="margin-bottom: 20px;">
          <h3 style="font-size: 16px; font-weight: bold; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Advice</h3>
          <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
              <thead>
                  <tr style="background-color: #f2f2f2;">
                      <th style="padding: 5px; border: 1px solid #999; text-align: left;">Medicine</th>
                      <th style="padding: 5px; border: 1px solid #999; text-align: left;">Dose</th>
                      <th style="padding: 5px; border: 1px solid #999; text-align: left;">When</th>
                      <th style="padding: 5px; border: 1px solid #999; text-align: left;">Frequency</th>
                      <th style="padding: 5px; border: 1px solid #999; text-align: left;">Duration</th>
                      <th style="padding: 5px; border: 1px solid #999; text-align: left;">Note</th>
                  </tr>
              </thead>
              <tbody>
                  ${emptyRows}
              </tbody>
          </table>
        </div>
      `;
    }

    return `
      <div style="font-family: Arial, sans-serif; color: black; width: 210mm; height: 297mm; margin: auto; background: white; display: flex; flex-direction: column;">
        <div style="height: 180px; width: 100%; flex-shrink: 0;"></div>
        <div style="flex-grow: 1; padding: 0 20px;">
            <div style="text-align: right; font-size: 14px; margin-bottom: 20px;">
                <strong>Date:</strong> ${reportDate}
            </div>
            
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <tbody>
                <tr>
                  <td style="vertical-align: top; padding-right: 10px; width: 50%;">
                    <h3 style="color: #333; font-size: 16px; margin: 0 0 5px 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Doctor Details</h3>
                    <p style="margin: 4px 0; font-size: 18px; font-weight: bold; color: hsl(var(--primary));">
                      ${doctor?.name || ''}
                    </p>
                    <p style="margin: 4px 0; font-size: 14px; white-space: pre-wrap;">${doctor?.specialization || ''}</p>
                  </td>
                  <td style="vertical-align: top; padding-left: 10px; width: 50%;">
                    <h3 style="color: #333; font-size: 16px; margin: 0 0 5px 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Patient Details</h3>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Name:</strong> ${patient?.name || ''}</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Age:</strong> ${vitals.age || patient?.age || ''}</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Gender:</strong> ${patient?.gender || ''}</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Phone:</strong> ${patient?.phone || ''}</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>City:</strong> ${patient?.city || ''}</p>
                  </td>
                </tr>
              </tbody>
            </table>

            <div style="margin-bottom: 20px;">
                <h3 style="font-size: 16px; font-weight: bold; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Vitals</h3>
                <table style="width: 100%; font-size: 14px;">
                <tr>
                    <td style="padding: 4px 0;"><strong>BP:</strong> ${vitals.bp || ''}</td>
                    <td style="padding: 4px 0;"><strong>HR:</strong> ${vitals.hr || ''}</td>
                    <td style="padding: 4px 0;"><strong>SpO2:</strong> ${vitals.spo2 || ''}</td>
                    <td style="padding: 4px 0;"><strong>Weight:</strong> ${vitals.weight || patient?.weight || ''} kg</td>
                </tr>
                </table>
            </div>

            ${adviceHtml}
        </div>
        <div style="height: 120px; width: 100%; flex-shrink: 0;"></div>
      </div>
    `;
  };

  const handlePrint = (withAdvice: boolean) => {
    const data = form.getValues();
    const content = getVitalsPdfContent(data, withAdvice);
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast({ title: "Error", description: "Please allow pop-ups to print the report.", variant: "destructive" });
      return;
    }
    
    printWindow.document.write('<html><head><title>Print Vitals</title>');
    printWindow.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } @page { size: A4; margin: 0; } }</style>');
    printWindow.document.write('</head><body>');
    printWindow.document.write(content);
    printWindow.document.write('</body></html>');
    printWindow.document.close();
    printWindow.focus();
    
    setTimeout(() => {
        printWindow.print();
        printWindow.close();
    }, 250);
  };


  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Manual Prescription Slip</DialogTitle>
          <DialogDescription>
            Enter vitals for {appointment?.patientName} to generate a quick slip.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                 <FormField
                  control={form.control}
                  name="bp"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>BP (mmHg)</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. 120/80" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="hr"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>HR (bpm)</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. 72" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="spo2"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>SpO2 (%)</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. 98" {...field} />
                      </FormControl>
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
                        <Input type="number" placeholder="e.g. 70" {...field} value={field.value ?? ''} />
                      </FormControl>
                    </FormItem>
                  )}
                />
            </div>

            <DialogFooter className="gap-2 sm:justify-end">
               <DialogClose asChild>
                <Button type="button" variant="ghost">Cancel</Button>
               </DialogClose>
              <Button type="button" variant="outline" onClick={() => handlePrint(false)}>
                <Printer className="mr-2 h-4 w-4" /> Print without Advice
              </Button>
               <Button type="button" onClick={() => handlePrint(true)}>
                <Printer className="mr-2 h-4 w-4" /> Print with Advice
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
