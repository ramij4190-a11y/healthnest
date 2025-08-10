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
import { payments, doctors } from '@/lib/mock-data';

export default function PaymentsPage() {

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };
    
  return (
    <Card>
      <CardHeader>
        <CardTitle>Doctor Payments & Earnings</CardTitle>
        <CardDescription>
          Track earnings based on completed appointments (Fee: {formatCurrency(500)}/appt, 80% to doctor).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Doctor</TableHead>
              <TableHead className="text-right">Completed Appointments</TableHead>
              <TableHead className="text-right">Total Fees</TableHead>
              <TableHead className="text-right">Doctor's Share (80%)</TableHead>
              <TableHead className="text-right">Clinic's Share (20%)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => {
              const doctor = doctors.find((d) => d.id === payment.doctorId);
              return (
                <TableRow key={payment.id}>
                  <TableCell className="font-medium">{doctor?.name}</TableCell>
                  <TableCell className="text-right">{payment.completedAppointments}</TableCell>
                  <TableCell className="text-right">{formatCurrency(payment.totalAmount)}</TableCell>
                  <TableCell className="text-right font-semibold text-green-600">{formatCurrency(payment.doctorEarnings)}</TableCell>
                  <TableCell className="text-right font-semibold text-blue-600">{formatCurrency(payment.clinicEarnings)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
