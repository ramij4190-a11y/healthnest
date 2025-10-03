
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
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { format, parseISO, startOfDay, endOfDay, startOfMonth, endOfMonth, startOfYear, endOfYear, isWithinInterval } from 'date-fns';
import { Save, Trash2, IndianRupee } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import type { ClinicCost } from '@/lib/types';


const costSchema = z.object({
  note: z.string().min(1, 'Note is required.'),
  amount: z.coerce.number().positive('Amount must be greater than zero.'),
});

type CostFormValues = z.infer<typeof costSchema>;

export default function ClinicCostPage() {
  const [costs, setCosts] = useState<ClinicCost[]>([]);
  const [loading, setLoading] = useState(true);
  const [costToDelete, setCostToDelete] = useState<string | null>(null);
  const [isAlertOpen, setIsAlertOpen] = useState(false);

  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  
  const { toast } = useToast();

  const form = useForm<CostFormValues>({
    resolver: zodResolver(costSchema),
    defaultValues: {
      note: '',
      amount: 0,
    },
  });

  useEffect(() => {
    const qCosts = query(collection(db, 'clinic_costs'), orderBy('date', 'desc'));
    const unsubCosts = onSnapshot(qCosts, (snapshot) => {
        setCosts(snapshot.docs.map(doc => ({id: doc.id, ...doc.data()} as ClinicCost)));
        setLoading(false);
    }, (error) => {
      console.error("Error fetching costs:", error);
      toast({ title: 'Error', description: 'Could not fetch clinic costs.', variant: 'destructive' });
      setLoading(false);
    });
    return () => unsubCosts();
  }, [toast]);
  

  const onSubmit = async (data: CostFormValues) => {
    try {
      await addDoc(collection(db, 'clinic_costs'), {
        ...data,
        date: serverTimestamp(),
      });
      toast({
        title: 'Success!',
        description: 'New expense has been added.',
      });
      form.reset();
    } catch (error) {
      console.error('Error saving cost:', error);
      toast({
        title: 'Error',
        description: 'Failed to save the new expense.',
        variant: 'destructive',
      });
    }
  };
  
  const handleDeleteClick = (costId: string) => {
    setCostToDelete(costId);
    setIsAlertOpen(true);
  }

  const handleDeleteConfirm = async () => {
    if (!costToDelete) return;
    try {
        await deleteDoc(doc(db, 'clinic_costs', costToDelete));
        toast({ title: 'Success', description: 'Expense deleted successfully.' });
    } catch (error) {
        console.error("Error deleting expense:", error);
        toast({ title: 'Error', description: 'Failed to delete expense.', variant: 'destructive' });
    } finally {
        setIsAlertOpen(false);
        setCostToDelete(null);
    }
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };
  
  const calculateTotal = (entries: ClinicCost[]) => {
    return entries.reduce((acc, cost) => acc + cost.amount, 0);
  }
  
  const now = new Date();
  const todayCosts = costs.filter(c => isWithinInterval(c.date.toDate(), { start: startOfDay(now), end: endOfDay(now) }));
  const monthCosts = costs.filter(c => isWithinInterval(c.date.toDate(), { start: startOfMonth(now), end: endOfMonth(now) }));
  const yearCosts = costs.filter(c => isWithinInterval(c.date.toDate(), { start: startOfYear(now), end: endOfYear(now) }));
  
  const customCosts = costs.filter(c => {
    if (!customStartDate || !customEndDate) return true; // Show all if no custom range
    const costDate = c.date.toDate();
    const start = startOfDay(parseISO(customStartDate));
    const end = endOfDay(parseISO(customEndDate));
    return isWithinInterval(costDate, { start, end });
  })


  return (
    <>
    <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
            <CardHeader>
                <CardTitle>Add New Expense</CardTitle>
                <CardDescription>Record a new cost for the clinic.</CardDescription>
            </CardHeader>
            <CardContent>
                 <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="note"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Expense Note</FormLabel>
                                    <FormControl>
                                        <Input placeholder="e.g., Office stationery" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                         <FormField
                            control={form.control}
                            name="amount"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Amount (INR)</FormLabel>
                                    <FormControl>
                                        <Input type="number" placeholder="e.g., 500" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                            <Save className="mr-2 h-4 w-4" />
                            {form.formState.isSubmitting ? 'Saving...' : 'Save Expense'}
                        </Button>
                    </form>
                 </Form>
            </CardContent>
        </Card>

        <Card className="lg:col-span-2">
            <CardHeader>
                <CardTitle>Expense Summary</CardTitle>
                <CardDescription>Overview of clinic operational costs.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Today's Expense</CardTitle>
                        <IndianRupee className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatCurrency(calculateTotal(todayCosts))}</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">This Month's Expense</CardTitle>
                        <IndianRupee className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatCurrency(calculateTotal(monthCosts))}</div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">This Year's Expense</CardTitle>
                        <IndianRupee className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatCurrency(calculateTotal(yearCosts))}</div>
                    </CardContent>
                </Card>
            </CardContent>
        </Card>
    </div>

    <Card className="mt-6">
        <CardHeader>
            <div className="flex justify-between items-center">
                <div>
                    <CardTitle>Expense Log</CardTitle>
                    <CardDescription>Detailed list of all recorded expenses.</CardDescription>
                </div>
                 <div className="flex items-center gap-2">
                    <Input 
                        type="date"
                        value={customStartDate}
                        onChange={(e) => setCustomStartDate(e.target.value)}
                        className="w-[180px]"
                    />
                    <span className="text-muted-foreground">to</span>
                    <Input 
                        type="date"
                        value={customEndDate}
                        onChange={(e) => setCustomEndDate(e.target.value)}
                        className="w-[180px]"
                    />
                     <Button variant="outline" onClick={() => { setCustomStartDate(''); setCustomEndDate(''); }}>Clear</Button>
                </div>
            </div>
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
                        <TableHead>Date</TableHead>
                        <TableHead>Note</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {customCosts.map((cost, index) => (
                        <TableRow key={cost.id}>
                            <TableCell>{index + 1}</TableCell>
                            <TableCell>{cost.date ? format(cost.date.toDate(), 'PPp') : 'N/A'}</TableCell>
                            <TableCell className="font-medium">{cost.note}</TableCell>
                            <TableCell className="text-right font-semibold">{formatCurrency(cost.amount)}</TableCell>
                            <TableCell className="text-right">
                                <Button variant="ghost" size="icon" onClick={() => handleDeleteClick(cost.id)}>
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </TableCell>
                        </TableRow>
                    ))}
                    {customCosts.length === 0 && (
                         <TableRow>
                            <TableCell colSpan={5} className="text-center h-24">No expenses recorded for this period.</TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
            )}
        </CardContent>
    </Card>

    <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
                This will permanently delete this expense record. This action cannot be undone.
            </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>Continue</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
