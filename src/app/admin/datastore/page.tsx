
'use client';

import { useEffect, useState } from 'react';
import { useForm, useFieldArray, FormProvider } from 'react-hook-form';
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
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, deleteDoc, doc, writeBatch, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { format } from 'date-fns';
import { Plus, Save, Trash2, ChevronDown } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import type { DataStoreCategory, DataStoreEntry } from '@/lib/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

const dataStoreSchema = z.object({
  name: z.string().min(1, 'Name is required.'),
  phone: z.string().min(10, 'A valid phone number is required.'),
  pincode: z.string().min(1, 'Pin code is required.'),
  categoryId: z.string().min(1, 'Category is required.'),
});

type DataStoreFormValues = z.infer<typeof dataStoreSchema>;

type FollowUpFormValues = {
    entries: DataStoreEntry[];
};

export default function DataStorePage() {
  const [dataEntries, setDataEntries] = useState<DataStoreEntry[]>([]);
  const [categories, setCategories] = useState<DataStoreCategory[]>([]);
  const [newCategory, setNewCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [entryToDelete, setEntryToDelete] = useState<string | null>(null);
  const [isAlertOpen, setIsAlertOpen] = useState(false);
  const [activeAccordion, setActiveAccordion] = useState<string[]>([]);
  
  const { toast } = useToast();

  const addEntryForm = useForm<DataStoreFormValues>({
    resolver: zodResolver(dataStoreSchema),
    defaultValues: {
      name: '',
      phone: '',
      pincode: '',
      categoryId: '',
    },
  });

  const followUpForm = useForm<FollowUpFormValues>({
    defaultValues: { entries: [] }
  });

  const { fields, replace } = useFieldArray({
      control: followUpForm.control,
      name: "entries",
  });

  useEffect(() => {
    const qCategories = query(collection(db, 'data_store_categories'), orderBy('name'));
    const unsubCategories = onSnapshot(qCategories, (snapshot) => {
        const fetchedCategories = snapshot.docs.map(doc => ({id: doc.id, ...doc.data()} as DataStoreCategory));
        setCategories(fetchedCategories);
        if (fetchedCategories.length > 0 && activeAccordion.length === 0) {
            setActiveAccordion([fetchedCategories[0].id]);
        }
    });

    const qEntries = query(collection(db, 'data_store'), orderBy('createdAt', 'desc'));
    const unsubEntries = onSnapshot(qEntries, (snapshot) => {
      const allEntries = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        response: doc.data().response || 'Pending',
        summary: doc.data().summary || '',
        lastFollowUpDate: doc.data().lastFollowUpDate || '',
       } as DataStoreEntry));
      setDataEntries(allEntries);
      replace(allEntries);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching data:", error);
      toast({ title: 'Error', description: 'Could not fetch data.', variant: 'destructive' });
      setLoading(false);
    });

    return () => {
        unsubEntries();
        unsubCategories();
    }
  }, [toast, replace]);
  
  const handleAddCategory = async () => {
    if (!newCategory.trim()) {
        toast({ title: 'Error', description: 'Category name cannot be empty.', variant: 'destructive'});
        return;
    }
    try {
        await addDoc(collection(db, 'data_store_categories'), { name: newCategory.trim() });
        toast({ title: 'Success', description: `Category "${newCategory}" added.`});
        setNewCategory('');
    } catch(error) {
        console.error("Error adding category:", error);
        toast({ title: 'Error', description: 'Failed to add category.', variant: 'destructive'});
    }
  }

  const handleAddEntrySubmit = async (data: DataStoreFormValues) => {
    try {
      const category = categories.find(c => c.id === data.categoryId);
      await addDoc(collection(db, 'data_store'), {
        ...data,
        categoryName: category?.name || 'N/A',
        createdAt: serverTimestamp(),
        response: 'Pending',
        summary: '',
        lastFollowUpDate: '',
      });
      toast({
        title: 'Success!',
        description: 'New entry has been saved.',
      });
      addEntryForm.reset();
    } catch (error) {
      console.error('Error saving data:', error);
      toast({
        title: 'Error',
        description: 'Failed to save the new entry.',
        variant: 'destructive',
      });
    }
  };

  const handleFollowUpUpdate = async (index: number) => {
    const entryData = followUpForm.getValues(`entries.${index}`);
    try {
      const docRef = doc(db, 'data_store', entryData.id);
      await updateDoc(docRef, {
        response: entryData.response,
        summary: entryData.summary,
        lastFollowUpDate: entryData.lastFollowUpDate,
      });
      toast({ title: 'Success', description: `Entry for ${entryData.name} updated.` });
    } catch (error) {
        console.error('Error updating entry:', error);
        toast({ title: 'Error', description: 'Failed to update entry.', variant: 'destructive' });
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

  const entriesByCategory = (categoryId: string) => {
    return fields.map((field, index) => ({ field, index }))
                 .filter(({ field }) => field.categoryId === categoryId);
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
                 <Form {...addEntryForm}>
                    <form onSubmit={addEntryForm.handleSubmit(handleAddEntrySubmit)} className="space-y-4">
                        <FormField
                            control={addEntryForm.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Name</FormLabel>
                                    <FormControl>
                                        <Input placeholder="e.g., John Doe" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                         <FormField
                            control={addEntryForm.control}
                            name="phone"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Phone Number</FormLabel>
                                    <FormControl>
                                        <Input placeholder="e.g., 9876543210" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                         <FormField
                            control={addEntryForm.control}
                            name="pincode"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Pin Code</FormLabel>
                                    <FormControl>
                                        <Input placeholder="e.g., 713101" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={addEntryForm.control}
                            name="categoryId"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Category</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select a category" />
                                    </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                    {categories.map(c => (
                                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                    ))}
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                                </FormItem>
                            )}
                        />

                         <div className="space-y-2">
                            <FormLabel>Add New Category</FormLabel>
                            <div className="flex gap-2">
                                <Input 
                                    placeholder="e.g., Cardiology" 
                                    value={newCategory}
                                    onChange={(e) => setNewCategory(e.target.value)}
                                />
                                <Button type="button" onClick={handleAddCategory}>
                                    <Plus className="h-4 w-4" />
                                    <span className="sr-only">Add</span>
                                </Button>
                            </div>
                        </div>

                        <Button type="submit" className="w-full" disabled={addEntryForm.formState.isSubmitting}>
                            <Save className="mr-2 h-4 w-4" />
                            {addEntryForm.formState.isSubmitting ? 'Saving...' : 'Save Entry'}
                        </Button>
                    </form>
                 </Form>
            </CardContent>
        </Card>

        <Card className="lg:col-span-3">
            <CardHeader>
                <CardTitle>Stored Data</CardTitle>
                <CardDescription>List of all saved entries, grouped by category.</CardDescription>
            </CardHeader>
            <CardContent>
                {loading ? (
                    <div className="space-y-2">
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                    </div>
                ) : (
                    <FormProvider {...followUpForm}>
                    <Accordion type="multiple" value={activeAccordion} onValueChange={setActiveAccordion} className="w-full">
                       {categories.map((category) => (
                         <AccordionItem value={category.id} key={category.id}>
                            <AccordionTrigger>
                                <div className="flex items-center gap-2">
                                    <span>{category.name}</span>
                                    <Badge variant="secondary">{entriesByCategory(category.id).length}</Badge>
                                </div>
                            </AccordionTrigger>
                            <AccordionContent>
                                 <div className="space-y-4">
                                   {entriesByCategory(category.id).length > 0 ? (
                                    entriesByCategory(category.id).map(({ field, index }) => (
                                        <div key={field.id} className="p-4 border rounded-lg space-y-4">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <p className="font-semibold">{field.name}</p>
                                                    <p className="text-sm text-muted-foreground">{field.phone} | Pincode: {field.pincode}</p>
                                                    <p className="text-xs text-muted-foreground">
                                                        Added on: {field.createdAt ? format(field.createdAt.toDate(), 'PP') : 'N/A'}
                                                    </p>
                                                </div>
                                                <Button variant="destructive" size="icon" onClick={() => handleDeleteClick(field.id)}>
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                            
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <FormField
                                                    control={followUpForm.control}
                                                    name={`entries.${index}.response`}
                                                    render={({ field: formField }) => (
                                                        <FormItem className="space-y-3">
                                                        <FormLabel>Patient Response</FormLabel>
                                                        <FormControl>
                                                            <RadioGroup
                                                            onValueChange={formField.onChange}
                                                            defaultValue={formField.value}
                                                            className="flex space-x-4"
                                                            >
                                                            <FormItem className="flex items-center space-x-2 space-y-0">
                                                                <FormControl><RadioGroupItem value="Positive" /></FormControl>
                                                                <FormLabel className="font-normal">Positive</FormLabel>
                                                            </FormItem>
                                                            <FormItem className="flex items-center space-x-2 space-y-0">
                                                                <FormControl><RadioGroupItem value="Negative" /></FormControl>
                                                                <FormLabel className="font-normal">Negative</FormLabel>
                                                            </FormItem>
                                                            </RadioGroup>
                                                        </FormControl>
                                                        </FormItem>
                                                    )}
                                                    />
                                                <FormField
                                                    control={followUpForm.control}
                                                    name={`entries.${index}.lastFollowUpDate`}
                                                    render={({ field: formField }) => (
                                                        <FormItem>
                                                        <FormLabel>Follow-up Date</FormLabel>
                                                        <FormControl>
                                                            <Input type="date" {...formField}/>
                                                        </FormControl>
                                                        </FormItem>
                                                    )}
                                                />
                                            </div>

                                            <FormField
                                                control={followUpForm.control}
                                                name={`entries.${index}.summary`}
                                                render={({ field: formField }) => (
                                                    <FormItem>
                                                    <FormLabel>Summary</FormLabel>
                                                    <FormControl>
                                                        <Textarea placeholder="e.g., Called for follow-up, patient is feeling better..." {...formField}/>
                                                    </FormControl>
                                                    </FormItem>
                                                )}
                                                />
                                            <Button size="sm" onClick={() => handleFollowUpUpdate(index)}><Save className="mr-2 h-4 w-4"/>Save Update</Button>
                                        </div>
                                     ))
                                   ) : (
                                     <p className="text-center text-muted-foreground py-4">No entries in this category.</p>
                                   )}
                                </div>
                            </AccordionContent>
                         </AccordionItem>
                       ))}
                    </Accordion>
                    </FormProvider>
                )}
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
