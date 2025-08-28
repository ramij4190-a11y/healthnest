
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
import { Label } from '@/components/ui/label';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { format } from 'date-fns';
import { Save, Trash2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';


type DataStoreEntry = {
    id: string;
    name: string;
    phone: string;
    pincode: string;
    createdAt: any;
}

const dataStoreSchema = z.object({
  name: z.string().min(1, 'Name is required.'),
  phone: z.string().min(10, 'A valid phone number is required.'),
  pincode: z.string().min(1, 'Pin code is required.'),
});

type DataStoreFormValues = z.infer<typeof dataStoreSchema>;

export default function DataStorePage() {
  const [dataEntries, setDataEntries] = useState<DataStoreEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [entryToDelete, setEntryToDelete] = useState<string | null>(null);
  const [isAlertOpen, setIsAlertOpen] = useState(false);

  const { toast } = useToast();
  const form = useForm<DataStoreFormValues>({
    resolver: zodResolver(dataStoreSchema),
    defaultValues: {
      name: '',
      phone: '',
      pincode: '',
    },
  });

  useEffect(() => {
    const q = query(collection(db, 'data_store'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setDataEntries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DataStoreEntry)));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching data:", error);
      toast({ title: 'Error', description: 'Could not fetch data.', variant: 'destructive' });
      setLoading(false);
    });

    return () => unsubscribe();
  }, [toast]);

  const onSubmit = async (data: DataStoreFormValues) => {
    try {
      await addDoc(collection(db, 'data_store'), {
        ...data,
        createdAt: serverTimestamp(),
      });
      toast({
        title: 'Success!',
        description: 'New entry has been saved.',
      });
      form.reset();
    } catch (error) {
      console.error('Error saving data:', error);
      toast({
        title: 'Error',
        description: 'Failed to save the new entry.',
        variant: 'destructive',
      });
    }
  };
  
  const handleDeleteClick = (entryId: string) => {
    setEntryToDelete(entryId);
    setIsAlertOpen(true);
  }

  const handleDeleteConfirm = async () => {
    if (!entryToDelete) return;
    try {
        await deleteDoc(doc(db, 'data_store', entryToDelete));
        toast({ title: 'Success', description: 'Entry deleted successfully.' });
    } catch (error) {
        console.error("Error deleting entry:", error);
        toast({ title: 'Error', description: 'Failed to delete entry.', variant: 'destructive' });
    } finally {
        setIsAlertOpen(false);
        setEntryToDelete(null);
    }
  }


  return (
    <>
    <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
            <CardHeader>
                <CardTitle>Add New Entry</CardTitle>
                <CardDescription>Quickly add a name, phone, and pin code.</CardDescription>
            </CardHeader>
            <CardContent>
                 <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <Label>Name</Label>
                                    <FormControl>
                                        <Input placeholder="e.g., John Doe" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                         <FormField
                            control={form.control}
                            name="phone"
                            render={({ field }) => (
                                <FormItem>
                                    <Label>Phone Number</Label>
                                    <FormControl>
                                        <Input placeholder="e.g., 9876543210" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                         <FormField
                            control={form.control}
                            name="pincode"
                            render={({ field }) => (
                                <FormItem>
                                    <Label>Pin Code</Label>
                                    <FormControl>
                                        <Input placeholder="e.g., 713101" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                            <Save className="mr-2 h-4 w-4" />
                            {form.formState.isSubmitting ? 'Saving...' : 'Save Entry'}
                        </Button>
                    </form>
                 </Form>
            </CardContent>
        </Card>

        <Card className="lg:col-span-3">
            <CardHeader>
                <CardTitle>Stored Data</CardTitle>
                <CardDescription>List of all saved entries.</CardDescription>
            </CardHeader>
            <CardContent>
                 <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Date Added</TableHead>
                            <TableHead>Name</TableHead>
                            <TableHead>Phone</TableHead>
                            <TableHead>Pin Code</TableHead>
                            <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading ? (
                             Array.from({ length: 5 }).map((_, i) => (
                                <TableRow key={i}>
                                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                                    <TableCell className="text-right"><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                                </TableRow>
                            ))
                        ) : dataEntries.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} className="h-24 text-center">No data has been saved yet.</TableCell>
                            </TableRow>
                        ) : (
                            dataEntries.map((entry) => (
                                <TableRow key={entry.id}>
                                    <TableCell>{entry.createdAt ? format(entry.createdAt.toDate(), 'PPp') : 'N/A'}</TableCell>
                                    <TableCell className="font-medium">{entry.name}</TableCell>
                                    <TableCell>{entry.phone}</TableCell>
                                    <TableCell>{entry.pincode}</TableCell>
                                    <TableCell className="text-right">
                                        <Button variant="destructive" size="icon" onClick={() => handleDeleteClick(entry.id)}>
                                            <Trash2 className="h-4 w-4" />
                                            <span className="sr-only">Delete</span>
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    </div>
    <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
                This will permanently delete this entry. This action cannot be undone.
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
