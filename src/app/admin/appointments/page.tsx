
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
import { Check, X, PlusCircle, Edit, Trash2, Printer, IndianRupee, FileSignature, Star, ChevronLeft, ChevronRight } from 'lucide-react';
import { collection, doc, onSnapshot, query, deleteDoc, orderBy, writeBatch, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Appointment, Doctor, Patient, AppointmentStatus, PaymentMethod } from '@/lib/types';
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
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { ManualVitalsDialog } from './_components/manual-vitals-dialog';
import { PaymentMethodDialog } from './_components/payment-method-dialog';

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<AppointmentStatus | 'All'>('Pending');
  const [filterDate, setFilterDate] = useState<string>('');
  const [filterDoctor, setFilterDoctor] = useState<string>('All');
  const { toast } = useToast();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isAlertOpen, setIsAlertOpen] = useState(false);
  const [isVitalsOpen, setIsVitalsOpen] = useState(false);
  const [isPaymentMethodOpen, setIsPaymentMethodOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [appointmentToDelete, setAppointmentToDelete] = useState<string | null>(null);
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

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

  const handleMarkAsPaidClick = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setIsPaymentMethodOpen(true);
  };
  
  const handleMarkAsFree = async (appointment: Appointment) => {
     if (!appointment) return;
     try {
        const batch = writeBatch(db);
        const appointmentRef = doc(db, 'appointment', appointment.id);

        const allDocs = await getDocs(collection(db, 'appointment'));
        const billNumber = `HNB-${new Date().getFullYear()}-${(allDocs.size + 1).toString().padStart(3, '0')}`;

        batch.update(appointmentRef, {
            paymentStatus: 'Paid',
            paymentMethod: 'Free' as PaymentMethod,
            amountPaid: 0,
            billNumber,
        });

        await batch.commit();

        toast({
            title: 'Success',
            description: 'Appointment marked as free.',
        });

     } catch(error) {
        console.error('Error marking as free:', error);
        toast({
            title: 'Error',
            description: 'Failed to mark appointment as free.',
            variant: 'destructive',
        });
     }
  }


  const handleStatusUpdate = async (appointmentId: string, status: AppointmentStatus) => {
    const appointment = appointments.find(a => a.id === appointmentId);
    if (!appointment) return;

    try {
      const batch = writeBatch(db);
      const appointmentRef = doc(db, 'appointment', appointmentId);
      batch.update(appointmentRef, { status });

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

  const handleVitalsClick = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setIsVitalsOpen(true);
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
    return appointments.filter(a => {
        const statusMatch = filter === 'All' || a.status === filter;
        const dateMatch = !filterDate || a.appointmentDate === filterDate;
        const doctorMatch = filterDoctor === 'All' || a.doctorId === filterDoctor;
        return statusMatch && dateMatch && doctorMatch;
    });
  };
  
  const filteredAppointments = getFilteredAppointments();
  const totalPages = Math.ceil(filteredAppointments.length / itemsPerPage);
  const paginatedAppointments = filteredAppointments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const getBillHtmlContent = (appointment: Appointment, patient: Patient | undefined, doctor: Doctor | undefined) => {
    const billDate = format(new Date(), 'dd-MM-yyyy HH:mm');
    const totalFee = appointment.amountPaid || 0;
    const fee = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(totalFee);
    
    return `
      <div style="padding: 20px; font-family: Arial, sans-serif; color: black; width: 210mm; min-height: 297mm; margin: auto; background: white;">
        <h1 style="text-align: center; color: #1e3a8a; font-size: 24px; margin-bottom: 20px;">Health Nest Bardhaman - Bill</h1>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
            <tr>
                <td><strong>Bill Number:</strong> ${appointment.billNumber}</td>
                <td style="text-align: right;">
                    <p style="margin: 2px 0;"><strong>Bill Date:</strong> ${billDate}</p>
                    <p style="margin: 2px 0;"><strong>Appointment Date:</strong> ${appointment.appointmentDate}</p>
                </td>
            </tr>
        </table>
        <hr style="margin-bottom: 20px;"/>
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 50px;">
          <tbody>
            <tr>
              <td style="vertical-align: top; padding-right: 10px; width: 50%;">
                <h3 style="color: #333; font-size: 16px; margin: 0 0 10px 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Patient Details</h3>
                <p style="margin: 4px 0; font-size: 14px;"><strong>Name:</strong> ${patient?.name || 'N/A'}</p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>Age:</strong> ${patient?.age || 'N/A'}</p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>Gender:</strong> ${patient?.gender || 'N/A'}</p>
                <p style="margin: 4px 0; font-size: 14px;"><strong>Phone:</strong> ${patient?.phone || 'N/A'}</p>
              </td>
              <td style="vertical-align: top; padding-left: 10px; width: 50%;">
                <h3 style="color: #333; font-size: 16px; margin: 0 0 10px 0; border-bottom: 1px solid #eee; padding-bottom: 5px;">Doctor Details</h3>
                <p style="margin: 4px 0; font-size: 14px;"><strong>Doctor:</strong> ${doctor?.name || 'N/A'}</p>
                <p style="margin: 4px 0; font-size: 14px; white-space: pre-wrap;">${doctor?.specialization || 'N/A'}</p>
              </td>
            </tr>
          </tbody>
        </table>

        <h3 style="font-size: 18px; font-weight: bold; margin-bottom: 15px;">Payment Details</h3>
        <table style="width: 100%; border-collapse: collapse;">
            <thead>
                <tr style="background-color: #f2f2f2;">
                    <th style="padding: 8px; border: 1px solid #ddd; text-align: left;">Description</th>
                    <th style="padding: 8px; border: 1px solid #ddd; text-align: right;">Amount</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td style="padding: 8px; border: 1px solid #ddd;">Doctor's Consultation Fee</td>
                    <td style="padding: 8px; border: 1px solid #ddd; text-align: right;">${fee}</td>
                </tr>
            </tbody>
            <tfoot>
                <tr>
                    <td style="padding: 8px; border: 1px solid #ddd; text-align: right; font-weight: bold;">Total Paid</td>
                    <td style="padding: 8px; border: 1px solid #ddd; text-align: right; font-weight: bold;">${fee}</td>
                </tr>
            </tfoot>
        </table>
        <div style="margin-top: 50px; text-align: center; font-size: 12px; color: #777;">
            Thank you for choosing Health Nest Bardhaman.
        </div>
      </div>
    `;
  };

  const handlePrintBill = (appointment: Appointment, patient: Patient | undefined, doctor: Doctor | undefined) => {
    const content = getBillHtmlContent(appointment, patient, doctor);
      const printWindow = window.open('', '_blank');
      printWindow?.document.write('<html><head><title>Print Bill</title>');
      printWindow?.document.write('<style>@media print { body { -webkit-print-color-adjust: exact; } @page { size: A4; margin: 0; } }</style>');
      printWindow?.document.write('</head><body>');
      printWindow?.document.write(content);
      printWindow?.document.write('</body></html>');
      printWindow?.document.close();
      printWindow?.focus();
      setTimeout(() => {
          printWindow?.print();
          printWindow?.close();
      }, 250);
  }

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
        <div className="pt-4 flex flex-wrap items-center gap-4">
            <h3 className="text-sm font-medium">Filter by:</h3>
            <Select value={filter} onValueChange={(value) => { setFilter(value as AppointmentStatus | 'All'); setCurrentPage(1); }}>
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
            <Input 
                type="date"
                value={filterDate}
                onChange={(e) => { setFilterDate(e.target.value); setCurrentPage(1); }}
                className="w-[180px]"
            />
             <Select value={filterDoctor} onValueChange={(val) => { setFilterDoctor(val); setCurrentPage(1); }}>
                <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select doctor" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="All">All Doctors</SelectItem>
                    {doctors.map(d => (
                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => { setFilterDate(''); setFilter('Pending'); setFilterDoctor('All'); setCurrentPage(1); }}>Clear Filters</Button>
        </div>
      </CardHeader>
      <CardContent>
         <Table>
            <TableHeader>
                <TableRow>
                <TableHead>Sr. No.</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Doctor</TableHead>
                <TableHead>Date & Time</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                            <TableCell><Skeleton className="h-5 w-8" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                            <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                            <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                            <TableCell className="text-right"><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                        </TableRow>
                    ))
                ) : paginatedAppointments.length === 0 ? (
                    <TableRow>
                        <TableCell colSpan={7} className="text-center h-24">No appointments found for this filter.</TableCell>
                    </TableRow>
                ) : (
                    paginatedAppointments.map((appointment, index) => {
                    const doctor = doctors.find((d) => d.id === appointment.doctorId);
                    const patient = patients.find((p) => p.id === appointment.patientId);
                    const displayIndex = ((currentPage - 1) * itemsPerPage) + index + 1;
                    return (
                        <TableRow key={appointment.id}>
                        <TableCell>{displayIndex}</TableCell>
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
                        <TableCell>
                             <Badge variant={appointment.paymentStatus === 'Paid' ? 'default' : 'destructive'} className={appointment.paymentStatus === 'Paid' ? 'bg-green-500/80' : ''}>
                                {appointment.paymentMethod === 'Free' ? 'Free' : appointment.paymentStatus}
                             </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                             <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="sm">Actions</Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                     <DropdownMenuItem onClick={() => handleEditClick(appointment)}>
                                        <Edit className="mr-2 h-4 w-4" /> Edit Appointment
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
                                        <DropdownMenuItem onClick={() => handleVitalsClick(appointment)}>
                                            <FileSignature className="mr-2 h-4 w-4" /> Manual Prescription
                                        </DropdownMenuItem>
                                    )}
                                     {appointment.paymentStatus === 'Paid' ? (
                                        <>
                                            <DropdownMenuItem onClick={() => handleMarkAsPaidClick(appointment)}>
                                                <Edit className="mr-2 h-4 w-4" /> Edit Payment
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => handlePrintBill(appointment, patient, doctor)}>
                                                <Printer className="mr-2 h-4 w-4" /> Print Bill
                                            </DropdownMenuItem>
                                        </>
                                     ) : (
                                        appointment.status === 'Confirmed' && (
                                            <>
                                                <DropdownMenuItem onClick={() => handleMarkAsPaidClick(appointment)}>
                                                    <IndianRupee className="mr-2 h-4 w-4" /> Mark as Paid
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => handleMarkAsFree(appointment)}>
                                                    <Star className="mr-2 h-4 w-4" /> Mark as Free
                                                </DropdownMenuItem>
                                            </>
                                        )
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
                                     <DropdownMenuSeparator />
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

            {/* Pagination UI */}
            <div className="flex items-center justify-between space-x-2 py-4">
                <div className="text-sm text-muted-foreground">
                    Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredAppointments.length)} of {filteredAppointments.length} entries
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
     <ManualVitalsDialog
        isOpen={isVitalsOpen}
        onOpenChange={setIsVitalsOpen}
        appointment={selectedAppointment}
        patient={patients.find(p => p.id === selectedAppointment?.patientId)}
        doctor={doctors.find(d => d.id === selectedAppointment?.doctorId)}
     />
     <PaymentMethodDialog
        isOpen={isPaymentMethodOpen}
        onOpenChange={setIsPaymentMethodOpen}
        appointment={selectedAppointment}
        doctor={doctors.find(d => d.id === selectedAppointment?.doctorId)}
        onFormSubmit={() => setIsPaymentMethodOpen(false)}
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
