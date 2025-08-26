
'use client';

import { useEffect, useState } from 'react';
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
import { Badge } from '@/components/ui/badge';
import { Check, X, PlusCircle, Edit, Trash2 } from 'lucide-react';
import { collection, doc, onSnapshot, query, updateDoc, deleteDoc, orderBy, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor, Patient, AppointmentStatus } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { AppointmentFormDialog } from './_components/appointment-form-dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';


export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<AppointmentStatus | 'All'>('Pending');
  const { toast } = useToast();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isAlertOpen, setIsAlertOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [appointmentToDelete, setAppointmentToDelete] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    
    const unsubDoctors = onSnapshot(collection(db, 'doctor'), (snapshot) => {
        setDoctors(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor)))
    });
    const unsubPatients = onSnapshot(collection(db, 'patient'), (snapshot) => {
        setPatients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient)))
    });

    const appointmentsQuery = query(collection(db, 'appointment'), orderBy('createdAt', 'desc'));

    const unsubAppointments = onSnapshot(appointmentsQuery, (snapshot) => {
      setAppointments(
        snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Appointment))
      );
      setLoading(false);
    }, (error) => {
        console.error("Error fetching appointments:", error);
        toast({ title: 'Error', description: 'Could not fetch appointments.', variant: 'destructive' });
        setLoading(false);
    });

    return () => {
      unsubDoctors();
      unsubPatients();
      unsubAppointments();
    };
  }, [toast]);

  const handleStatusUpdate = async (appointmentId: string, status: AppointmentStatus) => {
    const appointment = appointments.find(a => a.id === appointmentId);
    if (!appointment) return;

    try {
      const batch = writeBatch(db);
      const appointmentRef = doc(db, 'appointment', appointmentId);
      batch.update(appointmentRef, { status });

      // If appointment is completed, update the patient's assigned doctor and last visit
      if (status === 'Completed' && appointment.patientId) {
          const patientRef = doc(db, 'patient', appointment.patientId);
          batch.update(patientRef, { 
              assignedDoctorId: appointment.doctorId,
              lastVisit: appointment.appointmentDate
          });
      }

      await batch.commit();

      toast({
        title: 'Success',
        description: `Appointment has been ${status.toLowerCase()}.`,
      });
    } catch (error) {
      console.error('Error updating appointment status:', error);
      toast({
        title: 'Error',
        description: 'Failed to update appointment status.',
        variant: 'destructive',
      });
    }
  };

  const handleAddClick = () => {
    setSelectedAppointment(null);
    setIsFormOpen(true);
  }

  const handleEditClick = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setIsFormOpen(true);
  }

  const handleDeleteClick = (appointmentId: string) => {
    setAppointmentToDelete(appointmentId);
    setIsAlertOpen(true);
  }
  
  const handleDeleteConfirm = async () => {
    if (!appointmentToDelete) return;
    try {
        await deleteDoc(doc(db, 'appointment', appointmentToDelete));
        toast({ title: 'Success', description: 'Appointment deleted successfully.' });
    } catch (error) {
        console.error("Error deleting appointment:", error);
        toast({ title: 'Error', description: 'Failed to delete appointment.', variant: 'destructive' });
    } finally {
        setIsAlertOpen(false);
        setAppointmentToDelete(null);
    }
  }

  const getFilteredAppointments = () => {
    if (filter === 'All') return appointments;
    return appointments.filter(a => a.status === filter);
  };
  
  const filteredAppointments = getFilteredAppointments();

  return (
    <>
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
            <div>
                <CardTitle>Manage Appointments</CardTitle>
                <CardDescription>
                    Review, confirm, or reject patient appointment requests.
                </CardDescription>
            </div>
             <Button onClick={handleAddClick}>
              <PlusCircle className="mr-2 h-4 w-4" /> Create Appointment
            </Button>
        </div>
        <div className="pt-4 flex items-center gap-4">
            <h3 className="text-sm font-medium">Filter by Status:</h3>
            <Select value={filter} onValueChange={(value) => setFilter(value as AppointmentStatus | 'All')}>
                <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="All">All</SelectItem>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="Confirmed">Confirmed</SelectItem>
                    <SelectItem value="Completed">Completed</SelectItem>
                    <SelectItem value="Cancelled">Cancelled</SelectItem>
                    <SelectItem value="Rejected">Rejected</SelectItem>
                </SelectContent>
            </Select>
        </div>
      </CardHeader>
      <CardContent>
         <Table>
            <TableHeader>
                <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Doctor</TableHead>
                <TableHead>Date & Time</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                            <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                            <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                            <TableCell className="text-right"><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                        </TableRow>
                    ))
                ) : filteredAppointments.length === 0 ? (
                    <TableRow>
                        <TableCell colSpan={5} className="text-center h-24">No appointments found for this filter.</TableCell>
                    </TableRow>
                ) : (
                    filteredAppointments.map((appointment) => {
                    const doctor = doctors.find((d) => d.id === appointment.doctorId);
                    return (
                        <TableRow key={appointment.id}>
                        <TableCell className="font-medium">
                            <div>{appointment.patientName}</div>
                            <div className="text-sm text-muted-foreground">{appointment.patientContact}</div>
                        </TableCell>
                        <TableCell>{doctor?.name || 'N/A'}</TableCell>
                        <TableCell>
                            {appointment.appointmentDate}
                            {appointment.appointmentTime ? ` @ ${appointment.appointmentTime}` : ''}
                        </TableCell>
                        <TableCell>
                            <Badge
                            variant={
                                appointment.status === 'Confirmed' || appointment.status === 'Completed' ? 'default'
                                : appointment.status === 'Pending' ? 'secondary'
                                : 'destructive'
                            }
                            className={
                                appointment.status === 'Completed' ? 'bg-green-500/80 text-white' 
                                : appointment.status === 'Confirmed' ? 'bg-blue-500/80 text-white' 
                                : ''
                            }
                            >
                            {appointment.status}
                            </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                             <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="sm">Actions</Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                     <DropdownMenuItem onClick={() => handleEditClick(appointment)}>
                                        <Edit className="mr-2 h-4 w-4" /> Edit
                                    </DropdownMenuItem>
                                     <DropdownMenuSeparator />
                                    {appointment.status === 'Pending' && (
                                        <>
                                            <DropdownMenuItem onClick={() => handleStatusUpdate(appointment.id, 'Confirmed')}>
                                                <Check className="mr-2 h-4 w-4" /> Approve
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => handleStatusUpdate(appointment.id, 'Rejected')} className="text-destructive">
                                                <X className="mr-2 h-4 w-4" /> Reject
                                            </DropdownMenuItem>
                                             <DropdownMenuSeparator />
                                        </>
                                    )}
                                    {appointment.status === 'Confirmed' && (
                                         <DropdownMenuItem onClick={() => handleStatusUpdate(appointment.id, 'Completed')}>
                                            <Check className="mr-2 h-4 w-4" /> Mark as Completed
                                        </DropdownMenuItem>
                                    )}
                                    {(appointment.status === 'Pending' || appointment.status === 'Confirmed') && (
                                         <DropdownMenuItem onClick={() => handleStatusUpdate(appointment.id, 'Cancelled')} className="text-destructive">
                                            <X className="mr-2 h-4 w-4" /> Cancel
                                        </DropdownMenuItem>
                                    )}
                                     <DropdownMenuItem onClick={() => handleDeleteClick(appointment.id)} className="text-destructive">
                                        <Trash2 className="mr-2 h-4 w-4" /> Delete
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                             </DropdownMenu>
                        </TableCell>
                        </TableRow>
                    );
                    })
                )}
            </TableBody>
            </Table>
      </CardContent>
    </Card>
     <AppointmentFormDialog 
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        appointment={selectedAppointment}
        patients={patients}
        doctors={doctors}
        onFormSubmit={() => setIsFormOpen(false)}
     />
     <AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the appointment.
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
