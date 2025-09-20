
'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { format, parseISO } from 'date-fns';
import { Plus, Save, Printer, Receipt } from 'lucide-react';
import type { TestReport } from '@/lib/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { TestBillDialog } from './_components/test-bill-dialog';

const testReportSchema = z.object({
  patientName: z.string().min(1, 'Name is required.'),
  patientPhone: z.string().min(10, 'A valid phone number is required.'),
  patientAge: z.coerce.number().min(1, 'Age is required.'),
  patientGender: z.enum(['Male', 'Female', 'Other']),
  reportDate: z.string().min(1, "Date is required"),
  feno_lt_25: z.string().min(1, 'This field is required.'),
  feno_25_50: z.string().min(1, 'This field is required.'),
  feno_gt_50: z.string().min(1, 'This field is required.'),
  doctorRecommendation: z.string().optional(),
});

type TestReportFormValues = z.infer<typeof testReportSchema>;

export default function TestReportsPage() {
  const [testReports, setTestReports] = useState<TestReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [isBillDialogOpen, setIsBillDialogOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState<TestReport | null>(null);

  const { toast } = useToast();

  const form = useForm<TestReportFormValues>({
    resolver: zodResolver(testReportSchema),
    defaultValues: {
      patientName: '',
      patientPhone: '',
      patientAge: undefined,
      patientGender: 'Male',
      reportDate: format(new Date(), 'yyyy-MM-dd'),
      feno_lt_25: '',
      feno_25_50: '',
      feno_gt_50: '',
      doctorRecommendation: '',
    },
  });

  useEffect(() => {
    const q = query(collection(db, 'test_reports'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      setTestReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TestReport)));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching data:", error);
      toast({ title: 'Error', description: 'Could not fetch test reports.', variant: 'destructive' });
      setLoading(false);
    });
    return () => unsub();
  }, [toast]);

  const onSubmit = async (data: TestReportFormValues) => {
    try {
      await addDoc(collection(db, 'test_reports'), {
        ...data,
        createdAt: serverTimestamp(),
      });
      toast({
        title: 'Success!',
        description: 'New test report has been saved.',
      });
      form.reset();
    } catch (error) {
      console.error('Error saving data:', error);
      toast({
        title: 'Error',
        description: 'Failed to save the new report.',
        variant: 'destructive',
      });
    }
  };

  const getPdfContent = (report: TestReport) => {
    return `
    <div style="font-family: Arial, sans-serif; color: black; width: 210mm; min-height: 297mm; margin: auto; padding: 40px; background: white; box-sizing: border-box;">
      <div style="text-align: center; margin-bottom: 40px;">
        <h1 style="font-size: 24px; font-weight: bold; margin: 0; text-transform: uppercase; letter-spacing: 1px;">FeNO Report</h1>
      </div>

      <div style="margin-bottom: 70px;">
        <div style="display: flex; justify-content: space-between; font-size: 14px; margin-bottom: 10px;">
          <span style="flex-basis: 48%;"><strong>Name:</strong> ${report.patientName}</span>
          <span style="flex-basis: 48%;"><strong>Date:</strong> ${report.reportDate ? format(parseISO(report.reportDate), 'dd-MM-yyyy') : 'N/A'}</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 14px;">
          <span style="flex-basis: 48%;"><strong>Age:</strong> ${report.patientAge} Years</span>
          <span style="flex-basis: 48%;"><strong>Sex:</strong> ${report.patientGender}</span>
        </div>
      </div>
      
      <div style="display: flex; justify-content: space-around; text-align: center; margin-bottom: 40px; font-size: 14px;">
          <div style="border: 1px solid #000; padding: 10px 15px;">
              <p style="margin: 0; font-weight: bold;">FeNO < 25ppb</p>
              <p style="margin: 5px 0 0 0;">(<20ppb in children)</p>
              <p style="margin: 10px 0 0 0; font-size: 16px; font-weight: bold;">${report.feno_lt_25}</p>
          </div>
          <div style="border: 1px solid #000; padding: 10px 15px;">
              <p style="margin: 0; font-weight: bold;">FeNO 25-50 ppb</p>
              <p style="margin: 5px 0 0 0;">(20-35 ppb in children)</p>
              <p style="margin: 10px 0 0 0; font-size: 16px; font-weight: bold;">${report.feno_25_50}</p>
          </div>
          <div style="border: 1px solid #000; padding: 10px 15px;">
              <p style="margin: 0; font-weight: bold;">FeNO > 50ppb</p>
              <p style="margin: 5px 0 0 0;">(>35ppb in children)</p>
              <p style="margin: 10px 0 0 0; font-size: 16px; font-weight: bold;">${report.feno_gt_50}</p>
          </div>
      </div>
      
      ${report.doctorRecommendation ? `
        <div style="margin-bottom: 30px;">
          <h3 style="font-size: 16px; font-weight: bold; border-bottom: 1px solid #ccc; padding-bottom: 5px; margin-bottom: 10px;">Doctor's Recommendation</h3>
          <p style="font-size: 14px; white-space: pre-wrap;">${report.doctorRecommendation}</p>
        </div>
      `: ''}
    </div>
    `;
  };

  const handlePrintReport = (report: TestReport) => {
    const content = getPdfContent(report);
    const printWindow = window.open('', '_blank');
    printWindow?.document.write('<html><head><title>FeNO Report</title>');
    printWindow?.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } @page { size: A4; margin: 0; } }</style>');
    printWindow?.document.write('</head><body>');
    printWindow?.document.write(content);
    printWindow?.document.write('</body></html>');
    printWindow?.document.close();
    printWindow?.focus();
    setTimeout(() => {
        printWindow?.print();
        printWindow?.close();
    }, 250);
  }
  
  const handlePrintBill = (report: TestReport) => {
    setSelectedReport(report);
    setIsBillDialogOpen(true);
  };


  return (
    <>
    <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
            <CardHeader>
                <CardTitle>Add New Test Report</CardTitle>
                <CardDescription>Enter patient and FeNO test details.</CardDescription>
            </CardHeader>
            <CardContent>
                 <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <FormField control={form.control} name="patientName" render={({ field }) => (
                                <FormItem><FormLabel>Name</FormLabel><FormControl><Input placeholder="e.g., John Doe" {...field} /></FormControl><FormMessage /></FormItem>
                            )}/>
                            <FormField control={form.control} name="patientPhone" render={({ field }) => (
                                <FormItem><FormLabel>Phone Number</FormLabel><FormControl><Input placeholder="e.g., 9876543210" {...field} /></FormControl><FormMessage /></FormItem>
                            )}/>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                             <FormField control={form.control} name="patientAge" render={({ field }) => (
                                <FormItem><FormLabel>Age</FormLabel><FormControl><Input type="number" placeholder="e.g., 35" {...field} /></FormControl><FormMessage /></FormItem>
                            )}/>
                            <FormField control={form.control} name="patientGender" render={({ field }) => (
                                <FormItem><FormLabel>Gender</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl><SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger></FormControl>
                                    <SelectContent><SelectItem value="Male">Male</SelectItem><SelectItem value="Female">Female</SelectItem><SelectItem value="Other">Other</SelectItem></SelectContent>
                                </Select><FormMessage /></FormItem>
                            )}/>
                        </div>
                        <FormField control={form.control} name="reportDate" render={({ field }) => (
                            <FormItem><FormLabel>Report Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
                        )}/>
                        
                        <div className="space-y-2 pt-4">
                            <h4 className="font-medium">FeNO Results</h4>
                            <div className="grid grid-cols-3 gap-2">
                                 <FormField control={form.control} name="feno_lt_25" render={({ field }) => (
                                    <FormItem><FormLabel className="text-xs">{"< 25ppb"}</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                                )}/>
                                 <FormField control={form.control} name="feno_25_50" render={({ field }) => (
                                    <FormItem><FormLabel className="text-xs">25-50 ppb</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                                )}/>
                                 <FormField control={form.control} name="feno_gt_50" render={({ field }) => (
                                    <FormItem><FormLabel className="text-xs">{"> 50ppb"}</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                                )}/>
                            </div>
                        </div>

                         <FormField control={form.control} name="doctorRecommendation" render={({ field }) => (
                            <FormItem><FormLabel>Doctor Recommendation (Optional)</FormLabel><FormControl><Textarea placeholder="e.g., Continue current medication..." {...field} /></FormControl><FormMessage /></FormItem>
                        )}/>

                        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                            <Save className="mr-2 h-4 w-4" />
                            {form.formState.isSubmitting ? 'Saving...' : 'Save Report'}
                        </Button>
                    </form>
                 </Form>
            </CardContent>
        </Card>

        <Card className="lg:col-span-2">
            <CardHeader>
                <CardTitle>Saved Test Reports</CardTitle>
                <CardDescription>List of all saved FeNO test reports.</CardDescription>
            </CardHeader>
            <CardContent>
                {loading ? (
                     <div className="space-y-4">
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-20 w-full" />
                     </div>
                ) : (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Sr. No.</TableHead>
                            <TableHead>Patient</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {testReports.map((report, index) => (
                            <TableRow key={report.id}>
                                <TableCell>{index + 1}</TableCell>
                                <TableCell className="font-medium">
                                    <div>{report.patientName}</div>
                                    <div className="text-sm text-muted-foreground">{report.patientPhone}</div>
                                </TableCell>
                                <TableCell>{report.reportDate ? format(parseISO(report.reportDate), 'dd-MM-yyyy') : 'N/A'}</TableCell>
                                <TableCell className="text-right space-x-2">
                                     <Button variant="outline" size="sm" onClick={() => handlePrintBill(report)}>
                                        <Receipt className="mr-2 h-4 w-4" /> Bill
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={() => handlePrintReport(report)}>
                                        <Printer className="mr-2 h-4 w-4" /> Print
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
                )}
            </CardContent>
        </Card>
    </div>
    <TestBillDialog 
        isOpen={isBillDialogOpen}
        onOpenChange={setIsBillDialogOpen}
        report={selectedReport}
        onBillPrinted={() => {
            toast({title: "Success", description: "Bill has been updated and printed."})
        }}
    />
    </>
  );
}
