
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
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, getDocs, writeBatch, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { format, parseISO } from 'date-fns';
import { Printer, Receipt, ChevronsUpDown, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import type { TestReport, Patient } from '@/lib/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';

const testReportSchema = z.discriminatedUnion('isExistingPatient', [
    z.object({
        isExistingPatient: z.literal(true),
        patientId: z.string().min(1, 'Please select a patient.'),
        testName: z.string().min(1, 'Test name is required.'),
        reportDate: z.string().min(1, "Date is required"),
        feno_lt_25: z.string().min(1, 'This field is required.'),
        feno_25_50: z.string().min(1, 'This field is required.'),
        feno_gt_50: z.string().min(1, 'This field is required.'),
        testFee: z.coerce.number().min(0, 'Fee must be zero or a positive number.'),
        patientName: z.string().optional(),
        patientPhone: z.string().optional(),
        patientAge: z.coerce.number().optional(),
        patientGender: z.enum(['Male', 'Female', 'Other']).optional(),
    }),
    z.object({
        isExistingPatient: z.literal(false),
        patientName: z.string().min(1, 'Name is required.'),
        patientPhone: z.string().min(10, 'A valid phone number is required.'),
        patientAge: z.coerce.number().min(1, 'Age is required.'),
        patientGender: z.enum(['Male', 'Female', 'Other']),
        testName: z.string().min(1, 'Test name is required.'),
        reportDate: z.string().min(1, "Date is required"),
        feno_lt_25: z.string().min(1, 'This field is required.'),
        feno_25_50: z.string().min(1, 'This field is required.'),
        feno_gt_50: z.string().min(1, 'This field is required.'),
        testFee: z.coerce.number().min(0, 'Fee must be zero or a positive number.'),
        patientId: z.string().optional(),
    })
]);

type TestReportFormValues = z.infer<typeof testReportSchema>;

export default function TestReportsPage() {
  const [testReports, setTestReports] = useState<TestReport[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [isExistingPatient, setIsExistingPatient] = useState(true);
  const [popoverOpen, setPopoverOpen] = useState(false);
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  const { toast } = useToast();

  const form = useForm<TestReportFormValues>({
    resolver: zodResolver(testReportSchema),
    defaultValues: {
      isExistingPatient: true,
      patientId: '',
      testName: 'FeNO',
      reportDate: format(new Date(), 'yyyy-MM-dd'),
      feno_lt_25: '',
      feno_25_50: '',
      feno_gt_50: '',
      testFee: 0,
    },
  });

  useEffect(() => {
    form.setValue('isExistingPatient', isExistingPatient);
  }, [isExistingPatient, form]);

  useEffect(() => {
    const qReports = query(collection(db, 'test_reports'), orderBy('createdAt', 'desc'));
    const unsubReports = onSnapshot(qReports, (snapshot) => {
      setTestReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TestReport)));
    }, (error) => {
      toast({ title: 'Error', description: 'Could not fetch test reports.', variant: 'destructive' });
    });

    const qPatients = query(collection(db, 'patient'));
    const unsubPatients = onSnapshot(qPatients, (snapshot) => {
      setPatients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient)));
    }, (error) => {
      toast({ title: 'Error', description: 'Could not fetch patients.', variant: 'destructive' });
    });

    setLoading(false);

    return () => {
        unsubReports();
        unsubPatients();
    }
  }, [toast]);

  const getBillHtmlContent = (reportData: TestReport, fee: number, billNumber: string) => {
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
        <p style="margin: 4px 0; font-size: 14px;"><strong>Name:</strong> ${reportData.patientName}</p>
        <p style="margin: 4px 0; font-size: 14px;"><strong>Age:</strong> ${reportData.patientAge}</p>
        <p style="margin: 4px 0; font-size: 14px;"><strong>Gender:</strong> ${reportData.patientGender}</p>
        <p style="margin: 4px 0; font-size: 14px;"><strong>Phone:</strong> ${reportData.patientPhone}</p>
        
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
                    <td style="padding: 8px; border: 1px solid #ddd;">Test for ${reportData.testName}</td>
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

  const onSubmitAndPrint = async (data: TestReportFormValues) => {
    try {
        const batch = writeBatch(db);
        const reportRef = doc(collection(db, 'test_reports'));

        const allDocs = await getDocs(collection(db, 'test_reports'));
        const billNumber = `HNB-TEST-${new Date().getFullYear()}-${(allDocs.size + 1).toString().padStart(3, '0')}`;
        
        let reportDataForPdf: TestReport;

        if (data.isExistingPatient) {
            const patient = patients.find(p => p.id === data.patientId);
            if (!patient) {
                toast({ title: 'Error', description: 'Selected patient not found.', variant: 'destructive' });
                return;
            }
            reportDataForPdf = {
                id: reportRef.id,
                ...data,
                patientId: patient.id,
                patientName: patient.name,
                patientPhone: patient.phone,
                patientAge: patient.age,
                patientGender: patient.gender,
                createdAt: serverTimestamp(),
                billNumber,
            };
        } else {
             reportDataForPdf = {
                id: reportRef.id,
                ...data,
                patientAge: data.patientAge || 0,
                patientGender: data.patientGender || 'Male',
                createdAt: serverTimestamp(),
                billNumber,
            };
        }
        
        batch.set(reportRef, reportDataForPdf);
        await batch.commit();

        handlePrint(getBillHtmlContent(reportDataForPdf, data.testFee, billNumber), 'Bill');

        toast({ title: 'Success!', description: 'New test report has been saved.' });
        form.reset({
             isExistingPatient,
             patientId: '',
             testName: 'FeNO',
             reportDate: format(new Date(), 'yyyy-MM-dd'),
             feno_lt_25: '',
             feno_25_50: '',
             feno_gt_50: '',
             testFee: 0,
        });

    } catch (error) {
      console.error('Error saving data:', error);
      toast({ title: 'Error', description: 'Failed to save the new report.', variant: 'destructive' });
    }
  };

  const getPdfContent = (report: TestReport) => {
    return `
    <div style="font-family: Arial, sans-serif; color: black; width: 210mm; min-height: 297mm; margin: auto; padding: 40px; background: white; box-sizing: border-box;">
      <div style="text-align: center; margin-bottom: 40px;">
        <h1 style="font-size: 24px; font-weight: bold; margin: 0; text-transform: uppercase; letter-spacing: 1px;">${report.testName} Report</h1>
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
              <p style="margin: 5px 0; font-weight: bold;">(<20ppb in children)</p>
              <p style="margin: 10px 0 0 0; font-size: 16px; font-weight: bold;">${report.feno_lt_25}</p>
          </div>
          <div style="border: 1px solid #000; padding: 10px 15px;">
              <p style="margin: 0; font-weight: bold;">FeNO 25-50 ppb</p>
              <p style="margin: 5px 0; font-weight: bold;">(20-35 ppb in children)</p>
              <p style="margin: 10px 0 0 0; font-size: 16px; font-weight: bold;">${report.feno_25_50}</p>
          </div>
          <div style="border: 1px solid #000; padding: 10px 15px;">
              <p style="margin: 0; font-weight: bold;">FeNO > 50ppb</p>
              <p style="margin: 5px 0; font-weight: bold;">(>35ppb in children)</p>
              <p style="margin: 10px 0 0 0; font-size: 16px; font-weight: bold;">${report.feno_gt_50}</p>
          </div>
      </div>
    </div>
    `;
  };
  
  const handlePrint = (content: string, type: 'Report' | 'Bill') => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        toast({ title: 'Error', description: 'Please allow pop-ups to print.', variant: 'destructive' });
        return;
    }
    printWindow.document.write(`<html><head><title>Print ${type}</title>`);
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
  }

  const totalPages = Math.ceil(testReports.length / itemsPerPage);
  const paginatedReports = testReports.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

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
                    <form onSubmit={form.handleSubmit(onSubmitAndPrint)} className="space-y-4">
                        <div className="flex items-center space-x-2">
                            <Button type="button" variant={isExistingPatient ? "default" : "outline"} onClick={() => setIsExistingPatient(true)}>Existing Patient</Button>
                            <Button type="button" variant={!isExistingPatient ? "default" : "outline"} onClick={() => setIsExistingPatient(false)}>New Patient</Button>
                        </div>
                        {isExistingPatient ? (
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
                                                ? patients.find(
                                                    (p) => p.id === field.value
                                                )?.name
                                                : "Select patient"}
                                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                            </Button>
                                        </FormControl>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                        <Command>
                                            <CommandInput placeholder="Search patient..." />
                                            <CommandList>
                                                <CommandEmpty>No patient found.</CommandEmpty>
                                                <CommandGroup>
                                                {patients.map((p) => (
                                                    <CommandItem
                                                    value={`${p.name} ${p.phone}`}
                                                    key={p.id}
                                                    onSelect={() => {
                                                        form.setValue("patientId", p.id);
                                                        form.setValue('patientName', p.name);
                                                        form.setValue('patientPhone', p.phone);
                                                        form.setValue('patientAge', p.age);
                                                        form.setValue('patientGender', p.gender);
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
                        ) : (
                            <>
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
                                        <FormItem><FormLabel>Age</FormLabel><FormControl><Input type="number" placeholder="e.g., 35" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.valueAsNumber)} /></FormControl><FormMessage /></FormItem>
                                    )}/>
                                    <FormField control={form.control} name="patientGender" render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Gender</FormLabel>
                                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                <FormControl><SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger></FormControl>
                                                <SelectContent>
                                                    <SelectItem value="Male">Male</SelectItem>
                                                    <SelectItem value="Female">Female</SelectItem>
                                                    <SelectItem value="Other">Other</SelectItem>
                                                </SelectContent>
                                            </Select>
                                            <FormMessage />
                                        </FormItem>
                                    )}/>
                                </div>
                            </>
                        )}
                        <FormField control={form.control} name="testName" render={({ field }) => (
                            <FormItem><FormLabel>Test Name</FormLabel><FormControl><Input placeholder="e.g., FeNO" {...field} /></FormControl><FormMessage /></FormItem>
                        )}/>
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

                        <FormField control={form.control} name="testFee" render={({ field }) => (
                            <FormItem><FormLabel>Test Fee</FormLabel><FormControl><Input type="number" placeholder="Enter fee amount" {...field} onChange={e => field.onChange(e.target.valueAsNumber)} /></FormControl><FormMessage /></FormItem>
                        )}/>

                        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                            <Receipt className="mr-2 h-4 w-4" />
                            {form.formState.isSubmitting ? 'Saving...' : 'Save & Print Bill'}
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
                     <div className="space-y-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-20 w-full" /></div>
                ) : (
                <>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Sr. No.</TableHead>
                            <TableHead>Patient</TableHead>
                             <TableHead>Test Name</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginatedReports.map((report, index) => {
                            const displayIndex = ((currentPage - 1) * itemsPerPage) + index + 1;
                            return (
                                <TableRow key={report.id}>
                                    <TableCell>{displayIndex}</TableCell>
                                    <TableCell className="font-medium">
                                        <div>{report.patientName}</div>
                                        <div className="text-sm text-muted-foreground">{report.patientPhone}</div>
                                    </TableCell>
                                    <TableCell>{report.testName}</TableCell>
                                    <TableCell>{report.reportDate ? format(parseISO(report.reportDate), 'dd-MM-yyyy') : 'N/A'}</TableCell>
                                    <TableCell className="text-right space-x-2">
                                         <Button variant="outline" size="sm" onClick={() => handlePrint(getBillHtmlContent(report, report.testFee || 0, report.billNumber || 'N/A'), 'Bill')}>
                                            <Receipt className="mr-2 h-4 w-4" /> Bill
                                        </Button>
                                        <Button variant="outline" size="sm" onClick={() => handlePrint(getPdfContent(report), 'Report')}>
                                            <Printer className="mr-2 h-4 w-4" /> Print
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                         {paginatedReports.length === 0 && (
                            <TableRow>
                                <TableCell colSpan={5} className="text-center h-24">No test reports found.</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>

                {/* Pagination UI */}
                <div className="flex items-center justify-between space-x-2 py-4">
                    <div className="text-sm text-muted-foreground">
                        Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, testReports.length)} of {testReports.length} entries
                    </div>
                    <div className="flex items-center space-x-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                            disabled={currentPage === 1}
                        >
                            <ChevronLeft className="h-4 w-4 mr-1" /> Previous
                        </Button>
                        <div className="text-sm font-medium">Page {currentPage} of {totalPages || 1}</div>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                            disabled={currentPage === totalPages || totalPages === 0}
                        >
                            Next <ChevronRight className="h-4 w-4 ml-1" />
                        </Button>
                    </div>
                </div>
                </>
                )}
            </CardContent>
        </Card>
    </div>
    </>
  );
}
