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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { PlusCircle, MoreHorizontal } from 'lucide-react';
import { collection, getDocs, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Patient, Doctor } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { AppointmentFormDialog } from './_components/appointment-form-dialog';
import { useToast } from '@/hooks/use-toast';

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const { toast } = useToast();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [
        appointmentsSnapshot,
        patientsSnapshot,
        doctorsSnapshot,
      ] = await Promise.all([
        getDocs(collection(db, 'appointment')),
        getDocs(collection(db, 'patient')),
        getDocs(collection(db, 'doctor')),
      ]);

      setAppointments(
        appointmentsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Appointment))
      );
      setPatients(
        patientsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Patient))
      );
      setDoctors(
        doctorsSnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Doctor))
      );
    } catch (error) {
      console.error('Error fetching data:', error);
       toast({
        title: "Error",
        description: "Failed to fetch data from the database.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAddClick = () => {
    setSelectedAppointment(null);
    setIsFormOpen(true);
  };

  const handleEditClick = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setIsFormOpen(true);
  };

  const handleDelete = async (appointmentId: string) => {
    try {
      await deleteDoc(doc(db, "appointment", appointmentId));
      toast({ title: "Success", description: "Appointment deleted successfully." });
      fetchData();
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete appointment.", variant: "destructive" });
    }
  };

  const handleStatusChange = async (appointmentId: string, status: 'Completed' | 'Cancelled') => {
     try {
      const docRef = doc(db, 'appointment', appointmentId);
      await updateDoc(docRef, { status });
      toast({ title: 'Success', description: `Appointment marked as ${status}.` });
      fetchData();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to update appointment status.', variant: 'destructive' });
    }
  };


  if (loading) {
    return (
        <Card>
            <CardHeader>
                <Skeleton className="h-8 w-1/4" />
                <Skeleton className="h-4 w-1/2" />
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                </div>
            </CardContent>
        </Card>
    );
  }

  return (
    <>
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <CardTitle>Manage Appointments</CardTitle>
            <CardDescription>
              Schedule, view, and update appointments.
            </CardDescription>
          </div>
          <Button onClick={handleAddClick}>
            <PlusCircle className="mr-2 h-4 w-4" /> Create Appointment
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Patient</TableHead>
              <TableHead>Doctor</TableHead>
              <TableHead>Date & Time</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {appointments.map((appointment) => {
              const patient = patients.find(
                (p) => p.id === appointment.patientId
              );
              const doctor = doctors.find(
                (d) => d.id === appointment.doctorId
              );
              return (
                <TableRow key={appointment.id}>
                  <TableCell className="font-medium">{patient?.name}</TableCell>
                  <TableCell>{doctor?.name}</TableCell>
                  <TableCell>
                    {appointment.date} @ {appointment.time}
                  </TableCell>
                  <TableCell>{appointment.reason}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        appointment.status === 'Completed'
                          ? 'default'
                          : appointment.status === 'Pending'
                          ? 'secondary'
                          : 'destructive'
                      }
                      className={appointment.status === 'Completed' ? 'bg-green-500/80 text-white' : ''}
                    >
                      {appointment.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button aria-haspopup="true" size="icon" variant="ghost">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Toggle menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEditClick(appointment)}>Edit</DropdownMenuItem>
                        {appointment.status === 'Pending' && <DropdownMenuItem onClick={() => handleStatusChange(appointment.id, 'Completed')}>Mark as Completed</DropdownMenuItem>}
                        {appointment.status !== 'Cancelled' && <DropdownMenuItem onClick={() => handleStatusChange(appointment.id, 'Cancelled')}>Cancel Appointment</DropdownMenuItem>}
                        <DropdownMenuItem onClick={() => handleDelete(appointment.id)} className="text-destructive">Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
    <AppointmentFormDialog 
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        onFormSubmit={fetchData}
        appointment={selectedAppointment}
        patients={patients}
        doctors={doctors}
    />
    </>
  );
}
