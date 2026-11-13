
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
import { collection, serverTimestamp, query, orderBy, onSnapshot, getDocs, writeBatch, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { format } from 'date-fns';
import { Printer, Receipt, ChevronLeft, ChevronRight } from 'lucide-react';
import type { FenoBill } from '@/lib/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const fenoBillSchema = z.object({
  patientName: z.string().min(1, 'Name is required.'),
  patientPhone: z.string().min(10, 'Valid phone number is required.'),
  patientAge: z.coerce.number().min(1, 'Age is required.'),
  patientGender: z.enum(['Male', 'Female', 'Other']),
  paymentMode: z.enum(['Cash', 'UPI', 'Card']),
  amount: z.coerce.number().min(0, 'Amount must be positive.'),
  serviceType: z.enum(['FeNO', 'ECG']),
});

type FenoBillFormValues = z.infer<typeof fenoBillSchema>;

export default function FenoBillPage() {
  const [bills, setBills] = useState<FenoBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterDate, setFilterDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const { toast } = useToast();

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  const form = useForm<FenoBillFormValues>({
    resolver: zodResolver(fenoBillSchema),
    defaultValues: {
      patientName: '',
      patientPhone: '',
      patientAge: undefined,
      patientGender: 'Male',
      paymentMode: 'UPI',
      amount: 0,
      serviceType: 'FeNO',
    },
  });

  useEffect(() => {
    const qBills = query(collection(db, 'feno_bills'), orderBy('createdAt', 'desc'));
    const unsubBills = onSnapshot(qBills, (snapshot) => {
      setBills(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FenoBill)));
      setLoading(false);
    }, (error) => {
        toast({ title: 'Error', description: 'Could not fetch bills.', variant: 'destructive' });
        setLoading(false);
    });

    return () => unsubBills();
  }, [toast]);

  const filteredBills = bills.filter(bill => {
    if (!filterDate) return true;
    const billDate = bill.billDate ? format(bill.billDate.toDate(), 'yyyy-MM-dd') : '';
    return billDate === filterDate;
  });

  const totalPages = Math.ceil(filteredBills.length / itemsPerPage);
  const paginatedBills = filteredBills.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const getBillHtmlContent = (billData: FenoBill) => {
    const billDate = format(new Date(), 'dd/MM/yy, hh:mm a');
    const amountFormatted = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(billData.amount);
    
    const serviceName = billData.serviceType === 'ECG' ? 'ECG' : 'FeNO';
    const serviceDescription = billData.serviceType === 'ECG' ? 'ECG (Electrocardiogram) Test' : 'FeNO (Fractional exhaled Nitric Oxide) Test';

    return `
      <div style="font-family: Arial, sans-serif; color: black; width: 210mm; min-height: 297mm; margin: auto; padding: 20px; background: white;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="font-size: 22px; font-weight: bold; margin: 0; text-transform: uppercase;">Health Nest Bardhaman</h1>
          <p style="font-size: 11px; margin: 5px 0;">123 Clinic Road, Bardhaman, West Bengal - 713101</p>
          <p style="font-size: 11px; margin: 0;">Contact: +91 8927026960 | Email: info@healthnest.com</p>
        </div>
        <h2 style="text-align: center; font-size: 18px; font-weight: bold; margin-bottom: 20px; text-decoration: underline;">${serviceName} TEST RECEIPT</h2>
        
        <table style="width: 100%; font-size: 13px; margin-bottom: 20px; border-collapse: collapse;">
          <tr>
            <td style="padding: 5px 0; width: 50%;"><strong>Receipt No.:</strong> ${billData.receiptNo}</td>
            <td style="padding: 5px 0; text-align: right;"><strong>Date:</strong> ${billDate}</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Patient Name:</strong> ${billData.patientName}</td>
            <td style="padding: 5px 0; text-align: right;"><strong>Sex/Age:</strong> ${billData.patientGender} / ${billData.patientAge} Yrs</td>
          </tr>
          <tr>
            <td style="padding: 5px 0;"><strong>Phone:</strong> ${billData.patientPhone}</td>
            <td style="padding: 5px 0; text-align: right;"><strong>Payment Mode:</strong> ${billData.paymentMode}</td>
          </tr>
        </table>
        
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-top: 20px;">
          <thead>
            <tr style="background-color: #f2f2f2;">
              <th style="padding: 10px; border: 1px solid #ddd; text-align: left;">Service Description</th>
              <th style="padding: 10px; border: 1px solid #ddd; text-align: right; width: 150px;">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding: 15px 10px; border: 1px solid #ddd;">${serviceDescription}</td>
              <td style="padding: 15px 10px; border: 1px solid #ddd; text-align: right; font-weight: bold;">${amountFormatted}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr style="font-weight: bold; font-size: 16px;">
              <td style="padding: 10px; border: 1px solid #ddd; text-align: right;">Total Paid</td>
              <td style="padding: 10px; border: 1px solid #ddd; text-align: right;">${amountFormatted}</td>
            </tr>
          </tfoot>
        </table>
        
        <div style="margin-top: 100px; text-align: right; font-size: 13px;">
            <p>.........................................</p>
            <p>Authorized Signature</p>
        </div>
      </div>
    `;
  };

  const onSubmitAndPrint = async (data: FenoBillFormValues) => {
    try {
        const batch = writeBatch(db);
        const billRef = doc(collection(db, 'feno_bills'));

        const allDocs = await getDocs(collection(db, 'feno_bills'));
        const prefix = data.serviceType === 'ECG' ? 'ECG' : 'FENO';
        const receiptNo = `HNB-${prefix}-${new Date().getFullYear()}-${(allDocs.size + 1).toString().padStart(4, '0')}`;
        
        const dbData = {
          ...data,
          receiptNo,
          billDate: serverTimestamp(),
          createdAt: serverTimestamp(),
        };

        batch.set(billRef, dbData);
        await batch.commit();

        handlePrint(getBillHtmlContent(dbData as any));

        toast({ title: 'Success!', description: `${data.serviceType} bill has been saved.` });
        form.reset({
             patientName: '',
             patientPhone: '',
             patientAge: undefined,
             patientGender: 'Male',
             paymentMode: 'UPI',
             amount: 0,
             serviceType: data.serviceType,
        });

    } catch (error) {
      console.error('Error saving data:', error);
      toast({ title: 'Error', description: 'Failed to save the bill.', variant: 'destructive' });
    }
  };
  
  const handlePrint = (content: string) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        toast({ title: 'Error', description: 'Please allow pop-ups to print.', variant: 'destructive' });
        return;
    }
    printWindow.document.write(`<html><head><title>Print Receipt</title>`);
    printWindow.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; } @page { size: A4; margin: 0; } }</style>');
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

  return (
    <div className="flex flex-col gap-6">
    <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
            <CardHeader>
                <CardTitle>Create Test Bill</CardTitle>
                <CardDescription>Generate a quick bill for FeNO or ECG testing.</CardDescription>
            </CardHeader>
            <CardContent>
                 <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmitAndPrint)} className="space-y-4">
                         <FormField control={form.control} name="serviceType" render={({ field }) => (
                            <FormItem>
                                <FormLabel>Service Type</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl><SelectTrigger><SelectValue placeholder="Select service" /></SelectTrigger></FormControl>
                                    <SelectContent>
                                        <SelectItem value="FeNO">FeNO Report</SelectItem>
                                        <SelectItem value="ECG">ECG Report</SelectItem>
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                        )}/>
                        <FormField control={form.control} name="patientName" render={({ field }) => (
                            <FormItem><FormLabel>Patient Name</FormLabel><FormControl><Input placeholder="e.g., John Doe" {...field} /></FormControl><FormMessage /></FormItem>
                        )}/>
                        <FormField control={form.control} name="patientPhone" render={({ field }) => (
                            <FormItem><FormLabel>Phone Number</FormLabel><FormControl><Input placeholder="e.g., 9876543210" {...field} /></FormControl><FormMessage /></FormItem>
                        )}/>
                        <div className="grid grid-cols-2 gap-4">
                            <FormField control={form.control} name="patientAge" render={({ field }) => (
                                <FormItem><FormLabel>Age</FormLabel><FormControl><Input type="number" placeholder="e.g., 25" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.valueAsNumber)} /></FormControl><FormMessage /></FormItem>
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
                                </FormItem>
                            )}/>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <FormField control={form.control} name="paymentMode" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Payment Mode</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl><SelectTrigger><SelectValue placeholder="Select mode" /></SelectTrigger></FormControl>
                                        <SelectContent>
                                            <SelectItem value="UPI">UPI</SelectItem>
                                            <SelectItem value="Cash">Cash</SelectItem>
                                            <SelectItem value="Card">Card</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </FormItem>
                            )}/>
                            <FormField control={form.control} name="amount" render={({ field }) => (
                                <FormItem><FormLabel>Amount (INR)</FormLabel><FormControl><Input type="number" placeholder="e.g., 500" {...field} onChange={e => field.onChange(e.target.valueAsNumber)}/></FormControl><FormMessage /></FormItem>
                            )}/>
                        </div>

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
                <div className="flex justify-between items-center">
                    <div>
                        <CardTitle>Bill Log</CardTitle>
                        <CardDescription>Recent test payments.</CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                        <Input 
                            type="date"
                            value={filterDate}
                            onChange={(e) => setFilterDate(e.target.value)}
                            className="w-[180px]"
                        />
                         <Button variant="outline" onClick={() => setFilterDate('')}>All Time</Button>
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                {loading ? (
                     <div className="space-y-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-20 w-full" /></div>
                ) : (
                <>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Receipt No.</TableHead>
                            <TableHead>Patient</TableHead>
                            <TableHead>Service</TableHead>
                            <TableHead>Date</TableHead>
                             <TableHead>Method</TableHead>
                            <TableHead className="text-right">Amount</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {paginatedBills.map((bill) => (
                            <TableRow key={bill.id}>
                                <TableCell className="font-medium text-xs">{bill.receiptNo}</TableCell>
                                <TableCell>
                                    <div className="text-sm">{bill.patientName}</div>
                                    <div className="text-xs text-muted-foreground">{bill.patientPhone}</div>
                                </TableCell>
                                <TableCell>
                                     <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                                        {bill.serviceType || 'FeNO'}
                                     </span>
                                </TableCell>
                                <TableCell className="text-xs">{bill.billDate ? format(bill.billDate.toDate(), 'dd-MM-yyyy') : 'N/A'}</TableCell>
                                <TableCell className="text-xs">{bill.paymentMode}</TableCell>
                                <TableCell className="text-right font-semibold">{bill.amount.toFixed(2)}</TableCell>
                                <TableCell className="text-right space-x-2">
                                    <Button variant="outline" size="sm" onClick={() => handlePrint(getBillHtmlContent(bill))}>
                                        <Printer className="mr-2 h-4 w-4" /> Print
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                         {paginatedBills.length === 0 && (
                            <TableRow><TableCell colSpan={7} className="text-center h-24">No bills found for this date.</TableCell></TableRow>
                        )}
                    </TableBody>
                </Table>
                
                 <div className="flex items-center justify-between space-x-2 py-4">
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
    </div>
  );
}
