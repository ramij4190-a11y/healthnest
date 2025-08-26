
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
import { Check, X, PlusCircle } from 'lucide-react';
import { collection, doc, onSnapshot, query, updateDoc, where, orderBy, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor, Patient } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AppointmentFormDialog } from '@/app/admin/appointments/_components/appointment-form-dialog';

type AppointmentView = 'pending' | 'confirmed' | 'all';

export default function ReceptionistAppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<AppointmentView>('pending');
  const { toast } = useToast();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  useEffect(() => {
    setLoading(true);
    
    // Listen for doctors and patients
    const unsubDoctors = onSnapshot(collection(db, 'doctor'), (snapshot) => {
        setDoctors(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Doctor)))
    });
    const unsubPatients = onSnapshot(collection(db, 'patient'), (snapshot) => {
        setPatients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient)))
    });

    // Listen for appointments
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

  const handleStatusUpdate = async (appointmentId: string, status: 'Confirmed' | 'Rejected') => {
    try {
      const docRef = doc(db, 'appointment', appointmentId);
      await updateDoc(docRef, { status });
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

  const getFilteredAppointments = () => {
    if (view === 'pending') {
      return appointments.filter(a => a.status === 'Pending');
    }
    if (view === 'confirmed') {
      return appointments.filter(a => a.status === 'Confirmed');
    }
    return appointments;
  };
  
  const filteredAppointments = getFilteredAppointments();

  const renderTable = (data: Appointment[]) => (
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
        {data.length === 0 && !loading && (
            <TableRow>
                <TableCell colSpan={5} className="text-center h-24">No appointments in this category.</TableCell>
            </TableRow>
        )}
        {loading ? (
             Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={i}>
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                </TableRow>
             ))
        ) : (
            data.map((appointment) => {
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
                        appointment.status === 'Confirmed' ? 'default'
                        : appointment.status === 'Completed' ? 'default'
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
                    {appointment.status === 'Pending' && (
                    <div className="flex gap-2 justify-end">
                        <Button variant="outline" size="sm" onClick={() => handleStatusUpdate(appointment.id, 'Confirmed')}>
                            <Check className="mr-2 h-4 w-4" /> Approve
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => handleStatusUpdate(appointment.id, 'Rejected')}>
                             <X className="mr-2 h-4 w-4" /> Reject
                        </Button>
                    </div>
                    )}
                </TableCell>
                </TableRow>
            );
            })
        )}
      </TableBody>
    </Table>
  );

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
      </CardHeader>
      <CardContent>
        <Tabs value={view} onValueChange={(value) => setView(value as AppointmentView)}>
            <TabsList>
                <TabsTrigger value="pending">Pending</TabsTrigger>
                <TabsTrigger value="confirmed">Confirmed</TabsTrigger>
                <TabsTrigger value="all">All</TabsTrigger>
            </TabsList>
            <TabsContent value="pending">
                {renderTable(filteredAppointments)}
            </TabsContent>
             <TabsContent value="confirmed">
                {renderTable(filteredAppointments)}
            </TabsContent>
            <TabsContent value="all">
                {renderTable(filteredAppointments)}
            </TabsContent>
        </Tabs>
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
    </>
  );
}
