
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { collection, query, where, onSnapshot, doc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, AppointmentStatus } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Check, FilePlus, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { format } from 'date-fns';

export default function DoctorAppointmentsPage() {
  const [loggedInDoctorId, setLoggedInDoctorId] = useState<string | null>(null);
  const [allAppointments, setAllAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<AppointmentStatus | 'All'>('All');
  const [filterDate, setFilterDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const { toast } = useToast();

  useEffect(() => {
    const doctorId = localStorage.getItem('loggedInDoctorId');
    setLoggedInDoctorId(doctorId);
  }, []);

  useEffect(() => {
    if (!loggedInDoctorId) {
      if(typeof window !== 'undefined') {
          setLoading(false);
      }
      return;
    }
    
    setLoading(true);
    const appointmentsQuery = query(
        collection(db, 'appointment'), 
        where('doctorId', '==', loggedInDoctorId),
        where('paymentStatus', '==', 'Paid') // Doctors only see paid appointments
    );

    const unsubscribe = onSnapshot(appointmentsQuery, (snapshot) => {
        const appointmentData = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Appointment));
        // Sort by createdAt on the client-side
        appointmentData.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
        setAllAppointments(appointmentData);
        setLoading(false);
    }, (error) => {
        console.error("Error fetching appointments:", error);
        toast({ title: 'Error', description: 'Could not fetch appointments.', variant: 'destructive' });
        setLoading(false);
    });

    return () => unsubscribe();
  }, [loggedInDoctorId, toast]);
  
  const handleStatusUpdate = async (appointmentId: string, status: AppointmentStatus) => {
    if (!loggedInDoctorId) return;
    const appointment = allAppointments.find(a => a.id === appointmentId);
    if (!appointment) return;

    try {
      const batch = writeBatch(db);
      const appointmentRef = doc(db, 'appointment', appointmentId);
      batch.update(appointmentRef, { status });

       // If appointment is completed, update the patient's assigned doctor and last visit
      if (status === 'Completed' && appointment.patientId) {
          const patientRef = doc(db, 'patient', appointment.patientId);
          batch.update(patientRef, { 
              assignedDoctorId: loggedInDoctorId,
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
  
  const filteredAppointments = allAppointments.filter(app => {
      if (filter !== 'All' && app.status !== filter) return false;
      if (filterDate && app.appointmentDate !== filterDate) return false;
      return true;
  });

  if (loading) {
    return (
        <Card>
            <CardHeader>
                <Skeleton className="h-8 w-1/4" />
                <Skeleton className="h-4 w-1/2" />
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                </div>
            </CardContent>
        </Card>
    );
  }

  if (!loggedInDoctorId) {
    return (
      <div className="flex items-center justify-center h-full">
        <p>Please <Link href="/login/doctor" className="underline text-primary">log in</Link> to view your appointments.</p>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>My Appointments</CardTitle>
        <CardDescription>
          A list of your paid and confirmed appointments. Defaulting to today's date.
        </CardDescription>
        <div className="pt-4 flex items-center gap-4">
            <h3 className="text-sm font-medium">Filter by:</h3>
            <Select value={filter} onValueChange={(value) => setFilter(value as AppointmentStatus | 'All')}>
                <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="All">All Statuses</SelectItem>
                    <SelectItem value="Confirmed">Confirmed</SelectItem>
                    <SelectItem value="Completed">Completed</SelectItem>
                    <SelectItem value="Cancelled">Cancelled</SelectItem>
                </SelectContent>
            </Select>
            <Input 
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="w-[180px]"
            />
            <Button variant="outline" onClick={() => setFilterDate('')}>Clear Date</Button>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sr. No.</TableHead>
              <TableHead>Patient</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Date & Time</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAppointments.length > 0 ? (
              filteredAppointments.map((appointment, index) => (
                <TableRow key={appointment.id}>
                  <TableCell>{index + 1}</TableCell>
                  <TableCell className="font-medium">
                     <Link href={`/doctor/patients/${appointment.patientId}`} className="hover:underline">{appointment.patientName}</Link>
                  </TableCell>
                  <TableCell>{appointment.patientContact}</TableCell>
                  <TableCell>
                    {appointment.appointmentDate}
                    {appointment.appointmentTime && ` @ ${appointment.appointmentTime}`}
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
                    {appointment.status === 'Confirmed' && (
                         <Button size="sm" asChild>
                            <Link href={`/doctor/patients/${appointment.patientId}`}>
                               <FilePlus className="mr-2 h-4 w-4" /> Create Report
                            </Link>
                        </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            ) : (
                <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      No paid appointments found for this filter.
                    </TableCell>
                </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
