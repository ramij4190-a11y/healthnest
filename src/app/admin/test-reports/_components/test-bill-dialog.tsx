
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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { doc, getDocs, collection, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { TestReport } from '@/lib/types';
import { format } from 'date-fns';
import { Printer, IndianRupee } from 'lucide-react';

const billSchema = z.object({
  testFee: z.coerce.number().min(0, 'Fee must be a positive number.'),
});

type BillFormValues = z.infer<typeof billSchema>;

interface TestBillDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  report: TestReport | null;
  onBillPrinted: () => void;
}

export function TestBillDialog({
  isOpen,
  onOpenChange,
  report,
  onBillPrinted,
}: TestBillDialogProps) {
  const { toast } = useToast();
  const form = useForm<BillFormValues>({
    resolver: zodResolver(billSchema),
    defaultValues: {
      testFee: 0,
    },
  });

  useEffect(() => {
    if (isOpen && report) {
      form.reset({
        testFee: report.testFee || 0,
      });
    }
  }, [report, form, isOpen]);

  const getBillHtmlContent = (report: TestReport, fee: number, billNumber: string) => {
    const billDate = format(new Date(), 'dd-MM-yyyy HH:mm');
    const formattedFee = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(fee);
    
    return `
      <div style="padding: 20px; font-family: Arial, sans-serif; color: black; width: 210mm; min-height: 297mm; margin: auto; background: white;">
        <h1 style="text-align: center; color: #1e3a8a; font-size: 24px; margin-bottom: 20px;">Health Nest Bardhaman - Bill</h1>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <tr>
                <td><strong>Bill Number:</strong> ${billNumber}</td>
                <td style="text-align: right;"><strong>Date:</strong> ${billDate}</td>
            </tr>
        </table>
        <hr style="margin-bottom: 20px;"/>
        <h3 style="color: #333; font-size: 16px; margin: 0 0 10px 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Patient Details</h3>
        <p style="margin: 4px 0; font-size: 14px;"><strong>Name:</strong> ${report.patientName}</p>
        <p style="margin: 4px 0; font-size: 14px;"><strong>Age:</strong> ${report.patientAge}</p>
        <p style="margin: 4px 0; font-size: 14px;"><strong>Gender:</strong> ${report.patientGender}</p>
        <p style="margin: 4px 0; font-size: 14px;"><strong>Phone:</strong> ${report.patientPhone}</p>
        
        <h3 style="font-size: 18px; font-weight: bold; margin-top: 30px; margin-bottom: 15px;">Payment Details</h3>
        <table style="width: 100%; border-collapse: collapse;">
            <thead>
                <tr style="background-color: #f2f2f2;">
                    <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Description</th>
                    <th style="padding: 8px; border: 1px solid #ddd; text-align: right;">Amount</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td style="padding: 8px; border: 1px solid #ddd;">FeNO Test Fee</td>
                    <td style="padding: 8px; border: 1px solid #ddd; text-align: right;">${formattedFee}</td>
                </tr>
            </tbody>
            <tfoot>
                <tr>
                    <td style="padding: 8px; border: 1px solid #ddd; text-align: right; font-weight: bold;">Total Paid</td>
                    <td style="padding: 8px; border: 1px solid #ddd; text-align: right; font-weight: bold;">${formattedFee}</td>
                </tr>
            </tfoot>
        </table>
        <div style="margin-top: 50px; text-align: center; font-size: 12px; color: #777;">
            Thank you for choosing Health Nest Bardhaman.
        </div>
      </div>
    `;
  };

  const handlePrint = async (data: BillFormValues) => {
    if (!report) return;

    try {
        const batch = writeBatch(db);
        const reportRef = doc(db, 'test_reports', report.id);

        const allDocs = await getDocs(collection(db, 'test_reports'));
        const billNumber = report.billNumber || `HNB-TEST-${new Date().getFullYear()}-${(allDocs.size + 1).toString().padStart(3, '0')}`;

        batch.update(reportRef, {
            testFee: data.testFee,
            billNumber,
        });

        await batch.commit();

        const content = getBillHtmlContent(report, data.testFee, billNumber);
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
          toast({ title: "Error", description: "Please allow pop-ups to print the bill.", variant: "destructive" });
          return;
        }
        
        printWindow.document.write('<html><head><title>Print Bill</title>');
        printWindow.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; } @page { size: A4; margin: 0; } }</style>');
        printWindow.document.write('</head><body>');
        printWindow.document.write(content);
        printWindow.document.write('</body></html>');
        printWindow.document.close();
        printWindow.focus();
        
        setTimeout(() => {
            printWindow.print();
            printWindow.close();
            onBillPrinted();
            onOpenChange(false);
        }, 250);

    } catch(error) {
        console.error("Error updating bill", error);
        toast({title: "Error", description: "Could not update or print bill.", variant: "destructive"});
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Print Test Bill</DialogTitle>
          <DialogDescription>
            Enter the fee for the test performed for {report?.patientName}.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handlePrint)} className="space-y-6 pt-4">
            <FormField
              control={form.control}
              name="testFee"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Test Fee</FormLabel>
                  <FormControl>
                     <div className="relative">
                        <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input type="number" placeholder="e.g. 1500" className="pl-8" {...field} />
                     </div>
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
                <Printer className="mr-2 h-4 w-4" />
                {form.formState.isSubmitting ? 'Processing...' : 'Save & Print Bill'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
