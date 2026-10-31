
'use client';

import { useEffect, useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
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
import { Printer, Receipt, ChevronsUpDown, Check, Plus, Trash2 } from 'lucide-react';
import type { AllergyBill, Patient, Doctor } from '@/lib/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';

const testItemSchema = z.object({
  name: z.string().min(1, 'Test name is required.'),
  price: z.coerce.number().min(0, 'Price must be a positive number.'),
});

const allergyBillSchema = z.discriminatedUnion('isExistingPatient', [
    z.object({
        isExistingPatient: z.literal(true),
        patientId: z.string().min(1, 'Please select a patient.'),
        referralDoctor: z.string().optional(),
        paymentMode: z.string().min(1, 'Payment mode is required.'),
        tests: z.array(testItemSchema).min(1, 'At least one test is required.'),
        concession: z.coerce.number().min(0).optional(),
        comments: z.string().optional(),
        patientName: z.string().optional(),
        patientAge: z.coerce.number().optional(),
        patientGender: z.enum(['Male', 'Female', 'Other']).optional(),
    }),
    z.object({
        isExistingPatient: z.literal(false),
        patientName: z.string().min(1, 'Name is required.'),
        patientAge: z.coerce.number().min(1, 'Age is required.'),
        patientGender: z.enum(['Male', 'Female', 'Other']),
        referralDoctor: z.string().optional(),
        paymentMode: z.string().min(1, 'Payment mode is required.'),
        tests: z.array(testItemSchema).min(1, 'At least one test is required.'),
        concession: z.coerce.number().min(0).optional(),
        comments: z.string().optional(),
        patientId: z.string().optional(),
    })
]);

type AllergyBillFormValues = z.infer<typeof allergyBillSchema>;

const toWords = (num: number) => {
    const a = ['','one ','two ','three ','four ', 'five ','six ','seven ','eight ','nine ','ten ','eleven ','twelve ','thirteen ','fourteen ','fifteen ','sixteen ','seventeen ','eighteen ','nineteen '];
    const b = ['', '', 'twenty','thirty','forty','fifty', 'sixty','seventy','eighty','ninety'];
    
    function inWords(n: number): string {
        let str = '';
        if (n > 99) {
            str += a[Math.floor(n / 100)] + 'hundred ';
            n %= 100;
        }
        if (n > 19) {
            str += b[Math.floor(n / 10)] + a[n % 10];
        } else {
            str += a[n];
        }
        return str;
    }

    if (num === 0) return 'Zero only';

    let result = '';
    result += inWords(Math.floor(num / 10000000)) ? inWords(Math.floor(num / 10000000) % 100) + 'crore ' : '';
    result += inWords(Math.floor(num / 100000) % 100) + 'lakh ';
    result += inWords(Math.floor(num / 1000) % 100) + 'thousand ';
    result += inWords(Math.floor(num / 100) % 10);
    if(Math.floor(num / 100) % 10 > 0) result += 'hundred ';
    if (num > 100 && num % 100 > 0) result += 'and ';
    result += inWords(num % 100);

    result = result.trim().replace(/\s+/g, ' ');
    if (result) {
        return result.charAt(0).toUpperCase() + result.slice(1) + ' only.';
    }
    return 'Zero only.';
};

export default function AllergyBillPage() {
  const [bills, setBills] = useState<AllergyBill[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [isExistingPatient, setIsExistingPatient] = useState(true);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [referralPopoverOpen, setReferralPopoverOpen] = useState(false);

  const { toast } = useToast();

  const form = useForm<AllergyBillFormValues>({
    resolver: zodResolver(allergyBillSchema),
    defaultValues: {
      isExistingPatient: true,
      patientId: '',
      tests: [],
      paymentMode: 'UPI',
      concession: 0,
      comments: '',
    },
  });
  
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "tests",
  });

  const watchedTests = form.watch('tests');
  const watchedConcession = form.watch('concession');
  const total = watchedTests.reduce((sum, test) => sum + (Number(test.price) || 0), 0);
  const payableAmount = total - (Number(watchedConcession) || 0);

  useEffect(() => {
    form.setValue('isExistingPatient', isExistingPatient);
  }, [isExistingPatient, form]);

  useEffect(() => {
    const qBills = query(collection(db, 'allergy_bills'), orderBy('billDate', 'desc'));
    const unsubBills = onSnapshot(qBills, (snapshot) => {
      setBills(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AllergyBill)));
    });

    const qPatients = query(collection(db, 'patient'), orderBy('name'));
    const unsubPatients = onSnapshot(qPatients, (snapshot) => {
      setPatients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient)));
    }, (error) => {
      toast({ title: 'Error', description: 'Could not fetch patients.', variant: 'destructive' });
    });

    const qDoctors = query(collection(db, 'doctor'), orderBy('name'));
    const unsubDoctors = onSnapshot(qDoctors, (snapshot) => {
      setDoctors(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor)));
    }, (error) => {
        toast({ title: 'Error', description: 'Could not fetch doctors.', variant: 'destructive' });
    });


    setLoading(false);

    return () => {
        unsubBills();
        unsubPatients();
        unsubDoctors();
    }
  }, [toast]);

  const getBillHtmlContent = (billData: any) => {
    const billDate = format(new Date(), 'dd/MM/yy, hh:mm a');
    return `
      <div style="font-family: Arial, sans-serif; color: black; width: 210mm; min-height: 297mm; margin: auto; padding: 20px; background: white;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="font-size: 20px; font-weight: bold; margin: 0; text-transform: uppercase;">Health Nest Bardhaman</h1>
          <p style="font-size: 10px; margin: 2px 0; font-weight: bold;">(In associate with SALTLAKE Asthma & Allergy Clinic, Bidhannagar, Kolkata, West Bengal, 700097)</p>
          <p style="font-size: 11px; margin: 0;">123 Clinic Road, Bardhaman, West Bengal - 713101</p>
          <p style="font-size: 11px; margin: 0;">Contact: +91 8927026960 | Email: info@healthnest.com</p>
        </div>
        <h2 style="text-align: center; font-size: 16px; font-weight: bold; margin-bottom: 15px; text-decoration: underline;">RECEIPT</h2>
        
        <table style="width: 100%; font-size: 12px; margin-bottom: 10px; border-collapse: collapse;">
          <tr>
            <td style="padding: 2px 0;"><strong>Receipt No.:</strong> ${billData.receiptNo}</td>
            <td style="padding: 2px 0;"><strong>Name:</strong> ${billData.patientName} (ID: ${billData.patientUniqueId || 'N/A'})</td>
            <td style="padding: 2px 0;"><strong>Sex/Age:</strong> ${billData.patientGender} / ${billData.patientAge} years</td>
          </tr>
           <tr>
            <td style="padding: 2px 0;"><strong>Payment Mode:</strong> ${billData.paymentMode}</td>
            <td style="padding: 2px 0;"><strong>Referral:</strong> ${billData.referralDoctor || 'N/A'}</td>
            <td style="padding: 2px 0;"><strong>Date & Time:</strong> ${billDate}</td>
          </tr>
        </table>
        
        <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
          <thead style="background-color: #f2f2f2;">
            <tr>
              <th style="padding: 5px; border: 1px solid #999; text-align: left; width: 5%;">Sr.</th>
              <th style="padding: 5px; border: 1px solid #999; text-align: left;">Test Name</th>
              <th style="padding: 5px; border: 1px solid #999; text-align: right; width: 20%;">Test Price</th>
            </tr>
          </thead>
          <tbody>
            ${billData.tests.map((test: any, index: number) => `
              <tr>
                <td style="padding: 5px; border: 1px solid #999;">${index + 1}</td>
                <td style="padding: 5px; border: 1px solid #999;">${test.name}</td>
                <td style="padding: 5px; border: 1px solid #999; text-align: right;">${Number(test.price).toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div style="display: flex; justify-content: space-between; margin-top: 10px; font-size: 12px;">
            <div>
              <p><strong>Payable Amount (in words):</strong> ${toWords(billData.payableAmount)}</p>
            </div>
            <table style="width: 250px; border-collapse: collapse;">
                <tr><td style="text-align: right; padding: 3px;">Total:</td><td style="text-align: right; padding: 3px;">${billData.total.toFixed(2)}</td></tr>
                <tr><td style="text-align: right; padding: 3px;">Concession:</td><td style="text-align: right; padding: 3px;">${billData.concession.toFixed(2)}</td></tr>
                <tr style="font-weight: bold;"><td style="text-align: right; padding: 3px;">Payable Amount:</td><td style="text-align: right; padding: 3px;">${billData.payableAmount.toFixed(2)}</td></tr>
                <tr style="font-weight: bold;"><td style="text-align: right; padding: 3px;">Total Paid:</td><td style="text-align: right; padding: 3px;">${billData.payableAmount.toFixed(2)}</td></tr>
            </table>
        </div>

        <p style="font-size: 12px;"><strong>Comments:</strong> ${billData.comments || ''}</p>
        
        <div style="margin-top: 80px; text-align: right; font-size: 12px;">
            <p>.........................................</p>
            <p>Cashier's Signature</p>
        </div>
      </div>
    `;
  };

  const onSubmitAndPrint = async (data: AllergyBillFormValues) => {
    try {
        const batch = writeBatch(db);
        const billRef = doc(collection(db, 'allergy_bills'));

        const allDocs = await getDocs(collection(db, 'allergy_bills'));
        const receiptNo = `HNB-A-${new Date().getFullYear()}-${(allDocs.size + 1).toString().padStart(4, '0')}`;
        
        let finalBillData: any;

        if (data.isExistingPatient) {
            const patient = patients.find(p => p.id === data.patientId);
            if (!patient) {
                toast({ title: 'Error', description: 'Selected patient not found.', variant: 'destructive' });
                return;
            }
            finalBillData = { ...data, patientUniqueId: patient.uniqueId, patientName: patient.name, patientAge: patient.age, patientGender: patient.gender };
        } else {
            finalBillData = { ...data };
        }
        
        const dbData = {
          ...finalBillData,
          receiptNo,
          billDate: serverTimestamp(),
          total,
          payableAmount,
        };

        batch.set(billRef, dbData);
        await batch.commit();

        handlePrint(getBillHtmlContent(dbData));

        toast({ title: 'Success!', description: 'New allergy bill has been saved.' });
        form.reset({
             isExistingPatient,
             patientId: '',
             tests: [],
             referralDoctor: '',
             paymentMode: 'UPI',
             concession: 0,
             comments: '',
        });

    } catch (error) {
      console.error('Error saving data:', error);
      toast({ title: 'Error', description: 'Failed to save the new bill.', variant: 'destructive' });
    }
  };
  
  const handlePrint = (content: string) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
        toast({ title: 'Error', description: 'Please allow pop-ups to print.', variant: 'destructive' });
        return;
    }
    printWindow.document.write(`<html><head><title>Print Bill</title>`);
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

  return (
    <>
    <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
            <CardHeader>
                <CardTitle>Create Allergy Bill</CardTitle>
                <CardDescription>Enter patient and test details to generate a bill.</CardDescription>
            </CardHeader>
            <CardContent>
                 <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmitAndPrint)} className="space-y-4">
                        <div className="flex items-center space-x-2">
                            <Button type="button" variant={isExistingPatient ? "default" : "outline"} onClick={() => setIsExistingPatient(true)}>Existing Patient</Button>
                            <Button type="button" variant={!isExistingPatient ? "default" : "outline"} onClick={() => setIsExistingPatient(false)}>New Patient</Button>
                        </div>
                        {isExistingPatient ? (
                            <FormField control={form.control} name="patientId" render={({ field }) => (
                                <FormItem className="flex flex-col"><FormLabel>Patient <span className="text-destructive">*</span></FormLabel>
                                <Popover open={popoverOpen} onOpenChange={setPopoverOpen}><PopoverTrigger asChild><FormControl>
                                <Button variant="outline" role="combobox" className={cn("w-full justify-between",!field.value && "text-muted-foreground")}>{field.value? patients.find((p) => p.id === field.value)?.name: "Select patient"}<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" /></Button>
                                </FormControl></PopoverTrigger><PopoverContent className="w-[--radix-popover-trigger-width] p-0"><Command><CommandInput placeholder="Search patient..." />
                                <CommandList><CommandEmpty>No patient found.</CommandEmpty><CommandGroup>
                                {patients.map((p) => (<CommandItem value={`${p.name} ${p.phone}`} key={p.id} onSelect={() => {form.setValue("patientId", p.id); setPopoverOpen(false);}}>
                                <Check className={cn("mr-2 h-4 w-4",p.id === field.value? "opacity-100": "opacity-0")}/>{p.name} ({p.phone})</CommandItem>))}
                                </CommandGroup></CommandList></Command></PopoverContent></Popover><FormMessage /></FormItem>
                            )}/>
                        ) : (
                            <>
                                <div className="grid grid-cols-2 gap-4">
                                    <FormField control={form.control} name="patientName" render={({ field }) => (<FormItem><FormLabel>Name</FormLabel><FormControl><Input placeholder="e.g., John Doe" {...field} /></FormControl><FormMessage /></FormItem>)}/>
                                    <FormField control={form.control} name="patientAge" render={({ field }) => (<FormItem><FormLabel>Age</FormLabel><FormControl><Input type="number" placeholder="e.g., 35" {...field} value={field.value ?? ''} onChange={e => field.onChange(e.target.valueAsNumber)} /></FormControl><FormMessage /></FormItem>)}/>
                                </div>
                                <FormField control={form.control} name="patientGender" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Gender</FormLabel>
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
                                )}/>
                            </>
                        )}
                        <div className="grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="referralDoctor"
                                render={({ field }) => (
                                    <FormItem className="flex flex-col">
                                        <FormLabel>Referral Doctor</FormLabel>
                                        <Popover open={referralPopoverOpen} onOpenChange={setReferralPopoverOpen}>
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
                                                        {field.value || "Select doctor"}
                                                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                                    </Button>
                                                </FormControl>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                                <Command>
                                                    <CommandInput placeholder="Search doctor..." />
                                                    <CommandList>
                                                        <CommandEmpty>No doctor found.</CommandEmpty>
                                                        <CommandGroup>
                                                            <CommandItem value="Self" onSelect={() => {form.setValue("referralDoctor", "Self"); setReferralPopoverOpen(false);}}>
                                                                <Check className={cn("mr-2 h-4 w-4", "Self" === field.value ? "opacity-100" : "opacity-0")} />
                                                                Self
                                                            </CommandItem>
                                                            {doctors.map((doctor) => (
                                                                <CommandItem
                                                                    value={doctor.name}
                                                                    key={doctor.id}
                                                                    onSelect={() => {
                                                                        form.setValue("referralDoctor", doctor.name)
                                                                        setReferralPopoverOpen(false)
                                                                    }}
                                                                >
                                                                    <Check className={cn("mr-2 h-4 w-4", doctor.name === field.value ? "opacity-100" : "opacity-0")} />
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
                            <FormField control={form.control} name="paymentMode" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Payment Mode</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select mode" />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="UPI">UPI</SelectItem>
                                            <SelectItem value="Cash">Cash</SelectItem>
                                            <SelectItem value="Card">Card</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}/>
                        </div>
                        
                        <div className="space-y-2 pt-4">
                            <h4 className="font-medium">Tests</h4>
                            <div className="flex flex-wrap gap-2 mb-2">
                                <Button type="button" size="sm" variant="secondary" onClick={() => append({ name: 'Skin Prick Test', price: 2500 })}>
                                    <Plus className="mr-2 h-4 w-4"/> Skin Prick Test
                                </Button>
                                <Button type="button" size="sm" variant="secondary" onClick={() => append({ name: 'Drug Allergy Test', price: 3500 })}>
                                    <Plus className="mr-2 h-4 w-4"/> Drug Allergy Test
                                </Button>
                            </div>
                            {fields.map((item, index) => (
                                <div key={item.id} className="flex items-center gap-2">
                                    <Input {...form.register(`tests.${index}.name`)} placeholder="Test Name" className="flex-1"/>
                                    <Input type="number" {...form.register(`tests.${index}.price`)} placeholder="Price" className="w-28"/>
                                    <Button type="button" variant="destructive" size="icon" onClick={() => remove(index)}><Trash2 className="h-4 w-4" /></Button>
                                </div>
                            ))}
                             {fields.length === 0 && (
                                <p className="text-sm text-muted-foreground text-center py-2">Please add one or more tests.</p>
                            )}
                            <Button type="button" variant="outline" size="sm" onClick={() => append({ name: '', price: 0 })}>
                                <Plus className="mr-2 h-4 w-4"/>Add Custom Test
                            </Button>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <FormField control={form.control} name="concession" render={({ field }) => (<FormItem><FormLabel>Concession (INR)</FormLabel><FormControl><Input type="number" placeholder="e.g., 100" {...field} onChange={e => field.onChange(e.target.valueAsNumber)}/></FormControl><FormMessage /></FormItem>)}/>
                            <div className="space-y-2 text-right">
                                <p>Total: <strong>{total.toFixed(2)}</strong></p>
                                <p className="text-lg font-bold">Payable: <strong>{payableAmount.toFixed(2)}</strong></p>
                            </div>
                        </div>

                        <FormField control={form.control} name="comments" render={({ field }) => (<FormItem><FormLabel>Comments</FormLabel><FormControl><Textarea placeholder="Any comments..." {...field} /></FormControl><FormMessage /></FormItem>)}/>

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
                <CardTitle>Generated Bills</CardTitle>
                <CardDescription>List of all saved allergy bills.</CardDescription>
            </CardHeader>
            <CardContent>
                {loading ? (
                     <div className="space-y-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-20 w-full" /></div>
                ) : (
                <Table>
                    <TableHeader><TableRow><TableHead>Receipt No.</TableHead><TableHead>Patient</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                    <TableBody>
                        {bills.map((bill) => (
                            <TableRow key={bill.id}>
                                <TableCell className="font-medium">{bill.receiptNo}</TableCell>
                                <TableCell>{bill.patientName}</TableCell>
                                <TableCell>{bill.billDate ? format(bill.billDate.toDate(), 'dd-MM-yyyy') : 'N/A'}</TableCell>
                                <TableCell className="text-right">{bill.payableAmount.toFixed(2)}</TableCell>
                                <TableCell className="text-right space-x-2">
                                    <Button variant="outline" size="sm" onClick={() => handlePrint(getBillHtmlContent(bill))}>
                                        <Printer className="mr-2 h-4 w-4" /> Print
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                         {bills.length === 0 && (
                            <TableRow><TableCell colSpan={5} className="text-center h-24">No bills found.</TableCell></TableRow>
                        )}
                    </TableBody>
                </Table>
                )}
            </CardContent>
        </Card>
    </div>
    </>
  );
}
