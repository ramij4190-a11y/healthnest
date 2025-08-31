
'use client';

import { useState } from 'react';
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
import type { Appointment, Doctor, Patient } from '@/lib/types';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { format } from 'date-fns';
import { Printer } from 'lucide-react';

const vitalsSchema = z.object({
  bp: z.string().optional(),
  hr: z.string().optional(),
  spo2: z.string().optional(),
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
    },
  });
  
  const getVitalsPdfContent = (vitals: VitalsFormValues) => {
    const reportDate = format(new Date(), 'dd-MM-yyyy');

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
                      ${doctor?.name || 'N/A'}
                    </p>
                    <p style="margin: 4px 0; font-size: 14px; white-space: pre-wrap;">${doctor?.specialization || 'N/A'}</p>
                  </td>
                  <td style="vertical-align: top; padding-left: 10px; width: 50%;">
                    <h3 style="color: #333; font-size: 16px; margin: 0 0 5px 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Patient Details</h3>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Name:</strong> ${patient?.name || 'N/A'}</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Age:</strong> ${patient?.age || 'N/A'}</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Gender:</strong> ${patient?.gender || 'N/A'}</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>Phone:</strong> ${patient?.phone || 'N/A'}</p>
                    <p style="margin: 4px 0; font-size: 14px;"><strong>City:</strong> ${patient?.city || 'N/A'}</p>
                  </td>
                </tr>
              </tbody>
            </table>

            <div style="margin-bottom: 20px;">
              <h3 style="font-size: 16px; font-weight: bold; margin-bottom: 10px; border-bottom: 1px solid #eee; padding-bottom: 5px;">Vitals</h3>
              <table style="width: 100%; font-size: 14px;">
                <tr>
                  <td style="padding: 4px 0;"><strong>BP:</strong> ${vitals.bp || 'N/A'}</td>
                  <td style="padding: 4px 0;"><strong>HR:</strong> ${vitals.hr || 'N/A'}</td>
                  <td style="padding: 4px 0;"><strong>SpO2:</strong> ${vitals.spo2 || 'N/A'}</td>
                </tr>
              </table>
            </div>
        </div>
        <div style="height: 120px; width: 100%; flex-shrink: 0;"></div>
      </div>
    `;
  };

  const handlePrint = async (data: VitalsFormValues) => {
    const content = getVitalsPdfContent(data);
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast({ title: "Error", description: "Please allow pop-ups to print the report.", variant: "destructive" });
      return;
    }
    
    printWindow.document.write('<html><head><title>Print Vitals</title>');
    printWindow.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; } @page { size: A4; margin: 0; } }</style>');
    printWindow.document.write('</head><body>');
    printWindow.document.write(content);
    printWindow.document.write('</body></html>');
    printWindow.document.close();
    printWindow.focus();
    
    // Give content time to render before printing
    setTimeout(() => {
        printWindow.print();
        printWindow.close();
    }, 250);
  };


  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Manual Vitals Entry</DialogTitle>
          <DialogDescription>
            Enter vitals for {appointment?.patientName} to generate a quick slip.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handlePrint)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                 <FormField
                  control={form.control}
                  name="bp"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>BP (mmHg)</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. 120/80" {...field} />
                      </FormControl>
                      <FormMessage />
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
                      <FormMessage />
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
                      <FormMessage />
                    </FormItem>
                  )}
                />
            </div>
            <DialogFooter>
               <DialogClose asChild>
                <Button type="button" variant="ghost">Cancel</Button>
               </DialogClose>
              <Button type="submit">
                <Printer className="mr-2 h-4 w-4" /> Print
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
