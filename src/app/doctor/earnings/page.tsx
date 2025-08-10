import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DollarSign, CheckCircle2 } from 'lucide-react';
import { appointments, payments } from '@/lib/mock-data';

// Assuming logged in doctor is Dr. Benjamin Lee (doc2)
const LOGGED_IN_DOCTOR_ID = 'doc2';

export default function DoctorEarningsPage() {
  const myPayments = payments.find(p => p.doctorId === LOGGED_IN_DOCTOR_ID);
  const myCompletedAppointments = appointments.filter(a => a.doctorId === LOGGED_IN_DOCTOR_ID && a.status === 'Completed');

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };

  if (!myPayments) {
    return (
        <Card>
            <CardHeader>
                <CardTitle>Earnings Summary</CardTitle>
            </CardHeader>
            <CardContent>
                <p>No earnings data available yet.</p>
            </CardContent>
        </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Earnings Summary</CardTitle>
          <CardDescription>
            Your earnings for the current period based on completed appointments.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
            <Card className="bg-primary/5">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Earnings (This Period)</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold text-primary">{formatCurrency(myPayments.doctorEarnings)}</div>
                    <p className="text-xs text-muted-foreground">From {myPayments.completedAppointments} completed appointments</p>
                </CardContent>
            </Card>
            <Card className="bg-accent/5">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Completed Appointments</CardTitle>
                    <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold text-accent">{myPayments.completedAppointments}</div>
                    <p className="text-xs text-muted-foreground">Earning {formatCurrency(myPayments.feePerAppointment * myPayments.doctorSharePercentage)} per appointment</p>
                </CardContent>
            </Card>
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
            <CardTitle>Completed Appointment Details</CardTitle>
        </CardHeader>
        <CardContent>
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Appointment ID</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Earning</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {myCompletedAppointments.map(app => (
                        <TableRow key={app.id}>
                            <TableCell>#{app.id}</TableCell>
                            <TableCell>{app.date}</TableCell>
                            <TableCell className="text-right font-medium text-green-600">{formatCurrency(myPayments.feePerAppointment * myPayments.doctorSharePercentage)}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </CardContent>
      </Card>
    </div>
  );
}
