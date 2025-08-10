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
import { Download, FileText } from 'lucide-react';
import { patientReports, patients, doctors } from '@/lib/mock-data';

export default function ReportsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Patient Reports</CardTitle>
        <CardDescription>
          View and manage all patient reports submitted by doctors.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Patient</TableHead>
              <TableHead>Doctor</TableHead>
              <TableHead>Report Title</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {patientReports.map((report) => {
              const patient = patients.find((p) => p.id === report.patientId);
              const doctor = doctors.find((d) => d.id === report.doctorId);
              return (
                <TableRow key={report.id}>
                  <TableCell>{report.submittedDate}</TableCell>
                  <TableCell className="font-medium">{patient?.name}</TableCell>
                  <TableCell>{doctor?.name}</TableCell>
                  <TableCell className="flex items-center gap-2"><FileText className="h-4 w-4 text-muted-foreground" /> {report.title}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm">
                      <Download className="mr-2 h-4 w-4" />
                      View/Download
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
